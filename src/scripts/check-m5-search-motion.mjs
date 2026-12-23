// Measure live UI transitions and interrupted reads/writes on the demo only.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';

const browsers=[['edge',chromium,{channel:'msedge'}],['chrome',chromium,{channel:'chrome'}],
  ['firefox',firefox,{}],['webkit',webkit,{}]];
const dishes='/v1/saved/place/hoi-an-cho';
const search='/v1/places';
const focused=loc=>loc.evaluate(el=>document.activeElement===el);
function begin(){
  const bar=document.getElementById('explore-filters');
  const button=[...bar.querySelectorAll('button')].find(b=>b.innerText==='Địa điểm');
  const start=performance.now(), frames=[], events=[];
  const capture=e=>events.push([e.type,Math.round(performance.now()-start),e.propertyName??null]);
  const names=['keydown','keyup','transitionstart','transitionend','transitioncancel'];
  names.forEach(name=>button.addEventListener(name,capture));
  let id;
  const sample=()=>{
    const style=getComputedStyle(button);
    frames.push([Math.round(performance.now()-start),style.scale,style.backgroundColor]);
    id=requestAnimationFrame(sample);
  };
  sample();
  window.endChip=()=>{
    cancelAnimationFrame(id);
    names.forEach(name=>button.removeEventListener(name,capture));
    delete window.endChip;
    return {events,frames};
  };
}
async function measure(page,row,out){
  const {engine,reduced,width}=row;
  await page.setViewportSize({width,height:width===390?844:900});
  await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference',colorScheme:reduced?'dark':'light'});
  await page.goto('/explore');
  const l=s=>page.locator(s);
  const tiles=l('.tm-moment[data-kind=place]');
  const chip=l('#explore-filters').getByRole('button',{name:'Địa điểm',exact:true});
  const input=l('.tm-explore-search input');
  await tiles.first().waitFor();await page.evaluate(()=>document.fonts.ready);
  await chip.focus();await page.waitForTimeout(250);
  await page.evaluate(begin);
  await page.keyboard.down('Space');await page.waitForTimeout(145);await page.keyboard.up('Space');
  await page.waitForTimeout(265);
  row.chip=await page.evaluate(()=>window.endChip());
  assert.equal(await chip.getAttribute('aria-pressed'),'true');
  assert(await focused(chip));
  if(reduced)assert(!row.chip.events.some(([e])=>e==='transitionstart'));
  const old=r=>new URL(r.url()).searchParams.get('query')==='Hà Nội';
  const received=Promise.withResolvers();
  let release;
  const stale=new Promise(r=>{release=r;});
  const intercept=async route=>{
    if(!old(route.request()))return route.continue();
    const response=await route.fetch();
    received.resolve(response.status());
    await stale;
    await route.fulfill({response}).catch(()=>{});
  };
  await page.route('**'+search+'?*',intercept);
  const sent=page.waitForRequest(old);
  await input.fill('Hà Nội');await sent;
  const timeout=setTimeout(()=>received.reject(new Error('missing held response')),9000);
  try{assert.equal(await received.promise,200);}finally{clearTimeout(timeout);}
  await input.fill('an sang hoi an');
  await l('.tm-discovery-wait').waitFor();
  const market=tiles.filter({hasText:'Chợ Hội An'});
  try{await market.waitFor();}finally{release();}
  await page.waitForTimeout(320);await page.unroute('**'+search+'?*',intercept);
  assert.equal(await tiles.count(),1);
  assert(await focused(input));
  assert.equal(await input.inputValue(),'an sang hoi an');
  assert.equal(await market.count(),1);
  row.search={heldResponse:200,staleIgnored:true,focus:true,count:1};
  const save=market.locator('button.tm-save-action');
  const ready=state=>market.locator('.tm-save-action[aria-disabled=false][aria-pressed="'+state+'"]').waitFor();
  await ready(false);
  let unblock;
  const hold=new Promise(r=>{unblock=r;});
  const writes=[];
  const onSave=async route=>{
    if(route.request().method()==='PUT'){
      writes.push(route.request().postDataJSON().enabled);
      if(writes.length===1)await hold;
    }
    return route.continue();
  };
  await page.route('**'+dishes,onSave);
  await save.focus();
  const sentSave=page.waitForRequest(r=>new URL(r.url()).pathname===dishes && r.method()==='PUT');
  await page.keyboard.press('Enter');await sentSave;
  try{
    await page.keyboard.press('Enter');await page.keyboard.press('Space');
    await page.waitForTimeout(180);
    assert.equal(await save.getAttribute('aria-busy'),'true');
    assert.equal(await save.getAttribute('aria-disabled'),'true');
    assert.equal(await save.getAttribute('aria-pressed'),'false');
    assert(await focused(save));
    assert.deepEqual(writes,[true]);
  }finally{unblock();}
  await ready(true);assert(await focused(save));
  assert.equal(await save.getAttribute('aria-label'),'Bỏ lưu');
  if(engine==='edge')await page.screenshot({path:out+'saved-'+width+'.png'});
  const notice=l('.tm-saved-notice a');
  await notice.waitFor();
  row.notice=await notice.evaluate(link=>{
    const style=getComputedStyle(link.parentElement);
    return {ms:parseFloat(style.animationDuration)*1000,name:style.animationName};
  });
  if(width===390){
    // Simulate a 320 px keyboard without shrinking the layout viewport.
    const vv=await page.evaluate(()=>{
      const vv=window.visualViewport;
      Object.defineProperty(vv,'height',{configurable:true,value:innerHeight-320});
      vv.dispatchEvent(new Event('resize'));
      return vv.height;
    });
    await page.waitForTimeout(220);
    const rect=await notice.boundingBox();
    Object.assign(row.notice,{visibleHeight:vv,bottom:Math.round(rect.y+rect.height),retained:await focused(save)});
    await page.evaluate(()=>{
      const vv=window.visualViewport;
      delete vv.height;
      vv.dispatchEvent(new Event('resize'));
    });
  }
  await page.keyboard.press('Enter');await ready(false);
  assert.equal(await save.getAttribute('aria-label'),'Lưu địa điểm');
  assert.deepEqual(writes,[true,false]);
  row.save = {writes,busyWhilePending:true,focus:true,restored:true};
  await page.unroute('**'+dishes,onSave);
  let refused=0,reads=0;
  const reject=route=>{
    if(route.request().method()==='PUT'){
      refused++;
      return route.fulfill({status:503,contentType:'application/json',body:'{"code":"authority-unavailable"}'});
    }
    reads++;return route.continue();
  };
  await page.route('**'+dishes,reject);
  await save.focus();await page.keyboard.press('Enter');
  const error=market.getByRole('alert');
  await error.waitFor();
  row.errorMs=await error.evaluate(n=>parseFloat(getComputedStyle(n).animationDuration)*1000);
  assert.equal(await save.getAttribute('aria-disabled'),'true');
  assert((await error.locator('p').innerText()).trim().length>0);
  row.layout=await market.evaluate(card=>{
    const box=selector=>card.querySelector(selector).getBoundingClientRect();
    const alert=box('[role=alert]'),button=box('.tm-save-action'),image=box('.tm-moment-photo');
    const retry=box('[role=alert] button');
    return {icon:[button.width,button.height],below:alert.top>=image.bottom,
      inside:alert.left>=image.left-1 && alert.right<=image.right+1,retryHeight:retry.height};
  });
  assert.deepEqual(row.layout.icon,[44,44]);
  assert(row.layout.below && row.layout.inside && row.layout.retryHeight>=44);
  await error.scrollIntoViewIfNeeded();
  if(engine==='edge' && reduced)await page.screenshot({path:out+'retry-'+width+'.png'});
  await error.getByRole('button').focus();
  await page.keyboard.press('Enter');
  await ready(false);
  assert.equal(await error.count(),0);assert(await focused(save));
  assert.equal(refused,1);assert(reads>=2);
  row.failure={refused,reads,backToUnsaved:true};
  await page.unroute('**'+dishes,reject);
  row.overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert.equal(row.overflow,0);
}
async function checkTheme(page,row,out){
  await page.goto('/settings');
  const group=page.getByRole('group',{name:'Chế độ giao diện'});
  await group.waitFor();
  const theme=async name=>{
    const btn=group.getByRole('button',{name,exact:true});
    await btn.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(230);
    const state=await btn.evaluate(n=>({
      page:document.documentElement.dataset.theme,focus:document.activeElement===n,
      pressed:n.getAttribute('aria-pressed'),height:n.offsetHeight,
      ms:parseFloat(getComputedStyle(n,'::after').animationDuration)*1000,
      overflow:document.documentElement.scrollWidth-innerWidth,
    }));
    assert(state.focus && state.pressed==='true' && !state.overflow);
    return state;
  };
  const first=await theme(row.reduced?'Sáng':'Tối');
  if(row.engine==='edge' && row.width===390)await page.screenshot({path:out+'theme-'+first.page+'.png'});
  await page.reload();await group.waitFor();
  const restored=await page.locator('html').getAttribute('data-theme');
  assert.equal(restored,first.page);
  const system=await theme('Theo hệ thống');
  assert.equal(first.page,row.reduced?'light':'dark');
  assert.equal(system.page,row.reduced?'dark':'light');
  row.theme={first,restored,system};
}

