import {execFileSync} from 'node:child_process'
import {chromium,webkit,firefox} from 'playwright-core'
import assert from 'node:assert/strict'
// From src. Render only in memory. Do not invoke the archive/export branch.
const html=execFileSync('python',['-X','utf8','docs/refinement/make-review.py','--check-browser'],{
  cwd:'..',encoding:'utf8',maxBuffer:8e6
});
for(const engine of [chromium,webkit,firefox]){
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{})
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}})
  page.setDefaultTimeout(6000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',route=>{
   const path=new URL(route.request().url()).pathname
   if(path==='/review.html')return route.fulfill({body:html,contentType:'text/html; charset=utf-8'})
   if(/^\/frames\/v4\/[\w-]+\.png$/.test(path))return route.fulfill({path:'../docs/refinement'+path})
   return route.abort()
  })
  const evidence=page.getByRole('searchbox',{name:'Lọc bằng chứng'});
  const gallery=page.getByRole('searchbox',{name:'Lọc ảnh đối chiếu'});
  const issues=page.getByRole('searchbox',{name:'Lọc vấn đề'});
  const visible=id=>page.locator('#'+id+' > :visible');
  const pair='#pair-redate-before';
  const link=page.locator(pair+' a[href^="#evidence-"]');
  await page.goto('http://localhost/review.html#gallery');
  const records=await visible('evidence-list').count();
  const images=await visible('gallery-list').count();
  assert(records>100&&images>=122);
  assert.equal(await visible('issues').count(),59);
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:844});
    await evidence.fill('TM03  9767a6c');
    assert.equal(await visible('evidence-list').count(),1);
    await gallery.fill('gio   tm03   9767A6C');
    assert.equal(await visible('gallery-list').count(),1);
    await page.locator(pair+':not([open]) > summary').click();
    for(const img of await page.locator(pair+' img').all()){
      await img.scrollIntoViewIfNeeded();
      assert.equal(await img.evaluate(async el=>{await el.decode();return el.naturalWidth}),390);
    }
    await issues.fill('MC16');
    assert(await page.locator('#MC16').isVisible());
    await evidence.fill('nonexistent-test-39723');
    assert.equal(await visible('evidence-list').count(),0);
    assert.match(await page.locator('#evidence-query + button + output').innerText(),/Không tìm thấy/);
    const ref=await link.getAttribute('href');
    await link.click();
    await page.locator(ref+'[open]').waitFor();
    assert.equal(await evidence.inputValue(),'');
    await evidence.fill('no-such-entry-5678');
    await link.click();
    await page.locator(ref+'[open]').waitFor();
    assert.equal(await evidence.inputValue(),'');
    assert.equal(await visible('gallery-list').count(),1);
    await gallery.fill('unmatched-zx-567');
    await page.locator(ref+' a[href="'+pair+'"]').click();
    await page.locator(pair+'[open]').waitFor();
    assert.equal(await gallery.inputValue(),'');
    await evidence.fill('TM02');
    assert(await page.locator('#evidence-list details:visible summary').filter({hasText:/TM01–03/}).count()>0);
    await evidence.locator('..').getByRole('button').click();
    assert(await evidence.evaluate(el=>document.activeElement===el));
    assert.equal(await visible('evidence-list').count(),records);
    assert.equal(await visible('gallery-list').count(),images);
    assert.equal(await issues.inputValue(),'MC16');
    await issues.fill('P1');
    assert.equal(await visible('issues').count(),10);
    await issues.fill('');
    await page.locator(pair+' summary').first().click();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    console.log('PASS',engine.name(),width,records,images);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
