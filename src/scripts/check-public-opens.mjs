// Use a fresh Auth + Firestore emulator pair per variant. Never read an object store.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {registerHooks} from 'node:module';
import {setTimeout as delay} from 'node:timers/promises';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';

assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
const priorDiscussion=process.argv.includes('--prior-discussion');
const discussion=priorDiscussion||process.argv.includes('--discussion');
const before=process.argv.includes('--before');
const lag=process.argv.includes('--lag')?40:0;
let replaced=false;
const serial=process.argv.includes('--serial-media');
const priorOpening=process.argv.includes('--prior-opening');
const prior=process.argv.includes('--prior-attachment');
if(before||prior||serial||priorOpening||priorDiscussion){
  const base=priorDiscussion?'e016790:src/services/api/':priorOpening?'0e6609b:src/services/api/':serial?'943b26c:src/services/api/':prior?'0b61902:src/services/api/':'3c5b4f9:src/services/api/';
  const sources=new Map(['index.ts','src/community.ts'].map(file=>[
    '/services/api/'+file,execFileSync('git',['show',base+file],{encoding:'utf8'}),
  ]));
  registerHooks({load(url,context,next){
    for(const [path,source] of sources){
      if(!url.endsWith(path))continue;
      sources.delete(path);
      replaced=sources.size===0;
      return {format:'module-typescript',source,shortCircuit:true};
    }
    return next(url,context);
  }});
}
const {createAuthority}=await import('../services/api/index.ts');
assert.equal(replaced,before||prior||serial||priorOpening||priorDiscussion);
const {auth,db}=getFirebaseAdmin();
const api=createAuthority({publicBrowsing:true});
const password=crypto.randomUUID(),email=crypto.randomUUID()+'@example.test';
const {uid}=await auth.createUser({email,password,emailVerified:true});
const login=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local',{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),
});
const {idToken}=await login.json();
assert(idToken);
const viewer={authorization:'Bearer '+idToken};
const writer='photo-author';
for(const who of [uid,writer]){
  await db.doc('members/'+who).create({enabled:true,status:'active'});
  await db.doc('beta2Accounts/'+who).create({handle:who===uid?'reader':'mai-an',displayName:'QA',tastes:[]});
}
let refs=[],batches=0;
const read=db.getAll.bind(db);
db.getAll=async(...docs)=>{
  batches++;
  refs.push(...docs.map(doc=>doc.path));
  if(lag)await delay(lag);
  return read(...docs);
};
if(discussion){
  for(const group of [false,true]){
    const id=group?'thread-circle':'thread-follow';
    const path='/v1/posts/'+id;
    const post=db.doc('beta2Posts/'+id);
    const gate=db.doc(group?'beta2Threads/'+id:'beta2Accounts/'+uid+'/following/'+writer);
    const grant=()=>gate.set(group?{people:[uid,writer],tripId:'qa-trip'}:{enabled:true});
    await grant();
    await post.create({uid:writer,body:'QA',kind:'status',withdrawn:false,mediaIds:[],
      placeIds:[],guideId:null,createdAt:Date.now(),heartCount:0,
      ...(group?{visibility:'private',groupId:id}:{visibility:'followers'})});
    // Ten real rows. Half by the caller, whose member document but not
    // profile is already present. Keep query results separate from getAll.
    const seed=db.batch();
    const repliesInOrder=Array.from({length:10},(_,i)=>{
      const ref=post.collection('comments').doc('reply-'+i);
      seed.create(ref,{uid:i%2?uid:writer,body:'Comment '+i,placeIds:[],createdAt:Date.now()-i});
      return ref;
    });
    await seed.commit();
    const get=async (replies,status=200,headers=viewer)=>{
      refs=[];batches=0;
      const start=performance.now();
      const response=await api.request(path+(replies?'/comments':''),{headers});
      const result=await response.json();
      const elapsed=Math.round(performance.now()-start);
      assert.equal(response.status,status);
      assert.match(response.headers.get('cache-control'),/no-store/);
      if(status===200){
        if(replies)assert.deepEqual(result.items.map(row=>[row.id,row.body,row.author.handle]),
          repliesInOrder.map((ref,i)=>[ref.id,'Comment '+i,i%2?'reader':'mai-an']));
        else assert.equal(result.id,id);
      }else assert.deepEqual(Object.keys(result).sort(),['code','requestId']);
      assert.equal(new Set(refs).size,refs.length);
      assert(!refs.some(ref=>ref.startsWith('beta2Media/')));
      return [batches,refs.length,elapsed];
    };
    assert.deepEqual((await get(false)).slice(0,2),[3,7]);
    for(const replies of [false,true]){
      const times=[];
      for(let i=0;i<10;i++){
        const [rounds,docs,ms]=await get(replies);
        assert.equal(rounds,(priorDiscussion?3:1)+Number(replies));
        assert.equal(docs,7+Number(replies));
        assert(refs.includes(gate.path));
        times.push(ms);
      }
      times.sort((a,b)=>a-b);
      console.log('DISCUSSION',id,replies?'comments':'post',priorDiscussion?'prior':'current',batches,refs.length,(times[4]+times[5])/2,times[8],times[9]);
    }
    const heart=db.doc('beta2Accounts/'+uid+'/hearts/'+id);
    await heart.set({enabled:true});
    await post.update({heartCount:1});
    await get(false);
    assert(refs.includes(heart.path));
    assert.deepEqual((await get(true)).slice(0,2),[priorDiscussion?4:2,8]);
    assert(!refs.includes(heart.path));
    assert.deepEqual((await get(false)).slice(0,2),[priorDiscussion?3:1,8]);
    await heart.delete();
    await post.update({heartCount:0});
    const now=Date.now;
    try{
      Date.now=()=>now()+121000;
      assert.deepEqual((await get(true)).slice(0,2),[4,8]);
    }finally{Date.now=now}
    await get(true,404,{});
    assert.equal(refs.length,1);
    await gate.delete();
    const denied=await get(true,404);
    console.log('DENIED discussion',id,...denied);
    assert.deepEqual(denied.slice(0,2),priorDiscussion?[2,3]:[1,7]);
    assert.deepEqual((await get(false,404)).slice(0,2),[2,3]);
    await grant();
    await get(false);
    for(const block of [db.doc('beta2Accounts/'+writer+'/blocks/'+uid),db.doc('beta2Accounts/'+uid+'/blocks/'+writer)]){
      await block.set({enabled:true});
      await get(true,404);
      await block.delete();
      await get(true);
    }
    await post.update(group?{groupId:'new-group'}:{uid:'new-writer'});
    await get(true,404);
    assert(refs.includes(group?'beta2Threads/new-group':'beta2Accounts/'+uid+'/following/new-writer'));
    await post.update(group?{groupId:id}:{uid:writer});
    await get(false);
    await post.update({withdrawn:true});
    await get(true,404);
    assert.deepEqual((await get(true,404)).slice(0,2),[1,2]);
    await Promise.all([gate.delete(),post.delete(),...repliesInOrder.map(ref=>ref.delete())]);
    console.log('PASS discussion scope',id);
  }
}
const fingerprint={sha256:'a'.repeat(64),bytes:1234};
for(const mode of ['guest-detail','guest-file-check','guest-photo','reader-detail']){
  const batch=db.batch(),ids=[];
  for(let i=0;i<10;i++){
    const id=mode+'-'+i;
    ids.push(id);
    batch.create(db.doc('beta2Posts/'+id),{uid:writer,body:'QA',kind:'photo',visibility:'public',
      withdrawn:false,placeIds:[],mediaIds:[id],guideId:null,createdAt:Date.now(),heartCount:0});
    batch.create(db.doc('beta2Media/'+id),{postId:id,uid:writer,...fingerprint});
  }
  await batch.commit();
  const signed=mode==='reader-detail',file=mode==='guest-file-check';
  const photo=mode==='guest-photo'||signed;
  const target=id=>'/v1/posts/'+id+(photo||file?'/media/'+id:'');
  const headers=photo?{...(signed?viewer:{}),accept:'application/vnd.tripmate.post+json'}:
    file?{accept:'application/vnd.tripmate.photo-check+json'}:{};
  const feed=await api.request('/v1/community?mode=for-you',{headers:signed?viewer:{}});
  assert.equal(feed.status,200);
  assert.deepEqual((await feed.json()).items.map(row=>row.id).sort(),ids);
  const samples=[];
  for(const id of ids){
    refs=[];batches=0;
    const start=performance.now();
    const response=await api.request(target(id),{headers});
    assert.equal(response.status,200);
    const data=await response.json();
    samples.push(Math.round(performance.now()-start));
    if(file)assert.deepEqual(data,fingerprint);
    else assert.equal(data.id,id);
    assert.equal(batches,before?2:1);
    assert.equal(refs.length,(signed?6:file?4:3)+(photo&&!before&&!prior?1:0));
    assert.equal(new Set(refs).size,refs.length);
  }
  samples.sort((a,b)=>a-b);
  console.log('PASS',before?'before':prior?'prior':'after',mode,{lag,batches,refs:refs.length,n:samples.length,
    median:(samples[4]+samples[5])/2,p90:samples[8],max:samples[9]});
  // Exercise fresh access checks after the same worker has seen every path.
  const path=target(ids[0]);
  const denied=async()=>{
    const response=await api.request(path,{headers});
    assert.equal(response.status,404);
    assert.equal(response.headers.get('server-timing'),null);
    const body=await response.json();
    assert.deepEqual(Object.keys(body).sort(),['code','requestId']);
  };
  if(signed){
    const heart='beta2Accounts/'+uid+'/hearts/'+ids[0];
    await db.doc(heart).create({enabled:true});
    await db.doc('beta2Posts/'+ids[0]).update({heartCount:1});
    assert.equal((await (await api.request(path,{headers})).json()).hearted,true);
    refs=[];
    const verify=await api.request(path,{headers:{...viewer,accept:'application/vnd.tripmate.photo-check+json'}});
    assert.deepEqual(await verify.json(),fingerprint);
    assert.equal(refs.includes(heart),before);
    console.log('PASS fingerprint after heart',before?'before':'after',refs.length);
    refs=[];
    assert.equal((await api.request('/v1/posts/'+ids[0]+'/comments',{headers:viewer})).status,200);
    assert.equal(refs.includes(heart),before);
    console.log('PASS discussion after heart',before?'before':'after',refs.length);
    refs=[];
    const opening=await api.request(path,{headers:{...viewer,accept:'application/vnd.tripmate.photo-opening+json'}});
    assert.equal((await opening.json()).post.hearted,true);
    assert.equal(refs.filter(ref=>ref===heart).length,1);
    for(const [a,b] of [[uid,writer],[writer,uid]]){
      const block=db.doc('beta2Accounts/'+a+'/blocks/'+b);
      await block.create({enabled:true});
      await denied();
      await block.delete();
      assert.equal((await api.request(path,{headers})).status,200);
    }
  }
  if(photo&&!before){
    const attachment=db.doc('beta2Media/'+ids[0]);
    for(const state of [{retiring:true},{removedAt:Date.now()},{postId:'other'}]){
      await attachment.update(state);
      if(prior)assert.equal((await api.request(path,{headers})).status,200);
      else await denied();
      await attachment.update({retiring:false,removedAt:null,postId:ids[0]});
    }
    await attachment.delete();
    if(prior)assert.equal((await api.request(path,{headers})).status,200);
    else await denied();
    console.log('ATTACHMENT',mode,prior?'accepted stale':'denied stale');
    await attachment.create({postId:ids[0],uid:writer,...fingerprint});
    assert.equal((await api.request(path,{headers})).status,200);
  }
  const author=db.doc('members/'+writer);
  await author.update({enabled:false});
  await denied();
  await author.update({enabled:true});
  await db.doc('beta2Posts/'+ids[0]).update({withdrawn:true});
  await denied();
  refs=[];
  await denied();
  if(!before)assert.equal(refs.length,signed?2:1);
  console.log('PASS fresh authorization and withdrawal',mode);
  const clear=db.batch();
  for(const id of ids){
    clear.delete(db.doc('beta2Media/'+id));
    clear.delete(db.doc('beta2Posts/'+id));
  }
  await clear.commit();
}

