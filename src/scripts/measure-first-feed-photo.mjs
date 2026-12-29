// node scripts/measure-first-feed-photo.mjs https://host.example/community [rounds]
// TRIPMATE_PHOTO_ORDER=desktop runs just Edge 1440, mobile-first reverses
// the Edge widths. matrix runs Edge + Chrome desktop and Edge + WebKit phone.
// TRIPMATE_PHOTO_DIAGNOSTICS=1 adds page-clock milestones.
// Every visit uses a new anonymous browser context. Only print aggregate
// timings and dimensions, never the page URL, user data or media identifiers.
import {chromium,webkit} from 'playwright-core';
import {strict as assert} from 'node:assert';

const [address,repetitions='1']=process.argv.slice(2);
const order=process.env.TRIPMATE_PHOTO_ORDER||'default';
const diagnostics=process.env.TRIPMATE_PHOTO_DIAGNOSTICS==='1';
const rounds=Number(repetitions);
const url=address && URL.canParse(address)?new URL(address):null;
if(!url || !['https:','http:'].includes(url.protocol) || url.username || url.password ||
   !['/','/community'].includes(url.pathname) || url.search || url.hash ||
   !['default','mobile-first','desktop','matrix'].includes(order) || !Number.isInteger(rounds) || rounds<1 || rounds>10){
  console.error('Usage: node scripts/measure-first-feed-photo.mjs <web-origin-or-community-url> [1-10 rounds]');
  console.error('Optional TRIPMATE_PHOTO_ORDER=default|mobile-first|desktop|matrix TRIPMATE_PHOTO_DIAGNOSTICS=1');
  process.exit(2);
}
url.pathname='/community';

// Run in the page clock, starting at navigation. Exclude the avatar, place
// thumbnails, offscreen slides and the low-resolution background layer.
async function visibleCover(diagnose){
  const deadline=performance.now()+20000;
  const images=diagnose?new WeakMap():null;
  const observer=diagnose?new MutationObserver(trackSource):null;
  // Record source insertion and load separately. Never trigger another
  // decode or layout pass, and never return blob URLs from the page.
  function trackSource(){
    const photo=document.querySelector('.tm-feed .tm-post[data-kind="photo"]')
      ?.querySelector('.tm-photo-story > [data-slide-id]:first-child')?.querySelector('img');
    if(photo?.src && images.get(photo)?.src!==photo.src){
      images.set(photo,{src:photo.src,srcMs:Math.round(performance.now()),loadMs:null});
    }
  }
  function loaded(event){
    const entry=images.get(event.target);
    if(entry && event.target.currentSrc===entry.src)entry.loadMs=Math.round(performance.now());
  }
  if(diagnose){
    observer.observe(document,{childList:true,subtree:true,attributeFilter:['src']});
    document.addEventListener('load',loaded,true);
    trackSource();
  }
  try{
    while(performance.now()<deadline){
      const frame=await measure();
      if(frame)return frame;
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    throw new Error('No visible decoded cover');
  }finally{
    observer?.disconnect();
    if(diagnose)document.removeEventListener('load',loaded,true);
  }
  async function measure(){
    const post=document.querySelector('.tm-feed .tm-post[data-kind="photo"]');
    const tile=post?.querySelector('.tm-photo-story > [data-slide-id]:first-child');
    const photo=tile?.querySelector('img');
    if(!photo?.complete || photo.naturalWidth<=200 || !photo.naturalHeight)return false;
    const src=photo.currentSrc;
    const visible=()=>{
      if(!photo.isConnected || photo.currentSrc!==src || !photo.complete ||
         tile.querySelector('.tm-photo-status'))return false;
      let opacity=1;
      for(let el=photo;el;el=el.parentElement){
        const style=getComputedStyle(el);
        opacity*=Number(style.opacity);
        if(style.visibility!=='visible' || style.display==='none' || opacity<0.99)return false;
      }
      const box=photo.getBoundingClientRect();
      const left=Math.max(box.left,0),right=Math.min(box.right,innerWidth);
      const top=Math.max(box.top,0),bottom=Math.min(box.bottom,innerHeight);
      return right-left>200 && bottom>top && tile.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2));
    };
    if(!visible())return false;
    const clearMs=diagnose?Math.round(performance.now()):undefined;
    try{await photo.decode()}catch{return false}
    const decodeCheckMs=diagnose?Math.round(performance.now()):undefined;
    for(let i=0;i<2;i++){
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if(!visible())return false;
    }
    const rect=photo.getBoundingClientRect();
    const observed=images?.get(photo);
    return {
      ms:Math.round(performance.now()),pixels:[photo.naturalWidth,photo.naturalHeight],
      css:[Math.round(rect.width),Math.round(rect.height)],
      path:'/v1/posts/'+post.dataset.feedId+'/media/'+tile.dataset.slideId,
      width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
      image:diagnose?{srcMs:observed?.src===src?observed.srcMs:null,
        loadMs:observed?.src===src?observed.loadMs:null,clearMs,decodeCheckMs}:undefined,
    };
  }
}

