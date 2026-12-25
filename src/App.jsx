import {useState,useEffect,useRef} from 'react';
import {startGateway} from './client/gateway.mjs';
import {initVK,supports,favorite,sharePrediction,orderBox,setNotificationPermission,showBanner,hideBanner,checkRewardAd,showRewardAd} from './client/bridge.mjs';
import {useMusic} from './client/useMusic.js';
import {ALPHABET,COLLECTIONS,PACKAGES,DAY_MS,dayKeyAt,normalizeLetter} from './game/rules.mjs';
import {flowerSVG,cardFaceSVG,cardBackSVG} from './graphics/game-graphics.mjs';
import manifest from './graphics/graphics-manifest.json';
import intro from '../content/archibald-predictions/intro.txt?raw';
import chooseSign from '../content/archibald-predictions/zodiac-choose-sign.txt?raw';
import wordIntro from '../content/archibald-word-intro.txt?raw';
import cardIntro from '../content/archibald-cards/intro.txt?raw';
import purchaseReactions from '../content/archibald-shop/purchase-success.txt?raw';
import biography from '../content/biography.txt?raw';
const ROOT=import.meta.env.BASE_URL;
const nav=[
 ['home','Главная','home'],['zodiac','Зодиак','zodiac'],['word','Слово','flower'],['cards','Карты','cards'],['collections','Подборки','collection'],['shop','Магазин','shop'],['bio','Биография','biography'],['about','Об игре','info']
];
const signs=manifest.zodiac;
const titles={home:'Предсказание',zodiac:'По знакам зодиака',word:'Слово-оберег дня',cards:'Карточный поединок',collections:'Подборки',shop:'Магазин',bio:'Биография Арчибальда',about:'Об игре',settings:'Настройки'};
const errorMessages={'empty-balance':'Запас закончился.','set-exhausted':'Новых предсказаний в этом наборе больше нет. Выберите другой набор.','daily-not-ready':'Следующее бесплатное предсказание пока недоступно.','confirm-move':'Подтвердите перенос фразы.','api-not-configured':'Сервер игры пока не подключён.','legal-not-ready':'Документы для запуска ещё не опубликованы.','session-expired':'Сессия истекла. Откройте приложение заново из ВКонтакте.','invalid-launch':'Откройте игру из ВКонтакте.','test-access-denied':'Эта версия игры пока доступна только участникам закрытого тестирования.','request-failed':'Не удалось получить ответ. Повторите попытку.','round-not-ready':'Этот раунд уже завершён.','word-not-playing':'Эта партия уже завершена.','deck-incomplete':'Для обмена нужны все 36 карт.'};
const clock=ms=>{const t=Math.min(86400,Math.max(0,Math.ceil(ms/1000)));return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(x=>String(x).padStart(2,'0')).join(':');};
function Icon({id,size=20}){return <svg className="salon-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><use href={ROOT+'images/game/graphics-sprite.svg#'+id}/></svg>;}
function Scene({name}){return <div className="scene"><picture><source media="(max-width: 767px)" srcSet={ROOT+'images/'+name+'-mobile.webp'}/><img src={ROOT+'images/'+name+'-desktop.webp'} alt="" decoding="async"/></picture></div>;}
function Primary({children,...props}){return <button className="primary" {...props}>{children}</button>;}
function Secondary({children,...props}){return <button className="secondary" {...props}>{children}</button>;}
function Heading({children,action}){return <div className="heading"><h1>{children}</h1>{action}</div>;}
function Quote({children}){return <><blockquote className="quote">{children}</blockquote><p className="signature">Арчибальд Коровин</p></>;}
function Modal({title,onClose,children}){const ref=useRef(null);useEffect(()=>{ref.current?.showModal();return()=>ref.current?.close();},[]);return <dialog ref={ref} onCancel={onClose} className="modal"><div className="heading"><h2>{title}</h2><button className="icon-button" aria-label="Закрыть" onClick={onClose}><Icon id="icon-close"/></button></div>{children}</dialog>;}
function formatDate(day){return day?.split('-').reverse().join('.');}
function CardGraphic({card}){const parts=card?.split(':');return <span className="card-svg" dangerouslySetInnerHTML={{__html:card?cardFaceSVG(parts[0],parts[1]):cardBackSVG()}}/>;}
function GameBody({state,gateway,setState,vkReady,onDeleted}) {
 const [confirmDelete,askDelete]=useState(false),[deleteError,setDeleteError]=useState('');
 async function deleteProfile(){
  if(locked.current)return;
  locked.current=true;setPending(true);setDeleteError('');
  try{await gateway.deleteProfile();onDeleted();}
  catch{setDeleteError('Не удалось подтвердить удаление. Перезапустите игру или обратитесь в поддержку.');}
  finally{locked.current=false;setPending(false);}
 }
 const [welcome,setWelcome]=useState(state.showIntro===true);
 const [page,setPage]=useState('home'),[more,setMore]=useState(false),[sign,setSign]=useState(null),[choosing,setChoosing]=useState(true);
 const [collection,setCollection]=useState(null),[saving,setSaving]=useState(null),[message,setMessage]=useState(''),[empty,setEmpty]=useState(false),[react,setReact]=useState('');
 const [pending,setPending]=useState(false),[retry,setRetry]=useState(null),[now,setNow]=useState(Date.now()),[selectedDay,setSelectedDay]=useState(null);
 const [favoriteDone,setFavoriteDone]=useState(false),[external,setExternal]=useState(false),[notificationStatus,setNotificationStatus]=useState(''),[purchaseStatus,setPurchaseStatus]=useState(null);
 const [volume,setVolume]=useState(null);const locked=useRef(false);
 const [adAvailable,setAdAvailable]=useState(false),[rewardRetry,setRewardRetry]=useState(null);
 const day=dayKeyAt(now), isPreview=gateway.preview;
 useMusic({...state.settings,volume:volume??state.settings.volume},external);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{function restore(){if(!document.hidden&&!locked.current&&!retry)gateway.refresh().then(setState).catch(()=>setMessage('Связь потеряна. Повторите действие после восстановления сети.'));}document.addEventListener('visibilitychange',restore);return()=>document.removeEventListener('visibilitychange',restore);},[gateway,retry,setState]);
 async function perform(command,requestId=crypto.randomUUID()){
  if(locked.current||retry&&requestId!==retry.id)return null;
  locked.current=true;setPending(true);setMessage('');setReact('');
  try{
   const res=await gateway.command(command,requestId);setState(res.state);setRetry(null);
   if(res.result?.reaction)setReact(res.result.reaction);
   return res;
  }catch(err){
   const code=err?.message;
   if(errorMessages[code])setMessage(errorMessages[code]);
   else if(code==='confirm-move')setMessage('Подтвердите перенос фразы.');
   else if(!isPreview){setRetry({command,id:requestId});setMessage('Не удалось подтвердить операцию. Повторите проверку с тем же запросом.');}
   else setMessage('Действие не выполнено. '+(errorMessages[code]||'Попробуйте ещё раз.'));
   return null;
  }finally{locked.current=false;setPending(false);}
 }
 const disabled=pending||!!retry||external;
 const bannerEligible=gateway.features?.banner&&vkReady&&page==='home'&&!more&&!saving&&!confirmDelete&&!external&&(state.openedCount>=2||state.completedGames>=1);
 useEffect(()=>{
  if(!bannerEligible)return;
  let stopped=false;let sequence=Promise.resolve();
  function sync(){sequence=sequence.then(async()=>{if(stopped||document.hidden){await hideBanner();return;}await showBanner(window.matchMedia('(max-width:767px)').matches?'top':'bottom');if(stopped)await hideBanner();});}
  const media=window.matchMedia('(max-width:767px)');
  sync();media.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
  return()=>{stopped=true;media.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);sequence.then(hideBanner);};
 },[bannerEligible]);
 function go(next){setPage(next);setMore(false);setCollection(null);setEmpty(false);setMessage('');setReact('');setSaving(null);if(next==='zodiac'){setChoosing(!sign);}window.scrollTo(0,0);}
 const freeReady=now>=state.nextFreeAt;
 const canShowFavorite=vkReady&&!isPreview&&!favoriteDone&&(state.openedCount>0||state.completedGames>0)&&supports('VKWebAppAddToFavorites');
 const anyNew=Object.values(state.availability||{}).some(n=>n>0);
 const set=page==='zodiac'?sign:'base';
 const quote=set?state.lastBySet[set]:null;
 const dayParty=state.words[selectedDay||day];
 const previousDay=Object.keys(state.words).sort().reverse().find(d=>d!==day&&state.words[d].status==='playing');
 const isWordAvailable=state.words[day]?.status!=='won'&&state.words[day]?.status!=='lost';
 const canCheckAd=!!(gateway.features?.rewardTest&&vkReady&&empty&&state.balance===0&&set&&state.availability?.[set]&&!rewardRetry);
 useEffect(()=>{
  let active=true;setAdAvailable(false);
  if(canCheckAd)checkRewardAd().then(result=>{if(active)setAdAvailable(result);});
  return()=>{active=false;};
 },[canCheckAd,set]);
 async function redeemReward(attempt){
  if(locked.current||external||!gateway.features?.rewardTest)return;
  locked.current=true;setExternal(true);setMessage('');
  let completed=attempt;
  try{
   if(!completed){
    if(!adAvailable||state.balance!==0||!set)return;
    if(!await checkRewardAd()){setAdAvailable(false);setMessage('Реклама сейчас недоступна.');return;}
    completed=await gateway.startAd(set);
    if(!completed||!await showRewardAd()){setAdAvailable(false);setMessage('Просмотр не завершён. Предсказание не начислено.');return;}
    // Keep only the exact completed attempt for a lost response, not a new ad.
    setRewardRetry(completed);
   }
   const fresh=await gateway.redeemAd(completed,{kind:'stage-vk-bridge',result:true});
   setState(fresh);setRewardRetry(null);setEmpty(false);setMessage('В запасе +1 предсказание.');
  }catch(err){
   if(err?.message==='reward-unconfirmed'||err?.message==='reward-unavailable'){
    setRewardRetry(null);setMessage('Начисление не подтверждено. Проверьте запас.');
   }else setMessage('Не удалось проверить начисление. Повторите проверку, не запуская новый ролик.');
  }finally{locked.current=false;setExternal(false);}
 }

 async function openPrediction(){
  if(!set)return;
  if(!state.availability?.[set]){setMessage(errorMessages['set-exhausted']);return;}
  if(state.balance===0){setEmpty(true);setReact('');return;}
  if(await perform({type:'open',set})){setEmpty(false);if(page==='home')setWelcome(false);}
 }
 async function saveTo(id,target,move=false){const res=await perform({type:'save',id,collection:target,move});if(res){setSaving(null);if(res.result?.already)setMessage('Эта фраза уже в подборке.');}}
 async function share(text){const status=await sharePrediction(text);setMessage(status==='shared'?'Фраза и ссылка переданы в меню отправки.':status==='copied'?'Фраза и ссылка скопированы. Их можно отправить собеседнику.':status==='cancelled'?'Отправка отменена.':'Отправка и копирование недоступны в этом клиенте.');}
 async function buy(sku){
  if(locked.current||external||!gateway.features?.payments)return;
  locked.current=true;setExternal(true);setPurchaseStatus(null);
  try{
   const result=await orderBox(sku);
   if(['cancel','cancelled','canceled'].includes(result.status)){setPurchaseStatus('Покупка отменена.');return;}
   if(!result.order_id){setPurchaseStatus('Результат оплаты не подтверждён. Проверьте запас и историю заказов.');return;}
   for(let attempt=0;attempt<5;attempt++){
    const orders=await gateway.orders();
    const found=orders.find(x=>String(x.order_id)===String(result.order_id));
    if(found){setState(await gateway.refresh());setPurchaseStatus(found.test?found.status==='chargeable'&&found.credited>0?'Тестовый заказ подтверждён. В тестовом запасе +'+found.credited+' предсказаний.':'Тестовый заказ обработан.':found.status==='chargeable'?purchaseReactions.trim().split('\n')[Math.floor(Math.random()*6)]: 'Заказ закрыт.');return;}
    await new Promise(resolve=>setTimeout(resolve,1000));
   }
   setPurchaseStatus('Ожидаем подтверждение VK. Не повторяйте оплату, пока не проверите заказ.');
  }catch{setPurchaseStatus('Не удалось проверить заказ. Запас изменится только после подтверждения VK.');}
  finally{setExternal(false);locked.current=false;}
 }
 async function refreshOrders(){
  setExternal(true);try{setState(await gateway.refresh());const orders=await gateway.orders();const recent=orders[0];setPurchaseStatus(recent?'Последний заказ: '+(recent.test?'тестовый, ':'')+({chargeable:'подтверждён',canceled:'отменён',refunded:'возвращён'}[recent.status]||recent.status):'Заказов пока нет.');}catch{setPurchaseStatus('Не удалось проверить заказ.');}finally{setExternal(false);}
 }
 async function notification(value){
  if(!gateway.features?.notificationSettings||locked.current||external||retry)return;
  locked.current=true;setExternal(true);setNotificationStatus(value?'Ожидаем ответ ВКонтакте…':'Отключаем уведомления…');
  try{
   if(!value){
    // Honor opt-out on our server regardless of VK Bridge availability.
    setState(await gateway.notificationPermission(false));
    const result=await setNotificationPermission(false);
    setNotificationStatus(result.status==='confirmed'?'Уведомления отключены.':'Игра больше не будет отправлять уведомления. VK не подтвердил изменение своего разрешения.');
    return;
   }
   const result=await setNotificationPermission(true);
   if(result.status==='declined'){setNotificationStatus('Разрешение не получено. Уведомления выключены.');return;}
   setNotificationStatus('Проверяем разрешение в VK…');
   // VK sometimes returns no result even when permission has changed.
   // Independently verify before showing or saving an enabled setting.
   try{
    setState(await gateway.notificationPermission(true));
    setNotificationStatus('Уведомления включены.');
   }catch(e){
    if(e.message==='notification-permission-denied'){
     if(result.status==='untrusted'){setNotificationStatus('ВКонтакте пока не разрешает уведомления для этой игры. Попробуйте позже.');return;}
     const detail=result.status==='timeout'?'VK не ответил на запрос. ':result.status==='unsupported'?'Этот клиент VK не поддерживает запрос разрешения. ':result.status==='failed'&&result.code?'VK вернул ошибку №'+result.code+'. ':'';
     setNotificationStatus(detail+'Разрешение не подтверждено. Попробуйте открыть игру заново в VK.');
    }else if(e.message==='notification-changed')setNotificationStatus('Настройка изменилась на другом устройстве. Повторите попытку.');
    else setNotificationStatus('Не удалось проверить разрешение через VK.'+(Number.isInteger(e.vkCode)?' Ошибка VK №'+e.vkCode+'.':'')+' Попробуйте ещё раз.');
   }
  }catch{setNotificationStatus('Не удалось сохранить настройку. Попробуйте ещё раз.');}
  finally{locked.current=false;setExternal(false);}
 }
 async function startWord(date=day){const res=await perform({type:'start-word',day:date});if(res)setSelectedDay(date);}
 async function startCards(){await perform({type:'start-duel',matchId:crypto.randomUUID()});}
 const free=<div className="daily"><Secondary disabled={!freeReady||disabled} onClick={async()=>{if(await perform({type:'daily'})){setMessage('В запасе +1 предсказание. Следующее бесплатное — через 24 часа.');setEmpty(false);}}}>{freeReady?'Получить бесплатно +1':clock(state.nextFreeAt-now)}</Secondary><small>Раз в сутки</small></div>;
 const navButton=([id,label,icon],mobile=false)=><button key={id} className={'nav-button '+(page===id?'active':'')} onClick={()=>go(id)} aria-current={page===id?'page':undefined}>{mobile&&<Icon id={'icon-'+icon}/>}<span>{label}</span></button>;
 let scene,content,top=null,extraClass='';
 if(page==='home'||page==='zodiac'){
  const zodiac=page==='zodiac';
  scene=empty?'reception':zodiac?(choosing||!quote?'garden':'reception'):'library';
  if(zodiac&&choosing&&!empty){
   content=<><Heading>По знакам зодиака</Heading><p className="muted">{chooseSign.trim()}</p><div className="zodiac-grid">{signs.map(s=><button key={s.id} className="ak-zodiac" aria-pressed={sign===s.label} onClick={()=>setSign(s.label)}><Icon id={s.id}/><span>{s.label}</span></button>)}</div><Primary disabled={!sign||disabled} onClick={async()=>{if(!sign)return;setChoosing(false);await openPrediction();}}>Получить предсказание</Primary>{sign&&<small>Выбран знак: {sign}</small>}</>;
  }else if(empty){
   content=<><Heading action={zodiac?<Secondary onClick={()=>{setChoosing(true);setEmpty(false);}}>Изменить знак</Secondary>:free}>{zodiac?sign:'Запас закончился'}</Heading>{zodiac&&<h2>Запас закончился</h2>}<p>{isWordAvailable?'Сегодня ещё можно сыграть в «Слово-оберег дня».':'Слово дня уже разгадано или открыто. Можно вернуться к подборкам или сыграть в карты.'}</p>{isWordAvailable&&<Primary onClick={()=>go('word')}>Сыграть в слово дня</Primary>}<Secondary onClick={()=>go('cards')}>Карточный поединок</Secondary>{adAvailable&&state.balance===0&&!rewardRetry&&<Primary disabled={disabled} onClick={()=>redeemReward()}>Посмотреть рекламу · +1 предсказание</Primary>}{rewardRetry&&<Secondary disabled={disabled} onClick={()=>redeemReward(rewardRetry)}>Проверить начисление за рекламу</Secondary>}{anyNew&&<Secondary onClick={()=>go('shop')}>В магазин</Secondary>}<hr/><small>{freeReady?'Бесплатное предсказание доступно на Главной.':'Следующее бесплатное — через '+clock(state.nextFreeAt-now)}</small></>;
  }else{
   content=<><Heading action={zodiac?<Secondary onClick={()=>setChoosing(true)}>Изменить знак</Secondary>:free}>{zodiac?sign:titles.home}</Heading>
    {quote?<Quote>{quote.text}</Quote>:!zodiac&&welcome?<Quote>{intro.trim()}</Quote>:<p className="quote prompt">Откройте предсказание.</p>}
    <Primary disabled={disabled||!set} onClick={openPrediction}>{quote?'Открыть следующее':'Получить предсказание'}</Primary>
    {quote&&<div className="action-row"><button className="text-button" onClick={()=>setSaving(quote)}><Icon id="icon-bookmark"/>Сохранить</button><button className="text-button" onClick={()=>share(quote.text)}><Icon id="icon-share"/>Поделиться</button></div>}
   </>;
  }
 }else if(page==='word'){
  scene='library';extraClass='word-scene';top=<Heading>{titles.word}</Heading>;
  content=<>{!dayParty?<><p>{state.seen.word?'Новое слово ждёт вас.':wordIntro.trim()}</p><Primary disabled={disabled} onClick={()=>startWord(day)}>Новое слово</Primary>{previousDay&&<Secondary disabled={disabled} onClick={()=>startWord(previousDay)}>Продолжить слово от {formatDate(previousDay)}</Secondary>}</>:<>
  {dayParty.day!==day&&<Secondary disabled={disabled} onClick={()=>startWord(day)}>Новое слово сегодня</Secondary>}
  {previousDay&&dayParty.day===day&&<Secondary disabled={disabled} onClick={()=>startWord(previousDay)}>Продолжить слово от {formatDate(previousDay)}</Secondary>}
  <p className="muted">{dayParty.status==='playing'?'Попробуйте угадать слово по буквам.':dayParty.status==='won'?'Слово угадано. +1 предсказание в запасе.':'Слово не угадано.'}</p>
  <div className="flower-wrap" dangerouslySetInnerHTML={{__html:flowerSVG(dayParty.total,dayParty.opened)}}/>
  <small className="center">Открыто {dayParty.opened} из {dayParty.total} клеток</small>
  <div className="word-cells" aria-label="Загаданное слово">{dayParty.cells.map((letter,i)=><span key={i} className="letter-cell">{letter||' '}</span>)}</div>
  <div className="error-count">Допущено ошибок: {dayParty.errors} из 6<div className="ak-error-marks">{Array.from({length:6},(_,i)=><span key={i} className="ak-error-mark" data-used={i<dayParty.errors}/>)}</div></div>
  {dayParty.status==='playing'?<div className="keyboard">{[...ALPHABET].map(letter=>{const picked=dayParty.guessed.includes(letter);const found=dayParty.cells.some(x=>normalizeLetter(x??'')===letter);return <button className="ak-key" key={letter} disabled={picked||disabled} data-state={picked?(found?'found':'wrong'):undefined} onClick={()=>perform({type:'guess-letter',day:dayParty.day,letter})}>{letter==='Е'?'Е/Ё':letter}</button>;})}</div>:<><p className="character-reaction">{dayParty.reaction}</p><Primary onClick={()=>go('home')}>Открыть предсказание</Primary></>}
  </>}</>;
 }else if(page==='cards'){
  scene='card-duel';extraClass='card-scene';const duel=state.duel;const collect=<div className="ak-collection-progress" title="Соберите 36 карт, чтобы обменять их на 10 предсказаний" tabIndex={0}><Icon id="icon-cards"/><span>Колода</span><progress max="36" value={state.deck.length}/><b>{state.deck.length}/36</b></div>;
  top=<Heading action={collect}>{titles.cards}</Heading>;
  const round=duel?.round;
  content=<>{state.deck.length===36&&<Primary disabled={disabled} onClick={()=>perform({type:'exchange'})}>Обменять колоду карт на 10 предсказаний</Primary>}
  {!duel?<><p>{state.seen.cards?'Сыграйте пять раундов с Арчибальдом.':cardIntro.trim()}</p><Primary disabled={disabled} onClick={startCards}>Начать поединок</Primary></>:<>
   <div className="ak-round-panel"><small>Раунд {duel.number} из 5</small><b>Вы {duel.player} : {duel.archibald} Арчибальд</b></div>
   <p className="center character-reaction">{round.reaction||'Выберите одну карту.'}</p>
   <div className="cards-row revealed"><div><small>Загадано</small><CardGraphic card={round.target}/></div><div><small>Выбор Арчибальда</small><CardGraphic card={round.archibald}/></div></div>
   <div className="cards-row">{round.options.map(card=><button className="ak-card" key={card} aria-label={'Карта '+card} data-state={round.selected===card?(card===round.target?'correct':'incorrect'):undefined} disabled={!!round.selected||disabled||duel.status==='finished'} onClick={()=>perform({type:'choose-card',matchId:duel.id,round:duel.number,card})}><CardGraphic card={card}/>{round.selected===card&&<small>{card===round.target?'Верно':'Мимо'}</small>}</button>)}</div>
   {duel.status==='finished'?<><p className="character-reaction">{duel.finalReaction}</p><b>{duel.player>duel.archibald?'Победа':duel.player===duel.archibald?'Ничья':'Победа Арчибальда'}{duel.award?' · +1 карта':''}</b><Primary disabled={disabled} onClick={startCards}>Сыграть ещё</Primary><Secondary onClick={()=>go('home')}>Открыть предсказание</Secondary></>:round.selected&&<Primary disabled={disabled} onClick={()=>perform({type:'next-round',matchId:duel.id,round:duel.number})}>Следующий раунд</Primary>}
   </>}</>;
 }else if(page==='collections'){
  scene=collection==='time-will-tell'?'desk':'library';
  const rows=collection?Object.values(state.collections[collection]).sort((a,b)=>b.savedAt-a.savedAt):[];
  content=collection?<><Heading action={<Secondary onClick={()=>setCollection(null)}>Назад</Secondary>}>{COLLECTIONS[collection]}</Heading>{collection==='time-will-tell'&&<small>{state.stats.pending} ждут проверки</small>}
   {!rows.length?<p>Здесь пока нет фраз.</p>:rows.map(item=><article className="saved" key={item.id}>
    {collection==='time-will-tell'&&<small>{item.mark==='hit'?'Сбылось':item.mark==='miss'?'Мимо':'Ждёт проверки'}</small>}
    <p>{item.text}</p>{collection==='time-will-tell'&&<div className="action-row"><Secondary aria-pressed={item.mark==='hit'} disabled={disabled} onClick={()=>perform({type:'mark',id:item.id,mark:'hit'})}>Сбылось</Secondary><Secondary aria-pressed={item.mark==='miss'} disabled={disabled} onClick={()=>perform({type:'mark',id:item.id,mark:'miss'})}>Мимо</Secondary></div>}
    <button className="text-button" onClick={()=>setSaving(item)}>Перенести</button>
   </article>)}</>:<><Heading>Подборки</Heading><div className="collection-list">{Object.entries(COLLECTIONS).map(([key,title])=><button className="saved collection-entry" key={key} onClick={()=>setCollection(key)}><Icon id="icon-bookmark"/><span><b>{title}</b><small>{Object.keys(state.collections[key]).length} фраз{key==='time-will-tell'?' · '+state.stats.pending+' ждут проверки':''}</small></span><Icon id="icon-right"/></button>)}</div><h2>Статистика</h2><div className="stats"><div><strong>{state.stats.checked}</strong><small>Проверено</small></div><div><strong>{state.stats.hit}</strong><small>Сбылось</small></div><div><strong>{state.stats.miss}</strong><small>Мимо</small></div></div></>;
 }else if(page==='shop'){
  scene='armchair';content=<><Heading>Магазин</Heading><p className="muted">Пополните запас предсказаний</p>{gateway.features?.paymentTest&&<p className="muted">Тестовые покупки. Не подтверждайте списание реальных голосов.</p>}<div className="packages">{PACKAGES.map(p=><article key={p.id} className="package"><div><strong>{p.amount}</strong><small>предсказаний</small></div><Primary disabled={disabled||!anyNew||!gateway.features?.payments||!supports('VKWebAppShowOrderBox')} onClick={()=>buy(p.id)}>{p.votes} голос{p.votes===2?'а':'ов'}</Primary></article>)}</div><small>{!anyNew?'Все наборы исчерпаны. Продажи приостановлены.':!gateway.features?.payments?'Оплаты пока недоступны.':'Баланс пополняется после подтверждения VK.'}</small>{gateway.features?.payments&&<Secondary disabled={disabled} onClick={refreshOrders}>Проверить заказ</Secondary>}{purchaseStatus&&<p role="status">{purchaseStatus}</p>}</>;
 }else if(page==='bio'){
  content=<div className="bio"><Heading>{titles.bio}</Heading><img src={ROOT+'images/father.webp'} alt="Отец Арчибальда Коровина"/><p>{biography.trim()}</p></div>;
 }else if(page==='about'){
  scene='garden';content=<><Heading>Об игре</Heading><p>Антигороскоп — ироничные мысли и добрые напутствия от Арчибальда Коровина. Знаки зодиака здесь — повод для шутки, а не руководство к жизни.</p><hr/><h2>Авторы</h2><p>Сведения об авторах будут добавлены.</p><h2>Документы и поддержка</h2>{gateway.legal?<p><a href={gateway.legal.agreement.url} target="_blank" rel="noreferrer">Пользовательское соглашение</a> · <a href={gateway.legal.privacy.url} target="_blank" rel="noreferrer">Политика конфиденциальности</a></p>:<p>Документы готовятся.</p>}<p><a href="https://vk.ru/club244478122" target="_blank" rel="noreferrer">Написать в поддержку ВКонтакте</a></p>
  <Secondary disabled={disabled} onClick={()=>{setDeleteError('');askDelete(true);}}>Удалить игровые данные</Secondary>
  {confirmDelete&&<Modal title="Удалить игровые данные?" onClose={()=>{if(!pending)askDelete(false);}}>
   <p>Вы потеряете прогресс, подборки, карты и весь запас, включая купленные предсказания. Сеансы на всех устройствах завершатся. Отменить удаление нельзя.</p>
   <p>Сведения о заказах сохранятся для сверки. Удаление не оформляет возврат.</p>
   {deleteError&&<p role="alert">{deleteError}</p>}
   <Secondary disabled={pending} onClick={()=>askDelete(false)}>Отмена</Secondary>
   <Primary disabled={disabled} onClick={deleteProfile}>{pending?'Удаляем…':'Удалить безвозвратно'}</Primary>
  </Modal>}<hr/><h2>Музыка</h2><p>“Comfortable Mystery 4” — Kevin MacLeod (incompetech.com). <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. <a href="https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100535" target="_blank" rel="noreferrer">Источник</a>. Изменения: эквализация, выравнивание громкости, обрезка тишины, плавное зацикливание и сжатие до 96 кбит/с.</p></>;
 }else if(page==='settings'){
  content=<><Heading>Настройки</Heading><div className="settings-grid"><section><h2>Звук</h2><div className="saved"><label className="setting-row">Музыка<input type="checkbox" checked={state.settings.music} disabled={disabled} onChange={e=>perform({type:'settings',music:e.target.checked})}/></label><label className="setting-row" htmlFor="volume">Громкость музыки <span>{Math.round((volume??state.settings.volume)*100)}%</span></label><input className="ak-range" id="volume" type="range" min="0" max="100" value={Math.round((volume??state.settings.volume)*100)} disabled={disabled} onChange={e=>setVolume(Number(e.target.value)/100)} onPointerUp={async e=>{const v=Number(e.currentTarget.value)/100;await perform({type:'settings',volume:v});setVolume(null);}} onKeyUp={async e=>{const v=Number(e.currentTarget.value)/100;await perform({type:'settings',volume:v});setVolume(null);}}/></div></section><section><h2>Согласия и уведомления</h2><div className="saved"><b>Уведомления ВКонтакте</b><small>{state.settings.notifications?'Вкл.':'Выкл.'}</small><Secondary disabled={disabled||!gateway.features?.notificationSettings} onClick={()=>notification(!state.settings.notifications)}>{state.settings.notifications?'Отключить уведомления':'Разрешить уведомления'}</Secondary>{notificationStatus&&<p role="status" aria-live="polite">{notificationStatus}</p>}</div></section></div></>;
 }
 return <div className="shell">
 <header className="header"><button className="brand" onClick={()=>go('home')}>Антигороскоп</button><nav className="desktop-nav" aria-label="Основное меню">{nav.map(n=>navButton(n))}</nav><div className="header-actions"><span className="balance" aria-label={'Запас: '+state.balance}>Запас: <b>{state.balance}</b></span>{canShowFavorite&&<button className="icon-button desktop-favorite" aria-label="Добавить в избранное" onClick={async()=>setFavoriteDone(await favorite())}><Icon id="icon-star"/></button>}<button className="icon-button" aria-label="Настройки" onClick={()=>go('settings')}><Icon id="icon-settings"/></button></div></header>
 {isPreview&&<div className="test-label">Тестовый стенд · без реальных покупок и рекламы</div>}
 <main className={'main '+extraClass+(scene?' has-scene':'')}>
 {top&&<div className="game-heading">{top}</div>}<div className="screen">{scene&&<Scene name={scene}/>}<section className="screen-content" aria-label={titles[page]}>{content}</section></div>
 {(message||react||retry)&&<div className="feedback" role="status">{message||react}{retry&&<Secondary disabled={pending} onClick={()=>perform(retry.command,retry.id)}>Проверить операцию</Secondary>}<button className="icon-button" aria-label="Скрыть сообщение" disabled={!!retry} onClick={()=>{setMessage('');setReact('');}}><Icon id="icon-close"/></button></div>}
 </main>
 <nav className="mobile-nav" aria-label="Основное меню">{nav.slice(0,5).map(n=>navButton(n,true))}<button className={'nav-button '+(!nav.slice(0,5).some(n=>n[0]===page)&&page!=='settings'?'active':'')} onClick={()=>setMore(!more)} aria-expanded={more}><Icon id="icon-more"/><span>Ещё</span></button></nav>
 {more&&<Modal title="Ещё" onClose={()=>setMore(false)}>{nav.slice(5).map(([id,label,icon])=><button key={id} className="menu-item" onClick={()=>go(id)}><Icon id={'icon-'+icon}/>{id==='bio'?titles.bio:label}<Icon id="icon-right"/></button>)}{canShowFavorite&&<button className="menu-item" onClick={async()=>{setFavoriteDone(await favorite());setMore(false);}}>Добавить в избранное</button>}</Modal>}
 {saving&&<Modal title="Выберите подборку" onClose={()=>setSaving(null)}>{Object.entries(COLLECTIONS).map(([key,label])=>{const found=Object.keys(state.collections).find(k=>Object.hasOwn(state.collections[k],saving.id));return <button className="menu-item" key={key} disabled={disabled} onClick={()=>saveTo(saving.id,key,!!found&&found!==key)}>{label}{found===key?' · Уже здесь':found?' · Перенести':''}<Icon id="icon-right"/></button>;})}</Modal>}
 </div>;
}
export default function App(){
 const [deleted,setDeleted]=useState(false);
 const [session,setSession]=useState(null),[state,setState]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[vkReady,setVkReady]=useState(false),[legal,setLegal]=useState(null),[accepted,setAccepted]=useState(false);
 async function launch(acceptance){setLoading(true);setError('');try{const {gateway,state}=await startGateway(acceptance);setSession(gateway);setState(state);}catch(e){if(e.legal){setLegal(e.legal);setAccepted(false);}else setError(errorMessages[e.message]||'Не удалось запустить игру. Проверьте подключение к интернету.');}finally{setLoading(false);}}
 useEffect(()=>{initVK().then(setVkReady);launch();},[]);
 if(deleted)return <main className="entry"><section><h1>Игровые данные удалены</h1><p>Можно закрыть приложение. При следующем входе потребуется снова принять документы.</p></section></main>;
 if(!state||!session)return <div className="entry"><h1>Антигороскоп</h1>{loading?<p role="status">Загрузка…</p>:legal?<><p>Перед началом ознакомьтесь с документами игры.</p><a href={legal.agreement.url} target="_blank" rel="noreferrer">Пользовательское соглашение</a><a href={legal.privacy.url} target="_blank" rel="noreferrer">Политика конфиденциальности</a><label className="setting-row"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>Я принимаю соглашение и ознакомлен(а) с политикой</label><Primary disabled={!accepted} onClick={()=>launch({accepted:true,agreementVersion:legal.agreement.version,privacyVersion:legal.privacy.version})}>Продолжить</Primary>{error&&<p role="alert">{error}</p>}</>:<><p role="alert">{error}</p><Primary onClick={()=>launch()}>Повторить</Primary></>}</div>;
 return <GameBody onDeleted={()=>{setDeleted(true);setState(null);setSession(null);}} state={state} gateway={session} setState={setState} vkReady={vkReady}/>;
}
