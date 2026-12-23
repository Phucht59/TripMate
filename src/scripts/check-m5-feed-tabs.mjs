import {chromium,webkit,firefox} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

export async function checkFeedTabs({baseURL,out,f}){
  const runs=[],errors=[];
  for(const [engine,driver,options] of [['edge',chromium,{channel:'msedge'}],['webkit',webkit,{}],['firefox',firefox,{}],['chrome',chromium,{channel:'chrome'}]]){
    const browser=await driver.launch({headless:true,...options});
    const page=await browser.newPage({baseURL,ignoreHTTPSErrors:true,serviceWorkers:'block',locale:'vi-VN'});
    page.setDefaultTimeout(8000);
    try{
      await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
      page.on('pageerror',e=>errors.push([engine,e.name]));
      await page.goto('/trips');
      await page.locator('[name=email]').fill(f.accounts[0]);
      await page.locator('[name=password]').fill(f.password);
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await page.waitForURL('**/trips');
      await page.goto('/community');
      const entry=page.locator('.tm-feed-entry').first();
      const board=page.locator('.tm-group-boards').first();
      const authors=page.locator('.tm-discover-authors').first();
      const bar=page.locator('.tm-community-header .tm-page-tabs');
      const tab=i=>bar.locator('button').nth(i);
      const activate=async i=>{
        await tab(i).focus();
        await page.keyboard.press('Enter');
        await bar.locator('button[aria-pressed=true]').nth(0).waitFor();
        await page.waitForFunction(n=>document.querySelector('.tm-community-header .tm-page-tabs').dataset.source===String(n),i);
      };
      const measure=async (start=Date.now())=>{
        await page.waitForFunction(()=>{
          const button=document.querySelector('.tm-community-header button[aria-pressed=true]');
          return button && getComputedStyle(button,'::after').opacity==='1';
        },undefined,{timeout:1500});
        return bar.evaluate(n=>{
        const active=n.querySelector('button[aria-pressed=true]');
        const line=getComputedStyle(active,'::after');
        return {source:n.dataset.source,focused:active===document.activeElement,
          pressed:n.querySelectorAll('button[aria-pressed=true]').length,
          target:Math.min(...Array.from(n.children,b=>Math.min(b.offsetHeight,b.offsetWidth))),
          overflow:Math.max(document.documentElement.scrollWidth-innerWidth,n.scrollWidth-n.clientWidth),
          duration:parseFloat(line.transitionDuration)*1000,
          clearance:parseFloat(line.bottom),marker:line.content!=='none'&&line.opacity==='1'&&parseFloat(line.borderBottomWidth)>=2};
        }).then(state=>({...state,elapsedMs:Date.now()-start}));
      };
      await entry.waitFor();
      await page.evaluate(()=>document.fonts.ready);
      let hold;
      await page.route(/\/v1\/community\?.*mode=following/,async route=>{
        if(!hold)return route.fallback();
        const next=hold;
        hold=null;
        next.seen();
        await next.release;
        // The old page may already have been cancelled by the client.
        await route.continue().catch(()=>{});
      });
      for(const [width,height,theme] of [[1440,900,'light'],[390,844,'dark'],[350,700,'light']])for(const reduced of [false,true]){
        await page.setViewportSize({width,height});
        await page.emulateMedia({colorScheme:theme,reducedMotion:reduced?'reduce':'no-preference'});
        await entry.waitFor();
        const first=await entry.locator('a.tm-post-action-icon').first().getAttribute('href');
        const row={engine,width,theme,reduced};
        runs.push(row);
        let switched;
        const waiting=Promise.withResolvers(),gate=Promise.withResolvers();
        hold={seen:waiting.resolve,release:gate.promise};
        try{
          await activate(1);
          await Promise.race([waiting.promise,page.waitForTimeout(2500)]);
          assert.equal(hold,null);
          row.previousHidden=!(await entry.isVisible());
          switched=Date.now();
          await activate(2);
          await board.waitFor();
        }finally{gate.resolve()}
        row.groups=await measure(switched);
        if(engine==='edge'&&reduced){
          await page.emulateMedia({forcedColors:'active'});
          row.forced=await measure();
          if(width===350)await page.screenshot({path:out+'contrast.png'});
          await page.emulateMedia({forcedColors:'none'});
        }
        row.isolated=await board.isVisible()&&!await authors.isVisible()&&!await entry.isVisible();
        if(engine==='edge'&&!reduced)await page.screenshot({path:out+'group-'+width+'.png'});
        switched=Date.now();
        await activate(1);
        await authors.waitFor();
        row.following=await measure(switched);
        switched=Date.now();
        await activate(0);
        await entry.waitFor();
        row.home=await measure(switched);
        row.same=await entry.locator('a.tm-post-action-icon').first().getAttribute('href')===first;
        console.log(engine,width,reduced,row.previousHidden,row.isolated,row.same,JSON.stringify(row.groups));
      }
      if(engine==='chrome')await checkSparse(page,out);
    }finally{await browser.close()}
  }
  await writeFile(out+'result.json',JSON.stringify({runs,errors},null,2)+'\n');
  assert.deepEqual(errors,[]);
  for(const row of runs){
    if(row.forced)assert(row.forced.marker&&row.forced.focused);
    assert(row.previousHidden&&row.isolated&&row.same,JSON.stringify(row));
    for(const [i,state] of [row.home,row.following,row.groups].entries()){
      assert.equal(state.source,String(i));
      assert(state.focused&&state.pressed===1&&state.target>=44&&!state.overflow,JSON.stringify(state));
      assert(state.clearance>=5&&state.marker&&(row.reduced?state.duration<=1:state.duration>=160&&state.duration<=220),JSON.stringify(state));
    }
  }
}

