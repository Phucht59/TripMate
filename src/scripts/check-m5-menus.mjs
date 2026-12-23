import {chromium,webkit,firefox} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

export async function checkMenus({baseURL,out,f}){
  const runs=[],errors=[];
  for(const [engine,driver,options] of [['edge',chromium,{channel:'msedge'}],['webkit',webkit,{}],['firefox',firefox,{}],['chrome',chromium,{channel:'chrome'}]]){
    const browser=await driver.launch({headless:true,...options});
    const page=await browser.newPage({baseURL,ignoreHTTPSErrors:true,serviceWorkers:'block',locale:'vi-VN'});
    page.setDefaultTimeout(7000);
    try{
      await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
      page.on('pageerror',e=>errors.push([engine,e.name]));
      await page.goto('/trips');
      await page.locator('[name=email]').fill(f.accounts[0]);
      await page.locator('[name=password]').fill(f.password);
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await page.waitForURL('**/trips');
      await page.goto('/community');
      const menu=page.locator('.tm-feed-entry .tm-post-menu').first();
      const trigger=menu.locator('summary');
      const panel=menu.locator('.tm-action-menu-panel');
      await trigger.waitFor();
      await page.evaluate(()=>document.fonts.ready);
      const press=k=>page.keyboard.press(k);
      for(const [width,height,theme] of [[1440,900,'light'],[390,844,'dark'],[568,320,'light'],[350,690,'light']]){
        await page.setViewportSize({width,height});
        for(const reduced of [false,true]){
          const row={engine,width,height,reduced};
          runs.push(row);
          await page.emulateMedia({colorScheme:theme,reducedMotion:reduced?'reduce':'no-preference'});
          await page.waitForTimeout(180);
          await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
          await trigger.focus();
          await press('ArrowDown');
          row.entry=await panel.evaluate(n=>n.contains(document.activeElement));
          row.open=await panel.evaluate(n=>Math.max(0,...n.getAnimations().map(a=>a.effect.getTiming().duration)));
          await page.waitForTimeout(260);
          const measure=()=>panel.evaluate(n=>{
            const t=n.closest('details').querySelector('summary').getBoundingClientRect();
            const b=n.getBoundingClientRect();
            const bar=document.querySelector('.tm-mobile-bottom');
            const bottom=bar.offsetHeight?bar.getBoundingClientRect().top:innerHeight;
            const top=Math.max(...[...document.querySelectorAll('.tm-topbar,.tm-mobile-utility')].map(el=>el.getBoundingClientRect().bottom));
            const a=document.activeElement.getBoundingClientRect();
            const hit=document.elementFromPoint(a.x+a.width/2,a.y+a.height/2);
            return {
              trigger:Math.round(Math.min(t.width,t.height)),
              minimum:Math.round(Math.min(...[...n.querySelectorAll('a,button')].map(el=>el.getBoundingClientRect().height))),
              inside:b.left>=0 && b.right<=innerWidth+1 && b.top>=top-1 && b.bottom<=bottom+1,
              focus:n.contains(document.activeElement)&&document.activeElement.contains(hit),
              width:Math.round(b.width),height:Math.round(b.height),
              offset:Math.round(Math.min(Math.abs(t.top-b.bottom),Math.abs(t.bottom-b.top),Math.abs(t.left-b.right)))
            };
          });
          row.first=await measure();
          if(engine==='edge'&&!reduced)await page.screenshot({path:out+'post-'+width+'.png'});
          await press('End');await page.waitForTimeout(120);
          row.last=await measure();
          await press('Escape');
          row.close=await panel.evaluate(n=>Math.max(0,...n.getAnimations().map(a=>a.effect.getTiming().duration)));
          row.inactive=await panel.evaluate(n=>!n.getClientRects().length||getComputedStyle(n).pointerEvents==='none');
          row.closed=await trigger.evaluate(n=>document.activeElement===n&&!n.closest('details').open);
          await press('Enter');await press('ArrowDown');await press('Escape');await press('Enter');
          await page.waitForTimeout(275);
          row.reopened=await trigger.evaluate(n=>n.closest('details').open);
          await page.mouse.click(6,Math.round(height*.44));
          await page.waitForTimeout(200);
          row.outside=await menu.evaluate(n=>!n.open);
          if(!row.outside)await trigger.click();
          console.log(engine,width,reduced,row.open,row.close,row.first.minimum,row.first.focus,row.last.focus,row.outside);
        }
      }
    }catch(e){
      errors.push([engine,e.name]);
      console.log(engine,e.message.slice(0,150));
      await page.screenshot({path:out+engine+'-failure.png'}).catch(()=>{});
    }finally{await browser.close()}
  }
  await writeFile(out+'result.json',JSON.stringify({runs,errors},null,2)+'\n');
  assert.deepEqual(errors,[]);
  assert.equal(runs.length,32);
  for(const r of runs){
    assert(r.entry&&r.inactive&&r.closed&&r.reopened&&r.outside,JSON.stringify(r));
    assert(r.reduced?r.open<=1&&r.close<=1:r.open>=180&&r.open<=240&&r.close>=120&&r.close<=180,JSON.stringify(r));
    for(const m of [r.first,r.last])assert(m.inside&&m.focus&&m.offset<=8&&m.minimum>=44&&m.trigger>=44,JSON.stringify(r));
  }
}
