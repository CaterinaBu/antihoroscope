/**
 * Integration test for a disposable PostgreSQL database only.
 * The database name and role are checked BEFORE any schema SQL is sent.
 * No VK API calls and no real player data.
 */
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { openDatabase, createStore, cleanExpired } from '../server/database.mjs';
import { makeHttpServer } from '../server/http.mjs';

const url=process.env.KOROVIN_TEST_DATABASE_URL;
const restore=process.argv.includes('--verify-restore');
const reconcile=process.argv.includes('--reconcile-deletion');
const deletion=process.argv.includes('--verify-deletion');
const expectedDatabase=restore||reconcile?'korovin_ci_restore':'korovin_ci';
const expectedRole='korovin_ci_app';
if(!url||new URL(url).pathname!=='/'+expectedDatabase||new URL(url).username!==expectedRole)
 throw Error('Use the disposable CI database and role only');
const appId='54305603',secret='synthetic-ci-only',now=Date.now(),userId='123456789',otherId='987654321',outsider='555555555';
const catalog={predictions:{base:Array.from({length:30},(_,i)=>({id:'ci-'+i,text:'CI sample '+i})),Овен:[]},words:['мёд'],reactions:{}};
const config={appId,secret,testUserIds:[userId,otherId],origins:['https://example.invalid'],legalEnabled:true,agreementUrl:'https://example.invalid/terms',agreementVersion:'ci1',privacyUrl:'https://example.invalid/privacy',privacyVersion:'ci1'};
function signed(id=userId){
 const fields={vk_app_id:appId,vk_ts:String(Math.floor(now/1000)),vk_user_id:id};
 const query=Object.entries(fields).sort().map(([key,val])=>key+'='+encodeURIComponent(val)).join('&');
 return query+'&sign='+createHmac('sha256',secret).update(query).digest('base64url');
}
const launch=signed();
const accepted=id=>({launch:signed(id),accepted:true,agreementVersion:'ci1',privacyVersion:'ci1'});
const tables=['players','sessions','receipts','legal','content_alerts','processed_orders','orders','ad_attempts'];
async function counts(db){return Object.fromEntries(await Promise.all(tables.map(async t=>[t,Number((await db.query('SELECT count(*) AS n FROM korovin_'+t)).rows[0].n)])));}
async function verifySeed(db,store){
 const view=await store.getView(userId,now);
 assert.equal(view.balance,0);assert.equal(view.openedCount,10);assert.equal(view.history.base.length,10);
 assert.equal((await store.getView(otherId,now)).balance,11);
 assert.equal(await store.hasConsent(userId,{agreement:{version:'ci1'},privacy:{version:'ci1'}}),true);
 assert.deepEqual(await counts(db),{players:2,sessions:4,receipts:11,legal:2,content_alerts:1,processed_orders:1,orders:3,ad_attempts:3});
 const {rows:[order]}=await db.query("SELECT vk_user_id,amount,status FROM korovin_orders WHERE order_id='1001'");
 assert.deepEqual(order,{vk_user_id:userId,amount:10,status:'chargeable'});
 assert.equal((await db.query("SELECT provider_receipt FROM korovin_ad_attempts WHERE attempt_id='ci-ad-1'")).rows[0].provider_receipt,'ci-provider');
 assert.equal((await db.query("SELECT threshold FROM korovin_content_alerts WHERE set_name='base'")).rows[0].threshold,24);
}
async function verifyDeleted(db,store){
 for(const t of ['players','sessions','receipts','legal','ad_attempts'])
  assert.equal((await db.query('SELECT 1 FROM korovin_'+t+' WHERE vk_user_id=$1',[userId])).rows.length,0,'Deleted profile retained in '+t);
 const {rows:[order]}=await db.query("SELECT vk_user_id,amount,status FROM korovin_orders WHERE order_id='1001'");
 assert.deepEqual(order,{vk_user_id:null,amount:10,status:'chargeable'});
 assert.equal((await store.getView(otherId,now)).balance,11);
 assert.equal(await store.hasConsent(otherId,{agreement:{version:'ci1'},privacy:{version:'ci1'}}),true);
 assert.equal((await db.query("SELECT 1 FROM korovin_orders WHERE order_id='1003' AND review_needed")).rows.length,1);
 assert.deepEqual((await db.query('SELECT order_id FROM korovin_processed_orders ORDER BY order_id')).rows.map(x=>x.order_id),['1002','1099']);
 assert.equal((await db.query("SELECT 1 FROM korovin_ad_attempts WHERE attempt_id='ci-ad-other'")).rows.length,0);
 assert.equal((await db.query("SELECT 1 FROM korovin_sessions WHERE token_hash='ci-expired-session'")).rows.length,0);
 assert.ok(Number((await db.query('SELECT count(*) AS n FROM korovin_sessions WHERE vk_user_id=$1',[otherId])).rows[0].n)>=1);
 assert.equal((await db.query("SELECT 1 FROM korovin_content_alerts WHERE set_name='base'")).rows.length,1);
}

