import {createHash,timingSafeEqual} from 'node:crypto';
import {PACKAGES,anyUnused} from '../src/game/rules.mjs';

const validId=v=>typeof v==='string'&&/^[1-9]\d{0,18}$/.test(v);
const product=id=>PACKAGES.find(p=>p.id===id);
const failure=(message,critical=true)=>({error:{error_code:100,error_msg:message,critical}});
export function verifyCallback(params,{appId,secret}){
 if(!params||String(params.app_id)!==String(appId)||!secret||!/^[0-9a-f]{32}$/i.test(params.sig??''))return false;
 const actual=createHash('md5').update(Object.keys(params).filter(k=>k!=='sig').sort().map(k=>k+'='+params[k]).join('')+secret).digest();
 return timingSafeEqual(actual,Buffer.from(params.sig,'hex'));
}
export function paymentEnabled(config,userId){
 // Explicit switches; no live ordering until platform setup and refund policy confirmed.
 return config.mode==='test'&&String(config.testUser)===userId
  ||config.mode==='live'&&config.refundPolicy==='unused-lot';
}
export async function handlePayment(db,catalog,p,config){
 if(!verifyCallback(p,config))return failure('Invalid signature');
 const kind=p.notification_type??'',test=kind.endsWith('_test'),action=test?kind.slice(0,-5):kind;
 const playerId=p.receiver_id||p.user_id;
 if(!validId(playerId)||!validId(p.user_id)||p.user_id!==playerId)return failure('Invalid recipient');
 if(test?!(config.mode==='test'&&String(config.testUser)===playerId):!(config.mode==='live'&&config.refundPolicy==='unused-lot'))return failure('Payment mode not enabled');
 if(!['get_item','order_status_change'].includes(action))return failure('Unknown notification');
 const sku=p.item_id||p.item,pack=product(sku);
 if(!pack)return failure('Unknown item');
 return db.transaction(async tx=>{
  const {rows:[player]}=await tx.query('SELECT state FROM korovin_players WHERE vk_user_id=$1 FOR UPDATE',[playerId]);
  if(!player)return failure('Player not found');
  const state=player.state;
  if(action==='get_item'){
   if(!anyUnused(state,catalog))return failure('No unread predictions');
   return {response:{title:pack.amount+' предсказаний',price:pack.votes,item_id:pack.id,discount:0,expiration:3600}};
  }
  if(!validId(p.order_id)||!Number.isSafeInteger(Number(p.order_id))||String(p.item_price)!==String(pack.votes)||!['chargeable','canceled','refunded'].includes(p.status))return failure('Invalid order');
  const {rows:[existing]}=await tx.query('SELECT * FROM korovin_orders WHERE test=$1 AND order_id=$2 FOR UPDATE',[test,p.order_id]);
  if(existing&&(existing.vk_user_id!==playerId||existing.sku!==sku||existing.votes!==pack.votes))return failure('Order mismatch');
  // A callback may arrive after another device has exhausted the set. Honor
  // already charged valid orders instead of accepting payment without credit.
  if(!existing){
   const archived=await tx.query('SELECT 1 FROM korovin_processed_orders WHERE test=$1 AND order_id=$2',[test,p.order_id]);
   if(archived.rows.length)return failure('Archived order');
   const credited=p.status==='chargeable'&&(!test||config.testCredit===true)?pack.amount:0;
   if(credited){
    state.balance+=credited;
    (state.paidLots??=[]).push({orderId:p.order_id,remaining:credited});
    await tx.query('UPDATE korovin_players SET state=$2,updated_at=now() WHERE vk_user_id=$1',[playerId,JSON.stringify(state)]);
   }
   const {rows:[created]}=await tx.query('INSERT INTO korovin_orders(test,order_id,vk_user_id,sku,votes,amount,status,credited) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING receipt',[test,p.order_id,playerId,sku,pack.votes,pack.amount,p.status,credited]);
   return ack(p.order_id,created.receipt);
  }
  if(existing.status==='chargeable'&&['canceled','refunded'].includes(p.status)){
   const lot=state.paidLots?.find(x=>x.orderId===p.order_id);
   const remaining=lot?.remaining??0;
   const reversed=Math.min(remaining,state.balance,existing.credited);
   if(lot)lot.remaining=0;
   state.balance-=reversed;
   await tx.query('UPDATE korovin_players SET state=$2,updated_at=now() WHERE vk_user_id=$1',[playerId,JSON.stringify(state)]);
   await tx.query('UPDATE korovin_orders SET status=$3,status_at=now(),reversed=$4,review_needed=$5 WHERE test=$1 AND order_id=$2',[test,p.order_id,p.status,reversed,existing.credited>reversed]);
  }
  // Duplicates and delayed chargeable callbacks do not re-credit a closed order.
  return ack(p.order_id,existing.receipt);
 });
}
function ack(order,receipt){return {response:{order_id:Number(order),app_order_id:Number(receipt)}};}
