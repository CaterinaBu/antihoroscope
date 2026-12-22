import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const root=process.env.TEST_URL||'http://127.0.0.1:4173/antihoroscope/';
const out='test-results';fs.mkdirSync(out,{recursive:true});
const errors=[];
try{
 for(const width of [320,360,390,430,768,1280]){
  const page=await browser.newPage({viewport:{width,height:width<768?850:850}});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(root);await page.getByRole('heading',{name:'Предсказание',exact:true}).waitFor();
  const nav=page.locator(width<768?'.mobile-nav':'.desktop-nav');
  const go=async name=>{await nav.getByRole('button',{name,exact:true}).click();};
  async function capture(name){
   await page.evaluate(()=>document.fonts.ready);if(await page.locator('.scene img').count())await page.locator('.scene img').first().evaluate(img=>img.decode()).catch(()=>{});
   const size=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth}));
   assert.ok(size.w<=size.v+1,width+' '+name+' overflow: '+size.w);
   await page.screenshot({path:out+'/'+width+'-'+name+'.png',fullPage:true,animations:'disabled'});
  }
  await capture('home-intro');
  await page.getByRole('button',{name:'Получить бесплатно +1'}).click();
  await page.getByLabel('Запас: 11').waitFor();
  await page.getByRole('button',{name:'Получить предсказание',exact:true}).click();
  await page.getByLabel('Запас: 10').waitFor();
  await capture('home-result');
  await page.getByRole('button',{name:'Сохранить',exact:true}).click();
  await page.getByRole('button',{name:'Время покажет',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await go('Зодиак');
  await page.getByRole('button',{name:'Дева',exact:true}).click();await capture('zodiac');
  await page.getByRole('button',{name:'Получить предсказание',exact:true}).click();
  await page.getByRole('heading',{name:'Дева',exact:true}).waitFor();await capture('zodiac-result');
  await go('Слово');await page.getByRole('button',{name:'Новое слово',exact:true}).click();await page.getByText('Допущено ошибок: 0 из 6').waitFor();await capture('word');
  await page.locator('.keyboard button').first().click();await page.waitForTimeout(100);
  await go('Карты');await page.getByRole('button',{name:'Начать поединок'}).click();await page.getByText('Раунд 1 из 5').waitFor();await capture('cards');
  for(let n=1;n<=5;n++){
   await page.locator('.cards-row button.ak-card').first().click();
   if(n<5){await page.getByRole('button',{name:'Следующий раунд'}).click();await page.getByText('Раунд '+(n+1)+' из 5').waitFor();}
  }
  await page.getByRole('button',{name:'Сыграть ещё'}).waitFor();await capture('cards-result');
  await go('Подборки');await capture('collections');
  await page.getByRole('button',{name:/Время покажет/}).click();await page.getByRole('button',{name:'Сбылось'}).click();await capture('collection-detail');
  for(const [label,key] of [['Магазин','shop'],['Биография','bio'],['Об игре','about']]){
   if(width<768){await go('Ещё');await page.getByRole('button',{name:label==='Биография'?'Биография Арчибальда':label,exact:true}).click();}else await go(label);
   await capture(key);
  }
  await page.getByRole('button',{name:'Настройки',exact:true}).click();await capture('settings');
  const music=page.getByLabel('Музыка',{exact:true});await music.click();await page.waitForFunction(()=>document.querySelector('input[type=checkbox]').checked);await music.click();await page.waitForFunction(()=>!document.querySelector('input[type=checkbox]').checked);
  await go('Главная');await page.reload();
  await page.getByRole('heading',{name:'Предсказание',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Открыть следующее'}).count(),0);
  await page.close();console.log(width+'px: all screens and core flow OK');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
