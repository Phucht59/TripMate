import assert from 'node:assert/strict';
import {installMeter} from '../m6-meter.mjs';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {invalidate} from '../../services/api/src/disc/feed.ts';
export async function run({p,record,shot,cdp,wait,f}){
 const {db}=getFirebaseAdmin(),meter=installMeter({trackRepeated:true});
 const grid=p.locator('.tm-moment');
 const log=[];
 await p.addInitScript(()=>{
  // Use the opening visit only for order. Login, delivery tokens and all fetches remain real.
  if(location.pathname==='/explore')window.tripmateOpening={
    visit:'tm94-compare-'+sessionStorage.getItem('tm94-rank'),path:'',result:Promise.resolve(null),release(){},cancel(){},
  };
  window.tmStats={cls:0,lcp:null,grid:null};
  new PerformanceObserver(list=>{for(const item of list.getEntries())if(!item.hadRecentInput)window.tmStats.cls+=item.value}).observe({type:'layout-shift',buffered:true});
  new PerformanceObserver(list=>{window.tmStats.lcp=list.getEntries().at(-1)?.startTime}).observe({type:'largest-contentful-paint',buffered:true});
  const observer=new MutationObserver(()=>{
   if(!document.querySelector('.tm-moment')?.getClientRects().length)return;
   observer.disconnect();requestAnimationFrame(()=>{window.tmStats.grid=Math.round(performance.now())});
  });
  observer.observe(document,{childList:true,subtree:true});
 });
 const stats=async()=>p.evaluate(()=>{
  const local=performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin));
  const sum=rows=>rows.reduce((s,r)=>s+r.transferSize,0);
  const calls=local.filter(r=>r.name.includes('/v1/'));
  const apiBytes=sum(calls);
  return {...window.tmStats,requests:local.length,api:calls.length,apiBytes,
   repeatedPaths:calls.length-new Set(calls.map(r=>r.name)).size,
   cached:local.filter(r=>!r.transferSize&&r.decodedBodySize>0).length,
   feedBytes:sum(calls.filter(r=>new URL(r.name).pathname==='/v1/discovery')),
   decodedFeedBytes:calls.filter(r=>new URL(r.name).pathname==='/v1/discovery').reduce((n,r)=>n+r.decodedBodySize,0),
   bytes:sum(local),js:sum(local.filter(r=>r.name.endsWith('.js'))),css:sum(local.filter(r=>r.name.endsWith('.css'))),
   images:sum(local.filter(r=>r.initiatorType==='img')),cards:document.querySelectorAll('.tm-moment').length};
 });
 const measure=async(view,iteration,phase,action,count=20)=>{
  await p.evaluate(()=>performance.clearResourceTimings());
  const sdk=meter.start(),start=performance.now();
  await action();
  if(count)await grid.nth(count-1).waitFor();
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  const ready=Math.round(performance.now()-start);
  if(phase==='warm'){
   const visible=await p.evaluate(async()=>{
    const counts=new Set();
    const viewport=()=>Array.from(document.querySelectorAll('.tm-moment')).filter(node=>{
      const {x,y,width:w,height:h}=node.getBoundingClientRect();
      const shown=Math.max(0,Math.min(innerWidth,x+w)-Math.max(0,x))*Math.max(0,Math.min(innerHeight,y+h)-Math.max(0,y));
      return !document.hidden && shown>0 && shown>=.5*Math.min(innerHeight,h)*w;
    });
    viewport().forEach(n=>counts.add(n));
    for(let i=0;i<11;i++){
     await new Promise(done=>setTimeout(done,95));
     const active=new Set(viewport());
     for(const n of counts)if(!active.has(n))counts.delete(n);
    }
    return counts.size;
   });
   sdk.visible=visible;
  }else await wait(450);
  meter.end();const values=await stats();
  if(!['cold','warm','reload'].includes(phase))for(const key of ['cls','lcp','grid'])delete values[key];
  log.push({view,iteration,phase,ready,...sdk,...values});
 };
 p.setDefaultTimeout(12000);
 try{
  for(const [width,height] of [[390,844],[1440,900]]){
   await p.setViewportSize({width,height});
   for(let i=0;i<5;i++){
    await p.evaluate(n=>sessionStorage.setItem('tm94-rank',String(n)),i);
    invalidate(db);
    await cdp.send('Network.clearBrowserCache');
    await measure(width,i,'cold',()=>p.goto('/explore',{waitUntil:'domcontentloaded'}));
    await p.goto('/trips');await p.locator('.tm-shell').waitFor();await wait(240);
    await measure(width,i,'warm',()=>p.goto('/explore',{waitUntil:'domcontentloaded'}));
    if(!i)await shot(p,'warm-'+width);
    await measure(width,i,'reload',()=>p.reload({waitUntil:'domcontentloaded'}));
    const place=p.locator('.tm-moment a[href^="/places/"]').first();
    await place.click();await p.waitForURL('**/places/**');await p.locator('.tm-place-index').waitFor();
    await measure(width,i,'back',()=>p.goBack({waitUntil:'commit'}));
    const more=p.getByRole('button',{name:'Xem thêm gợi ý'}).first();
    await more.scrollIntoViewIfNeeded();await wait(210);
    await measure(width,i,'more',()=>more.click(),40);
   }
   await record({id:'page',width,height,samples:log.filter(row=>row.view===width)});
  }
  await p.route('**/v1/account/discovery',r=>r.fulfill({status:503,json:{code:'authority-unavailable',requestId:'qa-load'}}));
  for(let i=0;i<5;i++)await measure(1440,i,'failure',async()=>{
    await p.goto('/explore',{waitUntil:'domcontentloaded'});
    await p.locator('.tm-choice-outage [role=alert],main [role=alert],.tm-moment').first().waitFor();
  },0);
  await record({id:'failure',samples:log.filter(row=>row.phase==='failure')});
  if(!process.env.TRIPMATE_TM94_REFERENCE)assert.ok(log.filter(x=>x.phase==='failure').every(x=>!x.cards));
  // Capture before/after on the same seed after the measurement windows have ended.
  await p.unroute('**/v1/account/discovery');
  for(const [name,path] of [['today','/today'],['planner','/trips/'+f.tripId+'/planner'],['admin','/admin']]){
   if(name==='admin' && !process.env.TRIPMATE_TM94_REFERENCE)continue;
   await p.goto(path);await wait(1200);
   for(const [width,height] of [[1440,900],[390,844]]){
    await p.setViewportSize({width,height});await wait(490);await shot(p,name+'-'+width);
   }
  }
 }catch(error){await record({id:'interrupted',last:log.slice(-2)});await shot(p,'failure');throw error}
 finally{meter.close()}
}
