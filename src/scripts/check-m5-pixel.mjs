// Run on the disposable TripMate Android emulator, never on a physical device.
import { _android } from 'playwright-core';
import {writeFile,stat,copyFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

export async function checkPixel({baseURL,f,out}){
  const profile=process.env.TRIPMATE_QA_MENU_PROFILE;
  if(!profile||profile==='1')return runPixel({baseURL,f,out});
  const variants=profile.split(',');
  for(const [index,variant] of variants.entries()){
    assert(/^[a-z]+$/.test(variant));
    console.log('QA variant',index,variant);
    await runPixel({baseURL,f,out,variant});
    await copyFile(out+'profile.json',out+index+'-'+variant+'.json');
  }
}

async function runPixel({baseURL,f,out,variant}){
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
  record.renderer=await shell("dumpsys SurfaceFlinger | grep '^GLES:'");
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
    const submit=p.locator('form button.tm-primary');
    record.loginTimeline=await submit.evaluate(async el=>{
      const samples=[],start=performance.now();
      for(let i=0;i<24;i++){
        const v=visualViewport,r=el.getBoundingClientRect();
        const frame=[Math.round(performance.now()-start),innerHeight,Math.round(v.height),Math.round(v.offsetTop),Math.round(r.bottom),el.closest('main').dataset.keyboard];
        if(!samples.length||frame.slice(1).some((x,j)=>x!==samples.at(-1)[j+1]))samples.push(frame);
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      return samples;
    });
    record.loginSurface=await submit.evaluate(el=>{
      const v=visualViewport,b=el.getBoundingClientRect();
      const input=el.form.elements.password.getBoundingClientRect();
      return {scale:v.scale,scroll:window.scrollY,documentHeight:document.documentElement.scrollHeight,imeSpace:el.closest('main').dataset.keyboard,
        fieldTop:Math.round(input.top),fieldBottom:Math.round(input.bottom),height:Math.round(v.height),top:Math.round(v.offsetTop),buttonTop:Math.round(b.top),buttonBottom:Math.round(b.bottom),focused:document.activeElement?.getAttribute('name')==='password'};
    });
    assert(await keyboard());
    const s=record.loginSurface;
    assert(s.focused&&s.fieldTop>=s.top-1&&s.fieldBottom<=s.height+s.top+1&&s.buttonBottom<=s.height+s.top+1&&s.buttonTop>=s.top-1);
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
    const androidTree=async()=>{
      const xml='/data/local/tmp/tripmate-qa.xml';
      try{
        await shell('uiautomator dump '+xml);
        return await shell('cat '+xml);
      }finally{await shell('rm -f '+xml);}
    };
    const dismissBrowserBar=async()=>{
      const ui=await androidTree();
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
    if(process.env.TRIPMATE_QA_PIXEL_MOTION==='1'){
      const {measureInteractions}=await import('./check-m5-pixel-motion.mjs');
      await measureInteractions({p,f,baseURL,record,log,wait,touch,button,search});
      assert.deepEqual(record.errors,[]);
      record.completed=true;
      return;
    }
    if(process.env.TRIPMATE_QA_MENU_PROFILE){
      log('profile');
      const {profileMenu}=await import('./check-m5-menu-profile.mjs');
      await profileMenu({p,cdp,record,out,wait,variant});
      return;
    }
    log('create');
    const trigger=p.locator('[data-create-trigger]:visible');
    const panel=p.locator('.tm-create-popover');
    const startFrames=async()=>p.evaluate(()=>{
      const data=window.qaFrames={times:[],motion:[],ended:false};
      const sample=now=>{
        data.times.push(now);
        for(const a of document.getAnimations()){
          const key=a.animationName||a.transitionProperty||'animation';
          const ms=a.effect?.getTiming().duration;
          if(!data.motion.some(m=>m.key===key&&m.ms===ms))data.motion.push({key,ms});
        }
        if(!data.ended&&data.times.length<180)requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    const stopFrames=async name=>{
      const data=await p.evaluate(()=>{
        const d=window.qaFrames;
        d.ended=true;
        return {intervals:d.times.slice(1).map((t,i)=>Math.round((t-d.times[i])*10)/10),motion:d.motion};
      });
      (record.frames??={})[name]=data;
    };
    await startFrames();
    await touch(trigger);
    await panel.waitFor();
    await wait(500);
    await stopFrames('open');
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
    await startFrames();
    await p.keyboard.press('Escape');
    await panel.waitFor({state:'hidden'});
    await wait(350);
    await stopFrames('close');
    // Separate frame timing from screenshot I/O. Keep raw samples from the idle page too.
    await startFrames();
    await wait(600);
    await stopFrames('idle');
    for(const run of ['warm1','warm2','reduce']){
      if(run==='reduce')await p.emulateMedia({reducedMotion:'reduce'});
      await startFrames();
      await touch(trigger);
      await panel.waitFor();
      await wait(450);
      await stopFrames(run+'Open');
      await startFrames();
      await p.keyboard.press('Escape');
      await panel.waitFor({state:'hidden'});
      await wait(260);
      await stopFrames(run+'Close');
      assert(await trigger.evaluate(el=>el===document.activeElement));
    }
    await p.emulateMedia({reducedMotion:null});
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
    const sheet=p.getByRole('dialog');
    assert.equal(await sheet.getByRole('button',{name:'Ăn uống',pressed:true,exact:true}).count(),1);
    assert.equal(await sheet.getByRole('checkbox',{name:'Chỉ mình tôi',checked:false,exact:true}).count(),1);
    record.webControls={foodPressed:true,privateChecked:false};
    const readControls=async key=>{
      let ui=await androidTree();
      // Android can present the TalkBack notification request again when
      // UI Automator reconnects. Only leave that exact prompt, never grant.
      if(key==='readerControls'&&ui.includes('Android Accessibility Suite')&&
        ui.includes('send you notifications')&&ui.includes('permissioncontroller')){
        record.notificationPrompt=true;
        await shell('input keyevent KEYCODE_BACK');
        await wait(650);
        ui=await androidTree();
      }
      const attrs=[...ui.matchAll(/<node [^>]+>/g)].map(([tag])=>
        Object.fromEntries([...tag.matchAll(/([a-z-]+)="([^"]*)"/g)].map(([,k,v])=>[k,v])));
      if(key==='readerControls'){
        const categories=attrs.filter(n=>n.class==='android.widget.ToggleButton');
        assert.equal(categories.length,6);
        assert.deepEqual(categories.filter(n=>n.checked==='true').map(n=>n.text),['Ăn uống']);
        record.categoryStates=categories.map(n=>({label:n.text,checked:n.checked}));
      }
      record[key]=[];
      for(const [role,text,checked] of [['EditText','125.000'],['ToggleButton','Ăn uống','true'],['CheckBox','Chỉ mình tôi','false'],['Button','Lưu khoản chi']]){
        const node=attrs.find(n=>n.class==='android.widget.'+role&&n.text===text);
        assert(node&&node.enabled==='true',role+' missing');
        record[key].push({role,text,checkable:node.checkable,checked:node.checked,selected:node.selected,bounds:node.bounds});
        if(checked && (key==='readerControls'||node.checkable==='true'))assert.equal(node.checked,checked,role+' state');
        if(key==='readerControls'&&checked)assert.equal(node.checkable,'true');
      }
    };
    await readControls('controls');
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
      await readControls('readerControls');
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
    await writeFile(out+(process.env.TRIPMATE_QA_PIXEL_MOTION==='1'?'interactions.json':process.env.TRIPMATE_QA_MENU_PROFILE?'profile-result.json':'result.json'),JSON.stringify(record,null,2)+'\n');
    await shell('settings put system user_rotation '+rotation);
    await shell('settings put system accelerometer_rotation '+auto);
    await ctx?.close();
    await device.close();
  }
}
