// Privileged, local-only broker. The API may submit only a random generation
// digest, never storage credentials, shell arguments, paths, or arbitrary data.
import http from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {chmodSync,lstatSync,unlinkSync} from 'node:fs';
const exec=promisify(execFile);
const socket='/run/korovin-stage-deletion/journal.sock';
const helper='/usr/local/lib/korovin-stage/journal-remote.sh';
let active=0;
const service=http.createServer({requestTimeout:5000,headersTimeout:5000,maxHeaderSize:2048},async(req,res)=>{
 const args=req.method==='GET'&&req.url==='/ready'?['ready']:
  req.method==='POST'&&/^\/marker\/[a-f0-9]{64}$/.test(req.url)?['record',req.url.slice(8)]:null;
 const reply=status=>{res.writeHead(status,{'Connection':'close','Cache-Control':'no-store'});res.end();};
 if(!args||req.headers['transfer-encoding']||(req.headers['content-length']&&req.headers['content-length']!=='0')){reply(400);return;}
 if(active>=2){reply(503);return;}
 active++;
 try{
  await exec('/bin/bash',[helper,...args],{timeout:39000,maxBuffer:65536,env:{PATH:'/usr/bin:/bin:/usr/local/bin'}});
  reply(204);
 }catch{console.error('Korovin deletion journal unavailable');reply(503);}
 finally{active--;}
});
try{
 const s=lstatSync(socket);
 if(!s.isSocket())throw Error('unsafe socket path');
 unlinkSync(socket);
}catch(e){if(e.code!=='ENOENT')throw e;}
service.maxConnections=8;
service.listen(socket,()=>{chmodSync(socket,0o660);console.log('Korovin deletion journal socket ready');});
