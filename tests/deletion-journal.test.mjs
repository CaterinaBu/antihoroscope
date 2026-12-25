import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import http from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createDeletionJournal} from '../server/deletion-journal.mjs';
import {openDatabase,createStore,reconcileDeletionMarkers} from '../server/database.mjs';
import {makeHttpServer} from '../server/http.mjs';
import {parseListing,sentinel,sentinelData,markerData,expiredMarkers} from '../ops/journal-list.mjs';
const catalog={predictions:{base:[]},words:[],reactions:{}};
test('deletion requires durable intent, fresh generation remains after reconciliation',async()=>{
 const db=await openDatabase({local:true});
 const store=createStore(db,catalog),now=Date.now(),consent={agreementVersion:'t1',privacyVersion:'t1'};
 try{
  assert.throws(()=>makeHttpServer({database:db,catalog,config:{legalEnabled:true,agreementUrl:'https://example.invalid/a',agreementVersion:'t1',privacyUrl:'https://example.invalid/p',privacyVersion:'t1'}}),/requires a deletion journal/);
  const old=await store.launch({userId:'1'},consent,now);
  const other=await store.launch({userId:'2'},consent,now);
  const {rows:[p]}=await db.query("SELECT profile_generation FROM korovin_players WHERE vk_user_id='1'");
  const digest=createHash('sha256').update(p.profile_generation).digest('hex');
  await assert.rejects(()=>store.deleteProfile('1',old.token,now,async()=>{throw Error('offline');}),/deletion-journal-unavailable/);
  assert.equal(await store.identify(old.token,now),'1');
  await assert.rejects(()=>store.deleteProfile('1',old.token,now),/deletion-journal-unavailable/);
  let calls=0;
  assert.equal(await store.deleteProfile('1',old.token,now,async d=>{calls++;assert.equal(d,digest);}),true);
  assert.equal(calls,1);assert.equal(await store.identify(old.token,now),null);
  const next=await store.launch({userId:'1'},consent,now);
  const {rows:[q]}=await db.query("SELECT profile_generation FROM korovin_players WHERE vk_user_id='1'");
  assert.notEqual(q.profile_generation,p.profile_generation);
  assert.equal(await reconcileDeletionMarkers(db,[digest,digest]),0);
  assert.equal(await store.identify(next.token,now),'1');
  const nextDigest=createHash('sha256').update(q.profile_generation).digest('hex');
  assert.equal(await reconcileDeletionMarkers(db,[nextDigest]),1);
  assert.equal(await store.identify(other.token,now),'2');
  assert.equal(await store.identify(next.token,now),null);
  await assert.rejects(()=>reconcileDeletionMarkers(db,['1']),/Invalid deletion markers/);
 }finally{await db.close();}
});
test('journal listing validates schema and rotates only expired exact marker names',()=>{
 const now=Date.parse('2026-12-25T00:00:00Z'),name='deleted-'+'a'.repeat(64)+'-'+'b'.repeat(16)+'.marker';
 const entry=(path,size,time)=>({Path:path,Size:size,ModTime:new Date(time).toISOString(),IsDir:false});
 const ready=entry(sentinel,Buffer.byteLength(sentinelData),now);
 const old=entry(name,Buffer.byteLength(markerData),now-9*86400000);
 const retry=entry(name.replace('b'.repeat(16),'c'.repeat(16)),Buffer.byteLength(markerData),now-1000);
 const boundary=entry(name.replace('b'.repeat(16),'d'.repeat(16)),Buffer.byteLength(markerData),now-8*86400000);
 const valid=parseListing([ready,old,retry,boundary],now);
 assert.deepEqual(expiredMarkers(valid,now),[name]);
 assert.throws(()=>parseListing([old],now));
 assert.throws(()=>parseListing([ready,old,old],now));
 assert.throws(()=>parseListing([ready,{...old,Path:'foreign-file'}],now));
 assert.throws(()=>parseListing([ready,{...old,Size:0}],now));
 assert.throws(()=>parseListing([ready,{...old,ModTime:'invalid'}],now));
});
test('journal client uses only exact digest and checks broker response',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'korovin-journal-test-')),socket=join(dir,'journal.sock');
 let fail=false;
 const digest='a'.repeat(64);
 const server=http.createServer((req,res)=>{
  assert.ok(req.url==='/ready'||req.url==='/marker/'+digest);
  res.writeHead(fail?503:204);res.end();
 });
 try{
  try{
   await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(socket,resolve);});
  }catch(e){
   if(['EPERM','EACCES','ENOSYS'].includes(e.code)){t.skip('Unix socket binding unavailable in this execution environment');return;}
   throw e;
  }
  const journal=createDeletionJournal(socket);
  await journal.ready();await journal.record(digest);
  assert.throws(()=>journal.record('../not-a-digest'),/invalid generation digest/);
  fail=true;await assert.rejects(()=>journal.record(digest),/journal unavailable/);
 }finally{if(server.listening)await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true});}
});
