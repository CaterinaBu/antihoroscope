/**
 * Integration test for a disposable PostgreSQL database only.
 * The database name and role are checked BEFORE any schema SQL is sent.
 * No VK API calls and no real player data.
 */
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { openDatabase, createStore } from '../server/database.mjs';
import { makeHttpServer } from '../server/http.mjs';

const url=process.env.KOROVIN_TEST_DATABASE_URL;
const restore=process.argv.includes('--verify-restore');
const expectedDatabase=restore?'korovin_ci_restore':'korovin_ci';
const expectedRole='korovin_ci_app';
if(!url||new URL(url).pathname!=='/'+expectedDatabase||new URL(url).username!==expectedRole)
 throw Error('Use the disposable CI database and role only');
const appId='54305603',secret='synthetic-ci-only',now=Date.parse('2026-12-22T01:00:00Z'),userId='123456789';
const catalog={predictions:{base:Array.from({length:30},(_,i)=>({id:'ci-'+i,text:'CI sample '+i})),Овен:[]},words:['мёд'],reactions:{}};
const config={appId,secret,origins:['https://example.invalid'],legalEnabled:true,agreementUrl:'https://example.invalid/terms',agreementVersion:'ci1',privacyUrl:'https://example.invalid/privacy',privacyVersion:'ci1'};
const fields={vk_app_id:appId,vk_ts:String(Math.floor(now/1000)),vk_user_id:userId};
const query=Object.entries(fields).sort().map(([key,val])=>key+'='+encodeURIComponent(val)).join('&');
const launch=query+'&sign='+createHmac('sha256',secret).update(query).digest('base64url');
const db=await openDatabase({url,expectedDatabase,expectedRole});
let server;
try{
 const store=createStore(db,catalog);
 if(restore){
  const view=await store.getView(userId,now);
  assert.equal(view.balance,0);
  assert.equal(view.openedCount,10);
  assert.equal(view.history.base.length,10);
  assert.equal(Number((await db.query('SELECT count(*) AS n FROM korovin_receipts')).rows[0].n),10);
  assert.equal(await store.hasConsent(userId,{agreement:{version:'ci1'},privacy:{version:'ci1'}}),true);
  assert.equal(Number((await db.query('SELECT count(*) AS n FROM korovin_sessions')).rows[0].n),2);
  console.log('PostgreSQL restored database: state, receipt count, consents and sessions verified.');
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
  console.log('PostgreSQL: 20 duplicate requests + 10 concurrent distinct requests, exact balance/receipts/history, rollback and two sessions verified in '+(Date.now()-start)+' ms (CI smoke, not VDS load benchmark).');
 }
}finally{
 if(server)await new Promise(resolve=>server.close(resolve));
 await db.close();
}
