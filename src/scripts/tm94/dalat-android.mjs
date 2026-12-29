import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {stat,writeFile} from 'node:fs/promises';
import {_android} from 'playwright-core';
import {key,newPlan,ownerOf} from './trip-fixture.mjs';
import {call} from '../m6-pilot.mjs';

// Optional. Use only the disposable AVD created inside the QA directory.
export async function checkAndroid({f,p:desktop,baseURL,dir,record}){
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const serial='emulator-5584',avd='TripMate_Pixel_API35';
  const adb=(...args)=>execFileSync('adb',['-s',serial,...args],{encoding:'utf8',timeout:15000}).trim();
  assert.equal(resolve(adb('emu','avd','path').split(/[\r\n]+/)[0]),resolve('.local/tm94/qa-avd',avd+'.avd'));
  assert.equal(adb('shell','getprop','ro.boot.qemu.avd_name'),avd);
  assert.equal(adb('shell','getprop','sys.boot_completed'),'1');
  assert.equal(adb('shell','settings','get','secure','accessibility_enabled'),'0');
  assert.equal(adb('shell','settings','get','secure','enabled_accessibility_services'),'null');
  assert.ok(!adb('reverse','--list').includes('tcp:4173'));
  const boot=process.env.TRIPMATE_REVIEW_SPKI;
  assert.ok(boot && /^[A-Za-z0-9+/]{43}=$/.test(boot));
  const owner=await ownerOf(desktop);
  const plan=await newPlan(owner,{title:'Những ngày ở Đà Lạt'});
  for(const id of ['da-lat','vn-ca-phe-tung'])await call(owner,'/v1/saved/place/'+id,{enabled:true},'PUT');
  const prefs=plan.trip+'/day-preferences';
  await call(owner,prefs,{expected:(await call(owner,prefs)).version,operationId:key(),
    baseRevision:(await plan.read()).trip.revision,change:{kind:'prepare',enabled:true}});
  const device=(await _android.devices({omitDriverInstall:true})).find(d=>d.serial()===serial);
  assert(device);
  let ctx,stage='launch',reader=false;
  const shell=async cmd=>(await device.shell(cmd)).toString().trim();
  const tree=async()=>{
    const xml='/sdcard/tripmate-scope.xml';
    await shell('uiautomator dump '+xml);
    const contents=await shell('cat '+xml);
    assert(contents.includes('<hierarchy'),'Android accessibility tree unavailable');
    return contents;
  };
  const shot=async name=>writeFile(resolve(dir,'dalat-pixel-'+name+'.png'),await device.shell('screencap -p'));
  try{
    adb('reverse','tcp:4173','tcp:4173');
    device.setDefaultTimeout(35000);
    ctx=await device.launchBrowser({viewport:null,locale:'vi-VN',serviceWorkers:'block',
      args:['--ignore-certificate-errors-spki-list='+boot,'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
    const p=await ctx.newPage();
    await p.bringToFront();
    for(const tab of ctx.pages())if(tab!==p && tab.url().startsWith(baseURL+'/'))await tab.close();
    p.setDefaultTimeout(30000);
    const cdp=await ctx.newCDPSession(p);
    const wait=ms=>p.waitForTimeout(ms);
    const touch=async loc=>{
      await loc.scrollIntoViewIfNeeded();
      await wait(250);
      const r=await loc.boundingBox();
      assert(r);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    };
    const visible=loc=>loc.evaluate(el=>{
      const r=el.getBoundingClientRect(),v=window.visualViewport;
      return r.top>=v.offsetTop-1 && r.bottom<=v.height+v.offsetTop+1 && r.left>=-1 && r.right<=innerWidth+1;
    });
    const keyboard=async()=>/mInputShown=true/.test(await shell('dumpsys input_method'));
    await cdp.send('Storage.clearDataForOrigin',{origin:baseURL,storageTypes:'indexeddb,local_storage'});
    stage='login';
    await p.goto(baseURL+'/trips');
    assert.equal(new URL(p.url()).origin,baseURL);
    await p.locator('[name=email]').fill(f.accounts[0]);
    await p.locator('[name=password]').fill(f.password);
    await p.locator('[name=password]').press('Enter');
    await p.waitForURL('**/trips');
    stage='postcard';
    // Fresh installs of Chrome may open a native notification opt-in above
    // the page. Decline only that prompt on the throwaway device.
    await wait(900);
    const systemUi=await tree();
    if(systemUi.includes('Chrome notifications')){
      const cancel=systemUi.match(/text="No thanks"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
      assert.ok(cancel,'Chrome notification dialog could not be dismissed');
      await shell('input tap '+Math.floor((+cancel[1]+ +cancel[3])/2)+' '+Math.floor((+cancel[2]+ +cancel[4])/2));
      await wait(650);
    }
    await p.goto(baseURL+plan.path);
    const backup=p.locator('.tm-private-backup button');
    await backup.waitFor();
    await backup.scrollIntoViewIfNeeded();
    await p.evaluate(()=>document.fonts.ready);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await wait(2400);
    const screen=await p.evaluate(()=>({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth}));
    assert.ok(screen.overflow<=1);
    const dock=await p.evaluate(()=>{
      const n=document.querySelector('.tm-mobile-bottom nav').getBoundingClientRect();
      const a=document.querySelector('.tm-add-day-stop').getBoundingClientRect();
      return {gap:a.left-n.right,alignment:Math.abs(a.bottom-n.bottom),width:n.width,add:a.width};
    });
    await shot('postcard');
    await record({id:'pixel-dock',...dock});
    await touch(backup);
    stage='notes';
    const notes=p.locator('.tm-activity-note .tm-plan-notes');
    await touch(p.locator('.tm-activity-note summary').filter({hasText:'Ghi chú'}));
    const field=notes.locator('textarea[aria-label="Chỉ mình tôi"]');
    await field.waitFor();
    await touch(field);
    for(let i=0;i<10 && !await keyboard();i++)await wait(350);
    await wait(850);
    assert(await keyboard(),'Expected Android soft keyboard');
    const button=p.locator('.tm-plan-inspector-sheet').getByRole('button',{name:'Thêm vào lịch',exact:true});
    const open=await p.evaluate(()=>({height:visualViewport.height,top:visualViewport.offsetTop,
      focused:document.activeElement?.getAttribute('aria-label'),overflow:document.documentElement.scrollWidth-innerWidth}));
    await shot('keyboard');
    assert.equal(open.focused,'Chỉ mình tôi');
    assert.ok(open.overflow<=1);
    assert.ok(await button.evaluate(el=>el.form===document.querySelector('.tm-activity-note')));
    assert.ok(await visible(button),'Submit button is behind the keyboard');
    assert.ok(await visible(field),'Note is behind the keyboard');
    await shell('input keyevent KEYCODE_BACK');
    await wait(850);
    assert.ok(!await keyboard());
    assert.deepEqual((await plan.read()).activities,[]);
    await record({id:'A10-android',...screen,open,keyboard:true,visibleButton:true,visibleNote:true,writes:0});
    stage='reader';
    reader=true;
    await shell('settings put secure enabled_accessibility_services com.google.android.marvin.talkback/.TalkBackService');
    await shell('settings put secure accessibility_enabled 1');
    await wait(7600);
    const active=(await shell('dumpsys accessibility')).includes('TalkBackService');
    assert(active,'Android reader inactive');
    await shot('reader-start');
    for(let i=0;i<3;i++){
      const foreground=await shell('dumpsys window | grep mCurrentFocus');
      if(/com.android.chrome/.test(foreground))break;
      if(!/talkback|permissioncontroller/i.test(foreground))break;
      await shell('input keyevent KEYCODE_BACK');
      await wait(950);
    }
    await p.bringToFront();
    await wait(700);
    let ui=await tree();
    if(ui.includes('Android Accessibility Suite') && ui.includes('send you notifications') && ui.includes('permissioncontroller')){
      await shell('input keyevent KEYCODE_BACK');
      await wait(1500);
      ui=await tree();
    }
    await shot('reader');
    const inChrome=async()=>{
      // The device shell can truncate a large window dump. Check the actual
      // foreground activity plus the package owning the accessibility tree.
      const state=adb('shell','dumpsys window | grep -e mCurrentFocus -e mFocusedApp');
      const top=adb('shell','dumpsys activity activities | grep -e topResumedActivity -e mResumedActivity');
      const foreground=/mCurrentFocus=.*com\.android\.chrome\//.test(state);
      const resumed=/(?:topResumedActivity|mResumedActivity).*com\.android\.chrome\//.test(top);
      const chromeTree=ui.includes('package="com.android.chrome"') && !ui.includes('package="com.google.android.permissioncontroller"');
      const visible=await p.evaluate(()=>document.visibilityState==='visible');
      console.log('Device screen', {foreground,resumed,chromeTree,visible});
      return (foreground || resumed) && chromeTree && visible;
    };
    const readLabels=()=>['Thêm vào lịch','Chỉ mình tôi','Cả nhóm'].map(name=>ui.includes(name));
    let chrome=await inChrome(),labels=readLabels();
    // First-run speech and permission windows can overlap Chrome startup.
    // Require a fresh hierarchy and focused Chrome at the same time.
    for(let retry=0;retry<4 && (!chrome || !labels.every(Boolean));retry++){
      await p.bringToFront();
      await wait(1250);
      ui=await tree();
      chrome=await inChrome();
      labels=readLabels();
    }
    assert(chrome && labels.every(Boolean),'Android Chrome '+chrome+' labels '+labels.join(','));
    let capture;
    if(process.env.TRIPMATE_QA_TALKBACK==='record'){
      // Record the isolated device display only, after browser sign-in.
      // The capture is evidence for listening, never an automatic voice pass.
      assert.equal(new URL(p.url()).origin,baseURL);
      const path=resolve('.local/tm94/qa-avd/TripMate-voice.webm');
      const start=adb('emu','screenrecord','start','--size','360x800','--time-limit','43',path);
      assert.match(start,/OK/);
      try{
        await wait(700);
        await button.focus();
        await wait(4200);
        await shell('input keyevent KEYCODE_TAB');
        await wait(4200);
        const close=p.locator('.tm-plan-inspector-sheet .tm-dialog-header button[aria-label="Đóng"]');
        assert(await close.evaluate(el=>el===document.activeElement && document.hasFocus()),'Tab left the activity sheet');
        await shell('input keycombination KEYCODE_SHIFT_LEFT KEYCODE_TAB');
        await wait(3800);
        assert(await button.evaluate(el=>el===document.activeElement && document.hasFocus()),'Shift+Tab left the activity sheet');
        const scope=notes.locator('button[aria-pressed="true"]');
        assert((await scope.innerText()).includes('Chỉ mình tôi'));
        await scope.focus();
        await wait(4800);
        await shell('input keyevent KEYCODE_TAB');
        await wait(6600);
        assert(await field.evaluate(el=>el===document.activeElement && document.hasFocus()),'Private note skipped');
        await shell('input keyevent KEYCODE_TAB');
        await wait(4600);
        await button.focus();
        await wait(3800);
        await shot('reader-focus');
      }finally{adb('emu','screenrecord','stop')}
      capture={displayBytes:(await stat(path)).size,requiresListening:true,dialogTabCycle:true,privateScope:true};
      assert(capture.displayBytes>0);
      assert.deepEqual((await plan.read()).activities,[]);
    }
    await record({id:'C14-android',width:screen.width,active,chrome,labels,speechVerified:false,capture});
    assert.ok(dock.gap>=6 && dock.alignment<=2,'Planner dock overlap');
  }catch(error){
    if(!['launch','login'].includes(stage))await shot('error-'+stage).catch(()=>{});
    await record({id:'android',stage,status:'FAIL',error:error.name});
    throw error;
  }finally{
    if(reader){
      await shell('settings delete secure enabled_accessibility_services');
      await shell('settings put secure accessibility_enabled 0');
    }
    await ctx?.close();
    await device.close();
    adb('reverse','--remove','tcp:4173');
  }
}
