import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {call} from '../m6-pilot.mjs';
import {key,ownerOf} from './trip-fixture.mjs';

// A03. The two authors publish within one second. A third, interleaved
// author is visible in For You but must never appear in Following.
export async function checkFollowing({p,record,shot,baseURL},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  assert.ok(usesFirebaseEmulators());
  const {db,app}=getFirebaseAdmin();
  assert.equal(app.options.projectId,'demo-tripmate-foundation');
  const reader=await ownerOf(p);
  const handles=['demo-ux4','demo-ux5','demo-ux6'];
  const profile=name=>'/v1/profiles/'+name;
  const following=async name=>(await call(reader,profile(name))).following;
  const change=async(name,enabled)=>{
    await call(reader,profile(name)+'/follow',{enabled},'PUT');
    assert.equal(await following(name),enabled);
  };
  const initial=await Promise.all(handles.map(following));
  for(const value of initial)assert.equal(typeof value,'boolean');
  const prefix='0000000000000-'+key()+'-';
  const ids=[],refs=[];
  const now=Date.now();
  const batch=db.batch();
  for(let i=0;i<16;i++){
    const index=i===3 || i===10?2:i%2;
    const id=prefix+String(i).padStart(2,'0');
    const ref=db.doc('beta2Posts/'+id);
    batch.create(ref,{uid:'beta2-'+handles[index],createdAt:now-i*10,kind:'status',
      visibility:index===2 || i%4<2?'public':'followers',placeIds:[],mediaIds:[],guideId:null,
      body:'[QA] Nhật ký Đà Lạt · '+(i+1)});
    refs.push(ref);
    ids.push({id,index});
  }
  await batch.commit();
  const selected=p.locator('.tm-feed-page[data-following=true]');
  const source=name=>p.getByRole('group',{name:'Nguồn bài viết'}).getByRole('button',{name,exact:true});
  const cards=p.locator('.tm-feed .tm-post[data-feed-id]');
  const entry=id=>p.locator('.tm-feed .tm-post[data-feed-id="'+id+'"]');
  const verify=async active=>{
    const wanted=ids.filter(row=>active.includes(row.index)).map(row=>row.id);
    await selected.waitFor();
    await entry(wanted.at(-1)).waitFor();
    assert.equal(await source('Đang theo dõi').getAttribute('aria-pressed'),'true');
    assert.equal(new URL(p.url()).searchParams.get('feed'),'following');
    const visible=await cards.evaluateAll(nodes=>nodes.map(row=>({
      id:row.dataset.feedId,link:row.querySelector('.tm-post-identity a')?.getAttribute('href'),
    })));
    assert.deepEqual(visible.filter(r=>r.id.startsWith(prefix)).map(row=>row.id),wanted);
    const live=await call(reader,'/v1/community?mode=following');
    assert.deepEqual(live.items.filter(row=>row.id.startsWith(prefix)).map(row=>row.id),wanted);
    const authors=new Set(visible.map(r=>r.link?.slice(3)));
    for(const author of authors)assert.equal(await following(author),true,'Unfollowed byline leaked into Following');
    assert.ok(!authors.has(handles[2]));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    return wanted;
  };
  try{
    for(const [index,name] of handles.entries())if(initial[index]!== (index<2))await change(name,index<2);
    await p.goto('/community?feed=following');
    const both=await verify([0,1]);
    const anchor=entry(both[8]);
    await anchor.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const before=(await anchor.boundingBox()).y;
    assert.ok(await p.evaluate(()=>window.scrollY>300));
    await shot(p,'dalat-following-before-'+width);
    // Keyboard focus must not itself scroll to the tab bar before the
    // outgoing view records its anchor. Use the real Enter activation.
    await source('Dành cho bạn').evaluate(node=>node.focus({preventScroll:true}));
    await p.keyboard.press('Enter');
    await p.waitForURL(url=>url.searchParams.get('feed')==='for-you');
    await entry(ids[3].id).waitFor();
    await source('Đang theo dõi').click();
    await p.waitForURL(url=>url.searchParams.get('feed')==='following');
    assert.deepEqual(await verify([0,1]),both);
    await p.waitForFunction(({id,before})=>{
      const row=document.querySelector('.tm-feed .tm-post[data-feed-id="'+id+'"]');
      return row && Math.abs(row.getBoundingClientRect().top-before)<=8;
    },{id:both[8],before},{timeout:5000});
    const shift=Math.abs((await anchor.boundingBox()).y-before);
    assert.ok(shift<=8);
    await shot(p,'dalat-following-after-'+width);
    await change(handles[0],false);
    await p.reload();
    const remaining=await verify([1]);
    await record({id:'A03',width,followedAuthors:2,eligible:both.length,afterUnfollow:remaining.length,
      outsiderVisibleInForYou:true,outsiderInFollowing:false,filterRestored:true,shiftPx:Math.round(shift)});
  }catch(error){
    await shot(p,'dalat-following-failure-'+width).catch(()=>{});
    throw error;
  }finally{
    const cleanup=db.batch();
    for(const ref of refs)cleanup.delete(ref);
    await cleanup.commit();
    for(const [index,name] of handles.entries())if(await following(name)!==initial[index])await change(name,initial[index]);
  }
}
