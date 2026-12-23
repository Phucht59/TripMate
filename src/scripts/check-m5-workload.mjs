// Run once per fresh emulator. Record counts only, never paths or tokens.
import {scanWindow} from './scan-counters.mjs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';

assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
assert(usesFirebaseEmulators());
const {db}=getFirebaseAdmin();
assert(!(await db.doc('beta2Demo/seed').get()).exists);
const seeded=execFileSync(process.execPath,['--experimental-strip-types','scripts/seed-beta2-demo.mjs'],
  {encoding:'utf8',env:{...process.env,TRIPMATE_UX_TEN:'1'}});
const f=JSON.parse(seeded.slice(seeded.indexOf('{')));
const before=process.argv.includes('--before');
const large=process.argv.includes('--large');
const size=large?1200:1,posts=large?300:40;
const login=async i=>{
  const login=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',
    {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:f.accounts[i],password:f.password,returnSecureToken:true})});
  assert(login.ok);
  const {idToken,localId}=await login.json();
  return {id:localId,headers:{authorization:'Bearer '+idToken,'content-type':'application/json'}};
};
const [owner,reader]=await Promise.all([login(0),login(6)]);
const added=[];
function add(batch,ref,data){
  batch.create(ref,data);
  added.push(ref);
}
const links=db.collection('beta2Accounts/'+reader.id+'/following');
for(let n=0;n<size;n+=300){
  const batch=db.batch();
  for(let i=n;i<Math.min(size,n+300);i++)add(batch,links.doc(i?'a'+String(i).padStart(5,'0'):owner.id),{since:1});
  await batch.commit();
}
const fixtures=db.batch();
const postId=i=>'0000000000-exp-'+String(i).padStart(4,'0');
for(let i=0;i<posts;i++)add(fixtures,db.doc('beta2Posts/'+postId(i)),{
  uid:owner.id,visibility:'public',kind:'status',withdrawn:false,createdAt:100000-i,
  placeIds:['da-lat'],mediaIds:[],body:'Sáng bên hồ '+i,
});
await fixtures.commit();
for(const flag of ['MEMBER_PRECONDITIONS','TEAM_IDEAS','GROUP_ROUNDS','TWO_PARTY_FINANCE','RANKED_FEED','GUIDE_REMIX',
  'GROUP_ALBUM','PLACE_OFFERS','QUESTION_PLACES','PROFILE_MAP','MANUAL_AGENDA','OFFLINE'])process.env['TRIPMATE_'+flag]='on';
