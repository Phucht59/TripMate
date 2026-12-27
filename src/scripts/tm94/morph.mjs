import assert from 'node:assert/strict';
import {firefox,webkit} from 'playwright-core';

export async function run({p,record,shot,browser,baseURL,dir,f}){
  const errors=[];
  const viewport={width:390,height:844};
  const context=await browser.newContext({baseURL,viewport,hasTouch:true,ignoreHTTPSErrors:true,
    locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',colorScheme:'light',reducedMotion:'no-preference',
    storageState:await p.context().storageState({indexedDB:true}),recordVideo:{dir,size:viewport}});
  const local=r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort();
  await context.route('**/*',local);
  const tab=await context.newPage(),video=tab.video();
  const inspect=page=>{page.setDefaultTimeout(8500);page.on('pageerror',e=>errors.push(e.name))};
  inspect(tab);inspect(p);
  const wait=t=>tab.waitForTimeout(t);
  const nav=tab.locator('.tm-mobile-bottom nav');
  const plus=tab.locator('[data-create-trigger]:visible');
  const trace=async()=>tab.evaluate(()=>{
    const start=performance.now(),frames=[];
    let id;
    const tick=()=>{
      const html=document.documentElement;
      if(html.dataset.composeMotion){
        const style=getComputedStyle(html,'::view-transition-group(tm-compose)');
        if(style.animationName!=='none')frames.push([Math.round(performance.now()-start),parseFloat(style.width),parseFloat(style.height)]);
      }
      id=requestAnimationFrame(tick);
    };tick();window.stopReading=()=>{cancelAnimationFrame(id);return frames};
  });
  const measure=async direction=>{
    await wait(650);
    const frames=await tab.evaluate(()=>window.stopReading());
    const heights=frames.map(r=>r[2]);
    await record({direction,frames});
    assert.ok(heights.filter(h=>h>220&&h<840).length>=2,direction);
    assert.equal(heights[0]<heights.at(-1),direction==='expand');
  };
  try{
    await tab.goto('/community');await tab.locator('.tm-post').first().waitFor();await wait(720);
    await plus.tap();await wait(590);await shot(tab,'popup');
    await trace();
    await tab.locator('#tm-create-actions a[href="/trips/new"]').tap();
    await tab.locator('.tm-trip-create').waitFor();
    await tab.screenshot({path:dir+'/middle.png'});
    await measure('expand');await shot(tab,'trip');
    await trace();await tab.locator('.tm-writing-header button').first().tap();
    await tab.waitForURL('**/community');await measure('collapse');
    await tab.locator('.tm-post').first().waitFor();await shot(tab,'returned');
    const resting=await nav.boundingBox();
    await tab.evaluate(()=>scrollBy({top:420,behavior:'smooth'}));await wait(920);
    const pinned=await nav.boundingBox();
    assert.ok(Math.abs(pinned.y-resting.y)<2 && pinned.width>200);
    const gap=viewport.height-pinned.y-pinned.height;
    assert.ok(gap>=0 && gap<36,'dock stays above the bottom inset');
    assert.equal(await nav.locator('a:visible').count(),4);
    await shot(tab,'pinned');
    await tab.evaluate(()=>scrollTo({top:0,behavior:'smooth'}));await wait(600);
    const {x,y,width}=await nav.boundingBox();
    const cdp=await context.newCDPSession(tab);
    const send=(type,n)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+width*n,y:y+26}]});
    await send('touchStart',.125);await wait(350);
    for(let i=1;i<=18;i++){await send('touchMove',.125+i/36);await wait(19)}
    await shot(tab,'drag');await send('touchEnd');await tab.waitForURL('**/trips');await wait(720);
    await shot(tab,'trips');
    await record({touch:true,pinnedAndDrag:true});
    await tab.goto('/places/ha-long');await tab.locator('.tm-show-grid').waitFor();await wait(860);
    await tab.locator('.tm-show-grid').tap();
    const grid=tab.locator('.tm-photo-collection');
    await grid.waitFor();await wait(800);await shot(tab,'gallery');
    assert.equal(await grid.locator('button').count(),4);
    await grid.locator('button').nth(1).tap();await wait(730);await shot(tab,'viewer');
    await tab.getByRole('button',{name:'Ảnh tiếp theo'}).tap();await wait(620);
    await tab.locator('.tm-place-lightbox [aria-label="Đóng"]').tap();await grid.waitFor({state:'hidden'});await wait(630);
    await tab.locator('.tm-place-index button[aria-haspopup="dialog"]').tap();
    await tab.locator('.tm-chapter-links button').filter({hasText:'Trước khi đi'}).tap();await wait(800);await shot(tab,'practical');
    const practical=await tab.locator('#practical').evaluate(n=>n.getBoundingClientRect().top);
    const bottom=await tab.locator('.tm-place-index').evaluate(n=>n.getBoundingClientRect().bottom);
    assert.ok(practical>=bottom-1 && practical<=bottom+16);await record({album:true,practical,bottom});
  } catch(e){await shot(tab,'failure').catch(()=>{});throw e}finally{
    await context.close();await video.saveAs(dir+'/motion.webm');await video.delete();
  }
  const sizes=[[390,844],[320,700],[768,1024],[1440,900]];
  const place=async(page,engine,id)=>{
    await page.goto('/places/'+id);await page.locator('.tm-place-tasks').waitFor();await page.waitForTimeout(580);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      for(const colorScheme of width===390?['dark','light']:['light']){
        await page.emulateMedia({colorScheme});await page.waitForTimeout(210);
        const result=await page.evaluate(()=>{
          const row=document.querySelector('.tm-place-tasks');
          const cells=Array.from(row.querySelectorAll('.tm-button'),el=>el.getBoundingClientRect());
          return {overflow:document.documentElement.scrollWidth-innerWidth,aligned:cells.every(c=>Math.abs(c.y-cells[0].y)<2&&c.width>=44&&c.height>=44),
            broken:Array.from(document.querySelectorAll('#intro img')).filter(img=>img.complete&&!img.naturalWidth).length};
        });
        await record({engine,id,width,colorScheme,...result});
        if(engine==='edge'||width===390)await shot(page,engine+'-'+id+'-'+width+'-'+colorScheme);
        assert.ok(result.overflow<=1&&result.aligned&&!result.broken,JSON.stringify({engine,id,width,...result}));
      }
    }
  };
  for(const id of ['hoi-an','ha-long','vn-bao-tang-quang-ninh'])await place(p,'edge',id);
  for(const [engine,host] of [['edge',browser],['webkit',webkit],['firefox',firefox]]){
    const other=engine==='edge'?host:await host.launch({headless:true});
    const ctx=await other.newContext({baseURL,viewport,locale:'vi-VN',ignoreHTTPSErrors:true,serviceWorkers:'block'});
    await ctx.route('**/*',local);
    const page=await ctx.newPage();inspect(page);
    let step='login';
    try{
      await page.goto('/trips');await page.locator('[name=email]').fill(f.accounts[0]);await page.locator('[name=password]').fill(f.password);
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();await page.waitForURL('**/trips');
      const trigger=page.locator('[data-create-trigger]:visible');
      for(const [n,selector,reduce=false] of [
        [0,'.tm-dialog-composer[open]'],[1,'.tm-story-compose[open]'],[1,'.tm-story-compose[open]',true],
        [2,'.tm-trip-create'],[3,'.tm-write-guide'],
      ]){
        step='load '+n;await page.goto('/community');await page.locator('.tm-post').first().waitFor();
        await page.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'});
        await trigger.click();await page.waitForTimeout(350);
        await page.evaluate(()=>{
          window.surfaces=[];
          const observe=new MutationObserver(()=>{
            const type=document.documentElement.dataset;
            if(type.composeMotion||type.surfaceMotion)window.surfaces.push(type.composeMotion||'surface');
          });
          observe.observe(document.documentElement,{attributes:true,attributeFilter:['data-compose-motion','data-surface-motion']});
        });
        step='start '+n;await page.locator('#tm-create-actions a').nth(n).click();step='entered '+n;
        await page.locator(selector).waitFor();await page.waitForTimeout(580);
        assert.equal(await page.locator('html[data-compose-motion],html[data-surface-motion]').count(),0);
        const modes=await page.evaluate(()=>[...new Set(window.surfaces)]);
        assert.equal(modes.length>0,!reduce,engine+' action '+n);
        step='back '+n;if(n>=2){await page.locator('.tm-writing-header button').first().click();await page.waitForURL('**/community');await page.waitForTimeout(500)}
        await record({engine,action:n,modes,reduced:reduce,completed:true});
      }
      if(engine!=='edge')await place(page,engine,'ha-long');
    }catch(e){await record({engine,step,error:e.message.slice(0,155)});await shot(page,engine+'-failure').catch(()=>{});throw e}finally{await ctx.close();if(other!==browser)await other.close()}
  }
  await record({errors});assert.deepEqual(errors,[]);
}
