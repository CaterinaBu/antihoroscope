import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildCatalog } from '../src/game/content.mjs';
import { normalizeLetter } from '../src/game/rules.mjs';
const root = new URL('../',import.meta.url);
const read = f=>fs.readFileSync(new URL(f,root),'utf8');
const json = f=>JSON.parse(read(f));
function reactionFiles(dir='content') {
  return fs.readdirSync(new URL(dir+'/',root),{withFileTypes:true}).flatMap(entry=>{
    const file=dir+'/'+entry.name;
    return entry.isDirectory()?reactionFiles(file):/^archibald-.*\.txt$/.test(file.replace(/^content\//,''))?[file]:[];
  });
}
const catalog=buildCatalog(json('content/predictions-base.json'),json('content/predictions-zodiac.json'),read('content/slovo-obereg.txt'),
  Object.fromEntries(reactionFiles().map(f=>[f.slice(8,-4),read(f)])));
const sets=Object.entries(catalog.predictions);
assert.equal(sets.length,13);
const seenId=new Set(), seenText=new Set();
for(const [set,rows] of sets){
  assert.ok(Array.isArray(rows)&&rows.length, 'Empty set: '+set);
  for(const row of rows){
    assert.ok(typeof row.id==='string'&&/^[a-z]+-\d+$/.test(row.id),'Invalid ID: '+row.id);
    assert.ok(typeof row.text==='string'&&row.text.trim(),'Empty text: '+row.id);
    assert.ok(!seenId.has(row.id),'Duplicate ID: '+row.id);
    assert.ok(!seenText.has(row.text.trim()),'Duplicate text: '+row.id);
    seenId.add(row.id);seenText.add(row.text.trim());
  }
  console.log(set+': '+rows.length);
}
assert.equal(catalog.words.length,new Set(catalog.words.map(normalizeLetter)).size,'Duplicate words incl. Е/Ё');
for(const word of catalog.words) assert.ok(/^[а-яё]{3,19}$/iu.test(word),'Invalid word: '+word);
const reactionCount=Object.values(catalog.reactions).reduce((n,rows)=>n+rows.length,0);
for(const [key,rows] of Object.entries(catalog.reactions)) assert.equal(rows.length,new Set(rows).size,'Duplicate reactions: '+key);
assert.ok(catalog.words.length>0 && reactionCount>0);
console.log('Words: '+catalog.words.length+'; reactions: '+reactionCount+'; unique IDs and texts: '+seenId.size);
const manifest=json('public/images/manifest.json');
const assetFiles=new Set();
for(const item of Object.values(manifest.assets)){
  for(const variant of ['desktop','mobile','shared']){
    if(!item[variant])continue;
    const f=item[variant], data=fs.readFileSync(new URL('public/images/'+f.file,root));
    assert.equal(data.length,f.bytes, f.file+' bytes');
    assert.equal(createHash('sha256').update(data).digest('hex'), f.sha256, f.file+' hash');
    assetFiles.add(f.file);
  }
}
assert.deepEqual([...assetFiles].sort(),fs.readdirSync(new URL('public/images/',root)).filter(n=>n.endsWith('.webp')).sort());
console.log('All '+assetFiles.size+' WebP match manifest checksums and sizes');
const audio=fs.readFileSync(new URL('public/audio/comfortable-mystery-4-soft-loop-96kbps.mp3',root));
assert.equal(createHash('sha256').update(audio).digest('hex'),'b9a7d2d5b01d90f8409fbf1d9265f1960e6bf0be85ed28528987e297adab9b32');
console.log('Approved 96kbps audio checksum OK');
