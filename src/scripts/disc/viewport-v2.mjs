import assert from 'node:assert/strict';
import {_android} from 'playwright-core';

export async function mobile({f,report,baseURL,wait,shot}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const device=(await _android.devices({omitDriverInstall:true})).find(d=>d.serial()==='emulator-5584');
  assert(device);
  const shell=async cmd=>(await device.shell(cmd)).toString().trim();
  assert.equal(await shell('getprop ro.kernel.qemu'),'1');
  assert.equal(await shell('getprop ro.boot.qemu.avd_name'),'TripMate_Pixel_API35');
  const boot=process.env.TRIPMATE_REVIEW_SPKI;
  assert(boot && /^[A-Za-z0-9+/]{43}=$/.test(boot));
  const log=report.device={release:await shell('getprop ro.build.version.release'),size:await shell('wm size')};
  let ctx;
  try{
    ctx=await device.launchBrowser({viewport:null,locale:'vi-VN',serviceWorkers:'block',args:['--ignore-certificate-errors-spki-list='+boot]});
    const tab=await ctx.newPage();await tab.bringToFront();
    const cdp=await ctx.newCDPSession(tab);
    log.browser=(await cdp.send('Browser.getVersion')).product;
    // A read-only AVD can start with a previous local demo session in IndexedDB.
    for(const other of ctx.pages())if(other!==tab && other.url().startsWith(baseURL+'/'))await other.close();
    await cdp.send('Storage.clearDataForOrigin',{origin:baseURL,storageTypes:'indexeddb,local_storage'});
    tab.setDefaultTimeout(18000);
    tab.on('pageerror',e=>report.errors.push(e.name));
    await ctx.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
    await tab.goto(baseURL+'/trips');
    try{await tab.locator('[name=email]').waitFor()}
    catch(error){await shot('android-startup',tab);throw error}
    await tab.locator('[name=email]').fill(f.accounts[0]);
    await tab.locator('[name=password]').fill(f.password);
    await tab.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await tab.waitForURL('**/trips');
    await tab.goto(baseURL+'/explore');
    const grid=tab.locator('.tm-moment');
    await grid.first().waitFor();await wait(900);await shot('android',tab);
    const tap=async locator=>{
      await locator.scrollIntoViewIfNeeded();await wait(200);
      const r=await locator.boundingBox();assert(r);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    };
    const search=tab.locator('.tm-explore-search input');
    await tap(search);
    // Touch dispatch may finish before the Android keyboard connects to the field.
    await tab.waitForFunction(()=>document.activeElement===document.querySelector('.tm-explore-search input'));
    await wait(400);
    await cdp.send('Input.insertText',{text:'kayak'});
    await tab.waitForFunction(()=>document.querySelector('.tm-explore-search input')?.value==='kayak');
    await search.press('Enter');await wait(900);
    await shot('android-search',tab);
    const note=tab.locator('#note-tren-vinh');
    const link=grid.locator('a[href*="tren-vinh"]').first();await link.waitFor();
    await shell('input keyevent 111');await wait(400);await shot('android-query',tab);
    await tap(link);await note.waitFor();await wait(900);
    const trigger=note.locator('.tm-note-photo').first();
    const y=()=>note.locator('h3').first().evaluate(el=>el.getBoundingClientRect().top);
    await trigger.scrollIntoViewIfNeeded();await wait(450);
    const start=await y();await shot('android-note',tab);await tap(trigger);
    const caption=tab.locator('.tm-album-footer strong');await caption.waitFor();await wait(400);
    assert.match(await caption.innerText(),/2\s*\/\s*4/);
    await shot('android-album',tab);
    await tap(tab.locator('.tm-place-lightbox button[aria-label^="Đóng"]').first());
    await caption.waitFor({state:'hidden'});await wait(950);await shot('android-return',tab);
    log.kayak={start,end:await y(),focus:await trigger.evaluate(el=>document.activeElement===el)};
    assert(Math.abs(log.kayak.start-log.kayak.end)<=4 && log.kayak.focus);
  }finally{await ctx?.close();await device.close()}
}

