// node scripts/measure-first-feed-photo.mjs https://host.example/community [rounds]
// Every visit uses a new anonymous browser context. Only print aggregate
// timings and dimensions, never the page URL, user data or media identifiers.
import {chromium,webkit} from 'playwright-core';
import {strict as assert} from 'node:assert';

const [address,repetitions='1']=process.argv.slice(2);
const rounds=Number(repetitions);
const url=address && URL.canParse(address)?new URL(address):null;
if(!url || !['https:','http:'].includes(url.protocol) || url.username || url.password ||
   !['/','/community'].includes(url.pathname) || url.search || url.hash ||
   !Number.isInteger(rounds) || rounds<1 || rounds>10){
  console.error('Usage: node scripts/measure-first-feed-photo.mjs <web-origin-or-community-url> [1-10 rounds]');
  process.exit(2);
}
url.pathname='/community';

// Run in the page clock, starting at navigation. Exclude the avatar, place
// thumbnails, offscreen slides and the low-resolution background layer.
async function visibleCover(){
  const deadline=performance.now()+20000;
  while(performance.now()<deadline){
    const frame=await measure();
    if(frame)return frame;
    await new Promise(resolve=>requestAnimationFrame(resolve));
  }
  throw new Error('No visible decoded cover');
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
    try{await photo.decode()}catch{return false}
    for(let i=0;i<2;i++){
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if(!visible())return false;
    }
    const rect=photo.getBoundingClientRect();
    return {
      ms:Math.round(performance.now()),pixels:[photo.naturalWidth,photo.naturalHeight],
      css:[Math.round(rect.width),Math.round(rect.height)],
      path:'/v1/posts/'+post.dataset.feedId+'/media/'+tile.dataset.slideId,
      width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
    };
  }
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
        requests.set(request,{pathname,feed,startMs:now()});
      }
    });
    page.on('response',response=>{
      const record=requests.get(response.request());
      if(record)Object.assign(record,{headersMs:now(),status:response.status(),
        type:response.headers()['content-type'],timing:response.headers()['server-timing']});
    });
    page.on('requestfinished',request=>{
      const record=requests.get(request);
      if(record)record.endMs=now();
    });
    await page.goto(url.href,{waitUntil:'commit',timeout:20000});
    const {path,ms,css,pixels,overflow,width:viewport}=await page.evaluate(visibleCover);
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
    return result;
  }finally{await page.close()}
}

for(const [name,engine,widths] of [['Edge',chromium,[1440,390]],['WebKit',webkit,[390]]]){
  const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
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
