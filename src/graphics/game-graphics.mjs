// Original Antihoroscope vector artwork. All functions return SVG markup.
// A host component owns progress, card selection, and error counters.
const NS = 'http://www.w3.org/2000/svg';
export const colors = Object.freeze({
  plum:'#58345E', plumLight:'#A071A5', petalPale:'#E4D1E5',
  petalStroke:'#916797', brass:'#C9A663', rim:'#BBA78F',
  paper:'#FFF9F1', ink:'#302633', red:'#A23843', green:'#486C52',
  leaf:'#83917A', stem:'#687B62'
});
const P=colors;
const wrap=(viewBox,body,extra='')=>`<svg xmlns="${NS}" viewBox="${viewBox}" ${extra}>${body}</svg>`;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function flowerSVG(total, opened){
  if(!Number.isInteger(total)||total<1||total>40||!Number.isInteger(opened)||opened<0||opened>total) throw new RangeError('Invalid flower state');
  const rx= Math.min(18, 32.5 * Math.sin(Math.PI / Math.max(2,total)));
  const petals=Array.from({length:total},(_,i)=>`<ellipse data-petal="${i}" cx="80" cy="43" rx="${rx.toFixed(2)}" ry="31" transform="rotate(${(360*i/total).toFixed(3)} 80 76)" fill="${i<opened?P.plumLight:P.petalPale}" stroke="${P.petalStroke}" stroke-width="1.35"/>`).join('');
  return wrap('0 0 160 160',`<path d="M80 79V151" stroke="${P.stem}" stroke-width="3.4" stroke-linecap="round"/><path d="M80 135Q61 135 54 110Q71 111 80 126Z" fill="${P.leaf}" stroke="${P.stem}" stroke-width="1.2"/>${petals}<circle cx="80" cy="76" r="14.5" fill="${P.brass}" stroke="#9F814D" stroke-width="1.5"/>`,`class="ak-flower" data-long="${total>=12}" role="img" aria-label="Открыто ${opened} из ${total} клеток"`);
}

