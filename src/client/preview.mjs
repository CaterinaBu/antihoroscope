// Browser-only isolated development adapter. Never use for a real VK account.
import {applyCommand,beginVisit,newPlayer,playerView,dayKeyAt,listUnused} from '../game/rules.mjs';
import {buildCatalog} from '../game/content.mjs';
import base from '../../content/predictions-base.json';
import zodiac from '../../content/predictions-zodiac.json';
import words from '../../content/slovo-obereg.txt?raw';
const raw=import.meta.glob('../../content/archibald-**/*.txt',{eager:true,query:'?raw',import:'default'});
const single=import.meta.glob('../../content/archibald-*.txt',{eager:true,query:'?raw',import:'default'});
const reactions=Object.fromEntries(Object.entries({...raw,...single}).map(([key,text])=>[key.replace('../../content/','').replace(/\.txt$/,''),text]));
const catalog=buildCatalog(base,zodiac,words,reactions);
const KEY='korovin-development-preview-v1';
let current;
let seenReceipts=new Map();
function read(){ const data=localStorage.getItem(KEY); return data?JSON.parse(data):newPlayer(); }
function save(state){localStorage.setItem(KEY,JSON.stringify(state));current=state;}
function view(state){return {...playerView(state),availability:Object.fromEntries(Object.keys(catalog.predictions).map(set=>[set,listUnused(state,catalog,set).length])),day:dayKeyAt(Date.now())};}
async function lock(fn){return navigator.locks?.request ? navigator.locks.request(KEY,fn) : fn();}
export const previewGateway={
 async deleteProfile(){localStorage.removeItem(KEY);current=undefined;seenReceipts.clear();},
  preview:true,
  async launch(){return lock(()=>{const state=beginVisit(read()),showIntro=!state.seen.home;state.seen.home=true;save(state);seenReceipts=new Map();return {...view(current),showIntro};});},
  async refresh(){return lock(()=>view(read()));},
  async command(command,requestId){return lock(()=>{
    if(seenReceipts.has(requestId)) return seenReceipts.get(requestId);
    const {state,result}=applyCommand(read(),command,{catalog,now:Date.now(),day:dayKeyAt(Date.now())});
    save(state);const response={state:view(state),result};seenReceipts.set(requestId,response);return response;
  });}
};
