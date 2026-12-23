// Local QA for B02 and S01 only. Never run against a live project.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';

assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
assert(usesFirebaseEmulators());
const {db}=getFirebaseAdmin();
assert(!(await db.doc('beta2Demo/seed').get()).exists);
const seed=execFileSync(process.execPath,['--experimental-strip-types','scripts/seed-beta2-demo.mjs'],
  {encoding:'utf8',env:{...process.env,TRIPMATE_UX_TEN:'1'}});
const {accounts,password,photoPostId}=JSON.parse(seed.slice(seed.indexOf('{')));
const {createAuthority}=await import('../services/api/index.ts');
const app=createAuthority();
const post=db.doc('beta2Posts/'+photoPostId);
const postPath='/v1/posts/'+photoPostId;
const author=(await post.get()).get('uid');
const actors=await Promise.all(accounts.map(async email=>{
  const result=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',
    {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
  assert(result.ok);
  const {idToken,localId}=await result.json();
  return {id:localId, headers:{authorization:'Bearer '+idToken,'content-type':'application/json'}};
}));
const readers=actors.filter(a=>a.id!==author);
assert.equal(readers.length,9);
const stats=new AsyncLocalStorage();
const original={requestStream:db.requestStream,request:db.request,runTransaction:db.runTransaction};
db.requestStream=function(method,duplex,input,...rest){
  const row=stats.getStore();
  if(row){row.streams++;row.refs+=input.documents?.length??0;}
  return original.requestStream.call(this,method,duplex,input,...rest);
};
db.request=function(method,input,...rest){
  const row=stats.getStore();
  if(row && method==='commit')row.sentWrites+=input.writes?.length??0;
  const response=original.request.call(this,method,input,...rest);
  if(!row || method!=='commit')return response;
  return response.then(value=>{
    row.committed+=value.writeResults?.length??0;
    return value;
  });
};
const entered=Promise.withResolvers();
const release=Promise.withResolvers();
const waitingMember=db.doc('members/'+readers[1].id);
db.runTransaction=async function(callback,...args){
  const row=stats.getStore();
  if(row?.group==='held') {
    entered.resolve();
    await release.promise;
  }
  // Change only the synthetic account. The middleware has already validated
  // this actor and the real transaction is just about to start.
  if(row?.group==='queued-disabled')await stats.exit(()=>waitingMember.update({status:'disabling'}));
  return original.runTransaction.call(this,tx=>{
    if(row)row.attempts++;
    return callback(tx);
  },...args);
};
const rows=[];
async function toggle(actor,enabled,group,expected=200) {
  const row={group,attempts:0,streams:0,refs:0,sentWrites:0,committed:0};
  const start=performance.now();
  const response=await stats.run(row,()=>app.request(postPath+'/heart',{method:'PUT',headers:actor.headers,body:JSON.stringify({enabled})}));
  const json=await response.text();
  Object.assign(row,{status:response.status,ms:+(performance.now()-start).toFixed(2),bytes:Buffer.byteLength(json)});
  rows.push(row);
  assert.equal(response.status,expected,group+' status');
  assert(row.attempts>0 && row.refs>=2 && row.streams>0);
  if(expected===200)assert.equal(JSON.parse(json).hearted,enabled);
  else assert.equal(row.sentWrites,0);
}
async function checkCount(count){
  const [snap,...relations]=await db.getAll(post,...actors.map(a=>db.doc('beta2Accounts/'+a.id+'/hearts/'+photoPostId)));
  assert.equal(snap.get('heartCount')??0,count);
  assert.equal(relations.filter(doc=>doc.exists).length,count);
  const result=await app.request(postPath,{headers:readers[0].headers});
  assert.equal(result.status,200);
  assert.equal((await result.json()).heartCount,count);
}
const outcomes=[];
try{
  await checkCount(0);
  for(const n of [1,3,6,9]){
    const group=readers.slice(0,n);
    for(const [name,enable,duplicates] of [['like',true,false],['retry',true,false],['unlike',false,true]]){
      const start=rows.length;
      const completed=await Promise.allSettled((duplicates?[...group,...group]:group).map(actor=>toggle(actor,enable,name+'-'+n)));
      for(const attempt of completed)if(attempt.status==='rejected')throw attempt.reason;
      await checkCount(enable?n:0);
      const batch=rows.slice(start);
      const total=key=>batch.reduce((s,row)=>s+row[key],0);
      const outcome={name,n,requests:batch.length,streams:total('streams'),refs:total('refs'),attempts:total('attempts'),
        sentWrites:total('sentWrites'),committed:total('committed'),writeRequests:batch.filter(r=>r.committed>0).length,storedCount:enable?n:0};
      assert.equal(outcome.writeRequests,name==='retry'?0:n);
      assert.equal(outcome.committed,name==='retry'?0:2*n);
      if(name==='retry')assert.equal(outcome.sentWrites,0);
      outcomes.push(outcome);
      console.log('batch',JSON.stringify(outcome));
    }
  }
  // Wait for the current writer, then submit a second command during its turn.
  const held=toggle(readers[0],false,'held');
  await Promise.race([entered.promise,held]);
  const queued=toggle(readers[1],true,'queued-disabled',403);
  const finish=Promise.allSettled([held,queued]);
  await new Promise(resolve=>setTimeout(resolve,400));
  release.resolve();
  for(const result of await finish)if(result.status==='rejected')throw result.reason;
  const disabled=rows.find(r=>r.group==='queued-disabled');
  assert.equal(disabled.committed,0);
  assert.equal(disabled.attempts,1);
  await waitingMember.update({status:'active'});
  await checkCount(0);
  const self=actors.find(a=>a.id===author);
  await toggle(self,true,'self');
  await checkCount(1);
  await toggle(self,false,'self-off');
  for(const [a,b] of [[author,readers[0].id],[readers[0].id,author]]){
    const ref=db.doc('beta2Accounts/'+a+'/blocks/'+b);
    await ref.create({createdAt:Date.now()});
    await toggle(readers[0],true,a===author?'author-block':'reader-block',404);
    await ref.delete();
    await checkCount(0);
  }
  const member=db.doc('members/'+author);
  await member.update({status:'disabling'});
  await toggle(readers[0],true,'author-disabling',404);
  await member.update({status:'active'});
  await post.update({visibility:'private'});
  await toggle(readers[0],true,'private',404);
  await post.update({visibility:'public',withdrawn:true});
  await toggle(readers[0],true,'withdrawn',404);
  assert.equal((await post.get()).get('heartCount'),0);
  const denied=rows.filter(r=>r.status===404);
  assert.equal(denied.length,5);
  assert.equal(rows.length,85);
  console.log('requests',rows.length,'404',denied.length,'403',disabled.status===403);
} finally {
  Object.assign(db,original);
  await mkdir('.local/m1/contention',{recursive:true});
  await writeFile('.local/m1/contention/result.json',JSON.stringify({outcomes,rows},null,2)+'\n');
  await db.terminate();
}
