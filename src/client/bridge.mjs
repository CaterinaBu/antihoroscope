import bridge from '@vkontakte/vk-bridge';
export const APP_ID = 54305603;
export const APP_LINK = 'https://vk.com/app'+APP_ID;
export async function initVK(){
  if(!bridge.isEmbedded())return false;
  try{
    await Promise.race([bridge.send('VKWebAppInit'),new Promise((_,reject)=>setTimeout(()=>reject(new Error('bridge-timeout')),7000))]);
    return true;
  }catch{return false;}
}
export function supports(method){try{return bridge.isEmbedded()&&bridge.supports(method);}catch{return false;}}
export async function favorite(){if(!supports('VKWebAppAddToFavorites'))return false;try{const r=await bridge.send('VKWebAppAddToFavorites');return r.result===true;}catch{return false;}}
export async function sharePrediction(text){
  const message=text+'\n\n'+APP_LINK;
  if(typeof navigator.share==='function'){try{await navigator.share({text,url:APP_LINK});return 'shared';}catch(error){if(error?.name==='AbortError')return 'cancelled';}}
  if(supports('VKWebAppCopyText')){
    try{const result=await bridge.send('VKWebAppCopyText',{text:message});return result.result===true?'copied':'unavailable';}catch{return 'unavailable';}
  }
  try{await navigator.clipboard.writeText(message);return 'copied';}catch{return 'unavailable';}
}

export async function orderBox(sku){
 if(!supports('VKWebAppShowOrderBox'))return {status:'unavailable'};
 try{return await bridge.send('VKWebAppShowOrderBox',{type:'item',item:sku});}catch{return {status:'unknown'};}
}
// VK may leave a permission dialog without sending a result. Always release
// the UI after a bounded wait; the server independently confirms permission.
async function bounded(promise,ms){
 let timer;
 try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('bridge-timeout')),ms);})]);}
 finally{clearTimeout(timer);}
}
export async function setNotificationPermission(value,client=bridge,timeoutMs=12000){
 const method=value?'VKWebAppAllowNotifications':'VKWebAppDenyNotifications';
 try{
  if(!client.isEmbedded())return {status:'unsupported'};
  let supported;
  try{supported=await bounded(client.supportsAsync(method),Math.min(2000,timeoutMs));}
  catch{supported=client.supports(method);}
  if(!supported)return {status:'unsupported'};
  const outcome=await bounded(client.send(method),timeoutMs);
  return {status:outcome?.result===true?'confirmed':outcome?.result===false?'declined':'unconfirmed'};
 }catch(e){
  if(e?.message==='bridge-timeout')return {status:'timeout'};
  const code=e?.error_data?.error_code;
  if(e?.error_type==='client_error'&&Number(code)===4)return {status:'declined'};
  if(value&&e?.error_type==='client_error'&&Number(code)===6&&/notifications are not allowed for untrusted apps/i.test(e.error_data?.error_reason??''))return {status:'untrusted'};
  return {status:'failed',...(Number.isInteger(code)?{code}:{})};
 }
}
export async function showBanner(location){
 if(!supports('VKWebAppShowBannerAd')||!supports('VKWebAppHideBannerAd'))return false;
 try{return (await bridge.send('VKWebAppShowBannerAd',{banner_location:location,layout_type:'resize',can_close:true})).result===true;}catch{return false;}
}
export async function hideBanner(){if(supports('VKWebAppHideBannerAd'))try{await bridge.send('VKWebAppHideBannerAd');}catch{}}

// Availability and successful completion are separate VK Bridge operations.
export async function checkRewardAd(){
 if(!supports('VKWebAppCheckNativeAds')||!supports('VKWebAppShowNativeAds'))return false;
 try{return (await bridge.send('VKWebAppCheckNativeAds',{ad_format:'reward'})).result===true;}catch{return false;}
}
export async function showRewardAd(){
 if(!supports('VKWebAppShowNativeAds'))return false;
 try{return (await bridge.send('VKWebAppShowNativeAds',{ad_format:'reward'})).result===true;}catch{return false;}
}
