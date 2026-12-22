import fs from 'node:fs';
import {buildCatalog} from '../src/game/content.mjs';
const root=new URL('../',import.meta.url);
const read=f=>fs.readFileSync(new URL(f,root),'utf8');
function reactionFiles(dir='content'){
 return fs.readdirSync(new URL(dir+'/',root),{withFileTypes:true}).flatMap(entry=>{
  const file=dir+'/'+entry.name;
  return entry.isDirectory()?reactionFiles(file):/^archibald-.*\.txt$/.test(file.slice(8))?[file]:[];
 });
}
export const catalog=buildCatalog(JSON.parse(read('content/predictions-base.json')),JSON.parse(read('content/predictions-zodiac.json')),read('content/slovo-obereg.txt'),
 Object.fromEntries(reactionFiles().map(f=>[f.slice(8,-4),read(f)])));