// Run after the final frame. Cross-origin resources may hide responseStart.
// Keep that timestamp null. Playwright can still provide a request-relative
// TTFB without mixing host timestamps into the navigation timeline.
function resources([feed,media]){
  const timing=entry=>entry && {
    startMs:Math.round(entry.startTime),
    responseStartMs:entry.responseStart>0?Math.round(entry.responseStart):null,
    responseEndMs:entry.responseEnd>0?Math.round(entry.responseEnd):null,
  };
  const resource=url=>url?timing(performance.getEntriesByName(url,'resource')[0])??null:null;
  return {navigation:timing(performance.getEntriesByType('navigation')[0]),feed:resource(feed),media:resource(media)};
}

// Omit descriptions, arbitrary metric names and unrecognized parameters.
function serverTiming(header){
  return header?.split(',').map(item=>item.trim()).filter(item=>
    /^(app|access|file|recheck|media|auth|docs|signature|member|gate);dur=\d{1,8}(?:\.\d{1,3})?$/.test(item)
  ).join(', ')||undefined;
}

// Never assume Chromium-only diagnostics are available on WebKit. Report
// unavailable timestamps as null instead of attributing them to the server.
function phases(request){
  if(!request)return null;
  const t=request.timing();
  const span=(a,b)=>a>=0 && b>=a?Math.round(b-a):null;
  return {
    dns:span(t.domainLookupStart,t.domainLookupEnd),
    connect:span(t.connectStart,t.connectEnd),
    tls:span(t.secureConnectionStart,t.connectEnd),
    untilRequest:span(0,t.requestStart),
    wait:span(t.requestStart,t.responseStart),
    body:span(t.responseStart,t.responseEnd),
  };
}

async function visit(browser,width){
  const mobile=width===390;
  const page=await browser.newPage({
    viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,
    ignoreHTTPSErrors:['localhost','127.0.0.1','[::1]'].includes(url.hostname),
  });
  try{
    let errors=0;
    const requests=new Map();
    page.on('pageerror',()=>errors++);
    const start=performance.now();
    const now=()=>Math.round(performance.now()-start);
    page.on('request',request=>{
      if(request.method()!=='GET')return;
      const {pathname,searchParams}=new URL(request.url());
      const feed=pathname==='/v1/community' && searchParams.get('mode')==='for-you';
      if(feed || /^\/v1\/posts\/[^/]+\/media\/[^/]+$/.test(pathname)){
        requests.set(request,{pathname,feed,startMs:now(),request});
      }
    });
    page.on('response',response=>{
      const record=requests.get(response.request());
      if(record)Object.assign(record,{headersMs:now(),status:response.status(),
        type:response.headers()['content-type'],timing:serverTiming(response.headers()['server-timing'])});
    });
    page.on('requestfinished',request=>{
      const record=requests.get(request);
      if(record)record.endMs=now();
    });
    const main=await page.goto(url.href,{waitUntil:'commit',timeout:20000});
    const {path,ms,css,pixels,overflow,width:viewport,image}=await page.evaluate(visibleCover,diagnostics);
    await page.waitForTimeout(500); // Observe immediate retries without charging them to paint.
    const records=[...requests.values()];
    const feed=records.filter(r=>r.feed);
    const media=records.filter(r=>r.pathname===path);
    const timing=record=>record && {startMs:record.startMs,headersMs:record.headersMs,endMs:record.endMs,status:record.status,type:record.type,timing:record.timing};
    const result={photoMs:ms,under2s:ms<2000,pixels,css,feed:timing(feed[0]),media:timing(media[0])??null,
      feedGets:feed.length,photoGets:media.length,duplicatePhotoGets:Math.max(0,media.length-1),errors};
    assert(viewport===width && overflow<=1,'unexpected viewport or horizontal overflow');
    assert(!errors,'page error');
    assert(feed.length===1 && feed[0].status===200,'missing, duplicate or failed feed request');
    assert(media.length<=1,'duplicate first photo request');
    assert(media.every(r=>r.status===200),'failed first photo request');
    if(diagnostics){
      const pair=[feed[0],media[0]];
      const network=await page.evaluate(resources,pair.map(r=>r?.request.url()??null));
      for(const [i,key] of ['feed','media'].entries()){
        if(!network[key])continue;
        const {responseStart}=pair[i].request.timing();
        network[key].ttfbMs=responseStart>=0?Math.round(responseStart):null;
      }
      result.timeline={...network,...image,visibleMs:ms};
      result.phases={html:phases(main?.request()),feed:phases(feed[0].request),media:phases(media[0]?.request)};
    }
    return result;
  }finally{await page.close()}
}

const runs=order==='desktop'?[['Edge',chromium,[1440]]]
  :order==='matrix'?[['Edge',chromium,[1440]],['Chrome',chromium,[1440]],['Edge',chromium,[390]],['WebKit',webkit,[390]]]
  :[['Edge',chromium,order==='mobile-first'?[390,1440]:[1440,390]],['WebKit',webkit,[390]]];
for(const [name,engine,widths] of runs){
  const browser=await engine.launch(engine===chromium?{channel:name==='Chrome'?'chrome':'msedge'}:{});
  try{
    for(let round=1;round<=rounds;round++)for(const width of widths){
      try{
        console.log(JSON.stringify({name,width,round,...await visit(browser,width)}));
      }catch(error){
        const failure=error?.code==='ERR_ASSERTION'?error.message:error.name;
        console.error(JSON.stringify({name,width,round,failure}));
        process.exitCode=1;
      }
    }
  }finally{await browser.close()}
}
