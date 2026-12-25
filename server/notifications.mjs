import {DAY_MS} from '../src/game/rules.mjs';

export function reminderEligible(player,now){
 const visit=Date.parse(player.last_visit),attempt=Date.parse(player.last_reminder_attempt);
 return player.state.settings.notifications===true
  && (player.state.openedCount>0||player.state.completedGames>0)
  && now-visit>=3*DAY_MS && player.state.nextFreeAt<=now
  && !(attempt>=visit);
}
// Both notification types are sent BY THE APPLICATION with its service key.
// The community is solely a support channel; never call messages.send here.
export async function sendAppNotification({serviceToken,userId,message,fetcher=fetch}){
 if(!serviceToken||!(/^[1-9]\d{0,18}$/).test(String(userId??'')))return false;
 const body=new URLSearchParams({user_id:String(userId),message,access_token:serviceToken,v:'5.199'});
 const response=await fetcher('https://api.vk.com/method/secure.sendNotification',{method:'POST',body,signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw new Error('vk-http');
 const data=await response.json();if(data.error||!Object.hasOwn(data,'response'))throw new Error('vk-error'+(Number.isInteger(data.error?.error_code)?' '+data.error.error_code:''));
 return Array.isArray(data.response)&&data.response.some(id=>String(id)===String(userId));
}
// A client Bridge reply is not server-verifiable. Query the actual VK app
// permission for the authenticated user, with this application's service key.
export async function checkAppNotificationPermission({serviceToken,userId,fetcher=fetch}){
 if(!serviceToken||!(/^[1-9]\d{0,18}$/).test(String(userId??'')))throw Error('vk-check-unavailable');
 const body=new URLSearchParams({user_id:String(userId),access_token:serviceToken,v:'5.199'});
 const res=await fetcher('https://api.vk.com/method/apps.isNotificationsAllowed',{method:'POST',body,signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw Error('vk-check-unavailable');
 const data=await res.json();
 if(data.error)throw Object.assign(Error('vk-check-unavailable'),{vkCode:Number.isInteger(data.error.error_code)?data.error.error_code:undefined});
 const allowed=data.response?.is_allowed;
 if(allowed===true||allowed===1)return true;
 if(allowed===false||allowed===0)return false;
 throw Error('vk-check-unavailable');
}
export function createVkSender({serviceToken,remindersEnabled=true,alertsEnabled=false,adminId,fetcher=fetch}){
 const send=(userId,message)=>sendAppNotification({serviceToken,userId,message,fetcher});
 return {
  reminder:serviceToken&&remindersEnabled?userId=>send(userId,'Арчибальд ждёт вас в салоне. Сегодня доступно бесплатное предсказание.'):null,
  admin:serviceToken&&alertsEnabled&&/^[1-9]\d{0,18}$/.test(adminId??'')?alert=>send(adminId,'Антигороскоп: достигнут порог '+alert.threshold+' из '+alert.set_size+' уникальных предсказаний в наборе «'+alert.set_name+'». Пора подготовить пополнение.'):null
 };
}
export async function runNotifications(db,sender,now=Date.now(),{reminderUserId,adminUserId}={}){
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
  // Do not consume the outbox entry if the owner has not granted app
  // notification permission (or re-entered to confirm it after granting).
  if(adminUserId){
   const allowed=await db.query("SELECT 1 FROM korovin_players WHERE vk_user_id=$1 AND state->'settings'->>'notifications'='true'",[adminUserId]);
   if(!allowed.rows.length)return {sent,alerts};
  }
  const {rows}=await db.query('SELECT set_name,set_size FROM korovin_content_alerts WHERE attempted_at IS NULL AND sent_at IS NULL LIMIT 100');
  for(const item of rows){
   const {rows:[alert]}=await db.query('UPDATE korovin_content_alerts SET attempted_at=$3 WHERE set_name=$1 AND set_size=$2 AND attempted_at IS NULL RETURNING *',[item.set_name,item.set_size,stamp]);
   if(!alert)continue;
   try{if(await sender.admin(alert)){await db.query('UPDATE korovin_content_alerts SET sent_at=$3 WHERE set_name=$1 AND set_size=$2',[alert.set_name,alert.set_size,stamp]);alerts++;}}catch{console.error('Korovin content alert: delivery unconfirmed');}
  }
 }
 return {sent,alerts};
}