if(process.argv.includes('--compact')){
  assert(!before);
  const {checkFeedPhoto}=await import('./check-feed-photo.mjs');
  await checkFeedPhoto({api,db,writer,uid,viewer});
}

if(process.argv.includes('--tiles')){
  assert(!before&&!prior);
  const {checkPublicTiles}=await import('./check-public-tiles.mjs');
  let priorAccount;
  if(process.argv.includes('--account-frame')){
    assert(lag && !serial && !priorOpening);
    const source=execFileSync('git',['show','b862794:src/services/api/index.ts'],{encoding:'utf8'});
    const hooks=registerHooks({load(url,context,next){
      if(!url.endsWith('/services/api/index.ts?prior-account'))return next(url,context);
      return {format:'module-typescript',source,shortCircuit:true};
    }});
    try{
      const baseline=await import('../services/api/index.ts?prior-account');
      priorAccount=baseline.createAuthority({publicBrowsing:true});
    }finally{hooks.deregister()}
  }
  await checkPublicTiles({api,db,writer,viewer,priorAccount});
}

if(process.argv.includes('--restricted-media')){
  const {createHash}=await import('node:crypto');
  const {readFile}=await import('node:fs/promises');
  const bytes=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
  const original=globalThis.fetch;
  delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
  process.env.TRIPMATE_MEDIA_SUPABASE_URL='https://storage.example.test';
  process.env.TRIPMATE_MEDIA_SUPABASE_KEY='sb_secret_fixture';
  let downloads=0,during;
  globalThis.fetch=async(input,options)=>{
    if(new URL(String(input)).hostname!=='storage.example.test')return original(input,options);
    downloads++;
    if(during)await during();
    return new Response(bytes,{headers:{'content-type':'image/webp'}});
  };
  try{
    for(const group of [false,true]){
      const id=group?'qa-circle':'qa-follow';
      const post=db.doc('beta2Posts/'+id),asset=db.doc('beta2Media/'+id);
      const gate=db.doc(group?'beta2Threads/'+id:'beta2Accounts/'+uid+'/following/'+writer);
      const grant=()=>gate.set(group?{people:[uid,writer],tripId:'qa-trip'}:{enabled:true});
      await post.create({uid:writer,body:'QA',kind:'photo',withdrawn:false,mediaIds:[id],
        placeIds:[],guideId:null,createdAt:Date.now(),heartCount:0,
        ...(group?{visibility:'private',groupId:id}:{visibility:'followers'})});
      await asset.create({uid:writer,postId:id,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length});
      const run=async(status,headers=viewer,file=id)=>{
        const start=performance.now();
        batches=0;refs=[];downloads=0;
        const response=await api.request('/v1/posts/'+id+'/media/'+file,{headers});
        assert.equal(response.status,status);
        if(status===200)assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
        else assert.deepEqual(Object.keys(await response.json()).sort(),['code','requestId']);
        assert.equal(downloads,status===200||during?1:0);
        return [batches,refs.length,Math.round(performance.now()-start)];
      };
      const rejected=await run(404);
      const guest=await run(404,{});
      const unrelated=await run(404,viewer,'unrelated');
      assert.deepEqual(unrelated.slice(0,2),[2,3]);
      await grant();
      // Both versions see the same authorized parent before the photo.
      const parent=await api.request('/v1/posts/'+id,{headers:viewer});
      assert.equal(parent.status,200);
      assert.deepEqual((await parent.json()).mediaIds,[id]);
      if(process.argv.includes('--opening')){
        const accept='application/vnd.tripmate.photo-opening+json';
        const open=async(status=200,file=id)=>{
          batches=0;refs=[];downloads=0;
          const start=performance.now();
          const response=await api.request('/v1/posts/'+id+'/media/'+file,{headers:{...viewer,accept}});
          const data=await response.json();
          const ms=Math.round(performance.now()-start);
          assert.equal(response.status,status);
          assert.equal(downloads,0);
          assert.match(response.headers.get('cache-control'),/no-store/);
          assert.equal(new Set(refs).size,refs.length);
          if(status===200){
            assert.equal(data.post.id,id);
            assert.equal(data.mediaId,file);
            assert.deepEqual(data.photo,{sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length});
          }else assert.deepEqual(Object.keys(data).sort(),['code','requestId']);
          return {ms,rounds:batches,count:refs.length,hearted:data.post?.hearted};
        };
        const times=[];
        for(let n=0;n<10;n++){
          const {ms,rounds,count}=await open();
          assert.equal(rounds,priorOpening?2:1);
          assert.equal(count,8);
          assert(refs.includes(gate.path)&&refs.includes(asset.path));
          times.push(ms);
        }
        times.sort((a,b)=>a-b);
        console.log('OPEN',id,batches,refs.length,(times[4]+times[5])/2,times[8],times[9]);
        const bad=await open(404,'unrelated');
        assert.equal(bad.count,2);
        assert(!refs.includes('beta2Media/unrelated'));
        await gate.delete();
        const denied=await open(404);
        console.log('REVOKED opening',id,denied.rounds,denied.count);
        assert.equal(denied.count,8);
        assert.equal(denied.rounds,priorOpening?2:1);
        await grant();
        const changed=group?{groupId:'another-circle'}:{uid:'another-writer'};
        await post.update(changed);
        await open(404);
        assert(refs.includes(group?'beta2Threads/another-circle':'beta2Accounts/'+uid+'/following/another-writer'));
        await post.update(group?{groupId:id}:{uid:writer});
        const heart=db.doc('beta2Accounts/'+uid+'/hearts/'+id);
        await heart.create({enabled:true});
        await post.update({heartCount:1});
        assert.equal((await open()).hearted,true);
        assert.equal((await open()).rounds,priorOpening?2:1);
        await heart.delete();
        assert.equal((await open()).hearted,false);
        await post.update({heartCount:0});
        await open();
        for(const block of [db.doc('beta2Accounts/'+writer+'/blocks/'+uid),db.doc('beta2Accounts/'+uid+'/blocks/'+writer)]){
          await block.set({enabled:true});
          await open(404);
          await block.delete();
        }
        await asset.update({postId:'other'});
        await open(404);
        await asset.update({postId:id});
        await post.update({mediaIds:['replacement']});
        await open(404);
        assert.equal((await open(404)).count,2);
        await post.update({mediaIds:[id]});
        await open();
        const now=Date.now;
        try{
          Date.now=()=>now()+121000;
          assert.equal((await open()).rounds,2);
        }finally{Date.now=now}
        await post.update({withdrawn:true});
        const gone=await open(404);
        const again=await open(404);
        console.log('WITHDRAWN opening',id,gone.count,again.count);
        assert.equal(again.count,2);
        await post.update({withdrawn:false});
        assert.equal((await open()).rounds,2);
        console.log('PASS opening changes',id);
        if(process.argv.includes('--browser')){
          const {checkOpeningFrame}=await import('./check-opening-frame.mjs');
          const data=await (await api.request('/v1/posts/'+id,{headers:viewer})).json();
          await checkOpeningFrame({api,viewer,data,gate,grant,priorOpening});
        }
      }
      const samples=[];
      for(let n=0;n<10;n++){
        const [rounds,docs,ms]=await run(200);
        console.log('FILE',id,rounds,docs,ms);
        assert.equal(rounds,serial?4:3);
        assert.equal(docs,16);
        samples.push(ms);
      }
      samples.sort((a,b)=>a-b);
      console.log('RESTRICTED',id,(samples[4]+samples[5])/2,samples[8],samples[9]);
      console.log('DENIED',id,...rejected,'guest',...guest,'wrong',...unrelated);
      assert.deepEqual(rejected.slice(0,2),[2,3]);
      assert.equal(guest[1],1);
      assert(!refs.includes('beta2Accounts/'+uid+'/hearts/'+id));
      await gate.delete();
      const removed=await run(404);
      assert.deepEqual(removed.slice(0,2),serial?[2,3]:[1,3]);
      assert(!refs.includes(asset.path));
      console.log('DENIED after removal',id,...removed);
      await grant();
      const changed=group?{groupId:'another-circle'}:{uid:'another-writer'};
      await post.update(changed);
      await run(404);
      assert(refs.includes(group?'beta2Threads/another-circle':'beta2Accounts/'+uid+'/following/another-writer'));
      assert(!refs.includes(asset.path));
      await post.update(group?{groupId:id}:{uid:writer});
      const block=db.doc('beta2Accounts/'+writer+'/blocks/'+uid);
      for(const [change,restore] of [
        [()=>gate.delete(),grant],
        [()=>block.set({enabled:true}),()=>block.delete()],
        [()=>asset.update({removedAt:Date.now()}),()=>asset.update({removedAt:null})],
        [()=>post.update({withdrawn:true}),()=>post.update({withdrawn:false})],
      ]){
        during=change;
        await run(404);
        during=undefined;
        await run(404);
        await restore();
      }
      await run(200);
      console.log('PASS revoked',id);
      if(process.argv.includes('--opening')){
        // A separate guest observes the withdrawal before the original viewer.
        await post.update({withdrawn:true});
        await run(404,{});
        refs=[];batches=0;
        const headers={...viewer,accept:'application/vnd.tripmate.photo-opening+json'};
        const removed=await api.request('/v1/posts/'+id+'/media/'+id,{headers});
        assert.equal(removed.status,404);
        assert.equal(refs.length,2);
        assert(!refs.includes(asset.path));
        console.log('PASS withdrawal observed by guest',id,refs.length);
      }
      await Promise.all([post.delete(),asset.delete(),gate.delete()]);
    }
  }finally{globalThis.fetch=original}
}
