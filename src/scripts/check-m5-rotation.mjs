import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {cpus,release} from 'node:os';

const round=n=>Math.round(n*100)/100;
function stats(values){
  const sorted=values.slice().sort((a,b)=>a-b);
  const at=p=>sorted[Math.ceil(p*sorted.length)-1];
  return {count:values.length,p50:at(.5),p95:at(.95),max:at(1)};
}

// Keep the sampling callback free of DOM measurements. Get the layout
// counters separately at the boundaries of each measured interaction.
function start(){
  let last,id;
  const frames=[],long=[];
  const observer=new PerformanceObserver(entries=>{
    for(const e of entries.getEntries())long.push(Math.round(e.duration));
  });
  observer.observe({type:'longtask'});
  function frame(t){
    if(last)frames.push(Math.round((t-last)*100)/100);
    last=t;
    id=requestAnimationFrame(frame);
  }
  id=requestAnimationFrame(frame);
  window.stopMeasurement=()=>{
    observer.disconnect();
    cancelAnimationFrame(id);
    delete window.stopMeasurement;
    return {frames,long,visible:document.visibilityState==='visible'};
  };
}
async function profile(page,session,name,press,settled){
  const metrics=async()=>Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map(r=>[r.name,r.value]));
  await page.evaluate(start);
  const prior=await metrics();
  await press();
  await settled();
  const next=await metrics();
  const row=await page.evaluate(()=>window.stopMeasurement());
  assert(row.visible&&row.frames.length>0,name);
  return {name,layouts:next.LayoutCount-prior.LayoutCount,styles:next.RecalcStyleCount-prior.RecalcStyleCount,
    layoutMs:round(1000*(next.LayoutDuration-prior.LayoutDuration)),...row};
}
async function sample(page,session,reduced,width){
  const key=k=>page.keyboard.press(k);
  const trigger=page.locator('[data-create-trigger]:visible');
  const panel=page.locator('.tm-create-popover');
  const runs=[];
  const hit=async(selector,state)=>{
    await selector.waitFor({state});
    await page.waitForTimeout(reduced?140:300);
  };
  await page.setViewportSize({width,height:width===390?844:900});
  await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
  await trigger.focus();
  await page.waitForTimeout(450);
  for(let i=0;i<8;i++){
    const open=await profile(page,session,'open',()=>key('Enter'),()=>hit(panel,'visible'));
    assert(await panel.evaluate(n=>n.contains(document.activeElement)));
    const close=await profile(page,session,'close',()=>key('Escape'),()=>hit(panel,'detached'));
    assert(await trigger.evaluate(n=>n===document.activeElement));
    runs.push(open,close);
  }
  return {width,reduced,runs};
}
function locationOfFocus(){
  const menu=document.querySelector('.tm-create-popover');
  const anchor=[...document.querySelectorAll('[data-create-trigger][aria-expanded=true]')].find(n=>n.offsetWidth);
  const target=document.activeElement;
  const a=anchor.getBoundingClientRect(),b=menu.getBoundingClientRect(),c=target.getBoundingClientRect();
  const gap=Math.max(a.top-b.bottom,b.top-a.bottom);
  const origin=parseFloat(getComputedStyle(menu).transformOrigin);
  return {index:[...menu.querySelectorAll('a')].indexOf(target),focus:target.matches(':focus-visible'),
    hit:target.contains(document.elementFromPoint(c.left+c.width/2,c.top+c.height/2)),
    room:Math.floor(Math.min(c.top-b.top,b.bottom-c.bottom,c.left-b.left,b.right-c.right)),
    gap:Math.round(gap),outside:Math.max(0,-b.left,-b.top,b.right-innerWidth,b.bottom-innerHeight),
    originError:Math.round(Math.abs(origin+b.left-a.left-a.width/2)*100)/100,
    offset:Math.round(menu.scrollTop),pageY:Math.round(scrollY),available:Math.round(b.height)};
}
async function rotate(page,engine,reduced,out){
  const key=k=>page.keyboard.press(k);
  const trigger=page.locator('[data-create-trigger]:visible');
  const panel=page.locator('.tm-create-popover');
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height});
    await page.waitForTimeout(320);
  };
  await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
  await resize(390,844);
  await trigger.focus();
  await key('Enter');
  await panel.waitFor();
  await key('End');
  await page.waitForTimeout(300);
  const first=await page.evaluate(locationOfFocus);
  await resize(568,240);
  const last=await page.evaluate(locationOfFocus);
  if(!reduced)await page.screenshot({path:out+engine+'-short.png'});
  await key('Home');
  await page.waitForTimeout(180);
  const home=await page.evaluate(locationOfFocus);
  await key('End');
  await resize(390,844);
  const back=await page.evaluate(locationOfFocus);
  await resize(1440,900);
  const switched=!(await panel.count())&&await trigger.evaluate(n=>n===document.activeElement);
  if(!switched)await key('Escape');
  await page.waitForTimeout(230);
  return {engine,reduced,first,last,home,back,switched};
}
export async function checkRotation({baseURL,out,f}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const report={cpu:cpus()[0].model,os:release(),node:process.version,engines:{},measurements:[],rotation:[],errors:[]};
  try{
    for(const [engine,driver,options] of [['edge',chromium,{channel:'msedge'}],['webkit',webkit,{}],['firefox',firefox,{}],['chrome',chromium,{channel:'chrome'}]]){
      const browser=await driver.launch({headless:true,...options});
      try{
        report.engines[engine]=browser.version();
        const page=await browser.newPage({baseURL,locale:'vi-VN',ignoreHTTPSErrors:true,serviceWorkers:'block'});
        page.setDefaultTimeout(10000);
        await page.route(url=>url.hostname!=='127.0.0.1',route=>route.abort());
        page.on('pageerror',e=>report.errors.push([engine,e.name]));
        await page.goto('/trips');
        await page.locator('[name=email]').fill(f.accounts[0]);
        await page.locator('[name=password]').fill(f.password);
        await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
        await page.waitForURL('**/trips');
        await page.goto('/community');
        await page.locator('.tm-feed-entry').first().waitFor();
        await page.evaluate(()=>document.fonts.ready);
        if(engine==='edge'){
          const session=await page.context().newCDPSession(page);
          await session.send('Performance.enable');
          for(const width of [1440,390])for(const reduced of [false,true]){
            const row=await sample(page,session,reduced,width);
            const frames=row.runs.flatMap(r=>r.frames);
            row.summary={openLayouts:stats(row.runs.filter(r=>r.name==='open').map(r=>r.layouts)),
              frames:stats(frames),over16:frames.filter(t=>t>16.7).length,over33:frames.filter(t=>t>33.4).length,
              long:row.runs.flatMap(r=>r.long)};
            report.measurements.push(row);
            console.log(engine,width,reduced,JSON.stringify(row.summary));
          }
          await session.detach();
        }
        for(const reduced of [false,true]){
          const row=await rotate(page,engine,reduced,out);
          console.log(engine,reduced,row.last.index,row.last.room,row.last.hit,row.switched);
          report.rotation.push(row);
        }
      }finally{await browser.close()}
    }
  }finally{await writeFile(out+'result.json',JSON.stringify(report,null,2)+'\n')}
  assert.deepEqual(report.errors,[]);
  assert.equal(report.rotation.length,8);
  for(const row of report.rotation){
    assert(row.switched);
    assert.equal(row.last.pageY,row.first.pageY);
    assert.equal(row.home.pageY,row.last.pageY);
    for(const step of ['first','last','home','back']){
      const m=row[step];
      assert.equal(m.index,step==='home'?0:3);
      assert(m.hit&&m.focus&&m.room>=-1&&m.outside<=1&&m.gap>=3&&m.originError<=1,JSON.stringify([row.engine,step,m]));
    }
  }
}