const db=await openDatabase({url,expectedDatabase,expectedRole});
let server;
try{
 const store=createStore(db,catalog);
 if(restore){
  await verifySeed(db,store);
  console.log('PostgreSQL restored database: all eight tables and synthetic profile, order, ad, replay guard and consent records verified.');
 }else if(reconcile){
  // Exercise the recovery procedure ONLY on a disposable restore database,
  // with a known deletion established on the source in the preceding test.
  await verifySeed(db,store);
  await db.transaction(async tx=>{await tx.query('DELETE FROM korovin_players WHERE vk_user_id=$1',[userId]);});
  await cleanExpired(db);await verifyDeleted(db,store);
  console.log('Pre-deletion dump reconciliation PASS: known deleted profile removed again, unrelated profile/order retained.');
 }else if(deletion){
  await verifySeed(db,store);
  server=makeHttpServer({database:db,catalog,config,now:()=>now,rng:()=>0});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const api='http://127.0.0.1:'+server.address().port;
  const post=(path,body,token,id)=>fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(id?{'Idempotency-Key':id}:{})},body:JSON.stringify(body)});
  const forbidden=await post('/session',accepted(outsider));assert.equal(forbidden.status,403);assert.equal((await forbidden.json()).code,'test-access-denied');
  const a=await (await post('/session',{launch})).json(),b=await (await post('/session',{launch})).json();
  const other=await (await post('/session',{launch:signed(otherId)})).json();
  assert.equal((await post('/profile/delete',{confirm:false},a.token)).status,400);
  assert.equal((await post('/profile/delete',{confirm:true})).status,401);
  assert.equal((await post('/profile/delete',{confirm:true},a.token)).status,200);
  assert.equal((await post('/profile/delete',{confirm:true},a.token)).status,401);
  for(const token of [a.token,b.token]){
   assert.equal((await fetch(api+'/state',{headers:{Authorization:'Bearer '+token}})).status,401);
   assert.equal((await post('/command',{type:'daily'},token,'deleted-ci-command')).status,401);
  }
  assert.equal((await fetch(api+'/state',{headers:{Authorization:'Bearer '+other.token}})).status,200);
  assert.equal((await post('/session',{launch})).status,403);
  const fresh=await (await post('/session',accepted(userId))).json();
  assert.equal(fresh.state.balance,10);assert.equal(fresh.state.openedCount,0);
  assert.equal((await post('/profile/delete',{confirm:true},b.token)).status,401);
  assert.equal((await post('/profile/delete',{confirm:true},fresh.token)).status,200);
  await cleanExpired(db);await cleanExpired(db);await verifyDeleted(db,store);
  console.log('Deletion PASS: explicit confirmation, all sessions revoked, re-entry consent and fresh balance, foreign profile and detached order retained; cleanup/replay guard verified.');
 }else{
  // Never delete rows: fail closed if the database has been used previously.
  assert.equal(Number((await db.query('SELECT count(*) AS n FROM korovin_players')).rows[0].n),0,'CI database must be empty');
  await assert.rejects(()=>openDatabase({url,expectedDatabase:'wrong_database',expectedRole}),/identity mismatch/);
  server=makeHttpServer({database:db,catalog,config,now:()=>now,rng:()=>0});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const api='http://127.0.0.1:'+server.address().port;
  const post=(path,body,headers={})=>fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  assert.equal((await fetch(api+'/ready')).status,200);
  assert.equal((await post('/session',{launch})).status,403);
  assert.equal(Number((await db.query('SELECT count(*) AS n FROM korovin_players')).rows[0].n),0);
  const first=await post('/session',{launch,accepted:true,agreementVersion:'ci1',privacyVersion:'ci1'});
  assert.equal(first.status,200);const a=await first.json();assert.equal(a.state.balance,10);
  const second=await post('/session',{launch});assert.equal(second.status,200);const b=await second.json();
  const op=(id,token)=>post('/command',{type:'open',set:'base'},{Authorization:'Bearer '+token,'Idempotency-Key':id});
  const start=Date.now();
  const duplicates=await Promise.all(Array.from({length:20},(_,i)=>op('ci-duplicate-001',i%2?a.token:b.token)));
  assert.ok(duplicates.every(r=>r.status===200));
  const dupBodies=await Promise.all(duplicates.map(r=>r.json()));
  assert.ok(dupBodies.every(r=>r.result.prediction.id===dupBodies[0].result.prediction.id));
  assert.equal((await store.getView(userId,now)).balance,9);
  const distinct=await Promise.all(Array.from({length:10},(_,i)=>op('ci-distinct-'+String(i).padStart(2,'0'),i%2?a.token:b.token)));
  assert.equal(distinct.filter(r=>r.status===200).length,9);
  assert.equal(distinct.filter(r=>r.status===409).length,1);
  const view=await store.getView(userId,now);
  assert.equal(view.balance,0);assert.equal(view.openedCount,10);assert.equal(new Set(view.history.base).size,10);
  assert.equal(Number((await db.query('SELECT count(*) AS n FROM korovin_receipts')).rows[0].n),10);
  // A throwing work callback must not commit a partial SQL update.
  await assert.rejects(()=>db.transaction(async tx=>{
   await tx.query('UPDATE korovin_players SET state=jsonb_set(state,\'{balance}\',\'999\') WHERE vk_user_id=$1',[userId]);
   throw Error('rollback-probe');
  }),/rollback-probe/);
  assert.equal((await store.getView(userId,now)).balance,0);
  const other=await (await post('/session',accepted(otherId))).json();
  assert.equal((await post('/command',{type:'daily'},{Authorization:'Bearer '+other.token,'Idempotency-Key':'ci-other-daily-001'})).status,200);
  await db.query("INSERT INTO korovin_sessions(token_hash,vk_user_id,expires_at) VALUES('ci-expired-session',$1,now()-interval '1 hour')",[otherId]);
  await db.query("INSERT INTO korovin_content_alerts(set_name,set_size,threshold) VALUES('base',30,24)");
  await db.query("INSERT INTO korovin_processed_orders(test,order_id) VALUES(false,'1099')");
  await db.query(`INSERT INTO korovin_orders(order_id,test,vk_user_id,sku,votes,amount,status,review_needed,status_at)
   VALUES('1001',false,$1,'ci-pack',2,10,'chargeable',false,now()),
         ('1002',false,$2,'ci-pack',2,10,'canceled',false,now()-interval '4 years'),
         ('1003',false,$2,'ci-pack',2,10,'chargeable',true,now()-interval '4 years')`,[userId,otherId]);
  await db.query(`INSERT INTO korovin_ad_attempts(attempt_id,vk_user_id,set_name,expires_at,redeemed_at,provider_receipt)
   VALUES('ci-ad-1',$1,'base',now()+interval '1 hour',now(),'ci-provider'),
         ('ci-ad-2',$1,'base',now()+interval '1 hour',NULL,NULL),
         ('ci-ad-other',$2,'base',now()-interval '31 days',NULL,NULL)`,[userId,otherId]);
  await verifySeed(db,store);
  console.log('PostgreSQL: 20 duplicate requests + 10 concurrent distinct requests, exact balance/receipts/history, rollback and two sessions verified in '+(Date.now()-start)+' ms (CI smoke, not VDS load benchmark).');
 }
}finally{
 if(server)await new Promise(resolve=>server.close(resolve));
 await db.close();
}
