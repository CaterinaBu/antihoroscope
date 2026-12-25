import {createHash} from 'node:crypto';
import {DAY_MS} from '../src/game/rules.mjs';

export function reminderEligible(player,now){
 const visit=Date.parse(player.last_visit),attempt=Date.parse(player.last_reminder_attempt);
 return player.state.settings.notifications===true
  && (player.state.openedCount>0||player.state.completedGames>0)
  && now-visit>=3*DAY_MS && player.state.nextFreeAt<=now
  && !(attempt>=visit);
}
// Use the official VK API schema for secure.sendNotification and messages.send.
// The real capabilities of this app and tokens must be tested before activating.
export function createVkSender({serviceToken,adminToken,adminId,fetcher=fetch}){
 async function call(method,fields,token){
  const body=new URLSearchParams({...fields,access_token:token,v:'5.199'});
  const response=await fetcher('https://api.vk.com/method/'+method,{method:'POST',body,signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error('vk-http');
  const data=await response.json();if(data.error||!Object.hasOwn(data,'response'))throw new Error('vk-error');
  return data.response;
 }
 return {
  reminder:serviceToken?async userId=>{
   const res=await call('secure.sendNotification',{user_id:userId,message:'Арчибальд ждёт вас в салоне. Сегодня доступно бесплатное предсказание.'},serviceToken);
   return Array.isArray(res)&&res.some(id=>String(id)===userId);
  }:null,
  admin:adminToken&&/^[1-9]\d{0,18}$/.test(adminId??'')?async alert=>{
   const randomId=createHash('sha256').update('korovin:'+alert.set_name+':'+alert.set_size).digest().readUInt32BE(0)&0x7fffffff;
   const res=await call('messages.send',{peer_id:adminId,random_id:String(randomId||1),message:'Антигороскоп: достигнут порог '+alert.threshold+' из '+alert.set_size+' уникальных предсказаний в наборе «'+alert.set_name+'». Пора подготовить пополнение.'},adminToken);
   return Number.isInteger(res)&&res>0;
  }:null
 };
}
export async function runNotifications(db,sender,now=Date.now(),{reminderUserId}={}){
 const stamp=new Date(now),cutoff=new Date(now-3*DAY_MS);
 let sent=0,alerts=0;
 if(sender.reminder){
  const {rows}=await db.query(`SELECT vk_user_id FROM korovin_players WHERE last_visit <= $1
   AND (last_reminder_attempt IS NULL OR last_reminder_attempt < last_visit)
   AND state->'settings'->>'notifications'='true' AND ($2::text IS NULL OR vk_user_id=$2) LIMIT 100`,[cutoff,reminderUserId??null]);
  for(const {vk_user_id:id} of rows){
   // Reserve once before delivery. Ambiguous network failure must not spam.
   const visit=await db.transaction(async tx=>{
    const {rows:[p]}=await tx.query('SELECT * FROM korovin_players WHERE vk_user_id=$1 FOR UPDATE',[id]);
    if(!p||!reminderEligible(p,now))return null;
    await tx.query('UPDATE korovin_players SET last_reminder_attempt=$2 WHERE vk_user_id=$1',[id,stamp]);return p.last_visit;
   });
   if(!visit)continue;
   try{await db.transaction(async tx=>{
    const {rows:[p]}=await tx.query('SELECT state,last_visit FROM korovin_players WHERE vk_user_id=$1 FOR UPDATE',[id]);
    if(!p||Date.parse(p.last_visit)!==Date.parse(visit)||!p.state.settings.notifications||p.state.nextFreeAt>now)return;
    if(await sender.reminder(id)){
     await tx.query('UPDATE korovin_players SET last_reminder_sent=$2 WHERE vk_user_id=$1',[id,stamp]);sent++;
    }
   });}catch{console.error('Korovin reminder: delivery unconfirmed');}
  }
 }
 if(sender.admin){
  const {rows}=await db.query('SELECT set_name,set_size FROM korovin_content_alerts WHERE attempted_at IS NULL AND sent_at IS NULL LIMIT 100');
  for(const item of rows){
   const {rows:[alert]}=await db.query('UPDATE korovin_content_alerts SET attempted_at=$3 WHERE set_name=$1 AND set_size=$2 AND attempted_at IS NULL RETURNING *',[item.set_name,item.set_size,stamp]);
   if(!alert)continue;
   try{if(await sender.admin(alert)){await db.query('UPDATE korovin_content_alerts SET sent_at=$3 WHERE set_name=$1 AND set_size=$2',[alert.set_name,alert.set_size,stamp]);alerts++;}}catch{console.error('Korovin content alert: delivery unconfirmed');}
  }
 }
 return {sent,alerts};
}
