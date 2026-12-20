import {chromium,webkit,firefox} from 'playwright-core';
import assert from 'node:assert/strict';
const base='https://heytripmate.me';
const release=process.env.TRIPMATE_RELEASE;
assert.match(release,/^[a-f0-9]{40}$/);
assert.equal((await (await fetch(base+'/release.json')).json()).release,release);
for (const [engine,width,height] of [[chromium,1536,800],[webkit,390,844],[firefox,360,800]]){
const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
try{
 const page=await b.newPage({viewport:{width,height}});
 page.setDefaultTimeout(18000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.name));
 page.on('response',r=>{if(r.url().includes('tripmate-stg')||r.status()>=500)errors.push(new URL(r.url()).hostname+' '+r.status())});
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.locator('.tm-google').waitFor();
 await page.getByRole('button',{name:'Tạo tài khoản',exact:true}).click();
 const pass=page.locator('input[name=password]');
 assert.equal(await pass.evaluate(e=>{e.value='Abcdefgh';return e.validity.valid}),true);
 assert.equal(await pass.evaluate(e=>{e.value='abcdefgh';return e.validity.valid}),false);
 await pass.fill('');
 await page.locator('.tm-guest-entry').click();
 await page.waitForURL('**/community');
 await page.getByRole('heading',{name:'Cộng đồng',exact:true}).first().waitFor();
 await page.locator('.tm-feed .tm-post').first().waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const count=await page.locator('.tm-feed .tm-post').count();
 console.log(engine.name(),width,'auth+password+guest OK',count,'posts rendered',errors);
 const photo=page.locator('.tm-photo-story img').first();
 if(await photo.count()){
 await photo.click();
 await page.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth>0);
 await page.locator('dialog .tm-view-toggle').click();
 await page.locator('.tm-detail-discussion').waitFor();
 await page.keyboard.press('Escape');
 await page.waitForURL('**/community');console.log('photo + discussion + return OK')
 }
 assert.deepEqual(errors,[]);
} finally{await b.close()}
}
