import assert from 'node:assert/strict';
import {makeCircle} from './private-circle.mjs';
import {createAuthority} from '../services/api/index.ts';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';
assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
const admin=getFirebaseAdmin(),api=createAuthority({publicBrowsing:true});
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
async function call(token,path,body) {
 const result=await api.request('/v1/'+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:body&&JSON.stringify(body)});
 assert.equal(result.status,200,await result.clone().text());return result.json();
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
const sample=makeCircle(reader.uid);
const batch=db.batch();
for(const [path,data] of sample.docs)batch.create(db.doc(path),data);
for(let i=0;i<10;i++) batch.create(db.doc('beta2Posts/test-'+i),{
  uid:writer.uid,body:'Bài '+i,kind:'status',visibility:'public',withdrawn:false,
  placeIds:[],mediaIds:[],guideId:null,createdAt:Date.now(),heartCount:i%2,
});
batch.create(db.doc('beta2Accounts/'+reader.uid+'/hearts/test-3'),{enabled:true});
await batch.commit();
const direct=(await call(writer.token,'inbox',{handle:'linh-an'})).id;
await call(writer.token,'inbox/'+direct+'/messages',{operationId:key(),messageId:key(),text:'Xin chào',attachment:null});
await call(reader.token,'inbox/'+direct+'/accept',{});
// Keep just the fixture group in the main directory for deterministic opening order.
await db.doc('beta2Accounts/'+reader.uid+'/threads/'+direct).update({box:'waiting'});
const stream=db.requestStream.bind(db);
let calls=0,docs=0;
db.requestStream=(method,bidi,input,...rest)=>{
  calls++;
  docs+=input.documents?.length??0;
  return stream(method,bidi,input,...rest);
};
if(process.argv.includes('--combined-feed')){
  const path='account?feed=for-you';
  const member=db.doc('members/'+reader.uid);
  const profile=db.doc('beta2Accounts/'+reader.uid);
  const account=(await profile.get()).data(),membership=(await member.get()).data();
  const headers={authorization:'Bearer '+reader.token};
  assert.equal((await api.request('/v1/'+path)).status,401);
  const plain=await call(reader.token,'account');
  assert(!('openingFeed' in plain));
  calls=docs=0;
  const feed=await call(reader.token,'community?mode=for-you');
  const separate=[calls,docs];
  assert.equal(feed.items.length,10);
  assert(feed.items.some(item=>item.id==='test-3'&&item.hearted));
  calls=docs=0;
  const combined=await call(reader.token,path);
  assert.deepEqual(combined,{...plain,openingFeed:feed});
  console.log('READS signed feed',...separate,'plus account vs combined',calls,docs);
  assert(docs<=separate[1]+1);
  if(process.argv.includes('--slow-opening')){
    const prior=process.argv.includes('--prior-slow-opening');
    const query=Object.getPrototypeOf(db.collection('beta2Posts').limit(1));
    const read=query.get;
    for(const mode of ['failed','stalled']){
      const started=Promise.withResolvers(),release=Promise.withResolvers();
      let delayNext=true;
      query.get=async function(...args){
        if(!delayNext)return read.apply(this,args);
        delayNext=false;
        const value=await read.apply(this,args);
        started.resolve();
        if(mode==='failed')throw Error('simulated feed outage');
        await release.promise;
        return value;
      };
      calls=docs=0;
      let timer;
      try{
        const request=call(reader.token,path);
        await Promise.race([started.promise,request.then(()=>{throw Error('feed query missing')})]);
        const start=performance.now();
        timer=setTimeout(release.resolve,2200);
        const result=await request;
        const elapsed=Math.round(performance.now()-start);
        release.resolve();
        await new Promise(r=>setTimeout(r,100));
        console.log('READS opening',mode,'extra ms',elapsed,'streams',calls,'refs',docs);
        if(mode==='stalled'&&prior){
          assert(elapsed>=2100);
          assert.deepEqual(result,combined);
        }else{
          assert(elapsed<1600);
          assert.deepEqual(result,plain);
          assert.deepEqual([calls,docs],[2,2]);
        }
        assert.deepEqual(await call(reader.token,'community?mode=for-you'),feed);
      }finally{
        clearTimeout(timer);
        release.resolve();
        query.get=read;
      }
    }
  }
  const block=db.doc('beta2Accounts/'+writer.uid+'/blocks/'+reader.uid);
  await block.create({});
  try{
    assert.deepEqual((await call(reader.token,path)).openingFeed.items,[]);
  }finally{await block.delete()}
  try{
    await member.update({enabled:false});
    assert.equal((await api.request('/v1/'+path,{headers})).status,403);
    await member.delete();
    calls=docs=0;
    assert.deepEqual(await call(reader.token,path),plain);
    assert.deepEqual([calls,docs],[1,2]);
    await member.set(membership);
    await profile.delete();
    calls=docs=0;
    const fresh=await call(reader.token,path);
    assert.equal(fresh.profile,null);
    assert(!('openingFeed' in fresh));
    assert.deepEqual([calls,docs],[1,2]);
  }finally{
    await member.set(membership);
    await profile.set(account);
  }
  console.log('PASS combined feed membership, onboarding, block and parity');
}
if(process.argv.includes('--account-entry')){
  const {setTimeout:delay}=await import('node:timers/promises');
  const getAll=db.getAll;
  const prior=process.argv.includes('--prior-account');
  const profile=[],feed=[];
  let batches=0;
  db.getAll=async function(...args){
    batches++;
    await delay(40);
    return getAll.apply(this,args);
  };
  try{
    for(let i=0;i<11;i++){
      calls=docs=batches=0;
      const start=performance.now();
      const result=await call(reader.token,'account');
      const elapsed=performance.now()-start;
      assert.equal(result.profile.handle,'linh-an');
      assert.equal(docs,2);
      assert.equal(calls,prior?2:1);
      assert.equal(batches,calls);
      const posts=await call(reader.token,'community?mode=for-you');
      assert(posts.items.some(p=>p.id==='test-3'&&p.hearted));
      assert.equal(calls,prior?5:4);
      assert.equal(docs,12);
      if(i){profile.push(Math.round(elapsed));feed.push(Math.round(performance.now()-start))}
    }
    console.log('READS account + feed',calls,docs);
    for(const sample of [profile,feed])console.log('READS ms',sample.sort((a,b)=>a-b).join(','));
  }finally{db.getAll=getAll}
}
if(process.argv.includes('--portraits')){
  const {checkStoryPortrait}=await import('./check-story-preview-api.mjs');
  await checkStoryPortrait({db,writer,reader,api:createAuthority({storiesEnabled:true})});
}
if(process.argv.includes('--stories')){
  const stories=createAuthority({storiesEnabled:true});
  const group=db.batch();
  const rows=Array.from({length:22},(_,i)=>db.doc('beta2Stories/sample-'+String(i).padStart(2,'0')));
  rows.forEach((row,i)=>group.create(row,{uid:writer.uid,photoId:'media-'+i,caption:'Story '+i,expiresAt:Date.now()+3600000}));
  await group.commit();
  const list=async(cursor='',cap=25)=>{
    calls=docs=0;
    const response=await stories.request('/v1/stories'+(cursor?'?cursor='+cursor:''),{headers:{authorization:'Bearer '+reader.token}});
    assert.equal(response.status,200);
    const page=await response.json();
    console.log('STORIES',page.items.length,calls,docs);
    if(!process.argv.includes('--baseline')){
      assert(calls<=3);
      assert(docs<=cap);
    }
    return page;
  };
  const first=await list();
  assert.deepEqual(first.items.map(row=>row.id),rows.slice(0,20).map(row=>row.id));
  assert.equal(first.nextCursor,rows[19].id);
  assert.deepEqual((await list(first.nextCursor)).items.map(row=>row.id),rows.slice(20).map(row=>row.id));
  await rows[0].update({withdrawn:true});
  await rows[1].update({expiresAt:Date.now()-1});
  assert.equal((await list()).items.length,18);
  for(const [from,to] of [[writer,reader],[reader,writer]]){
    const block=db.doc('beta2Accounts/'+from.uid+'/blocks/'+to.uid);
    await block.set({blocked:true});
    try{assert.equal((await list()).items.length,0)}finally{await block.delete()}
  }
  if(!process.argv.includes('--baseline')){
    // Change a story after the ordered query, before the request-local
    // recheck. Authorization must come from that fresh batch.
    const getAll=db.getAll;
    let changed=false;
    db.getAll=async function(...refs){
      if(!changed&&refs.some(ref=>ref.path===rows[2].path)){
        changed=true;
        const changes=db.batch();
        changes.update(rows[2],{withdrawn:true});
        changes.update(rows[3],{uid:reader.uid});
        changes.update(rows[4],{expiresAt:Date.now()-1});
        changes.delete(rows[5]);
        await changes.commit();
      }
      return getAll.apply(this,refs);
    };
    try {
      const after=await list();
      assert(changed);
      assert.deepEqual(after.items.map(row=>row.id),rows.slice(6,20).map(row=>row.id));
    } finally {db.getAll=getAll}
    const mixed=await list();
    assert.equal(mixed.items[0].author.handle,'linh-an');
    assert.equal(mixed.items[1].author.handle,'mai-an');
    console.log('PASS story changes during list read');
  }
  // Separate a repeated author from a worst case page with no shared
  // author paths. No login or real group membership is needed for fixtures.
  const clean=db.batch();
  const seed=db.batch();
  const writers=rows.slice(0,20).map((row,i)=>{
    const uid='story-'+key();
    const account=db.doc('beta2Accounts/'+uid),member=db.doc('members/'+uid);
    const handle='sample-'+i;
    seed.create(account,{handle,displayName:'Visitor '+i});
    seed.create(member,{enabled:true,status:'active'});
    seed.set(row,{uid,photoId:'media-'+i,caption:'Story '+i,expiresAt:Date.now()+3600000});
    clean.delete(account);
    clean.delete(member);
    return handle;
  });
  await seed.commit();
  assert.deepEqual((await list('',101)).items.map(row=>row.author.handle),writers);
  assert.equal(docs,101);
  for(const row of rows)clean.delete(row);
  await clean.commit();
  console.log('PASS story pagination, withdrawals, expiry and both block directions');
}
if(process.argv.includes('--bookmarks')){
  const accept='application/vnd.tripmate.bookmark+json';
  const path='/v1/saved/post/test-3';
  const get=async(actor,marker)=>{
    calls=docs=0;
    const response=await api.request(path,{headers:{authorization:'Bearer '+actor.token,...(marker&&{accept})}});
    assert.equal(response.status,200);
    const raw=await response.text();
    if(marker)assert.equal(response.headers.get('content-type').split(';')[0],accept);
    return {data:JSON.parse(raw),bytes:Buffer.byteLength(raw),calls,docs};
  };
  const put=async(enabled,status=200)=>{
    const response=await api.request(path,{method:'PUT',headers:{authorization:'Bearer '+reader.token,'content-type':'application/json'},body:JSON.stringify({enabled})});
    assert.equal(response.status,status);
  };
  assert.equal((await api.request(path,{headers:{accept}})).status,401);
  assert.equal((await get(reader,true)).data,false);
  await put(true);
  const full=await get(reader,false);
  assert.equal(full.data.available,true);
  const mark=await get(reader,true);
  assert.equal(mark.data,true);
  assert.equal(mark.bytes,4);
  assert(mark.docs>0&&mark.docs<=2&&full.docs>mark.docs);
  console.log('BOOKMARK docs/calls/body',full.docs,full.calls,full.bytes,'to',mark.docs,mark.calls,mark.bytes);
  assert.equal((await get(writer,true)).data,false);
  const block=db.doc('beta2Accounts/'+writer.uid+'/blocks/'+reader.uid);
  await block.set({});
  assert.equal((await get(reader,true)).data,true);
  assert.deepEqual((await get(reader,false)).data,{kind:'post',id:'test-3',collectionId:'default',available:false});
  await put(false);
  assert.equal((await get(reader,true)).data,false);
  await put(true,404);
  await block.delete();
  console.log('PASS bookmark ownership, blocked preview, removal and denied resave');
}
if(process.argv.includes('--notices')){
  const {checkNoticeReads}=await import('./check-notice-cost.mjs');
  await checkNoticeReads({api,db,writer,reader,direct,call,measure:async read=>{
    calls=docs=0;
    const start=performance.now();
    const result=await read();
    return {result,calls,docs,ms:Math.round(performance.now()-start)};
  }});
}
async function checkShelf(){
  const data=db.batch();
  for(let i=0;i<20;i++){
    data.create(db.doc('beta2Guides/shelf'+String(i).padStart(2,'0')),{
      ownerUid:i%2?reader.uid:writer.uid,version:1,tier:'explore',visibility:i%3?'public':'members',
      title:'Hội An '+i,destination:'Hội An',summary:'Sáng ở phố cổ. '.repeat(30),tips:'Ghé lúc lên đèn.',
      itinerary:Array.from({length:5},(_,day)=>({label:'Ngày '+(day+1),placeIds:['hoi-an']})),
      cover:null,criteria:Array.from({length:4},(_,n)=>({name:'test'+n,met:true})),
    });
  }
  await data.commit();
  let rows=0;
  const run=db.runTransaction;
  db.runTransaction=function(work,options){
    return run.call(this,tx=>{
      const get=tx.get.bind(tx);
      tx.get=async query=>{
        const result=await get(query);
        if(query._queryOptions?.collectionId==='beta2Guides')rows+=result.size;
        return result;
      };
      return work(tx);
    },options);
  };
  async function read(preview,guest){
    rows=0;
    docs=0;
    const headers=guest?{}:{authorization:'Bearer '+reader.token};
    if(preview)headers.accept='application/vnd.tripmate.guide-shelf+json';
    const res=await api.request('/v1/guides',{headers});
    const text=await res.text();
    assert.equal(res.status,200,text.slice(0,120));
    const items=JSON.parse(text).items;
    console.log('SHELF',guest?'guest':'reader',preview?'preview':'full',items.length,Buffer.byteLength(text),docs,rows);
    if(preview)assert.equal(res.headers.get('content-type').split(';')[0],headers.accept);
    return items;
  }
  async function compare(guest=false){
    const full=await read(false,guest);
    assert.equal(rows,20);
    const preview=await read(true,guest);
    assert(rows>0 && rows<=20);
    if(full.length===20)assert.equal(rows,4);
    assert.deepEqual(preview,full.slice(0,4).map(({id,title,cover,itinerary,author})=>({id,title,cover,days:itinerary.length,handle:author.handle})));
  }
  await compare();
  await compare(true);
  await db.doc('beta2Guides/shelf01').update({withdrawn:true});
  for(const [a,b] of [[writer,reader],[reader,writer]]){
    const ref=db.doc('beta2Accounts/'+a.uid+'/blocks/'+b.uid);
    await ref.set({});
    await compare();
    await ref.delete();
  }
  await db.doc('members/'+writer.uid).update({enabled:false});
  await compare();
  await db.doc('members/'+writer.uid).update({enabled:true});
  db.runTransaction=run;
}
await checkShelf();
async function checkShortcut(){
  docs=0;
  const directory=await call(reader.token,'inbox');
  const full=docs;
  calls=0;docs=0;
  const accept='application/vnd.tripmate.inbox-preview+json';
  const response=await api.request('/v1/inbox',{headers:{authorization:'Bearer '+reader.token,accept}});
  assert.equal(response.status,200);
  assert.match(response.headers.get('vary'),/Accept/i);
  assert(response.headers.get('content-type').startsWith(accept));
  const shortcut=await response.json();
  const people=directory.items.flatMap(item=>item.kind==='direct'?[item.participant]:item.members.slice(1));
  const items=[...new Map(people.map(({handle,displayName})=>[handle,{handle,displayName}])).values()].slice(0,3);
  assert.deepEqual(shortcut,{...(directory.items.length && {firstId:directory.items[0].id}),items});
  console.log('SHORTCUT',items.length,full,docs,calls);
  assert(docs<=full);
}
async function checkOpening(expected,tripAvailable=true){
 calls=0;docs=0;
 const {opening,items}=await call(reader.token,'inbox?box=main&openFirst=1');
 assert.equal(items[0].id,sample.thread);
 assert.equal(opening.threadId,sample.thread);
 assert.equal(opening.messages.items.length,expected);
 if(expected===10){
   const trip=opening.messages.items.find(row=>row.attachment && row.attachment.type!=='place').attachment;
   if(tripAvailable)assert.equal(trip.id,sample.trip);
   else assert.deepEqual(trip,{available:false});
 }
 console.log('OPEN',expected,calls,docs);
 if(!process.argv.includes('--baseline'))assert(docs<=45,'combined opening read budget');
 const cost=docs;
 if(!process.argv.includes('--baseline')){
   calls=0;docs=0;
   const counted=await call(reader.token,'inbox?box=main&openFirst=1&unread=1');
   assert.deepEqual(counted.opening,opening);
   assert.deepEqual(counted.items.map(({unreadNotice,...thread})=>thread),items);
   console.log('RECEIPTS rooms / before / after / requests',items.length,cost,docs,calls);
   assert(docs<=cost+items.length,'one actor notice at most per visible room');
 }
 calls=0;docs=0;
 const directory=await call(reader.token,'inbox?box=main');
 assert.deepEqual(directory.items,items);
 console.log('EXTRA document references',cost-docs);
 if(!process.argv.includes('--baseline'))assert.equal(cost,docs);
 const history=await call(reader.token,'inbox/'+sample.thread+'/messages');
 assert.deepEqual(opening.messages,history);
 if(!process.argv.includes('--baseline')){
   const separate=docs;
   docs=0;
   const resumed=await call(reader.token,'inbox?box=main&openThread='+sample.thread);
   assert.deepEqual(resumed.opening,opening);
   console.log('RESUME references',separate,docs);
   assert.equal(docs,cost);
   const main='inbox?box=main&openThread=';
   const pointer=db.doc('beta2Accounts/'+reader.uid+'/threads/'+direct);
   assert.equal((await call(reader.token,main+direct)).opening,undefined);
   await pointer.update({box:'main'});
   const other=await call(reader.token,main+direct);
   await pointer.update({box:'waiting'});
   if(expected===6)assert.equal(other.opening,undefined);
   else {
     assert.equal(other.opening.threadId,direct);
     assert.deepEqual(other.opening.messages,await call(reader.token,'inbox/'+direct+'/messages'));
   }
   assert.equal((await call(reader.token,'inbox?box=main&openThread=missingRoom12345')).opening,undefined);
 }
}
await call(reader.token,'inbox?box=main'); // Warm the actor check before comparing reads.
await checkOpening(10);
await checkShortcut();
const tripRef=db.doc('beta2Trips/'+sample.trip);
await tripRef.delete();
await checkOpening(10,false);
await tripRef.create(sample.docs.get(tripRef.path));
for(const [label,path,count] of [
  ['feed','community?handle=mai-an',10],
  ['group-feed','community?groupId='+sample.thread,10],
  ['direct','inbox/'+direct],['group','inbox/'+sample.thread],
  ['messages','inbox/'+direct+'/messages',1],['group-messages','inbox/'+sample.thread+'/messages',10],
]){
  calls=0;docs=0;
  const result=await call(reader.token,path);
  console.log('READS',label,calls,docs,result.items?.length??result.members?.length??result.kind);
  if(count)assert.equal(result.items.length,count);
  else if(label==='group')assert.equal(result.members.length,11);
  else assert.equal(result.participant.handle,'mai-an');
  assert(calls>0);
  // Reference ceilings for the fixed 11-person fixture, not billing estimates.
  const cap={feed:11,'group-feed':42,direct:6,group:45,messages:5,'group-messages':43};
  if(!process.argv.includes('--baseline'))assert(docs<=cap[label],label+' exceeded its read budget: '+docs);
  if(label==='feed')assert.deepEqual(result.items.filter(post=>post.hearted).map(post=>post.id),['test-3']);
  if(!process.argv.includes('--baseline')){
    assert(calls<=({'feed':4,'group-feed':4,direct:3,group:4,messages:4,'group-messages':5})[label]);
  }
}

