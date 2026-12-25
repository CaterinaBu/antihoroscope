import http from 'node:http';
import {randomInt} from 'node:crypto';
import {verifyLaunch} from './vk-auth.mjs';
import {executeTransaction} from '../src/game/transaction.mjs';
import {createStore} from './database.mjs';
import {dayKeyAt,RuleError} from '../src/game/rules.mjs';
import {createRewards} from './rewards.mjs';
import {handlePayment,paymentEnabled} from './payments.mjs';
const docsPattern=/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;
function doc(value,version){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||!docsPattern.test(version))throw new Error('invalid legal document configuration');return {url:u.href,version};}
export function getLegalConfig(c){
 if(!c.legalEnabled)return null;
 return {agreement:doc(c.agreementUrl,c.agreementVersion),privacy:doc(c.privacyUrl,c.privacyVersion)};
}
async function jsonBody(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw Object.assign(new Error('invalid-content-type'),{status:415});
 let size=0, chunks=[];
 for await(const chunk of req){size+=chunk.length;if(size>16384)throw Object.assign(new Error('request-too-large'),{status:413});chunks.push(chunk);}
 try{const body=JSON.parse(Buffer.concat(chunks));if(!body||Array.isArray(body)||typeof body!=='object')throw Error();return body;}catch{throw Object.assign(new Error('invalid-json'),{status:400});}
}
async function formBody(req){
 if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers['content-type']??''))throw Object.assign(new Error('invalid-content-type'),{status:415});
 let size=0,chunks=[];
 for await(const chunk of req){size+=chunk.length;if(size>16384)throw Object.assign(new Error('request-too-large'),{status:413});chunks.push(chunk);}
 const params=new URLSearchParams(Buffer.concat(chunks).toString('utf8')), result=Object.create(null);
 for(const [key,value] of params){if(Object.hasOwn(result,key))throw Object.assign(new Error('duplicate-parameter'),{status:400});result[key]=value;}
 return result;
}
const respond=(res,status,payload)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(payload));};
export function makeHttpServer({database,catalog,config,now=Date.now,rng=()=>randomInt(0,2**32)/2**32}){
 const store=createStore(database,catalog), legal=getLegalConfig(config);
 if(legal&&typeof config.recordDeletion!=='function')throw Error('Legal gate requires a deletion journal');
 const rewards=createRewards(database,catalog,config.verifyReward);
 const payment={appId:config.appId,secret:config.secret,...config.payment};
 const features=id=>({payments:!!paymentEnabled(payment,id),reward:!!rewards,banner:config.bannerEnabled===true,notificationSettings:config.notificationSettings===true,...(config.stageReward?{rewardTest:true}:{}),...(payment.mode==='test'&&paymentEnabled(payment,id)?{paymentTest:true}:{})});
 const allowedOrigins=new Set(config.origins??[]);
 const testers=config.testUserIds===undefined?null:new Set(config.testUserIds);
 const permitted=id=>testers===null||testers.has(id);
 return http.createServer(async(req,res)=>{
  const origin=req.headers.origin;
  if(origin){if(!allowedOrigins.has(origin)){respond(res,403,{code:'origin-denied'});return;}res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
  if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Headers':'Content-Type,Authorization,Idempotency-Key','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Cache-Control':'no-store'});res.end();return;}
  const path=new URL(req.url,'http://localhost').pathname;
  try{
   if(req.method==='GET'&&path==='/health'){respond(res,200,{ok:true});return;}
   if(req.method==='GET'&&path==='/ready'){
    try{await database.query('SELECT 1');respond(res,200,{ok:true});}catch{respond(res,503,{ok:false});}
    return;
   }
   if(req.method==='GET'&&path==='/config'){respond(res,200,{legal,available:!!legal});return;}
   if(req.method==='POST'&&path==='/vk/payment'){
    if(!legal||!['test','live'].includes(payment.mode)){respond(res,503,{error:{error_code:100,error_msg:'Payment disabled',critical:true}});return;}
    const body=await formBody(req);
    if(!permitted(body.receiver_id||body.user_id)){respond(res,200,{error:{error_code:100,error_msg:'Test account only',critical:true}});return;}
    respond(res,200,await handlePayment(database,catalog,body,payment));return;
   }
   // No personal data or game profile until approved document URLs and receipt supplied.
   if(!legal){respond(res,503,{code:'legal-not-ready'});return;}
   if(req.method==='POST'&&path==='/session'){
    const body=await jsonBody(req), user=verifyLaunch(body.launch,{appId:config.appId,secret:config.secret,now:now()});
    if(!user){respond(res,401,{code:'invalid-launch'});return;}
    if(!permitted(user.userId)){respond(res,403,{code:'test-access-denied'});return;}
    const versions={agreementVersion:legal.agreement.version,privacyVersion:legal.privacy.version};
    const explicitlyAccepted=body.accepted===true&&body.agreementVersion===versions.agreementVersion&&body.privacyVersion===versions.privacyVersion;
    if(!explicitlyAccepted&&!await store.hasConsent(user.userId,legal)){respond(res,403,{code:'legal-consent-required',legal});return;}
    const result=await store.launch(user,versions,now(),!explicitlyAccepted);respond(res,200,{...result,features:features(user.userId),legal});return;
   }
   const token=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]+)$/)?.[1];
   const userId=await store.identify(token,now());
   if(!userId){respond(res,401,{code:'session-expired'});return;}
   if(!permitted(userId)){respond(res,403,{code:'test-access-denied'});return;}
   const authorizedStore=createStore(database,catalog,{token,now});
   if(req.method==='POST'&&path==='/profile/delete'){
    const body=await jsonBody(req);
    if(body?.confirm!==true){respond(res,400,{code:'confirmation-required'});return;}
    const deleted=await store.deleteProfile(userId,token,now(),config.recordDeletion);
    respond(res,deleted?200:401,deleted?{deleted:true}:{code:'session-expired'});return;
   }
   if(req.method==='GET'&&path==='/state'){respond(res,200,{state:await authorizedStore.getView(userId,now())});return;}
   if(req.method==='POST'&&path==='/notifications/permission'){
    if(!config.notificationSettings){respond(res,503,{code:'notification-check-unavailable'});return;}
    const body=await jsonBody(req);
    if(typeof body.enabled!=='boolean'||Object.keys(body).length!==1){respond(res,400,{code:'invalid-setting'});return;}
    const requestedAt=now();
    if(body.enabled){
     if(typeof config.verifyNotificationPermission!=='function'){respond(res,503,{code:'notification-check-unavailable'});return;}
     let allowed;
     try{allowed=await config.verifyNotificationPermission(userId);}
     catch(e){respond(res,503,{code:'notification-check-unavailable',...(Number.isInteger(e?.vkCode)?{vkCode:e.vkCode}:{})});return;}
     if(allowed!==true){respond(res,409,{code:'notification-permission-denied'});return;}
    }
    respond(res,200,{state:await authorizedStore.setNotificationPermission(userId,body.enabled,requestedAt,now())});return;
   }
   if(req.method==='POST'&&(path==='/ad/start'||path==='/ad/redeem')){
    if(!rewards){respond(res,503,{code:'reward-unavailable'});return;}
    const body=await jsonBody(req);
    if(path==='/ad/start'){
     const attempt=await rewards.start(userId,body.set,now(),token);
     respond(res,attempt?200:409,attempt?{attempt}:{code:'reward-unavailable'});return;
    }
    const awarded=await rewards.redeem(userId,body.attempt,body.proof,now(),token);
    respond(res,awarded?200:409,awarded?{state:await authorizedStore.getView(userId,now())}:{code:'reward-unconfirmed'});return;
   }
   if(req.method==='GET'&&path==='/orders'){
    respond(res,200,{orders:await authorizedStore.getOrders(userId)});return;
   }
   if(req.method==='POST'&&path==='/command'){
    const body=await jsonBody(req);
    const result=await executeTransaction(authorizedStore,userId,req.headers['idempotency-key'],body,{catalog,now:now(),day:dayKeyAt(now()),rng});
    // For replay return the persisted result but keep the latest authoritative state,
    // avoiding a stale balance after another device has performed more actions.
    const state=await authorizedStore.getView(userId,now());
    respond(res,200,{...result,state});return;
   }
   respond(res,404,{code:'not-found'});
  }catch(e){
   if(e instanceof RuleError){respond(res,409,{code:e.code});return;}
   if(e.status){respond(res,e.status,{code:e.message});return;}
   if(['request-id-conflict','invalid-request'].includes(e.message)){respond(res,409,{code:e.message});return;}
   // Don't log raw request body, query, signature, token or user identifiers.
   console.error('Korovin API failure:',e.name);respond(res,500,{code:'request-failed'});
  }
 });
}
