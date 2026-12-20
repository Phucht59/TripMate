import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const enriched=process.argv.includes('--enriched');
const port=4387,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-saved-swipe',plugins:variant==='before'?[{
 name:'swipe-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(enriched){
     if(['features/Library.tsx','components/tripmate/PrivatePhoto.tsx'].includes(file))return execFileSync('git',['show','2b5e3aa:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(['features/Library.tsx','components/tripmate/PrivatePhoto.tsx','features/Explore.tsx','state/workspace.ts','travel.css'].includes(file))return execFileSync('git',['show','137e949:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(enriched?'.local/launch/enriched/':'../docs/refinement/')+ 'saved-swipe'+'/'+variant+'/' + engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const author={handle:'mai-an',displayName:'Mai An',tastes:[]};
 const saved=Array.from({length:72},(_,i)=>({kind:'post',id:String(i),title:'Hội An · '+(i+1),collectionId:'spring',available:true,
   ...(enriched && {postPreview:{author,photo:{id:'photo',count:1,publicPost:i%2===0}}})}));
 const files=['hoi-an-evening','hoi-an','son-tra','da-lat'];
 let details=[],images=[],pending=new Set();
 page.on('response',response=>{
   const path=new URL(response.url()).pathname;
   if(!path.startsWith('/v1/posts/')||!path.includes('/media/'))return;
   const task=response.body().then(body=>images.push({id:path.split('/')[3],bytes:body.length}));
   pending.add(task);task.then(()=>pending.delete(task),err=>{report.errors.push(err.message);pending.delete(task)});
 });
 await page.route('**/v1/**',async r=>{
   const path=new URL(r.request().url()).pathname.slice(3);
   const [,kind,id,media]=path.split('/');
   if(kind==='posts'&&media==='media'){
     if(enriched){
       await new Promise(resolve=>setTimeout(resolve,170));
       if(id==='65')return r.fulfill({status:403,json:{code:'forbidden'}});
     }
     return r.fulfill({path:'apps/web/public/assets/catalog/'+files[Number(id)%4]+'.webp',contentType:'image/webp'});
   }
   if(kind==='posts'&&!media){
     details.push(id);
     if(enriched)await new Promise(resolve=>setTimeout(resolve,400));
     return r.fulfill({json:{id,kind:'photo',author,body:'Hội An',visibility:'public',
       mediaIds:['photo'],placeIds:[],heartCount:2,hearted:false,createdAt:Date.now()-60000}});
   }
   await r.fulfill({json:path==='/saved'?list(saved):path==='/account'?{profile:author}:list([])});
 });
 for(const [lang,width] of [['vi',390],['en',1440]]){
   const stages=[];
   await page.setViewportSize({width,height});
   await page.goto('/saved');
   details=[];images=[];
   await page.evaluate(async lang=>{
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
   },lang);
   async function record(name){
     await page.waitForFunction(()=>{
       const tiles=[...document.querySelectorAll('a.tm-saved-image-card')];
       return tiles.length===72 && tiles.every(el=>{
         const rect=el.getBoundingClientRect();
         if(rect.top>=innerHeight||rect.bottom<=0)return true;
         const img=el.querySelector('img');
         return img?.complete&&img.naturalWidth>0;
       });
     });
     await page.waitForTimeout(380);await Promise.all(pending);
     const scroll=await page.evaluate(()=>scrollY);
     assert.equal(new Set(details).size,details.length);
     assert.equal(new Set(images.map(x=>x.id)).size,images.length);
     stages.push({name,scroll,requests:details.length,photos:images.length,bytes:images.reduce((a,b)=>a+b.bytes,0)});
     await shot(lang+'-'+name);
   }
   if(!enriched)await record('top');
   else await page.locator('a[href="/posts/0"] img').waitFor();
   if(enriched){
     const start=Date.now();
     const target=page.locator('a[href="/posts/35"]');
     await target.evaluate(el=>el.scrollIntoView({block:'center'}));
     await page.waitForFunction(()=>document.querySelector('a[href="/posts/35"] img')?.naturalWidth>0);
     const elapsed=Date.now()-start;
     await page.waitForLoadState('networkidle');
     console.log(engine.name(),width,theme,{elapsed,details:details.length,photos:images.length});
     if(variant==='after'){
       assert.equal(details.length,0);
       assert.match(await target.textContent(),/@mai-an/);
       const denied=page.locator('a[href="/posts/65"]');
       await denied.evaluate(el=>el.focus({preventScroll:true}));
       await page.locator('a.tm-saved-tombstone[href="/posts/65"]').waitFor();
       await page.waitForLoadState('networkidle');
       assert.equal(await denied.locator('img').count(),0);
       assert.doesNotMatch(await denied.textContent(),/@mai-an|66/);
       assert.equal(details.length,0);
     }else assert(details.includes('35'));
     await page.goto('about:blank');
     continue;
   }
   const swipe=await page.evaluate(async()=>{
     const max=document.documentElement.scrollHeight-innerHeight;
     const start=performance.now(),positions=[];
     for(let i=1;i<=14;i++){
       await new Promise(resolve=>setTimeout(resolve,32));
       scrollTo(0,max*i/14);positions.push([performance.now()-start,scrollY]);
     }
     return positions;
   });
   await record('bottom');
   assert(images.some(x=>x.id==='71'));
   await page.locator('a[href="/posts/35"]').evaluate(el=>el.scrollIntoView({block:'center'}));
   await record('middle');
   assert(images.some(x=>x.id==='35'));
   await page.evaluate(()=>scrollTo(0,0));await record('back');
   assert.equal(stages[2].bytes,stages[3].bytes);
   const measured=images.slice();
   // After the measured run, revisit rows at reading speed and focus a
   // distant tile. Do not count these requests in the fast scroll totals.
   const slow=await page.evaluate(async()=>{
     for(let i=1;i<=32;i++){
       scrollTo(0,i*40);
       await new Promise(resolve=>setTimeout(resolve,50));
     }
     return [...document.querySelectorAll('a.tm-saved-image-card')].filter(el=>{
       const rect=el.getBoundingClientRect();
       return rect.top>=0&&rect.bottom<=innerHeight-100;
     }).map(el=>({href:el.pathname,ready:!!el.querySelector('img')?.naturalWidth}));
   });
   assert(slow.length && slow.every(r=>r.ready),JSON.stringify(slow));
   const focused=page.locator('a[href="/posts/51"]');
   await focused.focus();await focused.locator('img').waitFor();
   assert(await focused.evaluate(el=>document.activeElement===el));
   await page.waitForTimeout(450);
   await page.waitForLoadState('networkidle');await Promise.all(pending);
   report.matrix.push({width,height,lang,stages,swipe,images:measured,slow,focus:true});
 }
 if(!enriched)await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 assert.deepEqual(report.errors,[]);if(!enriched)console.log(engine.name(),theme,report.matrix.length);
 }finally{await browser.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await server.close()}
