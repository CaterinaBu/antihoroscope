// Validate the journal listing before exposing digests or expired marker names.
// Every writer stores the same short constant; no VK ID, token or profile data.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export const sentinel='journal-v1.ready';
export const markerPattern=/^deleted-([a-f0-9]{64})-[a-f0-9]{16}\.marker$/;
export const sentinelData='korovin-deletion-journal-v1\n';
export const markerData='korovin-delete-v1\n';
export function parseListing(items,now=Date.now()){
 if(!Array.isArray(items))throw Error('invalid list');
 const seen=new Set(),markers=[];
 for(const entry of items){
  const name=entry?.Path;
  if(typeof name!=='string'||entry.IsDir!==false||seen.has(name))throw Error('invalid object');
  seen.add(name);
  if(name===sentinel){
   if(entry.Size!==Buffer.byteLength(sentinelData))throw Error('invalid sentinel');
   continue;
  }
  const digest=name.match(markerPattern)?.[1],time=Date.parse(entry.ModTime);
  if(!digest||entry.Size!==Buffer.byteLength(markerData)||!Number.isFinite(time)||time>now+300000)throw Error('invalid marker object');
  markers.push({name,digest,time});
 }
 if(!seen.has(sentinel))throw Error('missing sentinel');
 return markers;
}
export function expiredMarkers(items,now){return items.filter(x=>x.time<now-8*86400000).map(x=>x.name);}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
 try{
  const mode=process.argv[2];
  if(!['export','rotate'].includes(mode))throw Error();
  const now=Date.now(),items=parseListing(JSON.parse(readFileSync(0,'utf8')),now);
  const result=mode==='export'?[...new Set(items.map(x=>x.digest))]:expiredMarkers(items,now);
  if(result.length)console.log(result.join('\n'));
 }catch{console.error('Deletion journal listing invalid; stop');process.exitCode=1;}
}
