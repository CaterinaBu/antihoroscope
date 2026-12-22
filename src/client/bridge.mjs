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
  if(supports('VKWebAppCopyText')){
    try{const result=await bridge.send('VKWebAppCopyText',{text:message});return result.result===true?'copied':'unavailable';}catch{return 'unavailable';}
  }
  try{await navigator.clipboard.writeText(message);return 'copied';}catch{return 'unavailable';}
}
