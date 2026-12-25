// Send precisely one clearly labelled real test notification from the app,
// only to the already configured owner after verified app permission.
// No new profiles, no data or scheduling changes, never show tokens.
import {readFileSync,lstatSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {sendAppNotification,checkAppNotificationPermission} from '../server/notifications.mjs';
try{
 assert.equal(process.getuid(),0);
 assert.deepEqual(process.argv.slice(2),['--confirmed-one-test-notification']);
 const path='/etc/korovin-stage/api.env',stat=lstatSync(path);
 assert.ok(stat.isFile()&&!stat.isSymbolicLink());assert.equal(stat.uid,0);assert.equal(stat.mode&0o777,0o600);
 const env=Object.fromEntries(readFileSync(path,'utf8').split(/\r?\n/).filter(line=>/^[A-Z_]+=/.test(line)).map(line=>[line.slice(0,line.indexOf('=')),line.slice(line.indexOf('=')+1)]));
 assert.equal(env.DB_EXPECTED_NAME,'korovin_stage');assert.equal(env.DB_EXPECTED_ROLE,'korovin_stage_app');assert.equal(env.VK_APP_ID,'54305603');
 assert.equal(env.VK_STAGE_ACCESS,'integration-test');assert.equal(env.LEGAL_ENABLED,'true');assert.equal(env.REMINDERS_ENABLED,'true');assert.equal(env.CONTENT_ALERTS_ENABLED,'true');
 assert.equal(env.NOTIFICATION_SETTINGS,'true');assert.ok(env.VK_SERVICE_TOKEN);assert.equal(env.VK_ADMIN_MESSAGE_TOKEN,undefined);
 const id=env.VK_ADMIN_USER_ID;assert.equal(id,env.VK_INTEGRATION_TEST_USER_ID);assert.ok(/^[1-9]\d{0,18}$/.test(id));
 const allowed=execFileSync('runuser',['-u','postgres','--','psql','-X','-qAt','-v','ON_ERROR_STOP=1','-d','korovin_stage','-c',"SELECT count(*) FROM korovin_players WHERE vk_user_id='"+id+"' AND state->'settings'->>'notifications'='true'"],{encoding:'utf8'}).trim();
 if(allowed!=='1'){console.log('App notification permission not recorded. Enable notifications in game settings and wait for confirmed status. No message sent.');process.exitCode=1;}
 else if(!await checkAppNotificationPermission({serviceToken:env.VK_SERVICE_TOKEN,userId:id})){
  console.log('VK has not granted application notification permission. No notification sent.');process.exitCode=1;
 }else{
  const ok=await sendAppNotification({serviceToken:env.VK_SERVICE_TOKEN,userId:id,message:'Антигороскоп: это тестовое уведомление от приложения. Проверяем доставку оповещений; игровой запас не изменён.'});
  if(!ok){console.log('VK did not confirm delivery to the configured recipient.');process.exitCode=1;}
  else console.log('VK confirmed app notification for the configured recipient. No profile, progress or outbox state changed.');
 }
}catch(e){
 const safe=Number.isInteger(e?.vkCode)?'VK API error '+e.vkCode:/^vk-error(?: [0-9]+)?$|^vk-http$/.test(e?.message??'')?e.message:'precheck or connection failed';
 console.error('App notification test not confirmed:',safe);process.exitCode=1;
}
