import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {call} from '../m6-pilot.mjs';
import {key,newPlan,ownerOf} from './trip-fixture.mjs';

function localOnly(p,baseURL){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  assert(usesFirebaseEmulators());
  const {db,projectId}=getFirebaseAdmin();
  assert.equal(projectId,'demo-tripmate-foundation');
  return db;
}
const button=(node,name)=>node.getByRole('button',{name,exact:true});
const request=(p,path,method='POST')=>p.waitForResponse(r=>new URL(r.url()).pathname===path && r.request().method()===method);
const fit=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

export async function checkReviews({p,baseURL,record,shot,login},width){
  const db=localOnly(p,baseURL);
  const owner=await ownerOf(p),peer=await login(6),q=peer.tab;
  await q.setViewportSize({width,height:width<768?844:900});
  const id='vn-bao-tang-quang-ninh',place='/places/'+id,path='/v1'+place+'/review';
  const question='Đến Bảo tàng Quảng Ninh bằng xe buýt thì đi bộ từ bến nào gần nhất?';
  const answer='Mình cũng muốn biết, nhất là khi đi cùng trẻ nhỏ.';
  const review='Mình thích khu trưng bày đầu tiên. Nhớ chừa thời gian đi bộ từ bến xe.';
  const questions='/v1/community?placeId='+id+'&mode=discovery&questions=1';
  const read=actor=>call(actor,path+'s');
  const reviewFor=page=>page.locator('.tm-place-review').filter({hasText:review});
  const initial=await read(owner);
  assert(!initial.ownReview,'Use an isolated review fixture');
  let post,reportRef,moderated;
  try{
    post=await call(owner,'/v1/community',{operationId:key(),kind:'status',purpose:'question',visibility:'public',
      body:question,placeIds:[id],mediaIds:[],guideId:null});
    const url='/posts/'+post.id,comments='/v1'+url+'/comments';
    if(process.env.TRIPMATE_DISC==='on'){
      const {processJob}=await import('../../services/api/src/disc/worker.ts');
      const job=db.doc('discJobs/post_'+post.id);
      await p.waitForTimeout(Math.max(0,((await job.get()).get('due')??0)-Date.now()+15));
      assert.equal((await processJob(db,job.id)).result,'ready');
    }
    assert((await call(peer,questions)).items.some(item=>item.id===post.id && item.purpose==='question'));
    assert(!(await call(peer,questions.replace(id,'ha-long'))).items.some(item=>item.id===post.id));
    await q.bringToFront();
    await q.goto(place+'?chapter=questions');
    const teaser=q.locator('#questions .tm-story-teaser[data-feed-id="'+post.id+'"]');
    await teaser.getByText(question,{exact:true}).waitFor();
    await q.goto(url);
    const detail=q.locator('.tm-dialog-post-detail[open]');
    await detail.locator('.tm-comment-field textarea').fill(answer);
    const posted=request(q,comments);
    await button(detail,'Gửi bình luận').last().click();
    assert.equal((await posted).status(),200);
    const replies=(await call(owner,comments)).items;
    assert.deepEqual(replies.map(item=>item.body),[answer]);
    await p.bringToFront();
    await p.goto(place+'?chapter=questions');
    const reply=p.locator('#questions [data-feed-id="'+post.id+'"] .tm-reply-preview');
    await p.locator('#questions [data-feed-id="'+post.id+'"]').scrollIntoViewIfNeeded();
    await reply.filter({hasText:answer}).waitFor();
    await shot(p,'dalat-question-'+width);
    assert.equal((await read(owner)).items.length,initial.items.length);
    await p.goto(place+'?chapter=reviews');
    await button(p.locator('#reviews'),'Viết đánh giá').click();
    const form=p.locator('dialog.tm-visit-editor[open] .tm-review-editor');
    const submit=button(form,'Gửi đánh giá');
    assert(await submit.isDisabled());
    await form.locator('textarea').fill(review);
    await form.locator('input[name=stars][value="4"]').check();
    const written=request(p,path,'PUT');
    await submit.click();
    const response=await written;
    assert.equal(response.status(),200);
    await call(owner,path,response.request().postDataJSON(),'PUT');
    await reviewFor(p).waitFor();
    assert.equal(await reviewFor(p).locator('.tm-flag-review').count(),0);
    const visible=(await read(peer)).items.filter(i=>i.text===review);
    assert.equal(visible.length,1);
    assert.equal(visible[0].stars,4);
    assert(!visible[0].mine);
    await q.bringToFront();
    await q.goto(place+'?chapter=reviews');
    await button(reviewFor(q),'Báo cáo đánh giá').click();
    const dialog=q.getByRole('dialog',{name:'Báo cáo đánh giá',exact:true});
    const report=button(dialog,'Gửi báo cáo');
    await dialog.getByRole('textbox',{name:'Lý do'}).fill('Ngắn');
    assert(await report.isDisabled());
    await dialog.getByRole('textbox',{name:'Lý do'}).fill('Đề nghị kiểm tra thông tin về bến xe trong đánh giá này.');
    const reports='/v1/account/reports',queued=request(q,reports);
    await report.click();
    const result=await queued;
    assert.equal(result.status(),200);
    const payload=result.request().postDataJSON();
    assert.equal(payload.type,'review');
    assert.equal(payload.placeId,id);
    assert.equal(payload.targetId,visible[0].id);
    await dialog.getByText('Đã gửi báo cáo.',{exact:true}).waitFor();
    await call(peer,reports,payload);
    await call(owner,reports,{...payload,operationId:key()},'POST',404);
    const rows=await db.collection('beta2Reports').where('operationId','==',payload.operationId).get();
    assert.equal(rows.size,1);
    assert.equal(rows.docs[0].get('status'),'requested');
    reportRef=rows.docs[0].ref;
    await fit(q);
    await shot(q,'dalat-review-report-'+width);
    // This suite doesn't issue admin grants. Simulate only the moderation
    // outcome for this newly created review and verify the public read paths.
    const sources=await db.collection('beta2PlaceReviews/'+id+'/entries').where('publicId','==',payload.targetId).get();
    assert.equal(sources.size,1);
    assert.equal(sources.docs[0].get('text'),review);
    moderated=sources.docs[0].ref;
    await moderated.update({moderationUntil:Date.now()+60000});
    assert(!(await read(peer)).items.some(i=>i.id===payload.targetId));
    const fresh=request(q,path+'s','GET');
    await q.reload();
    assert.equal((await fresh).status(),200);
    await q.locator('#reviews .tm-review-start').waitFor();
    assert.equal(await reviewFor(q).count(),0);
    assert(!JSON.stringify(await read(peer)).includes(payload.reason));
    await record({id:'A17',width,questionVisibleAtPlace:true,replies:1,stars:4,replayRatings:1,reportQueued:true,
      selfReportDenied:true,moderation:'emulated hold on fixture review',heldReviewHidden:true});
  }finally{
    if(moderated)await moderated.update({moderationUntil:0});
    const own=(await read(owner)).ownReview;
    if(own?.text===review)await call(owner,path+'?baseUpdatedAt='+own.updatedAt,undefined,'DELETE');
    if(reportRef)await reportRef.delete();
    if(post)await call(owner,'/v1/posts/'+post.id,undefined,'DELETE');
    await q.context().close();
    await p.bringToFront();
  }
}

