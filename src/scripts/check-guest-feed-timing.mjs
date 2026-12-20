// Run only after checking staging health and quota. No sign-in, writes, post text or URLs in output.
import {observeFeedFrame,feedVariant} from './observe-feed-frame.mjs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';

// Playwright timings use the same request clock even without Timing-Allow-Origin.
// Include dispatch, connection setup and server work in the first-byte interval.
function phases(request){
  if(!request)return;
  const {responseStart,responseEnd}=request.timing();
  assert(responseStart>=0&&responseEnd>=responseStart,'Incomplete response timing');
  return {firstByte:Math.round(responseStart),body:Math.round(responseEnd-responseStart)};
}

if(process.argv.includes('--local-timing')){
  const server=createServer((req,res)=>{
    if(req.url==='/'){
      res.end('<!doctype html><title>Timing</title>');
      return;
    }
    setTimeout(()=>{
      res.writeHead(200,{'content-type':'application/octet-stream','cache-control':'no-store'});
      res.write('a');
      setTimeout(()=>res.end('b'),req.url==='/body'?300:0);
    },req.url==='/wait'?300:0);
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port);
    for(const path of ['/wait','/body']){
      const [request]=await Promise.all([
        page.waitForEvent('requestfinished',r=>r.url().endsWith(path)),
        page.evaluate(path=>fetch(path).then(r=>r.arrayBuffer()).then(b=>b.byteLength),path),
      ]);
      const timing=phases(request);
      console.log(path,timing);
      assert(timing[path==='/body'?'body':'firstByte']>=250);
      assert(timing[path==='/body'?'firstByte':'body']<200);
    }
  }finally{await browser.close();server.close()}
  process.exit(0);
}


const web='https://tripmate-stg-518b6.web.app';
const api='https://tripmate-stg-api-518b6.vercel.app';
const release=process.env.TRIPMATE_RELEASE;
assert.match(release,/^[a-f0-9]{40}$/);
for(const url of [web+'/release.json',api+'/api/health']){
  const res=await fetch(url);
  assert.equal(res.status,200);
  assert.equal((await res.json()).release,release);
}
const browser=await chromium.launch({channel:'msedge'});
async function sample(){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'vi-VN'});
  const errors=[];
  const started=[];
  const durations=new Map();
  const requests=new Map();
  const compact=new Set();
  page.on('request',r=>{
    if(r.method()==='GET' && r.url().startsWith(api+'/v1/posts/') && r.url().includes('/media/'))started.push(r.url());
  });
  page.on('pageerror',()=>errors.push('page'));
  page.on('response',r=>{
    if(r.url().startsWith(api+'/v1/')&&r.request().method()==='GET'){
      requests.set(r.url(),r.request());
      if(r.headers()['content-type']?.replaceAll(' ','')==='image/webp;variant=feed')compact.add(r.url());
      const timing=r.headers()['server-timing']??'';
      const durationsForRequest=Object.fromEntries([...timing.matchAll(/\b(app|access|file|recheck);dur=(\d+)/g)]
        .map(([,name,ms])=>[name,Number(ms)]));
      durations.set(r.url(),durationsForRequest);
    }
    if(r.url().startsWith(api+'/') && (r.status()>=400||!['GET','OPTIONS'].includes(r.request().method())))errors.push(r.status());
  });
  await page.addInitScript(observeFeedFrame);
  for(let round=0;round<3;round++){
    assert.deepEqual(errors,[]);
    started.length=0;
    durations.clear();
    requests.clear();
    compact.clear();
    const response=await page.goto(web+'/community',{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200);
    assert(response.headers()['content-security-policy']?.includes(api));
    if(process.argv.includes('--preloaded')){
      assert.match(await response.text(),/<link rel="modulepreload" crossorigin href="\/assets\/Community-/);
    }
    await page.waitForFunction(()=>window.feedTiming.post&&window.feedTiming.photo,null,{timeout:25000});
    const untilPhoto=started.length;
    // Keep the first visible frame independent of the cover. Network idle
    // alone need not imply that its object URL has reached a visible frame.
    if(process.argv.includes('--stages')){
      await page.waitForFunction(()=>window.feedTiming.lead,null,{timeout:25000});
    }
    await page.waitForLoadState('networkidle',{timeout:15000});
    const {source,leadSource,firstCategory,leadCategory,...result}=await page.evaluate(origin=>{
      const ms=Math.round;
      const network=performance.getEntriesByType('resource').filter(e=>e.name.startsWith(origin+'/v1/'));
      const timing=entry=>entry&&[ms(entry.startTime),ms(entry.responseEnd)];
      return {
        html:ms(performance.getEntriesByType('navigation')[0].responseEnd),
        feedRequests:network.filter(e=>e.name.startsWith(origin+'/v1/community')).length,
        feed:timing(network.find(e=>e.name.startsWith(origin+'/v1/community'))),
        firstCategory:window.feedTiming.firstCategory,
        leadCategory:window.feedTiming.leadCategory,
        source:window.feedTiming.source,
        firstMedia:timing(network.find(e=>e.name===window.feedTiming.source)),
        leadSource:window.feedTiming.leadSource,
        leadMedia:timing(network.find(e=>e.name===window.feedTiming.leadSource)),
        lead:window.feedTiming.lead&&ms(window.feedTiming.lead),
        albumsInView:[...document.querySelectorAll('.tm-feed .tm-photo-story')].filter(el=>{
          const box=el.getBoundingClientRect();
          return box.top<innerHeight && box.bottom>0;
        }).length,
        post:ms(window.feedTiming.post),photo:ms(window.feedTiming.photo),
      };
    },api);
    assert(started.includes(source)&&result.firstMedia);
    const repeats=started.length-new Set(started).size;
    const feedApp=[...durations].find(([url])=>url.startsWith(api+'/v1/community'))?.[1]?.app;
    const firstMediaApp=durations.get(source)?.app;
    const leadStages=durations.get(leadSource);
    const feedRequest=[...requests].find(([url])=>url.startsWith(api+'/v1/community'))?.[1];
    const firstVariant=feedVariant(requests.get(source),compact.has(source),firstCategory);
    const leadVariant=feedVariant(requests.get(leadSource),compact.has(leadSource),leadCategory);
    const networkPhases={
      feed:phases(feedRequest), first:phases(requests.get(source)), lead:phases(requests.get(leadSource)),
    };
    if(process.argv.includes('--stages')){
      assert(networkPhases.feed&&networkPhases.first&&networkPhases.lead);
      assert(leadSource&&result.leadMedia&&started.includes(leadSource));
      assert(firstVariant!=='unobserved'&&leadVariant!=='unobserved');
      for(const stage of ['app','access','file','recheck'])assert(Number.isFinite(leadStages?.[stage]));
    }
    console.log(round?'repeat':'cold',JSON.stringify({...result,firstVariant,leadVariant,compact:compact.size,compactLead:compact.has(leadSource),networkPhases,mediaOrder:started.indexOf(source)+1,feedApp,firstMediaApp,leadStages,untilPhoto,untilIdle:started.length,repeats}));
    assert.equal(repeats,0);
    assert.deepEqual(errors,[]);
    assert(result.feed);
    assert.equal(result.feedRequests,1);
  }
  await page.close();
}
try{
  const count=process.argv.includes('--series')?3:1;
  for(let i=0;i<count;i++)await sample();
}finally{await browser.close()}
