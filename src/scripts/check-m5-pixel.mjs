// Run on the disposable TripMate Android emulator, never on a physical device.
import { _android } from 'playwright-core';
import {writeFile,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';

export async function checkPixel({baseURL,f,out}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const devices=await _android.devices({omitDriverInstall:true});
  const device=devices.find(d=>d.serial()==='emulator-5584');
  assert(device);
  const shell=async cmd=>(await device.shell(cmd)).toString().trim();
  assert.equal(await shell('getprop ro.kernel.qemu'),'1');
  assert.equal(await shell('getprop ro.boot.qemu.avd_name'),'TripMate_Pixel_API35');
  const record={release:await shell('getprop ro.build.version.release'),size:await shell('wm size'),
    density:await shell('wm density'),ime:await shell('settings get secure default_input_method'),errors:[],listen:[],steps:[]};
  const boot=process.env.TRIPMATE_REVIEW_SPKI;
  assert(boot && /^[A-Za-z0-9+/]{43}=$/.test(boot));
  let ctx,p,step='launch';
  const shot=async name=>writeFile(out+name+'.png',await device.shell('screencap -p'));
  const talkback=process.env.TRIPMATE_QA_TALKBACK==='1';
  let readerStarted=false;
  const reader='com.google.android.marvin.talkback/.TalkBackService';
  const log=stage=>{step=stage;console.log('Pixel',stage);};
  const rotation=await shell('settings get system user_rotation');
  const auto=await shell('settings get system accelerometer_rotation');
  assert(/^[0-3]$/.test(rotation)&&/^[01]$/.test(auto));
  try{
    device.setDefaultTimeout(30000);
    ctx=await device.launchBrowser({viewport:null,locale:'vi-VN',serviceWorkers:'block',
      args:['--ignore-certificate-errors-spki-list='+boot]});
    p=await ctx.newPage();
    await p.bringToFront();
    for(const tab of ctx.pages()){
      if(tab!==p && tab.url().startsWith(baseURL+'/'))await tab.close();
    }
    p.setDefaultTimeout(20000);
    const wait=n=>p.waitForTimeout(n);
    const cdp=await ctx.newCDPSession(p);
    record.chrome=(await cdp.send('Browser.getVersion')).product;
    const touch=async loc=>{
      await loc.scrollIntoViewIfNeeded();
      const r=await loc.boundingBox();
      assert(r);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    };
    const button=name=>p.getByRole('button',{name,exact:true}).first();
    const keyboard=async()=>/mInputShown=true/.test(await shell('dumpsys input_method'));
    const rotate=async n=>{
      await shell('settings put system accelerometer_rotation 0');
      await shell('settings put system user_rotation '+n);
      await p.waitForFunction(n=>n===1?innerWidth>innerHeight:innerWidth<innerHeight,n);
      await wait(1100);
    };
    const measure=async name=>{
      const v=await p.evaluate(()=>({width:innerWidth,height:innerHeight,visible:Math.round(visualViewport.height),
        top:Math.round(visualViewport.offsetTop),overflow:document.documentElement.scrollWidth-innerWidth,ratio:devicePixelRatio}));
      record.steps.push({name,...v,ime:await keyboard()});
      await shot(name);
      console.log(name,JSON.stringify(record.steps.at(-1)));
    };
    p.on('pageerror',e=>record.errors.push({step,error:e.name.slice(0,32)}));
    p.on('response',res=>{
      const u=new URL(res.url());
      if(u.pathname.includes('accounts:signInWithPassword'))record.signIn=res.status();
      if(u.pathname==='/google.firestore.v1.Firestore/Listen/channel')record.listen.push([step,u.origin===baseURL,res.status()]);
    });
    log('login');
    // The QA device can be reused with a new, empty Auth emulator.
    await cdp.send('Storage.clearDataForOrigin',{origin:baseURL,storageTypes:'indexeddb,local_storage'});
    const response=await p.goto(baseURL+'/trips');
    assert(response.headers()['content-security-policy']?.includes("connect-src 'self'"));
    log('login-form');
    await p.locator('[name=email]').fill(f.accounts[0]);
    await p.locator('[name=password]').fill(f.password);
    log('login-submit');
    await wait(800);
    const submit=p.locator('form button.tm-primary');
    record.loginSurface=await submit.evaluate(el=>{
      const v=visualViewport,b=el.getBoundingClientRect();
      return {height:Math.round(v.height),top:Math.round(v.offsetTop),buttonTop:Math.round(b.top),buttonBottom:Math.round(b.bottom),focused:document.activeElement?.getAttribute('name')==='password'};
    });
    if(await keyboard()){
      await shell('input keyevent KEYCODE_BACK');
      await wait(900);
    }
    await touch(submit);
    log('login-return');
    await p.waitForURL('**/trips',{timeout:24000});
    log('login-trips');
    await p.locator('.tm-trip-hub-card').first().waitFor();
    log('explore');
    await p.goto(baseURL+'/explore');
    const search=p.locator('.tm-explore-search input');
    await search.waitFor();
    await p.locator('.tm-moment[data-kind=place]').first().waitFor();
    await wait(1800);
    // Dismiss Chrome's transient save prompt by swiping it away.
    const dismissBrowserBar=async()=>{
      await shell('uiautomator dump /sdcard/tm-pixel-ui.xml');
      const ui=await shell('cat /sdcard/tm-pixel-ui.xml');
      if(ui.includes('Save password?')||ui.includes('Translate page?')){
        await shell('input swipe 520 425 520 90 280');
        await wait(600);
      }
    };
    await dismissBrowserBar();
    await measure('explore');
    await touch(search);
    await p.waitForFunction(()=>visualViewport.height<innerHeight-120);
    await shell('input text da%slat');
    await p.locator('.tm-moment[data-kind=place]').filter({hasText:'Hồ Xuân Hương'}).first().waitFor();
    await wait(900);
    await measure('search');
    assert.equal(await search.inputValue(),'da lat');
    assert(await keyboard());
    await shell('input keyevent KEYCODE_BACK');
    await wait(800);
    assert(!await keyboard());
    assert.equal(await search.inputValue(),'da lat');
    await measure('results');
    log('create');
    const trigger=p.locator('[data-create-trigger]:visible');
    const panel=p.locator('.tm-create-popover');
    await touch(trigger);
    await panel.waitFor();
    await wait(500);
    const checkPanel=async name=>{
      const menu=await panel.evaluate(el=>{
        const r=el.getBoundingClientRect();
        const trigger=Array.from(document.querySelectorAll('[data-create-trigger]')).find(n=>n.offsetWidth);
        const b=trigger.getBoundingClientRect();
        return {count:el.querySelectorAll('a').length,gap:Math.round(b.top-r.bottom),
          clipped:Math.round(Math.max(0,-r.top,-r.left,r.right-innerWidth,r.bottom-innerHeight)),
          rowHeight:Math.round(Math.min(...Array.from(el.querySelectorAll('a'),a=>a.getBoundingClientRect().height)))};
      });
      (record.menus??=[]).push({name,...menu});
      await measure(name);
      assert(menu.count===4&&menu.clipped===0&&menu.rowHeight>=44);
    };
    await checkPanel('create');
    await rotate(1);
    await checkPanel('wide');
    await rotate(0);
    await checkPanel('portrait');
    await p.keyboard.press('Escape');
    await panel.waitFor({state:'hidden'});
    log('expenses');
    await p.goto(baseURL+'/trips/'+f.tripId+'/expenses');
    const categories=p.locator('.tm-expense-filters button');
    await categories.first().waitFor();
    await wait(750);
    await dismissBrowserBar();
    await categories.first().focus();
    for(let i=0;i<4;i++)await shell('input keyevent KEYCODE_TAB');
    await wait(500);
    await measure('category');
    record.category=await categories.nth(4).evaluate(el=>{
      const r=el.getBoundingClientRect(),strip=el.parentElement.getBoundingClientRect();
      return {focused:el===document.activeElement,inside:r.left>=strip.left-1 && r.right<=strip.right+1,
        width:Math.round(r.width),height:Math.round(r.height),selected:el.getAttribute('aria-pressed')};
    });
    assert(record.category.focused&&record.category.inside&&record.category.selected==='false');
    log('entry');
    await touch(button('Ghi nhanh chi phí'));
    const amount=p.locator('[name=vnd-display]');
    await amount.waitFor();await wait(400);
    await touch(amount);
    await p.waitForFunction(()=>visualViewport.height<innerHeight-120);
    await shell('input text 125000');
    await wait(650);
    const bounds=async loc=>loc.evaluate(el=>{
      const r=el.getBoundingClientRect(),v=visualViewport;
      return {top:Math.round(r.top-v.offsetTop),bottom:Math.round(v.offsetTop+v.height-r.bottom),
        visible:r.top>=v.offsetTop-1&&r.bottom<=v.offsetTop+v.height+1&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
    });
    record.amountBox=await bounds(amount);
    record.saveBox=await bounds(button('Lưu khoản chi'));
    await measure('amount');
    assert(record.amountBox.visible&&record.saveBox.visible);
    assert(await keyboard());
    assert.equal((await amount.inputValue()).replace(/\D/g,''),'125000');
    await shell('input keyevent KEYCODE_BACK');
    await wait(700);
    await measure('retained');
    assert.equal((await amount.inputValue()).replace(/\D/g,''),'125000');
    assert(!await keyboard());
    assert(record.listen.some(([,local,status])=>local&&status===200));
    if(talkback){
      log('TalkBack');
      assert.equal(await shell('settings get secure enabled_accessibility_services'),'null');
      assert.equal(await shell('settings get secure accessibility_enabled'),'0');
      readerStarted=true;
      await shell('settings put secure enabled_accessibility_services '+reader);
      await shell('settings put secure accessibility_enabled 1');
      await wait(4500);
      record.talkbackActive=(await shell('dumpsys accessibility')).includes('TalkBackService');
      assert(record.talkbackActive);
      await shot('talkback-start');
      const start=Date.now();
      for(let i=0;i<120;i++){
        if((await stat(out+'finish.txt').catch(()=>null))?.mtimeMs>=start)break;
        await wait(1500);
      }
      await shot('talkback-end');
    }
    assert.deepEqual(record.errors,[]);
    assert(record.steps.every(s=>!s.overflow));
    record.completed=true;
  }catch(e){
    record.failure={step,type:e.name};
    if(p && !step.startsWith('login') && step!=='launch')await shot('failed').catch(()=>{});
    throw Error(step+' '+e.name+(e.code==='ERR_ASSERTION'?' '+e.message.slice(0,120):''));
  }finally{
    if(readerStarted){
      await shell('settings delete secure enabled_accessibility_services');
      await shell('settings put secure accessibility_enabled 0');
    }
    await writeFile(out+'result.json',JSON.stringify(record,null,2)+'\n');
    await shell('settings put system user_rotation '+rotation);
    await shell('settings put system accelerometer_rotation '+auto);
    await ctx?.close();
    await device.close();
  }
}
