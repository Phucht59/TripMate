import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {ownerOf,key} from './trip-fixture.mjs';
import {call} from '../m6-pilot.mjs';

// Cold service instances share only the disposable emulator. Never persist session headers.
function fresh(packet){
 return new Promise((resolve,reject)=>{
   const child=fork(new URL(import.meta.url),['--tm94-restart'],{windowsHide:true,stdio:['ignore','ignore','ignore','ipc']});
   const timeout=setTimeout(()=>child.kill(),26000);
   let result;
   child.once('message',r=>{result=r});
   child.once('error',reject);
   child.once('exit',code=>{
    clearTimeout(timeout);
    if(code!==0||!result)reject(Error('Authority exited without a result'));
    else resolve(result);
   });
   child.send(packet);
 });
}
if(process.argv.includes('--tm94-restart')&&process.send){
 process.once('message',async({owner,other,create})=>{
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  const {default:app}=await import('../../services/api/index.ts');
  const send=(headers,path,body)=>app.request('http://127.0.0.1:8787/v1/trips'+path,{
   headers:{...headers,'content-type':'application/json',origin:'http://127.0.0.1:4173'},
   method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
  const response=await send(owner,'',create);
  const {id}=await response.json();
  const read=id?await send(owner,'/'+id):null;
  const denied=id?await send(other,'/'+id):null;
  const revision=read?.ok?(await read.json()).trip.revision:null;
  process.send({id,pid:process.pid,created:response.status,read:read?.status,denied:denied?.status,revision},()=>process.exit(0));
 });
}
export async function run({p,login,record}){
 const owner=await ownerOf(p),other=await login(3);
 try{
  const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const create={operationId:key(),title:'Khởi động lại',destination:'Hạ Long',timezone:'Asia/Ho_Chi_Minh',startDate:today,endDate:today,savedPlaceIds:[]};
  const send=()=>fresh({owner:owner.headers,other:{authorization:other.headers.authorization},create});
  const before=await send(),after=await send();
  assert.notEqual(before.pid,after.pid);
  for(const r of [before,after]){
   await record({id:'A-restart',created:r.created,read:r.read,denied:r.denied,revision:r.revision});
   assert.equal(r.created,200);assert.equal(r.read,200);assert.equal(r.denied,404);
  }
  assert.ok(before.id);assert.equal(before.id,after.id);assert.equal(before.revision,after.revision);
  assert.equal((await call(owner,'/v1/trips')).items.filter(x=>x.id===before.id).length,1);
  await record({restarted:true,replaySame:true,rows:1});
 }finally{await other.tab.context().close()}
}
