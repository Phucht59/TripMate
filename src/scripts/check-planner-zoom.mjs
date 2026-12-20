import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright-core';

import { createServer } from 'vite';
import { execFileSync } from 'node:child_process';
import { rm } from 'node:fs/promises';
const variant=process.argv[2];
assert(['before','after'].includes(variant));
const base='http://127.0.0.1:4391';
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({cacheDir:'node_modules/.vite-planner-zoom',plugins:variant==='before'?[{
  name:'zoom-baseline',enforce:'pre',
  load(id){
    const file=id.split('?')[0].replaceAll('\\','/').split('/apps/web/src/')[1];
    if(['features/Planner.tsx','journal.css','lib/english.ts'].includes(file))
      return execFileSync('git',['show','8f4be25:src/apps/web/src/'+file],{encoding:'utf8'});
  }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4391,strictPort:true,hmr:false}});
const work = await mkdtemp(resolve(tmpdir(), 'tripmate-browser-zoom-'));
const extension = resolve(work, 'extension');
await mkdir(extension);
await writeFile(resolve(extension, 'manifest.json'), JSON.stringify({ manifest_version: 3, name: 'TripMate local zoom check', version: '1.0',
  permissions: ['tabs'], background: { service_worker: 'zoom.js' } }));
await writeFile(resolve(extension, 'zoom.js'), 'chrome.runtime.onInstalled.addListener(() => {});');
const context = await chromium.launchPersistentContext(resolve(work, 'profile'), { channel: 'msedge', viewport: null, headless: true,
  args: ['--disable-features=DisableLoadExtensionCommandLineSwitch', '--disable-extensions-except=' + extension,
    '--load-extension=' + extension, '--window-size=1280,900'] });

try {
  await server.listen();
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 5000 });
  const view = () => page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio, scrollWidth: document.documentElement.scrollWidth }));
  const zoom = async factor => {
    const result = await worker.evaluate(async ({ start, factor }) => {
      const tabs = await chrome.tabs.query({});
      const tab = tabs.find(({ url }) => url?.startsWith(start + '/'));
      await chrome.tabs.setZoom(tab.id, factor);
      return chrome.tabs.getZoom(tab.id);
    }, { start: base, factor });
    assert(Math.abs(result-factor)<1e-6);
    await page.waitForFunction(value => Math.abs(devicePixelRatio-value)<1e-6, factor);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const dimensions = await view();
    assert.equal(dimensions.scrollWidth, dimensions.width);
    return dimensions;
  };
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/v1/**',r=>{
    const path=new URL(r.request().url()).pathname.slice(3);
    const trip={id:'short',title:'Hội An cuối tuần',destination:'Hội An',state:'OPEN',revision:1,startDate:'2026-12-13',endDate:'2026-12-15',timezone:'Asia/Ho_Chi_Minh'};
    const json=path==='/trips/short'?{trip,role:'OWNER',activities:[{id:'first',date:trip.startDate,title:'Dạo phố cổ',time:'07:00'}]}
      :path.endsWith('/private')?{stopNotes:{}}:path.endsWith('/overview')?{sharedActual:{},budget:null}
      :path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:{items:[],nextCursor:null};
    return r.fulfill({json});
  });
  await page.goto(base+'/community');
  await page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
  await page.locator('.tm-mobile-bottom button,.tm-shell').first().waitFor();
  await page.evaluate(()=>{history.pushState({},'', '/trips/short/planner');dispatchEvent(new PopStateEvent('popstate'))});
  const add=page.locator('.tm-add-day-stop');
  await add.waitFor();
  await page.locator('.tm-day-line .tm-add-day-stop').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  for(const theme of ['dark','light']){
    const dir='../docs/refinement/zoom/'+variant+'/'+theme;
    await mkdir(dir,{recursive:true});
    const cdp=await context.newCDPSession(page);
    const shot=async name=>writeFile(dir+'/'+name+'.png',Buffer.from((await cdp.send('Page.captureScreenshot')).data,'base64'));
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    const rows=[];
    for(const lang of ['vi','en']){
      await page.evaluate(async lang=>(await import('/src/lib/language.ts')).useLanguage.getState().select(lang),lang);
      for(const factor of [1,1.25,1.5,2,2.5,3,4]){
        const view=await zoom(factor);
        await add.focus();
        await page.keyboard.press('Shift+Tab');
        await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
        await page.keyboard.press('Tab');
        await page.waitForTimeout(120);
        const keyboard=await add.evaluate(b=>{
          const r=b.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return {focus:b===document.activeElement,hit:b.contains(top),y:r.y,cover:top?.closest('header,nav,footer')?.className};
        });
        if([1.5,2].includes(factor)||!keyboard.hit)await shot(lang+'-tab-'+factor);
        await add.evaluate(b=>b.scrollIntoView({block:'center',behavior:'instant'}));
        await page.waitForTimeout(120);
        const metrics=await add.evaluate(b=>{
          const box=b.getBoundingClientRect(),icon=b.querySelector('svg').getBoundingClientRect(),title=b.parentElement.querySelector('h2').getBoundingClientRect();
          const range=document.createRange();range.selectNodeContents(b.lastChild);
          const text=range.getBoundingClientRect();
          const center=r=>r.y+r.height/2;
          return {y:box.y,cover:document.elementFromPoint(box.x+box.width/2,center(box))?.className,label:b.innerText,offset:center(icon)-center(text),heading:center(icon)-center(title),height:box.height,clip:b.scrollWidth>b.clientWidth+1,
            hit:b.contains(document.elementFromPoint(box.x+box.width/2,center(box))),radii:[b,document.querySelector('.tm-plan-day-list button'),document.querySelector('.tm-trip-publish')].map(el=>el?getComputedStyle(el).borderRadius:null)};
        });
        rows.push({keyboard,lang,factor,...view,...metrics});
        if([1,2,4].includes(factor))await shot(lang+'-'+factor);
      }
    }
    console.table(rows.slice(0,7).map(({factor,width,offset,heading,hit})=>({factor,width,offset,heading,hit})));
    await zoom(1);
    const states={};
    const capture=async(name,el=add)=>{
      await page.waitForTimeout(210);
      states[name]=await el.evaluate(el=>{
        const s=getComputedStyle(el);
        return [s.color,s.backgroundColor,s.outline,s.textDecoration,s.opacity,s.transform,s.borderRadius,el.matches(':focus-visible'),el.matches(':active'),el.matches(':disabled')];
      });
      await shot(name);
    };
    await page.mouse.move(1,1);await capture('normal');
    await add.hover();await capture('hover');
    await page.mouse.down();await capture('pressed');await page.mouse.move(1,1);await page.mouse.up();
    await add.focus();await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');
    await capture('focus');
    await add.press('Enter');
    const submit=page.locator('button[form][type=submit]:disabled').first();
    await submit.waitFor();await capture('disabled',submit);
    states.titleFocus=await page.locator('.tm-writing-title input').evaluate(el=>el===document.activeElement);
    await page.keyboard.press('Escape');
    states.escaped=!(await submit.isVisible());
    states.returned=await add.evaluate(b=>document.activeElement===b);
    if(!states.escaped)await page.locator('.tm-planner-inspector .tm-icon-button').first().click();
    await add.press('Enter');
    const field=page.locator('.tm-writing-title input');
    await field.fill('Hẹn ở bến sông');
    await field.press('Escape');
    assert.equal(await field.inputValue(),'Hẹn ở bến sông');
    await page.locator('.tm-planner-inspector .tm-icon-button').first().click();
    await writeFile(dir+'/report.json',JSON.stringify({browser:context.browser()?.version(),theme,rows,states,errors},null,2));
    assert.deepEqual(errors,[]);
    if(variant==='after'){
      assert(rows.every(r=>r.keyboard.focus && r.keyboard.hit && !r.clip && r.hit && Math.abs(r.offset)<1.1));
      assert(states.titleFocus && states.escaped && states.returned);
      assert(states.focus[7] && states.pressed[8] && states.disabled[9]);
      assert.notEqual(states.hover[3],states.normal[3]);
      assert.notEqual(states.pressed[4],states.hover[4]);
    }
  }
}finally{
  await context.close();
  await server.close();
  if(work.startsWith(resolve(tmpdir(),'tripmate-browser-zoom-')))await rm(work,{recursive:true,force:true});
}
