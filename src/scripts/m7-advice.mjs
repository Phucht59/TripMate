import assert from 'node:assert/strict';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,shot,login,report}){
  await p.setViewportSize({width:390,height:844});
  await p.goto('/community?create=post');
  const btn=name=>p.getByRole('button',{name,exact:true}).last();
  const month=p.locator('[name=experienceMonth]'),recheck=p.locator('[name=experienceRecheck]');
  const type=p.locator('.tm-post-purpose select');
  await type.selectOption('caution');
  await p.locator('[aria-labelledby=tm-post-composer-body]').fill('Đợt mình đến, chỗ gửi xe đóng cửa sớm. Hãy hỏi trước khi đi.');
  assert(await btn('Xem trước').isDisabled());
  await month.fill('2025-10');await recheck.fill('2025-09-21');assert(await btn('Xem trước').isDisabled());
  await recheck.fill('2025-11-01');await shot('fields');
  await p.locator('.tm-audience-picker summary').click();await btn('Chỉ mình tôi').click();
  assert(await btn('Xem trước').isDisabled());assert.equal(await month.inputValue(),'2025-10');
  await btn('Lưu nháp').click();await type.waitFor({state:'hidden'});
  await p.reload();await btn('Viết tiếp bản nháp').click();
  assert.equal(await month.inputValue(),'2025-10');assert.equal(await type.inputValue(),'caution');
  assert(await btn('Xem trước').isDisabled());await shot('audience');
  await p.locator('[name=confirmAudienceDetails]').click();
  await btn('Xem trước').click();
  const stale=p.locator('.tm-experience-note [data-stale=true]');
  await stale.waitFor();await shot('preview');
  const submitted=p.waitForResponse(r=>r.url().endsWith('/v1/community') && r.request().method()==='POST');
  await btn('Đăng bài').click();const response=await submitted;assert.equal(response.status(),200);
  const {id}=await response.json(),url='/v1/posts/'+id,body=response.request().postDataJSON();
  await p.waitForURL('**/posts/'+id);await stale.waitFor();await shot('posted');
  const me={tab:p,headers:{authorization:response.request().headers().authorization}},viewer=await login(1);
  const item=await call(me,url);assert.equal(item.visibility,'private');assert.deepEqual(item.experience,{kind:'caution',month:'2025-10',recheckOn:'2025-11-01'});
  for(const invalid of [{recheckOn:'2025-09-30'},{month:'2999-01'},{month:'2025-13'},{verified:true},{kind:'review'}]){
    await call(me,'/v1/community',{...body,operationId:key(),experience:{...body.experience,...invalid}},'POST',422);
  }
  await p.locator('.tm-post-content .tm-post-menu summary').click();await p.getByText('Chỉnh sửa bài viết',{exact:true}).first().click();
  await recheck.fill('2099-01-01');
  const save=p.waitForResponse(r=>r.request().method()==='PATCH' && r.url().endsWith(url));
  await btn('Lưu chỉnh sửa').click();assert.equal((await save).status(),200);await stale.waitFor({state:'hidden'});
  const edited=await call(me,url);assert.equal(edited.experience.recheckOn,'2099-01-01');
  await call(me,url,{operationId:key(),baseRevision:edited.revision,body:edited.body,visibility:'public',confirmWiderAudience:true},'PATCH');
  assert.equal((await call(viewer,url)).experience,undefined);
  report.advice={draft:true,invalid:5,stale:true,edited:true,removedOnWiden:true};
  assert(report.screens.every(s=>s.overflow===0));
}
