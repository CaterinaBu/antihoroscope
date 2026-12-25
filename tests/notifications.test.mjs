import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase,createStore} from '../server/database.mjs';
import {runNotifications,reminderEligible,createVkSender} from '../server/notifications.mjs';
import {newPlayer,DAY_MS} from '../src/game/rules.mjs';
const now=Date.parse('2026-12-22T00:00:00Z'),catalog={predictions:{base:[{id:'id',text:'phrase'}]},words:['мёд'],reactions:{}};
test('reminders require permission, first result, daily gift, three days and one attempt per absence; admin alert one attempt',async()=>{
 const db=await openDatabase({local:true});
 try{
  const state=newPlayer();state.openedCount=1;state.settings.notifications=true;
  const old=new Date(now-3*DAY_MS);
  await db.query('INSERT INTO korovin_players(vk_user_id,state,last_visit) VALUES($1,$2,$3)',['123',JSON.stringify(state),old]);
  await db.query("INSERT INTO korovin_content_alerts(set_name,set_size,threshold) VALUES('base',1000,800)");
  let calls=0,adminCalls=0;
  const sender={reminder:async id=>{assert.equal(id,'123');calls++;return true;},admin:async()=>{adminCalls++;return true;}};
  assert.deepEqual(await runNotifications(db,sender,now),{sent:1,alerts:1});
  assert.deepEqual(await runNotifications(db,sender,now),{sent:0,alerts:0});
  assert.equal(calls,1);assert.equal(adminCalls,1);
  const store=createStore(db,catalog);
  await store.launch({userId:'123',notifications:true,signedAt:now},{agreementVersion:'v1',privacyVersion:'v1'},now);
  assert.deepEqual(await runNotifications(db,sender,now+DAY_MS),{sent:0,alerts:0});
  assert.deepEqual(await runNotifications(db,sender,now+3*DAY_MS),{sent:1,alerts:0});
  state.settings.notifications=false;
  assert.equal(reminderEligible({state,last_visit:old},now),false);
 }finally{await db.close();}
});
test('both reminders and content alerts use the same app token and secure.sendNotification',async()=>{
 const calls=[];
 const sender=createVkSender({serviceToken:'fake-service',alertsEnabled:true,adminId:'456',fetcher:async(url,opts)=>{
  const body=Object.fromEntries(opts.body);calls.push({url,body});
  return {ok:true,json:async()=>({response:[Number(body.user_id)]})};
 }});
 assert.equal(await sender.reminder('123'),true);
 assert.equal(await sender.admin({set_name:'base',set_size:1000,threshold:800}),true);
 assert.equal(calls[0].body.user_id,'123');assert.equal(calls[1].body.user_id,'456');
 assert.ok(calls.every(c=>c.url.endsWith('/secure.sendNotification')&&c.body.access_token==='fake-service'));
 assert.equal(createVkSender({}).admin,null);
 assert.equal(createVkSender({serviceToken:'fake-service',remindersEnabled:false}).reminder,null);
 assert.equal(createVkSender({serviceToken:'fake-service',alertsEnabled:false,adminId:'456'}).admin,null);
});

test('owner cannot receive a content alert before app permission; pending alert retained',async()=>{
 const db=await openDatabase({local:true});
 try{
  const store=createStore(db,catalog),versions={agreementVersion:'v1',privacyVersion:'v1'};
  await store.launch({userId:'123',notifications:false},versions,now);
  await db.query("INSERT INTO korovin_content_alerts(set_name,set_size,threshold) VALUES('base',1000,800)");
  let calls=0;const sender={admin:async()=>{calls++;return true;}};
  assert.deepEqual(await runNotifications(db,sender,now,{adminUserId:'123'}),{sent:0,alerts:0});
  assert.equal((await db.query('SELECT attempted_at FROM korovin_content_alerts')).rows[0].attempted_at,null);
  await store.launch({userId:'123',notifications:true,signedAt:now},versions,now);
  assert.deepEqual(await runNotifications(db,sender,now,{adminUserId:'123'}),{sent:0,alerts:1});
  assert.deepEqual(await runNotifications(db,sender,now,{adminUserId:'123'}),{sent:0,alerts:0});
  assert.equal(calls,1);
 }finally{await db.close();}
});

test('staging reminder target does not touch other eligible users',async()=>{
 const db=await openDatabase({local:true});
 try{
  const state=newPlayer();state.openedCount=1;state.settings.notifications=true;
  for(const id of ['123','456'])await db.query('INSERT INTO korovin_players(vk_user_id,state,last_visit) VALUES($1,$2,$3)',[id,JSON.stringify(state),new Date(now-3*DAY_MS)]);
  const calls=[];
  const sender={reminder:async id=>{calls.push(id);return true;}};
  assert.deepEqual(await runNotifications(db,sender,now,{reminderUserId:'123'}),{sent:1,alerts:0});
  assert.deepEqual(calls,['123']);
  assert.equal((await db.query("SELECT last_reminder_attempt FROM korovin_players WHERE vk_user_id='456'")).rows[0].last_reminder_attempt,null);
 }finally{await db.close();}
});
