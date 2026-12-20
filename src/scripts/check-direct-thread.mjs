// Cold guest navigation. Stall the UI beyond the post handoff window.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {build,preview} from 'vite';
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const prior=process.argv.includes('--prior');
const early=process.argv.includes('--deny-early');
const denial=early||process.argv.includes('--deny-late');
const variant=prior?'before':'after';
const options={root:'apps/web',envDir:false,mode:'device-review',logLevel:'error',
  build:{outDir:'../../.local/launch/direct-thread-'+variant,emptyOutDir:true},
  plugins:prior?[{name:'thread-before',enforce:'pre',load(id){
    if(id.endsWith('/lib/postOpen.ts'))return execFileSync('git',['show','b62cd5c:src/apps/web/src/lib/postOpen.ts'],{encoding:'utf8'});
  }}]:[],preview:{host:'127.0.0.1',port:4377,strictPort:true}};
await build(options);
const server=await preview(options);
const author={displayName:'Mai An',handle:'mai-an'};
async function test(engine){
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try{
  for(const slow of ['post','comments']){
   const page=await browser.newPage({baseURL:'http://127.0.0.1:4377',viewport:{width:390,height:844},
     colorScheme:slow==='post'?'dark':'light',reducedMotion:'reduce'});
   page.setDefaultTimeout(10000);
   const errors=[],counts={post:0,comments:0};
   const started=Promise.withResolvers();
   let start=0;
   page.on('pageerror',err=>errors.push(err.name));
   await page.route('**/assets/Community-*.js',async r=>{
     await started.promise;
     await delay(1150);
     await r.continue();
   });
   await page.route('**/v1/**',async r=>{
     const path=new URL(r.request().url()).pathname;
     const part=path==='/v1/posts/sample'?'post':path==='/v1/posts/sample/comments'?'comments':null;
     if(!part){errors.push(path);return r.abort()}
     const first=++counts[part]===1;
     if(!start){start=performance.now();started.resolve()}
     const stale=part!==slow&&first;
     await delay(part===slow?2400:130);
     if(denial&&(early?part!==slow:part===slow))
       return r.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     const body=stale?'Nội dung cũ':part==='post'?'Đi Hội An':'Hẹn lúc sáu giờ';
     const item={author,body,createdAt:Date.now(),placeIds:[]};
     await r.fulfill({json:part==='post'?{...item,id:'sample',kind:'status',visibility:'public',mediaIds:[],heartCount:0,hearted:false}:
       {items:[{...item,id:'reply'}],nextCursor:null}});
   });
   await page.addInitScript(()=>{
     new MutationObserver(()=>{
       if(document.body?.textContent.includes('Nội dung cũ'))window.stale=true;
     }).observe(document,{subtree:true,childList:true,characterData:true});
   });
   await page.goto('/posts/sample',{waitUntil:'commit'});
   const modal=page.locator('.tm-dialog-post-detail');
   await modal.waitFor();
   const capture=!denial&&engine===chromium?delay(Math.max(0,start+3200-performance.now())).then(()=>
     page.screenshot({path:'.local/launch/v4-thread-'+slow+'-'+variant+'.png'})):undefined;
   if(denial){
     await modal.locator('[role=alert]').first().waitFor();
     await delay(Math.max(0,start+(early?4200:2900)-performance.now()));
     assert.equal(await modal.locator('.tm-post-content,.tm-reply').count(),0);
     assert(!/Đi Hội An|Hẹn lúc sáu giờ/.test(await modal.innerText()));
   }else{
     await modal.getByText('Đi Hội An',{exact:true}).waitFor();
     await modal.getByText('Hẹn lúc sáu giờ',{exact:true}).waitFor();
   }
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
   console.log(variant,engine.name(),slow,counts,Math.round(performance.now()-start));
   await capture;
   assert(!await page.evaluate(()=>window.stale));
   assert.equal(counts[slow],prior||early?2:1);
   assert.equal(counts[slow==='post'?'comments':'post'],2);
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{await browser.close()}
}
try{
 await Promise.all([chromium,webkit,firefox].map(test));
}finally{await server.close()}
