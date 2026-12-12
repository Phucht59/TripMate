import {createServer} from 'vite';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
assert(process.env.FIRESTORE_EMULATOR_HOST==='127.0.0.1:8080' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
const target='.local/launch/final-ui';
await mkdir(target,{recursive:true});
await import('./serve-beta2-demo-api.mjs');
const web=await createServer({root:'apps/web',server:{port:4173,host:'127.0.0.1',strictPort:true}});
await web.listen();
let code=0;
try{
 for(const [test,...args] of [
  ['ui-visual-acceptance',target+'/acceptance'],['ui-responsive-regression'],
  ['check-first-open',target+'/perf','3'],['check-travel-journeys',target+'/journeys']]){
  const child=spawn(process.execPath,['scripts/'+test+'.mjs',...args],{windowsHide:true,stdio:['ignore','pipe','pipe']});
  let log='';
  for(const stream of [child.stdout,child.stderr])stream.on('data',b=>{log+=b.toString()});
  const rc=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve)});
  await writeFile(target+'/'+test+'.log',log);
  console.log(test,rc);
  if(rc!==0)code=1;
 }
}finally{await web.close()}
process.exit(code);
