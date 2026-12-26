import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {invalidate} from '../../services/api/src/disc/feed.ts';

export async function run({p,cdp,record,wait}){
 const {db}=getFirebaseAdmin();
 await p.setViewportSize({width:390,height:844});
 await p.addInitScript(()=>{
   if(location.pathname!=='/explore')return;
   window.tripmateOpening={visit:'tm94-compare-2',path:'',result:Promise.resolve(null),release(){},cancel(){}};
   window.trace={};
   new PerformanceObserver(l=>{
     for(const e of l.getEntries())if(e.duration>50)(window.trace.long??=[]).push([Math.round(e.startTime),Math.round(e.duration)]);
   }).observe({type:'longtask',buffered:true});
   const observer=new MutationObserver(()=>{
    for(const [name,s] of [['shell','.tm-shell'],['search','.tm-explore-search'],['cards','.tm-moment']]){
     if(!window.trace[name] && document.querySelector(s))window.trace[name]=Math.round(performance.now());
    }
    if(window.trace.cards){observer.disconnect();requestAnimationFrame(()=>{window.trace.grid=Math.round(performance.now())})}
   });
   observer.observe(document,{childList:true,subtree:true});
 });
 for(let i=0;i<5;i++){
  invalidate(db);
  await cdp.send('Network.clearBrowserCache');
  await p.goto('/explore',{waitUntil:'domcontentloaded'});
  await p.locator('.tm-moment').nth(19).waitFor();
  await wait(340);
  const data=await p.evaluate(()=>{
   const nav=performance.getEntriesByType('navigation')[0];
   const resources=performance.getEntriesByType('resource').filter(e=>e.startTime<window.trace.grid && e.name.startsWith(location.origin));
   const label=r=>{
    const url=new URL(r.name);
    if(url.pathname.startsWith('/v1/'))return url.pathname.split('/').slice(2,4).map(s=>/^(account|capabilities|discovery|inbox|saved|notifications|trips|profiles|places)$/.test(s)?s:'service').join('/');
    if(url.pathname.startsWith('/assets/') && /\.(css|js)$/.test(url.pathname))return url.pathname.split('/').at(-1).slice(0,-12).replace(/-$/,'');
    return r.initiatorType;
   };
   return {...window.trace,html:[nav.responseStart,nav.responseEnd,nav.domInteractive,nav.domContentLoadedEventEnd].map(Math.round),
    events:resources.map(r=>[label(r),...[r.startTime,r.requestStart,r.responseStart,r.responseEnd,r.transferSize].map(Math.round)])};
  });
  assert.ok(data.grid && data.events.length);
  await record(data);
 }
}
