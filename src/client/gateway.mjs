const localPreview=import.meta.env.DEV || import.meta.env.VITE_LOCAL_PREVIEW === 'true';
const base=(import.meta.env.VITE_API_URL || '').replace(/\/$/,'');
let active;
let launchPromise;
let token;
async function request(route,body,requestId){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),route==='/profile/delete'?55000:12000);
  try{
    const response=await fetch(base+route,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(requestId?{'Idempotency-Key':requestId}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:controller.signal,cache:'no-store'});
    const data=await response.json().catch(()=>({}));
    if(!response.ok){const error=new Error(data.code || 'request-failed');error.legal=data.legal;error.vkCode=data.vkCode;throw error;}
    return data;
  }finally{clearTimeout(timeout);}
}
async function buildGateway(){
  if(localPreview)return (await import('./preview.mjs')).previewGateway;
  if(!base)throw new Error('api-not-configured');
  return {
    preview:false,
    async launch(acceptance){const res=await request('/session',{launch:location.search,...acceptance});token=res.token;this.features=res.features;this.legal=res.legal;return res.state;},
    async deleteProfile(){
      const result=await request('/profile/delete',{confirm:true});
      if(result.deleted!==true)throw new Error('unconfirmed');
      token=undefined;launchPromise=undefined;active=undefined;
    },
    async orders(){return (await request('/orders')).orders;},
    async startAd(set){return (await request('/ad/start',{set})).attempt;},
    async redeemAd(attempt,proof){return (await request('/ad/redeem',{attempt,proof})).state;},
    async refresh(){return (await request('/state')).state;},
    async notificationPermission(enabled){return (await request('/notifications/permission',{enabled})).state;},
    async command(command,id){return request('/command',command,id);}
  };
}
export async function startGateway(acceptance){
  if(!launchPromise)launchPromise=(async()=>{active=await buildGateway();return {gateway:active,state:await active.launch(acceptance)};})().catch(e=>{launchPromise=null;throw e;});
  return launchPromise;
}