export async function checkMemories({p,baseURL,record,shot,login},width){
  localOnly(p,baseURL);
  const owner=await ownerOf(p),peer=await login(6);
  const plan=await newPlan(owner,{title:'Album bên hồ '+key().slice(0,6)});
  const album='/trips/'+plan.id+'/memories';
  const raw='/v1/memories?tripId='+plan.id;
  const loose='Quán ăn trong ngõ '+key().slice(0,6),lake='Hồ Xuân Hương';
  const memories=async()=>(await call(owner,raw)).items;
  const visit=stopId=>plan.apply({action:'check-in',stopId,confirmedEarly:true});
  const writes=[];
  const watch=r=>{
    const url=new URL(r.url());
    if(url.origin===baseURL && !['GET','HEAD','OPTIONS'].includes(r.method()) &&
      /^\/v1\/(?:community|check-ins|postcards|memories|footprints|trips)(?:\/|$)/.test(url.pathname))writes.push(url.pathname);
  };
  try{
    await plan.add({title:loose,time:'07:10',location:'Một địa chỉ riêng'},'','loose');
    await plan.add({title:lake,time:'08:30',placeId:'da-lat'},'','lake');
    await visit('loose');
    await p.bringToFront();
    await p.context().grantPermissions([],{origin:baseURL});
    await p.goto(album);
    await button(p,'Bản đồ dấu chân').click();
    await p.getByText(/Các lần ghé đã tải chưa có tọa độ/).waitFor();
    const unmapped=p.locator('.tm-memory-card').filter({hasText:loose});
    await unmapped.getByText('Chưa có tọa độ.',{exact:true}).waitFor();
    await button(unmapped,'Thêm ghim riêng').waitFor();
    assert.equal(await p.locator('.tm-footprint-map').count(),0);
    const [entry]=await memories();
    assert(!entry.privatePin && !entry.placeId);
    await call(peer,'/v1/memories/'+entry.id,undefined,'GET',404);
    await fit(p);
    await shot(p,'dalat-no-coordinate-'+width);
    // A second, deliberately checked-in stop supplies a private postcard.
    // The unlocated memory must never be silently remapped to the lake.
    await visit('lake');
    const before=await memories(),mapped=before.find(r=>r.stopId==='lake');
    assert.equal(mapped.placeId,'da-lat');
    const path='/v1/postcards/visit/'+mapped.id;
    const prior=await call(owner,path),stamps=await call(owner,'/v1/check-ins');
    assert.equal(prior.shared,false);
    assert.equal(prior.editable,true);
    await call(peer,path,undefined,'GET',404);
    const revision=(await plan.read()).trip.revision;
    p.on('request',watch);
    await p.goto('/profile?view=visits');
    const card=p.locator('.tm-keepsake[data-source=visit]>button').filter({hasText:lake}).first();
    await card.scrollIntoViewIfNeeded();
    await card.click();
    const studio=p.locator('dialog.tm-card-room[open]');
    await button(studio,'Chỉnh sửa').click();
    await studio.locator('.tm-room-save:enabled').waitFor();
    await button(studio.locator('.tm-tool-modes'),'Chữ').click();
    await studio.locator('textarea').fill('Sương còn đọng trên mặt hồ');
    await studio.locator('input[type=range][min="-180"]').first().fill('-12');
    await button(studio,'Xem trước').click();
    await fit(p);
    await shot(p,'dalat-card-draft-'+width);
    await button(studio,'Đóng').click();
    await button(p.locator('.tm-postal-decision[open]'),'Bỏ thay đổi').click();
    await studio.waitFor({state:'hidden'});
    await p.reload();
    await card.waitFor();
    assert.deepEqual(writes,[]);
    assert.deepEqual(await call(owner,path),prior);
    assert.deepEqual(await call(owner,'/v1/check-ins'),stamps);
    assert.deepEqual(await memories(),before);
    assert.equal((await plan.read()).trip.revision,revision);
    await record({id:'A39',width,private:true,unmappedExplained:true,pinOptional:true,otherDenied:2,
      designDiscarded:true,createdPosts:0,additionalCheckIns:0,locationPermission:'denied'});
  }finally{
    p.off('request',watch);
    await p.context().clearPermissions();
    await call(owner,plan.trip,{operationId:key(),baseRevision:(await plan.read()).trip.revision},'DELETE');
    await peer.tab.context().close();
  }
}
