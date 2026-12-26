import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const relation=process.argv.includes('--relation');
const thumbs=process.argv.includes('--thumbs');
const places=thumbs?[...(await import('../services/api/src/catalog.ts')).catalog.values()]:[];
const shelfTest=process.argv.includes('--shelf');
const startup=process.argv.includes('--startup');
const outage=process.argv.includes('--outage');
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const port=variant==='before'?4429:4430,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-feed-rail-'+variant,plugins:variant==='before'?[{
 name:'feed-rail-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(relation){
     if(['features/Community.tsx','features/PostCard.tsx','features/Library.tsx'].includes(file))
       return execFileSync('git',['show','adea753:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(thumbs){
     if(file==='features/Community.tsx')return execFileSync('git',['show','a5eb36a:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(startup){
     if(['App.tsx','features/Community.tsx','features/Stories.tsx'].includes(file))return execFileSync('git',['show','98bb271:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(outage){
     if(['features/Community.tsx','features/Stories.tsx'].includes(file))return execFileSync('git',['show','e403d21:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(['features/Community.tsx','lib/useDesktop.ts'].includes(file))return execFileSync('git',['show','9f1e989:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir='.local/launch/rail/'+variant+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
   const page=await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},deviceScaleFactor:thumbs&&theme==='light'?3:1,reducedMotion:'reduce'});
   page.setDefaultTimeout(10000);
   const errors=[],requests=[];
   const failing=new Set(['/community','/stories','/guides']);
   let hold,gate,chunkAt,accountAt,fail=false,secondName='nga';
   if(startup)await page.route('**/features/Community.tsx*',async route=>{
     chunkAt=Date.now();
     await new Promise(r=>setTimeout(r,450));
     await route.continue();
   });

   page.on('pageerror',err=>errors.push(err.message));
   const writer=handle=>({handle,displayName:handle,tastes:['Ẩm thực']});
   const posts=['mai-an','thanh-nga','duc-minh'].map((handle,i)=>({id:'post'+i,kind:'photo',author:writer(handle),
     body:'Hẹn ở bến thuyền',visibility:'public',mediaIds:['one'],placeIds:[],heartCount:2,hearted:false,createdAt:Date.now()-60000}));
   const guide={id:'river',title:'Một ngày ở Hội An',itinerary:[{}],author:writer('mai-an')};
   let following=true,scenario='';
   const writes=[];
   const refresh=Promise.withResolvers(),accepted=Promise.withResolvers(),sent=Promise.withResolvers();
   if(relation){
     posts[0].visibility='followers';
     posts[1].body='Ghé Huế một ngày';
   }
   let compact=false;
   const formats=[];
   await page.route('**/v1/**',async route=>{
     const path=new URL(route.request().url()).pathname.slice(3);
     const token=route.request().headers().authorization;
     const local=token==='Bearer local';
     if(startup && token){
       requests.push(path);
       if(path==='/account'){
         accountAt??=Date.now();
         if(gate)await gate;
         if(fail)return route.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
         return route.fulfill({json:{profile:writer(local?'linh':secondName)}});
       }
       if(path==='/capabilities')return route.fulfill({json:{stories:true,media:true}});
     }
     if(local&&!startup)requests.push(path);
     if(relation&&local){
       if(path==='/profiles/mai-an/follow'){
         assert.equal(route.request().method(),'PUT');
         writes.push(route.request().postDataJSON());
         sent.resolve();
         await accepted.promise;
         following=writes.at(-1).enabled;
         if(scenario==='lost')return route.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
         return route.fulfill({json:{ok:true}});
       }
       if(path.startsWith('/profiles/'))return route.fulfill({json:{...writer(path.split('/').at(-1)),following:path!=='/profiles/mai-an'||following}});
       if(path==='/posts/post1/media/one')return route.fulfill({path:'apps/web/public/assets/catalog/thien-mu.webp',contentType:'image/webp'});
       if(path==='/posts/post0'){
         if(!following)return route.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
         return route.fulfill({json:posts[0]});
       }
       if(path==='/community'&&!following&&scenario!=='new'){
         await refresh.promise;
         return route.fulfill({json:list(posts.slice(1))});
       }
     }
     if(thumbs && path==='/places')return route.fulfill({json:list(places)});
     if(thumbs && path==='/account')return route.fulfill({json:{profile:{...writer('linh'),tastes:[]}}});
     if(shelfTest && path==='/guides'){
       formats.push(route.request().headers().accept);
       const items=Array.from({length:compact?4:20},(_,i)=>({
         id:'trip'+i,title:['Phố cổ Hội An','Huế ngày mưa','Cuối tuần Đà Lạt','Hạ Long'][i]??'Khác',
         cover:'/assets/catalog/hoi-an-thumb.webp',
         ...(compact?{days:i+1,handle:'mai-an'}:{itinerary:Array(i+1).fill({}),author:writer('mai-an')}),
       }));
       return route.fulfill({json:compact?{items}:list(items)});
     }
     if(outage && local){
       assert.equal(route.request().method(),'GET');
       if(path==='/capabilities')return route.fulfill({json:{stories:true,media:true}});
       if(hold && path==='/community')await hold;
       if(failing.has(path))return route.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
     }
     if(path.includes('/media/'))return route.fulfill({path:'apps/web/public/assets/catalog/hoi-an.webp',contentType:'image/webp'});
     await route.fulfill({json:path==='/community'&&local?list(posts):path==='/guides'?list([guide]):
       path==='/account'?{profile:writer('linh')}:path.startsWith('/profiles/')?writer(path.split('/').at(-1)):list([])});
   });
   const count=path=>requests.filter(url=>url.startsWith(path)).length;
   const resize=async width=>{
     await page.setViewportSize({width,height});
     await page.waitForTimeout(350);
   };
   const open=async path=>{
     await page.goto('about:blank');
     requests.length=0;
     await page.goto(path);
     await page.evaluate(async()=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor('linh');
       const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
     });
     if(outage)return;
     await page.locator('article.tm-post').first().waitFor();
     await page.waitForTimeout(450);
   };
   if(relation){
     scenario=process.argv.includes('--new-follow')?'new':process.argv.includes('--switch-user')?'switch':process.argv.includes('--late')?'late':process.argv.includes('--lost')?'lost':'regular';
     if(scenario==='new'){
       following=false;
       posts[0].visibility='public';
     }
     await resize(1440);
     await open(scenario==='new'?'/community':'/community?feed=following');
     const card=page.locator('article[data-feed-id=post0]');
     const photo=card.locator('img[src^="blob:"]');
     await photo.evaluate(img=>img.decode());
     const button=page.locator('.tm-rail-person').filter({hasText:'@mai-an'}).locator('button');
     const original=await photo.getAttribute('src'),reads=count('/community');
     await page.evaluate(()=>{
       window.relations=[];
       window.addEventListener('tripmate:following',event=>window.relations.push(event.detail));
     });
     await button.click();
     await sent.promise;
     if(scenario==='switch'){
       await page.evaluate(async()=>{
         const {useSession}=await import('/src/lib/session.ts');
         useSession.setState({user:null,verified:false,generation:2});
       });
     }
     if(scenario==='late'){
       await photo.click();
       await page.locator('.tm-detail-photo img').waitFor();
     }
     const ack=page.waitForResponse(r=>r.url().endsWith('/profiles/mai-an/follow'));
     accepted.resolve();
     assert.equal((await ack).status(),scenario==='lost'?503:200);
     if(scenario==='new'||scenario==='switch'){
       if(scenario==='new')await button.filter({hasText:'Đang theo dõi'}).waitFor();
       await page.waitForTimeout(350);
       assert.deepEqual(await page.evaluate(()=>window.relations),scenario==='new'?[{handle:'mai-an',enabled:true}]:[]);
       assert.deepEqual(writes,[{enabled:scenario==='new'}]);
       if(scenario==='new'){
         assert.equal(count('/community'),reads);
         assert.equal(await photo.getAttribute('src'),original);
       }
       assert.deepEqual(errors,[]);
       console.log('PASS rail',scenario,variant,engine.name(),theme);
       return;
     }
     if(variant==='before'){
       await page.waitForTimeout(450);
       assert(await photo.isVisible());
       if(scenario==='late')assert(await page.locator('.tm-detail-photo img').isVisible());
     }else{
       await card.waitFor({state:'detached'});
       if(scenario==='late'){
         await page.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();
         assert.equal(await page.locator('.tm-detail-photo img').count(),0);
         await page.goBack();
         await page.waitForURL('**/community?feed=following');
       }
       assert.equal(await photo.count(),0);
       refresh.resolve();
       await page.locator('article[data-feed-id=post1]').waitFor();
       assert.equal(await card.count(),0);
       assert.equal(await button.count(),0);
       await page.locator('article[data-feed-id=post1] img[src^="blob:"]').evaluate(img=>img.decode());
       await page.waitForLoadState('networkidle');
       assert.deepEqual(await page.evaluate(()=>window.relations),[{handle:'mai-an',enabled:false}]);
     }
     if(scenario==='regular'&&theme==='dark'&&engine===chromium){
       await page.waitForTimeout(250);
       await page.screenshot({path:'.local/launch/v4-rail-follow-'+variant+'.png'});
     }
     assert.deepEqual(writes,[{enabled:false}]);
     assert.deepEqual(errors,[]);
     console.log('PASS rail',scenario,variant,engine.name(),theme);
     return;
   }
   if(thumbs){
     const reads=new Map();
     await page.route('**/assets/catalog/*.webp',async route=>{
       const path=new URL(route.request().url()).pathname;
       const body=await readFile('apps/web/public'+path);
       reads.set(path,body.length);
       await route.fulfill({body,contentType:'image/webp'});
     });
     await open('/community');
     assert.equal(await page.locator('.tm-rail-thumb').count(),0);
     reads.clear();
     await resize(1440);
     const images=page.locator('.tm-community-rail .tm-rail-thumb');
     await images.first().waitFor();
     const visible=variant==='before'?places:places.slice(0,4);
     assert.equal(await images.count(),visible.length);
     if(variant==='after'){
       // A short feed must stay visible even if the adjacent rail grows.
       const rail=page.locator('.tm-community-rail');
       await rail.locator('a[href="/explore"]').first().waitFor();
       await rail.evaluate(el=>{el.style.minHeight='15000px'});
       const feed=await page.locator('.tm-community > .tm-feed').boundingBox();
       const grid=await page.locator('.tm-community').boundingBox();
       assert(feed && grid && Math.abs(feed.y-grid.y)<2 && feed.y<height,'Feed displaced by the rail');
       await rail.evaluate(el=>{el.style.removeProperty('min-height')});
     }
     for(const [i,place] of visible.entries()){
       const image=images.nth(i);
       const info=await image.evaluate(async el=>{
         await el.decode();
         const size=el.getBoundingClientRect();
         return {path:new URL(el.currentSrc).pathname,href:el.closest('a').getAttribute('href'),
           side:size.width,pixels:Math.min(el.naturalWidth,el.naturalHeight),needed:Math.ceil(devicePixelRatio*size.width)};
       });
       assert.equal(info.path,variant==='before'?place.photo:place.photo.replace('.webp','-thumb.webp'));
       assert.equal(info.href,'/places/'+place.id);
       assert(info.pixels>=info.needed&&info.side>0,JSON.stringify(info));
     }
     assert.equal(reads.size,visible.length);
     console.log('THUMBS',engine.name(),theme,variant,reads.size,[...reads.values()].reduce((a,b)=>a+b,0));
     await page.locator('.tm-community-rail').screenshot({path:dir+'/thumbs.png',scale:'css'});
     assert.deepEqual(errors,[]);
     return;
   }
   if(shelfTest){
     for(const width of [390,1440]){
       let original;
       for(compact of [false,true]){
         await resize(width);
         await open('/community');
         const panel=page.locator(width===390?'.tm-pocket-guides':'.tm-community-rail section:first-child');
         const cards=panel.locator('.tm-guide-teaser');
         await cards.first().waitFor();
         assert.equal(formats.at(-1),'application/vnd.tripmate.guide-shelf+json');
         assert.equal(await cards.count(),width===390?4:3);
         assert.equal(await cards.nth(2).getAttribute('href'),'/guides/trip2');
         assert.match(await cards.nth(2).innerText(),/3 ngày · @mai-an/);
         // Stop position restoration as a reader would, then use the same
         // integer scroll offset for both SVG and image rasterization.
         await page.keyboard.press('Home');
         await page.mouse.move(1,1);
         await page.evaluate(()=>document.fonts.ready);
         await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),width===390?620:0);
         // Off-screen cards are intentionally lazy. Check visible pixels
         // before scrolling, then visit every remaining card to verify decode.
         const geometry=()=>panel.locator('img').evaluateAll(imgs=>imgs.map(img=>img.getBoundingClientRect().height));
         const before=await geometry();
         await page.waitForFunction(()=>[...document.querySelectorAll('.tm-guide-teaser img')]
           .filter(img=>img.getBoundingClientRect().left<innerWidth).every(img=>img.naturalWidth>0));
         await panel.locator('img').evaluateAll(imgs=>Promise.all(imgs
           .filter(img=>img.getBoundingClientRect().left<innerWidth).map(img=>img.decode())));
         assert(before.every(h=>h>0));
         assert.deepEqual(await geometry(),before);
         await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),width===390?620:0);
         await page.waitForTimeout(550);
         if(width===390)assert.equal(await page.evaluate(()=>scrollY),620);
         const image=await panel.screenshot({animations:'disabled',path:dir+'/shelf-'+width+'-'+compact+'.png'});
         if(compact)assert(image.equals(original),'teaser pixels changed');
         else original=image;
         for(const card of await cards.all()){
           await card.scrollIntoViewIfNeeded();
           await card.locator('img[src]').evaluate(img=>img.decode(),null,{timeout:5000});
         }
       }
       console.log('SHELF',engine.name(),theme,width);
     }
     assert.deepEqual(errors,[]);
     return;
   }
   if(process.argv.includes('--entry-scope')){
     const {changeVisibility}=await import('./page-transition.mjs');
     const actor=uid=>page.evaluate(async id=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');
       const {useSession}=await import('/src/lib/session.ts');
       useWorkspace.getState().setActor(id);
       if(id==='resume')useWorkspace.getState().update('feedViews',[
         {key:'/community',id:'post0',offset:140,depth:2,atEnd:false},
       ]);
       useSession.setState(s=>({user:{uid:id,getIdToken:async()=>id},verified:true,generation:s.generation+1}));
     },uid);
     await page.goto('/community');
     const fresh=page.locator('.tm-post-body').filter({hasText:'Mới nhất'});
     let scenario,arrived,release,rechecking;
     const visits=[];
     await page.route('**/v1/**',async r=>{
       const path=new URL(r.request().url());
       const user=r.request().headers().authorization;
       if(path.pathname==='/v1/account'&&user){
         const name=scenario;
         visits.push(path.search);
         if(name!=='replacement'){
           arrived.resolve();
           await release.promise;
         }
         if(name==='fallback'||!path.search)return r.fulfill({json:{profile:writer('linh')}});
         const entry={...posts[0],kind:'status',mediaIds:[],body:name==='replacement'?'Mới nhất':'Bài cũ'};
         if(name.startsWith('mounted-'))Object.assign(entry,{kind:'photo',mediaIds:['one'],visibility:'followers',body:'Bài đang theo dõi'});
         return r.fulfill({json:{profile:writer('linh'),openingFeed:list([entry])}}).catch(()=>{});
       }
       if(path.pathname==='/v1/community'&&user){
         visits.push(scenario==='resume'?path.search:'feed');
         if(scenario.startsWith('mounted-')){
           rechecking.resolve();
           await release.promise;
         }
         if(scenario==='fallback'&&visits.length===2)return r.fulfill({
           status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()},
         });
         return r.fulfill({json:list([{...posts[0],kind:'status',mediaIds:[],body:'Mới nhất'}])});
       }
       return r.fallback();
     });
     for(const test of ['hide','switch','following','history','fallback','resume']){
       visits.length=0;
       await page.evaluate(()=>{
         window.stale=false;
         new MutationObserver(()=>{if(document.body.innerText.includes('Bài cũ'))window.stale=true})
           .observe(document.body,{childList:true,subtree:true});
       });
       scenario=test;
       arrived=Promise.withResolvers();
       release=Promise.withResolvers();
       await actor(test);
       await Promise.race([arrived.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('missing account')),6000))]);
       if(test==='hide'){
         await changeVisibility(page,true);
         await changeVisibility(page,false);
       }else if(test==='switch'){
         scenario='replacement';
         await actor('replacement');
       }else if(test==='following'){
         await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tripmate:following',{detail:{enabled:false}})));
       }else if(test==='history')await page.evaluate(()=>window.dispatchEvent(new PopStateEvent('popstate',{state:history.state})));
       release.resolve();
       if(test==='fallback'){
         const retry=page.locator('[role=alert] button').first();
         await retry.waitFor();
         assert(await page.locator('.tm-shell').isVisible());
         assert.equal(await page.locator('.tm-post-body').count(),0);
         await retry.click();
       }
       await fresh.waitFor();
       await page.waitForTimeout(180);
       assert.equal(await page.evaluate(()=>window.stale),false);
       if(test==='resume')assert.deepEqual(visits,['','?mode=for-you&restore=2']);
       else assert.deepEqual(visits,['?feed=for-you',test==='switch'?'?feed=for-you':'feed',...(test==='fallback'?['feed']:[])]);
     }
     // A successful combined page is still subject to visibility and
     // relationship invalidation. Hold the next read to catch stale UI.
     for(const test of ['mounted-hide','mounted-unfollow']){
       scenario=test;
       visits.length=0;
       arrived=Promise.withResolvers();
       release=Promise.withResolvers();
       rechecking=Promise.withResolvers();
       const restricted=page.locator('.tm-post-body').filter({hasText:'Bài đang theo dõi'});
       await actor(test);
       await Promise.race([arrived.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('missing account')),6000))]);
       release.resolve();
       await restricted.waitFor();
       const image=page.locator('.tm-photo-story img');
       await image.evaluate(el=>el.decode());
       assert.deepEqual(visits,['?feed=for-you']);
       release=Promise.withResolvers();
       if(test==='mounted-hide'){
         await changeVisibility(page,true);
         await restricted.waitFor({state:'detached'});
         await changeVisibility(page,false);
       }else await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tripmate:following',{
         detail:{enabled:false,handle:'mai-an'},
       })));
       await Promise.race([rechecking.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('missing recheck')),6000))]);
       await restricted.waitFor({state:'detached'});
       assert.equal(await image.count(),0);
       assert.equal(await fresh.count(),0);
       release.resolve();
       await fresh.waitFor();
       await page.waitForLoadState('networkidle');
       assert.deepEqual(visits,['?feed=for-you','feed']);
     }
     assert.deepEqual(errors,[]);
     console.log('PASS entry scope',engine.name(),theme);
     return;
   }
   if(startup){
     await resize(theme==='dark'?1440:390);
     await page.goto('/auth');
     const actor=uid=>page.evaluate(async id=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor(id);
       const {useSession}=await import('/src/lib/session.ts');
       useSession.setState({user:{uid:id,getIdToken:async()=>id},verified:true,generation:id==='local'?1:2});
     },uid);
     let release;
     gate=new Promise(r=>{release=r});
     await actor('local');
     await page.waitForURL('**/community');
     await page.waitForTimeout(650);
     assert(accountAt);
     assert(!requests.some(path=>path!=='/account'));
     const overlap=!!chunkAt;
     const start=Date.now();gate=null;release();
     await page.locator('article.tm-post').first().waitFor();
     const elapsed=Date.now()-start;
     await page.waitForLoadState('networkidle');
     await page.locator('.tm-composer-trigger button').first().click();
     await page.locator('.tm-composer-author strong').filter({hasText:'linh'}).waitFor();
     const reads=count('/account');
     console.log('START',engine.name(),theme,{overlap,elapsed,reads});
     if(variant==='after'){assert(overlap);assert.equal(reads,1)}
     gate=new Promise(r=>{release=r});fail=true;
     await actor('second');
     await page.locator('.tm-composer-author').waitFor({state:'detached'});
     gate=null;release();
     await page.locator('[role=alert] button').first().waitFor();
     assert.equal(await page.locator('article.tm-post').count(),0);
     fail=false;
     await page.locator('[role=alert] button').first().click();
     await page.locator('.tm-composer-author strong').filter({hasText:'nga'}).waitFor();
     await page.locator('.tm-story-row[aria-busy="false"]').waitFor({state:'attached'});
     await page.waitForTimeout(350);
     await page.evaluate(()=>{
       history.pushState({idx:history.state.idx+1,key:'profile'},'', '/profile');
       window.dispatchEvent(new PopStateEvent('popstate',{state:history.state}));
     });
     await page.locator('.tm-composer-author').waitFor({state:'detached'});
     await page.waitForLoadState('networkidle');
     secondName='ngoc';
     const initial=count('/account');
     await page.goBack();
     await page.locator('.tm-composer-author strong').filter({hasText:'ngoc'}).waitFor();
     // Back is a same-document navigation. Wait for the asynchronous story
     // strip before closing the browser so it cannot outlive route mocks.
     await page.locator('.tm-story-row[aria-busy="false"]').waitFor();
     await page.waitForTimeout(350);
     assert(count('/account')>initial);
     assert.deepEqual(errors,[]);
     return;
   }
   if(outage){
     for(const width of [390,1440]){
       for(const partial of variant==='before'?[false]:[false,true]){
         await resize(width);
         for(const key of ['/community','/stories','/guides'])failing.add(key);
         if(partial){failing.delete('/stories');failing.delete('/guides')}
         await open('/community');
         if(width===1440)await page.evaluate(async()=>{const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select('en')});
         const feed=page.locator('.tm-feed');
         const alerts=feed.locator('[role=alert]');
         await page.locator('.tm-feed > [role=alert]').waitFor();
         await page.waitForLoadState('networkidle');
         if(variant==='after'){
           await page.getByText(width===1440?'Couldn’t load your feed.':'Chưa tải được bảng tin.').waitFor();
           assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
           if(!partial && engine===chromium)await page.screenshot({path:dir+'/outage-'+width+'.png'});
         }
         const n=await alerts.count();
         const storyCount=count('/stories');
         assert.equal(storyCount,1);
         const draft='Hẹn cả nhóm ở bến thuyền';
         await page.evaluate(async body=>{
           const store=(await import('/src/state/workspace.ts')).useWorkspace.getState();
           store.update('composer',{...store.composer,body});
         },draft);
         failing.clear();
         let release;
         hold=new Promise(resolve=>{release=resolve});
         const retry=page.locator('.tm-feed > [role=alert] button');
         await retry.click();
         await page.waitForTimeout(300);
         const remaining=await retry.count();
         release();hold=null;
         await feed.locator('article.tm-post').first().waitFor();
         await page.waitForLoadState('networkidle');
         console.log('OUTAGE',engine.name(),theme,width,{n,remaining,stories:count('/stories'),guides:count('/guides'),errors:await alerts.count()});
         if(variant==='after'){
           assert.equal(n,1);assert.equal(remaining,0);
           assert.equal(await alerts.count(),0);
           assert.equal(count('/stories'),partial?1:2);assert.equal(count('/guides'),partial?1:2);assert.equal(count('/community'),2);
           assert.equal(await page.evaluate(async()=>(await import('/src/state/workspace.ts')).useWorkspace.getState().composer.body),draft);
           assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
           await feed.locator('article.tm-post img[src^="blob:"]').first().waitFor();
           await page.waitForLoadState('networkidle');
         }
       }
     }
     assert.deepEqual(errors,[]);
     return;
   }
   await open('/community');
   const shelf=page.locator('.tm-pocket-guides');
   await shelf.waitFor();
   const image=page.locator('article.tm-post img[src^="blob:"]').first();
   await image.waitFor();
   const photo=await image.getAttribute('src');
   const before=count('/community');
   console.log(engine.name(),theme,'mobile',count('/account'),count('/profiles/'),count('/guides'));
   if(variant==='after')assert.equal(count('/profiles/'),0);
   await page.screenshot({path:dir+'/mobile.png'});
   await resize(1279);assert(await shelf.isVisible());
   if(variant==='after')assert.equal(count('/profiles/'),0);
   await resize(1280);
   await page.locator('.tm-rail-person').first().waitFor();
   assert.equal(await page.locator('.tm-rail-person').count(),3);
   assert.equal(count('/profiles/'),3);
   assert.equal(count('/guides'),1);
   await page.screenshot({path:dir+'/desktop.png'});
   await resize(390);assert(await shelf.isVisible());
   assert.equal(await image.getAttribute('src'),photo);
   assert.equal(count('/community'),before);
   await open('/community?feed=following');
   console.log(engine.name(),theme,'following',count('/account'),count('/profiles/'),count('/guides'));
   if(variant==='after')assert.equal(count('/profiles/')+count('/guides'),0);
   await resize(1440);
   await page.locator('.tm-community-rail .tm-guide-teaser').waitFor();
   assert.equal(count('/guides'),1);
   assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
try{
 await server.listen();
 await Promise.all([chromium,webkit,firefox].map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await server.close()}
