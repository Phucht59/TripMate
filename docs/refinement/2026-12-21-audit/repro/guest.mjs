import {chromium,devices,webkit} from 'playwright-core';
for(const engine of [chromium,webkit]){
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try{
 for(let i=0;i<(engine===chromium?3:1);i++){
  const p=await browser.newPage({...devices[engine===chromium?'Pixel 7':'iPhone 13'],locale:'vi-VN',reducedMotion:'reduce',baseURL:'https://heytripmate.me'});
  const errors=[];let times=[];
  p.on('pageerror',e=>errors.push(e.name));
  p.on('requestfinished',r=>{let t=r.timing(),u=new URL(r.url());if(u.origin==='https://api.heytripmate.me' && u.pathname.startsWith('/v1/') && /feed|posts|stories/.test(u.pathname))times.push([u.pathname.includes('media')?'media':u.pathname.includes('stories')?'story':'feed',Math.round(t.responseStart),Math.round(t.responseEnd)])});
  await p.goto('/');await p.locator('.tm-guest-entry').waitFor();
  await p.evaluate(()=>{window.auditStart=performance.now()});
  await p.locator('.tm-guest-entry').tap();
  const metrics=await p.evaluate(async()=>{const m={};while(performance.now()-window.auditStart<8000){
   const elapsed=Math.round(performance.now()-window.auditStart);
   if(document.querySelector('.tm-feed-entry, .tm-feed .tm-empty, .tm-feed .tm-inspiration a'))m.result??=elapsed;
   if(document.querySelector('[data-feed-id]'))m.post??=elapsed;
   if([...document.querySelectorAll('[data-feed-id] .tm-media-grid img')].some(x=>x.complete&&x.naturalWidth&&x.getBoundingClientRect().top<innerHeight))m.visibleImage??=elapsed;
   if(m.visibleImage&&m.post&&m.result)break;
   await new Promise(r=>requestAnimationFrame(r))} return {...m,overflow:document.documentElement.scrollWidth-innerWidth}});
  await p.goto('/explore');await p.locator('.tm-place-card').first().waitFor();
  await p.locator('.tm-place-card a[href^="/places/"],a.tm-place-card[href^="/places/"]').first().tap();await p.waitForURL('**/places/*');
  await p.goto('/trips');await p.waitForURL('**/auth');
  console.log(JSON.stringify({engine:engine.name(),i,metrics,times:times.slice(0,6),errors,gate:true}));
  await p.context().close();
 }
 }finally{await browser.close()}
}