process.env.TRIPMATE_BOUNDED_FOLLOWING=before?'off':'on';
// Isolate the two original factors. Scoped reads are measured in check-m5-plan-reads.
process.env.TRIPMATE_SCOPED_PLAN_READS='off';
const notes=process.argv.includes('--notes');
process.env.TRIPMATE_SKIP_UNCHANGED_NOTES=notes?'on':'off';
const {createAuthority}=await import('../services/api/index.ts');
const app=createAuthority();
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
const rows=[];
let current;
const {requestStream,request,runTransaction}=db;
db.requestStream=async function(method,duplex,input,...rest){
  const r=current;
  if(r){
    r.streams++;
    r.refs+=input.documents?.length??0;
    if(method==='runQuery')r.queries++;
  }
  const stream=await requestStream.call(this,method,duplex,input,...rest);
  const emit=stream.emit;
  stream.emit=function(type,value,...other){
    if(type==='data'&&r){
      if(value?.document)r.results++;
      if(value?.found)r.found++;
    }
    return emit.call(this,type,value,...other);
  };
  return stream;
};
db.request=function(method,input,...args){
  const r=current;
  const p=request.call(this,method,input,...args);
  if(!r||method!=='commit')return p;
  r.sent+=input.writes?.length??0;
  return p.then(v=>{r.writes+=v.writeResults?.length??0;return v;});
};
db.runTransaction=function(fn,...args){
  const r=current;
  if(!r)return runTransaction.call(this,fn,...args);
  r.transactions++;
  return runTransaction.call(this,(...a)=>{r.attempts++;return fn(...a);},...args);
};
const call=async(name,path,data,method=data?'POST':'GET',actor=reader,status=200)=>{
  const body=data&&JSON.stringify(data);
  const row=current={name,method,requestBytes:Buffer.byteLength(body??''),streams:0,refs:0,found:0,queries:0,results:0,
    transactions:0,attempts:0,sent:0,writes:0,storageReads:0};
  const count=scanWindow();
  const t=performance.now();
  const response=await app.request('/v1/'+path,{method,headers:actor.headers,body});
  const bytes=await response.arrayBuffer();
  current=undefined;
  row.probe=count();
  Object.assign(row,{status:response.status,responseBytes:bytes.byteLength,ms:Math.round((performance.now()-t)*10)/10});
  console.log(name,row.status,row.refs,row.results,row.writes);
  rows.push(row);
  assert.equal(row.status,status,name);
  if(method==='GET')assert.equal(row.writes,0);
  return response.headers.get('content-type')?.includes('json')?JSON.parse(Buffer.from(bytes).toString()):new Uint8Array(bytes);
};
const feed='community?mode=following';
const first=await call('following-first',feed);
assert(first.nextCursor);
assert.deepEqual(first.items.map(p=>p.id),Array.from({length:20},(_,i)=>postId(i)));
const warm=await call('following-repeat',feed);
assert.deepEqual(warm,first);
const page=await call('following-next',feed+'&cursor='+first.nextCursor);
assert.deepEqual(page.items.map(p=>p.id),Array.from({length:Math.min(20,posts-20)},(_,i)=>postId(i+20)));
const search=await call('search','places?query=da%20lat');
assert(search.items.some(p=>p.id==='da-lat'));
const atlas=await call('map-data','places');
assert(atlas.items.length>0);
await call('place','places/da-lat');
await call('reviews','places/da-lat/reviews');
await call('post-heart','posts/'+postId(0)+'/heart',{enabled:true},'PUT');
await call('post-save','saved/post/'+postId(0),{enabled:true},'PUT');
await call('place-save','saved/place/da-lat',{enabled:true},'PUT');
const comment={operationId:key(),body:'Mình hẹn nhau bên hồ.',placeIds:['da-lat'],placeNames:[]};
const reply=await call('comment','posts/'+postId(0)+'/comments',comment);
assert.deepEqual(await call('comment-repeat','posts/'+postId(0)+'/comments',comment),reply);
assert.equal(rows.at(-1).writes,0);
const startDate='2026-12-26';
const {id}=await call('create-trip','trips',{operationId:key(),title:'Sáng bên hồ',destination:'Đà Lạt',
  timezone:'Asia/Ho_Chi_Minh',startDate,endDate:'2026-12-27',savedPlaceIds:[]});
const trip='trips/'+id;
const details=name=>call(name,trip);
const apply=trip+'/apply';
const times=Array.from({length:10},(_,i)=>String(i+7).padStart(2,'0')+':00');
const stops=times.map((_,i)=>'visit'+i);
for(const [i,time] of times.entries()){
  await call('plan-'+i,apply,{operationId:key(),baseRevision:i+1,action:'save-stop',privateNote:'',stopId:stops[i],
    fields:{date:startDate,dayIndex:null,time,title:'Chặng '+(i+1),sharedNote:'',placeId:i===0?'da-lat':null}});
}
const planWrites=rows.filter(r=>r.name.startsWith('plan-')).map(r=>r.writes);
assert.deepEqual(planWrites,[5,...Array(9).fill(notes?4:5)]);
const stopIds=[...stops].reverse();
// Automatic route proposals must keep their origin. The manual UI may move all ten.
await call('invalid-route',apply,{operationId:key(),baseRevision:11,action:'reorder-day',stopIds,times},'POST',reader,422);
assert.equal(rows.at(-1).writes,0);
const reorder={operationId:key(),baseRevision:11,action:'arrange-day',stopIds};
const receipt=await call('reorder-10',apply,reorder);
assert.deepEqual(await call('reconnect-retry',apply,reorder),receipt);
assert.equal(rows.at(-1).writes,0);
const updated=await details('after-sync');
assert.deepEqual(updated.activities.map(a=>a.id),stopIds);
const invite=await call('invite',trip+'/invites',{operationId:key(),handle:'demo-ux8',role:'COMPANION'});
await call('cancel-invite','invites/'+invite.id+'/cancel',{});
const cost={operationId:key(),baseRevision:updated.trip.revision,independentPrivate:true,originalAmount:125000,
  currency:'VND',category:'Ăn uống',visibility:'private',note:'Cà phê',splitWith:[]};
