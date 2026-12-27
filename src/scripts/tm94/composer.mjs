import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function run({p,login,f,wait,shot,record}){
 const incoming=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
 await p.goto('/trips');
 const actor={tab:p,headers:{authorization:(await incoming).headers().authorization}};
 const member=await login(1),outside=await login(3);
 const dialog=p.locator('dialog.tm-dialog-composer[open]');
 const field=dialog.getByRole('textbox',{name:'Nội dung'});
 const btn=name=>dialog.getByRole('button',{name,exact:true});
 const type=dialog.locator('.tm-post-purpose select');
 const month=dialog.locator('[name=experienceMonth]');
 const address=dialog.locator('.tm-location-field input');
 const pin=dialog.locator('[data-post-pin]');
 const visit=dialog.locator('.tm-visit-consent input');
 const preview=dialog.locator('.tm-draft-preview');
 const previewBtn=btn('Xem trước'),send=btn('Đăng bài');
 const kinds=['Chia sẻ','Mẹo du lịch','Lưu ý khi ghé','Hỏi đáp','Kể trải nghiệm'];
 const names=['Công khai','Chỉ mình tôi','Người theo dõi','Nhóm','Công khai'];
 const items=[];
 let review,stats;
 const ratings=async()=>{
  const {items,cursor}=await call(actor,'/v1/places/ha-long/reviews');
  assert.ok(!cursor);
  return {count:items.length,sum:items.reduce((sum,item)=>sum+item.stars,0)};
 };
 const open=async()=>{await p.goto('/community?create=post');await field.waitFor()};
 const choose=async()=>{
  if(!await address.isVisible())await btn('Địa điểm').click();
  await address.fill('Hạ Long');
  await dialog.locator('.tm-place-match').filter({hasText:'Vịnh Hạ Long'}).first().click();
  await pin.waitFor();
 };
 try{
 for(let i=0;i<5;i++){
  await p.setViewportSize(i%2?{width:1440,height:900}:{width:390,height:844});
  await open();
  const body=['Nhìn từ trên cao, vịnh có rất nhiều đảo nhỏ.',
    'Hãy đi chuyến đầu tiên trong ngày để đón nắng.',
    'Khi ra bến nên hỏi kỹ giờ tàu về trước khi lên tàu.',
    'Hẹn @demo-companion và @demo-ux4 ở bến tàu được không?',
    'Buổi chiều ngắm tàu trên Vịnh Hạ Long rất đẹp.'][i];
  if(i!==2){
    await dialog.locator('.tm-audience-picker summary').click();
    if(i===3)await dialog.locator('[data-audience-group]').first().click();
    else await btn(names[i]).click();
  }
  await field.fill(body);
  if(!i){
    await type.selectOption('tip');
    const recheck=dialog.locator('[name=experienceRecheck]');
    const visitHint=dialog.locator('.tm-experience-fields [role=status]');
    const invalidField=async (field,message)=>{
      assert.equal(await field.getAttribute('aria-invalid'),'true');
      assert.equal(await field.getAttribute('aria-describedby'),await visitHint.getAttribute('id'));
      assert.equal(await visitHint.innerText(),message);
      assert.ok(await visitHint.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=14));
      assert.ok(await previewBtn.isDisabled() && await send.isDisabled());
    };
    await month.fill('2099-01');
    await invalidField(month,'Chọn tháng hiện tại hoặc một tháng trước đó.');
    await month.fill('2025-01');await recheck.fill('2024-12-31');
    await invalidField(recheck,'Chọn ngày từ tháng trải nghiệm trở đi.');
    assert.equal(await month.getAttribute('aria-invalid'),null);
    await shot(p,'visit-date');
    await recheck.fill('2025-01-01');
    assert.equal(await recheck.getAttribute('aria-invalid'),null);
    assert.ok(await previewBtn.isEnabled() && await send.isEnabled());
    await recheck.fill('');
    await record({visitValidation:{futureMonth:true,earlyRecheck:true,sameMonthAllowed:true}});
    await type.selectOption('caution');assert.equal(await month.inputValue(),'2025-01');
    await type.selectOption('review');assert.equal(await month.inputValue(),'2025-01');
    await type.selectOption('question');await btn('Giữ loại bài').click();
    assert.equal(await month.inputValue(),'2025-01');assert.equal(await type.inputValue(),'review');
    await type.selectOption('question');await btn('Bỏ thời điểm').click();
    assert.equal(await month.count(),0);
    await type.selectOption('');assert.equal(await field.inputValue(),body);
    await choose();assert.equal(await visit.isChecked(),false);await visit.check();
    await btn('Sửa tên và bỏ ghim').click();await address.fill('Bến thuyền ven vịnh');
    assert.equal(await pin.count(),0);assert.equal(await visit.count(),0);
    await dialog.getByText(/không gắn tọa độ/).waitFor();await shot(p,'text-only');
  }else{
    const value=['','tip','caution','question','review'][i];await type.selectOption(value);
    if(i===1||i===2)await month.fill('2025-02');
    if(i===1||i===4)await choose();
    if(i===1){assert.equal(await visit.isChecked(),false);await visit.check()}
    if(i===3){
      await btn('Gắn thẻ').click();
      await dialog.getByText(/Chỉ người có quyền xem/).waitFor();
    }
    if(i===4){
      assert.equal(await visit.isChecked(),false);
      stats=await ratings();
      await shot(p,'experience');
      const popup=p.context().waitForEvent('page',{timeout:6000});
      await dialog.getByRole('link',{name:/Chấm sao tại địa điểm/}).click();
      review=await popup;
      assert.equal(new URL(review.url()).pathname,'/places/ha-long');
      await review.locator('#reviews').waitFor({timeout:15000});
      await review.waitForFunction(()=>document.activeElement?.id==='reviews',undefined,{timeout:8000});
      await shot(review,'rating');
      await p.bringToFront();assert.equal(await field.inputValue(),body);
    }
  }
  await previewBtn.click();await preview.waitFor();
  const label=await preview.innerText();
  assert.ok(label.includes(body));
  if(i!==3)assert.ok(label.includes(names[i]));
  if(i!==0)assert.ok(label.includes(kinds[i]));
  else{
    assert.ok(label.includes('Bến thuyền ven vịnh'));
    await p.keyboard.press('Escape');assert.equal(await field.inputValue(),body);await previewBtn.click();
  }
  await shot(p,'preview-'+i);
  const route='**/v1/community';
  let attempts=0;
  if(!i){
   const fail=async r=>{
    if(r.request().method()!=='POST')return r.continue();
    await r.fulfill({status:503,json:{code:'authority-unavailable'}});
   };
   await p.route(route,fail);
   await send.click();
   await btn('Thử lại').waitFor();
   await p.unroute(route,fail);
   await btn('Chỉnh sửa').click();
   assert.equal(await field.inputValue(),body);assert.equal(await address.inputValue(),'Bến thuyền ven vịnh');
   await field.fill(body+'!');await field.fill(body);await previewBtn.click();
  }
  const slow=async r=>{if(r.request().method()==='POST'){attempts++;await wait(520)}await r.continue()};
  await p.route(route,slow);
  const posted=p.waitForResponse(r=>r.url().endsWith('/v1/community')&&r.request().method()==='POST');
  await send.dblclick({delay:28});
  const res=await posted;
  assert.equal(res.status(),200);
  const payload=res.request().postDataJSON();
  const id=(await res.json()).id,path='/v1/posts/'+id;
  await p.waitForURL('**/posts/'+id);
  await p.unroute(route,slow);
  assert.equal(attempts,1);
  const post=await call(actor,path);
  const detail=p.locator('.tm-post-content').first();await detail.waitFor();
  assert.ok((await detail.innerText()).includes(body));
  if(i)assert.ok((await detail.innerText()).includes(kinds[i]));
  assert.equal(post.visibility,['public','private','followers','private','public'][i]);
  assert.equal(post.body,body);assert.equal(post.purpose,payload.purpose);
  assert.deepEqual(post.experience,payload.experience);assert.deepEqual(post.placeIds,payload.placeIds);
  if(!i){
    assert.equal(post.location,'Bến thuyền ven vịnh');assert.deepEqual(post.placeIds,[]);
    assert.equal(post.sharedVisit,undefined);
  }
  if(i===1){assert.equal(post.sharedVisit,'ha-long');await call(member,path,undefined,'GET',404)}
  if(i===2)await call(member,path);
  items.push({type:kinds[i],audience:post.groupId?'group':post.visibility,attempts,placeCount:post.placeIds.length,visit:!!post.sharedVisit});
  await record({id:'TM-018/019/027',...items.at(-1)});
  if(i===3){
    assert.equal(post.groupId,f.threadId);
    assert.ok(label.includes((await call(actor,'/v1/inbox/'+f.threadId)).title));
    await call(member,path);await call(outside,path,undefined,'GET',404);
    const mentions=async user=>(await call(user,'/v1/notifications?mode=all')).items.filter(n=>n.type==='mention'&&n.href==='/posts/'+id).length;
    assert.equal(await mentions(member),1);assert.equal(await mentions(outside),0);
    const patch={operationId:key(),baseRevision:post.revision??0,visibility:'private',body:body+' Lúc 7 giờ nhé.'};
    await call(actor,path,patch,'PATCH');await call(actor,path,patch,'PATCH');
    assert.equal(await mentions(member),1);assert.equal(await mentions(outside),0);
    await call(actor,'/v1/inbox/'+f.threadId+'/members/demo-companion',{enabled:false,grantVersion:(await call(actor,'/v1/inbox/'+f.threadId)).grantVersion},'PUT');
    await call(member,path,undefined,'GET',404);assert.equal(await mentions(member),0);
    await record({id:'TM-021',member:1,afterEdit:1,outside:0,afterRevoke:0,readerStatus:404});
  }
  if(i===4){
   assert.deepEqual(await ratings(),stats);assert.equal(post.sharedVisit,undefined);
   await call(actor,'/v1/places/ha-long/review',{stars:6,text:'Không hợp lệ'},'PUT',422);
   assert.deepEqual(await ratings(),stats);
   await review.bringToFront();
   const start=review.locator('.tm-review-start');
   if(await start.count())await start.click();
   const editor=review.locator('.tm-review-editor');
   await editor.locator('.tm-rating label').nth(3).click();
   await editor.locator('textarea').fill('Vịnh yên tĩnh, nên ghé trước giờ tàu đông khách.');
   const rating=review.waitForResponse(r=>r.url().endsWith('/v1/places/ha-long/review')&&r.request().method()==='PUT');
   await editor.locator('.tm-button.tm-primary').click();assert.equal((await rating).status(),200);
   const after=await ratings();assert.deepEqual(after,{count:stats.count+1,sum:stats.sum+4});
   await review.close();
   await record({id:'TM-020',before:stats,afterPost:stats,invalid:422,afterRating:after});
  }
  const bad={...payload,operationId:key(),...([{experience:{kind:'tip',month:'2099-01'}},{purpose:'question'},{body:''},{visibility:'public'},{placeIds:[]}][i])};
  await call(actor,'/v1/community',bad,'POST',422);
 }
 await record({id:'TM-018/027',items,blocked:5,retainAfter503:true});
 }catch(e){await shot(p,'failure');if(review&&!review.isClosed())await shot(review,'failure-rating');throw e}
}