async function checkHead(thread,denied=false){
 const path='/v1/inbox/'+thread+'/messages';
 const headers={authorization:'Bearer '+reader.token};
 const accept='application/vnd.tripmate.message-head+json';
 docs=0;
 const full=await api.request(path,{headers});
 const previous=docs;
 docs=0;
 const head=await api.request(path,{headers:{...headers,accept}});
 assert.equal(head.status,denied?404:200);
 assert.equal(full.status,head.status);
 if(denied)return;
 const text=await full.text(), pointer=await head.text();
 const first=JSON.parse(text).items[0];
 assert.deepEqual(JSON.parse(pointer),{items:first?[{id:first.id,createdAt:first.createdAt}]:[]});
 assert(head.headers.get('content-type').includes(accept));
 console.log('HEAD',JSON.parse(text).items.length,previous,docs,Buffer.byteLength(text),Buffer.byteLength(pointer));
 if(thread===sample.thread&&first)assert(docs<previous);
 if(JSON.parse(text).items.length===10)assert(docs<=6 && Buffer.byteLength(pointer)<=128,'message head budget');
}
await checkHead(sample.thread);
await checkHead(direct);
const people=sample.docs.get('beta2Threads/'+sample.thread).people.slice(1);
const blocked=db.batch();
blocked.create(db.doc('beta2Accounts/'+people[0]+'/blocks/'+reader.uid),{});
blocked.create(db.doc('beta2Accounts/'+reader.uid+'/blocks/'+people[1]),{});
blocked.update(db.doc('members/'+people[2]),{enabled:false});
blocked.update(db.doc('members/'+people[3]),{status:'disabling'});
blocked.create(db.doc('beta2Accounts/'+writer.uid+'/blocks/'+reader.uid),{});
await blocked.commit();
await checkOpening(6);
await checkHead(direct,true);
await checkHead(sample.thread);
const shadow=db.doc('beta2Threads/'+sample.thread+'/messages/00000000000000-hidden');
await shadow.create({uid:people[0],createdAt:Date.now(),text:'hidden'});
await checkHead(sample.thread);
await shadow.delete();
const hidden=Array.from({length:20},(_,i)=>db.doc('beta2Threads/'+sample.thread+'/messages/00000000000000-hidden-'+i));
const mask=db.batch();
for(const ref of hidden)mask.create(ref,{uid:people[0],createdAt:Date.now(),text:'hidden'});
await mask.commit();
await checkHead(sample.thread);
const unmask=db.batch();
for(const ref of hidden)unmask.delete(ref);
await unmask.commit();
await checkShortcut();
const group=await call(reader.token,'inbox/'+sample.thread);
const board=await call(reader.token,'community?groupId='+sample.thread);
const log=await call(reader.token,'inbox/'+sample.thread+'/messages');
const handles=people.slice(4).map(id=>sample.docs.get('beta2Accounts/'+id).handle).sort();
assert.deepEqual(group.members.filter(x=>x.handle!=='linh-an').map(x=>x.handle).sort(),handles);
assert.deepEqual(board.items.map(x=>x.author.handle).sort(),handles);
assert.deepEqual(log.items.map(x=>x.sender.handle).sort(),handles);
assert.deepEqual((await call(reader.token,'community?handle=mai-an')).items,[]);
assert.equal((await call(writer.token,'community?handle=mai-an')).items.length,10);
for(const path of ['inbox/'+direct,'inbox/'+direct+'/messages']){
 const response=await api.request('/v1/'+path,{headers:{authorization:'Bearer '+reader.token}});
 assert.equal(response.status,404);
}
await db.doc('beta2Accounts/'+reader.uid+'/threads/'+direct).update({box:'main'});
await checkShortcut();
assert.equal((await call(reader.token,'inbox?box=main&openThread='+direct)).opening,undefined);
await db.doc('beta2Threads/'+sample.thread).update({people:people.slice(1)});
await checkShortcut();
await checkHead(sample.thread,true);
assert.equal((await call(reader.token,'inbox?box=main&openThread='+sample.thread)).opening,undefined);
console.log('PASS scoped hearts, both block directions, disabled and disabling authors and direct thread denial');

