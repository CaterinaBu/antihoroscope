import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {verifyLaunch} from '../server/vk-auth.mjs';
import {openDatabase,createStore,cleanExpired} from '../server/database.mjs';
import {makeHttpServer} from '../server/http.mjs';
import {stageAccess} from '../server/stage-access.mjs';
import {executeTransaction} from '../src/game/transaction.mjs';
import {dayKeyAt} from '../src/game/rules.mjs';
const now=Date.parse('2026-12-22T01:00:00Z'),secret='synthetic-test-only',appId='54305603';
const config={secret,appId,legalEnabled:true,recordDeletion:async()=>{},agreementUrl:'https://example.invalid/agreement',agreementVersion:'test1',privacyUrl:'https://example.invalid/privacy',privacyVersion:'test1',origins:['https://example.invalid']};
const catalog={predictions:{base:Array.from({length:5},(_,n)=>({id:'base-'+n,text:'Test '+n})),Овен:[{id:'aries-1',text:'Test Aries'}]},words:['мёд'],reactions:{}};
function sign(user='123',ts=Math.floor(now/1000),app=appId){
 const fields={vk_app_id:app,vk_language:'ru',vk_ts:String(ts),vk_user_id:user};
 const query=Object.keys(fields).sort().map(key=>key+'='+encodeURIComponent(fields[key])).join('&');
 return '?'+query+'&sign='+createHmac('sha256',secret).update(query).digest('base64url');
}
test('VK launch signature, app ID, expiration, tampering, duplicate params',()=>{
 const raw=sign();
 assert.equal(verifyLaunch(raw,{appId,secret,now}).userId,'123');
 assert.equal(verifyLaunch(raw.replace('123','124'),{appId,secret,now}),null);
 assert.equal(verifyLaunch(raw+'&vk_user_id=123',{appId,secret,now}),null);
 assert.equal(verifyLaunch(sign('123',Math.floor(now/1000)-86401),{appId,secret,now}),null);
 assert.equal(verifyLaunch(sign('123',Math.floor(now/1000),'54305604'),{appId,secret,now}),null);
});
test('Postgres schema, concurrent duplicate operation, threshold outbox, re-entry and consent',async()=>{
 const db=await openDatabase({local:true});
 try{
  const store=createStore(db,catalog);
  const legal={agreement:{version:'test1'},privacy:{version:'test1'}};
  assert.equal(await store.hasConsent('123',legal),false);
  const launch=await store.launch({userId:'123',notifications:false},{agreementVersion:'test1',privacyVersion:'test1'},now);
  assert.equal(launch.state.balance,10);assert.equal(launch.state.showIntro,true);
  assert.equal(await store.hasConsent('123',legal),true);
  assert.equal(await store.identify(launch.token,now),'123');
  assert.equal(await store.identify(launch.token,now+13*3600*1000),null);
  const ctx={catalog,now,day:dayKeyAt(now),rng:()=>0};
  const operation=id=>executeTransaction(store,'123',id,{type:'open',set:'base'},ctx);
  const [a,b]=await Promise.all([operation('request-1'),operation('request-1')]);
  assert.equal(a.result.prediction.id,b.result.prediction.id);
  assert.equal((await store.getView('123',now)).balance,9);
  for(let n=2;n<=5;n++)await operation('request-'+n);
  assert.equal((await store.getView('123',now)).availability.base,0);
  const alerts=(await db.query('SELECT * FROM korovin_content_alerts')).rows;
  assert.equal(alerts.length,1);assert.equal(alerts[0].threshold,4);
  await assert.rejects(()=>operation('request-6'),/set-exhausted/);
  assert.equal((await store.getView('123',now)).balance,5);
  const repeat=await store.launch({userId:'123',notifications:false},{agreementVersion:'test1',privacyVersion:'test1'},now);
  assert.equal(repeat.state.balance,5);assert.equal(repeat.state.showIntro,false);assert.deepEqual(repeat.state.lastBySet,{});
  assert.equal(repeat.state.history.base.length,5);
  const dbReceipts=(await db.query('SELECT response FROM korovin_receipts')).rows;
  assert.equal(dbReceipts.length,5);assert.equal('state' in dbReceipts[0].response,false);
 }finally{await db.close();}
});
test('HTTP session requires current approved agreement; authorized operations only',async()=>{
 const db=await openDatabase({local:true});
 const server=makeHttpServer({database:db,catalog,config,now:()=>now,rng:()=>0});
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  async function post(path,body,headers={}){return fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});}
  let r=await post('/session',{launch:sign()});assert.equal(r.status,403);assert.equal((await db.query('SELECT count(*) AS n FROM korovin_players')).rows[0].n,0);
  r=await post('/session',{launch:sign(),accepted:true,agreementVersion:'test1',privacyVersion:'test1'});assert.equal(r.status,200);const data=await r.json();assert.equal(data.state.balance,10);
  const auth={Authorization:'Bearer '+data.token,'Idempotency-Key':'request-777'};
  r=await post('/command',{type:'daily'},auth);assert.equal(r.status,200);assert.equal((await r.json()).state.balance,11);
  r=await post('/command',{type:'daily'},auth);assert.equal((await r.json()).state.balance,11);
  r=await post('/command',{type:'reward-ad'}, {...auth,'Idempotency-Key':'request-778'});assert.equal(r.status,409);
  r=await fetch(base+'/state');assert.equal(r.status,401);
  r=await fetch(base+'/state',{headers:{Authorization:auth.Authorization}});assert.equal((await r.json()).state.balance,11);
  r=await post('/session',{launch:sign()});assert.equal(r.status,200);assert.equal((await r.json()).state.balance,11);
  const other=await createStore(db,catalog).launch({userId:'456'},{agreementVersion:'test1',privacyVersion:'test1'},now);
  assert.equal((await post('/profile/delete',{confirm:true})).status,401);
  assert.equal((await post('/profile/delete',{},auth)).status,400);
  await db.query("INSERT INTO korovin_orders(order_id,test,vk_user_id,sku,votes,amount,status) VALUES('789',false,'123','example',2,10,'chargeable')");
  assert.equal((await post('/profile/delete',{confirm:true},auth)).status,200);
  assert.equal((await post('/profile/delete',{confirm:true},auth)).status,401);
  for(const table of ['players','legal','sessions','receipts','ad_attempts']){
   assert.equal((await db.query("SELECT 1 FROM korovin_"+table+" WHERE vk_user_id='123'")).rows.length,0);
  }
  assert.equal((await db.query('SELECT vk_user_id FROM korovin_orders')).rows[0].vk_user_id,null);
  assert.equal(await createStore(db,catalog).identify(other.token,now),'456');
  assert.equal((await post('/session',{launch:sign()})).status,403);
 }finally{await new Promise(resolve=>server.close(resolve));await db.close();}
});

