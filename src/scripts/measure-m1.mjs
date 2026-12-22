// Local read/write probe. Excludes auth, listeners, query billing and index costs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';

assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
await import('../services/api/stage-vercel-workers.mjs');
const {createAuthority}=await import('../services/api/index.ts');
const {Transaction,Query}=createRequire(new URL('../services/api/index.ts',import.meta.url))('firebase-admin/firestore');
const {auth,db}=getFirebaseAdmin();
const app=createAuthority();
const key=()=>randomUUID().replaceAll('-','').slice(0,20);
const email=key()+'@example.test',password=randomUUID();
const {uid}=await auth.createUser({email,password,emailVerified:true});
await db.doc('members/'+uid).create({enabled:true,status:'active'});
const signIn=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
assert.ok(signIn.ok);
const {idToken}=await signIn.json();
const call=(path,body)=>app.request('/v1/trips'+path,{method:body?'POST':'GET',
  headers:{authorization:'Bearer '+idToken,'content-type':'application/json'},body:body&&JSON.stringify(body)});
// Count index rows and requested root snapshots, including the preferred lookup.
// Scope the probes to the local process. Record totals only.
let current;
const undo=[];
function observe(proto,name,hook){
  const original=proto[name];
  proto[name]=function(...args){return hook(original.apply(this,args),args)};
  undo.push(()=>proto[name]=original);
}
const rows=[],changes={};
try {
  observe(Query.prototype,'get',async response=>{
    const result=await response;
    if(current)current.index+=result.size;
    return result;
  });
  for(const method of ['get','getAll'])observe(Transaction.prototype,method,(response,args)=>{
    if(current)for(const ref of args){
      if(ref.path?.startsWith('beta2Trips/'))current.roots++;
      if(ref.path?.startsWith('beta2Accounts/'+uid+'/trips/'))current.index++;
    }
    return response;
  });
  const prefix=key();
  const id=n=>prefix+String(n).padStart(3,'0');
  let done=0;
  for(const size of [2,20,100]){
    const batch=db.batch();
    for(let n=done+1;n<=size;n++){
      batch.create(db.doc('beta2Accounts/'+uid+'/trips/'+id(n)),{id:id(n)});
      batch.create(db.doc('beta2Trips/'+id(n)),{ownerUid:uid,title:'Đà Lạt',destination:'Đà Lạt',revision:1,
        timezone:'Asia/Ho_Chi_Minh',state:'OPEN',startDate:'2026-12-26',endDate:'2026-12-27'});
    }
    await batch.commit();done=size;
    for(const strategy of ['all-pages','preferred']){
      current={size,strategy,index:0,roots:0,requests:0,bytes:0};
      let cursor,found=false;
      do{
        const path=strategy==='preferred'?'?preferred='+id(size):cursor?'?cursor='+cursor:'';
        const res=await call(path);assert.equal(res.status,200);
        const body=await res.text();
        const page=JSON.parse(body);
        current.requests++;current.bytes+=Buffer.byteLength(body);
        found ||= page.items.some(item=>item.id===id(size)&&item.available);
        cursor=page.nextCursor;
      }while(cursor && strategy==='all-pages');
      assert(found);
      assert.equal(current.roots,strategy==='preferred'?Math.min(size,21):size);
      assert.equal(current.index,current.roots);
      rows.push(current);current=null;
    }
  }
  // A fresh plan and a private expense, followed by a stale calendar submission.
  const path='/'+id(1);
  const ref=db.doc('beta2Trips'+path);
  await ref.collection('plans').doc('current').create({revision:1,activities:[]});
  const cost={independentPrivate:true,operationId:key(),baseRevision:1,category:'Ăn uống',visibility:'private',note:'',splitWith:[],currency:'VND',originalAmount:125000};
  const stop={action:'save-stop',operationId:key(),baseRevision:1,stopId:'morning',privateNote:'',
    fields:{title:'Ăn sáng',placeId:null,date:'2026-12-26',dayIndex:null,time:'08:15',sharedNote:'',visit:{minutes:60}}};
  changes.write=(await call(path+'/expenses',cost)).status;
  changes.replay=(await call(path+'/expenses',cost)).status;
  changes.planRevision=(await ref.collection('plans').doc('current').get()).data().revision;
  changes.staleStop=(await call(path+'/apply',stop)).status;
  assert.equal(changes.write,200);assert.equal(changes.replay,200);
  assert.equal(changes.planRevision,1);assert.equal(changes.staleStop,200);
  console.log(JSON.stringify({rows,changes}));
  await mkdir('.local/m1',{recursive:true});
  await writeFile('.local/m1/reads.json',JSON.stringify({rows,changes},null,2));
} finally {for(const restore of undo)restore()}
