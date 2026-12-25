// Bounded, isolated PostgreSQL + HTTP rehearsal, not a production capacity
// claim. Only synthetic account IDs and a dedicated disposable database.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {openDatabase} from '../server/database.mjs';
import {makeHttpServer} from '../server/http.mjs';
import {catalog} from '../server/catalog.mjs';
const url=process.env.KOROVIN_LOAD_DATABASE_URL,expectedDatabase='korovin_ci_load',expectedRole='korovin_ci_load_app';
if(!url||new URL(url).pathname!=='/'+expectedDatabase||new URL(url).username!==expectedRole)throw Error('Use dedicated disposable load database only');
const db=await openDatabase({url,expectedDatabase,expectedRole});
let server;
try{
 const {rows:[empty]}=await db.query('SELECT count(*) AS n FROM korovin_players');assert.equal(Number(empty.n),0);
 const appId='54305603',secret='synthetic-load-only',version='load1',ids=Array.from({length:35},(_,i)=>String(9000000000000+i));
 const config={appId,secret,origins:[],testUserIds:ids,legalEnabled:true,agreementUrl:'https://example.invalid/agreement',agreementVersion:version,privacyUrl:'https://example.invalid/privacy',privacyVersion:version,recordDeletion:async()=>{throw Error('No deletions in load probe');}};
 server=makeHttpServer({database:db,catalog,config});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const base='http://127.0.0.1:'+server.address().port;
 async function request(latency,path,{body,token,id}={}){
  const time=performance.now(),response=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(id?{'Idempotency-Key':id}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)});
  const data=await response.json();latency.push(performance.now()-time);assert.equal(response.status,200);return data;
 }
 let offset=0;
 for(const concurrent of [5,10,20]){
  const group=ids.slice(offset,offset+concurrent),latency=[],started=performance.now();offset+=concurrent;
  await Promise.all(group.map(async(id)=>{
   const query='vk_app_id='+appId+'&vk_ts='+Math.floor(Date.now()/1000)+'&vk_user_id='+id;
   const launch='?'+query+'&sign='+createHmac('sha256',secret).update(query).digest('base64url');
   const session=await request(latency,'/session',{body:{launch,accepted:true,agreementVersion:version,privacyVersion:version}});
   assert.equal(session.state.balance,10);
   const body={type:'open',set:'base'},token=session.token;
   for(let i=0;i<5;i++)await request(latency,'/command',{body,token,id:'capacity-open-'+i});
   await request(latency,'/command',{body,token,id:'capacity-open-0'});
   const {state}=await request(latency,'/state',{token});
   assert.equal(state.balance,5);assert.equal(state.openedCount,5);
  }));
  latency.sort((a,b)=>a-b);const p95=latency[Math.ceil(latency.length*.95)-1],max=latency.at(-1);
  console.log(`Concurrency ${concurrent}: ${latency.length} requests, p95 ${Math.round(p95)} ms, max ${Math.round(max)} ms, elapsed ${Math.round(performance.now()-started)} ms, 0 errors.`);
  // Conservative chosen gate for a small invited cohort, not a service SLA.
  assert.ok(p95<=2000&&max<=5000,'Bounded capacity latency gate failed; stop before larger cohort');
  await new Promise(resolve=>setTimeout(resolve,1000));
 }
 const {rows:[row]}=await db.query('SELECT (SELECT count(*) FROM korovin_players) AS players,(SELECT count(*) FROM korovin_receipts) AS receipts,(SELECT count(*) FROM korovin_legal) AS consents');
 assert.deepEqual([Number(row.players),Number(row.receipts),Number(row.consents)],[35,175,35]);
 console.log('BOUNDED CAPACITY PASSED: 35 synthetic players, 280 HTTP requests, 175 unique opens; no real users/VK/S3 or production capacity claim.');
}finally{
 if(server)await new Promise(resolve=>server.close(resolve));
 await db.close();
}
