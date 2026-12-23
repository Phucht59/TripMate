// One isolated Auth + Firestore run, no external calls. Only counters and
// synthetic roles are recorded. Count SDK requests, not billable reads.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';

assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
assert(usesFirebaseEmulators());
const {db,auth}=getFirebaseAdmin();
assert((await db.collection('beta2Trips').limit(1).get()).empty);
process.env.TRIPMATE_TWO_PARTY_FINANCE='on';
const {createAuthority}=await import('../services/api/index.ts');
const app=createAuthority({visitClock:()=>Date.parse('2026-12-26T01:00:00Z')});
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
async function actor(role){
  const email=key()+'@example.test',password=key();
  const {uid}=await auth.createUser({email,password,emailVerified:true});
  await db.doc('members/'+uid).create({enabled:true,status:'active'});
  const token=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',
    {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
  assert(token.ok);
  const headers={authorization:'Bearer '+(await token.json()).idToken,'content-type':'application/json'};
  return {uid,role,headers};
}
const [owner,editor]=await Promise.all([actor('owner'),actor('editor')]);

const {digest}=await import('../services/api/src/accounts.ts');
const {maxPending}=await import('../services/api/src/finance.ts');
assert.equal(maxPending,40);
const {requestStream,request}=db;
let current;
db.requestStream=async function(method,duplex,input,...args){
  const row=current;
  const stream=await requestStream.call(this,method,duplex,input,...args);
  if(!row)return stream;
  const names=input.documents??[];
  row.batches+=Number(names.length>0);
  row.refs+=names.length;
  row.blocks+=names.filter(n=>n.includes('/blocks/')).length;
  row.receipts+=names.filter(n=>n.includes('/personalReceipts/')).length;
  row.queries+=Number(method==='runQuery');
  const emit=stream.emit;
  stream.emit=function(type,data,...rest){
    if(type==='data' && data?.document){
      row.results++;
      if(data.document.name.includes('/pendingTransfers/')){
        row.pending++;
        const fields=data.document.fields??{};
        row.fieldBytes+=Buffer.byteLength(JSON.stringify(fields));
        if('minorAmount' in fields)row.amounts++;
        if('fund' in fields)row.funds++;
      }
    }
    return emit.call(this,type,data,...rest);
  };
  return stream;
};
db.request=async function(method,input,...args){
  const row=current;
  const response=await request.call(this,method,input,...args);
  if(row&&method==='commit')row.writes+=response.writeResults?.length??0;
  return response;
};
const metrics=['batches','refs','blocks','receipts','queries','results','pending','amounts','funds','fieldBytes','writes'];
async function measure(size,scoped){
  process.env.TRIPMATE_SCOPED_FINANCE_READS=scoped?'on':'off';
  const rows=[];
  const run=(who,url,input,method)=>app.request(url,{headers:who.headers,method:method??(input?'POST':'GET'),body:JSON.stringify(input)});
  const call=async(name,who,url,input,status=200,method)=>{
    const row={name,role:who.role,...Object.fromEntries(metrics.map(k=>[k,0]))};
    let response;
    current=row;
    try{response=await run(who,url,input,method)}finally{current=null}
    const json=await response.json();
    assert.equal(response.status,status,name+': '+response.status+' '+(json.code??''));
    row.status=status;
    row.bytes=Buffer.byteLength(JSON.stringify(json));
    if(status>=400)assert.equal(row.writes,0);
    if(name)rows.push(row);
    return json;
  };
  const create=async()=>call(null,owner,'/v1/trips',{operationId:key(),title:'Hai ngày ở hồ',destination:'Đà Lạt',
    startDate:'2026-12-26',endDate:'2026-12-27',timezone:'Asia/Ho_Chi_Minh',savedPlaceIds:[]});
  const {id}=await create();
  const root=db.doc('beta2Trips/'+id);
  const path='/v1/trips/'+id,overview=path+'/expenses/overview',reconcile=path+'/finance/reconcile';
  const extras=Array.from({length:size-2},(_,i)=>'member-'+String(i).padStart(2,'0'));
  const group=[owner.uid,...extras];
  const grant=uid=>root.collection('grants').doc(uid);
  const ledger=root.collection('financial').doc('current');
  const shared={VND:{[editor.uid]:-1000*group.length,...Object.fromEntries(group.map(id=>[id,1000]))}};
  await Promise.all([editor.uid,...extras].map(uid=>grant(uid).set({state:'ACTIVE',role:uid===editor.uid?'EDITOR':'COMPANION'})));
  await ledger.set({balances:shared});
  const view=await call('overview',editor,overview);
  assert.equal(view.split.length,size-1);
  assert.equal(view.members.length,size);
  assert(view.split.every(i=>i.proposalVersion));
  assert.equal(view.canManage,false);
  const block=db.doc('beta2Accounts/'+extras[0]+'/blocks/'+editor.uid);
  await block.set({createdAt:Date.now()});
  const filtered=await call('blocked-overview',editor,overview);
  assert.equal(filtered.split.filter(item=>item.proposalVersion).length,size-2);
  assert(!filtered.split.find(item=>item.to===extras[0]).proposalVersion);
  const proposal=to=>({action:'propose',operationId:key(),from:editor.uid,to,minorAmount:1000,currency:'VND',
    version:view.split.find(item=>item.to===to).proposalVersion});
  await call('blocked-propose',editor,reconcile,proposal(extras[0]),403);
  await block.delete();
  await call('shared-propose',editor,reconcile,proposal(owner.uid));
  const pending=(await call(null,owner,overview)).finance.pending;
  assert.equal(pending.length,1);
  const confirm={action:'confirm',operationId:key(),id:pending[0].id,version:pending[0].version};
  await call('shared-confirm',owner,reconcile,confirm);
  assert.equal((await ledger.get()).get('balances').VND[owner.uid],undefined);
  // Explicit management is granted and removed in separate transactions.
  for(const manage of [true,false]){
    const permission=(await call(null,owner,overview)).finance.permissions.find(i=>i.uid===editor.uid);
    await call(null,owner,path+'/finance/permissions',{manage,uid:editor.uid,expected:permission.expected,operationId:key()},200,'PUT');
    const checked=await call(manage?'grant':'revoke',editor,overview);
    assert.equal(checked.canManage,manage);
    assert.equal(checked.finance.fund.managers.includes(editor.uid),manage);
  }
  // The manager of a separate open proposal cannot reserve the same
  // recipient's refund a second time, even with a different transfer ID.
  await ledger.set({fund:{target:0,accounts:[{uid:editor.uid,incoming:10000,spent:0,returned:0}]}},{merge:true});
  const version=(await call(null,owner,overview)).finance.version;
  const secondManager=extras[0];
  const reserved=root.collection('pendingTransfers').doc(digest([secondManager,editor.uid,'VND','return']));
  await reserved.set({parties:[secondManager,editor.uid],from:secondManager,to:editor.uid,minorAmount:1000,currency:'VND',
    fund:'return',version:key(),status:'pending',createdAt:Date.now()});
  const refund={action:'propose',operationId:key(),version,from:owner.uid,to:editor.uid,currency:'VND',minorAmount:1000,fund:'return'};
  const conflict=await call('return-conflict',owner,reconcile,refund,409);
  assert.equal(conflict.code,'conflict');
  await reserved.delete();
  await call('return-propose',owner,reconcile,refund);
  assert.equal((await ledger.get()).data().fund.accounts[0].returned,0);
  const other=(await create()).id;
  const former=db.doc('beta2Trips/'+other);
  const mine='/v1/trips/'+other+'/finance/mine';
  const self=former.collection('grants').doc(editor.uid);
  await self.set({role:'EDITOR',state:'REVOKED',selfLeft:true});
  const n=size===20?39:1;
  const currencies=Intl.supportedValuesOf('currency').filter(c=>c!=='VND').slice(0,n+2);
  const balances=Object.fromEntries(currencies.map((c,i)=>[c,{[editor.uid]:-100-i,[owner.uid]:100+i}]));
  const account=former.collection('financial').doc('current');
  await account.set({balances});
  const waiting=former.collection('pendingTransfers');
  const batch=db.batch();
  for(const [i,currency] of currencies.slice(0,n).entries()){
    const from=editor.uid,to=owner.uid;
    batch.set(waiting.doc(digest([from,to,currency])),{from,to,currency,minorAmount:100+i,
      parties:[from,to],version:key(),status:'disputed',personal:true,createdAt:Date.now()});
  }
  await batch.commit();
  await former.collection('personalReceipts').doc(editor.uid).set({other:owner.uid,from:editor.uid,to:owner.uid,
    currency:'VND',minorAmount:10000,createdAt:Date.now()});
  const ready=async()=>{
    let cursor;
    const items=[];
    do{
      const page=await call(null,editor,mine+(cursor?'?cursor='+cursor:''));
      assert.equal(page.last.minorAmount,10000);
      assert(page.items.length<=20);
      for(const secret of [editor.uid,owner.uid,'Hai ngày ở hồ','members','ownerUid','sharedActual','activities'])assert(!JSON.stringify(page).includes(secret));
      items.push(...page.items.filter(i=>i.state==='ready').map(item=>({token:item.token,action:'propose',operationId:key(),cursor})));
      cursor=page.nextCursor;
    }while(cursor);
    return items;
  };
  const [pay,stale]=await ready();
  assert(pay&&stale);
  await call('personal-propose',editor,mine,pay);
  await call('personal-replay',editor,mine,pay);
  const forward=db.doc('beta2Accounts/'+editor.uid+'/blocks/'+owner.uid);
  const reverse=db.doc('beta2Accounts/'+owner.uid+'/blocks/'+editor.uid);
  for(const [i,ref] of [forward,reverse].entries()){
    await ref.set({createdAt:Date.now()});
    await call('blocked-replay-'+i,editor,mine,pay,404);
    await call('blocked-list-'+i,editor,mine,undefined,404);
    await ref.delete();
  }
  if(n===39){
    await call('stale-page',editor,mine,stale,409);
    const [next]=await ready();
    const denied=await call('payer-limit',editor,mine,next,409);
    assert.equal(denied.code,'pending-limit');
  }
  assert.equal((await waiting.get()).size,n+1);
  if(n===39){
    const id=digest([editor.uid,owner.uid,currencies[0]]);
    await waiting.doc(id).delete();
    await waiting.doc(digest([extras[0],owner.uid,'VND'])).set({
      parties:[extras[0],owner.uid],from:extras[0],to:owner.uid,minorAmount:2300,currency:'VND',
      status:'pending',version:key(),createdAt:Date.now()});
    const [proposal]=await ready();
    const denied=await call('recipient-limit',editor,mine,proposal,409);
    assert.equal(denied.code,'pending-limit');
    assert.equal((await waiting.get()).size,40);
  }
  assert.deepEqual((await account.get()).get('balances'),balances);
  await self.set({role:'VIEWER',state:'ACTIVE'});
  await call('viewer-replay',editor,mine,pay,404);
  await call('viewer-list',editor,mine,undefined,404);
  const totals=Object.fromEntries(metrics.map(k=>[k,rows.reduce((sum,row)=>sum+row[k],0)]));
  console.log(size,scoped,JSON.stringify(totals));
  return {size,scoped,totals,rows};
}
const runs=[];
try{
  for(const size of [3,20]){
    const before=await measure(size,false);
    const after=await measure(size,true);
    runs.push(before,after);
    for(const [i,row] of after.rows.entries()){
      const prior=before.rows[i];
      for(const k of ['name','role','status','writes','bytes'])assert.equal(row[k],prior[k],row.name+' '+k);
      for(const k of metrics)assert(row[k]<=prior[k],row.name+' '+k);
    }
    const find=(run,name)=>run.rows.find(r=>r.name===name);
    const saved=size===20?39:1;
    assert.equal(find(before,'personal-propose').pending-find(after,'personal-propose').pending,saved);
    assert.equal(find(after,'personal-propose').receipts,0);
    assert.equal(find(after,'personal-propose').amounts,saved);
    assert.equal(find(after,'return-conflict').funds,1);
    assert.equal(find(after,'return-conflict').amounts,0);
    if(size===20)assert.equal(find(after,'recipient-limit').amounts,39);
    assert.equal(find(after,'personal-replay').writes,0);
    assert.equal(find(before,'overview').refs-find(after,'overview').refs,3);
  }
}finally{Object.assign(db,{requestStream,request});}
// Two independent accounts submit against the same recipient's last free
// slot. Rebuild the page on conflict instead of accepting a stale token.
async function lastSlot(scoped){
  process.env.TRIPMATE_SCOPED_FINANCE_READS=scoped?'on':'off';
  const companion=await actor('companion');
  const users=[editor,companion];
  const send=(who,url,body)=>app.request(url,{headers:who.headers,method:body?'POST':'GET',body:JSON.stringify(body)});
  const trip=await send(owner,'/v1/trips',{operationId:key(),title:'Cùng đi dạo',destination:'Đà Lạt',
    startDate:'2026-12-26',endDate:'2026-12-27',timezone:'Asia/Ho_Chi_Minh',savedPlaceIds:[]});
  assert.equal(trip.status,200);
  const {id}=await trip.json();
  const root=db.doc('beta2Trips/'+id),mine='/v1/trips/'+id+'/finance/mine';
  const ledger=root.collection('financial').doc('current'),waiting=root.collection('pendingTransfers');
  const grant=uid=>root.collection('grants').doc(uid);
  const wallets={VND:{[editor.uid]:-1000,[companion.uid]:-2000,[owner.uid]:3000}};
  const batch=db.batch();
  batch.set(ledger,{balances:wallets});
  for(const who of users)batch.set(grant(who.uid),{state:'REVOKED',role:who.role.toUpperCase(),selfLeft:true});
  const unrelated='other-member';
  batch.set(grant(unrelated),{state:'ACTIVE',role:'COMPANION'});
  for(const currency of Intl.supportedValuesOf('currency').filter(c=>c!=='VND').slice(0,maxPending-1)){
    const from=unrelated,to=owner.uid;
    batch.set(waiting.doc(digest([from,to,currency])),{parties:[from,to],from,to,currency,
      minorAmount:100,version:key(),status:'disputed',personal:true,createdAt:Date.now()});
  }
  await batch.commit();
  const find=async(who,state)=>{
    let cursor;
    do{
      const r=await send(who,mine+(cursor?'?cursor='+cursor:''));
      assert.equal(r.status,200);
      const body=await r.json();
      const found=body.items.find(item=>item.currency==='VND'&&item.state===state);
      if(found)return {cursor,token:found.token,operationId:key()};
      cursor=body.nextCursor;
    }while(cursor);
    throw Error('Missing '+state);
  };
  const proposals=await Promise.all(users.map(async u=>({...await find(u,'ready'),action:'propose'})));
  const statuses=await Promise.all(users.map(async (u,i)=>(await send(u,mine,proposals[i])).status));
  assert.deepEqual([...statuses].sort(),[200,409]);
  const i=statuses.indexOf(200),winner=users[i],other=users[1-i];
  const count=async()=> (await waiting.get()).size;
  assert.equal(await count(),maxPending);
  const rejected=await send(other,mine,{...await find(other,'ready'),action:'propose'});
  assert.equal(rejected.status,409);
  assert.equal((await rejected.json()).code,'pending-limit');
  const replay=await send(winner,mine,proposals[i]);
  assert.equal(replay.status,200);
  const approval={...await find(owner,'pending'),action:'confirm'};
  const block=db.doc('beta2Accounts/'+winner.uid+'/blocks/'+owner.uid);
  await block.set({createdAt:Date.now()});
  const blocked=await send(winner,mine,proposals[i]);
  assert.equal(blocked.status,404);
  const blockedApproval=await send(owner,mine,approval);
  assert.equal(blockedApproval.status,409);
  await block.delete();
  await grant(winner.uid).set({state:'ACTIVE',role:'VIEWER'});
  const viewer=await send(winner,mine,proposals[i]);
  assert.equal(viewer.status,404);
  const viewerApproval=await send(owner,mine,approval);
  assert.equal(viewerApproval.status,409);
  assert.equal(await count(),maxPending);
  assert.deepEqual((await ledger.get()).get('balances'),wallets);
  assert((await root.collection('settlements').limit(1).get()).empty);
  const events=(await root.collection('financeHistory').doc(owner.uid).collection('events').get()).size;
  assert.equal(events,1);
  return {scoped,statuses,capacity:maxPending,events,full:rejected.status,replay:replay.status,
    blocked:blocked.status,blockedApproval:blockedApproval.status,viewer:viewer.status,
    viewerApproval:viewerApproval.status,originalBalances:true,noSettlement:true};
}
const race=[await lastSlot(false),await lastSlot(true)];
console.log('last slot',JSON.stringify(race));
await writeFile('.local/m5-finance-reads.json',JSON.stringify({node:process.version,runs,race},null,2)+'\n');
