// Full browser-to-server test with a temporary DB and synthetic signed VK launch.
// Never connect to a real VK account or a deployed database with this script.
import {chromium} from 'playwright';
import {createHmac} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {openDatabase} from '../server/database.mjs';
import {makeHttpServer} from '../server/http.mjs';
import {catalog} from '../server/catalog.mjs';

const appId='54305603',secret='synthetic-production-smoke',origin='http://127.0.0.1:4181',api='http://127.0.0.1:4182';
const now=Date.now();
const fields={vk_app_id:appId,vk_user_id:'123456',vk_ts:String(Math.floor(now/1000))};
const query=Object.entries(fields).sort().map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
const signed=query+'&sign='+createHmac('sha256',secret).update(query).digest('base64url');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let db,server,preview,browser;
try{
 const build=spawn('npm',['run','build'],{env:{...process.env,VITE_API_URL:api,VITE_LOCAL_PREVIEW:'false'},stdio:'ignore'});
 const [exit]=await once(build,'exit');assert.equal(exit,0,'production build');
 db=await openDatabase({local:true});
 server=makeHttpServer({database:db,catalog,config:{secret,appId,origins:[origin],legalEnabled:true,recordDeletion:async()=>{},agreementUrl:'https://example.invalid/agreement',agreementVersion:'smoke',privacyUrl:'https://example.invalid/privacy',privacyVersion:'smoke'},rng:()=>0});
 await new Promise(resolve=>server.listen(4182,'127.0.0.1',resolve));
 preview=spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4181','--strictPort'],{stdio:'ignore'});
 for(let n=0;n<40;n++){try{if((await fetch(origin+'/antihoroscope/')).ok)break;}catch{}await sleep(250);}
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(origin+'/antihoroscope/');
 await page.getByText('Откройте игру из ВКонтакте.').waitFor();
 assert.equal((await db.query('SELECT count(*) AS n FROM korovin_players')).rows[0].n,0);
 await page.goto(origin+'/antihoroscope/?'+signed);
 await page.getByText('Перед началом ознакомьтесь с документами игры.').waitFor();
 assert.equal((await db.query('SELECT count(*) AS n FROM korovin_players')).rows[0].n,0);
 await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Продолжить'}).click();
 await page.getByLabel('Запас: 10').waitFor();
 let first=true;
 // Commit the command but abort its response, then retry with identical ID.
 await page.route(api+'/command',async route=>{
   const request=route.request();
   if(first&&request.method()==='POST'&&request.postDataJSON().type==='open'){
    first=false;await route.fetch();await route.abort('failed');return;
   }
   await route.continue();
 });
 await page.getByRole('button',{name:'Получить предсказание',exact:true}).click();
 await page.getByRole('button',{name:'Проверить операцию'}).waitFor();
 assert.equal((await db.query('SELECT state FROM korovin_players')).rows[0].state.balance,9);
 await page.getByRole('button',{name:'Проверить операцию'}).click();
 await page.getByLabel('Запас: 9').waitFor();
 await page.getByRole('button',{name:'Открыть следующее'}).waitFor();
 assert.equal((await db.query('SELECT state FROM korovin_players')).rows[0].state.openedCount,1);
 const other=await browser.newPage({viewport:{width:1280,height:900}});
 await other.goto(origin+'/antihoroscope/?'+signed);
 await other.getByLabel('Запас: 9').waitFor();
 assert.equal(await other.getByRole('button',{name:'Открыть следующее'}).count(),0);
 await other.getByRole('button',{name:'Получить бесплатно +1'}).click();
 await other.getByLabel('Запас: 10').waitFor();
 await page.reload();await page.getByLabel('Запас: 10').waitFor();
 assert.equal(await page.getByRole('button',{name:'Открыть следующее'}).count(),0);
 console.log('Production UI + server: signed auth, legal gate, atomic retry after lost response, history and two-device balance OK');
}finally{
 await browser?.close();preview?.kill();
 if(server)await new Promise(resolve=>server.close(resolve));
 await db?.close();
}
