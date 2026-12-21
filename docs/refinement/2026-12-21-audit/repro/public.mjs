import {chromium,devices} from 'playwright-core';
const b=await chromium.launch({channel:'msedge'});
try{
 for(const device of ['Pixel 7','Desktop Edge']){
 const p=await b.newPage({...devices[device],locale:'vi-VN',reducedMotion:'reduce',baseURL:'https://heytripmate.me'});
 const meta=[],errors=[];p.on('pageerror',e=>errors.push(e.name));
 p.on('requestfinished',r=>{const u=new URL(r.url()),t=r.timing(); if(r.method()!=='GET'||!u.pathname.startsWith('/v1/'))return;
 meta.push([u.pathname.includes('media')?'media':u.pathname.split('/')[2].slice(0,18),Math.round(t.responseStart),Math.round(t.responseEnd)])});
 await p.goto('/community',{waitUntil:'domcontentloaded'});
 const sample=await p.evaluate(async()=>{
 const stats={};const start=performance.now();
 while(performance.now()-start<6000){
  const t=Math.round(performance.now());const first=document.querySelector('[data-feed-id]');
  if(first)stats.post??=t;
  if(document.querySelector('[data-feed-id] .tm-photo-story img'))stats.photoSlot??=t;
  if([...document.querySelectorAll('[data-feed-id] .tm-photo-story img')].some(i=>i.naturalWidth&&i.complete))stats.loadedPhoto??=t;
  if(stats.loadedPhoto)break;
  await new Promise(r=>requestAnimationFrame(r));
 }
 return {...stats,posts:document.querySelectorAll('[data-feed-id]').length,grids:document.querySelectorAll('[data-feed-id] .tm-photo-story').length,imgs:document.querySelectorAll('[data-feed-id] img').length,failed:document.querySelectorAll('.tm-photo-retry').length,bytes:performance.getEntriesByType('resource').filter(x=>x.name.startsWith(location.origin)).reduce((a,e)=>a+e.transferSize,0)};
 });console.log(JSON.stringify({device,sample,meta:meta.slice(0,10),errors}));
 await p.context().close();
 }
}finally{await b.close()}