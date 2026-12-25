import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openDatabase,createStore} from '../server/database.mjs';
import {handlePayment,verifyCallback} from '../server/payments.mjs';
import {executeTransaction} from '../src/game/transaction.mjs';
const now=Date.parse('2026-12-22T00:00:00Z'),appId='54305603',secret='synthetic';
const catalog={predictions:{base:Array.from({length:50},(_,i)=>({id:'p-'+i,text:'Phrase '+i}))},words:['мёд'],reactions:{}};
const config={appId,secret,mode:'live',refundPolicy:'unused-lot'};
function signed(fields){
 const p={app_id:appId,user_id:'123',receiver_id:'123',item_id:'predictions-10',item_price:'2',order_id:'101',notification_type:'order_status_change',status:'chargeable',...fields};
 return {...p,sig:createHash('md5').update(Object.keys(p).sort().map(k=>k+'='+p[k]).join('')+secret).digest('hex')};
}
test('VK signed payment: credit exactly once, use free first, reverse only unused paid, flag spent remainder, test isolation',async()=>{
 const db=await openDatabase({local:true});
 try{
  const store=createStore(db,catalog);
  await store.launch({userId:'123',notifications:false},{agreementVersion:'v1',privacyVersion:'v1'},now);
  const callback=p=>handlePayment(db,catalog,p,config);
  assert.equal(verifyCallback(signed(),config),true);
  assert.equal(verifyCallback({...signed(),item_price:'99'},config),false);
  assert.ok((await callback(signed({item_price:'99'}))).error);
  assert.ok((await callback(signed({receiver_id:'124'}))).error);
  assert.ok((await handlePayment(db,catalog,signed(),{...config,mode:'off'})).error);
  assert.equal((await callback(signed({notification_type:'get_item'}))).response.price,2);
  const [a,b]=await Promise.all([callback(signed()),callback(signed())]);
  assert.deepEqual(a,b);assert.ok(a.response);
  assert.equal((await store.getView('123',now)).balance,20);
  assert.equal('paidLots' in await store.getView('123',now),false);
  for(let i=0;i<13;i++)await executeTransaction(store,'123','request-'+i,{type:'open',set:'base'},{catalog,now,rng:()=>0});
  assert.equal((await store.getView('123',now)).balance,7);
  const refund=await callback(signed({status:'refunded'}));
  assert.deepEqual(refund,a);
  assert.equal((await store.getView('123',now)).balance,0);
  const {rows:[order]}=await db.query('SELECT credited,reversed,review_needed,status FROM korovin_orders WHERE order_id=$1',['101']);
  assert.deepEqual(order,{credited:10,reversed:7,review_needed:true,status:'refunded'});
  await callback(signed({status:'refunded'}));await callback(signed());
  assert.equal((await store.getView('123',now)).balance,0);
  // A chargeable retry of a previously canceled order must not credit.
  await callback(signed({order_id:'102',status:'canceled'}));await callback(signed({order_id:'102'}));
  assert.equal((await store.getView('123',now)).balance,0);
  const testConfig={...config,mode:'test',testUser:'123'};
  assert.ok((await handlePayment(db,catalog,signed({notification_type:'order_status_change_test'}),testConfig)).response);
  assert.equal((await store.getView('123',now)).balance,0);
  assert.ok((await handlePayment(db,catalog,signed({order_id:'103',notification_type:'order_status_change_test'}),config)).error);
  assert.equal((await db.query('SELECT count(*) AS total FROM korovin_orders')).rows[0].total,3);
 }finally{await db.close();}
});

test('isolated test-purchase credit and refund, rejects live/non-test recipient and duplicate credit',async()=>{
 const db=await openDatabase({local:true});
 try{
  const store=createStore(db,catalog);
  await store.launch({userId:'123'},{agreementVersion:'v1',privacyVersion:'v1'},now);
  await store.launch({userId:'456'},{agreementVersion:'v1',privacyVersion:'v1'},now);
  const testConfig={...config,mode:'test',testUser:'123',testCredit:true};
  const callback=p=>handlePayment(db,catalog,p,testConfig);
  assert.ok((await callback(signed())).error);
  assert.ok((await callback(signed({user_id:'456',receiver_id:'456',notification_type:'order_status_change_test'}))).error);
  const payment=signed({order_id:'201',notification_type:'order_status_change_test'});
  const [a,b]=await Promise.all([callback(payment),callback(payment)]);assert.deepEqual(a,b);assert.ok(a.response);
  assert.equal((await store.getView('123',now)).balance,20);
  assert.equal((await store.getView('456',now)).balance,10);
  for(let i=0;i<13;i++)await executeTransaction(store,'123','test-order-'+i,{type:'open',set:'base'},{catalog,now,rng:()=>0});
  await callback(signed({order_id:'201',notification_type:'order_status_change_test',status:'refunded'}));
  assert.equal((await store.getView('123',now)).balance,0);
  assert.deepEqual((await db.query("SELECT test,credited,reversed,review_needed FROM korovin_orders WHERE order_id='201'")).rows,[{test:true,credited:10,reversed:7,review_needed:true}]);
  await callback(payment);assert.equal((await store.getView('123',now)).balance,0);
 }finally{await db.close();}
});
