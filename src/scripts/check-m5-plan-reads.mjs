// Local, single-use Auth + Firestore only. Measure the note strings in
// batchGet results. Do not print document names, note content or auth data.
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
let current;
const {requestStream,request}=db;
db.requestStream=async function(method,duplex,input,...args){
  const row=current;
  const stream=await requestStream.call(this,method,duplex,input,...args);
  if(!row)return stream;
  row.refs+=input.documents?.length??0;
  if(method==='runQuery')row.queries++;
  const emit=stream.emit;
  stream.emit=function(type,data,...rest){
    if(type==='data'){
      if(data?.document)row.results++;
      if(data?.found?.name.includes('/private/')){
        row.personal++;
        const notes=data.found.fields.stopNotes.mapValue.fields;
        for(const value of Object.values(notes))row.noteBytes+=Buffer.byteLength(value.stringValue);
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
const date='2026-12-26',endDate='2026-12-27';
async function measure(count,scoped){
  process.env.TRIPMATE_SCOPED_PLAN_READS=scoped?'on':'off';
  const created=await app.request('/v1/trips',{method:'POST',headers:owner.headers,body:JSON.stringify({
    title:'Bên hồ',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',startDate:date,endDate,savedPlaceIds:[],operationId:key(),
  })});
  assert.equal(created.status,200);
  const {id}=await created.json();
  const trip=db.doc('beta2Trips/'+id);
  const plan=trip.collection('plans').doc('current');
  const projection=trip.collection('projections').doc('current');
  const grant=trip.collection('grants').doc(editor.uid);
  const note='ộ'.repeat(count===10?40:1996);
  const stops=Array.from({length:count},(_,i)=>({
    id:'visit'+i,title:'Chặng '+i,date:i<10?date:endDate,time:i<10?String(i+7).padStart(2,'0')+':00':null,
    dayIndex:null,placeId:null,
  }));
  const notes=Object.fromEntries(stops.map(s=>[s.id,note]));
  const mine=trip.collection('private').doc(editor.uid);
  const theirs=trip.collection('private').doc(owner.uid);
  const batch=db.batch();
  batch.update(plan,{activities:stops.map(s=>({...s,sharedNote:''}))});
  batch.update(projection,{activities:stops});
  batch.create(grant,{role:'EDITOR',state:'ACTIVE',expiresAt:null});
  for(const person of [owner,editor])batch.create(trip.collection('private').doc(person.uid),
    {ownerUid:person.uid,reminders:[],visited:[],stopNotes:notes});
  await batch.commit();
  const original=await db.getAll(mine,theirs);
  let revision=1;
  const rows=[];
  async function run(name,action,subject=editor,status=200,scope='shared'){
    const row=current={name,role:subject.role,scope,refs:0,queries:0,results:0,personal:0,noteBytes:0,writes:0};
    const body=JSON.stringify({operationId:key(),baseRevision:revision,...action});
    const start=performance.now();
    const response=await app.request('/v1/trips/'+id+'/apply',{method:'POST',headers:subject.headers,body});
    const text=await response.text();
    current=undefined;
    row.ms=Math.round((performance.now()-start)*10)/10;
    row.status=response.status;
    row.requestBytes=Buffer.byteLength(body);
    row.responseBytes=Buffer.byteLength(text);
    const data=JSON.parse(text);
    assert.equal(row.status,status,name+' '+data.code);
    assert(!text.includes(note));
    assert.equal(row.personal,scope==='personal'||(scope==='shared'&&!scoped)?1:0,name);
    assert.equal(row.noteBytes,row.personal*count*Buffer.byteLength(note),name);
    if(status!==200||scope==='early')assert.equal(row.writes,0);
    else{
      assert(row.writes>0);
      if(scope==='shared'||action.action==='save-stop')revision++;
      assert.equal(data.revision,revision);
    }
    rows.push(row);
    return data;
  }
  const stopId=stops[0].id;
  const lock={action:'set-time-lock',stopId,locked:true};
  await run('lock',lock,owner);
  await run('unlock',{...lock,locked:false},owner);
  await run('set-transport',{action:'set-transport',stopId:'visit1',arrival:{from:stopId,mode:'pedestrian'}});
  const stopIds=stops.slice(0,10).map(s=>s.id).reverse();
  const arrange={action:'arrange-day',stopIds,baseRevision:revision,operationId:key()};
  const receipt=await run('arrange',arrange);
  assert.deepEqual(await run('retry',arrange,editor,200,'early'),receipt);
  const order=async()=> (await plan.get()).get('activities').slice(0,10).map(s=>s.id);
  assert.deepEqual(await order(),stopIds);
  await run('undo',{action:'undo-order'});
  assert.deepEqual(await order(),[...stopIds].reverse());
  await run('copy',{action:'copy-day',first:stopId,targetDay:2});
  assert.equal((await plan.get()).get('activities').length,count+10);
  await run('dates',{action:'dates',startDate:date,endDate:'2026-12-28'},owner);
  await run('remove',{action:'remove-stop',stopId});
  assert.deepEqual((await db.getAll(mine,theirs)).map(s=>s.updateTime),original.map(s=>s.updateTime));
  const save={action:'save-stop',stopId,privateNote:'',fields:{title:'Mới',date,dayIndex:null,time:'07:00',placeId:null,sharedNote:''}};
  assert.equal((await run('retired',save,editor,409,'personal')).code,'stop-removed');
  await run('edit',{...save,stopId:'visit1',privateNote:note},editor,200,'personal');
  await run('reminder',{action:'reminder',change:{kind:'add',text:'Nhớ áo ấm'}},editor,200,'personal');
  await run('skip',{action:'skip-today',date,stopId:'visit2'},editor,200,'personal');
  await run('check-in',{action:'check-in',stopId:'visit3'},editor,200,'personal');
  await grant.update({role:'VIEWER'});
  await run('viewer',{...lock,stopId:'visit1'},editor,403,'early');
  await run('viewer-retry',arrange,editor,403,'early');
  const stored=(await mine.get()).data();
  assert.equal(stored.reminders[0].text,'Nhớ áo ấm');
  assert.equal(stored.skipped[0].stopId,'visit2');
  assert.deepEqual(stored.visited,['visit3']);
  assert.deepEqual(stored.stopNotes,notes);
  assert.deepEqual((await theirs.get()).updateTime,original[1].updateTime);
  for(const s of await db.getAll(plan,projection))assert(!JSON.stringify(s.data()).includes(note));
  const totals=Object.fromEntries(['refs','queries','results','personal','noteBytes','writes','requestBytes','responseBytes']
    .map(k=>[k,rows.reduce((sum,row)=>sum+row[k],0)]));
  console.log(count,scoped,totals);
  return {count,scoped,totals,rows};
}
const runs=[];
for(const count of [10,170]){
  const before=await measure(count,false);
  const after=await measure(count,true);
  for(const [i,row] of after.rows.entries()){
    const prior=before.rows[i];
    assert.equal(prior.refs-row.refs,row.scope==='shared'?1:0);
    for(const key of ['name','role','status','queries','results','writes','requestBytes','responseBytes'])
      assert.equal(row[key],prior[key],row.name+' '+key);
  }
  runs.push(before,after);
}
Object.assign(db,{requestStream,request});
await writeFile('.local/m5-plan-reads.json',JSON.stringify({node:process.version,runs},null,2)+'\n');
