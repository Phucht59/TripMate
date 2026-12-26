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
  console.log('Passed six successive changes of search intent');
}finally{await browser.close()}
