import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase,createStore} from '../server/database.mjs';
import {createRewards,canReward} from '../server/rewards.mjs';
import {newPlayer} from '../src/game/rules.mjs';
const now=Date.parse('2026-12-22T00:00:00Z'),catalog={predictions:{base:[{id:'a',text:'A'}]},words:['мёд'],reactions:{}};
test('reward only with provider verification, zero at start, one receipt and one award, no forged Bridge success',async()=>{
 const db=await openDatabase({local:true});
 try{
  assert.equal(createRewards(db,catalog),null);
  const state=newPlayer();state.balance=0;
  await db.query('INSERT INTO korovin_players(vk_user_id,state) VALUES($1,$2)',['123',JSON.stringify(state)]);
  const store=createStore(db,catalog);
  const rewards=createRewards(db,catalog,async ({attempt,proof,userId})=>proof===attempt+':verified:'+userId?'provider-receipt':null);
  const id=await rewards.start('123','base',now);assert.ok(id);
  assert.equal(await rewards.redeem('123',id,{result:true},now),false);
  assert.equal(await rewards.redeem('123',id,id+':verified:123',now),true);
  assert.equal(await rewards.redeem('123',id,id+':verified:123',now),true);
  assert.equal((await store.getView('123',now)).balance,1);
  assert.equal(await rewards.start('123','base',now),null);
  state.history.base=['a'];assert.equal(canReward(state,catalog,'base'),false);
 }finally{await db.close();}
});
