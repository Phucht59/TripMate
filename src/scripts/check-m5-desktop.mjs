// Local headed Edge lab. Isolated browser profile, no external destinations.
import {checkPaint} from './check-m5-accessibility.mjs';
import {chromium} from 'playwright-core';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const round=n=>Math.round(n*100)/100;
function stats(values){
  const list=[...values].sort((a,b)=>a-b);
  const q=p=>round(list[Math.ceil(list.length*p)-1]);
  return {samples:list.length,p50:q(.5),p95:q(.95),max:q(1),over16_7:list.filter(n=>n>16.7).length,over50:list.filter(n=>n>50).length};
}
function powershell(...args){
  return execFileSync('powershell.exe',['-NoProfile','-NonInteractive',...args],
    {encoding:'utf8',windowsHide:true,timeout:20000}).trim();
}
function observe(){
  const intervals=[],events=[],long=[];
  let previous,frame;
  function sample(t){
    if(previous)intervals.push(Math.round((t-previous)*100)/100);
    previous=t;
    frame=requestAnimationFrame(sample);
  }
  const event=e=>{
    const t=performance.now();
    const row={key:e.key,frame:intervals.length};
    events.push(row);
    requestAnimationFrame(()=>{
      row.nextFrame=Math.round((performance.now()-t)*100)/100;
      row.panel=!!document.querySelector('.tm-create-popover:not([inert])');
      row.focus=!!document.activeElement?.closest('.tm-create-popover');
    });
  };
  document.addEventListener('keydown',event,true);
  const observer=new PerformanceObserver(list=>{
    for(const item of list.getEntries())long.push(Math.round(item.duration));
  });
  observer.observe({entryTypes:['longtask']});
  frame=requestAnimationFrame(sample);
  window.finishSample=()=>{
    cancelAnimationFrame(frame);
    document.removeEventListener('keydown',event,true);
    observer.disconnect();
    return {intervals,events,long,visibility:document.visibilityState};
  };
}

