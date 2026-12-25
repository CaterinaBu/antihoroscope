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
 const ids=env.VK_TEST_USER_IDS.split(',');
 assert.ok(ids.length>0);
 const outsider=['9999999999999999999','9999999999999999998','9999999999999999997'].find(x=>!ids.includes(x));
 assert.ok(outsider);
 const signed=id=>{
  const query='vk_app_id='+env.VK_APP_ID+'&vk_ts='+Math.floor(Date.now()/1000)+'&vk_user_id='+id;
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
 const denied=await post('/session',{launch:signed(outsider),accepted:true,agreementVersion:env.AGREEMENT_VERSION,privacyVersion:env.PRIVACY_VERSION});
 assert.equal(denied.status,403);assert.equal((await denied.json()).code,'test-access-denied');
 const beforeConsent=await post('/session',{launch:signed(ids[0])});
 assert.equal(beforeConsent.status,403);assert.equal((await beforeConsent.json()).code,'legal-consent-required');
 const foreign=await post('/session',{},'https://example.invalid');assert.equal(foreign.status,403);
 const payment=await post('/vk/payment',{});assert.equal(payment.status,503);
 console.log('Closed HTTPS: current documents, unsigned/rejected account, pre-consent gate, CORS and disabled payment verified.');
}catch{console.error('Closed HTTPS probe failed; no credentials or identifiers printed.');process.exitCode=1;}
