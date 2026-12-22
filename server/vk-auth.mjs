import {createHmac,timingSafeEqual,createHash} from 'node:crypto';
export const tokenHash=token=>createHash('sha256').update(token).digest('hex');
const idPattern=/^[1-9]\d{0,18}$/;
export function verifyLaunch(raw,{appId,secret,now=Date.now(),maxAgeSeconds=86400,clockSkewSeconds=300}){
 if(typeof raw!=='string'||raw.length>12000||!secret||!idPattern.test(String(appId)))return null;
 const params=new URLSearchParams(raw);
 const map=new Map();let sign;
 for(const [k,v] of params){
  if(k==='sign'){if(sign!==undefined)return null;sign=v;}
  else if(k.startsWith('vk_')){if(map.has(k))return null;map.set(k,v);}
 }
 const user=map.get('vk_user_id'),time=map.get('vk_ts');
 if(!/^[A-Za-z0-9_-]{43}$/.test(sign??'')||map.get('vk_app_id')!==String(appId)||!idPattern.test(user??'')||!/^\d{1,12}$/.test(time??''))return null;
 const canonical=[...map].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
 const expected=createHmac('sha256',secret).update(canonical).digest('base64url');
 if(!timingSafeEqual(Buffer.from(sign),Buffer.from(expected)))return null;
 const age=Math.floor(now/1000)-Number(time);
 if(age>maxAgeSeconds||age< -clockSkewSeconds)return null;
 return {userId:user,notifications:map.get('vk_are_notifications_enabled')==='1',signedAt:Number(time)*1000};
}
