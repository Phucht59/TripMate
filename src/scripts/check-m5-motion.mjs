// Run on the built web app inside check-m1.ps1 -Case motion.
import {chromium, firefox, webkit} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

const cases = [
  ['edge', chromium, {channel:'msedge'}],
  ['chrome', chromium, {channel:'chrome'}],
  ['firefox', firefox, {}],
  ['webkit', webkit, {}],
];
const layouts = [[1440,900,'light'],[390,844,'dark'],[568,260,'light']];
const names = ['Viết bài','Bài viết gắn địa điểm','Tạo chuyến đi mới','Viết cẩm nang'];

function luminance(css) {
  const [r,g,b] = css.match(/[0-9.]+/g).slice(0,3).map(channel=>{
    const v=Number(channel)/255;
    return v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
  });
  return .2126*r+.7152*g+.0722*b;
}

function startSampling() {
  const samples=[];
  const events=[];
  let handle;
  const start=performance.now();
  function read() {
    const control = [...document.querySelectorAll('[data-create-trigger]')].find(n=>n.offsetWidth);
    const menu = document.querySelector('.tm-create-popover');
    const matrix = new DOMMatrix(getComputedStyle(control.querySelector('svg')).transform);
    const angle = Math.atan2(matrix.b,matrix.a)*180/Math.PI;
    samples.push([+(performance.now()-start).toFixed(2),+angle.toFixed(2),menu ? +getComputedStyle(menu).opacity : null]);
    handle=requestAnimationFrame(read);
  }
  const key = e=>events.push([e.key,+(performance.now()-start).toFixed(2)]);
  document.addEventListener('keydown',key,true);
  handle=requestAnimationFrame(read);
  window.stopSampling=()=>{
    cancelAnimationFrame(handle);
    document.removeEventListener('keydown',key,true);
    delete window.stopSampling;
    return {samples,events};
  };
}

function focusDetails() {
  const item=document.activeElement;
  const panel=item.closest('.tm-create-popover');
  if (!panel) return {name:item.getAttribute('aria-label'),outside:true};
  const rect=item.getBoundingClientRect();
  const style=getComputedStyle(item);
  const box=panel.getBoundingClientRect();
  const color=style.outlineColor;
  const surface=getComputedStyle(panel).backgroundColor;
  const reach=parseFloat(style.outlineWidth)+parseFloat(style.outlineOffset);
  const room=Math.min(rect.left-box.left-panel.clientLeft,rect.top-box.top-panel.clientTop,
    box.left+panel.clientLeft+panel.clientWidth-rect.right,box.top+panel.clientTop+panel.clientHeight-rect.bottom);
  return {name:item.getAttribute('aria-label'),width:Math.round(rect.width),height:Math.round(rect.height),
    outline:style.outlineStyle,color,surface,focusVisible:item.matches(':focus-visible'),
    reach,room:+room.toFixed(1),clipped:reach>room+0.5,
    overflow:document.documentElement.scrollWidth-innerWidth};
}

