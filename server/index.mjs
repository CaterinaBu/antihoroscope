import {openDatabase} from './database.mjs';
import {makeHttpServer} from './http.mjs';
import {catalog} from './catalog.mjs';
const env=process.env;
if(!env.DATABASE_URL||!env.VK_APP_ID||!env.VK_APP_SECRET)throw Error('DATABASE_URL, VK_APP_ID and VK_APP_SECRET are required');
const database=await openDatabase({url:env.DATABASE_URL});
const server=makeHttpServer({database,catalog,config:{
 appId:env.VK_APP_ID,secret:env.VK_APP_SECRET,origins:(env.APP_ORIGINS||'').split(',').filter(Boolean),
 legalEnabled:env.LEGAL_ENABLED==='true',agreementUrl:env.AGREEMENT_URL,agreementVersion:env.AGREEMENT_VERSION,
 privacyUrl:env.PRIVACY_URL,privacyVersion:env.PRIVACY_VERSION
}});
server.listen(Number(env.PORT||4203),env.HOST||'127.0.0.1',()=>console.log('Korovin API ready'));
for(const event of ['SIGTERM','SIGINT'])process.on(event,()=>server.close(async()=>{await database.close();process.exit(0);}));
