// Dedicated staging only. Access remains fail-closed by default. The
// integration-test mode permits ordinary signed VK entry, NOT live payments.
const idPattern=/^[1-9]\d{0,18}$/;
const externalFlags=['BANNER_ENABLED','NOTIFICATION_SETTINGS','REMINDERS_ENABLED','CONTENT_ALERTS_ENABLED'];
const enabled=(env,key)=>env[key]==='true';
export function stageAccess(env){
 const mode=env.VK_STAGE_ACCESS??'allowlist';
 const ids=(env.VK_TEST_USER_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
 const payment=env.PAYMENT_MODE||'off',reward=env.REWARD_MODE||'off';
 if(!['allowlist','verified','integration-test'].includes(mode))throw Error('Unknown staging access mode');
 if(ids.some(id=>!idPattern.test(id)))throw Error('Invalid staging allowlist');
 if(!['off','test'].includes(payment))throw Error('Live or unknown payments forbidden on staging');
 if(externalFlags.some(flag=>env[flag]!==undefined&&!['true','false'].includes(env[flag])))throw Error('Invalid integration flag');
 if(mode==='integration-test'){
  if(ids.length||!['off','stage-bridge-test'].includes(reward))throw Error('Invalid staging integration mode');
  if(payment==='test'&&!idPattern.test(env.PAYMENT_TEST_USER||''))throw Error('Explicit test payment recipient required');
  if(enabled(env,'REMINDERS_ENABLED')&&(!idPattern.test(env.VK_INTEGRATION_TEST_USER_ID||'')||!env.VK_SERVICE_TOKEN||!enabled(env,'NOTIFICATION_SETTINGS')))
   throw Error('Test reminders require one recipient, permission setting and service token');
  if(enabled(env,'CONTENT_ALERTS_ENABLED')&&(!idPattern.test(env.VK_ADMIN_USER_ID||'')||!env.VK_SERVICE_TOKEN||!enabled(env,'NOTIFICATION_SETTINGS')))
   throw Error('Test alerts require one administrator, app permission setting and service token');
  return undefined;
 }
 if(reward!=='off')throw Error('Test reward requires explicit integration-test mode');
 if(mode==='verified'){
  if(ids.length||payment!=='off'||externalFlags.some(flag=>enabled(env,flag)))
   throw Error('Verified VK testing requires empty allowlist and disabled external integrations');
  return undefined;
 }
 if(payment==='test'&&!ids.includes(env.PAYMENT_TEST_USER))throw Error('Test payment user not allowlisted');
 return ids;
}
