import {firefox,webkit,_android} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile,copyFile} from 'node:fs/promises';
import {pilot} from './m6-pilot.mjs';

export async function runScreens({mode,dir,p,login,baseURL,f}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const {story}=await pilot({p,login});
  const log={mode,errors:[],screens:[],responses:[]};
  async function save(){await writeFile(dir+'report.json',JSON.stringify(log,null,2)+'\n')}
  async function record(page,name,device){
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(380);
    const stat=await page.evaluate(()=>{
      const selected=document.querySelector('.tm-place-hero,.tm-place-story,.tm-discovery-main');
      const perf=performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin));
      return {width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth,
        start:selected?.getBoundingClientRect().top,requests:perf.length,bytes:perf.reduce((n,r)=>n+r.transferSize,0),
        dark:matchMedia('(prefers-color-scheme: dark)').matches,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
    });
    log.screens.push({name,...stat});
    console.log(name,stat.width,stat.overflow);
    if(device)await writeFile(dir+name+'.png',await device.shell('screencap -p'));
    else await page.screenshot({path:dir+name+'.png'});
    await save();
    assert(stat.overflow<=1,name+' horizontal overflow');
  }
  async function enter(page){
    page.setDefaultTimeout(18000);
    page.on('pageerror',e=>log.errors.push(e.name+' '+e.message.slice(0,110)));
    await page.goto(baseURL+'/trips');
    await page.locator('[name=email]').fill(f.accounts[0]);
    await page.locator('[name=password]').fill(f.password);
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await page.waitForURL('**/trips');
  }
  const options={baseURL,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',ignoreHTTPSErrors:true,serviceWorkers:'block'};
  async function isolate(ctx){
    await ctx.route('**/*',route=>{
      const u=new URL(route.request().url());
      return ['127.0.0.1','localhost'].includes(u.hostname)||['data:','blob:'].includes(u.protocol)?route.continue():route.abort();
    });
  }
  if(mode==='pixel'){
    const devices=await _android.devices({omitDriverInstall:true});
    const device=devices.find(d=>d.serial()==='emulator-5584');
    assert(device);
    const shell=async cmd=>(await device.shell(cmd)).toString().trim();
    assert.equal(await shell('getprop ro.kernel.qemu'),'1');
    assert.equal(await shell('getprop ro.boot.qemu.avd_name'),'TripMate_Pixel_API35');
    log.device={release:await shell('getprop ro.build.version.release'),size:await shell('wm size'),ime:await shell('settings get secure default_input_method')};
    const boot=process.env.TRIPMATE_REVIEW_SPKI;
    assert(boot && /^[A-Za-z0-9+/]{43}=$/.test(boot));
    let ctx;
    try{
      ctx=await device.launchBrowser({viewport:null,locale:'vi-VN',serviceWorkers:'block',args:['--ignore-certificate-errors-spki-list='+boot]});
      const tab=await ctx.newPage();await tab.bringToFront();
      const cdp=await ctx.newCDPSession(tab);
      log.device.browser=(await cdp.send('Browser.getVersion')).product;
      const tap=async loc=>{
        await loc.scrollIntoViewIfNeeded();const r=await loc.boundingBox();assert(r);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      };
      const {instrument}=await import('./m6-meter.mjs');
      await instrument(tab);
      const repeat=process.env.TRIPMATE_PIXEL_SAMPLE==='on';
      if(repeat){
        await tab.addInitScript(()=>{
          window.tripmateLongTasks=[];
          if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
            new PerformanceObserver(batch=>{for(const e of batch.getEntries())window.tripmateLongTasks.push([e.startTime,e.duration])}).observe({type:'longtask'});
          }
        });
      }
      await enter(tab);
      const legacy=process.env.TRIPMATE_M6_BASELINE==='1';
      log.device.steps=[];
      const step=async(target,el,selector,pass)=>{
        await el.scrollIntoViewIfNeeded();await tab.waitForTimeout(450);
        await tab.evaluate(([a,b])=>window.measureNext(a,b),[target,selector]);
        await tap(el);
        await tab.locator(selector).first().waitFor();
        await tab.waitForFunction(()=>window.timings.at(-1)?.content>0);
        await tab.waitForTimeout(650);
        const result=await tab.evaluate(()=>{
          const at=window.timings.at(-1).at;
          const result=window.finishMeasure();
          if(window.tripmateLongTasks){
            result.longTasks=window.tripmateLongTasks.filter(([time])=>time>=at).map(([,duration])=>Math.round(duration));
            result.heapBytes=performance.memory?.usedJSHeapSize;
          }
          return result;
        });
        console.log(pass,target,result.paint,result.content,result.dataMs);
        log.device.steps.push({pass,...result});await save();
      };
      for(let sample=1;sample<=(repeat?5:1);sample++)for(const pass of ['cold','warm']){
        if(pass==='cold'){
          await cdp.send('Network.enable');await cdp.send('Network.clearBrowserCache');
        }
        await tab.goto(baseURL+'/explore');
        const tip=tab.locator('.tm-moment[data-kind=post] a').filter({hasText:'Hạ Long buổi sáng'}).first();
        await step('story',tip,legacy?'dialog[open]':'.tm-place-story .tm-story-copy',pass);
        if(!legacy)await step('discussion',tab.getByRole('link',{name:'Thảo luận',exact:true}).first(),'dialog[open]',pass);
        if(sample>1)continue;
        await tab.goto(baseURL+'/community');
        await step('composer',tab.locator('.tm-composer-trigger>button').first(),'.tm-composer-form textarea',pass);
        if(legacy)continue;
        await tab.goto(baseURL+'/places/ha-long');
        await step('album',tab.locator('.tm-photo-launch'),'.tm-full-frame img',pass);
        await tab.goBack();await tab.locator('dialog').waitFor({state:'hidden'});
        await step('index',tab.locator('.tm-place-index>button').first(),'.tm-chapter-links',pass);
        await tab.keyboard.press('Escape');await tab.locator('dialog').waitFor({state:'hidden'});
        const selector='.tm-place-intro button[aria-pressed][aria-label*="lưu" i]';
        const saveButton=tab.locator(selector).first();
        const was=await saveButton.getAttribute('aria-pressed');
        await step('save-toggle',saveButton,selector+'[aria-pressed="'+(was==='false')+'"]',pass);
      }
      if(legacy)return;
      await tab.goto(baseURL+'/explore');
      const head=tab.locator('.tm-discovery-main>a');await head.waitFor();
      await record(tab,'pixel-explore',device);
      await tap(head);const image=tab.locator('.tm-photo-launch');await image.waitFor();
      await record(tab,'pixel-place',device);
      await tap(image);await tab.locator('.tm-full-frame img').waitFor();
      await record(tab,'pixel-album',device);
      await shell('input keyevent KEYCODE_BACK');await tab.locator('dialog').waitFor({state:'hidden'});
      assert.equal(new URL(tab.url()).pathname,'/places/ha-long');
      await tap(tab.locator('.tm-place-index button').first());
      await tab.locator('.tm-chapter-links').waitFor();await record(tab,'pixel-index',device);
      await tap(tab.locator('.tm-chapter-links button').filter({hasText:'Ăn & chơi'}));
      await tab.locator('#experiences:focus').waitFor();await record(tab,'pixel-food',device);
      await tab.goBack();await head.waitFor();
      const input=tab.locator('input[type=search]').first();await tap(input);await input.fill('cao lau');
      await tab.locator('a[href*="hoi-an?note="]').first().waitFor();
      await record(tab,'pixel-keyboard',device);log.device.keyboard=/mInputShown=true/.test(await shell('dumpsys input_method'));
      if(log.device.keyboard)await shell('input keyevent KEYCODE_BACK');
      await tap(tab.locator('a[href*="hoi-an?note="]').first());
      await tab.locator('article[data-match=true]').waitFor();await record(tab,'pixel-noodles',device);
      if(process.env.TRIPMATE_ASSISTANT_CHECK==='1'){
        await tab.goto(baseURL+'/places/da-lat');
        await tap(tab.locator('.tm-data-suggest'));
        const panel=tab.locator('.tm-suggestion');
        await tap(panel.getByRole('button',{name:'Sáng gần hồ ăn gì?',exact:true}));
        await panel.getByText(/Bánh căn ở khu Hòa Bình/).first().waitFor();
        await record(tab,'pixel-breakfast',device);
        await tap(panel.getByRole('button',{name:'Xóa câu hỏi',exact:true}));
        await tap(panel.getByRole('button',{name:/Đà Lạt 3 ngày/}));
        await panel.locator('li').nth(2).waitFor();
        await panel.locator('[name=budget]').scrollIntoViewIfNeeded();
        assert.equal(await panel.locator('[name=budget]').inputValue(),'1999999');
        await record(tab,'pixel-schedule',device);
        log.device.suggestions=true;
      }
      // Optional observation window after timing samples. Only the operator of
      // the disposable AVD enables a screen reader. Keep device settings intact.
      if(process.env.TRIPMATE_TALKBACK_REVIEW==='1'){
        await tab.goto(baseURL+'/places/ha-long');
        await tab.locator('.tm-photo-launch').waitFor();
        await save();
        console.log('Pixel screen reader review ready');
        await tab.waitForFunction(()=>!!document.querySelector('.tm-full-frame img'),null,{timeout:180000});
        await record(tab,'talkback-album',device);
        await tab.waitForFunction(()=>!document.querySelector('dialog[open]'),null,{timeout:60000});
        await record(tab,'talkback-return',device);
      }
    }finally{await save();await ctx?.close();await device.close()}
  }
  if(mode==='matrix'){
    for(const engine of ['edge','firefox','webkit']){
      const b=engine==='edge'?p.context().browser():await (engine==='firefox'?firefox:webkit).launch();
      const ctx=await b.newContext({...options,reducedMotion:'reduce'});
      await isolate(ctx);
      const tab=await ctx.newPage();
      try{
        log[engine]=b.version();await enter(tab);
        const sizes=engine==='edge'?[[350,700],[390,844],[768,1024],[1280,640],[1440,900]]:[[390,844],[1280,720]];
        for(const [width,height] of sizes){
          const title=engine+'-'+width;
          await tab.setViewportSize({width,height});await tab.emulateMedia({colorScheme:width===390||width===1280?'light':'dark'});
          await tab.goto('/explore');await tab.locator('.tm-discovery-main>a').waitFor();
          await record(tab,title+'-explore');
          if(width===350){
            await tab.locator('.tm-filter-toggle').click();await tab.locator('.tm-interest-row').waitFor();
            await record(tab,title+'-filters');
            await tab.locator('.tm-interest-row button').first().click();
            await tab.locator('.tm-reset-discovery').click();await tab.locator('.tm-discovery-main>a').waitFor();
          }
          await tab.locator('.tm-discovery-main>a').click();
          await tab.locator('.tm-photo-launch img').waitFor();await record(tab,title+'-place');
          if(width===390&&process.env.TRIPMATE_ASSISTANT_CHECK==='1'){
            await tab.locator('.tm-data-suggest').click();
            const panel=tab.locator('.tm-suggestion');
            await panel.getByRole('button',{name:/Đà Lạt 3 ngày/}).click();
            await panel.locator('li').nth(2).waitFor();
            await record(tab,title+'-schedule');
            await tab.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
          }
          await tab.locator('.tm-place-index>button').first().focus();await tab.keyboard.press('Enter');
          await tab.locator('.tm-chapter-links').waitFor();await tab.keyboard.press('Escape');
          await tab.locator('dialog').waitFor({state:'hidden'});
          await tab.goBack();await tab.locator('.tm-discovery-main>a').waitFor();
          const tile=tab.locator('.tm-moment[data-feed-id="'+story.id+'"]');
          await tile.locator('.tm-next-frame').click();await tile.locator('.tm-next-frame').click();
          await tile.locator('a').first().click();await tab.locator('.tm-place-story figure img').waitFor();
          assert.equal(new URL(tab.url()).searchParams.get('photo'),story.mediaIds[2]);
          await record(tab,title+'-third');
          if(width===350){
            await tab.addStyleTag({content:'html{font-size:200%!important}'});
            await record(tab,title+'-large');
          }
        }
      }catch(e){
        log.errors.push(engine+': '+e.message.slice(0,220));
        await tab.screenshot({path:dir+engine+'-error.png'});console.error(engine,e.stack.slice(0,560));
      }finally{await save();await ctx.close();if(engine!=='edge')await b.close()}
    }
  }
  if(mode==='film'){
    // Copy only the synthetic login state in memory. Do not film credentials or save state.
    const storageState=await p.context().storageState({indexedDB:true});
    for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
      const ctx=await p.context().browser().newContext({...options,viewport,storageState,hasTouch:viewport.width<700,
        colorScheme:viewport.width<700?'dark':'light',recordVideo:{dir:'.local/m6-video',size:viewport}});
      const tab=await ctx.newPage();const video=tab.video();tab.setDefaultTimeout(15000);
      const hold=async(n=950)=>tab.waitForTimeout(n);
      try{
        await tab.goto('/explore');const head=tab.locator('.tm-discovery-main>a');await head.waitFor();await hold(1700);
        await head.click();await tab.locator('.tm-photo-launch').waitFor();await hold(1600);
        await tab.locator('.tm-angle-switch button').nth(1).click();await hold();
        await tab.locator('.tm-photo-launch').click();await tab.locator('.tm-full-frame img').waitFor();await hold();
        await tab.keyboard.press('ArrowRight');await hold();await tab.keyboard.press('Escape');
        await tab.locator('dialog').waitFor({state:'hidden'});await hold(550);
        await tab.goBack();await head.waitFor();
        const tile=tab.locator('.tm-moment[data-feed-id="'+story.id+'"] a').first();
        await tile.scrollIntoViewIfNeeded();await hold(1250);await tile.click();
        await tab.locator('.tm-place-story figure img').waitFor();await hold(1800);
        await tab.locator('.tm-place-story figure button').last().click();await hold(1500);
        const jump=tab.locator('.tm-place-index>button').first();
        await jump.scrollIntoViewIfNeeded();await hold(1100);await jump.click();await hold();
        await tab.locator('.tm-chapter-links button').filter({hasText:'Ăn & chơi'}).click();await hold(1600);
        await tab.locator('.tm-place-index>button').first().click();await hold();
        await tab.locator('.tm-chapter-links button').filter({hasText:'Cẩm nang'}).click();await hold(1350);
        await tab.locator('.tm-guide-mention a').first().click();await tab.locator('.tm-guide-route').waitFor();await hold(1700);
        await tab.goBack();await tab.locator('.tm-guide-mention').first().waitFor();await hold(1100);
        await record(tab,'end-'+viewport.width);
      }finally{await ctx.close()}
      await copyFile(await video.path(),dir+'journey-'+viewport.width+'.webm');
    }
  }
  await save();assert.deepEqual(log.errors,[]);
}
