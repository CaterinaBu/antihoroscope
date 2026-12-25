// Existing default stays fail-closed; only the dedicated staging runtime
// calls this function. The verified mode cannot enable external integrations.
const idPattern=/^[1-9]\d{0,18}$/;
const externalFlags=['BANNER_ENABLED','NOTIFICATION_SETTINGS','REMINDERS_ENABLED','CONTENT_ALERTS_ENABLED'];
export function stageAccess(env){
 const mode=env.VK_STAGE_ACCESS??'allowlist';
 const ids=(env.VK_TEST_USER_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
 const payment=env.PAYMENT_MODE||'off';
 if(!['allowlist','verified'].includes(mode))throw Error('Unknown staging access mode');
 if(ids.some(id=>!idPattern.test(id)))throw Error('Invalid staging allowlist');
 if(payment==='live')throw Error('Live payments forbidden on staging');
 if(mode==='verified'){
  if(ids.length||payment!=='off'||externalFlags.some(flag=>env[flag]!==undefined&&env[flag]!=='false'))
   throw Error('Verified VK testing requires empty allowlist and disabled external integrations');
  return undefined; // No VK ID restriction; signed launch and legal consent still required.
 }
 if(payment==='test'&&!ids.includes(env.PAYMENT_TEST_USER))throw Error('Test payment user not allowlisted');
 return ids;
}
