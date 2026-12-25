import http from 'node:http';
const digestPattern=/^[a-f0-9]{64}$/;

// App receives no storage credentials: only a constrained local Unix socket.
// Reject non-204 responses, network errors and timeouts without trusting a body.
export function createDeletionJournal(socketPath){
 function call(method,path){
  return new Promise((resolve,reject)=>{
   const req=http.request({socketPath,method,path,agent:false},res=>{
    res.resume();
    res.once('end',()=>{if(res.statusCode===204)resolve();else reject(Error('journal unavailable'));});
    res.once('error',reject);
   });
   const guard=setTimeout(()=>req.destroy(Error('journal timeout')),45000);
   req.once('close',()=>clearTimeout(guard));
   req.once('error',reject);req.end();
  });
 }
 return {ready:()=>call('GET','/ready'),record:digest=>{
  if(typeof digest!=='string'||!digestPattern.test(digest))throw Error('invalid generation digest');
  return call('POST','/marker/'+digest);
 }};
}
