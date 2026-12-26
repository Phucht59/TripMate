import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';

export async function run({p,login,record,shot,wait}){
 const endpoint='/v1/account/memory-places';
 const button=name=>p.getByRole('button',{name,exact:true});
 const dialog=p.locator('dialog.tm-dialog-composer[open]');
 const pin=dialog.locator('[data-post-pin]');
 const choose=button('Chọn điểm từ album riêng');
 const reply='Bất ngờ nhất là màu nước hồ khi trời vừa sáng.';
 const destination='Hồ Xuân Hương';
 const field=dialog.getByRole('textbox',{name:'Nội dung'});
 const preview=dialog.locator('.tm-draft-preview');
 try{
  const viewer=await login(2);
  const hidden=await call(viewer,endpoint);
  assert.equal(hidden.items.length,0);
  await viewer.tab.context().close();
  await p.setViewportSize({width:390,height:844});
  let reads=0;
  p.on('request',req=>{if(req.url().endsWith(endpoint))reads++});
  await p.goto('/community');await p.locator('.tm-daily-question').click();await dialog.waitFor();
  await field.fill(reply);
  assert.equal(await pin.count(),0);assert.equal(reads,0);
  const sent=p.waitForResponse(res=>res.url().endsWith(endpoint));
  await choose.click();
  const {items}=await (await sent).json();
  assert.ok(items.length>0 && items.every(item=>Object.keys(item).sort().join(',')==='destination,id,name'));
  const lake=dialog.locator('.tm-memory-places button').filter({hasText:destination});
  await lake.waitFor();await wait(330);await shot(p,'choose');
  await lake.click();await pin.waitFor();assert.match(await pin.innerText(),/Hồ Xuân Hương/);
  await pin.click();await choose.waitFor();assert.equal(await pin.count(),0);
  assert.equal(await field.inputValue(),reply);
  await choose.click();await lake.click();await pin.waitFor();
  await button('Xem trước').click();await preview.waitFor();
  const text=await preview.innerText();
  assert.ok(text.includes(reply)&&text.includes(destination));
  assert.match(text,/Người theo dõi|Riêng tư|Công khai|Chỉ mình/);
  assert.doesNotMatch(text,/Hạ Long|Hội An|áo khoác/);
  await shot(p,'preview');
  await p.keyboard.press('Escape');await field.waitFor();
  await p.setViewportSize({width:1440,height:900});await wait(380);await shot(p,'edit');
  const published=p.waitForRequest(req=>req.url().endsWith('/v1/community')&&req.method()==='POST');
  await button('Xem trước').click();await button('Đăng bài').click();
  const request=await published,body=request.postDataJSON();
  assert.deepEqual(body.placeIds,['da-lat']);assert.deepEqual(body.mediaIds,[]);
  for(const field of ['note','tripId','albumTripId','visitedAt','sharedVisit','memoryId'])assert.equal(body[field],undefined);
  assert.equal(body.body,reply);assert.ok((await request.response()).ok());
  await record({id:'TM-010',initialReads:0,labels:items.length,otherUserLabels:hidden.items.length,removed:true,edited:true,visibility:body.visibility,postKeys:Object.keys(body).sort(),media:0,places:1});
 }catch(e){await shot(p,'failure');throw e}
}
