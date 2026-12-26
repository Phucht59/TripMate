import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {drain,processJob,backfill} from '../../services/api/src/disc/worker.ts';
import {itemRef,jobRef} from '../../services/api/src/disc/outbox.ts';
import {feedbackTest} from './feedback.mjs';
import {encoder} from './encoder.mjs';
import {pilot,makePhotoPost,call} from '../m6-pilot.mjs';

const key=()=>randomBytes(10).toString('hex');
export async function check(context){
  const metrics=[],model=encoder(metrics);
  try{return await execute(context,metrics,model)}
  finally{await model.close()}
}
async function execute(context,metrics,model){
  assert.equal(process.env.TRIPMATE_DISC,'on');
  const {db,projectId}=getFirebaseAdmin();
  assert.equal(projectId,'demo-tripmate-foundation');
  const {report,wait,stage}=context;
  if(stage.startsWith('d2-'))return (await import('./journey-v2.mjs')).journey({...context,db,model,metrics});
  if(stage==='preview' && process.env.TRIPMATE_DISC_NINE==='on'){
    const {p,shot}=context;
    await p.goto('/explore');await p.locator('.tm-moment').first().waitFor({timeout:15000});
    if(process.argv.includes('--preview-smoke')){
      const ids=await p.locator('.tm-moment').evaluateAll(nodes=>nodes.map(el=>el.dataset.result));
      report.nine={ids,postCount:await p.locator('[data-kind=post]').count()};
      assert.equal(ids.length,process.env.TRIPMATE_DISC_EDITION==='on'?20:9);
      assert.equal(report.nine.postCount,0);await shot('nine');
    }else await p.waitForEvent('close',{timeout:0});
    return;
  }
  const {reader,writer,story,secret}=await pilot(context);
  const session=key(),url='/v1/discovery?session=';
  // These checks audit eligibility, not first-page rank. With the additional
  // 28 notes a hidden item on page two would otherwise pass undetected.
  const audit=process.env.TRIPMATE_DISC_EDITION==='on' && ['trial','privacy','consent','admin'].includes(stage);
  const load=async(who=reader,s=key())=>{
    const first=await call(who,url+s);
    if(!audit)return first;
    const items=[...first.items];
    let cursor=first.nextCursor,pages=1;
    while(cursor){
      assert(pages<5,'Incomplete discovery audit');
      const next=await call(who,url+s+'&cursor='+encodeURIComponent(cursor));
      items.push(...next.items);
      cursor=next.nextCursor;
      pages++;
    }
    assert.equal(new Set(items.map(x=>x.kind+'_'+x.id)).size,items.length);
    (report.audit??=[]).push({pages,items:items.length});
    return {...first,items,nextCursor:null};
  };
  const includes=(page,id)=>page.items.some(c=>c.id===id);
  const ref=id=>itemRef(db,'post',id);
  const job=id=>jobRef(db,'post',id);
  const post='/v1/posts/'+story.id;
  // These two cases measure credited actions. DISC-2 requires consent before
  // the first impression. The neutral-account path is exercised by d2-search.
  if(process.env.TRIPMATE_DISC_EDITION==='on' && ['consent','trial'].includes(stage)){
    const account='/v1/account/discovery';
    assert.equal((await call(reader,account)).personalized,false);
    await call(reader,account,{...await call(reader,account),personalized:true,operationId:key()},'PUT');
    assert.equal((await call(reader,account)).personalized,true);
    report.readerOptIn=true;
  }
  if(stage==='market')return (await import('./market.mjs')).marketTest({...context,db,reader,writer,model,metrics});
  if(stage==='policy')return (await import('./policy.mjs')).policyTest({...context,db,reader,writer,story});
  if(stage==='wake')return (await import('./wake.mjs')).wakeTest({...context,db,reader,story,load});
  if(stage==='exchange')return (await import('./exchange.mjs')).exchangeTest({...context,db,reader,writer,story});
  if(stage==='crops')return (await import('./crops.mjs')).cropTest({...context,db,reader,writer,model});
  if(stage==='parallel')return (await import('./parallel.mjs')).parallelTest({...context,db,reader,writer,story});
  if(stage==='editions')return (await import('./editions.mjs')).editionsTest({...context,db,reader,writer});
  if(stage==='composition')return (await import('./composition.mjs')).compositionTest({...context,db,reader,writer,model,load});
  if(stage==='marketing')return (await import('./marketing.mjs')).marketingTest({...context,db,reader,writer,load});
  if(stage==='oversized')return (await import('./oversized.mjs')).oversizedTest({...context,db,reader,story,load});
  if(stage==='orphans')return (await import('./orphans.mjs')).orphanTest({...context,db,reader,writer,story,load});
  if(stage==='retention')return (await import('./retention.mjs')).retentionTest({...context,db,story,reader,writer});
  if(stage==='privacy')return (await import('./privacy.mjs')).privacyTest({...context,db,reader,writer,story,load});
  if(stage==='intent')return (await import('./intent.mjs')).intentTest({...context,db,reader,writer});
  if(stage==='tung')return (await import('./tung.mjs')).tungTest({...context,db,reader,writer,load});
  if(stage==='trial')return (await import('./trial.mjs')).trialTest({...context,db,reader,writer,load});
  if(['authors','groups','lookup'].includes(stage))return (await import('./authors.mjs')).authorsTest({...context,db,reader,writer,story});
  if(stage==='coverage')return (await import('./coverage.mjs')).coverageTest({...context,db,reader,writer,story});
  if(stage==='itinerary')return (await import('./itinerary.mjs')).itineraryTest({...context,db,reader,writer});
  if(stage==='together')return (await import('./together-check.mjs')).togetherCheck({...context,db,reader,writer,load});
  if(stage==='connections')return (await import('./connections.mjs')).connectionsTest({...context,db,reader});
  if(stage==='related')return (await import('./related.mjs')).relatedTest({...context,db,reader,writer,story,load});
  if(stage==='matrix')return (await import('./matrix.mjs')).matrixTest({...context,db,reader,writer,load});
  if(stage==='restore')return (await import('./restore.mjs')).restoreTest({...context,db,reader,writer,story,model,metrics,load});
  if(stage==='thread')return (await import('./thread.mjs')).threadTest({...context,db,reader,writer,story});
  if(stage==='scale'||stage==='measure-a'||stage==='measure-b')
    return (await import('./measure.mjs')).measure({...context,db,reader,writer,story,model,metrics});
  if(stage==='preview')return (await import('./preview.mjs')).openPreview({...context,db,reader,writer,story,model,metrics});
  if(stage==='album'||stage==='mixed')return (await import('./album.mjs')).albumTest({...context,db,reader,writer,model,load});
  if(stage==='admin')return (await import('./admin.mjs')).adminTest({...context,db,reader,writer,model,load});
  if(stage==='limits')return (await import('./limits.mjs')).limitTest({...context,db,reader,story,load});
  if(stage==='consent')return (await import('./consent.mjs')).consent({...context,db,reader,writer,story,load,post});
  if(stage==='visible'){
    const {p,shot}=context;
    await wait(550);await drain(db,{batch:12});
    await p.setViewportSize({width:390,height:844});
    await p.bringToFront();
    const packets=[];
    p.on('request',r=>{
      if(r.url().endsWith('/v1/discovery/feedback'))packets.push(r.postDataJSON().events);
    });
    await p.goto('/explore');
    const card=p.locator('[data-feed-id="'+story.id+'"]');
    await card.waitFor({state:'attached',timeout:10000});
    await wait(500);await shot('home');
    const token=await card.getAttribute('data-display');
    const actions=()=>packets.flat().filter(e=>e.display===token).map(e=>e.action);
    await card.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await wait(250);
    await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await wait(2850);
    assert.deepEqual(actions(),[],'fast scroll');
    await card.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await wait(1150);
    await shot('seen');
    const save=card.locator('[data-save-kind="post"]');
    await save.click();
    await p.waitForFunction(()=>document.querySelector('[data-feed-id] [data-save-kind="post"][aria-pressed="true"]'));
    await wait(800);
    assert.deepEqual(actions(),['seen','bookmark']);
    const rows=async()=>(await db.collection('discFeedback').limit(3).get()).docs.flatMap(d=>d.data().rows).filter(x=>x.id===story.id);
    assert.equal((await rows())[0]?.saved,true,'server save');
    await save.click();await wait(800);
    assert.equal((await rows())[0]?.saved,false,'server undo');
    await card.locator('a').first().click();await p.locator('.tm-place-story').waitFor();await wait(500);
    assert.deepEqual(actions(),['seen','bookmark','open']);
    assert((await rows())[0].open);
    report.visibility={fastIgnored:true,saved:true,undone:true,actions:actions(),batches:packets.map(b=>b.length)};
    return;
  }
  if(stage==='ui'){
    const {p,shot}=context;
    await wait(550);
    await drain(db,{batch:12});
    await p.setViewportSize({width:390,height:844});
    await p.goto('/explore');
    const card=p.locator('[data-feed-id="'+story.id+'"]');
    await card.waitFor({timeout:10000});
    await wait(650);
    await shot('home');
    await card.evaluate(el=>el.scrollIntoView({block:'center'}));await wait(650);
    await shot('story');
    await card.locator('.tm-disc-options').click();
    await shot('options');
    await p.getByRole('button',{name:'Ẩn bài viết',exact:true}).click();
    await card.waitFor({state:'detached'});
    await p.getByRole('button',{name:'Hoàn tác',exact:true}).click();
    await card.waitFor();
    await card.locator('a').first().click();
    await p.locator('.tm-place-story').waitFor();
    await p.goBack();
    await card.waitFor();
    await wait(550);await shot('back');
    await editForReview();
    async function editForReview(){
      await call(writer,post,{baseRevision:0,body:'Kinh nghiệm đi thuyền trên vịnh',operationId:key(),visibility:'private'},'PATCH');
      await p.reload();
      await p.locator('.tm-moment').first().waitFor();
      assert.equal(await card.count(),0);
    }
    report.ui={hide:true,undo:true,back:true,revoked:true};
    assert(report.screens.every(s=>s.overflow===0));
    return;
  }
  const edit=async(baseRevision,body,options={})=>call(writer,post,{baseRevision,body,operationId:key(),visibility:'public',...options},'PATCH');
  assert.equal((await call(reader,post)).id,story.id);
  assert.equal((await job(secret).get()).exists,false);
  assert.equal(includes(await load(reader,session),story.id),false);
  await wait(550);
  const a=await drain(db,{batch:12});
  report.A=a;
  const record=(await ref(story.id).get()).data();
  console.log('A',a,record?.summary.state,record?.summary.q);
  assert(record);
  assert(!includes(await load(reader,session),story.id));
  const first=await load();
  assert(includes(first,story.id));
  assert(!includes(first,secret));
  assert(!JSON.stringify(first).match(/checksum|cropKey|fingerprint|discItems|generation|confidence|spamRisk/));
  if(stage==='feedback')return feedbackTest({db,report,wait,reader,writer,story,load,ref,post});
  await call(reader,'/v1/saved/post/'+story.id,{enabled:true},'PUT');
  const hide=key();
  await call(reader,post+'/hidden',{operationId:hide,hidden:true},'PUT');
  assert(!includes(await load(),story.id));
  assert(includes(await load(writer),story.id));
  await call(reader,post+'/hidden',{operationId:key(),hidden:false,previous:hide},'PUT');
  assert(includes(await load(),story.id));
  report.control={publishedFirst:true,saved:true,hidden:true,undo:true,other:true,privateNoJob:true};
  const caption='Sáng sớm trên boong tàu ở Hạ Long. Đi thuyền nên hỏi giá trước, 5h30 ngắm bình minh.';
  await edit(0,caption);
  await edit(1,caption+' Hỏi giờ về trước khi lên tàu.');
  await wait(550);
  const concurrent=await Promise.all([1,2].map(()=>processJob(db,job(story.id).id)));
  assert.equal(concurrent.filter(x=>x.result==='ready').length,1);
  assert.equal(concurrent.find(x=>x.result==='ready').reused,3);
  assert.equal((await ref(story.id).get()).get('revision'),2);
  report.concurrent=concurrent;
  if(stage==='vision'){
    const sea=await makePhotoPost(writer,{body:'🌊',files:[['bai-sao','Bãi Sao · Ảnh danh mục thử nghiệm']],placeIds:['bai-sao']});
    await wait(550);
    const b=await processJob(db,job(sea.id).id,{model});
    const r=(await ref(sea.id).get()).data();
    console.log('B',b,r?.summary.state,r?.summary.q);
    assert.equal(b.result,'ready');
    assert(includes(await load(),sea.id));
    report.sea={...b,state:r.summary.state,scene:r.scene};
    await edit(2,caption+' Chuyến thử.',{lockCover:false});
    await wait(550);
    const upgraded=await processJob(db,job(story.id).id,{model});
    assert.equal(upgraded.result,'ready');
    await edit(3,caption+' Ngắm cảnh từ boong tàu.');
    await wait(550);
    const same=await processJob(db,job(story.id).id,{model});
    assert.equal(same.attempted,0);assert.equal(same.bytes,0);
    assert.equal(same.reused,3);
    report.vision={metrics,upgraded,same};
    const retryPost=await makePhotoPost(writer,{body:'Đi thuyền trên vịnh lúc 6h sáng.',files:[['bai-sao','Ảnh danh mục thử nghiệm']],placeIds:['bai-sao']});
    const task=job(retryPost.id), projection=ref(retryPost.id);
    await wait(550);
    const failure=await processJob(db,task.id,{model:{version:model.version,encode:async()=>{throw new Error('controlled offline')}}});
    assert.equal(failure.result,'partial');
    assert.equal((await task.get()).get('status'),'pending');
    assert.equal((await projection.get()).get('mode'),'partial');
    const path='/v1/posts/'+retryPost.id;
    await task.update({due:Date.now()-1});
    let changed=false;
    const late=await processJob(db,task.id,{model:{version:model.version,encode:async thumbs=>{
      await call(writer,path,{baseRevision:0,body:'Đi thuyền',operationId:key(),visibility:'private'},'PATCH');
      changed=true;
      await call(reader,path,undefined,'GET',404);
      return model.encode(thumbs);
    }}});
    assert(changed);
    assert.equal(late.result,'superseded');
    assert.equal((await projection.get()).exists,false);
    assert.equal((await task.get()).exists,false);
    assert(!includes(await load(),retryPost.id));
    report.race={failure,late,revoked:true};
  }
  const rev=stage==='vision'?4:2;
  const before=await load();
  assert(includes(before,story.id));
  await edit(rev,caption,{visibility:'private'});
  assert(!includes(await load(),story.id));
  assert.equal((await ref(story.id).get()).exists,false);
  assert.equal((await job(story.id).get()).exists,false);
  await call(reader,post,undefined,'GET',404);
  report.revoked=true;
  process.env.TRIPMATE_DISC='off';
  await call(reader,url+key(),undefined,'GET',404);
  assert.equal((await call(writer,post)).mediaIds.length,3);
  process.env.TRIPMATE_DISC='on';
  report.backfill=[await backfill(db,'post',2),await backfill(db,'post',2)];
  report.legacyRead=true;
}
