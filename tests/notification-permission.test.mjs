import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {checkAppNotificationPermission} from '../server/notifications.mjs';
import {setNotificationPermission} from '../src/client/bridge.mjs';
import {openDatabase,createStore} from '../server/database.mjs';
import {makeHttpServer} from '../server/http.mjs';
const catalog={predictions:{base:[{id:'base-1',text:'Test'}]},words:['мёд'],reactions:{}};
test('permission bridge uses actual supported method, handles rejection and always settles',async()=>{
 const calls=[];
 const bridge={isEmbedded:()=>true,supportsAsync:async method=>{calls.push(method);return true;},supports:()=>true,send:async method=>{calls.push(method);return {result:true};}};
 assert.deepEqual(await setNotificationPermission(true,bridge,20),{status:'confirmed'});
 assert.deepEqual(calls,['VKWebAppAllowNotifications','VKWebAppAllowNotifications']);
 assert.deepEqual(await setNotificationPermission(false,{...bridge,send:async()=>({result:false})},20),{status:'declined'});
 assert.deepEqual(await setNotificationPermission(true,{...bridge,send:async()=>{throw {error_type:'client_error',error_data:{error_code:4}};}},20),{status:'declined'});
 assert.deepEqual(await setNotificationPermission(true,{...bridge,send:async()=>{throw {error_type:'api_error',error_data:{error_code:15}};}},20),{status:'failed',code:15});
 assert.deepEqual(await setNotificationPermission(true,{...bridge,send:async()=>{throw {error_type:'client_error',error_data:{error_code:6,error_reason:'VKWebAppAllowNotifications. Unsupported platform. Notifications are not allowed for untrusted apps.'}};}},20),{status:'untrusted'});
 assert.deepEqual(await setNotificationPermission(true,{...bridge,send:async()=>{throw {error_type:'api_error',error_data:{error_code:6,error_msg:'Too many requests per second'}};}},20),{status:'failed',code:6});
 assert.deepEqual(await setNotificationPermission(true,{...bridge,send:()=>new Promise(()=>{})},10),{status:'timeout'});
 assert.deepEqual(await setNotificationPermission(true,{...bridge,supportsAsync:()=>new Promise(()=>{})},10),{status:'confirmed'});
 assert.deepEqual(await setNotificationPermission(true,{...bridge,supportsAsync:async()=>false},20),{status:'unsupported'});
});
test('VK service API verifies real permission, rejects malformed responses and never exposes token',async()=>{
 const params={serviceToken:'synthetic-service',userId:'123'};
 let value=true;
 const fake=async(url,{body,method,signal})=>{
  assert.equal(url,'https://api.vk.com/method/apps.isNotificationsAllowed');assert.equal(method,'POST');assert.ok(signal);
  assert.equal(body.get('user_id'),'123');assert.equal(body.get('access_token'),params.serviceToken);
  return {ok:true,json:async()=>({response:{is_allowed:value}})};
 };
 assert.equal(await checkAppNotificationPermission({...params,fetcher:fake}),true);
 value=0;assert.equal(await checkAppNotificationPermission({...params,fetcher:fake}),false);
 value='true';await assert.rejects(checkAppNotificationPermission({...params,fetcher:fake}),/vk-check-unavailable/);
 await assert.rejects(checkAppNotificationPermission({...params,fetcher:async()=>({ok:true,json:async()=>({error:{error_code:5,error_msg:'secret details'}})})}),e=>e.message==='vk-check-unavailable'&&e.vkCode===5);
});
test('authenticated permission changes require VK confirmation, persist on devices, and reject stale launch and foreign targets',async()=>{
 let now=Date.now(),allowed=false,checked=[],fail=false,waitCheck;
 const appId='54305603',secret='test-secret',versions={agreementVersion:'v1',privacyVersion:'v1'};
 const db=await openDatabase({local:true});
 const config={appId,secret,legalEnabled:true,recordDeletion:async()=>{},agreementUrl:'https://example.invalid/a',agreementVersion:'v1',privacyUrl:'https://example.invalid/p',privacyVersion:'v1',notificationSettings:true,verifyNotificationPermission:async id=>{checked.push(id);if(fail)throw Object.assign(Error('private'),{vkCode:5});if(waitCheck)await waitCheck;return allowed;}};
 const server=makeHttpServer({database:db,catalog,config,now:()=>now});
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port;
  function signed(flag,ts=Math.floor(now/1000)){
   const q='vk_app_id='+appId+'&vk_are_notifications_enabled='+flag+'&vk_ts='+ts+'&vk_user_id=123';
   return '?'+q+'&sign='+createHmac('sha256',secret).update(q).digest('base64url');
  }
  const post=(path,body,token)=>fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const initial=signed(0);
  const launch=await (await post('/session',{launch:initial,accepted:true,...versions})).json(),token=launch.token;
  const other=await createStore(db,catalog).launch({userId:'456',notifications:false},versions,now);
  const permission=(enabled,t=token)=>post('/notifications/permission',{enabled},t);
  assert.equal((await permission(true,'invalid')).status,401);
  assert.equal((await post('/notifications/permission',{enabled:true,userId:'456'},token)).status,400);
  assert.equal((await permission(true)).status,409);
  assert.equal((await createStore(db,catalog).getView('123',now)).settings.notifications,false);
  fail=true;let response=await permission(true);assert.equal(response.status,503);assert.deepEqual(await response.json(),{code:'notification-check-unavailable',vkCode:5});fail=false;
  allowed=true;now+=1000;response=await permission(true);assert.equal(response.status,200);assert.equal((await response.json()).state.settings.notifications,true);
  const stale=await (await post('/session',{launch:initial})).json();assert.equal(stale.state.settings.notifications,true);
  assert.ok(checked.every(id=>id==='123'));
  assert.equal((await createStore(db,catalog).getView('456',now)).settings.notifications,false);
  now+=1000;assert.equal((await permission(false,stale.token)).status,200);
  now+=2000;const newer=await (await post('/session',{launch:signed(1)})).json();assert.equal(newer.state.settings.notifications,false);
  now+=1000;assert.equal((await permission(true,newer.token)).status,200);
  // An opt-out made during an older enable verification wins.
  let unblock;waitCheck=new Promise(r=>unblock=r);now+=1000;
  const underway=permission(true);while(checked.length<5)await new Promise(r=>setTimeout(r,1));
  now+=1000;assert.equal((await permission(false,newer.token)).status,200);unblock();assert.equal((await underway).status,409);
  const view=await createStore(db,catalog).getView('123',now);assert.equal(view.settings.notifications,false);assert.equal(view.balance,10);assert.equal('notificationVerifiedAt' in view,false);
  assert.equal((await createStore(db,catalog).identify(other.token,now)),'456');
 }finally{await new Promise(r=>server.close(r));await db.close();}
});