test('retention preserves open reviews, active purchases and recent orders',async()=>{
 const db=await openDatabase({local:true});
 try{
  await db.migrate();
  await db.query(`INSERT INTO korovin_players(vk_user_id,state) VALUES('123','{"paidLots":[{"orderId":"4","remaining":3}]}')`);
  for(let id=1;id<=4;id++)await db.query(`INSERT INTO korovin_orders(order_id,test,vk_user_id,sku,votes,amount,status,review_needed,status_at)
    VALUES($1,false,'123','example',2,10,'chargeable',$2,CASE WHEN $3 THEN now() ELSE now()-interval '4 years' END)`,[String(id),id===2,id===3]);
  await cleanExpired(db);await cleanExpired(db);
  assert.deepEqual((await db.query('SELECT order_id FROM korovin_orders ORDER BY order_id')).rows.map(x=>x.order_id),['2','3','4']);
  assert.deepEqual((await db.query('SELECT order_id FROM korovin_processed_orders')).rows,[{order_id:'1'}]);
 }finally{await db.close();}
});

test('closed staging allowlist, revoked session cannot mutate a re-created profile',async()=>{
 const db=await openDatabase({local:true});
 const stage=makeHttpServer({database:db,catalog,config:{...config,testUserIds:['123']},now:()=>now,rng:()=>0});
 try{
  await new Promise(resolve=>stage.listen(0,'127.0.0.1',resolve));
  const api='http://127.0.0.1:'+stage.address().port;
  const post=(path,body,token)=>fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const accept=user=>({launch:sign(user),accepted:true,agreementVersion:'test1',privacyVersion:'test1'});
  const denied=await post('/session',accept('456'));
  assert.equal(denied.status,403);assert.equal((await denied.json()).code,'test-access-denied');
  assert.equal((await db.query('SELECT count(*) AS n FROM korovin_players')).rows[0].n,0);
  const {token}=await (await post('/session',accept('123'))).json();
  const store=createStore(db,catalog),stale=createStore(db,catalog,{token,now:()=>now});
  assert.equal(await store.identify(token,now),'123');
  assert.equal((await post('/profile/delete',{confirm:true},token)).status,200);
  assert.equal((await post('/session',{launch:sign('123')})).status,403);
  const fresh=await (await post('/session',accept('123'))).json();
  assert.equal(fresh.state.balance,10);
  // Simulate an already identified request delayed until after deletion/reentry.
  await assert.rejects(()=>executeTransaction(stale,'123','stale-request-01',{type:'daily'},{catalog,now,day:dayKeyAt(now),rng:()=>0}),/session-expired/);
  await assert.rejects(()=>stale.getView('123',now),/session-expired/);
  await assert.rejects(()=>stale.getOrders('123'),/session-expired/);
  assert.equal((await store.getView('123',now)).balance,10);
  assert.equal((await post('/profile/delete',{confirm:true},token)).status,401);
 }finally{await new Promise(resolve=>stage.close(resolve));await db.close();}
});


