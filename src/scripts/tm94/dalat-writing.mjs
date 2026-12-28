import assert from 'node:assert/strict';
import {storyPortraitRepresentation} from '@tripmate/api-contract/connection';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {call} from '../m6-pilot.mjs';
import {key,newPlan} from './trip-fixture.mjs';

const image='apps/web/public/assets/catalog/da-lat.webp';
const size=width=>({width,height:width<600?844:900});
const button=(root,name)=>root.getByRole('button',{name,exact:true});
function isolated({baseURL,p}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.match(process.env.TRIPMATE_MEDIA_SUPABASE_URL,/^https:\/\/127\.0\.0\.1:\d+$/);
  assert.ok(usesFirebaseEmulators());
  const {db,app}=getFirebaseAdmin();
  assert.equal(app.options.projectId,'demo-tripmate-foundation');
  return db;
}

// The only permitted itinerary attachment is an already published guide.
// A personal photo album can be linked separately without sharing the plan.
export async function checkPostDraft(ctx,width){
  const db=isolated(ctx);
  const {login,p,shot,record}=ctx;
  const owner=await login(5),q=owner.tab;
  const errors=[],writes=[];
  q.on('pageerror',error=>errors.push(error.name));
  const title='Chuyến riêng '+key().slice(-5),memo=key(),receipt=key();
  const body='Tản bộ lúc trời còn sương. '+key().slice(-6);
  const privateAmount=683410;
  const clean=text=>{
    assert.ok(!text.includes(memo) && !text.includes(receipt),'Private note in composer');
    assert.ok(!text.replace(/[.,\s]/g,'').includes(String(privateAmount)),'Private amount in composer');
  };
  try{
    await q.setViewportSize(size(width));
    const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
    const plan=await newPlan(owner,{title,startDate:today,endDate:today});
    await plan.add({date:today,time:'08:30',title:'Hẹn bên hồ',placeId:'da-lat'},memo);
    await call(owner,plan.trip+'/expenses',{operationId:key(),baseRevision:(await plan.read()).trip.revision,
      category:'Ăn uống',originalAmount:privateAmount,currency:'VND',visibility:'private',
      note:receipt,independentPrivate:true,splitWith:[]});
    assert.ok(Object.values((await call(owner,plan.trip+'/private')).stopNotes).includes(memo));
    assert.ok(!JSON.stringify(await plan.read()).includes(memo));
    assert.ok(JSON.stringify(await call(owner,plan.trip+'/expenses?visibility=private')).includes(receipt));
    q.on('request',request=>{
      const path=new URL(request.url()).pathname;
      if(request.method()==='POST' && /^\/v1\/(community|guides|media\/upload-intent)$/.test(path))writes.push(path);
    });
    await q.goto('/community?create=post');
    const modal=q.locator('dialog.tm-dialog-composer[open]');
    const field=modal.getByRole('textbox',{name:'Nội dung'});
    const picker=modal.locator('.tm-audience-picker summary');
    const preview=modal.locator('.tm-draft-preview');
    const choose=async name=>{
      await picker.click();
      await button(modal,name).click();
      assert.ok((await picker.innerText()).includes(name));
    };
    const checkPreview=async audience=>{
      await button(modal,'Xem trước').click();
      await preview.waitFor();
      assert.ok((await preview.locator('.tm-preview-audience').innerText()).includes(audience));
      const text=await preview.innerText();
      assert.ok(text.includes(body) && !text.includes(title));
      clean(await modal.innerText());
      assert.ok((await modal.locator('.tm-preview-album').innerText()).includes(title));
      const photo=preview.locator('.tm-roll img[src]');
      await photo.scrollIntoViewIfNeeded();
      await photo.evaluate(img=>img.decode());
      assert.ok(await photo.evaluate(img=>img.naturalWidth>0));
      assert.ok(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    };
    await field.fill(body);
    const guideToggle=modal.locator('.tm-compose-tools').getByText('Lịch trình',{exact:true});
    const [guides]=await Promise.all([
      q.waitForResponse(r=>r.url().includes('/v1/guides?handle=') && r.request().method()==='GET'),
      guideToggle.click(),
    ]);
    assert.equal(guides.status(),200);
    assert.ok(!(await guides.json()).items.some(row=>row.title===title || row.id===plan.id));
    assert.ok(await button(modal,'Đăng bài').isDisabled());
    assert.ok(!(await modal.locator('.tm-guide-selection').innerText()).includes(title));
    await guideToggle.click();
    await modal.locator('input[type=file]').first().setInputFiles(image);
    const trip=modal.locator('.tm-trip-hint').filter({hasText:title}).first();
    await trip.waitFor();
    const attach=button(trip,'Gắn với '+title);
    if(await attach.isVisible())await attach.click();
    await modal.locator('.tm-trip-hint small').filter({hasText:title}).waitFor();
    await choose('Công khai');
    await checkPreview('Công khai');
    await button(modal,'Chỉnh sửa').click();
    await choose('Chỉ mình tôi');
    await checkPreview('Chỉ mình tôi');
    await shot(q,'dalat-private-preview-'+width);
    // Dismiss the preview, leave the writer and keep the draft locally.
    await button(modal,'Đóng').first().click();
    await field.waitFor();
    await button(modal,'Đóng').first().click();
    await button(modal,'Viết tiếp').waitFor();
    await button(modal,'Lưu nháp').click();
    await modal.waitFor({state:'hidden'});
    const draft=await q.evaluate(async()=>{
      const db=await new Promise((resolve,reject)=>{
        const request=indexedDB.open('tripmate-posts',1);
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>reject(request.error);
      });
      try{
        const rows=await new Promise((resolve,reject)=>{
          const request=db.transaction('drafts').objectStore('drafts').getAll();
          request.onsuccess=()=>resolve(request.result);
          request.onerror=()=>reject(request.error);
        });
        const row=rows.find(item=>item.scope==='main');
        return {post:row?.post,images:row?.images?.length,queued:rows.some(item=>!!item.queuedAt)};
      }finally{db.close()}
    });
    clean(JSON.stringify(draft));
    assert.equal(draft.post.albumTripId,plan.id);
    assert.equal(draft.post.groupId,'');
    assert.equal(draft.post.visibility,'private');
    assert.equal(draft.post.tripId,'');
    assert.equal(draft.images,1);
    assert.equal(draft.queued,false);
    await q.reload();
    await button(q,'Viết tiếp bản nháp').last().click();
    assert.equal(await field.inputValue(),body);
    await modal.locator('.tm-trip-hint small').filter({hasText:title}).waitFor();
    await checkPreview('Chỉ mình tôi');
    await shot(q,'dalat-draft-restored-'+width);
    assert.deepEqual(writes,[]);
    assert.ok((await db.collection('beta2Posts').where('body','==',body).limit(1).get()).empty);
    assert.deepEqual(errors,[]);
    await record({id:'A08',width,privatePlanExcludedFromGuides:true,albumOnly:true,
      audience:['public','private'],restored:'private',restoredImages:1,privateDetailsInPreview:0,
      published:0,queued:0,uploadTickets:0});
  }catch(error){
    await shot(q,'dalat-writing-failure-'+width);
    throw error;
  }finally{
    await q.context().close();
    await p.bringToFront();
  }
}

export async function checkStory(ctx,width){
  const db=isolated(ctx);
  const {login,p,shot,record}=ctx;
  const owner=await login(6),q=owner.tab;
  let viewer,story;
  try{
    viewer=await login(7);
    const reader=viewer.tab,errors=[];
    for(const tab of [q,reader]){
      await tab.setViewportSize(size(width));
      tab.on('pageerror',error=>errors.push(error.name));
    }
    const {profile:{handle}}=await call(owner,'/v1/account');
    const moments='/v1/profiles/'+handle+'/moments?view=';
    const caption='Sương sớm bên hồ '+key().slice(-6);
    const stories='/v1/stories',modal=q.locator('.tm-story-compose[open]');
    await q.bringToFront();
    await q.goto('/community');
    await q.locator('.tm-new-story').click();
    const scope=await modal.locator('.tm-story-audience').innerText();
    assert.match(scope,/Tất cả thành viên TripMate/);
    assert.match(scope,/24 giờ.*kho riêng/);
    await modal.locator('input[type=file]').setInputFiles(image);
    await modal.locator('.tm-story-preview canvas').waitFor();
    await modal.locator('input[maxlength="200"]').fill(caption);
    await shot(q,'dalat-story-audience-'+width);
    const [posted]=await Promise.all([
      q.waitForResponse(r=>r.url().endsWith(stories) && r.request().method()==='POST',{timeout:25000}),
      button(modal,'Đăng tin').click(),
    ]);
    assert.equal(posted.status(),200);
    assert.equal(posted.request().postDataJSON().archive,true);
    const {id}=await posted.json();
    story=stories+'/'+id;
    await modal.waitFor({state:'hidden'});
    const ref=db.doc('beta2Stories/'+id),row=(await ref.get()).data();
    const ttl=row.expiresAt-row.createdAt;
    assert.equal(ttl,86400000);
    assert.equal(row.archive,true);
    const visible=async(actor,path)=>(await call(actor,path)).items.some(item=>item.id===id);
    const photo=async(actor,status)=>{
      for(const accept of ['image/webp',storyPortraitRepresentation]){
        const response=await actor.tab.request.get(story+'/photo',{headers:{...actor.headers,accept}});
        assert.equal(response.status(),status);
        if(status===200)assert.match(response.headers()['cache-control'],/no-store/);
      }
    };
    await photo({tab:q},401);
    await photo(viewer,200);
    assert.ok(await visible(viewer,stories));
    assert.ok(await visible(viewer,moments+'live'));
    await call(viewer,moments+'archive',undefined,'GET',404);
    await reader.bringToFront();
    await reader.goto('/community');
    const chip=reader.locator('[data-story-id="'+id+'"]');
    await chip.waitFor();
    await shot(reader,'dalat-story-live-'+width);
    // Only age this synthetic story. Keep the server, login and other tests
    // on the real clock and verify that both timestamps still span 24 hours.
    const expiry=Date.now()-1;
    await ref.update({createdAt:expiry-ttl,expiresAt:expiry});
    assert.ok(!await visible(viewer,stories));
    assert.ok(!await visible(owner,stories));
    assert.ok(!await visible(viewer,moments+'live'));
    assert.ok(!await visible(viewer,moments+'highlights'));
    assert.ok(await visible(owner,moments+'archive'));
    await photo(viewer,404);
    await photo(owner,200);
    await call(viewer,moments+'archive',undefined,'GET',404);
    await call(viewer,story+'/highlight',{title:'Đà Lạt'},'PUT',404);
    await call(viewer,story+'/reply',{operationId:key(),messageId:key(),text:'Chào bạn'},'POST',404);
    await reader.reload();
    await reader.locator('.tm-story-row[aria-busy=false] .tm-new-story').waitFor();
    assert.equal(await chip.count(),0);
    await q.bringToFront();
    await q.goto('/profile');
    await q.locator('.tm-passport-nav summary').click();
    await button(q,'Kho riêng').click();
    const archive=q.locator('.tm-moment-library[open]');
    const thumb=button(archive,caption);
    await thumb.locator('img').evaluate(el=>el.decode());
    await shot(q,'dalat-story-archive-'+width);
    const tile=archive.locator('article').filter({has:button(q,caption)});
    await button(tile,'Ghim tin nổi bật').click();
    await q.locator('dialog[open] input[maxlength="32"]').fill('Sương Đà Lạt');
    await button(q,'Ghim lên hồ sơ').click();
    await button(tile,'Sửa tin nổi bật').waitFor();
    assert.ok(await visible(viewer,moments+'highlights'));
    assert.ok(!await visible(viewer,stories));
    await photo(viewer,200);
    await call(viewer,moments+'archive',undefined,'GET',404);
    await button(tile,'Sửa tin nổi bật').click();
    await button(q,'Gỡ khỏi tin nổi bật').click();
    await button(tile,'Ghim tin nổi bật').waitFor();
    assert.ok(!await visible(viewer,moments+'highlights'));
    await photo(viewer,404);
    await photo(owner,200);
    assert.ok(await visible(owner,moments+'archive'));
    assert.deepEqual(errors,[]);
    await record({id:'A09',width,ttl,guest:401,memberBefore:200,expiredMember:404,expiredOwner:200,
      archiveOther:404,replyAfterExpiry:404,hiddenFromFeed:true,explicitPin:200,unpin:404,photoVariants:2});
  }catch(error){
    await shot(q,'dalat-story-failure-'+width);
    throw error;
  }finally{
    try{if(story)await call(owner,story,undefined,'DELETE')}
    finally{
      await viewer?.tab.context().close();
      await q.context().close();
      await p.bringToFront();
    }
  }
}