export async function viewport({p,cdp,report,wait,shot}){
  p.setDefaultTimeout(11000);
  const cards=p.locator('.tm-moment');
  const menu=cards.first().locator('.tm-disc-options');
  const go=async()=>{await p.goto('/explore');await menu.waitFor();await wait(450)};
  report.layout=[];
  for(const [width,height] of [[320,700],[360,800],[390,844],[768,1024],[1280,800],[1440,900],[1528,647]]){
    await p.setViewportSize({width,height});
    for(const colorScheme of ['light','dark']){
      await p.emulateMedia({colorScheme,reducedMotion:colorScheme==='dark'?'reduce':'no-preference'});
      await go();
      await shot(colorScheme+'-'+width);
      if(width<=768)await p.addStyleTag({content:'html{font-size:125%!important}'});
      const sizes=await menu.evaluate(el=>{const r=el.getBoundingClientRect();return [r.width,r.height]});
      await menu.focus();await p.keyboard.press('Enter');await p.getByRole('dialog').last().waitFor();
      await p.keyboard.press('Escape');await wait(330);
      const row={width,colorScheme,sizes,restored:await menu.evaluate(el=>document.activeElement===el),
        clippedFilters:await p.locator('.tm-explore-filters').evaluate(el=>el.scrollWidth-el.clientWidth),
        overflow:await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)};
      report.layout.push(row);
      if(width===320 || width===768)await shot('zoom-'+colorScheme+'-'+width);
    }
  }
  await p.setViewportSize({width:390,height:844});
  await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  const route='**/assets/catalog/**';
  await cdp.send('Network.clearBrowserCache');
  await p.route(route,r=>r.abort());
  await go();await shot('no-image');
  const bad=await cards.locator('img').count();report.imagesLeft=bad;
  await p.unroute(route);
  await p.route(route,async r=>{await wait(800);await r.continue().catch(()=>{})});
  await go();await shot('slow');await wait(1450);await shot('loaded');
  await p.unroute(route);
  assert(report.layout.every(row=>row.restored && row.overflow<=1 && row.clippedFilters<=1 && Math.min(...row.sizes)>=44),JSON.stringify(report.layout));
  assert(report.screens.every(row=>row.overflow<=1));
}

export async function extended({p,cdp,wait,shot,report}){
  p.setDefaultTimeout(10000);report.openings=[];
  const note=p.locator('#note-tren-vinh'),trigger=note.locator('.tm-note-photo').first();
  const info=()=>note.evaluate(el=>({id:el.id,y:el.querySelector('h3').getBoundingClientRect().top,
    scroll:scrollY,sticky:document.querySelector('.tm-place-index').getBoundingClientRect().bottom,
    height:innerHeight,focus:document.activeElement===el.querySelector('.tm-note-photo')}));
  const caption=p.locator('.tm-album-footer strong');
  const pattern='**/assets/catalog/**';
  for(const test of ['keyboard','reopen','failed','late','rotate','larger']){
    if(test!=='reopen'){
      await p.setViewportSize({width:390,height:844});
      await p.goto('/places/ha-long?note=tren-vinh');await note.waitFor();await wait(650);
      await p.locator('.tm-place-index button').first().click();
      await p.locator('.tm-chapter-links button').filter({hasText:'Ăn & chơi'}).click();
      await wait(700);
    }
    if(['late','failed'].includes(test)){
      await cdp.send('Network.clearBrowserCache');
      await p.route(pattern,async route=>{
        if(test==='failed')return route.abort();
        await wait(1050);await route.continue().catch(()=>{});
      });
    }
    await trigger.evaluate(el=>el.focus({preventScroll:true}));
    const before=await info();
    if(test==='keyboard')await shot('01-ready');
    await p.keyboard.press('Enter');await caption.waitFor();await wait(210);
    assert.match(await caption.innerText(),/2\s*\/\s*4.*Vách đá nhìn từ thuyền kayak/);
    if(test==='keyboard'){
      await shot('02-kayak');await p.keyboard.press('ArrowRight');await wait(330);
      assert.match(await caption.innerText(),/3\s*\/\s*4/);await shot('03-next');
    }
    if(test==='failed'){await p.locator('.tm-full-frame button').waitFor();await shot('image-error')}
    if(test==='rotate')await p.setViewportSize({width:844,height:390});
    if(test==='larger')await p.addStyleTag({content:'html{font-size:125%!important}'});
    await wait(200);await p.keyboard.press('Escape');await caption.waitFor({state:'hidden'});
    await wait(370);const after=await info();await wait(1150);const late=await info();
    if(test==='keyboard')await shot('04-close');
    if(test==='rotate'||test==='larger')await shot(test);
    if(['late','failed'].includes(test))await p.unroute(pattern);
    const delta=Math.max(Math.abs(before.y-after.y),Math.abs(before.y-late.y));
    const ok=late.focus && (['rotate','larger'].includes(test)?late.y>=late.sticky-1&&late.y<late.height-20:delta<=4);
    report.openings.push({test,before,after,late,delta,ok});
    console.log(test,JSON.stringify(report.openings.at(-1)));
  }
  assert(report.openings.every(r=>r.ok),'unstable album return');
}
