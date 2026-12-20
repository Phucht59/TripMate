import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const root=process.argv.includes('--no-artifacts')?'.local/launch/':'../docs/refinement/';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const port=variant==='before'?4399:4400,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-feed-access-'+variant,plugins:variant==='before'?[{
 name:'feed-access-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(file==='App.tsx')return execFileSync('git',['show','90c8f0b:src/apps/web/src/App.tsx'],{encoding:'utf8'});
   if(['features/Community.tsx','features/PostCard.tsx','lib/english.ts','lib/api.ts','features/Library.tsx','components/tripmate/PrivatePhoto.tsx','features/Explore.tsx','state/workspace.ts','travel.css'].includes(file))return execFileSync('git',['show','31946cb:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=root+'feed-access'+'/'+variant+'/' + engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const author={handle:'mai-an',displayName:'Mai An',tastes:[]};
 const post={id:'river',kind:'photo',author,body:'Hẹn ở bến thuyền',visibility:'public',mediaIds:['one','two','three'],placeIds:[],heartCount:2,hearted:false,createdAt:Date.now()-60000};
 let third;
 let denied=false,hold=null,recheck=null,secondRequests=0;
 let code=200,reads=0,photos=0,writes=0;
 await page.route('**/v1/**',async route=>{
   const path=new URL(route.request().url()).pathname.slice(3);
   if(route.request().method()!=='GET')writes++;
   if(route.request().headers().authorization==='Bearer second'){
     if(path==='/posts/river')return route.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     return route.fulfill({json:path==='/account'?{profile:{handle:'other',displayName:'Other',tastes:[]}}:list([])});
   }
   if(path==='/posts/river'){
     reads++;if(recheck)await recheck;
     if(code!==200)return route.fulfill({status:code,json:{code:code===503?'authority-unavailable':'unavailable',requestId:crypto.randomUUID()}});
     return route.fulfill({json:{...post,body:'Bến thuyền mới'}});
   }
   if(path.includes('/media/')){
     photos++;if(path.endsWith('three')&&third)await third;
     if(path.endsWith('two')){
       secondRequests++;if(hold)await hold;
       if(denied)return route.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     }
     const name=path.endsWith('two')?'hoi-an-evening':'hoi-an';
     return route.fulfill({path:'apps/web/public/assets/catalog/'+name+'.webp',contentType:'image/webp'});
   }
   await route.fulfill({json:path==='/community'&&route.request().headers().authorization==='Bearer local'?list([post]):path==='/account'?{profile:author}:list([])});
 });
 const wait=()=>page.waitForTimeout(350);
 for(const [lang,width] of [['vi',390],['en',1440]]){
   await page.setViewportSize({width,height});
   for(const scenario of ['lost','missing','offline','switch','overlay']){
   code=200;reads=0;photos=0;denied=false;hold=null;recheck=null;secondRequests=0;
   let release,finish;
   hold=new Promise(resolve=>{release=resolve});
   third=new Promise(resolve=>{finish=resolve});
   await page.goto('/community');
   await page.evaluate(async lang=>{
     const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor('linh');
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
   },lang);
   const images=page.locator('article.tm-post img[src^="blob:"]');
   await images.first().waitFor();
   await wait();assert.equal(reads,0);assert.equal(secondRequests,1);assert.equal(photos,3);
   if(scenario==='overlay'){
     await images.first().click();
     await page.locator('.tm-detail-photo img').waitFor();
     assert.equal(reads,1);
   }
   const urls=await images.evaluateAll(nodes=>nodes.map(node=>node.src));
   async function record(name){
     await wait();
     const result=await page.evaluate(async urls=>({
       blobs:document.querySelectorAll('img[src^="blob:"]').length,
       live:(await Promise.all(urls.map(src=>fetch(src).then(()=>1,()=>0)))).reduce((a,b)=>a+b,0),
       selected:document.querySelector('.tm-gallery-nav span')?.textContent,
       caption:document.body.innerText.includes('Hẹn ở bến thuyền'),
       field:!!document.querySelector('article.tm-post'),
       error:!!document.querySelector('[role=alert]'),
       overflow:document.documentElement.scrollWidth-innerWidth
     }),urls);
     assert(result.overflow<=0);
     name=scenario+'-'+name;report.matrix.push({name,lang,width,height,reads,photos,writes,...result});
     await shot(lang+'-'+name);return result;
   }
   let allow;
   denied=true;code=['lost','overlay'].includes(scenario)?404:scenario==='offline'?503:200;
   if(variant==='after')recheck=new Promise(resolve=>{allow=resolve});
   release();
   if(allow){
     await page.locator('article.tm-post').waitFor({state:'detached'});
     await page.locator('.tm-detail-photo img').waitFor({state:'detached'});
     const pending=await record('checking');
     assert(!pending.live&&!pending.blobs&&!pending.field&&!pending.caption);
   }
   third=null;finish();
   if(scenario==='switch'){
     await page.evaluate(async()=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');
       const {useSession}=await import('/src/lib/session.ts');
       useWorkspace.getState().setActor('second');
       useSession.setState({user:{uid:'second',getIdToken:async()=>'second'},verified:true,generation:2});
     });
   }
   allow?.();
   const result=await record('result');
   if(variant==='after'){
     assert.equal(reads,scenario==='overlay'?2:1);assert(!result.live&&!result.caption);
     if(scenario!=='missing')assert(!result.field&&!result.blobs);
     if(scenario==='offline'){
       code=200;await page.getByRole('button',{name:lang==='vi'?'Kiểm tra & thử lại':'Check & retry'}).click();
       await page.getByText('Bến thuyền mới').waitFor();assert.equal(reads,2);
     }
     if(scenario==='missing'||scenario==='offline'){
       await wait();assert.equal(await images.count(),2);assert.equal(secondRequests,1);
       await page.getByText('Bến thuyền mới').waitFor();
       denied=false;await page.locator('.tm-photo-retry button').click();
       await wait();assert.equal(await images.count(),3);assert.equal(secondRequests,2);
     }
   }
   assert.equal(writes,0);
   }
 }
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 assert.deepEqual(report.errors,[]);console.log(engine.name(),theme,report.matrix.length);
 }finally{await browser.close()}
}
try{
 await server.listen();
 await Promise.all([chromium,webkit,firefox].map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await server.close()}