if(process.argv.includes('--forward-cost')){
  // Reuse only the local fixture. Keep the two blocks and two inactive
  // participants above so delivery eligibility is tested alongside cost.
  const room='beta2Threads/'+sample.thread;
  const group=db.doc(room);
  await group.update({people:[reader.uid,...people]});
  await db.doc('beta2Accounts/'+writer.uid+'/blocks/'+reader.uid).delete();
  const second=key();
  await db.doc('beta2Threads/'+second).create({people:[reader.uid,...people],tripId:key(),startedBy:reader.uid});
  const reference={type:'post',id:sample.posts[4]};
  const prior=process.argv.includes('--prior-forward');
  // Client stream calls and explicit document references, not billable reads.
  const limits={
    text:[prior?13:3,34],public:[prior?5:4,39],group:[prior?6:5,36],
    'other-group':prior?[6,35]:[5,8],removed:[6,11],direct:[8,15],
  };
  async function measure(name,thread,attachment,expected=200){
    const body={text:attachment?'':'Hẹn cả nhóm lúc 8 giờ',operationId:key(),messageId:key(),attachment};
    const path='/v1/inbox/'+thread+'/messages';
    const send=()=>api.request(path,{method:'POST',headers:{authorization:'Bearer '+reader.token,
      'content-type':'application/json'},body:JSON.stringify(body)});
    calls=docs=0;
    const result=await send();
    const counts=[calls,docs];
    assert.equal(result.status,expected);
    console.log('READS delivery',name,...counts);
    assert(counts.every((count,i)=>count>0&&count<=limits[name][i]),'Exceeded '+name+' read budget');
    if(expected===200){
      const {id}=await result.json();
      const again=await send();
      assert.equal(again.status,200);
      assert.equal((await again.json()).id,id);
      return id;
    }
    assert.equal((await result.json()).code,'recipient-unavailable');
  }
  await measure('text',sample.thread,null);
  await measure('public',sample.thread,{type:'post',id:'test-2'});
  const latest=await measure('group',sample.thread,reference);
  for(const [index,uid] of people.entries()){
    const notices=await db.collection('beta2Accounts/'+uid+'/notifications').get();
    assert.deepEqual(notices.docs.map(doc=>doc.data().latest),index<4?[]:[latest]);
  }
  await measure('other-group',second,reference,404);
  await measure('removed',direct,reference,404);
  await group.update({people:[reader.uid,writer.uid,...people]});
  await measure('direct',direct,reference);
  console.log('PASS delivery receipts, both blocks, inactive recipients, group boundaries',prior?'prior':'current');
}