export async function checkDesktop({baseURL,f,out}){
  assert.equal(process.platform,'win32');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const report={uia:[],runs:[],scans:[],errors:[]};
  report.monitors=JSON.parse(powershell('-Command',`Get-CimInstance Win32_VideoController | Where-Object CurrentRefreshRate | Select-Object CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate | ConvertTo-Json -Compress`));
  const axe=await readFile('.local/polish/node_modules/axe-core/axe.min.js','utf8');
  const browser=await chromium.launch({channel:'msedge',headless:false,args:['--force-renderer-accessibility=complete','--window-size=1500,980']});
  const page=await browser.newPage({baseURL,viewport:null,locale:'vi-VN',ignoreHTTPSErrors:true,serviceWorkers:'block'});
  page.setDefaultTimeout(9000);
  const trigger=page.locator('[data-create-trigger]:visible');
  const panel=page.locator('.tm-create-popover');
  const key=k=>page.keyboard.press(k);
  const wait=n=>page.waitForTimeout(n);
  try{
    const session=await browser.newBrowserCDPSession();
    const pid=(await session.send('SystemInfo.getProcessInfo')).processInfo.find(p=>p.type==='browser').id;
    report.version=browser.version();
    await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    page.on('pageerror',e=>report.errors.push(e.name));
    await page.goto('/trips');
    await page.locator('[name=email]').fill(f.accounts[0]);
    await page.locator('[name=password]').fill(f.password);
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await page.waitForURL('**/trips');
    await page.goto('/community');
    await page.locator('.tm-feed-entry').first().waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await page.bringToFront();
    await wait(400);
    report.viewport=await page.evaluate(()=>({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,visible:document.visibilityState}));
    console.log('Viewport',report.viewport);
    const native=async step=>{
      await wait(200);
      const focus=await page.evaluate(()=>({
        dom:document.activeElement.getAttribute('aria-label')||document.activeElement.tagName,
        visible:document.activeElement.matches(':focus-visible'),inPage:document.hasFocus(),
      }));
      let info;
      try{
        info=JSON.parse(powershell('-File','scripts/check-m5-uia.ps1','-BrowserProcess',String(pid)));
      }catch{info={error:'No native focus in QA window'}}
      console.log(step,JSON.stringify({...focus,...info}));
      report.uia.push({step,...focus,...info});
    };
    const scan=async step=>{
      if(!await page.evaluate(()=>Boolean(window.axe)))await page.addScriptTag({content:axe});
      const data=await page.evaluate(async()=>{
        const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
        return {version:r.testEngine.version,passes:r.passes.length,
          targets:r.incomplete.filter(i=>i.id==='color-contrast').flatMap(i=>i.nodes.map(n=>n.target[0])),
          review:r.incomplete.filter(i=>i.id!=='color-contrast').map(i=>({id:i.id,nodes:i.nodes.map(n=>n.target.join(' ').replace(/[a-f0-9]{15,}/gi,'<id>'))})),
          incomplete:r.incomplete.map(i=>[i.id,i.nodes.length]),
          violations:r.violations.map(i=>({id:i.id,count:i.nodes.length,
            nodes:i.nodes.slice(0,4).map(n=>n.target.join(' ').replace(/[a-f0-9]{15,}/gi,'<id>'))}))};
      });
      if(step==='place-search'){
        await page.screenshot({path:out+'search.png'});
        data.layers=await page.evaluate(selectors=>selectors.map(selector=>{
          const el=document.querySelector(selector);
          const panel=document.querySelector('.tm-discussion-picker[open] .tm-action-menu-panel');
          const b=panel.getBoundingClientRect();
          const boxes=[];
          for(const text of el.childNodes){
            if(text.nodeType!==Node.TEXT_NODE||!text.textContent.trim())continue;
            const range=new Range();range.selectNodeContents(text);
            for(const rect of range.getClientRects()){
              boxes.push({left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,
                covered:b.left<=rect.left&&b.top<=rect.top&&b.right>=rect.right&&b.bottom>=rect.bottom});
            }
          }
          return {selector,boxes,ink:getComputedStyle(el).webkitTextFillColor};
        }),data.targets);
      }
      data.paint=await checkPaint(page,data.targets);
      delete data.targets;
      console.log(step,JSON.stringify(data.violations),JSON.stringify(data.review),JSON.stringify(data.paint));
      report.scans.push({step,...data});
    };
    for(const reduced of [false,true]){
      await page.emulateMedia({colorScheme:reduced?'dark':'light',reducedMotion:reduced?'reduce':'no-preference'});
      await trigger.focus();
      await wait(320);
      await page.evaluate(observe);
      await wait(750);
      const idle=await page.evaluate(()=>window.finishSample());
      const run={reduced,idle:stats(idle.intervals),idleIntervals:idle.intervals};
      report.runs.push(run);
      await page.evaluate(observe);
      for(let i=0;i<10;i++){
        await key('Enter');
        await panel.waitFor();
        await wait(265);
        await key('Escape');
        await panel.waitFor({state:'detached'});
        assert(await trigger.evaluate(n=>document.activeElement===n));
        await wait(75);
      }
      const active=await page.evaluate(()=>window.finishSample());
      Object.assign(run,{...active,frames:stats(active.intervals),keyFrames:stats(active.events.map(e=>e.nextFrame))});
      console.log('samples',reduced,run.idle,run.frames,run.keyFrames);
      assert.equal(active.events.length,20);
      assert(active.events.every(e=>e.panel===(e.key==='Enter')&&e.focus===e.panel));
      assert.equal(active.visibility,'visible');
    }
    await key('Enter');await panel.waitFor();
    await native('first');
    await key('End');await native('last');
    await scan('create');
    await page.screenshot({path:out+'create.png'});
    await key('Escape');await native('trigger');
    const tabs=page.locator('.tm-community-header .tm-page-tabs button');
    await tabs.nth(1).focus();await key('Enter');
    await page.locator('.tm-discover-authors').waitFor();
    await native('following');
    await tabs.first().focus();await key('Enter');
    const post=page.locator('.tm-feed-entry').first();
    await post.waitFor();
    await native('home');
    const heart=post.locator('.tm-heart');
    await heart.focus();await native('heart');
    const discuss=post.locator('a.tm-post-action-icon').first();
    await discuss.focus();await native('discussion');
    await key('Enter');
    const dialog=page.locator('.tm-dialog-post-detail[open]');
    await dialog.waitFor();
    await dialog.locator('.tm-discussion-compose textarea').waitFor();
    await native('dialog');
    await scan('discussion');
    await page.screenshot({path:out+'discussion.png'});
    const comment=dialog.getByRole('button',{name:'Viết bình luận',exact:true});
    await comment.focus();await key('Enter');
    await native('composer');
    const draft=dialog.locator('.tm-discussion-compose textarea');
    await page.keyboard.insertText('Hẹn nhau bên sông nhé.');
    const attach=dialog.locator('.tm-discussion-picker summary');
    await attach.focus();
    await native('attach');
    await key('ArrowDown');
    await dialog.locator('.tm-discussion-picker[open] input[type=search]').waitFor();
    await native('search');
    await scan('place-search');
    await key('Escape');
    await wait(190);
    await native('attach-return');
    // The opaque place picker hides two text runs. Verify actual coverage
    // and measure those same runs again as soon as the picker is dismissed.
    const search=report.scans.find(s=>s.step==='place-search');
    for(const selector of search.paint.unmeasured){
      const layer=search.layers.find(l=>l.selector===selector);
      assert(layer.boxes.length&&layer.boxes.every(b=>b.covered),JSON.stringify(layer));
    }
    const exposed=await checkPaint(page,search.layers.map(l=>l.selector));
    search.afterDismiss=exposed;
    assert.deepEqual(exposed.unmeasured,[]);
    assert.deepEqual(exposed.below,[]);
    assert(await attach.evaluate(n=>n===document.activeElement));
    const add=dialog.locator('.tm-post-stop button').first();
    await add.focus();
    await native('plan');
    await key('Enter');
    const sheet=page.locator('.tm-schedule-sheet[open]');
    await sheet.waitFor();
    await native('sheet');
    await scan('sheet');
    await page.screenshot({path:out+'sheet.png'});
    await key('Escape');
    await sheet.waitFor({state:'detached'});
    await native('plan-return');
    assert(await add.evaluate(n=>n===document.activeElement));
    report.draft=await draft.inputValue()==='Hẹn nhau bên sông nhé.';
    assert(report.draft);
    await draft.fill('');
    await key('Escape');
    await dialog.waitFor({state:'detached'});
    await native('return');
    report.returned=await discuss.evaluate(n=>document.activeElement===n);
    console.log('Returned',report.returned);
    assert(report.returned);
    await page.evaluate(()=>localStorage.setItem('tripmate.language','en'));
    await page.reload();
    await page.locator('html[lang=en]').waitFor({state:'attached'});
    await discuss.focus();
    await key('Enter');
    await attach.waitFor();
    await add.focus();
    await native('plan-en');
    await attach.focus();
    await native('attach-en');
    await scan('discussion-en');
    await page.screenshot({path:out+'english.png'});
    const read=step=>report.uia.find(row=>row.step===step);
    assert.equal(read('trigger').expand,'Collapsed');
    assert.equal(read('following').toggle,'On');
    assert.equal(read('home').toggle,'On');
    assert.equal(read('heart').toggle,'Off');
    assert.equal(read('discussion').type,'ControlType.Hyperlink');
    assert.equal(read('composer').type,'ControlType.Edit');
    assert.equal(read('plan').label,'Thêm vào lịch · Phố cổ Hội An');
    assert.equal(read('plan-en').label,'Add to plan · Phố cổ Hội An');
    assert.equal(read('attach').label,'Gắn điểm vào bình luận');
    assert.equal(read('attach-en').label,'Tag place in comment');
    for(const [a,b] of [['attach','attach-return'],['plan','plan-return'],['discussion','return']]){
      assert.equal(read(a).label,read(b).label);
    }
    assert.deepEqual(report.errors,[]);
    for(const row of report.uia)assert(row.label&&row.visible&&row.focusable&&!row.offscreen&&row.inPage,JSON.stringify(row));
    for(const row of report.scans){
      assert.deepEqual(row.violations,[]);
      assert.deepEqual(row.review,[]);
      assert.deepEqual(row.paint.below,[]);
      if(row.step!=='place-search')assert.deepEqual(row.paint.unmeasured,[]);
    }
  }catch(error){
    console.error(error.message.slice(0,180),error.stack?.split('\n').find(line=>line.includes('check-m5-desktop'))?.split(':').slice(-2).join(':'));
    await page.screenshot({path:out+'failure.png'}).catch(()=>{});
    throw error;
  }finally{
    await browser.close();
    await writeFile(out+'result.json',JSON.stringify(report,null,2)+'\n');
  }
}