async function checkSparse(page,out){
  const {getFirebaseAdmin,usesFirebaseEmulators}=await import('../services/api/lib/firebase-admin.mjs');
  assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert(usesFirebaseEmulators());
  const {db}=getFirebaseAdmin();
  const batch=db.batch();
  const reader=db.collection('beta2Accounts/beta2-demo-owner/following');
  const author='beta2-demo-companion';
  const relation=reader.doc(author);
  batch.create(relation,{since:100});
  for(let i=0;i<61;i++)batch.create(reader.doc('a-example-'+i),{since:100});
  for(let i=0;i<=80;i++){
    batch.create(db.doc('beta2Posts/0000000000-gap-'+String(i).padStart(3,'0')),{
      uid:i===80?author:'beta2-demo-viewer',createdAt:Date.now()-10000-i,
      kind:'status',placeIds:['da-lat'],body:i===80?'Mình hẹn nhau bên hồ lúc bảy giờ nhé.':'Bài của tài khoản khác',
      mediaIds:[],visibility:i===80?'followers':'public',withdrawn:false,
    });
  }
  await batch.commit();
  const requests=[];
  page.on('response',r=>{
    const u=new URL(r.url());
    if(u.pathname==='/v1/community'&&u.searchParams.get('mode')==='following')requests.push(r.status());
  });
  await page.goto('/community?feed=following');
  const more=page.locator('.tm-result-next button');
  await more.waitFor();
  await page.getByText('Chưa có bài phù hợp trên trang này.',{exact:true}).waitFor();
  assert.equal(await page.locator('.tm-feed-entry,.tm-discover-authors').count(),0);
  assert.deepEqual(requests,[200,200,200,200]);
  await page.screenshot({path:out+'sparse.png'});
  await more.focus();
  await page.keyboard.press('Enter');
  const message=page.getByText('Mình hẹn nhau bên hồ lúc bảy giờ nhé.',{exact:false}).first();
  await message.waitFor();
  assert.equal(await page.getByText('Bài của tài khoản khác').count(),0);
  assert.equal(requests.length,5);
  await page.screenshot({path:out+'loaded.png'});
  const initial=requests.slice();
  const suggestions=page.locator('.tm-discover-authors');
  await relation.delete();
  await page.reload();
  await more.or(suggestions).first().waitFor();
  assert.equal(await message.count(),0);
  if(await more.isVisible())await more.click();
  await suggestions.waitFor();
  assert.equal(await page.locator('.tm-feed-entry').count(),0);
  const afterRemoval=requests.slice(initial.length);
  assert(afterRemoval.length>0&&afterRemoval.every(status=>status===200));
  // 61 -> 60 switches to the bounded author query. No global page or
  // "load more" is expected because none of these demo edges have posts.
  await reader.doc('a-example-0').delete();
  await page.reload();
  await suggestions.waitFor();
  assert.equal(await page.locator('.tm-feed-entry,.tm-result-next button').count(),0);
  await page.screenshot({path:out+'unfollowed.png'});
  const at60=requests.slice(initial.length+afterRemoval.length);
  assert.deepEqual(at60,[200]);
  await writeFile(out+'sparse.json',JSON.stringify({width:350,engine:'chrome',initial,afterRemoval,at60,removed:true},null,2)+'\n');
}
