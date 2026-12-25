import {openDatabase,cleanExpired} from './database.mjs';
import {makeHttpServer} from './http.mjs';
import {createVkSender,runNotifications,checkAppNotificationPermission} from './notifications.mjs';
import {catalog} from './catalog.mjs';
import {createDeletionJournal} from './deletion-journal.mjs';
import {stageAccess} from './stage-access.mjs';
import {stageBridgeReceipt} from './rewards.mjs';
const env=process.env;
if(!env.DATABASE_URL||!env.VK_APP_ID||!env.VK_APP_SECRET)throw Error('DATABASE_URL, VK_APP_ID and VK_APP_SECRET are required');
// Explicit identity gate before executing any migration. Never use Historical Archive's DB.
const expectedDatabase=env.DB_EXPECTED_NAME,expectedRole=env.DB_EXPECTED_ROLE;
if(!/^korovin_(stage|prod)$/.test(expectedDatabase||'')||expectedRole!==expectedDatabase+'_app')
 throw Error('DB_EXPECTED_NAME and DB_EXPECTED_ROLE must identify a dedicated Korovin database and role');
// Closed by default. The owner explicitly enables verified VK launch for
// the first test phase without maintaining a second tester list.
const staging=expectedDatabase==='korovin_stage';
const testUserIds=staging?stageAccess(env):undefined;
const integrationTest=staging&&env.VK_STAGE_ACCESS==='integration-test';
const stageReward=integrationTest&&env.REWARD_MODE==='stage-bridge-test';
if(!staging&&env.REWARD_MODE&&env.REWARD_MODE!=='off')throw Error('Test reward forbidden outside staging');
let journal;
if(env.LEGAL_ENABLED==='true'){
 const expectedSocket=staging?'/run/korovin-stage-deletion/journal.sock':'/run/korovin-prod-deletion/journal.sock';
 if(env.DELETION_JOURNAL_SOCKET!==expectedSocket)throw Error('Dedicated deletion journal socket required');
 journal=createDeletionJournal(expectedSocket);
 await journal.ready();
}
const database=await openDatabase({url:env.DATABASE_URL,expectedDatabase,expectedRole});
const server=makeHttpServer({database,catalog,config:{
 recordDeletion:journal?.record,testUserIds,verifyReward:stageReward?stageBridgeReceipt:undefined,stageReward,appId:env.VK_APP_ID,secret:env.VK_APP_SECRET,origins:(env.APP_ORIGINS||'').split(',').filter(Boolean),
 legalEnabled:env.LEGAL_ENABLED==='true',agreementUrl:env.AGREEMENT_URL,agreementVersion:env.AGREEMENT_VERSION,
 privacyUrl:env.PRIVACY_URL,privacyVersion:env.PRIVACY_VERSION,
 payment:{mode:env.PAYMENT_MODE||'off',testUser:env.PAYMENT_TEST_USER,testCredit:integrationTest,refundPolicy:env.PAYMENT_REFUND_POLICY},
 bannerEnabled:env.BANNER_ENABLED==='true',notificationSettings:env.NOTIFICATION_SETTINGS==='true',
 verifyNotificationPermission:env.VK_SERVICE_TOKEN?id=>checkAppNotificationPermission({serviceToken:env.VK_SERVICE_TOKEN,userId:id}):undefined
}});
server.listen(Number(env.PORT||4203),env.HOST||'127.0.0.1',()=>console.log('Korovin API ready'));
const sender=createVkSender({
 serviceToken:env.VK_SERVICE_TOKEN,remindersEnabled:env.REMINDERS_ENABLED==='true',
 alertsEnabled:env.CONTENT_ALERTS_ENABLED==='true',adminId:env.VK_ADMIN_USER_ID
});
let working=false, nextCleanup=0;
const timer=setInterval(async()=>{if(working)return;working=true;try{
 if(Date.now()>=nextCleanup){await cleanExpired(database);nextCleanup=Date.now()+3600000;}
 if(sender.reminder||sender.admin)await runNotifications(database,sender,Date.now(),{reminderUserId:integrationTest?env.VK_INTEGRATION_TEST_USER_ID:undefined,adminUserId:env.VK_ADMIN_USER_ID});

}catch{console.error('Korovin maintenance failure');}finally{working=false;}},60000);
timer.unref();
for(const event of ['SIGTERM','SIGINT'])process.on(event,()=>server.close(async()=>{clearInterval(timer);await database.close();process.exit(0);}));

