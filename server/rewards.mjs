import {randomBytes} from 'node:crypto';
import {anyUnused,listUnused} from '../src/game/rules.mjs';
export function canReward(state,catalog,set){
 return state.balance===0&&Object.hasOwn(catalog.predictions,set)&&listUnused(state,catalog,set).length>0&&anyUnused(state,catalog);
}
// The verifier must validate a provider-signed or server-verified receipt,
// bound to the attempt and user. Bridge result:true alone is NOT a receipt.
export function createRewards(db,catalog,verifyReward){
 if(typeof verifyReward!=='function')return null;
 return {
  async start(userId,set,now){
   return db.transaction(async tx=>{
    const {rows:[p]}=await tx.query('SELECT state FROM korovin_players WHERE vk_user_id=$1 FOR UPDATE',[userId]);
    if(!p||!canReward(p.state,catalog,set))return null;
    const attempt=randomBytes(24).toString('hex');
    await tx.query('INSERT INTO korovin_ad_attempts(attempt_id,vk_user_id,set_name,expires_at) VALUES($1,$2,$3,$4)',[attempt,userId,set,new Date(now+20*60*1000)]);
    return attempt;
   });
  },
  async redeem(userId,attempt,proof,now){
   if(!/^[a-f0-9]{48}$/.test(attempt??'')||!proof)return false;
   const receipt=await verifyReward({userId,attempt,proof});
   if(typeof receipt!=='string'||!receipt||receipt.length>200)return false;
   return db.transaction(async tx=>{
    const {rows:[p]}=await tx.query('SELECT state FROM korovin_players WHERE vk_user_id=$1 FOR UPDATE',[userId]);
    const {rows:[a]}=await tx.query('SELECT * FROM korovin_ad_attempts WHERE attempt_id=$1 AND vk_user_id=$2 FOR UPDATE',[attempt,userId]);
    if(!p||!a)return false;
    if(a.redeemed_at)return a.provider_receipt===receipt;
    if(Date.parse(a.expires_at)<now)return false;
    const {rows}=await tx.query('SELECT 1 FROM korovin_ad_attempts WHERE provider_receipt=$1',[receipt]);if(rows.length)return false;
    // Valid ad was started with zero balance. A later daily gift does not forfeit it.
    p.state.balance++;
    await tx.query('UPDATE korovin_players SET state=$2,updated_at=now() WHERE vk_user_id=$1',[userId,JSON.stringify(p.state)]);
    await tx.query('UPDATE korovin_ad_attempts SET redeemed_at=$2,provider_receipt=$3 WHERE attempt_id=$1',[attempt,new Date(now),receipt]);
    return true;
   });
  }
 };
}
