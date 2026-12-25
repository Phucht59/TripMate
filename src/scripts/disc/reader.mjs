// Read-only dispatch for the optional local two-process preview.
import assert from 'node:assert/strict';
import {createAuthority} from '../../services/api/index.ts';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {joinSupervisor} from './share.mjs';

assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
joinSupervisor();
const {db,projectId}=getFirebaseAdmin();
assert.equal(projectId,'demo-tripmate-foundation');
const app=createAuthority();
process.on('disconnect',async()=>{await db.terminate();process.exit(0)});
process.on('message',async msg=>{
  if(!msg?.read)return;
  const {id,path,headers}=msg.read;
  try{
    if(!path.startsWith('/v1/'))throw Error('invalid preview route');
    const res=await app.request(path,{headers});
    const body=await res.text();
    if(process.connected)process.send({response:id,status:res.status,headers:[...res.headers],body},()=>{});
  }catch{if(process.connected)process.send({response:id,failed:true},()=>{})}
});
process.send({ready:true});