test('verified VK staging accepts any correctly signed ID only after current consent, integrations remain off',async()=>{
 const db=await openDatabase({local:true});
 const access=stageAccess({VK_STAGE_ACCESS:'verified',PAYMENT_MODE:'off'});
 const stage=makeHttpServer({database:db,catalog,config:{...config,testUserIds:access,payment:{mode:'off'}},now:()=>now,rng:()=>0});
 try{
  await new Promise(resolve=>stage.listen(0,'127.0.0.1',resolve));
  const api='http://127.0.0.1:'+stage.address().port;
  const post=(path,body,token,origin)=>fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(origin?{Origin:origin}:{})},body:JSON.stringify(body)});
  const accept=user=>({launch:sign(user),accepted:true,agreementVersion:'test1',privacyVersion:'test1'});
  for(const raw of ['',sign('123').replace('123','456'),sign('123',Math.floor(now/1000)-86401),sign('123',Math.floor(now/1000),'54305604')]){
   const rejected=await post('/session',{...accept('123'),launch:raw});assert.equal(rejected.status,401);assert.equal((await rejected.json()).code,'invalid-launch');
  }
  for(const id of ['123','456']){
   const r=await post('/session',{launch:sign(id)});assert.equal(r.status,403);assert.equal((await r.json()).code,'legal-consent-required');
  }
  assert.equal((await post('/session',{...accept('123'),privacyVersion:'old'})).status,403);
  assert.equal((await post('/session',accept('123'),null,'https://wrong.invalid')).status,403);
  for(const table of ['players','legal','sessions'])assert.equal((await db.query('SELECT count(*) AS n FROM korovin_'+table)).rows[0].n,0);
  const a=await post('/session',accept('123')),b=await post('/session',accept('456'));
  assert.equal(a.status,200);assert.equal(b.status,200);
  const first=await a.json(),second=await b.json();
  assert.deepEqual(first.features,{payments:false,reward:false,banner:false,notificationSettings:false});assert.deepEqual(second.features,first.features);
  assert.equal(first.state.balance,10);assert.equal(second.state.balance,10);assert.notEqual(first.token,second.token);
  assert.equal((await post('/vk/payment',{})).status,503);
  assert.equal((await post('/ad/start',{},first.token)).status,503);
  const store=createStore(db,catalog);
  assert.equal(await store.identify(first.token,now),'123');assert.equal(await store.identify(second.token,now),'456');
  assert.equal((await post('/profile/delete',{confirm:true},first.token)).status,200);
  assert.equal((await post('/session',{launch:sign('123')})).status,403);
  assert.equal((await fetch(api+'/state',{headers:{Authorization:'Bearer '+first.token}})).status,401);
  assert.equal((await fetch(api+'/state',{headers:{Authorization:'Bearer '+second.token}})).status,200);
 }finally{await new Promise(resolve=>stage.close(resolve));await db.close();}
});