const expense=await call('expense',trip+'/expenses',cost);
assert.deepEqual(await call('expense-repeat',trip+'/expenses',cost),expense);
assert.equal(rows.at(-1).writes,0);
await call('expenses-overview',trip+'/expenses/overview');
const {id:thread}=await call('direct','inbox',{handle:'demo-ux8'});
await call('message','inbox/'+thread+'/messages',{operationId:key(),messageId:key(),text:'Gặp nhau lúc 7 giờ',attachment:null});
await call('messages','inbox/'+thread+'/messages');
const guide=await call('guide','guides/'+f.guideId);
const copy={operationId:key(),guideId:f.guideId,version:guide.version,startDate:null};
const saved=await call('copy','trips/copy',copy);
assert.deepEqual(await call('copy-repeat','trips/copy',copy),saved);
assert.equal(rows.at(-1).writes,0);
assert((await call('read-copy','trips/'+saved.id)).activities.length>0);
// Simulate only the storage boundary. Retain the real API checks, bytes and Firestore calls.
const photo=await readFile('apps/web/public/assets/catalog/hoi-an-thumb.webp');
const operationId=key(),origin='https://storage.example.test';
delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
process.env.TRIPMATE_MEDIA_SUPABASE_URL=origin;
process.env.TRIPMATE_MEDIA_SUPABASE_KEY='sb_secret_test_only';
const oldFetch=globalThis.fetch;
process.env.TRIPMATE_MEDIA_BUCKET='tripmate-private';
let blob,asset;
globalThis.fetch=async(input,options)=>{
  const url=new URL(String(input));
  if(url.hostname==='127.0.0.1')return oldFetch(input,options);
  assert.equal(url.origin,origin);
  if(options.method==='POST')return Response.json({url:'/object/upload/sign/test?token=synthetic'});
  if(options.method==='PUT'){
    assert.equal(url.pathname,'/storage/v1/object/upload/sign/tripmate-private/'+asset+'.webp');
    blob=Buffer.from(options.body);
    return Response.json({ok:true});
  }
  assert.equal(options.method,'GET');
  assert.equal(url.pathname,'/storage/v1/object/authenticated/tripmate-private/'+asset+'.webp');
  assert(blob);
  current.storageReads++;
  return new Response(blob,{headers:{'content-type':'image/webp','content-length':String(blob.length)}});
};
try{
  const file=await call('upload-intent','media/upload-intent',{scope:'post',targetId:operationId,index:0,mime:'image/webp',
    bytes:photo.length,sha256:createHash('sha256').update(photo).digest('hex')});
  asset=file.id;
  assert((await fetch(file.uploadUrl,{method:'PUT',body:photo})).ok);
  const post=await call('publish','community',{operationId,kind:'photo',body:'Đèn lồng bên sông',visibility:'public',
    placeIds:['hoi-an'],mediaIds:[file.id],photoDescriptions:['Hội An'],guideId:null});
  const url='posts/'+post.id+'/media/'+file.id;
  for(const name of ['media-first','media-repeat']){
    const bytes=await call(name,url,undefined,'GET',owner);
    assert.deepEqual(Buffer.from(bytes),photo);
  }
  // A warm public asset must still obey the current viewer's block list.
  const block=db.doc('beta2Accounts/'+owner.id+'/blocks/'+reader.id);
  await block.create({blocked:true});
  added.push(block);
  await call('media-blocked',url,undefined,'GET',owner,404);
  assert.equal(rows.at(-1).storageReads,0);
}finally{globalThis.fetch=oldFetch}
Object.assign(db,{requestStream,request,runTransaction});
assert(rows.every(r=>r.writes===r.sent&&r.found<=r.refs));
// Only undo explicit fixture creates in this fresh emulator. API-owned
// records and nested collections are discarded when emulators:exec exits.
const started=performance.now();
const cleanup={commits:0,writes:0};
for(let n=0;n<added.length;n+=300){
  const batch=db.batch();
  for(const ref of added.slice(n,n+300))batch.delete(ref,{exists:true});
  cleanup.writes+=(await batch.commit()).length;
  cleanup.commits++;
}
assert.equal(cleanup.writes,size+posts+1);
cleanup.ms=Math.round((performance.now()-started)*10)/10;
const folder=process.env.TRIPMATE_SCAN_FILE?'.local/m5-scan/':'.local/m5-workload/';
await mkdir(folder,{recursive:true});
await writeFile(folder+(large?'large':'small')+(before?'-before':notes?'-notes':'-after')+'.json',
  JSON.stringify({relations:size,posts,bounded:!before,notes,uploadBytes:photo.length,cleanup,rows},null,2)+'\n');
