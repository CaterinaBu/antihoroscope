import { readFile } from 'node:fs/promises';
import {newPlayer,beginVisit,listUnused,playerView,dayKeyAt} from '../src/game/rules.mjs';
import {tokenHash} from './vk-auth.mjs';
import {randomBytes,createHash} from 'node:crypto';
const schema=await readFile(new URL('./001-schema.sql',import.meta.url),'utf8');
export async function openDatabase({url,local=false,expectedDatabase,expectedRole}={}){
 let database;
 if(local){
  const {PGlite}=await import('@electric-sql/pglite');
  const p=await PGlite.create();
  database={query:(sql,args)=>p.query(sql,args),transaction:fn=>p.transaction(fn),close:()=>p.close(),migrate:()=>p.exec(schema)};
 }else{
  if(!url)throw new Error('DATABASE_URL required');
  const {Pool}=await import('pg');
  const p=new Pool({connectionString:url,max:10,connectionTimeoutMillis:5000,idleTimeoutMillis:30000});
  database={query:(sql,args)=>p.query(sql,args),close:()=>p.end(),async transaction(fn){
   const client=await p.connect();
   try{await client.query('BEGIN');const result=await fn(client);await client.query('COMMIT');return result;}
   catch(err){await client.query('ROLLBACK');throw err;}
   finally{client.release();}
  },migrate:()=>p.query(schema)};
 }
 try{
  if(!local&&(expectedDatabase||expectedRole)){
   const {rows:[identity]}=await database.query('SELECT current_database() AS database_name, current_user AS role_name');
   if((expectedDatabase&&identity.database_name!==expectedDatabase)||(expectedRole&&identity.role_name!==expectedRole))
    throw new Error('PostgreSQL identity mismatch; refusing migration');
  }
  await database.migrate();return database;
 }catch(err){await database.close();throw err;}
}
export function apiView(state,catalog,now=Date.now()){
 return {...playerView(state),availability:Object.fromEntries(Object.keys(catalog.predictions).map(set=>[set,listUnused(state,catalog,set).length])),day:dayKeyAt(now)};
}
export function createStore(db,catalog,session){
 const expired=()=>Object.assign(new Error('session-expired'),{status:401});
 // A bearer may be revoked while a request waits at the profile lock. Check
 // again under that lock, including if the same VK ID has since re-registered.
 async function checkSession(tx,userId){
  if(!session)return;
  const {rows}=await tx.query('SELECT 1 FROM korovin_sessions WHERE vk_user_id=$1 AND token_hash=$2 AND expires_at>$3',[userId,tokenHash(session.token),new Date(session.now())]);
  if(!rows.length)throw expired();
 }
 async function readPlayer(playerId,work){
  return db.transaction(async tx=>{
   const {rows:[p]}=await tx.query('SELECT state FROM korovin_players WHERE vk_user_id=$1 FOR UPDATE',[playerId]);
   if(!p)throw expired();
   await checkSession(tx,playerId);
   return work(tx,p.state);
  });
 }
 return {
  async hasConsent(userId,legal){
   const {rows}=await db.query('SELECT 1 FROM korovin_legal WHERE vk_user_id=$1 AND agreement_version=$2 AND privacy_version=$3',[userId,legal.agreement.version,legal.privacy.version]);return rows.length>0;
  },
  async launch(user,legal,now,requireExisting=false){
   const token=randomBytes(32).toString('base64url');
   return db.transaction(async tx=>{
    if(requireExisting){
     const old=await tx.query('SELECT 1 FROM korovin_players WHERE vk_user_id=$1 FOR UPDATE',[user.userId]);
     if(!old.rows.length)throw expired();
     const consent=await tx.query('SELECT 1 FROM korovin_legal WHERE vk_user_id=$1 AND agreement_version=$2 AND privacy_version=$3',[user.userId,legal.agreementVersion,legal.privacyVersion]);
     if(!consent.rows.length)throw expired();
    }
    await tx.query('INSERT INTO korovin_players(vk_user_id,state) VALUES($1,$2) ON CONFLICT DO NOTHING',[user.userId,JSON.stringify(newPlayer())]);
    const {rows:[p]}=await tx.query('SELECT state FROM korovin_players WHERE vk_user_id=$1 FOR UPDATE',[user.userId]);
    const state=beginVisit(p.state),showIntro=!state.seen.home;state.seen.home=true;
    // Never let a cached signed launch overwrite a more recent verified
    // choice. Local opt-out is sticky until the user explicitly enables.
    if(state.notificationOptOutAt)state.settings.notifications=false;
    else if(!state.notificationVerifiedAt||Number(user.signedAt)>state.notificationVerifiedAt)
     state.settings.notifications=user.notifications===true;
    await tx.query('UPDATE korovin_players SET state=$2,last_visit=$3,last_reminder_attempt=NULL,updated_at=now() WHERE vk_user_id=$1',[user.userId,JSON.stringify(state),new Date(now)]);
    await tx.query('INSERT INTO korovin_legal(vk_user_id,agreement_version,privacy_version) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[user.userId,legal.agreementVersion,legal.privacyVersion]);
    // Only store a hash, never the bearer token itself; no VK account profile.
    await tx.query('INSERT INTO korovin_sessions(token_hash,vk_user_id,expires_at) VALUES($1,$2,$3)',[tokenHash(token),user.userId,new Date(now+12*3600*1000)]);
    return {token,state:{...apiView(state,catalog,now),showIntro}};
   });
  },
  async deleteProfile(userId,token,now,recordDeletion){
   return db.transaction(async tx=>{
    // Lock the profile first, then re-check this session under that lock.
    const {rows:[profile]}=await tx.query('SELECT profile_generation FROM korovin_players WHERE vk_user_id=$1 FOR UPDATE',[userId]);
    if(!profile)return false;
    const valid=await tx.query('SELECT 1 FROM korovin_sessions WHERE vk_user_id=$1 AND token_hash=$2 AND expires_at>$3',[userId,tokenHash(token),new Date(now)]);
    if(!valid.rows.length)return false;
    // The confirmed deletion intent must survive a loss of this entire VDS.
    // Never acknowledge the SQL deletion if the independent journal cannot
    // confirm its marker. A verified marker followed by a SQL failure remains
    // a confirmed intent for recovery; a retry is idempotent for this generation.
    if(typeof recordDeletion!=='function')throw Object.assign(Error('deletion-journal-unavailable'),{status:503});
    try{await recordDeletion(createHash('sha256').update(profile.profile_generation).digest('hex'));}
    catch{throw Object.assign(Error('deletion-journal-unavailable'),{status:503});}
    await tx.query('DELETE FROM korovin_players WHERE vk_user_id=$1',[userId]);
    return true;
   });
  },
  async identify(token,now){
   if(!/^[A-Za-z0-9_-]{43}$/.test(token??''))return null;
   const {rows:[s]}=await db.query('SELECT vk_user_id FROM korovin_sessions WHERE token_hash=$1 AND expires_at>$2',[tokenHash(token),new Date(now)]);
   return s?.vk_user_id??null;
  },
  async getView(userId,now){
   if(session)return readPlayer(userId,(_,state)=>apiView(state,catalog,now));
   const {rows:[p]}=await db.query('SELECT state FROM korovin_players WHERE vk_user_id=$1',[userId]);
   return p?apiView(p.state,catalog,now):null;
  },
  async setNotificationPermission(userId,enabled,requestedAt,now){
   return readPlayer(userId,async(tx,state)=>{
    // A concurrent opt-out wins over an earlier in-flight verification.
    if(enabled&&state.notificationOptOutAt>=requestedAt)
     throw Object.assign(Error('notification-changed'),{status:409});
    state.settings.notifications=enabled;
    state.notificationVerifiedAt=now;
    if(enabled)delete state.notificationOptOutAt;
    else state.notificationOptOutAt=now;
    await tx.query('UPDATE korovin_players SET state=$2,updated_at=now() WHERE vk_user_id=$1',[userId,JSON.stringify(state)]);
    return apiView(state,catalog,now);
   });
  },
  async getOrders(userId){
   return readPlayer(userId,async tx=>(await tx.query('SELECT order_id,status,credited,reversed,test FROM korovin_orders WHERE vk_user_id=$1 ORDER BY created_at DESC LIMIT 30',[userId])).rows);
  },
  async withPlayerLock(playerId,work){
   return db.transaction(async tx=>{
    const {rows:[p]}=await tx.query('SELECT state FROM korovin_players WHERE vk_user_id=$1 FOR UPDATE',[playerId]);
    if(!p)throw expired();
    await checkSession(tx,playerId);
    return work({
     getState:async()=>p.state,
     async getReceipt(id){
      const {rows:[receipt]}=await tx.query('SELECT fingerprint,response FROM korovin_receipts WHERE vk_user_id=$1 AND request_id=$2',[playerId,id]);return receipt;
     },
     async commit({state,requestId,receipt}){
      await tx.query('UPDATE korovin_players SET state=$2,updated_at=now() WHERE vk_user_id=$1',[playerId,JSON.stringify(state)]);
      await tx.query('INSERT INTO korovin_receipts(vk_user_id,request_id,fingerprint,response) VALUES($1,$2,$3,$4)',[playerId,requestId,receipt.fingerprint,JSON.stringify(receipt.response)]);
      const alert=receipt.response.result?.threshold;
      if(alert?.reached)await tx.query('INSERT INTO korovin_content_alerts(set_name,set_size,threshold) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[alert.set,alert.total,alert.threshold]);
     }
    });
   });
  }
 };
}

// Remove completed order details, preserving only a replay guard. A purchase
// with spendable units or an unresolved review is still active.
export async function cleanExpired(db){
 await db.transaction(async tx=>{
  await tx.query('DELETE FROM korovin_sessions WHERE expires_at<=now()');
  await tx.query("DELETE FROM korovin_ad_attempts WHERE expires_at < now()-interval '30 days' AND redeemed_at IS NULL");
  await tx.query(`WITH expired AS (
    DELETE FROM korovin_orders o
    WHERE NOT review_needed AND status_at < now()-interval '3 years'
      AND NOT EXISTS (
       SELECT 1 FROM korovin_players p,
       LATERAL jsonb_array_elements(p.state->'paidLots') lot
       WHERE p.vk_user_id=o.vk_user_id AND lot->>'orderId'=o.order_id
       AND (lot->>'remaining')::integer>0 AND NOT o.test AND o.status='chargeable'
      )
    RETURNING test,order_id
   ) INSERT INTO korovin_processed_orders SELECT test,order_id FROM expired ON CONFLICT DO NOTHING`);
 });
}

// Recovery helper for an OFFLINE disposable database, with a validated
// complete journal export. The operator must verify snapshot age separately.
// The random profile generation (not VK ID) is the identity being removed.
export async function reconcileDeletionMarkers(db,digests){
 if(!Array.isArray(digests)||digests.some(d=>typeof d!=='string'||!/^[a-f0-9]{64}$/.test(d)))throw Error('Invalid deletion markers');
 return db.transaction(async tx=>{
  const {rows}=await tx.query(`DELETE FROM korovin_players
   WHERE encode(sha256(convert_to(profile_generation::text,'UTF8')),'hex')=ANY($1::text[])
   RETURNING 1`,[[...new Set(digests)]]);
  return rows.length;
 });
}
