// Local operator-only synthetic check with the real server configuration.
// Never prints secrets, signatures, user IDs or personal data, and never
// creates a profile or calls VK. Real signed VK entry is tested separately.
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import assert from 'node:assert/strict';
try{
 const env=Object.fromEntries(readFileSync('/etc/korovin-stage/api.env','utf8').split(/\r?\n/).filter(line=>/^[A-Z_]+=/.test(line)).map(line=>[line.slice(0,line.indexOf('=')),line.slice(line.indexOf('=')+1)]));
 const origin='https://korovin.83-222-25-70.sslip.io';
 assert.equal(env.LEGAL_ENABLED,'true');
 assert.equal(env.VK_APP_ID,'54305603');assert.ok(env.VK_APP_SECRET);
 assert.equal(env.APP_ORIGINS,origin);
 assert.equal(env.VK_STAGE_ACCESS,'verified');assert.equal(env.VK_TEST_USER_IDS,'');
 assert.equal(env.PAYMENT_MODE,'off');
 for(const flag of ['BANNER_ENABLED','NOTIFICATION_SETTINGS','REMINDERS_ENABLED','CONTENT_ALERTS_ENABLED'])assert.equal(env[flag],'false');
 const ids=['9999999999999999999','9999999999999999998'];
 const ts=Math.floor(Date.now()/1000);
 const signed=(id,stamp=ts,appId=env.VK_APP_ID)=>{
  const query='vk_app_id='+appId+'&vk_ts='+stamp+'&vk_user_id='+id;
  return '?'+query+'&sign='+createHmac('sha256',env.VK_APP_SECRET).update(query).digest('base64url');
 };
 const post=(path,body,requestOrigin=origin)=>fetch(origin+'/api'+path,{
  method:'POST',headers:{'Content-Type':'application/json',Origin:requestOrigin},
  body:JSON.stringify(body),signal:AbortSignal.timeout(10000)
 });
 const config=await fetch(origin+'/api/config',{signal:AbortSignal.timeout(10000)});
 assert.equal(config.status,200);
 assert.deepEqual(await config.json(),{legal:{agreement:{url:env.AGREEMENT_URL,version:env.AGREEMENT_VERSION},privacy:{url:env.PRIVACY_URL,version:env.PRIVACY_VERSION}},available:true});
 const unsigned=await post('/session',{});assert.equal(unsigned.status,401);assert.equal((await unsigned.json()).code,'invalid-launch');
 // No real requests or accepted current consent here: the live stage must stay empty.
 for(const launch of [signed(ids[0]).replace(ids[0],ids[1]),signed(ids[0],ts-86401),signed(ids[0],ts,'54305604')]){
  const invalid=await post('/session',{launch});assert.equal(invalid.status,401);assert.equal((await invalid.json()).code,'invalid-launch');
 }
 for(const id of ids){
  const beforeConsent=await post('/session',{launch:signed(id)});
  assert.equal(beforeConsent.status,403);assert.equal((await beforeConsent.json()).code,'legal-consent-required');
 }
 const oldVersions=await post('/session',{launch:signed(ids[0]),accepted:true,agreementVersion:'unapproved-probe-version',privacyVersion:'unapproved-probe-version'});
 assert.equal(oldVersions.status,403);assert.equal((await oldVersions.json()).code,'legal-consent-required');
 const foreign=await post('/session',{},'https://example.invalid');assert.equal(foreign.status,403);
 const payment=await post('/vk/payment',{});assert.equal(payment.status,503);
 console.log('Verified VK HTTPS: invalid/tampered/expired/wrong-app launch rejected, two synthetic IDs reach consent, old versions rejected, CORS and disabled payment verified.');
}catch{console.error('Verified VK HTTPS probe failed; no credentials or identifiers printed.');process.exitCode=1;}
