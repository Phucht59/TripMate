// Regression for an interrupted, anonymous trip. Use a clean context on
// each viewport. Only the disposable preview service may receive writes.
import assert from 'node:assert/strict';
import {call, makePhotoPost} from '../m6-pilot.mjs';
import {ownerOf, key} from './trip-fixture.mjs';

export async function run({p, baseURL, browser, f, record, shot, wait, login}) {
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const owner=await ownerOf(p), writer=await login(1);
  let post;
  for(let n=1;n<=12;n++){
    post=await call(n%2 ? writer : owner,'/v1/community',{
      operationId:key(),kind:'status',body:'Hẹn nhau ở làng chài sáng ngày '+n+'.',
      placeIds:['vn-lang-chai-mui-ne'],visibility:'public',mediaIds:[],guideId:null,
    });
  }
  await makePhotoPost(writer,{body:'Sáng nay ở vịnh',placeIds:['ha-long'],
    files:[['ha-long','Vịnh Hạ Long · lumoplank · CC0 1.0']]});
  for(const width of [390,1440,320]){
    const ctx=await browser.newContext({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',
      viewport:{width,height:width===320?700:width===390?844:900},hasTouch:width<800,isMobile:width<800,
      reducedMotion:width===320?'reduce':'no-preference',colorScheme:width===320?'dark':'light'});
    try{
      const page=await ctx.newPage(), errors=[];
      page.setDefaultTimeout(11000);
      page.on('pageerror',e=>errors.push(e.name));
      const click=s=>page.locator(s).first().click();
      const read=async s=>page.locator(s).allTextContents();
      const button=name=>page.getByRole('button',{name,exact:true}).first();
      const route='.tm-outing-sheet ol li strong';
      await page.goto('/community');
      const entries=page.locator('.tm-feed article[data-feed-id]');
      await entries.nth(3).waitFor();
      const opening=await entries.evaluateAll(list=>list.slice(0,4).map(el=>el.dataset.feedId));
      await entries.nth(3).evaluate(e=>e.scrollIntoView({block:'center'}));
      const article=entries.nth(7);
      await article.waitFor();
      const posts=await entries.evaluateAll(list=>list.map(el=>el.dataset.feedId));
      assert.deepEqual(posts.slice(0,4),opening);
      assert.equal(posts.length,new Set(posts).size);
      await article.evaluate(e=>e.scrollIntoView({block:'center'}));
      await wait(750);
      const link=article.locator('.tm-post-heading a[href^="/u/"]').first();
      const y=()=>link.evaluate(e=>e.getBoundingClientRect().top);
      const before=await y(), id=await article.getAttribute('data-feed-id');
      await link.click();
      await page.waitForURL('**/u/**');
      // A dismissed sheet may leave keyboard focus on the main landmark in WebKit.
      const main=page.locator('main#main-content');
      await main.locator('button:visible,a[href]:visible').first().waitFor();
      await page.keyboard.press('Tab');
      await main.focus();
      assert.equal(await main.evaluate(el=>el.matches(':focus-visible') && getComputedStyle(el).outlineStyle),'none');
      await page.keyboard.press('Tab');
      assert(await main.evaluate(el=>{
        const next=document.activeElement;
        return next!==el && el.contains(next) && next.matches(':focus-visible') &&
          getComputedStyle(next).outlineStyle!=='none';
      }),'Tab from the main landmark should indicate the next control');
      await page.goBack();
      await article.waitFor();
      await wait(1050);
      assert.equal(await article.getAttribute('data-feed-id'),id);
      const delta=Math.round(await y()-before);
      assert(Math.abs(delta)<=2,'The feed moved '+delta+'px after Back');
      await page.goto('/auth');
      await click('.tm-outing-cover');
      await button('Chợ Đà Lạt').click();
      await button('Đổi vị trí Chợ Đà Lạt').click();
      const picked=await read(route);
      assert.deepEqual(picked,['Hồ Xuân Hương','Chợ Đà Lạt','Bánh căn Tăng Bạt Hổ']);
      await page.reload();
      await page.locator(route).first().waitFor();
      assert.deepEqual(await read(route),picked);
      await click('.tm-outing-next a');
      await click('.tm-resume-outing a');
      await page.locator(route).first().waitFor();
      assert.deepEqual(await read(route),picked);
      await click('.tm-outing-next a');
      await page.goBack();
      await click('.tm-outing-cover');
      await page.locator(route).first().waitFor();
      assert.deepEqual(await read(route),picked);

      // Mũi Né is not in the first nationwide catalog page.
      let offline=false;
      await page.route(/\/v1\/places\?destination=/,r=>offline ?
        r.fulfill({status:503,json:{code:'unavailable'}}) : r.continue());
      await page.goto('/posts/'+post.id);
      const plan=()=>button('Lên lịch từ bài viết').click();
      await plan();
      await click('.tm-preview-edit button');
      await page.locator('.tm-preview-edit select').selectOption({index:1});
      await click('.tm-preview-route li button');
      const stops=await read('.tm-preview-route strong');
      assert.equal(stops.length,2);
      await page.goBack();
      offline=true;
      await plan();
      await page.locator('.tm-preview-edit [role="alert"]').waitFor();
      assert.equal(await page.locator('.tm-preview-continue').count(),0);
      offline=false;
      await click('.tm-preview-edit button');
      await page.locator('.tm-preview-continue').waitFor();
      assert.deepEqual(await read('.tm-preview-route strong'),stops);
      await click('.tm-preview-continue');
      await page.locator('[name=email]').fill(f.accounts[0]);
      await page.locator('[name=password]').fill(f.password);
      await button('Đăng nhập').click();
      await page.waitForURL('**/trips/new?**');
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('tm:guest-plans:1')),null);
      const attempts=[];
      page.on('request',r=>{
        if(r.method()==='POST' && new URL(r.url()).pathname==='/v1/trips')attempts.push(r.postDataJSON());
      });
      await page.locator('.tm-create-submit:enabled').evaluate(b=>{b.click();b.click()});
      await page.waitForURL('**/planner**');
      const saved=await call(owner,new URL(page.url()).pathname.replace('/trips/','/v1/trips/').replace('/planner',''));
      assert.equal(attempts.length,1);
      const source=attempts[0].postPlaces;
      assert.deepEqual(saved.activities.map(a=>a.placeId),[source.addedPlaceId,'vn-lang-chai-mui-ne']);
      assert.equal(await page.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
      assert.deepEqual(errors,[]);
      await shot(page,'resumed-'+width);
      await record({id:'guest-trip',width,delta,stops:picked.length,recovered:stops.length,writes:attempts.length});
    }finally{await ctx.close()}
  }
}