export const ranks=Object.freeze(['6','7','8','9','10','В','Д','К','Т']);
export const suits=Object.freeze({
 spades:{name:'пики',red:false,d:'M12 2C10 5.9 3.1 9.5 3.1 14.3c0 3.2 2.5 5 5.1 4.1 1.1-.4 2-1.1 2.6-2.1-.4 2.7-1.3 4-2.3 5h7c-1-1-1.9-2.3-2.3-5 .6 1 1.5 1.7 2.6 2.1 2.6.9 5.1-.9 5.1-4.1C20.9 9.5 14 5.9 12 2Z'},
 hearts:{name:'червы',red:true,d:'M12 21C9.8 18.4 2.8 12.7 2.8 8.2c0-3 2-5.2 4.8-5.2 2 0 3.6 1.2 4.4 2.9C12.8 4.2 14.4 3 16.4 3c2.8 0 4.8 2.2 4.8 5.2 0 4.5-7 10.2-9.2 12.8Z'},
 clubs:{name:'трефы',red:false,d:'M12 2.4c-2.7 0-4.7 2.1-4.7 4.7 0 1.4.5 2.5 1.4 3.5-1-.6-2-.8-3-.5-2.7.4-4.3 2.5-4 5 .4 2.5 2.6 4.1 5.1 3.8 1.7-.1 3.2-1.1 4-2.6-.3 2.7-1.1 4-2.5 5.2h7.4c-1.4-1.2-2.2-2.5-2.5-5.2.8 1.5 2.3 2.5 4 2.6 2.5.3 4.7-1.3 5.1-3.8.3-2.5-1.3-4.6-4-5-1-.3-2-.1-3 .5.9-1 1.4-2.1 1.4-3.5 0-2.6-2-4.7-4.7-4.7Z'},
 diamonds:{name:'бубны',red:true,d:'M12 1.8 21 12 12 22.2 3 12Z'}
});
export function cardFaceSVG(rank,suit){
 if(!ranks.includes(rank)||!Object.hasOwn(suits,suit)) throw new RangeError('Invalid card');
 const s=suits[suit],fill=s.red?P.red:P.ink;
 return wrap('0 0 120 180',`<rect x="1" y="1" width="118" height="178" rx="7" fill="${P.paper}" stroke="${P.rim}" stroke-width="1.5"/><g fill="${fill}" font-family="Open Sans,Arial,sans-serif" font-size="20" font-weight="700"><text x="11" y="27">${rank}</text><text x="109" y="164" text-anchor="end">${rank}</text></g><g fill="${fill}" transform="translate(42 71) scale(1.5)"><path d="${s.d}"/></g>`,`role="img" aria-label="${rank}, ${s.name}"`);
}
export function cardBackSVG(){
  return wrap('0 0 120 180',`<rect x="1" y="1" width="118" height="178" rx="7" fill="${P.plum}" stroke="${P.rim}" stroke-width="1.5"/>
  <rect x="8" y="8" width="104" height="164" rx="4.5" fill="#65466C" stroke="#D3BA88" stroke-width="1.1"/>
  <path d="M60 13 16 90 60 167 104 90Z" fill="none" stroke="#D3BA88" stroke-width="1.1"/>
  <g fill="#E2CDA3"><path d="M43 101h-8v-1.2h2.4l9.1-22h1.6l9.2 22h2.3v1.2H49v-1.2h3.5l-2.8-7H41l-2.7 7H43Zm-1.5-9.6h7.6l-3.9-9.8Z"/><path d="M61 78h11v1.2h-3.5v10l9.4-10H75V78h9v1.2h-3.4l-9 9.4 10.6 11.2h2.8v1.2H73.8v-1.2h3.2l-8.5-9.3v9.3H72v1.2H61v-1.2h3.5V79.2H61Z"/></g>`,`role="img" aria-label="Закрытая карта"`);
}
const Z={
 aries:['Овен','M12 21V9C12 5 10 3 7 3S2.5 5 3.5 8.5M12 9c0-4 2-6 5-6s4.5 2 3.5 5.5'],
 taurus:['Телец','M5 3c0 4.4 3.1 6.4 7 6.4S19 7.4 19 3M12 9.4a6.1 6.1 0 1 1 0 12.2 6.1 6.1 0 0 1 0-12.2Z'],
 gemini:['Близнецы','M5 3.5c4 2 10 2 14 0M5 20.5c4-2 10-2 14 0M8.5 5v14M15.5 5v14'],
 cancer:['Рак','M6 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM3.5 5.6c4.2-3.1 11-2.7 16.5.4M18 12.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM20.5 18.4C16.3 21.5 9.5 21.1 4 18'],
 leo:['Лев','M6.6 15.6a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7ZM10 12C7.3 6 10.5 2.9 13.7 3.7c3.8.9 3.7 4.6 1.4 8.7-1.8 3.3-1.9 6.2.5 7.8 1.7 1.1 3.9.2 4.9-1.5'],
 virgo:['Дева','M3 4.5V17M3 7.5c2.3-4.3 6-4.2 6 0V17M9 7.5c2.3-4.3 6-4.2 6 0v7.2c0 4.8 2.2 6 5.4 6M15 12.5c3.1-3.5 6.7-2.5 5.5 1.2-.8 2.6-3.8 5.7-7.2 7.1'],
 libra:['Весы','M3 16h6a6 6 0 1 1 6 0h6M3 20h18'],
 scorpio:['Скорпион','M2.8 4.5V17M2.8 7.5c2.5-4.3 6.1-4.2 6.1 0V17M8.9 7.5c2.5-4.3 6.1-4.2 6.1 0v9c0 3 2 3.5 5.6 3.5M18 17.5l2.6 2.5-2.6 2.5'],
 sagittarius:['Стрелец','M4 20 20 4M11 4h9v9M6.2 12.8l5 5'],
 capricorn:['Козерог','M2.7 5.5C4.1 3.2 6.1 3.4 7.3 5.6L11 15.5l3-8.8c.8-2.2 3.1-2.3 3.1.1 0 2.4-1.6 6.1-3.2 8.3-1.7 2.3-.7 5.3 2.2 5.5 3.6.3 5.3-3.8 3.1-5.7-1.9-1.7-4.4-.4-5.9 1.1'],
 aquarius:['Водолей','M2.5 8.2 7 4l4 4.2 4-4.2 4 4.2L22 5M2.5 16.5 7 12.3l4 4.2 4-4.2 4 4.2 3-3.2'],
 pisces:['Рыбы','M5 3c6 5 6 13 0 18M19 3c-6 5-6 13 0 18M3 12h18']
};
export const zodiac=Object.freeze(Z);
const I={
 home:['Главная','<path d="M3 10.5 12 3l9 7.5M5.3 9v11h5v-6h3.4v6h5V9"/>'],
 zodiac:['Зодиак','<circle cx="12" cy="12" r="4"/><path d="M12 2.6v3M12 18.4v3M2.6 12h3M18.4 12h3M5.4 5.4l2 2m9.2 9.2 2 2m0-13.2-2 2m-9.2 9.2-2 2"/>'],
 flower:['Слово','<g><ellipse cx="12" cy="6" rx="2.3" ry="3"/><ellipse cx="12" cy="6" rx="2.3" ry="3" transform="rotate(60 12 12)"/><ellipse cx="12" cy="6" rx="2.3" ry="3" transform="rotate(120 12 12)"/><ellipse cx="12" cy="6" rx="2.3" ry="3" transform="rotate(180 12 12)"/><ellipse cx="12" cy="6" rx="2.3" ry="3" transform="rotate(240 12 12)"/><ellipse cx="12" cy="6" rx="2.3" ry="3" transform="rotate(300 12 12)"/></g><circle cx="12" cy="12" r="2.7"/>'],
 cards:['Карты','<rect x="7" y="3" width="13" height="17" rx="2"/><path d="M4 6H3v14a2 2 0 0 0 2 2h11v-1"/><path d="M13.5 7 17 11.5 13.5 16 10 11.5Z"/>'],
 collection:['Подборки','<path d="M7 4h11a2 2 0 0 1 2 2v14H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm0 0v13m0 0h13"/><path d="M11 8h5m-5 4h5"/>'],
 more:['Ещё','<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.65"/><circle cx="12" cy="12" r="1.65"/><circle cx="19" cy="12" r="1.65"/></g>'],
 settings:['Настройки','<path d="m10 3-.6 2.5-2 .9-2.3-1.2-2 3.2 2 1.8-.1 2.6-2 1.9L5 18l2.3-1 2 1 .6 2.6h4.2l.6-2.6 2-1 2.3 1 2-3.3-2-1.9v-2.6l2-1.8-2-3.2-2.3 1.2-2-.9L14 3Z"/><circle cx="12" cy="12" r="3.2"/>'],
 star:['Избранное','<path d="m12 3 2.8 5.9 6.5.9-4.7 4.7 1.1 6.5-5.7-3.1-5.7 3.1 1.1-6.5-4.7-4.7 6.5-.9Z"/>'],
 bookmark:['Сохранить','<path d="M6 3.5h12v17L12 16l-6 4.5Z"/>'],
 share:['Поделиться','<path d="M4 12.5v6.3A2.2 2.2 0 0 0 6.2 21h11.6a2.2 2.2 0 0 0 2.2-2.2v-6.3M12 3v13m-5-8 5-5 5 5"/>'],
 left:['Назад','<path d="m10 5-7 7 7 7M3 12h18"/>'],
 right:['Вперёд','<path d="m14 5 7 7-7 7M21 12H3"/>'],
 close:['Закрыть','<path d="m5 5 14 14M19 5 5 19"/>'],
 clock:['Таймер','<circle cx="12" cy="13" r="8.5"/><path d="M12 8v5l3 2M9 2.4h6"/>'],
 info:['Об игре','<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none"/>'],
 check:['Верно','<path d="m4 12 5 5 11-11"/>'],
 error:['Ошибка','<circle cx="12" cy="12" r="9"/><path d="m8 8 8 8m0-8-8 8"/>'],
 music:['Музыка','<path d="M9 17.5V5l10-2v12.5"/><ellipse cx="6.2" cy="18" rx="2.8" ry="2.5"/><ellipse cx="16.2" cy="16" rx="2.8" ry="2.5"/>'],
 volume:['Звук','<path d="M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8m2.7-10.8a9.5 9.5 0 0 1 0 13.6"/>'],
 mute:['Без звука','<path d="M3 9h4l5-4v14l-5-4H3Zm13 .5 5 5m0-5-5 5"/>'],
 bell:['Уведомления','<path d="M4 17h16l-2-3.5V9a6 6 0 0 0-12 0v4.5L4 17Zm5.6 3a2.6 2.6 0 0 0 4.8 0"/>'],
 shop:['Магазин','<path d="M5 8h14l1 13H4Zm4 0V5a3 3 0 1 1 6 0v3"/>'],
 biography:['Биография','<path d="M12 5c-3.2-2-6-2-9-1v15c3-1 6-.8 9 1 3-1.8 6-2 9-1V4c-3-1-5.8-1-9 1v15Z"/>'],
 plus:['Добавить','<path d="M12 4v16M4 12h16"/>'],
 chevron:['Раскрыть','<path d="m5 9 7 7 7-7"/>'],
 spinner:['Загрузка','<path d="M12 3a9 9 0 1 1-9 9"/>']
};
export const icons=Object.freeze(I);
const lineGroup=body=>`<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
export function glyphSVG(id, color=P.plum) {
 if(!/^#[0-9a-fA-F]{6}$/.test(color)) throw new RangeError('Invalid color');
 let body;
 if(id.startsWith('zodiac-')&&Object.hasOwn(Z,id.slice(7))) body=lineGroup(`<path d="${Z[id.slice(7)][1]}"/>`);
 else if (id.startsWith('icon-')&&Object.hasOwn(I,id.slice(5))) body=lineGroup(I[id.slice(5)][1]);
 else if(id.startsWith('suit-')&&Object.hasOwn(suits,id.slice(5)))body=`<path fill="currentColor" d="${suits[id.slice(5)].d}"/>`;
 else throw new RangeError('Unknown glyph');
 return wrap('0 0 24 24',body,`color="${color}" aria-hidden="true"`);
}
export function spriteSVG(){
 let symbols=[];
 for(const [id,[,d]] of Object.entries(Z))symbols.push(`<symbol id="zodiac-${id}" viewBox="0 0 24 24">${lineGroup(`<path d="${d}"/>`)}</symbol>`);
 for(const [id,[,body]] of Object.entries(I))symbols.push(`<symbol id="icon-${id}" viewBox="0 0 24 24">${lineGroup(body)}</symbol>`);
 for(const [id,s] of Object.entries(suits))symbols.push(`<symbol id="suit-${id}" viewBox="0 0 24 24"><path fill="currentColor" d="${s.d}"/></symbol>`);
 return `<svg xmlns="${NS}">${symbols.join('\n')}</svg>\n`;
}