async function scenario(page, entry, out) {
  const {engine,width,height,theme,reduced}=entry;
  const trigger=page.locator('[data-create-trigger]:visible');
  const panel=page.locator('.tm-create-popover');
  await page.setViewportSize({width,height});
  await page.emulateMedia({colorScheme:theme,reducedMotion:reduced?'reduce':'no-preference'});
  await page.waitForTimeout(300);
  const active=page.locator(':is(.tm-topbar,.tm-mobile-bottom) nav a[aria-current=page]:visible');
  entry.navigation=await active.evaluate(n=>{
    const marker=getComputedStyle(n,'::after');
    const cells=[...n.parentElement.querySelectorAll('.tm-nav-link')].map(el=>{
      const box=el.getBoundingClientRect(),icon=el.querySelector('svg').getBoundingClientRect();
      return {label:!!el.getAttribute('aria-label'),width:Math.round(box.width),height:Math.round(box.height),
        center:icon.height?Math.round(icon.top+icon.height/2-box.top-box.height/2):null};
    });
    return {path:n.pathname,ms:parseFloat(marker.animationDuration)*1000,mark:marker.content!=='none',cells};
  });
  assert.equal(entry.navigation.path,'/community');
  assert(entry.navigation.mark && (reduced ? entry.navigation.ms<1 : entry.navigation.ms===190));
  assert(entry.navigation.cells.every(c=>c.label && c.width>=44 && c.height>=44 && Math.abs(c.center??0)<=1));
  await trigger.focus();
  await page.evaluate(startSampling);
  await page.keyboard.press('Enter');
  await panel.waitFor();
  await page.waitForTimeout(320);
  entry.themeApplied=await page.locator('html').getAttribute('data-theme');
  assert.equal(entry.themeApplied,theme);
  entry.open=await trigger.evaluate(node=>{
    const panel=document.getElementById(node.getAttribute('aria-controls'));
    return {expanded:node.getAttribute('aria-expanded'),region:panel?.getAttribute('role'),
      inside:panel?.contains(document.activeElement),ms:panel?parseFloat(getComputedStyle(panel).transitionDuration)*1000:null};
  });
  assert(entry.open.expanded==='true' && entry.open.region==='region' && entry.open.inside);
  entry.items=[await page.evaluate(focusDetails)];
  for (let i=1;i<4;i++){
    await page.keyboard.press('ArrowDown');
    entry.items.push(await page.evaluate(focusDetails));
  }
  await page.keyboard.press('ArrowDown');
  entry.wrap=(await page.evaluate(focusDetails)).name;
  for (const item of entry.items) {
    const a=luminance(item.color),b=luminance(item.surface);
    item.contrast=+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(3);
    assert(item.contrast>=3);
  }
  if(!reduced && (height<320 || engine==='chrome'))await page.screenshot({path:out+engine+'-'+width+'.png'});
  await page.keyboard.press('Escape');
  entry.dismiss=await page.evaluate(()=>{
    const panel=document.querySelector('.tm-create-popover');
    const trigger=document.querySelector('button[data-create-trigger][aria-expanded=true]');
    return {inert:!panel || panel.inert,expanded:!!trigger,focus:document.activeElement.hasAttribute('data-create-trigger'),
      ms:panel?parseFloat(getComputedStyle(panel).transitionDuration)*1000:0};
  });
  assert(entry.dismiss.inert && !entry.dismiss.expanded && entry.dismiss.focus);
  await panel.waitFor({state:'hidden'});
  await page.waitForTimeout(290);
  const trace=await page.evaluate(()=>window.stopSampling());
  entry.trace=trace;
  entry.closeMs=await trigger.evaluate(node=>parseFloat(getComputedStyle(node.querySelector('svg')).transitionDuration)*1000);
  assert.equal(await trigger.getAttribute('aria-controls'),null);
  entry.focusAfterClose=await trigger.evaluate(n=>document.activeElement===n);
  entry.maxAngle=Math.max(...trace.samples.map(s=>s[1]));
  entry.minAngle=Math.min(...trace.samples.map(s=>s[1]));
  entry.intermediate=trace.samples.filter(([,deg,opacity])=>deg>0.5 && deg<44.5 || opacity>0 && opacity<1).length;
  assert.deepEqual(entry.items.map(m=>m.name),names);
  assert.equal(entry.wrap,names[0]);
  assert(entry.focusAfterClose);
  assert.equal(entry.maxAngle,45);
  assert.equal(trace.samples.at(-1)[1],0);
  assert.equal(trace.samples.at(-1)[2],null);
  if(reduced) {
    assert.equal(entry.intermediate,0);
    assert(entry.open.ms<1 && entry.closeMs<1);
  } else {
    assert(entry.open.ms===230 && entry.dismiss.ms===170);
    const beforeClose=trace.events.find(e=>e[0]==='Escape')[1];
    const mid=(s)=>s[2]>0 && s[2]<1;
    entry.openFrames=trace.samples.filter(s=>s[0]<beforeClose && mid(s)).length;
    entry.exitFrames=trace.samples.filter(s=>s[0]>beforeClose && mid(s)).length;
    assert(entry.openFrames && entry.exitFrames);
    assert.equal(entry.closeMs,170);
    assert(entry.intermediate>0);
  }
  await page.keyboard.press('Enter');
  await page.waitForTimeout(125);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);
  await page.keyboard.press('Enter');
  await page.locator('.tm-create-popover:not([inert])').waitFor();
  await page.keyboard.press('End');
  assert.equal((await page.evaluate(focusDetails)).name,names.at(-1));
  await page.keyboard.press('Home');
  assert.equal((await page.evaluate(focusDetails)).name,names[0]);
  await page.waitForTimeout(240);
  assert.equal(await panel.count(),1);
  assert.equal(await trigger.getAttribute('aria-expanded'),'true');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  entry.afterInterrupt=await trigger.evaluate(node=>({
    open:node.getAttribute('aria-expanded'),focus:document.activeElement===node,
    orphan:document.querySelectorAll('.tm-create-popover').length,
    running:node.getAnimations({subtree:true}).filter(a=>a.playState==='running').length,
  }));
  assert.deepEqual(entry.afterInterrupt,{open:'false',focus:true,orphan:0,running:0});
}

