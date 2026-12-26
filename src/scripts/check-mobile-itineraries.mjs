// Public, read-only regression for changing cities in one tab.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const site=process.argv[2];
assert(['https://heytripmate.me','https://tripmate-stg-518b6.web.app','https://127.0.0.1:4173'].includes(site));
const browser=await chromium.launch({channel:process.env.TRIPMATE_BROWSER_CHANNEL||'msedge'});
try{
  const p=await browser.newPage({baseURL:site,viewport:{width:390,height:844},locale:'vi-VN',hasTouch:true,isMobile:true,
    ignoreHTTPSErrors:site==='https://127.0.0.1:4173'});
  await p.goto('/explore');
  await p.locator('.tm-moment').first().waitFor();
  const list=p.locator('.tm-discovery-content .tm-sample-open');
  for(const [query,expected] of [
    ['biển gần Sài Gòn','Vũng Tàu'],['Hà Nội','Hà Nội'],['Đà Lạt 3n2đ 2 người','2 người'],
    ['tắm biển Đà Nẵng',''],['Sa Pa 2 ngày','Sa Pa'],['Hà Nội','Hà Nội']
  ]){
    await p.getByRole('searchbox').first().fill(query);
    if(expected)await list.filter({hasText:expected}).first().waitFor();
    else await p.locator('.tm-moment a[href*="vn-bai-bien-my-khe"]').first().waitFor();
    await p.locator('.tm-discovery-wait').waitFor({state:'hidden'});
    assert.equal(await list.count(),Number(!!expected),query);
  }
  await list.click();
  const stops=p.locator('dialog[open] .tm-sample-times');
  await stops.waitFor();
  assert.equal(await stops.locator('li').count(),await stops.locator('a[href^="/places/"]').count());
  await stops.locator('a').last().click();
  await p.getByRole('button',{name:'Chỉ đường',exact:true}).click();
  const panel=p.locator('dialog[open] .tm-route-actions');
  const point=await panel.locator('input').inputValue();
  assert.match(point,/^\d+(?:\.\d+)?,\d+(?:\.\d+)?$/);
  for(const [host,key] of [['maps.apple.com','daddr'],['www.google.com','destination']]){
    const dest=new URL(await panel.locator('a[href*="'+host+'"]').getAttribute('href'));
    assert.equal(dest.hostname,host);
    assert.equal(dest.searchParams.get(key),point);
    assert(!dest.searchParams.has('origin'));
  }
  console.log('Passed six changes of search intent, itinerary links and both map destinations');
}finally{await browser.close()}
