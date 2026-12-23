// Isolated Auth + Firestore emulators only. Do not persist identities, tokens or raw coverage.
import {scanWindow} from './scan-counters.mjs';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';
import {todayCandidates} from '../services/api/src/today-index.ts';

const project='demo-tripmate-foundation';
assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT,project);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
assert(usesFirebaseEmulators());
const {db,auth}=getFirebaseAdmin();
const base='http://127.0.0.1:19830';
const rules=(await readFile('firebase/firestore.rules','utf8')).split(/\r?\n/);
const trip='beta2Trips/rule-review';
const root=db.doc(trip);
assert(!(await root.get()).exists);
async function actor(name){
  const email='demo-rules-'+name+'@example.test',password=crypto.randomUUID();
  const {uid}=await auth.createUser({email,password,emailVerified:true});
  await db.doc('members/'+uid).create({enabled:true,status:'active'});
  const response=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
  assert(response.ok);
  const {idToken,localId}=await response.json();
  assert.equal(localId,uid);
  return {uid,headers:{authorization:'Bearer '+idToken}};
}

// Match get/exists call sites by source position. Do not include parent .data accesses.
const lines=new Map();
const start=rules.findIndex(s=>s.includes('function beta2Unblocked('));
const end=rules.findIndex(s=>s.includes('match /beta2Accounts/{uid}'));
assert(start>0 && end>start);
for(const [i,s] of rules.entries()){
  if(!s.includes('return get(/databases/$(database)/documents/members/') && (i<start || i>=end))continue;
  for(const match of s.matchAll(/\b(get|exists)\(/g)){
    const name=s.includes('/members/')?'member':s.includes('blocks/$(second)')?'blockByActor':
      s.includes('blocks/$(first)')?'blockByOwner':s.includes('grantPath')?'grant':'header';
    lines.set([i+1,match.index+1].join(':'),name);
  }
}
assert.equal(lines.size,10);
async function coverage(){
  const response=await fetch(base+'/emulator/v1/projects/'+project+':ruleCoverage');
  assert(response.ok);
  const {report}=await response.json();
  const nodes=new Map();
  function visit(row){
    const {line,column,endOffset}=row.sourcePosition;
    const key=[line,column].join(':');
    if(lines.has(key) && (!nodes.has(key) || endOffset<nodes.get(key).sourcePosition.endOffset))nodes.set(key,row);
    row.children?.forEach(visit);
  }
  report.forEach(visit);
  assert.equal(nodes.size,lines.size);
  const tally={member:0,header:0,blockByActor:0,blockByOwner:0,grant:0};
  for(const [key,row] of nodes){
    // Coverage also contains empty/skipped and undefined entries. Keep only
    // observed values, still not a count of document reads or billable operations.
    for(const sample of row.values??[]){
      if(Object.keys(sample.value??{}).some(k=>k!=='undefined'))tally[lines.get(key)]+=Number(sample.count);
    }
  }
  return tally;
}

const rows=[];
async function check(who,scenario,resource,expected){
  const before=await coverage();
  const count=scanWindow();
  const response=await fetch(base+'/v1/projects/'+project+'/databases/(default)/documents/'+trip+resource,
    {headers:who.headers});
  await response.arrayBuffer();
  assert.equal(response.status,expected,scenario+' '+resource.split('/')[1]+' got '+response.status);
  const probe=count();
  const after=await coverage();
  const coverageValues=Object.fromEntries(Object.keys(after).map(key=>[key,after[key]-before[key]]));
  const row={scenario,probe,resource:resource.split('/')[1]||'header',status:response.status,coverageValues,
    expressionGroups:Object.values(coverageValues).filter(x=>x>0).length};
  console.log(JSON.stringify(row));
  rows.push(row);
}
const owner=await actor('owner'),peer=await actor('peer');
const receipt='/personalReceipts/'+peer.uid;
const grant='/grants/'+peer.uid,personal='/private/'+peer.uid;
const plan='/plans/current',projection='/projections/current',ledger='/financial/current';
const doc=path=>db.doc(trip+path);
await root.create({state:'OPEN',ownerUid:owner.uid,revision:1});
for(const path of [plan,projection,ledger,receipt])await doc(path).create({revision:1});
await doc(personal).create({ownerUid:peer.uid});
await doc(grant).create({state:'ACTIVE',role:'COMPANION',expiresAt:null});
for(const path of ['',plan])await check(owner,'owner',path,200);
for(const path of ['',plan,projection,grant,personal,ledger,receipt])await check(peer,'companion',path,[projection,ledger,receipt].includes(path)?403:200);
await doc(grant).update({role:'VIEWER'});
for(const path of ['',plan,projection,grant,personal,ledger,receipt])await check(peer,'viewer',path,[projection,grant].includes(path)?200:403);
await root.update({revision:2});
await check(peer,'viewer-stale',projection,403);
await doc(projection).update({revision:2});
await doc(grant).update({role:'EDITOR'});
await check(peer,'editor-stale',plan,403);
await doc(plan).update({revision:2});
await check(peer,'editor',plan,200);
for(const [a,b,scenario] of [[owner,peer,'owner-blocked-peer'],[peer,owner,'peer-blocked-owner']]){
  const block=db.doc('beta2Accounts/'+a.uid+'/blocks/'+b.uid);
  await block.create({state:'ACTIVE'});
  await check(peer,scenario,plan,403);
  await doc(grant).update({role:'VIEWER'});
  await check(peer,scenario,projection,403);
  await doc(grant).update({role:'EDITOR'});
  await block.delete();
}
await doc(grant).update({expiresAt:new Date('2020-01-01T00:00:00Z')});
await check(peer,'expired',plan,403);
await doc(grant).update({state:'REVOKED',expiresAt:null,selfLeft:true});
for(const path of ['',plan,projection,grant,personal,ledger,receipt])await check(peer,'left',path,403);
await db.doc('members/'+owner.uid).update({status:'disabling'});
await check(owner,'disabling',plan,403);
assert(rows[0].coverageValues.member>0);
assert.equal(rows[0].coverageValues.grant,0);
assert.equal(rows.find(r=>r.scenario==='companion' && r.resource==='plans').expressionGroups,5);
assert.equal(rows.length,32);
assert.equal(rows.filter(r=>r.status===200).length,9);

const {indexes}=JSON.parse(await readFile('firebase/firestore.indexes.json','utf8'));
const signature=i=>[i.collectionGroup,i.queryScope,...i.fields.map(f=>f.fieldPath+' '+(f.order??f.arrayConfig))].join('/');
const index='trips/COLLECTION/throughDay ASCENDING/fromDay ASCENDING';
assert.equal(indexes.filter(i=>signature(i)===index).length,1);
const directory=db.collection('beta2Accounts/'+peer.uid+'/trips');
const day=i=>new Date(Date.UTC(2026,11,26+i)).toISOString().slice(0,10);
const batch=db.batch();
for(let i=-50;i<50;i++){
  const id='review-'+i;
  batch.create(directory.doc(id),{id,fromDay:day(i),throughDay:day(i+10)});
}
await batch.commit();
process.env.TRIPMATE_TODAY_INDEX='on';
delete process.env.TRIPMATE_TODAY_CURSORS;
const results=await todayCandidates(db,peer.uid,day(0));
assert.deepEqual(results,[-11,-10,-9,-8,-7,-6,-5,-4,2,3].map(i=>'review-'+i));
const near=directory.where('throughDay','>=',day(-1)).where('fromDay','<=',day(1))
  .orderBy('throughDay').orderBy('fromDay').limit(8);
let explain;
try{
  const {metrics}=await near.explain({analyze:true});
  const count=metrics?.executionStats?.debugStats?.index_entries_scanned;
  explain=count==null?{available:false}:{available:true,indexEntriesScanned:Number(count)};
}catch(e){
  console.log('explain',e.code,e.name);
  if(e.code!==12 && e.message!=='No explain results')throw e;
  explain={available:false,reason:e.code===12?'unimplemented':'No explain results'};
}
const directoryCheck={index,documents:100,candidates:results.length,nearLimit:8,nextLimit:2,explain};
// A transparent replay of the leading range, not an estimate of billed reads.
// Never run this extra diagnostic query from product code.
const replay=[];
async function compareRange(label,account,count){
  const scope=db.collection('beta2Accounts/'+account+'/trips');
  const end=scanWindow();
  const candidates=await todayCandidates(db,account,day(0));
  const probe=end();
  process.env.TRIPMATE_TODAY_CURSORS='off';
  try {
    assert.deepEqual(await todayCandidates(db,account,day(0)),candidates,label+' rollback');
  } finally {
    delete process.env.TRIPMATE_TODAY_CURSORS;
  }
  const leading=scope.where('throughDay','>=',day(-1)).orderBy('throughDay').orderBy('fromDay');
  const ids=[];
  let inspected=0,pages=0,received=0,cursor;
  while(ids.length<8){
    const page=await (cursor?leading.startAfter(cursor):leading).limit(16).get();
    pages++;
    received+=page.size;
    for(const doc of page.docs){
      inspected++;
      if(doc.get('fromDay')<=day(1))ids.push(doc.id);
      if(ids.length===8)break;
    }
    if(page.size<16)break;
    cursor=page.docs.at(-1);
  }
  const upcoming=await scope.where('fromDay','>',day(1)).orderBy('fromDay').limit(2).get();
  assert.deepEqual(candidates,[...ids,...upcoming.docs.map(d=>d.id)]);
  replay.push({label,count,probe,pages,received,inspected,near:ids.length,next:upcoming.size,sameIdsAndOrder:true});
}
await compareRange('mixed',peer.uid,100);
for(const count of [12,300]){
  for(const layout of ['past','near','future','lateMatch']){
    const uid='demo-range-'+layout+count;
    const scope=db.collection('beta2Accounts/'+uid+'/trips');
    const seed=db.batch();
    for(let i=0;i<count;i++){
      const id='pointer-'+String(i).padStart(3,'0');
      const late=layout==='lateMatch'&&i>=count-3;
      const start=late||layout==='near'?0:layout==='past'?-10:2;
      seed.create(scope.doc(id),{id,fromDay:day(start),throughDay:day(late?8:start+1)});
    }
    await seed.commit();
    await compareRange(layout,uid,count);
    const last=replay.at(-1);
    assert.equal(last.inspected,layout==='past'?0:layout==='near'?8:count);
    assert.equal(last.near,layout==='near'?8:layout==='lateMatch'?3:0);
    assert.equal(last.next,layout==='future'||layout==='lateMatch'?2:0);
  }
}
const edge='demo-edge';
const edgeScope=db.collection('beta2Accounts/'+edge+'/trips');
const edgeBatch=db.batch();
for(const [id,from,through] of [['a',-3,-1],['b',-3,-1],['c',1,1],['d',1,1],
  ['e',2,3],['f',2,3],['g',2,3],['h',-4,-2],['legacy']]){
  edgeBatch.create(edgeScope.doc(id),from===undefined?{id}:{id,fromDay:day(from),throughDay:day(through)});
}
await edgeBatch.commit();
await compareRange('edge',edge,9);
assert.deepEqual(await todayCandidates(db,edge,day(0)),['a','b','c','d','e','f']);
directoryCheck.rangeReplay={scope:'QA only. Leading throughDay range in pages of 16, local fromDay filter. Not Firestore internal scans or billing.',replay};
console.log(directoryCheck);
await mkdir('.local/m5-rules',{recursive:true});
await writeFile('.local/m5-rules/result.json',JSON.stringify({scope:'isolated emulator only, expression counts are not billed reads',rows,directoryCheck},null,2)+'\n');
if(process.env.TRIPMATE_SCAN_LABEL){
  const checks=[];
  for(const n of [0,1,8,37,100]){
    const finish=scanWindow();
    const docs=await directory.orderBy('fromDay').startAt(day(-50)).endBefore(day(n-50)).get();
    const probe=finish();
    assert.deepEqual(docs.docs.map(d=>d.id),Array.from({length:n},(_,i)=>'review-'+(i-50)));
    checks.push({n,returned:docs.size,probe});
    console.log('calibration',JSON.stringify(checks.at(-1)));
    if(probe){
      assert.equal(probe.scans,1);
      assert.equal(probe.entries,n);
    }
  }
  const measured=!!process.env.TRIPMATE_SCAN_FILE;
  const result={checks,rows,replay};
  const dir='.local/m5-scan/';
  if(!measured){
    const reference=JSON.parse(await readFile(dir+'measured.json','utf8'),(k,v)=>k==='probe'?undefined:v);
    assert.deepEqual(JSON.parse(JSON.stringify(result)),reference);
  }else{
    assert(rows.some(r=>r.probe.ruleRefs>0));
    assert(replay.every(r=>r.probe.scans===2));
  }
  await writeFile(dir+(measured?'measured':'control')+'.json',JSON.stringify(result,null,2)+'\n');
}
await db.terminate();