export async function checkSearchMotion({baseURL,out,f}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const runs=[],failures=[];
  for(const [engine,driver,options] of browsers){
    let browser,page;
    try{
      browser=await driver.launch({headless:true,...options});
      page=await browser.newPage({baseURL,locale:'vi-VN',ignoreHTTPSErrors:true,serviceWorkers:'block'});
      page.setDefaultTimeout(12000);
      await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
      page.on('pageerror',e=>failures.push({engine,error:e.name}));
      await page.goto('/trips');
      await page.locator('[name=email]').fill(f.accounts[0]);
      await page.locator('[name=password]').fill(f.password);
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await page.waitForURL('**/trips');
      for(const width of [1440,390])for(const reduced of [false,true]){
        const row={engine,version:browser.version(),width,reduced};
        runs.push(row);await measure(page,row,out);await checkTheme(page,row,out);
        console.log('checked',engine,width,reduced);
      }
    }catch(e){
      const location=e.stack?.split('\n').find(text=>text.includes('check-m5-search-motion'))?.split(':').slice(-2).join(':');
      failures.push({engine,error:e.name,location});
      console.error(engine,location,e.message.slice(0,170));
      await page?.screenshot({path:out+engine+'-error.png'}).catch(()=>{});
    }finally{await browser?.close();}
  }
  await writeFile(out+'result.json',JSON.stringify({runs,failures},null,2)+'\n');
  assert.equal(failures.length,0);
  assert.equal(runs.length,16);
  for(const {width,notice,reduced,errorMs,theme} of runs){
    if(width===390)assert(notice.bottom<=notice.visibleHeight && notice.retained);
    assert(reduced?notice.ms<1 && errorMs<1:notice.ms===160 && errorMs===150);
    for(const state of [theme.first,theme.system]){
      assert(state.height>=44 && (reduced?state.ms<1:state.ms===180));
    }
  }
}
