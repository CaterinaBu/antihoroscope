import {openDatabase,cleanExpired} from './database.mjs';
import {makeHttpServer} from './http.mjs';
import {createVkSender,runNotifications} from './notifications.mjs';
import {catalog} from './catalog.mjs';
import {createDeletionJournal} from './deletion-journal.mjs';
const env=process.env;
if(!env.DATABASE_URL||!env.VK_APP_ID||!env.VK_APP_SECRET)throw Error('DATABASE_URL, VK_APP_ID and VK_APP_SECRET are required');
// Explicit identity gate before executing any migration. Never use Historical Archive's DB.
const expectedDatabase=env.DB_EXPECTED_NAME,expectedRole=env.DB_EXPECTED_ROLE;
if(!/^korovin_(stage|prod)$/.test(expectedDatabase||'')||expectedRole!==expectedDatabase+'_app')
 throw Error('DB_EXPECTED_NAME and DB_EXPECTED_ROLE must identify a dedicated Korovin database and role');
// Staging is closed by default even if the legal switch is enabled. Only
// verified VK IDs explicitly configured on this server are eligible.
const staging=expectedDatabase==='korovin_stage';
const testUserIds=staging?(env.VK_TEST_USER_IDS||'').split(',').map(x=>x.trim()).filter(Boolean):undefined;
if(staging&&testUserIds.some(id=>!/^([1-9]\d{0,18})$/.test(id)))throw Error('Invalid staging allowlist');
if(staging&&env.PAYMENT_MODE==='live')throw Error('Live payments forbidden on staging');
if(staging&&env.PAYMENT_MODE==='test'&&!testUserIds.includes(env.PAYMENT_TEST_USER))throw Error('Test payment user not allowlisted');
let journal;
if(env.LEGAL_ENABLED==='true'){
 const expectedSocket=staging?'/run/korovin-stage-deletion/journal.sock':'/run/korovin-prod-deletion/journal.sock';
 if(env.DELETION_JOURNAL_SOCKET!==expectedSocket)throw Error('Dedicated deletion journal socket required');
 journal=createDeletionJournal(expectedSocket);
 await journal.ready();
}
const database=await openDatabase({url:env.DATABASE_URL,expectedDatabase,expectedRole});
const server=makeHttpServer({database,catalog,config:{
 recordDeletion:journal?.record,testUserIds,appId:env.VK_APP_ID,secret:env.VK_APP_SECRET,origins:(env.APP_ORIGINS||'').split(',').filter(Boolean),
 legalEnabled:env.LEGAL_ENABLED==='true',agreementUrl:env.AGREEMENT_URL,agreementVersion:env.AGREEMENT_VERSION,
 privacyUrl:env.PRIVACY_URL,privacyVersion:env.PRIVACY_VERSION,
 payment:{mode:env.PAYMENT_MODE||'off',testUser:env.PAYMENT_TEST_USER,refundPolicy:env.PAYMENT_REFUND_POLICY},
 bannerEnabled:env.BANNER_ENABLED==='true',notificationSettings:env.NOTIFICATION_SETTINGS==='true' 
}});
server.listen(Number(env.PORT||4203),env.HOST||'127.0.0.1',()=>console.log('Korovin API ready'));
const sender=createVkSender({
 serviceToken:env.REMINDERS_ENABLED==='true'?env.VK_SERVICE_TOKEN:null,
 adminToken:env.CONTENT_ALERTS_ENABLED==='true'?env.VK_ADMIN_MESSAGE_TOKEN:null,adminId:env.VK_ADMIN_USER_ID
});
let working=false, nextCleanup=0;
const timer=setInterval(async()=>{if(working)return;working=true;try{
 if(Date.now()>=nextCleanup){await cleanExpired(database);nextCleanup=Date.now()+3600000;}
 if(sender.reminder||sender.admin)await runNotifications(database,sender);

}catch{console.error('Korovin maintenance failure');}finally{working=false;}},60000);
timer.unref();
for(const event of ['SIGTERM','SIGINT'])process.on(event,()=>server.close(async()=>{clearInterval(timer);await database.close();process.exit(0);}));

