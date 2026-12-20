import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const initial=process.argv.includes('--initial-retry');
const filtered=initial||process.argv.includes('--filtered-return');
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const port=variant==='before'?4397:4398,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-album-access-'+variant,plugins:variant==='before'?[{
 name:'album-access-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
    // Keep the route compatible with the historical postOpen exports.
    if(initial&&['App.tsx','features/Community.tsx'].includes(file))
      return execFileSync('git',['show','5146dc1:src/apps/web/src/'+file],{encoding:'utf8'});
   if(initial)return ['features/Library.tsx','lib/postOpen.ts'].includes(file)?execFileSync('git',['show','6f54f45:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(filtered)return file==='features/Library.tsx'?execFileSync('git',['show','0220d95:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(['features/Community.tsx','features/PostCard.tsx','lib/english.ts','lib/api.ts','features/Library.tsx','components/tripmate/PrivatePhoto.tsx','features/Explore.tsx','state/workspace.ts','travel.css'].includes(file))return execFileSync('git',['show','d05b7e1:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=initial?'.local/launch/v4-initial-retry/'+variant+'/'+engine.name()+'-'+theme:filtered?'.local/launch/v4-filtered-album/'+variant+'/'+engine.name()+'-'+theme:'../docs/refinement/'+ 'album-access'+'/'+variant+'/' + engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const author={handle:'mai-an',displayName:'Mai An',tastes:[]};
 const post={id:'river',kind:'photo',author,body:'Hẹn ở bến thuyền',visibility:'private',mediaIds:['one','two'],placeIds:[],heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const saved={id:post.id,kind:'post',collectionId:'spring',available:true,title:post.body};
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
     return route.fulfill({json:post});
   }
   if(path.includes('/media/')){
     photos++;
     if(path.endsWith('two')){
       secondRequests++;if(hold)await hold;
       if(denied)return route.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     }
     const name=path.endsWith('two')?'hoi-an-evening':'hoi-an';
     return route.fulfill({path:'apps/web/public/assets/catalog/'+name+'.webp',contentType:'image/webp'});
   }
   await route.fulfill({json:path==='/saved'?list([saved]):path==='/account'?{profile:author}:list([])});
 });
 const wait=()=>page.waitForTimeout(400);
 const modal=page.locator('.tm-dialog-post-detail'),toggle=modal.locator('.tm-view-toggle'),field=modal.locator('textarea');
 const slide=modal.locator('.tm-detail-photo img');
 const draft='Đi cùng mình nhé';
 for(const [lang,width] of [['vi',390],['en',1440]]){
   await page.setViewportSize({width,height});
   for(const scenario of initial?['initial']:filtered?['offline','lost','late-denial']:['lost','missing','offline','switch']){
   code=200;reads=0;photos=0;denied=false;hold=null;recheck=null;secondRequests=0;
   await page.goto('/saved');
   await page.evaluate(async lang=>{
     const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor('linh');
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
   },lang);
   const card=page.locator('a[href="/posts/river"] img');
   await card.waitFor();
   const search=page.locator('.tm-library-tools input[type=search]');
   if(filtered)await search.fill('bến');
   if(initial){
     code=503;
     await card.click();
     await modal.locator('[role=alert]').waitFor();
     await page.keyboard.press('Escape');
     await modal.waitFor({state:'detached'});
     const link=page.locator('a.tm-saved-tombstone[href="/posts/river"]');
     await link.waitFor();
     code=200;
     await link.click();
     await toggle.waitFor();
     const photo=await modal.evaluate(el=>el.classList.contains('tm-viewing'));
     console.log(engine.name(),lang,'photo',photo);
     assert.equal(photo,variant==='after');
     if(photo){
       await slide.waitFor();
       assert.equal(await modal.locator('.tm-gallery-nav span').innerText(),'1 / 2');
     }
     await page.waitForLoadState('networkidle');
     report.matrix.push({name:scenario,lang,width,height,reads,photos,writes,photo});
     await shot(lang+'-retry');
     assert.equal(writes,0);
     continue;
   }
   await card.click();await slide.waitFor();

   await toggle.click();await field.fill(draft);await toggle.click();await slide.waitFor();
   const urls=await page.locator('img[src^="blob:"]').evaluateAll(nodes=>nodes.map(node=>node.src));
   assert.equal(urls.length,2);
   async function record(name){
     await wait();
     const result=await page.evaluate(async urls=>({
       blobs:document.querySelectorAll('img[src^="blob:"]').length,
       live:(await Promise.all(urls.map(src=>fetch(src).then(()=>1,()=>0)))).reduce((a,b)=>a+b,0),
       selected:document.querySelector('.tm-gallery-nav span')?.textContent,
       caption:document.body.innerText.includes('Hẹn ở bến thuyền'),
       field:!!document.querySelector('.tm-comment-field textarea'),
       error:!!document.querySelector('.tm-dialog-post-detail [role=alert]'),
       overflow:document.documentElement.scrollWidth-innerWidth
     }),urls);
     assert(result.overflow<=0);
     name=scenario+'-'+name;report.matrix.push({name,lang,width,height,reads,photos,writes,...result});
     await shot(lang+'-'+name);return result;
   }
   await record('first');
   let release;
   hold=new Promise(resolve=>{release=resolve});
   const started=page.waitForRequest(req=>req.url().endsWith('/media/two'));
   await modal.locator('.tm-gallery-nav button').last().click();
   await started;
   const previousReads=reads;
   if(scenario==='switch'){
     await page.evaluate(async()=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');
       const {useSession}=await import('/src/lib/session.ts');
       useWorkspace.getState().setActor('second');
       useSession.setState({user:{uid:'second',getIdToken:async()=>'second'},verified:true,generation:2});
     });
   }else{
     denied=true;code=scenario==='missing'?200:(scenario==='offline'||scenario==='late-denial')?503:404;
   }
   let allow;
   if((filtered || variant==='after')&&scenario!=='switch'){
     recheck=new Promise(resolve=>{allow=resolve});
   }
   release();
   if(allow){
     await modal.locator('.tm-gallery-nav').waitFor({state:'detached'});
     const pending=await record('checking');
     assert(!pending.live&&!pending.blobs&&!pending.field&&!pending.caption);
     allow();
   }
   await page.waitForLoadState('networkidle');
   const outcome=await record('result');
   if(filtered){
     await page.keyboard.press('Escape');
     await modal.waitFor({state:'detached'});
     await page.waitForLoadState('networkidle');
     assert.equal(await search.inputValue(),'bến');
     assert.equal(await card.count(),0);
     assert(!await page.getByText(post.body).count());
     const link=page.locator('a.tm-saved-tombstone[href="/posts/river"]');
     await shot(lang+'-'+scenario+'-return');
     console.log(engine.name(),lang,scenario,'retry',await link.count());
     if(scenario==='lost'||variant==='before')assert.equal(await link.count(),0);
     else{
       await link.waitFor();
       await search.fill('thuyền');
       assert.equal(await link.count(),0);
       await search.fill('bến');
       code=scenario==='late-denial'?404:200;
       denied=false;
       const count=photos;
       let permit;
       recheck=new Promise(resolve=>{permit=resolve});
       const request=page.waitForRequest(r=>new URL(r.url()).pathname==='/v1/posts/river');
       await link.click();
       await request;
       await modal.waitFor();
       assert.equal(await page.locator('img[src^="blob:"]').count(),0);
       assert.equal(await field.count(),0);
       assert.equal(photos,count);
       permit();
       if(scenario==='late-denial'){
         await modal.locator('[role=alert]').waitFor();
         assert.equal(await slide.count(),0);
         assert.equal(photos,count);
         await page.keyboard.press('Escape');
         await modal.waitFor({state:'detached'});
         assert.equal(await link.count(),0);
         assert.equal(await card.count(),0);
         assert.equal(writes,0);
         continue;
       }
       await slide.waitFor();
       assert.equal(await modal.locator('.tm-gallery-nav span').innerText(),'2 / 2');
       await toggle.click();
       await field.waitFor();
       assert.equal(await field.inputValue(),draft);
       // The bookmark begins reading after intersection, possibly after networkidle.
       await modal.getByRole('button',{name:lang==='vi'?'Bỏ lưu':'Unsave',exact:true}).waitFor();
     }
     assert.equal(writes,0);
     continue;
   }
   if(variant==='after'){
     assert.equal(outcome.live,0,scenario);
     if(scenario!=='switch')assert(reads>previousReads);
     if(scenario!=='missing')assert(outcome.error&&!outcome.caption&&!outcome.field&&!outcome.blobs,scenario);
     if(scenario==='missing'||scenario==='offline'){
       if(scenario==='offline'){
         code=200;await modal.locator('[role=alert] button').click();
       }
       await modal.locator('.tm-gallery-nav').waitFor();
       assert.equal(await modal.locator('.tm-gallery-nav span').innerText(),'2 / 2');
       await card.waitFor();await page.waitForLoadState('networkidle');
       assert.equal(secondRequests,1);
       const counts=[reads,photos];await wait();assert.deepEqual([reads,photos],counts);
       await toggle.click();await field.waitFor();assert.equal(await field.inputValue(),draft);
       await toggle.click();
       if(scenario==='missing'){
         denied=false;
         await modal.locator('.tm-photo-retry button').click();await slide.waitFor();
         assert.equal(await modal.locator('.tm-gallery-nav span').innerText(),'2 / 2');
       }
       await modal.locator('.tm-gallery-nav button').first().click();
       await slide.waitFor();await record('recovered');
     }
     if(scenario==='switch')assert(await page.evaluate(async()=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');
       return !useWorkspace.getState().comments.river;
     }));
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
