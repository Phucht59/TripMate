import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {createAuthority} from '../services/api/index.ts';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';
assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
const admin=getFirebaseAdmin(),api=createAuthority({publicBrowsing:true});
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
async function call(token,path,body) {
 const result=await api.request('/v1/'+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:body&&JSON.stringify(body)});
 assert.equal(result.status,200);return result.json();
}
async function actor(handle,displayName){
 const email=handle+'-'+key()+'@example.test',password=key();
 const user=await admin.auth.createUser({email,password,emailVerified:true});
 await admin.db.doc('members/'+user.uid).set({enabled:true,status:'active'});
 const auth=await fetch('http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
 const {idToken}=await auth.json();assert(idToken);
 await call(idToken,'account/onboarding',{handle,displayName,tastes:[]});
 return {uid:user.uid,token:idToken};
}
const writer=await actor('mai-an','Mai An'),reader=await actor('linh-an','Linh An');

const {db}=admin;
const {id}=await call(writer.token,'trips',{operationId:key(),title:'Hội An cùng nhau',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',startDate:null,endDate:null,savedPlaceIds:[]});
const trip='trips/'+id;
const invite=await call(writer.token,trip+'/invites',{operationId:key(),handle:'linh-an',role:'COMPANION'});
await call(reader.token,'invites/'+invite.id+'/accept',{});
const base=(await call(reader.token,trip)).trip.revision;
const run=db.runTransaction.bind(db);
let mixed=0,failed=0,reads=0,observed=0;
db.runTransaction=(work,opts)=>run(async tx=>{
  if(!opts?.readOnly)return work(tx);
  const get=tx.get.bind(tx);
  const revisions=[];
  tx.get=async ref=>{
    const snapshot=await get(ref);
    if(ref.path?.startsWith('beta2Trips/'))revisions.push(snapshot.data()?.revision);
    return snapshot;
  };
  const result=await work(tx);
  if(revisions.length===2){
    observed++;
    if(revisions[0]!==revisions[1]){mixed++;console.log('MIXED',revisions)}
  }
  if(!result)console.log('EMPTY',revisions);
  return result;
},opts);
async function read(person,wait,revision){
  await delay(wait);
  const res=await api.request('/v1/'+trip,{headers:{authorization:'Bearer '+person.token}});
  reads++;
  if(res.status!==200){failed++; console.log('FAILED',person===writer?'owner':'companion',res.status);return}
  const data=await res.json();
  assert.equal(data.role,person===writer?'OWNER':'COMPANION');
  assert([revision,revision+1].includes(data.trip.revision));
}
for(let i=0;i<20;i++){
  const baseRevision=base+i;
  await Promise.all([
    call(reader.token,trip+'/expenses',{operationId:key(),baseRevision,originalAmount:49000,currency:'VND',category:'Ăn uống',visibility:'private',note:'private-meal',splitWith:[]}),
    ...[0,6,12,18,24].flatMap(ms=>[read(reader,ms,baseRevision),read(writer,ms,baseRevision)])
  ]);
}
db.runTransaction=run;
console.log('RESULT',reads,observed,failed,mixed);
assert.equal(observed,200);
assert.equal(mixed,0);
assert.equal(failed,0);
assert.equal((await call(writer.token,trip)).trip.revision,base+20);
assert.deepEqual((await call(reader.token,trip+'/expenses/overview')).privateActual,{VND:980000});
assert.deepEqual((await call(writer.token,trip+'/expenses/overview')).privateActual,{});
const removal=await api.request('/v1/'+trip+'/members/'+reader.uid,{
  method:'PUT',headers:{authorization:'Bearer '+writer.token,'content-type':'application/json'},
  body:JSON.stringify({role:null}),
});
assert.equal(removal.status,200);
for(const path of [trip,trip+'/suggestions',trip+'/expenses']){
  const denied=await api.request('/v1/'+path,{headers:{authorization:'Bearer '+reader.token}});
  assert.equal(denied.status,404);
  assert.equal((await denied.json()).code,'unavailable');
}
console.log('PASS isolated amounts and revoked read access');
