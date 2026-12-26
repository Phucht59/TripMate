// Exercise the built HTML with the application module deliberately held back.
// Use a local production build. No account, API or hosting writes.
import {chromium, webkit} from 'playwright-core';
import assert from 'node:assert/strict';
import {join} from 'node:path';

const root=process.argv[2];
assert(root,'Pass the built public directory');
const site='https://heytripmate.me';
for(const engine of ['chromium','webkit']){
  const driver=engine==='chromium'?await chromium.launch({channel:'msedge'}):await webkit.launch();
  try{
    for(const mode of ['fresh','desktop','returning','restored','filtered','blocked','offline','saved-language']){
      const page=await driver.newPage(mode==='desktop'?{viewport:{width:1440,height:950}}:
        {viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true});
      page.setDefaultTimeout(7000);
      const errors=[],calls=[];
      page.on('pageerror',e=>errors.push(e.name));
      await page.addInitScript(mode=>{
        if(mode==='returning')localStorage.setItem('existing','1');
        if(mode==='restored')history.replaceState({key:'back'},'');
        if(mode==='saved-language')localStorage.setItem('tripmate.language','en');
        if(mode==='blocked')Object.defineProperty(window,'indexedDB',{get(){throw Error('unavailable')}});
        if(mode==='offline')Object.defineProperty(navigator,'onLine',{value:false});
      },mode);
      let resume;
      const held=new Promise(resolve=>{resume=resolve});
      try{
        await page.route('**/*',async r=>{
          const u=new URL(r.request().url());
          if(u.origin===site){
            if(/^\/assets\/index-[\w-]+\.js$/.test(u.pathname))await held;
            const file=u.pathname.startsWith('/assets/')?u.pathname:u.pathname==='/'?'index.html':'explore.html';
            return r.fulfill({path:join(root,file)});
          }
          if(u.origin==='https://api.heytripmate.me' && u.pathname==='/v1/discovery'){
            const headers=await r.request().allHeaders();
            calls.push({private:!!(headers.authorization||headers.cookie),session:u.searchParams.get('session')});
            return r.fulfill({headers:{'access-control-allow-origin':site,'cache-control':'private, no-store'},
              json:{items:[],nextCursor:null,fallback:false}});
          }
          return r.abort();
        });
        if(mode==='desktop'){
          await page.goto(site+'/',{waitUntil:'commit'});
          const guest=page.locator('.tm-guest-start a[href="/explore"]');
          await guest.waitFor();
          const before=await guest.boundingBox();
          resume();
          await page.locator('input[name="email"]').waitFor();
          const after=await guest.boundingBox();
          assert(before && after && Math.abs(after.y-before.y)<2,'Guest link shifted when login became ready');
          assert.deepEqual(errors,[]);
          console.log(engine,mode,'OK');
          continue;
        }
        if(mode==='fresh'){
          await page.goto(site+'/',{waitUntil:'commit'});
          const link=page.locator('[data-public-entry] a[href="/explore"]');
          await link.waitFor();
          assert.equal(await page.locator('input,button').count(),0);
          assert.equal(calls.length,0);
          await link.evaluate(anchor=>anchor.click());
          await page.waitForURL('**/explore',{waitUntil:'commit'});
        }else await page.goto(site+'/explore'+(mode==='filtered'?'?q=hue':''),{waitUntil:'commit'});
        await page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('discovery-start-')),null,{polling:50});
        if(mode==='fresh'){
          await page.waitForFunction(()=>!!window.tripmateOpening,null,{polling:50});
          const early=await page.evaluate(()=>window.tripmateOpening.visit);
          await page.waitForFunction(async()=>!!(await window.tripmateOpening.result),null,{polling:50});
          assert.deepEqual(calls,[{private:false,session:early+'_default_v2_0'}]);
          resume();
          await page.waitForFunction(()=>window.tripmateExploreStarted && !window.tripmateOpening);
          await page.waitForTimeout(300);
          assert.equal(calls.length,1,'The first page should use the original guest request');
        }else{
          await page.waitForTimeout(150);
          assert.deepEqual(calls,[]);
        }
        assert.deepEqual(errors,[]);
        console.log(engine,mode,'OK');
      }finally{await page.close();resume()}
    }
  }finally{await driver.close()}
}
