import assert from 'node:assert/strict';

export async function run({p,record,shot,wait}){
  const alert=p.locator('.tm-choice-outage [role=alert]');
  const cards=p.locator('.tm-moment');
  const search=p.locator('.tm-explore-search input').first();
  const btn=name=>p.locator('.tm-choice-outage').getByRole('button',{name,exact:true});
  const path='**/v1/account/discovery';
  let mode='fail',reads=0,active=0,peak=0;
  await p.route(path,async r=>{
    if(r.request().method()!=='GET')return r.continue();
    const kind=mode;reads++;active++;peak=Math.max(peak,active);
    try{
      if(kind==='offline')return await r.abort('internetdisconnected');
      if(kind==='timeout'){await wait(12600);return await r.abort('timedout').catch(()=>{})}
      if(kind==='hidden'){
        await wait(760);
        const response=await r.fetch();
        const value=await response.json();
        return await r.fulfill({response,json:{...value,hidden:['Thiên nhiên'],prefer:[],less:[]}});
      }
      if(kind==='invalid')return await r.fulfill({status:200,json:{}});
      if(kind==='real')return await r.continue();
      return await r.fulfill({status:kind==='expired'?401:503,json:{code:'authority-unavailable',requestId:'qa-choices'}});
    }finally{active--}
  });
  async function fail(kind){
    mode=kind;await p.goto('/explore');await alert.waitFor({timeout:20000});
    assert.equal(await alert.innerText(),'Chưa tải được tùy chọn của bạn');
    assert.equal(await cards.count(),0);
    await record({id:'TM-034',kind,reads,cards:0});
  }
  await p.setViewportSize({width:390,height:844});await fail('fail');
  await search.fill('Đà Lạt');await wait(480);await shot(p,'choices-error');
  await btn('Chỉ xem địa điểm').click();await wait(410);await alert.waitFor();
  assert.equal(await search.inputValue(),'Đà Lạt');assert.equal(await cards.count(),0);
  const before=reads;mode='hidden';
  await btn('Thử lại').dblclick();
  await wait(290);assert.equal(await cards.count(),0);assert.equal(await alert.count(),0);
  await shot(p,'choices-pending');await wait(1100);
  assert.equal(reads,before+1);assert.equal(peak,1);assert.equal(await alert.count(),0);
  assert.equal(await search.inputValue(),'Đà Lạt');
  assert.equal(await p.locator('.tm-moment:not([data-kind=place])').count(),0);
  assert.equal(await p.locator('[data-result="place-da-lat"]').count(),0);
  assert.equal(await p.locator('.tm-venue-type').filter({hasText:'Thiên nhiên'}).count(),0);
  assert.ok(await cards.count()>0);
  await record({id:'TM-034',kind:'retry',reads,peak,query:'Đà Lạt',excluded:true});
  await shot(p,'choices-filtered');
  for(const kind of ['offline','expired','invalid','timeout'])await fail(kind);
  mode='real';await btn('Thử lại').click();await cards.first().waitFor();
  assert.equal(await alert.count(),0);await shot(p,'choices-restored');
  await record({id:'TM-034',kind:'restored',cards:await cards.count()});
}
