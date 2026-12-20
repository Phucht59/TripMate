// Use the staging probe output only. All browser traffic is intercepted.
// Compare the old catch-all document and the document served for a direct link.
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {gzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {chromium,webkit,firefox} from 'playwright-core';

const dir='.local/launch/probe-hosting-stg';
const {hosting}=JSON.parse(await readFile(dir+'/firebase.json','utf8'));
assert.equal(hosting.site,'tripmate-stg-518b6');
assert.deepEqual(hosting.rewrites,[{source:'/posts/*',destination:'/community.html'},{source:'**',destination:'/index.html'}]);
const csp=hosting.headers[0].headers.find(h=>h.key==='Content-Security-Policy').value;
const root=dir+'/public';
// For --overlap, snapshot the 7c93ba4 probe public directory at the
// baseline path before rebuilding the candidate with --probe.
const overlap=process.argv.includes('--overlap');
const baseline='.local/launch/probe-direct-5146dc1';
if(overlap)assert.equal(JSON.parse(await readFile(baseline+'/release.json','utf8')).release,
  '7c93ba4a564342826a7218db8b9c9606297b2bc7');
const origin='https://local.invalid';
const url=origin+'/posts/sample?from=share';
const author={handle:'tester',displayName:'Mai An'};
const post={id:'sample',kind:'photo',body:'Đi Hội An',visibility:'public',mediaIds:['view'],author,
  placeIds:[],heartCount:0,hearted:false,createdAt:Date.now()};
const replies={items:[{id:'reply',author,body:'Hẹn lúc sáu giờ',createdAt:Date.now(),placeIds:[]}],nextCursor:null};
const fast=process.argv.includes('--fast');
const rate=fast?8192:256;
const capture=process.argv.includes('--capture');
const quick=capture||process.argv.includes('--quick');
if(capture)assert(overlap&&fast&&process.argv.includes('--late'));
const html=await Promise.all(['index','community'].map(async name=>
  (await readFile(root+'/'+name+'.html','utf8')).replace(/<link rel="preconnect"[^>]*>/,'')));
assert(!html[0].includes('/Community-')&&html[1].includes('/Community-'));
// Run --hosting under the local demo Hosting emulator on port 5138.
// Copy the probe config beside it, omit hosting.site and set emulators.hosting.port.
async function checkHosting(){
  const require=createRequire(import.meta.url);
  const slash=require('../firebase/node_modules/glob-slasher');
  const {configMatcher}=require('../firebase/node_modules/superstatic/lib/utils/patterns.js');
  assert.equal(hosting.headers[0].source,'**');
  for(const [path,document] of [['/posts/sample?from=share',1],['/community',1],['/saved',0],['/auth',0],['/posts/sample/extra',0]]){
    const response=await fetch('http://127.0.0.1:5138'+path,{redirect:'manual',headers:{'Accept-Encoding':'identity'}});
    assert.equal(response.status,200,path);
    const policy=response.headers.get('content-security-policy');
    if(policy===null&&process.platform==='win32'){
      // Reproduce the Windows-only emulator mismatch. Still apply the
      // generated policy to both documents in the browser measurements.
      const pathname=new URL(response.url).pathname;
      assert(configMatcher(pathname,{source:'**'}));
      assert(!configMatcher(slash(pathname),{source:slash('**')}));
      console.warn('Windows emulator did not serve configured headers',path);
    }else assert.equal(policy,csp);
    assert.equal((await response.text()).includes('/Community-'),Boolean(document),path);
    console.log('PASS hosting route',path);
  }

}
if(overlap)html[0]=(await readFile(baseline+'/community.html','utf8')).replace(/<link rel="preconnect"[^>]*>/,'');
async function measure(browser,variant,denied=false){
  const assets=overlap&&!variant?baseline:root;
  const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',serviceWorkers:'block',reducedMotion:'reduce'});
  const reads=[],errors=[];
  let available=0,bytes=0,modules=0;
  page.on('pageerror',e=>errors.push(e.name));
  try{
    await page.addInitScript(()=>{
      requestAnimationFrame(function frame(){
        const dialog=document.querySelector('.tm-dialog-post-detail');
        if(dialog?.getBoundingClientRect().height&&dialog.innerText.includes('Đi Hội An')&&dialog.innerText.includes('Hẹn lúc sáu giờ')){
          window.painted=Math.round(performance.now());
          return;
        }
        requestAnimationFrame(frame);
      });
    });
    await page.route('**/*',async route=>{
      const request=route.request(),u=new URL(request.url());
      if(u.href===url)return route.fulfill({body:html[variant],contentType:'text/html',headers:{'Content-Security-Policy':csp}});
      if(u.origin===origin&&u.pathname.startsWith('/assets/')){
        if(u.pathname.includes('/Community-'))modules++;
        if(u.pathname.endsWith('.js')){
          const earliest=performance.now()+180;
          const file=await readFile(assets+u.pathname),size=gzipSync(file).length;
          bytes+=size;
          available=Math.max(available,earliest)+size*1000/(rate*1024);
          const late=process.argv.includes('--late')&&u.pathname.includes('/Community-')?500:0;
          await delay(Math.max(0,available-performance.now())+late);
          return route.fulfill({contentType:'text/javascript',body:file});
        }
        await delay(180);
        return route.fulfill({path:assets+u.pathname});
      }
      reads.push(request.method()+' '+u.pathname);
      const headers={'Access-Control-Allow-Origin':origin};
      if(u.pathname==='/v1/posts/sample'||u.pathname==='/v1/posts/sample/comments'){
        const detail=u.pathname.endsWith('/sample');
        await delay(detail?350:160);
        if(denied&&detail)return route.fulfill({headers,status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
        return route.fulfill({headers,json:detail?post:replies});
      }
      return route.abort();
    });
    await page.goto(url,{waitUntil:'commit'});
    if(capture&&!denied){
      await page.waitForFunction(()=>performance.now()>=1000);
      const start=await page.evaluate(()=>Math.round(performance.now()));
      await page.screenshot({path:'.local/launch/v4-direct-read-'+(variant?'after':'before')+'.png'});
      console.log('capture',variant,start,await page.evaluate(()=>Math.round(performance.now())));
    }
    if(denied){
      await page.locator('.tm-dialog-post-detail [role=alert]').waitFor({timeout:9000});
      assert.equal(await page.locator('.tm-reply').count(),0);
      assert(!await page.evaluate(()=>window.painted));
    }else await page.waitForFunction(()=>window.painted,null,{timeout:9000});
    const result=await page.evaluate(()=>{
      const items=performance.getEntriesByType('resource');
      const start=part=>Math.round(items.find(x=>x.name.includes(part))?.startTime??0);
      const codeEnd=Math.round(items.find(x=>x.name.includes('/Community-'))?.responseEnd??0);
      return {module:start('/Community-'),codeEnd,data:start('/v1/posts/sample'),frame:window.painted};
    });
    assert.equal(page.url(),url);
    assert.equal(modules,1);
    assert.deepEqual(errors,[]);
    assert.deepEqual(reads.sort(),['GET /v1/posts/sample','GET /v1/posts/sample/comments']);
    return {...result,bytes};
  }catch(error){
    console.log({modules,reads,errors,dialogs:await page.locator('.tm-dialog-post-detail').count()});
    throw error;
  }finally{await page.close()}
}
if(process.argv.includes('--hosting'))await checkHosting();
else for(const engine of quick?[chromium]:[chromium,webkit,firefox]){
  const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
  try{
    for(const variant of quick?[0,1]:[0,1,1,0,0,1,1,0]){
      console.log(engine.name(),rate,variant,JSON.stringify(await measure(browser,variant)));
    }
    await measure(browser,1,true);
    console.log('PASS denied',engine.name());
  }finally{await browser.close()}
}
