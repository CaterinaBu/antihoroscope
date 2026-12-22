import {test} from 'node:test';
import assert from 'node:assert/strict';
import { newPlayer, beginVisit, applyCommand, publicWord, publicDuel, playerView, collectionStats, DECK, DAY_MS, dayKeyAt, thresholdReached, anyUnused } from '../src/game/rules.mjs';
import {executeTransaction} from '../src/game/transaction.mjs';
const catalog={predictions:{base:Array.from({length:7},(_,i)=>({id:'base-'+i,text:'Text '+i})),Овен:[{id:'a-1',text:'Овен'}]},words:['мёд'],reactions:Object.fromEntries(['round-both','round-neither','round-player-only','round-archibald-only'].map(n=>['archibald-cards/'+n,Array.from({length:8},(_,i)=>n+i)]))};
let ctx={catalog,now:1000,day:'2026-12-22',rng:()=>0};
const run=(s,c,override={})=>applyCommand(s,c,{...ctx,...override});
const step=(s,c,override={})=>run(s,c,override).state;
test('one-time initial balance; 24 hours independent of day',()=>{
 let s=newPlayer(); assert.equal(s.balance,10);
 s=step(s,{type:'daily'}); assert.equal(s.balance,11); assert.equal(s.nextFreeAt,1000+DAY_MS);
 assert.throws(()=>step(s,{type:'daily'},{now:1000+DAY_MS-1}),/daily-not-ready/);
 s=step(s,{type:'daily'},{now:1000+DAY_MS}); assert.equal(s.balance,12);
});
test('independent stable ID histories, no repeats after reorder, no debit on exhaustion',()=>{
 let s=newPlayer(); s=step(s,{type:'open',set:'base'}); const old=s.lastBySet.base.id;
 const reversed={...catalog,predictions:{...catalog.predictions,base:[...catalog.predictions.base].reverse()}};
 s=step(s,{type:'open',set:'base'},{catalog:reversed}); assert.notEqual(s.lastBySet.base.id,old);
 s=step(s,{type:'open',set:'Овен'}); const before=s.balance;
 assert.throws(()=>step(s,{type:'open',set:'Овен'}),/set-exhausted/); assert.equal(s.balance,before);
 for(let i=0;i<5;i++)s=step(s,{type:'open',set:'base'});
 assert.equal(new Set(s.history.base).size,7);assert.equal(anyUnused(s,catalog),false);
 assert.equal(thresholdReached(s,catalog,'base').reached,true);
});
test('balance cannot go negative or be credited by client payment/ad',()=>{
 let s=newPlayer();s.balance=0;
 for(const c of [{type:'open',set:'base'},{type:'purchase',amount:100},{type:'reward-ad'}])assert.throws(()=>step(s,c));
 assert.equal(s.balance,0);
});
test('Е/Ё, repeated letters, reveal and award only once; previous-day resume',()=>{
 let s=step(newPlayer(),{type:'start-word'});const day=ctx.day;
 assert.equal(playerView(s).words[day].cells.every(x=>x===null),true);
 assert.equal('word' in playerView(s).words[day],false);
 s=step(s,{type:'guess-letter',day,letter:'е'});assert.deepEqual(publicWord(s.words[day]).cells,[null,'Ё',null]);
 s=step(s,{type:'guess-letter',day,letter:'Ё'});assert.equal(s.words[day].guessed.length,1);
 s=step(s,{type:'start-word'},{day:'2026-12-23'});
 s=step(s,{type:'guess-letter',day,letter:'м'},{day:'2026-12-23'});
 s=step(s,{type:'guess-letter',day,letter:'д'},{day:'2026-12-23'});
 assert.equal(s.words[day].status,'won');assert.equal(s.balance,11);
 assert.throws(()=>step(s,{type:'guess-letter',day,letter:'д'}));
 s=step(s,{type:'start-word',day},{day:'2026-12-23'});assert.equal(s.balance,11);
});
test('six distinct errors, reveal without bonus and preserve flower',()=>{
 let s=step(newPlayer(),{type:'start-word'});const day=ctx.day;
 s=step(s,{type:'guess-letter',day,letter:'Е'});
 for(const letter of 'АБВГЖЗ')s=step(s,{type:'guess-letter',day,letter});
 assert.equal(s.words[day].status,'lost');assert.equal(s.balance,10);
 assert.equal(publicWord(s.words[day]).opened,1);assert.deepEqual(publicWord(s.words[day]).cells,['М','Ё','Д']);
});
test('duel secrets absent in view; four possible outcomes and exact five rounds',()=>{
 for(const [target,arch,player,expected] of [[0,0,0,[1,1]],[0,1,0,[1,0]],[0,0,1,[0,1]],[0,1,2,[0,0]]]){
  let s=step(newPlayer(),{type:'start-duel',matchId:'match'});
  s.duel.round.target=s.duel.round.options[target];s.duel.round.archibald=s.duel.round.options[arch];
  assert.equal('target' in publicDuel(s.duel).round,false);
  s=step(s,{type:'choose-card',matchId:'match',round:1,card:s.duel.round.options[player]});
  assert.deepEqual([s.duel.player,s.duel.archibald],expected);
  assert.throws(()=>step(s,{type:'choose-card',matchId:'match',round:1,card:s.duel.round.options[player]}));
 }
 let s=step(newPlayer(),{type:'start-duel',matchId:'win'});
 for(let i=1;i<=5;i++){
  s.duel.round.archibald=s.duel.round.options[1];
  s=step(s,{type:'choose-card',matchId:'win',round:i,card:s.duel.round.target});
  if(i<5)s=step(s,{type:'next-round',matchId:'win',round:i});
 }
 assert.equal(s.duel.status,'finished');assert.equal(s.duel.player,5);assert.equal(s.deck.length,1);assert.equal(new Set(s.duel.usedReactions).size,5);
 assert.throws(()=>step(s,{type:'next-round',matchId:'win',round:5}));
});
test('full deck stays intact and exchanges once',()=>{
 let s=newPlayer();s.deck=[...DECK];s=step(s,{type:'exchange'});
 assert.equal(s.balance,20);assert.deepEqual(s.deck,[]); assert.throws(()=>step(s,{type:'exchange'}),/deck-incomplete/);
});
test('collection duplicate, correction and simultaneous milestones',()=>{
 let s=newPlayer();
 for(let i=0;i<5;i++){s=step(s,{type:'open',set:'base'});let id=s.lastBySet.base.id;
  s=step(s,{type:'save',collection:'time-will-tell',id});
  s=step(s,{type:'save',collection:'time-will-tell',id});
  const result=run(s,{type:'mark',id,mark:i<2?'miss':'hit'});
  if(i===4)assert.deepEqual(result.result.events,['stats-five-checks','stats-three-hits']);
  s=result.state;
 }
 assert.deepEqual(collectionStats(s),{hit:3,miss:2,checked:5,pending:0});
 const id=s.lastBySet.base.id;const r=run(s,{type:'mark',id,mark:'miss'});
 assert.equal(r.result.corrected,true);assert.equal(collectionStats(r.state).checked,5);
});
test('date key requires explicit zone; midnight boundary',()=>{
 assert.equal(dayKeyAt(Date.parse('2026-12-22T20:59:59Z'),'Europe/Moscow'),'2026-12-22');
 assert.equal(dayKeyAt(Date.parse('2026-12-22T21:00:00Z'),'Europe/Moscow'),'2026-12-23');
 assert.throws(()=>dayKeyAt(Date.now(),null));
});
test('atomic transaction contract: duplicate request returns same result; conflict rejected',async()=>{
 let state=newPlayer(); const receipts=new Map();
 const store={withPlayerLock:(_,action)=>action({getState:async()=>state,getReceipt:async id=>receipts.get(id),commit:async data=>{state=data.state;receipts.set(data.requestId,data.receipt)}})};
 const first=await executeTransaction(store,'player','request_1',{type:'open',set:'base'},ctx);
 const repeat=await executeTransaction(store,'player','request_1',{type:'open',set:'base'},ctx);
 assert.equal(repeat.replayed,true);assert.deepEqual(first.result,repeat.result);assert.equal(state.balance,9);
 await assert.rejects(()=>executeTransaction(store,'player','request_1',{type:'daily'},ctx),/request-id-conflict/);
});

test('one collection only, confirmed transfer retains mark and statistics',()=>{
 let s=step(newPlayer(),{type:'open',set:'base'});const id=s.lastBySet.base.id;
 s=step(s,{type:'save',collection:'time-will-tell',id});
 s=step(s,{type:'mark',id,mark:'hit'});
 assert.throws(()=>step(s,{type:'save',collection:'memory',id}),/confirm-move/);
 s=step(s,{type:'save',collection:'memory',id,move:true});
 assert.equal(s.collections.memory[id].mark,'hit');assert.equal(s.collections['time-will-tell'][id],undefined);
 assert.equal(collectionStats(s).hit,1);
 s=step(s,{type:'save',collection:'time-will-tell',id,move:true});
 assert.equal(s.collections['time-will-tell'][id].mark,'hit');
 assert.equal(collectionStats(s).checked,1);
});
test('new launch clears visible unsaved phrases and unfinished duel, never refunds balance',()=>{
 let s=step(newPlayer(),{type:'open',set:'base'});
 s=step(s,{type:'start-duel',matchId:'incomplete'});
 s=beginVisit(s);assert.deepEqual(s.lastBySet,{});assert.equal(s.duel,null);
 assert.equal(s.balance,9);assert.equal(s.history.base.length,1);
});
