import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
export async function run({p,login,record,shot,wait}){
 const incoming=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
 await p.goto('/trips');
 const actor={tab:p,headers:{authorization:(await incoming).headers().authorization}};
 const other=await login(1);
 const id='vn-bao-tang-quang-ninh',place='/places/'+id;
 const path='/v1'+place+'/review';
 const read=()=>call(actor,path+'s');
 const btn=name=>p.getByRole('button',{name,exact:true}).last();
 const form=p.locator('#reviews .tm-review-editor');
 const editor=p.locator('dialog.tm-dialog-composer[open]');
 const rating=n=>form.locator('input[name=stars][value="'+n+'"]');
 const fill=form.locator('textarea');
 const score=p.locator('#reviews .tm-rating-summary');
 const log=[];
 const check=async expected=>{
  const {items,nextCursor,ownReview}=await read();
  assert.equal(nextCursor,null);
  assert.deepEqual(items.map(x=>x.stars).sort(),expected.sort());
  const n=items.length,mean=n?items.reduce((s,x)=>s+x.stars,0)/n:null;
  if(n)await score.filter({hasText:mean.toLocaleString('vi-VN')+'/5 · '+n}).waitFor();
  else await score.waitFor({state:'detached'});
  log.push({n,mean});return ownReview;
 };
 try{
  p.setDefaultTimeout(9800);await p.setViewportSize({width:390,height:844});await p.bringToFront();
  for(const question of [true,false]){
    await p.goto(place+'?chapter=questions');await p.locator('#questions').waitFor();await wait(450);
    await btn(question?'Hỏi về Bảo tàng Quảng Ninh':'Viết về nơi này').click();
    await editor.getByRole('textbox',{name:'Nội dung'}).fill(question?'Có tủ gửi đồ ở sảnh bảo tàng không?':'Mình dành một buổi sáng xem các mẫu vật trong bảo tàng.');
    const type=editor.locator('.tm-post-purpose select');
    if(!question)await type.selectOption('review');
    assert.equal(await type.inputValue(),question?'question':'review');
    const sent=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/community'&&r.request().method()==='POST');
    await editor.getByRole('button',{name:'Đăng bài',exact:true}).click();
    const response=await sent;
    assert.equal(response.status(),200);assert.deepEqual(response.request().postDataJSON().placeIds,[id]);
    await editor.waitFor({state:'hidden'});await wait(420);
    assert.equal((await read()).items.length,0);
  }
  const put=async(who,stars,baseUpdatedAt=null,code=200)=>call(who,path,{stars,text:'Nhóm mình đã ghé buổi sáng.',baseUpdatedAt},'PUT',code);
  for(const stars of [0,6,1.5])await put(other,stars,null,422);
  await put(other,2);await put(other,2);
  await p.goto(place+'?chapter=reviews');await check([2]);await wait(600);
  await btn('Viết đánh giá').click();
  assert.equal(await btn('Gửi đánh giá').isDisabled(),true);
  await fill.fill('Nên đi từ sớm để có thêm thời gian xem phòng trưng bày.');
  for(const n of [1,2,3,4,5]){
   await rating(n).check();assert.ok(await rating(n).isChecked());
  }
  await shot(p,'stars');
  const posted=p.waitForResponse(r=>new URL(r.url()).pathname===path && r.request().method()==='PUT');
  await btn('Gửi đánh giá').click();const req=await posted;assert.equal(req.status(),200);
  const initial=await check([2,5]);
  await call(actor,path,req.request().postDataJSON(),'PUT');await check([2,5]);
  await form.waitFor({state:'detached'});
  await btn('Sửa đánh giá').click();
  assert.ok(await rating(5).isChecked());
  await rating(4).check();await btn('Cập nhật đánh giá').click();
  await score.filter({hasText:'3/5'}).waitFor();
  const updated=await check([2,4]);assert.ok(updated.updatedAt>initial.updatedAt);
  await call(actor,path+'?baseUpdatedAt='+initial.updatedAt,undefined,'DELETE',409);
  await btn('Gỡ đánh giá').click();await btn('Hủy').click();await check([2,4]);
  await btn('Gỡ đánh giá').click();await shot(p,'confirm');await btn('Xác nhận gỡ').click();
  await p.getByText('Đã gỡ đánh giá của bạn.').waitFor();
  await check([2]);await call(actor,path+'?baseUpdatedAt='+updated.updatedAt,undefined,'DELETE');
  await p.reload();await check([2]);await wait(500);await shot(p,'remaining');
  await record({id:'TM-042',questions:1,experiences:1,contributionToStars:0,ratings:[1,2,3,4,5],invalid:[0,6,1.5],replayed:true,staleRemoval:409,cancelled:true,otherIntact:true,log});
 }catch(e){await shot(p,'failure');throw e}
}
