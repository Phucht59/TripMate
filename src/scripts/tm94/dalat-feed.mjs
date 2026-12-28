import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {call} from '../m6-pilot.mjs';
import {key,ownerOf} from './trip-fixture.mjs';

// A02/C16. Keep the API, ranking, visibility checks and rendering real.
// Only fixture setup and teardown use the local Firestore admin client.
export async function checkFeed({p,login,shot,record,baseURL},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  assert.ok(usesFirebaseEmulators());
  const {db,app}=getFirebaseAdmin();
  assert.equal(app.options.projectId,'demo-tripmate-foundation');
  const scenarios=JSON.parse(await readFile(new URL('./fixtures/companion.json',import.meta.url),'utf8'));
  const {input,expect}=scenarios.cases.find(row=>row.id==='feed-sparse');
  const owner=await ownerOf(p);
  const pool=db.collection('beta2Posts');
  const baseline=await pool.select().limit(241).get();
  assert.ok(baseline.size<=240,'Use the fresh isolated Dalat emulator fixture');
  const writers=[],published=[],temporary=[];
  const editorial=new Set(),own=new Set(),members=new Set();
  const testId=key();
  const cards=p.locator('.tm-feed .tm-post[data-feed-id]');
  const footer=p.locator('.tm-feed .tm-feed-end');
  const more=p.locator('.tm-feed .tm-result-next button[aria-disabled=false]');
  const reload=footer.locator('.tm-feed-refresh');
  const feedPath='/v1/community?mode=for-you';
  const checkSources=async(total,edited,mine,others)=>{
    const expected=total+' bài · '+edited+' từ ban biên tập · '+mine+' của bạn · '+others+' của thành viên khác';
    const sources=footer.locator('.tm-feed-sources');
    await sources.waitFor();
    assert.equal((await sources.innerText()).replace(/\s+/g,' '),expected);
  };
  const post=async(actor,body,visibility='public')=>{
    const {id}=await call(actor,'/v1/community',{
      operationId:key(),kind:'status',body:'[QA Đà Lạt] '+body,visibility,placeIds:[],mediaIds:[],guideId:null,
    });
    published.push({actor,id});
    return id;
  };
  async function setup(){
    for(const index of [1,2,3,4])writers.push(await login(index));
    for(let i=0;i<input.own;i++)own.add(await post(owner,'Ghi chú của tôi · '+(i+1)));
    const reader=(await pool.doc([...own][0]).get()).get('uid');
    assert.match(reader,/^beta2-demo-(owner|ux9)$/);
    const prepare=db.batch(),refs=[];
    function create(ref,data){prepare.create(ref,data);refs.push(ref)}
    // Scope the two scenarios to this reader without replacing, editing or
    // deleting unrelated emulator posts or any existing visibility setting.
    const hidden=db.collection('beta2Accounts/'+reader+'/hiddenPosts');
    if(baseline.size){
      const existing=await db.getAll(...baseline.docs.map(row=>hidden.doc(row.id)));
      for(const doc of existing)if(!doc.exists)create(doc.ref,{version:key(),since:Date.now()});
    }
    const editors=[0,1].map(index=>{
      const uid='tm-ed-v1-'+key();
      create(db.doc('members/'+uid),{enabled:true});
      create(db.doc('beta2Accounts/'+uid),{handle:'qa-ed-'+index+'-'+testId,displayName:'Biên tập Đà Lạt '+(index+1)});
      return uid;
    });
    for(let i=0;i<input.editorial;i++){
      const createdAt=Date.now()-60000*(i+1);
      const ref=pool.doc((9999999999999-createdAt)+'-'+testId+'-'+i);
      editorial.add(ref.id);
      create(ref,{kind:'status',visibility:'public',uid:editors[i%editors.length],createdAt,
        body:'[QA] Bản tin biên tập Đà Lạt · '+(i+1),mediaIds:[],guideId:null,
        placeIds:i<input.accessibleEditorialAtPlace?['da-lat']:[]});
    }
    await prepare.commit();
    temporary.push(...refs);
    const privateId=await post(writers[0],'Bài riêng của bạn đồng hành','private');
    await call(owner,'/v1/posts/'+privateId,undefined,'GET',404);
    await p.bringToFront();
  }
  async function loadAll(){
    // Explicitly page through the raw windows, including any partially
    // visible window. Never assume that page size equals visible supply.
    for(let page=0;page<20;page++){
      await more.or(footer).first().waitFor();
      if(await footer.isVisible())return;
      const [reply]=await Promise.all([
        p.waitForResponse(r=>r.url().startsWith(baseURL+feedPath+'&') &&
          new URL(r.url()).searchParams.has('cursor') && r.request().method()==='GET'),
        more.click(),
      ]);
      assert.equal(reply.status(),200);
      await reply.finished();
    }
    assert.fail('Feed never reached its end');
  }
  async function snapshot(expected){
    await loadAll();
    await footer.getByText('Bạn đã xem hết bài viết',{exact:true}).waitFor();
    const rows=await cards.evaluateAll(nodes=>nodes.map(node=>({
      id:node.dataset.feedId,author:node.querySelector('.tm-post-identity a[href^="/u/"]')?.getAttribute('href'),
      badge:node.querySelector('.tm-editorial-note')?.innerText,
    })));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    const ids=rows.map(row=>row.id);
    assert.equal(ids.length,new Set(ids).size,'Duplicate feed id');
    assert.deepEqual(new Set(ids),expected,'Unexpected, omitted, private or hidden post');
    for(const row of rows){
      assert.ok(row.author);
      assert.equal(row.badge,editorial.has(row.id)?'Biên tập':undefined);
    }
    const count=group=>rows.filter(row=>group.has(row.id)).length;
    const authors=list=>new Set(list.map(row=>row.author)).size;
    const stats={visible:ids.length,editorial:count(editorial),own:count(own),otherMembers:count(members),
      authors:authors(rows),memberAuthors:authors(rows.filter(row=>members.has(row.id))),
      firstTenAuthors:authors(rows.slice(0,10)),duplicates:ids.length-new Set(ids).size,
      editorialPercentOneDecimal:Math.round(count(editorial)*1000/ids.length)/10};
    await checkSources(stats.visible,stats.editorial,stats.own,stats.otherMembers);
    return {ids,stats};
  }
  const settle=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  async function refresh(changed){
    await reload.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await settle();
    const top=await p.evaluate(()=>window.scrollY);
    assert.ok(top>0);
    const [reply]=await Promise.all([
      p.waitForResponse(r=>r.url()===baseURL+feedPath && r.request().method()==='GET'),
      reload.click(),
    ]);
    assert.equal(reply.status(),200);
    const notice=p.locator('.tm-feed-update[data-state='+(changed?'changed':'current')+']');
    await notice.waitFor();
    assert.equal(await notice.innerText(),changed?'Đã tải bài mới':'Chưa có bài mới');
    if(changed)await p.waitForFunction(()=>window.scrollY<=2);
    await settle();
    const shift=Math.abs((await p.evaluate(()=>window.scrollY))-top);
    if(!changed)assert.ok(shift<=4,'An unchanged refresh moved the reader by '+shift+'px');
    return Math.round(shift);
  }
  async function returnToPost(id){
    const card=p.locator('.tm-feed .tm-post[data-feed-id="'+id+'"]');
    const trigger=card.locator('.tm-post-actions a[href="/posts/'+id+'"]').first();
    await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await settle();
    const y=(await trigger.boundingBox()).y;
    await trigger.click();
    await p.waitForURL(url=>url.pathname==='/posts/'+id);
    await p.locator('.tm-post-content').first().waitFor();
    await p.goBack();
    await p.waitForURL(url=>url.pathname==='/community');
    await trigger.waitFor();
    await p.waitForFunction(({id,y})=>{
      const node=document.querySelector('.tm-feed .tm-post[data-feed-id="'+id+'"] .tm-post-actions a[href="/posts/'+id+'"]');
      return node && Math.abs(node.getBoundingClientRect().top-y)<=8;
    },{id,y},{timeout:5500});
    await settle();
    const shift=Math.abs((await trigger.boundingBox()).y-y);
    assert.ok(shift<=8,'Back shifted the discussion action by '+shift+'px');
    return Math.round(shift);
  }
  let hidden;
  try{
    await setup();
    await p.goto('/community');
    const allowed=new Set([...own,...editorial]);
    const initial=await snapshot(allowed);
    assert.equal(initial.stats.editorial,input.editorial);
    assert.equal(initial.stats.own,input.own);
    assert.equal(initial.stats.otherMembers,input.otherMember);
    assert.equal(initial.stats.editorialPercentOneDecimal,expect.editorialPercentOneDecimal);
    const sparseShift=await refresh(false);
    const sparse=await snapshot(allowed);
    assert.deepEqual(sparse.ids,initial.ids);
    await shot(p,'dalat-feed-sparse-'+width);
    const sparseReturn=await returnToPost(initial.ids[28]);
    await record({id:'C16',scope:'sparse',width,before:initial.stats,after:sparse.stats,
      different:0,endShiftPx:sparseShift,returnShiftPx:sparseReturn});

    const hideId=sparse.ids.find(id=>editorial.has(id));
    const card=p.locator('.tm-feed .tm-post[data-feed-id="'+hideId+'"]');
    await card.getByLabel('Tùy chọn bài viết',{exact:true}).click();
    const [hide]=await Promise.all([
      p.waitForResponse(r=>r.url()===baseURL+'/v1/posts/'+hideId+'/hidden' && r.request().method()==='PUT'),
      card.getByText(/Không quan tâm|Ẩn khỏi bảng tin của tôi/).first().click(),
    ]);
    assert.equal(hide.status(),200);
    hidden={id:hideId,version:hide.request().postDataJSON().operationId};
    await p.locator('.tm-hidden-feed[data-feed-id="'+hideId+'"]').waitFor();
    allowed.delete(hideId);
    await checkSources(allowed.size,input.editorial-1,input.own,0);
    await p.goto('/community');
    const prior=await snapshot(allowed);
    for(const [index,writer] of writers.entries()){
      const id=await post(writer,'Câu hỏi đi Đà Lạt của thành viên '+(index+1));
      members.add(id);
      allowed.add(id);
    }
    await refresh(true);
    await cards.first().waitFor();
    await shot(p,'dalat-feed-diverse-'+width);
    const rich=await snapshot(allowed);
    const added=rich.ids.filter(id=>!prior.ids.includes(id));
    assert.deepEqual(new Set(added),members);
    assert.equal(rich.stats.memberAuthors,writers.length);
    assert.equal(rich.stats.authors,prior.stats.authors+writers.length);
    assert.equal(rich.stats.otherMembers,writers.length);
    assert.equal(rich.ids.includes(hideId),false);
    const richShift=await refresh(false);
    const unchanged=await snapshot(allowed);
    assert.deepEqual(unchanged.ids,rich.ids);
    const richReturn=await returnToPost(rich.ids[30]);
    const reopened=await snapshot(allowed);
    assert.equal(reopened.ids.includes(hideId),false);
    await record({id:'A02',width,sparse:initial.stats,diverse:rich.stats,sourceBadgesChecked:true,
      sourceTotalsChecked:true,privateExposed:0,inventedMemberPosts:0,hiddenReturned:0});
    await record({id:'C16',scope:'diverse',width,before:prior.stats,after:rich.stats,
      different:added.length,sameOnNextRefresh:true,endShiftPx:richShift,returnShiftPx:richReturn});
  }catch(error){
    await shot(p,'dalat-feed-failure-'+width).catch(()=>{});
    throw error;
  }finally{
    try{
      if(hidden)await call(owner,'/v1/posts/'+hidden.id+'/hidden',
        {operationId:key(),hidden:false,previous:hidden.version},'PUT');
      for(const {actor,id} of published)await call(actor,'/v1/posts/'+id,undefined,'DELETE');
    }finally{
      const cleanup=db.batch();
      for(const ref of temporary)cleanup.delete(ref);
      if(temporary.length)await cleanup.commit();
      await Promise.all(writers.map(actor=>actor.tab.context().close()));
      await p.bringToFront();
    }
  }
}
