// Synthetic accounts on a fresh local emulator only. Persist aggregate counts.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';
import {watchRequests} from './check-m5-usage.mjs';

assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
assert(usesFirebaseEmulators());
const {db}=getFirebaseAdmin();
assert(!(await db.doc('beta2Demo/seed').get()).exists);
const seed=execFileSync(process.execPath,['--experimental-strip-types','scripts/seed-beta2-demo.mjs'],
  {encoding:'utf8',env:{...process.env,TRIPMATE_UX_TEN:'1'}});
const {accounts,password}=JSON.parse(seed.slice(seed.indexOf('{')));
const login=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',
  {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:accounts[6],password,returnSecureToken:true})});
assert(login.ok);
const {idToken,localId}=await login.json();
const actor={headers:{authorization:'Bearer '+idToken}};
const account=db.doc('beta2Accounts/'+localId);
const links=account.collection('following');
const author='beta2-demo-companion';
const relation=links.doc(author);
const fixture=db.batch();
const prefix='0000000000-feed-';
const expected=[];
const key=i=>prefix+String(i).padStart(3,'0');
for(let i=0;i<100;i++){
  const k=i%10;
  fixture.create(db.doc('beta2Posts/'+key(i)),{
    uid:k===0?'beta2-demo-viewer':author,createdAt:100000-i,
    kind:'status',placeIds:['da-lat'],body:'Lịch cuối tuần '+i,mediaIds:[],
    visibility:k===1||k===3?'private':k===4?'followers':'public',withdrawn:k===2,
    ...(k===3&&{groupId:'demo-group'}),
  });
  if(k>3&&i!==5)expected.push(key(i));
}
fixture.create(account.collection('hiddenPosts').doc(key(5)),{at:123});
await fixture.commit();
const {createAuthority}=await import('../services/api/index.ts');
const app=createAuthority();
const stats=watchRequests(db,app);
const measure=(name,suffix='')=>stats.measure(actor,name,'community?mode=following'+suffix);
const summary=[];
const baseline=process.argv.includes('--baseline');
if (baseline) process.env.TRIPMATE_BOUNDED_FOLLOWING='off';
else delete process.env.TRIPMATE_BOUNDED_FOLLOWING;
try{
  let count=0;
  for(const n of [0,1,30,31,60,61,300,1200]){
    while(count<n){
      const batch=db.batch();
      const end=Math.min(count+300,n);
      for(;count<end;count++)batch.create(count?links.doc('a-'+String(count).padStart(5,'0')):relation,{since:100});
      await batch.commit();
    }
    const pages=[],seen=[];
    let cursor=null;
    for(let i=0;i<9;i++){
      const result=await measure(n+'-page-'+i,cursor?'&cursor='+cursor:'');
      const subset=result.items.map(post=>post.id).filter(id=>id.startsWith(prefix));
      seen.push(...subset);
      pages.push(subset.length);
      assert(result.items.length<=20);
      assert(!cursor||!result.nextCursor||result.nextCursor>cursor);
      cursor=result.nextCursor;
      if(!cursor||!cursor.startsWith(prefix))break;
    }
    assert.deepEqual(seen,n?expected:[]);
    summary.push({relations:n,pages,visible:seen.length});
    if(!baseline && n>60){
      for(const row of stats.rows.filter(r=>r.name.startsWith(n+'-page-'))){
        assert.ok(row.queries<=3 && row.results<=61+20+1,JSON.stringify(row));
      }
    }
  }
  if(!baseline && process.argv.includes('--timing')){
    // Compare both strategies on the same warm emulator. Alternate order,
    // consume the entire response and store only anonymous timing samples.
    const samples={bounded:[],legacy:[]};
    try{
      for(let round=0;round<=10;round++){
        let reference;
        for(const strategy of round%2?['legacy','bounded']:['bounded','legacy']){
          if(strategy==='legacy')process.env.TRIPMATE_BOUNDED_FOLLOWING='off';
          else delete process.env.TRIPMATE_BOUNDED_FOLLOWING;
          const start=performance.now();
          const response=await app.request('/v1/community?mode=following',actor);
          const page=await response.json();
          const elapsed=performance.now()-start;
          assert.equal(response.status,200);
          const ids=page.items.map(post=>post.id);
          assert.ok(ids.length>0);
          if(reference)assert.deepEqual(ids,reference);
          reference=ids;
          if(round)samples[strategy].push(Math.round(elapsed*10)/10);
        }
      }
    }finally{delete process.env.TRIPMATE_BOUNDED_FOLLOWING}
    await mkdir('.local/m5-following',{recursive:true});
    await writeFile('.local/m5-following/warm-ms.json',JSON.stringify(samples,null,2)+'\n');
  }
  for(const suffix of ['&placeId=da-lat','&handle=demo-companion']){
    const page=await measure(suffix.includes('placeId')?'place':'profile',suffix);
    assert(page.items.some(p=>p.id===key(5))); // Hidden only on the personal timeline.
    assert(page.items.every(p=>p.author.handle==='demo-companion'&&p.visibility!=='private'));
  }
  const full=await measure('restore','&restore=4');
  assert.deepEqual(full.items.map(p=>p.id),expected.slice(0,full.items.length));
  if(!baseline){assert.equal(full.restoredPages,4);assert.deepEqual(full.items.map(p=>p.id),expected)}
  await account.collection('blocks').doc(author).create({since:100});
  assert.equal((await measure('blocked')).items.length,0);
  await account.collection('blocks').doc(author).delete();
  await relation.delete();
  assert.equal((await measure('unfollowed')).items.length,0);
  assert.equal((await measure('unfollowed-profile','&handle=demo-companion')).items.length,0);
  await relation.create({since:200});
  assert.equal((await measure('again')).items[0].id,expected[0]);
  // Four unrelated windows no longer cost the reader four empty pages.
  // A relationship change between requests must still take effect.
  const sparse=db.batch(),sample=(await db.doc('beta2Posts/'+key(0)).get()).data();
  for(let i=0;i<80;i++)sparse.create(db.doc('beta2Posts/0000000000-blank-'+String(i).padStart(2,'0')),sample);
  await sparse.commit();
  const page=await measure('sparse-first');
  const sparseSizes=[page.items.length];
  const after=page.nextCursor;
  assert(after);
  assert.equal(page.items[0]?.id,expected[0]);
  if(!baseline){
    assert.equal(after,key(19));
    assert.deepEqual(page.items.map(p=>p.id),expected.filter(id=>id<=after));
    const restored=await measure('sparse-restore','&restore=4');
    assert.equal(restored.restoredPages,undefined);
    assert.equal(restored.nextCursor,after);
    const next=await measure('sparse-next','&cursor='+after);
    assert.deepEqual(next.items.map(p=>p.id),expected.filter(id=>id>after&&id<=key(39)));
  }
  await relation.delete();
  assert.equal((await measure('mid-page-unfollow','&cursor='+after)).items.length,0);
  // Hidden or ineligible rows must advance the raw cursor without a lookup
  // for each of their (distinct) authors, even with a large following list.
  const privateRows=db.batch();
  for(let i=0;i<20;i++)privateRows.create(db.doc('beta2Posts/0000000000-aaa-'+String(i).padStart(2,'0')),
    {...sample,uid:'a-'+String(i+1).padStart(5,'0'),visibility:'private'});
  await privateRows.commit();
  const denied=await measure('all-private');
  assert.deepEqual(denied.items,[]);
  assert.equal(denied.nextCursor,baseline?'0000000000-aaa-19':'0000000000-blank-79');
  if(!baseline){
    assert.equal(stats.rows.at(-1).queries,3);
    await relation.create({since:300});
    assert.equal((await measure('resume-after-limit','&cursor='+denied.nextCursor)).items[0].id,expected[0]);
  }
  await mkdir('.local/m5-following',{recursive:true});
  await writeFile('.local/m5-following/'+(baseline?'before':'after')+'.json',JSON.stringify({summary,sparseSizes,rpc:stats.rows},null,2)+'\n');
  if(!baseline)for(const row of stats.rows){
    assert(row.results<200&&row.queries<=6,JSON.stringify(row));
  }
}finally{stats.restore()}
