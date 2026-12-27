import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';

export async function run({p,wait,record,shot,browser,baseURL,dir,cdp}){
  const baseline=process.env.TRIPMATE_TM94_BEFORE==='on';
  const phase=baseline?'before-':'after-';
  const btn=name=>p.getByRole('button',{name,exact:true}).first();
  const capture=async name=>{
    await p.evaluate(()=>document.fonts.ready);
    await wait(310);
    await shot(p,phase+name);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1));
  };
  const errors=[];
  p.on('pageerror',e=>errors.push(e.name));
  p.setDefaultTimeout(8500);
  try{
    await p.setViewportSize({width:390,height:844});
    await p.goto('/community');await p.locator('.tm-post').first().waitFor();
    const trigger=p.locator('[data-create-trigger]:visible');
    const menu=p.locator('#tm-create-actions:not([inert])');
    for(const [width,height,theme] of [[390,844,'light'],[390,844,'dark'],[320,700,'light'],[1440,900,'light']]){
      await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:theme,reducedMotion:'no-preference'});
      await wait(250);
      await trigger.click();await menu.waitFor();await capture('create-'+width+'-'+theme);
      const geometry=await menu.evaluate(panel=>{
        const b=panel.getBoundingClientRect(),style=getComputedStyle(panel);
        const nav=getComputedStyle(document.querySelector('.tm-mobile-bottom nav'));
        const links=Array.from(panel.querySelectorAll('a'));
        return {width:Math.round(b.width),height:Math.round(b.height),blur:style.backdropFilter,navBlur:nav.backdropFilter,
          visibleLabels:links.map(a=>a.innerText.trim()),touch:links.every(a=>a.offsetHeight>=44),
          monochrome:links.every(a=>{const svg=a.querySelector('svg');return svg?.getAttribute('stroke')==='currentColor'&&!svg.querySelector('[fill^="#"]')}),
          inView:b.top>=0&&b.left>=0&&b.right<=innerWidth&&b.bottom<=innerHeight};
      });
      await record({phase,case:'create',theme,...geometry,screen:width});
      assert.ok(geometry.touch&&geometry.inView);
      if(!baseline){
        assert.equal(geometry.visibleLabels.length,4);
        assert.ok(geometry.monochrome&&geometry.blur.includes('blur')&&geometry.visibleLabels.every(s=>!s.includes('\n')));
        if(width<1024)assert.equal(geometry.blur,geometry.navBlur);
      }
      await trigger.click();await menu.waitFor({state:'hidden'});await wait(180);
    }
    await p.setViewportSize({width:390,height:844});
    if(!baseline){
      await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});
      await trigger.click();await menu.waitFor();await wait(285);
      const fallback=await menu.evaluate(el=>{
        const elements=[el,document.querySelector('.tm-mobile-bottom nav'),document.querySelector('.tm-mobile-bottom [data-create-trigger]')];
        return elements.every(node=>{
          const css=getComputedStyle(node);
          return css.backdropFilter==='none' && !css.backgroundColor.startsWith('rgba(');
        });
      });
      await record({opaqueFallback:fallback});assert.ok(fallback);
      await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
      await cdp.send('Emulation.setEmulatedMedia',{features:[]});
    }
    await p.goto('/saved');
    const search=p.getByRole('searchbox',{name:'Tìm trong Đã lưu'});
    const toggle=p.locator('.tm-choose-stops');
    await search.fill('Đà Lạt');await wait(250);await toggle.click();await wait(350);
    const choosing=await search.inputValue();
    await capture('choose');await search.fill('Hội An');await toggle.click();await wait(320);
    const restored=await search.inputValue();await capture('cancel');
    await record({phase,case:'saved',choosing,restored});
    if(!baseline)assert.equal(restored,'Đà Lạt');
    await p.goto('/today');
    const picker=p.locator('.tm-today-header summary').first();
    await picker.waitFor();await wait(500);
    const original=await picker.innerText();
    await picker.click();
    const option=p.locator('.tm-today-option').filter({hasNotText:original.split(' · ')[0].trim()}).first();
    await option.click();await wait(550);
    const pinned=await picker.innerText();
    assert.notEqual(pinned,original);await picker.click();await capture('switch');
    const automatic=btn('Tự chọn chuyến đi');
    if(!baseline){
      const list=p.locator('.tm-today-header details[open] .tm-action-menu-panel');
      for(const width of [390,320,1440]){
        await p.setViewportSize({width,height:width===320?700:844});
        await wait(240);if(!await list.isVisible())await picker.click();
        await capture('switch-'+width);
        const bounds=await list.boundingBox();
        assert.ok(bounds.x>=0 && bounds.x+bounds.width<=width && bounds.width>=246);
      }
      await p.setViewportSize({width:390,height:844});await wait(240);
      if(!await list.isVisible())await picker.click();
    }
    const canReset=await automatic.isVisible();
    await record({phase,case:'today',canReset});
    if(!baseline){
      assert.ok(canReset);await automatic.click();await wait(480);
      assert.equal(await picker.innerText(),original);await capture('automatic');
      await p.reload();await picker.waitFor();await wait(450);
      assert.equal(await picker.innerText(),original);await record({autoRestored:true});
    }
    if(!baseline){
      const viewport={width:390,height:844};
      const ctx=await browser.newContext({baseURL,viewport,hasTouch:true,ignoreHTTPSErrors:true,
        storageState:await p.context().storageState({indexedDB:true}),locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',
        reducedMotion:'no-preference',colorScheme:'light',recordVideo:{dir,size:viewport}});
      await ctx.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
      const tab=await ctx.newPage(),video=tab.video();
      tab.setDefaultTimeout(9000);tab.on('pageerror',e=>errors.push(e.name));
      try{
        await tab.goto('/community');await tab.locator('.tm-post').first().waitFor();await wait(840);
        const plus=tab.locator('[data-create-trigger]:visible'), options=tab.locator('#tm-create-actions:not([inert])');
        await shot(tab,'dock');
        await plus.tap();await options.waitFor();await wait(880);await shot(tab,'tap');
        await plus.tap();await options.waitFor({state:'hidden'});await wait(780);
        await plus.tap();await options.waitFor();await wait(960);
        await options.getByRole('link',{name:'Tạo chuyến đi mới',exact:true}).tap();
        await tab.waitForURL('**/trips/new');await tab.locator('.tm-writing-header').waitFor();await wait(820);
        await shot(tab,'trip-start');
      }finally{await ctx.close()}
      await video.saveAs(dir+'/quick-create.webm');await video.delete();
      const bytes=(await stat(dir+'/quick-create.webm')).size;
      assert.ok(bytes>15000);await record({touchOpenCloseAndCreate:true,videoBytes:bytes});
    }
    await record({errors});assert.deepEqual(errors,[]);
  }catch(e){await shot(p,phase+'failure');throw e}
}
