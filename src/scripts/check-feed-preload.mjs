// Run build-cloud-web.mjs stg --probe with TRIPMATE_RELEASE set first.
// Compare the same compiled files. Intercept all traffic and use no credentials.
import {chromium,firefox,webkit} from 'playwright-core';
import {readFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {gzipSync} from 'node:zlib';
// Snapshot probe-hosting-stg/public as probe-df1be58 before rebuilding.
// Compare the two /community bundles with a shared JS download budget.
const locale=process.argv.includes('--locale');
const english=process.argv.includes('--english');
const csp=locale?JSON.parse(await readFile('.local/launch/probe-hosting-stg/firebase.json','utf8')).hosting.headers[0].headers.find(h=>h.key==='Content-Security-Policy').value:null;
const brand=locale||process.argv.includes('--brand');
const split=brand||process.argv.includes('--split');
const baseline=locale?'.local/launch/probe-5912e78':brand?'.local/launch/probe-dac4d04':'.local/launch/probe-df1be58';
const rate=process.argv.includes('--fast')?8192:256; // KiB/s
const paint=split||process.argv.includes('--paint');
const feedDelay=process.argv.includes('--slow-feed')?450:60;
const photo=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
const example={id:'sample',kind:'photo',body:'Đi Hội An',visibility:'public',mediaIds:['view'],
  author:{handle:'tester',displayName:'QA'},placeIds:[],heartCount:0,hearted:false,createdAt:Date.now()};
const shader=process.argv.includes('--shader-dock');
const root=shader?'.local/launch/probe-47e5fc1':'.local/launch/probe-hosting-stg/public';
if(shader)assert.equal(JSON.parse(await readFile(root+'/release.json','utf8')).release,
  '47e5fc198631a4461a87d79398f8533801f1e159');
const origin='https://local.invalid';
const directory=(await readdir(root+'/assets')).filter(name=>name.startsWith('vietnam-')&&name.endsWith('.js'));
assert.equal(directory.length,1,'Keep the place directory separate from the feed');
if(split)assert.equal(JSON.parse(await readFile(baseline+'/release.json','utf8')).release,
  locale?'5912e78db319cb16754f2c6c12acdb0089fb8b35':brand?'dac4d041ea8afea6c0eb71f37f49fa8ae4f2240e':'df1be5827cdd16a1489c86472b3a55fd6a93aa53');
const prior=split?await readFile(baseline+'/community.html','utf8'):null;
const shell=await readFile(root+'/index.html','utf8');
const feed=await readFile(root+'/community.html','utf8');
assert(!shell.includes('/Community-') && feed.includes('/Community-'));
for(const engine of (process.argv.includes('--edge')?[chromium]:[chromium,webkit,firefox])){
  const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
  try{
    const samples=[[],[]],posts=[[],[]],images=[[],[]];
    for(const variant of (process.argv.includes('--reverse')?[1,0,0,1,1,0]:[0,1,1,0,0,1])){
      const assets=split&&!variant?baseline:root;
      let bytes=0,available=0;
      const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
      if(english)await page.addInitScript(()=>localStorage.setItem('tripmate.language','en'));
      let dictionaries=0;
      let requests=0,modules=0,lookups=0,downloads=0;
      if(paint)await page.addInitScript(()=>{
        const frames=window.framesSeen={maxGap:0,maxTask:0,hidden:0};
        let prior=performance.now();
        if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
          new PerformanceObserver(list=>{
            for(const item of list.getEntries())frames.maxTask=Math.max(frames.maxTask,Math.round(item.duration));
          }).observe({type:'longtask'});
        }
        const observer=new MutationObserver(()=>{
          if(document.querySelector('.tm-feed .tm-post')){
            frames.lang=document.documentElement.lang;
            frames.mounted=Math.round(performance.now());
            observer.disconnect();
          }
        });
        observer.observe(document,{childList:true,subtree:true});
        document.addEventListener('visibilitychange',()=>{if(document.hidden)frames.hidden++;});
        requestAnimationFrame(function observe(){
          const now=performance.now();
          frames.maxGap=Math.max(frames.maxGap,Math.round(now-prior));
          prior=now;
          const post=document.querySelector('.tm-feed .tm-post');
          const img=post?.querySelector('.tm-photo-story img');
          if(post?.getBoundingClientRect().height&&post.innerText.includes('Đi Hội An')){
            window.framesSeen.post??=Math.round(performance.now());
          }
          if(img?.naturalWidth&&img.getBoundingClientRect().top<innerHeight&&img.getBoundingClientRect().height>0){
            window.framesSeen.photo??=Math.round(performance.now());
          }
          if(!window.framesSeen.photo||!window.framesSeen.post)requestAnimationFrame(observe);
        });
      });
      const errors=[];
      page.on('pageerror',e=>errors.push(e.name));
      await page.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if(url.protocol==='blob:')return route.continue();
        if(url.origin===origin){
          if(url.pathname.includes('/english-'))dictionaries++;
          if(url.pathname==='/community')return route.fulfill({contentType:'text/html',
            headers:locale?{'Content-Security-Policy':csp}:{},
            body:(variant?feed:(prior??shell)).replace(/<link rel="preconnect"[^>]*>/,'')});
          if(!url.pathname.startsWith('/assets/'))return route.abort();
          if(url.pathname.includes('/Community-'))modules++;
          if(url.pathname==='/assets/'+directory[0])lookups++;
          if(split&&url.pathname.endsWith('.js')){
            const earliest=performance.now()+180;
            const file=await readFile(assets+url.pathname);
            const size=gzipSync(file).length;
            bytes+=size;
            available=Math.max(available,earliest)+size*1000/(rate*1024);
            await delay(Math.max(0,available-performance.now()));
            return route.fulfill({contentType:'text/javascript',body:file});
          }
          await delay(180);
          return route.fulfill({path:assets+url.pathname});
        }
        const headers={'Access-Control-Allow-Origin':origin};
        if(url.pathname==='/v1/community'){
          requests++;
          if(paint){
            await delay(feedDelay);
            return route.fulfill({headers,json:{items:[example],nextCursor:null}});
          }
        }
        if(paint&&url.pathname==='/v1/posts/sample/media/view'){
          downloads++;
          await delay(200);
          return route.fulfill({headers,body:photo,contentType:'image/webp'});
        }
        return route.fulfill({headers,json:{items:[],nextCursor:null}});
      });
      await page.goto(origin+'/community');
      await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/v1/community')),null,{timeout:6000});
      const start=await page.evaluate(()=>Math.round(performance.getEntriesByType('resource').find(r=>r.name.includes('/v1/community')).startTime));
      if(paint){
        await page.waitForFunction(()=>window.framesSeen.post&&window.framesSeen.photo,null,{timeout:10000}).catch(async error=>{
          console.log(engine.name(),variant,requests,modules,downloads,errors,await page.evaluate(()=>{
            const img=document.querySelector('.tm-photo-story img');
            return {status:document.querySelector('.tm-photo-story')?.innerText,seen:window.framesSeen,visible:document.visibilityState,width:img?.naturalWidth,top:img?.getBoundingClientRect().top,
              post:document.querySelector('.tm-feed .tm-post')?.innerText.includes('Đi Hội An')};
          }));
          throw error;
        });
        const result=await page.evaluate(()=>{
          const resources=performance.getEntriesByType('resource');
          const end=match=>Math.round(resources.find(r=>r.name.includes(match))?.responseEnd??0);
          return {...window.framesSeen,feedEnd:end('/v1/community'),codeEnd:end('/Community-'),
            mediaStart:Math.round(resources.find(r=>r.name.includes('/posts/sample/media/'))?.startTime??0),
            mediaEnd:end('/posts/sample/media/'),
            latestScript:Math.round(Math.max(0,...resources.filter(r=>r.name.endsWith('.js')).map(r=>r.responseEnd)))};
        });
        if(locale)assert.equal(result.lang,english?'en':'vi');
        const {post,photo}=result;
        if(post>2000||process.argv.includes('--trace'))console.log('frame',engine.name(),variant,JSON.stringify(result));
        posts[variant].push(post);
        images[variant].push(photo);
      }
      await page.waitForLoadState('networkidle');
      assert(!(await page.requests()).some(r=>r.url().includes('/assets/firestore-')));
      if(split)console.log('split',engine.name(),variant,rate,bytes,start,posts[variant].at(-1),images[variant].at(-1));
      if(locale){
        const expected=Number(english&&variant===1);
        assert.equal(dictionaries,expected);
        assert.equal(await page.locator('link[rel=modulepreload][href*="/english-"]').count(),expected);
      }
      if(brand){
        assert(await page.locator('.tm-brand-mark svg').count()>0);
        assert(await page.locator('.tm-wordmark').first().innerText()==='TripMate');
        assert.equal(await page.locator('.tm-post button:has(.tm-brand-icon)').count(),0,'Guest has no save action');
      }
      assert.equal(downloads,Number(paint));
      assert.deepEqual(errors,[]);
      assert.equal(requests,1);
      assert.equal(modules,1);
      assert.equal(lookups,0,'Do not fetch the local directory on feed entry');
      samples[variant].push(start);
      await page.close();
    }
    if(paint)console.log(engine.name(),feedDelay,'post',posts,'photo',images);
    console.log(engine.name(),samples,'medians',samples.map(a=>a.sort((x,y)=>x-y)[1]));
  }finally{await browser.close()}
}
