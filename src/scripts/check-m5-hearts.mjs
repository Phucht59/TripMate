import {chromium,webkit,firefox} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

export async function checkHearts({baseURL,out,f}){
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
      let mode,release,requests,committed,reads;
      page.on('request',r=>{
        if(mode!=='send'&&r.method()==='GET'&&/\/v1\/posts\/[^/]+$/.test(r.url()))reads++;
      });
      await page.route('**/v1/posts/*/heart',async r=>{
        if(r.request().method()!=='PUT')return r.fallback();
        requests.push(r.request().postDataJSON().enabled);
        if(mode==='send')return r.continue();
        if(mode==='hold')await new Promise(resolve=>{release=resolve});
        if(mode==='lost')committed=(await r.fetch()).status();
        await r.fulfill({status:503,json:{error:{code:'unavailable'}}});
      });
      const entry=page.locator('.tm-feed-entry').filter({has:page.locator('.tm-heart')}).first();
      const button=entry.locator('.tm-heart').first();
      const state=()=>button.evaluate(n=>({
        focused:document.activeElement===n,busy:n.getAttribute('aria-busy')==='true',
        disabled:n.getAttribute('aria-disabled')==='true',pressed:n.getAttribute('aria-pressed')==='true',
        count:Number(n.textContent),name:n.getAttribute('aria-label'),
        size:Math.round(Math.min(n.offsetWidth,n.offsetHeight))
      }));
      const settled=async pressed=>{
        await entry.locator('.tm-heart[aria-pressed="'+pressed+'"]:not([aria-busy=true]):enabled').first().waitFor();
        return state();
      };
      const press=k=>page.keyboard.press(k);
      for(const [width,height,theme] of [[1440,900,'light'],[390,844,'dark']])for(const reduced of [false,true]){
        await page.setViewportSize({width,height});
        await page.emulateMedia({colorScheme:theme,reducedMotion:reduced?'reduce':'no-preference'});
        await page.goto('/community');
        await button.waitFor();
        await page.evaluate(()=>document.fonts.ready);
        await button.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        const initial=await state();
        assert.equal(initial.pressed,false);
        const link=await entry.locator('a.tm-post-action-icon').first().getAttribute('href');
        const row={engine,width,theme,reduced,initial};
        runs.push(row);
        requests=[];reads=0;mode='hold';release=undefined;committed=undefined;
        const started=page.waitForRequest(r=>r.method()==='PUT'&&r.url().endsWith('/heart'));
        await button.focus();
        await press('Enter');
        await started;
        row.duration=await button.locator('svg').evaluate(n=>parseFloat(getComputedStyle(n).animationDuration)*1000);
        row.waiting=await state();
        if(row.waiting.focused){await press('Enter');await press('Space')}
        await button.evaluate(n=>n.click());
        await page.waitForTimeout(120);
        row.writesWhileBusy=requests.length;
        if(engine==='edge'&&!reduced)await page.screenshot({path:out+'pending-'+width+'.png'});
        release();
        row.rollback=await settled(false);
        console.log(engine,width,reduced,row.duration,row.rollback.focused);
        const alert=entry.locator('.tm-heart-error[role=alert]');
        await alert.waitFor();
        row.error=await alert.innerText();
        row.overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        if(engine==='edge'&&!reduced)await page.screenshot({path:out+'retry-'+width+'.png'});
        row.readAfterFailure=reads;
        mode='lost';
        const lost=page.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith('/heart')&&r.status()===503);
        await press('Space');
        await lost;
        row.committed=committed;
        row.lost=await settled(true);
        row.readAfterLost=reads;
        assert.equal(await alert.count(),0);
        mode='send';

        await page.reload();
        await button.waitFor();
        row.reloadAnimation=await button.locator('svg').evaluate(n=>getComputedStyle(n).animationName);
        row.reloaded=await settled(true);
        assert.equal(await entry.locator('a.tm-post-action-icon').first().getAttribute('href'),link);
        await button.focus();
        await press('Space');
        row.undo=await settled(false);
        await page.reload();
        row.restored=await settled(false);
        row.requests=requests;
        assert.deepEqual(requests,[true,true,false]);
      }
    }finally{await browser.close()}
  }
  await writeFile(out+'result.json',JSON.stringify({runs,errors},null,2)+'\n');
  assert.deepEqual(errors,[]);
  for(const row of runs){
    assert.match(row.error,/Nhấn Thích để thử lại/);
    assert.equal(row.overflow,0);
    assert.equal(row.writesWhileBusy,1);
    assert(row.waiting.focused&&row.waiting.busy&&row.waiting.disabled);
    assert(row.reduced?row.duration<=1:row.duration>=180&&row.duration<=220);
    assert.equal(row.readAfterFailure,1);
    assert.equal(row.readAfterLost,2);
    assert.equal(row.reloadAnimation,'none');
    assert.equal(row.committed,200);
    for(const k of ['waiting','rollback','lost','reloaded','undo','restored']){
      const n=row[k],on=['waiting','lost','reloaded'].includes(k);
      assert.equal(n.pressed,on);
      assert.equal(n.count,row.initial.count+Number(on));
      assert.equal(n.name,on?'Bỏ thích':'Thích bài viết');
      assert(n.size>=44);
      if(k!=='reloaded'&&k!=='restored')assert(n.focused);
    }
  }
}