export async function checkMotion({baseURL,f,out}) {
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const runs=[];
  const failures=[],history=[];
  for(const [engine,driver,options] of cases) {
    let browser,page;
    try {
      browser=await driver.launch({headless:true,...options});
      page=await browser.newPage({baseURL,locale:'vi-VN',ignoreHTTPSErrors:true,serviceWorkers:'block'});
      page.setDefaultTimeout(14000);
      await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'
        ? route.continue():route.abort());
      page.on('pageerror',err=>failures.push(engine+' '+err.name));
      await page.goto('/trips');
      await page.locator('[name=email]').fill(f.accounts[0]);
      await page.locator('[name=password]').fill(f.password);
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await page.waitForURL('**/trips');
      await page.locator('[data-create-trigger]:visible').waitFor();
      await page.goto('/community');
      await page.locator('.tm-feed-entry').first().waitFor();
      await page.evaluate(()=>document.fonts.ready);
      for(const [width,height,theme] of layouts) for (const reduced of [false,true]){
        const item={engine,version:browser.version(),width,height,theme,reduced};
        runs.push(item);
        await scenario(page,item,out);
        console.log(engine,width,reduced,item.intermediate,item.themeApplied,item.items.map(i=>i.room));
      }
      for (const width of [390,1440]) {
        await page.setViewportSize({width,height:844});
        await page.emulateMedia({reducedMotion:'no-preference'});
        const trigger=page.locator('[data-create-trigger]:visible');
        const explore=page.locator('.tm-nav-link[href="/explore"]:visible');
        await explore.focus();
        await page.keyboard.press('Enter');
        await page.locator('.tm-explore-search input').waitFor();
        await page.waitForTimeout(270);
        const selected=await explore.evaluate(n=>n.getAttribute('aria-current')==='page' && document.activeElement===n);
        assert(selected);
        await trigger.click();
        await page.locator('.tm-create-popover').waitFor();
        await page.goBack();
        await page.waitForURL(url=>url.pathname==='/community');
        await page.locator('.tm-feed-entry').first().waitFor();
        await page.waitForTimeout(350);
        const focus=await trigger.evaluate(n=>document.activeElement===n);
        const panels=await page.locator('.tm-create-popover').count();
        history.push({engine,width,selected,focus,panels});
        assert(focus && !panels);
      }
    } catch(error) {
      console.error(engine,error.message.slice(0,230),error.stack?.split('\n').find(s=>s.includes('check-m5-motion'))?.split(':').slice(-2).join(':'));
      failures.push(engine+' '+error.name);
      if(page && !page.isClosed()) await page.screenshot({path:out+engine+'-failure.png'}).catch(()=>{});
    } finally {await browser?.close();}
  }
  const clipped=runs.filter(r=>r.items?.some(i=>i.clipped)).length;
  await writeFile(out+'result.json',JSON.stringify({runs,history,failures,clipped},null,2));
  assert.deepEqual(failures,[]);
  assert.equal(runs.length,24);
  assert.equal(history.length,8);
  for(const run of runs) for(const item of run.items) {
    assert(item.focusVisible && item.outline!=='none' && item.width>=44 && item.height>=44 && !item.overflow);
  }
  assert.equal(clipped,0,'Focus ring clipped by the menu');
}
