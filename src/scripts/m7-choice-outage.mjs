import assert from 'node:assert/strict';
export async function check({p,shot,report,stage}){
  await p.setViewportSize({width:390,height:844});
  let errors=0,writeCount=0;
  await p.route('**/v1/account/discovery',route=>{
    if(route.request().method()!=='GET'){writeCount++;return route.continue()}
    errors++;return route.fulfill({status:503,json:{code:'unavailable'}});
  });
  await p.goto('/explore');
  await p.locator('[role=alert]').first().waitFor();
  assert(!await p.locator('.tm-moment').count());
  await shot('failure-state');assert(errors>0);
  if(stage==='before')return;
  const button=name=>p.getByRole('button',{name,exact:true}).last();
  await button('Chỉ xem địa điểm').click();
  await p.locator('.tm-moment[data-kind=place]').first().waitFor();
  assert.equal(await p.locator('.tm-moment:not([data-kind=place])').count(),0);
  await shot('catalog');
  await p.reload();await button('Chỉ xem địa điểm').waitFor();assert(!await p.locator('.tm-moment').count());
  await p.unroute('**/v1/account/discovery');
  await button('Tải lại tùy chọn').click();
  await p.locator('.tm-moment[data-kind=place]').first().waitFor();
  assert(!await p.locator('.tm-choice-outage').count());await shot('recovered');
  assert.equal(writeCount,0);report.outage={errors,writeCount};
}
