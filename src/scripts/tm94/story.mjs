import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {storyPortraitRepresentation} from '@tripmate/api-contract/connection';
import {call} from '../m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function run({p,login,shot,record,wait,dir}){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
 assert.ok(usesFirebaseEmulators());
 const {db}=getFirebaseAdmin();
 const viewer=await login(1);
 const btn=name=>p.getByRole('button',{name,exact:true}).last();
 const modal=p.locator('.tm-story-compose[open]');
 const file=modal.locator('input[type=file]');
 const publish=btn('Đăng tin');
 const caption='Tản bộ bên hồ sau mưa.';
 const stories='/v1/stories';
 const realNow=Date.now;
 try{
  await p.setViewportSize({width:390,height:844});
  await p.goto('/community');await btn('Tạo tin').click();
  await modal.getByText('Tất cả thành viên TripMate').waitFor();
  assert.match(await modal.locator('.tm-story-audience').innerText(),/24 giờ/);
  assert.ok(await publish.isDisabled());
  for(const mimeType of ['text/plain','image/jpeg']){
   await file.setInputFiles({name:'nham.jpg',mimeType,buffer:Buffer.from('no image')});
   await modal.getByText(/Không đọc được ảnh/).waitFor();
   assert.ok(await publish.isDisabled());assert.equal(await modal.locator('img').count(),0);
  }
  await wait(320);await shot(p,'invalid');
  await file.setInputFiles('apps/web/public/assets/catalog/da-lat.webp');
  await modal.locator('.tm-story-preview canvas').waitFor();
  const canvas=modal.locator('.tm-story-preview canvas');
  const undo=modal.getByRole('button',{name:'Hoàn tác',exact:true});
  const redo=modal.getByRole('button',{name:'Làm lại',exact:true});
  const zoom=modal.getByRole('slider',{name:'Kích thước ảnh'});
  for(const width of [390,1440]){
    await p.setViewportSize({width,height:width===390?844:900});
    const before=await zoom.inputValue();
    await canvas.press('=');
    await undo.waitFor();
    const after=await zoom.inputValue();
    assert(Number(after)>Number(before));
    await undo.click();
    assert.equal(await zoom.inputValue(),before);
    await redo.click();
    assert.equal(await zoom.inputValue(),after);
    await shot(p,'history-'+width);
    const b=await canvas.boundingBox();
    const x=b.x+b.width*.5,y=b.y+b.height*.48;
    await p.mouse.move(x,y);
    await p.mouse.down();
    await p.mouse.move(x+26,y+6,{steps:7});
    await p.mouse.up();
    await undo.click();
    assert.equal(await zoom.inputValue(),after);
    await undo.click();
    assert.equal(await zoom.inputValue(),before);
    assert(await undo.isDisabled());
    await canvas.press('=');
    assert(await redo.isDisabled());
    await canvas.press('Control+z');
    assert.equal(await zoom.inputValue(),before);
    await record({width,history:true,dragIsOneStep:true,redoCleared:true});
  }
  await p.setViewportSize({width:390,height:844});
  await modal.getByRole('textbox',{name:'Chú thích'}).fill(caption);
  await shot(p,'audience');
  await p.setViewportSize({width:1440,height:900});await wait(280);await shot(p,'desktop');
  const sent=[];
  let created;
  await p.route('**/v1/stories',async route=>{
    if(route.request().method()!=='POST')return route.continue();
    sent.push(route.request().postDataJSON());
    if(sent.length!==1)return route.continue();
    const response=await route.fetch();assert.equal(response.status(),200);
    created=(await response.json()).id;
    await route.abort('connectionreset');
  });
  await publish.click();
  await modal.getByText(/Chưa xác nhận được tin/).waitFor({timeout:18000});
  assert.equal(await modal.getByRole('textbox').inputValue(),caption);
  await shot(p,'retry');
  const retry=p.waitForResponse(r=>r.url().endsWith(stories)&&r.request().method()==='POST');
  await btn('Thử lại').click();
  const response=await retry;
  assert.equal(response.status(),200);assert.equal((await response.json()).id,created);
  assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);
  await modal.waitFor({state:'hidden'});
  const ref=db.doc('beta2Stories/'+created);
  const original=(await ref.get()).data();
  const ttl=original.expiresAt-original.createdAt;
  assert.equal(ttl,86400000);
  assert.equal((await db.collection('beta2Stories').where('photoId','==',original.photoId).get()).size,1);
  const photo=stories+'/'+created+'/photo';
  const read=async portrait=>{
   const res=await viewer.tab.request.get(photo,{headers:{...viewer.headers,...(portrait&&{accept:storyPortraitRepresentation})}});
   if(res.ok())assert.match(res.headers()['cache-control'],/no-store/);
   return res.status();
  };
  const list=async()=>{
    const {items,serverNow}=await call(viewer,stories);
    return {visible:items.some(r=>r.id===created),serverNow};
  };
  assert.equal((await p.request.get(photo)).status(),401);
  const base=realNow(),expiresAt=base+1000;
  // Keep sign-in on today's date, age this disposable post and freeze only the local Node process.
  await ref.update({createdAt:expiresAt-ttl,expiresAt});
  Date.now=()=>base;
  assert.deepEqual(await list(),{visible:true,serverNow:base});
  const before=await Promise.all([read(false),read(true)]);
  assert.deepEqual(before,[200,200]);
  Date.now=()=>expiresAt;
  assert.deepEqual(await list(),{visible:false,serverNow:expiresAt});
  const after=await Promise.all([read(false),read(true)]);
  assert.deepEqual(after,[404,404]);
  await call(viewer,stories+'/'+created+'/reply',{messageId:key(),operationId:key(),text:'Hẹn mai nhé'},'POST',404);
  Date.now=realNow;
  await record({id:'TM-017',ttl,invalid:2,uncertainAttempts:sent.length,storiesCreated:1,guest:401,at235959:{visible:true,original:before[0],portrait:before[1]},at240000:{visible:false,original:after[0],portrait:after[1],reply:404}});
  // An already-open viewer and its rail expire automatically without a reload.
  const expiry=realNow()+5600;
  await ref.update({createdAt:expiry-ttl,expiresAt:expiry});
  await viewer.tab.setViewportSize({width:390,height:844});
  await viewer.tab.goto('/community');
  const chip=viewer.tab.locator('[data-story-id="'+created+'"]');
  await chip.click({timeout:4400});
  const open=viewer.tab.locator('.tm-story-viewer[open]');
  await open.waitFor();await open.getByText(caption).waitFor();// Disabling CSS animations while taking a screenshot fires animationend and advances the story.
  await viewer.tab.screenshot({path:dir+'/active.png',animations:'allow'});
  assert.ok(await open.isVisible());assert.equal(await chip.count(),1);
  await open.waitFor({state:'hidden',timeout:6500});
  assert.equal(await chip.count(),0);assert.ok(realNow()>=expiry-300,'viewer closed prematurely');
  assert.equal((await list()).visible,false);assert.equal(await read(false),404);
  await record({id:'TM-017',openViewerClosed:true,chipGone:true});
 }catch(e){Date.now=realNow;await shot(p,'failure');await shot(viewer.tab,'failure-reader');throw e}
 finally{Date.now=realNow}
}
