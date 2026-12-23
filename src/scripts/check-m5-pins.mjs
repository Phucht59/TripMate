import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifyPins({p,f,c,go,shot,wait}){
  const {db}=getFirebaseAdmin();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const capture=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();
  const headers={authorization:(await capture).headers().authorization};
  const call=async(path,body,status=200)=>{
    const res=await p.request.fetch(path,{headers,method:body?'POST':'GET',data:body});
    assert.equal(res.status(),status,path+' '+res.status());
    return res.json();
  };
  const postId=f.photoPostId;
  const mediaId='m2-hoi-an-day';
  const post=db.doc('beta2Posts/'+postId);
  const {uid}= (await post.get()).data();
  const source=await readFile(new URL('../apps/web/public/assets/catalog/hoi-an.webp',import.meta.url));
  await db.batch().set(db.doc('beta2Media/'+mediaId),{uid,scope:'post',postId,bytes:source.length,
    sha256:createHash('sha256').update(source).digest('hex')})
    .update(post,{placeIds:['hoi-an','hoi-an-chua-cau'],mediaIds:['demo-hoi-an-photo',mediaId]}).commit();
  const route='/posts/'+postId+'?photo=2';
  const pin=p.locator('.tm-photo-pin');
  const dialog=p.locator('dialog[open]').last();
  const button=name=>dialog.getByRole('button',{name,exact:true});
  const widths=[1440,1280,768,390,350];
  c.frames=[];
  await go(route);
  for(const width of widths){
    await p.setViewportSize({width,height:width===768?1024:width>900?900:800});
    await p.emulateMedia({colorScheme:width===390?'dark':'light',reducedMotion:'reduce'});
    await p.locator('.tm-detail-photo img').evaluate(el=>el.decode());
    await pin.waitFor();
    const label=await pin.innerText();
    await shot('viewer-'+width);
    await pin.click();
    await dialog.locator('h2').first().waitFor();
    await shot('pick-'+width);
    const choice=button('Chùa Cầu');
    const explicit=await choice.isVisible();
    c.frames.push({width,label,explicit});
    console.log('viewer',width,JSON.stringify(label),explicit);
    await p.keyboard.press('Escape');await wait(300);
  }
  assert(c.frames.every(r=>r.explicit));
  const open=async()=>{
    await pin.click();
    await button('Chùa Cầu').click();
    await dialog.locator('.tm-source-line strong').getByText('Chùa Cầu',{exact:true}).waitFor();
  };
  await open();
  await shot('selected');
  await p.keyboard.press('Escape');await wait(250);
  assert(await pin.evaluate(n=>document.activeElement===n));
  await button('Ảnh trước').click();
  await pin.click();await button('Phố cổ Hội An').waitFor();
  await p.keyboard.press('Escape');await wait(250);
  await button('Ảnh tiếp theo').click();
  await p.locator('.tm-gallery-nav span').getByText('2 / 2').waitFor();
  await open();
  const {id}=await call('/v1/trips',{title:'Hẹn ở Hội An',destination:'Hội An',operationId:key(),
    startDate:'2026-12-26',endDate:'2026-12-27',timezone:'Asia/Ho_Chi_Minh',savedPlaceIds:[]});
  const trip='/v1/trips/'+id;
  await button('Chọn chuyến cho địa điểm này').click();
  await dialog.locator('select').first().selectOption(id);
  await dialog.locator('input[type=date]').fill('2026-12-26');
  await dialog.locator('input[type=time]').fill('17:30');
  const sent=p.waitForRequest(r=>r.url().endsWith(trip+'/apply')&&r.method()==='POST');
  await button('Thêm vào lịch').click();
  const body=(await sent).postDataJSON();
  assert.equal(body.fields.placeId,'hoi-an-chua-cau');
  assert.deepEqual(body.placeOrigin,{postId});
  assert(!JSON.stringify(body).includes(mediaId));
  await button('Quay lại ảnh').waitFor();await shot('scheduled');
  await dialog.getByRole('link',{name:'Mở chuyến đi'}).click();
  await p.waitForURL('**/planner?stop=*');
  await p.reload();
  await p.locator('.tm-plan-row').filter({hasText:'Chùa Cầu'}).waitFor();
  const plan=await call(trip);
  assert.equal(plan.activities.length,1);
  assert.equal(plan.activities[0].placeId,'hoi-an-chua-cau');
  assert.equal(plan.activities[0].time,'17:30');
  assert(!JSON.stringify(plan.activities).includes(postId));
  await shot('plan');
  const propose={action:'suggest',baseRevision:plan.trip.revision,placeId:'hoi-an-chua-cau',photo:{postId,mediaId}};
  await call(trip+'/apply',{...propose,operationId:key(),placeId:'da-lat'},404);
  await go(route);
  await open();
  await dialog.getByRole('button',{name:/Nhóm Hội An cuối tuần/}).click();
  await dialog.locator('.tm-photo-consent input').uncheck();
  await shot('suggest');
  const submission=p.waitForResponse(r=>r.url().endsWith('/apply')&&r.request().method()==='POST');
  await button('Gửi đề xuất').click();
  const submitted=await submission;
  const request=submitted.request().postDataJSON();
  assert.equal(submitted.status(),200);
  assert.equal(request.placeId,'hoi-an-chua-cau');
  assert.equal(request.photo,undefined);
  assert.deepEqual(request.placeOrigin,{postId});
  const {proposalId}=await submitted.json();
  assert.equal(proposalId,undefined);
  const list=new URL(submitted.url()).pathname.replace(/apply$/,'suggestions');
  const legacy=(await call(list)).items.filter(row=>row.placeId==='hoi-an-chua-cau');
  assert.equal(legacy.length,1);
  assert(!JSON.stringify(legacy).includes(postId));
  process.env.TRIPMATE_TEAM_IDEAS='on';
  const enhanced=await call(trip+'/apply',{action:'suggest',operationId:key(),baseRevision:plan.trip.revision,
    placeId:'hoi-an-chua-cau',placeOrigin:{postId}});
  assert(enhanced.proposalId);
  const notes=await call(trip+'/suggestions/'+enhanced.proposalId+'/discussion');
  assert(!JSON.stringify(notes).includes(postId));
  assert(notes.items.every(row=>!row.hasPhoto));
  assert(notes.items.some(row=>row.source==='post'));
  c.group={legacy:legacy.length,enhanced:notes.items.length,place:request.placeId,checkedOrigin:true,attached:false,rawId:false};
  await post.update({withdrawn:true});
  await call(trip+'/apply',{...propose,operationId:key()},404);
  await call(trip+'/apply',{...body,operationId:key(),stopId:crypto.randomUUID(),baseRevision:plan.trip.revision},404);
  assert.equal((await call(trip)).activities.length,1);
  c.plan={placeId:plan.activities[0].placeId,time:plan.activities[0].time,count:1,restoreFocus:true,reset:true,
    originChecked:true,sharedRawIds:false,swapped:404,withdrawnPhoto:404,withdrawnPlace:404};
}
