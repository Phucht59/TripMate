import assert from 'node:assert/strict';

// Called only by check-read-cost in the demo emulators. Count the references
// in BatchGetDocuments separately from rows returned by the index query.
export async function checkNoticeReads({api,db,writer,reader,direct,call,measure}){
  const notices=db.collection('beta2Accounts/'+reader.uid+'/notifications');
  const seed=db.batch();
  const prior=await notices.get();
  for(const doc of prior.docs)seed.delete(doc.ref);
  const id=i=>'cost'+String(i).padStart(2,'0');
  for(let i=0;i<32;i++){
    const targetId='notice-post-'+i;
    seed.create(db.doc('beta2Posts/'+targetId),{uid:writer.uid,visibility:'public',withdrawn:false});
    seed.create(notices.doc(id(i)),{targetId,createdAt:1000-i,type:'mention',read:false});
  }
  await seed.commit();
  const read=async(blocked=false)=>{
    const path='notifications?mode=unread';
    const first=await call(reader.token,path);
    assert(first.nextCursor);
    const second=await call(reader.token,path+'&cursor='+first.nextCursor);
    assert.equal(second.nextCursor,null);
    const items=[...first.items,...second.items];
    assert.equal(items.length,32);
    for(const [i,row] of items.entries()){
      assert.equal(row.id,id(i));
      assert.equal(row.href,blocked?null:'/posts/notice-post-'+i);
      assert.equal(row.label.includes('Mai An'),!blocked);
    }
  };
  await read();
  const samples=[];
  for(let i=0;i<5;i++){
    const {docs,calls,ms}=await measure(read);
    samples.push(ms);
    console.log('NOTICE pair',docs,calls,ms);
    if(!process.argv.includes('--baseline'))assert(docs<=44&&calls<=12);
  }
  console.log('NOTICE sorted ms',samples.sort((a,b)=>a-b));
  for(const [a,b] of [[writer,reader],[reader,writer]]){
    const block=db.doc('beta2Accounts/'+a.uid+'/blocks/'+b.uid);
    await block.set({});
    const {docs,calls}=await measure(()=>read(true));
    console.log('NOTICE denied',docs,calls);
    await block.delete();
  }
  // Arrival order has no relation to the hashes used as document IDs.
  // Cross the page boundary with a tie, then move its anchor to the front.
  for(const mode of ['unread','all']){
    const path='notifications?mode='+mode;
    const reset=db.batch();
    for(let i=0;i<32;i++)reset.update(notices.doc(id(i)),{createdAt:2000+Math.floor(i/5),read:false});
    await reset.commit();
    const first=await call(reader.token,path);
    const expected=Array.from({length:32},(_,i)=>id(31-i));
    assert.equal(first.items[0].id,expected[0],'newest notice must appear first');
    assert.deepEqual(first.items.map(row=>row.id),expected.slice(0,20));
    await notices.doc(expected[19]).update({createdAt:3000,read:true});
    const tail=await call(reader.token,path+'&cursor='+first.nextCursor);
    assert.deepEqual(tail.items.map(row=>row.id),expected.slice(20));
    assert.equal(tail.nextCursor,null);
    assert.equal((await call(reader.token,path)).items[0].id,mode==='all'?expected[19]:expected[0]);
  }
  const restore=db.batch();
  for(let i=0;i<32;i++)restore.update(notices.doc(id(i)),{createdAt:1000-i,read:false});
  await restore.commit();
  const legacy=await call(reader.token,'notifications?mode=all&cursor='+id(19));
  assert.deepEqual(legacy.items.map(row=>row.id),Array.from({length:12},(_,i)=>id(i+20)));
  console.log('PASS notice chronology, timestamp ties, changed anchor, unread and legacy cursor');
  const mixed=db.batch();
  const root=db.doc('beta2Trips/notice-trip');
  mixed.create(root,{state:'OPEN',ownerUid:writer.uid,title:'Bên sông'});
  mixed.create(db.doc('beta2Invites/notice-invite'),{state:'pending',recipient:reader.uid,
    issuer:writer.uid,tripId:root.id,expiresAt:Date.now()+60000});
  mixed.create(db.doc('beta2Guides/notice-guide'),{ownerUid:reader.uid,withdrawn:false});
  for(const [i,type,targetId] of [[0,'message',direct],[1,'invite','notice-invite'],[2,'guide','notice-guide']]){
    mixed.update(notices.doc(id(i)),{type,targetId,count:2});
  }
  await mixed.commit();
  const links=async()=> (await call(reader.token,'notifications?mode=all')).items.slice(0,5).map(row=>row.href);
  assert.deepEqual(await links(),['/inbox/'+direct,'/invites/notice-invite','/guides/notice-guide','/posts/notice-post-3','/posts/notice-post-4']);
  // A new copy can replace a guide notice without changing its millisecond.
  const guide=notices.doc(id(2));
  const findGuide=async()=> (await call(reader.token,'notifications?mode=all')).items.find(row=>row.id===guide.id);
  const mark=async(token,version)=>api.request('/v1/notifications/'+guide.id+'/read'+(version?'?version='+version:''),{
    method:'PUT',headers:{authorization:'Bearer '+token},
  });
  const old=await findGuide();
  await guide.update({count:3});
  const latest=await findGuide();
  assert.equal(old.createdAt,latest.createdAt);
  assert.notEqual(old.version,latest.version);
  assert.equal((await mark(writer.token,latest.version)).status,404);
  assert.equal((await mark(reader.token,'invalid')).status,422);
  const stale=await mark(reader.token,old.version);
  assert.equal(stale.status,409);
  assert.equal((await stale.json()).code,'notice-changed');
  assert.deepEqual(await findGuide(),latest);
  const responses=await Promise.all([mark(reader.token,latest.version),mark(reader.token,latest.version)]);
  assert.deepEqual(responses.map(result=>result.status),[200,200]);
  assert.equal((await findGuide()).read,true);
  await guide.update({count:4,read:false});
  assert.equal((await mark(reader.token,latest.version)).status,409);
  assert.equal((await findGuide()).read,false);
  assert.equal((await mark(reader.token)).status,200);
  assert.equal((await findGuide()).read,true);
  console.log('PASS same-time replacement, ownership, concurrent retry, new copy and legacy acknowledgement');
  const change=db.batch();
  change.update(db.doc('beta2Invites/notice-invite'),{expiresAt:1});
  change.update(db.doc('beta2Guides/notice-guide'),{withdrawn:true});
  change.update(db.doc('beta2Posts/notice-post-3'),{withdrawn:true});
  change.update(db.doc('beta2Posts/notice-post-4'),{visibility:'followers'});
  await change.commit();
  assert.deepEqual(await links(),['/inbox/'+direct,null,null,null,null]);
  await db.doc('members/'+writer.uid).update({enabled:false});
  assert((await call(reader.token,'notifications?mode=all')).items.every(row=>row.href===null));
  await db.doc('members/'+writer.uid).update({enabled:true});
  const cleanup=db.batch();
  for(let i=0;i<32;i++){
    cleanup.delete(notices.doc(id(i)));
    cleanup.delete(db.doc('beta2Posts/notice-post-'+i));
  }
  for(const doc of prior.docs)cleanup.set(doc.ref,doc.data());
  for(const ref of [root,db.doc('beta2Guides/notice-guide'),db.doc('beta2Invites/notice-invite')])cleanup.delete(ref);
  await cleanup.commit();
  console.log('PASS notice links, blocks, disabled author, private audience, retired guide and invitation');
}
