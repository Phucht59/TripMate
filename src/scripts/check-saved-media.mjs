import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdir,writeFile,readFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const limitedGrid=process.argv.includes('--limited-grid');
const pendingGrid=limitedGrid||process.argv.includes('--pending-grid');
const revokeGrid=pendingGrid&&process.argv.includes('--revoke-grid');
const rotate=pendingGrid||process.argv.includes('--rotate');
const collection=process.argv.includes('--collection-cover');
const settled=process.argv.includes('--cold-settled');
const lateTile=process.argv.includes('--late-tile');
const restricted=lateTile||process.argv.includes('--cold-grant');
const loadingTile=process.argv.includes('--loading-tile');
if(loadingTile)assert(!restricted);
const cue=process.argv.includes('--tap-cue');
const restorePhoto=process.argv.includes('--restore-photo');
const switchTab=restorePhoto&&process.argv.includes('--switch-tab');
const backEarly=restorePhoto&&process.argv.includes('--back-early');
const coldWait=restorePhoto||cue||(loadingTile&&!process.argv.includes('--race'))||restricted||settled||process.argv.includes('--cold-wait');
const coldBack=loadingTile||coldWait||process.argv.includes('--cold-back');
const covers=coldBack||collection||process.argv.includes('--covers');
const port=4386,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-saved-media',plugins:variant==='before'?[{
 name:'paths-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(restorePhoto){
     if(file==='lib/postOpen.ts')return execFileSync('git',['show','bf52fbc:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(pendingGrid){
     if(file==='components/tripmate/PrivatePhoto.tsx')return execFileSync('git',['show','fe2acd0:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(rotate){
     if(['features/Library.tsx','components/tripmate/PrivatePhoto.tsx'].includes(file))return execFileSync('git',['show','320636d:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(cue){
     if(['lib/postOpen.ts','journal.css'].includes(file))return execFileSync('git',['show','58516a6:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(coldBack){
     if(file==='lib/postOpen.ts')return execFileSync('git',['show',(loadingTile?'d41cdc7':restricted?'26560ff':coldWait?'dcdb3c7':'5de1660')+':src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(covers){
     if(file==='features/Library.tsx')return execFileSync('git',['show','9dc9578:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(['features/Library.tsx','components/tripmate/PrivatePhoto.tsx','features/Explore.tsx','state/workspace.ts','travel.css'].includes(file))return execFileSync('git',['show','951a54f:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(collection?'.local/launch/v4-saved-collection':covers?'.local/launch/v4-saved-covers':process.argv.includes('--local')?'.local/launch/v4-saved-media':'../docs/refinement/saved-media')+'/'+variant+'/' + engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const author={handle:'mai-an',displayName:'Mai An',tastes:[]};
 const place={id:'town',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp',photoCredit:{url:'https://example.test',author:'QA',license:'Demo'}};
 const ids=['public','group','private','missing','slow',...Array.from({length:30},(_,i)=>'other'+i),'last'];
 const saved=ids.map((id,i)=>({id,kind:'post',collectionId:'spring',available:true,title:['Góc phố lên đèn','Buổi tối của nhóm','Một mình dạo phố','Sớm bên sông','Dọc bờ Hoài'][i]??'Hội An · '+(i+1)}));
 const places=[place],reads=[];
 const profile=rotate&&process.argv.includes('--profile');
 const gallery=ids.map(id=>({id,kind:'photo',author,body:'Hội An',visibility:'public',mediaIds:['photo'],placeIds:[],createdAt:Date.now()}));
 if(rotate)for(const row of saved)row.postPreview={author,cover:null,photo:{id:'photo',count:1,publicPost:true}};
 if(covers){
   saved.splice(6);
   if(cue&&lateTile){
     const target=saved.shift();
     for(let i=0;i<18;i++)saved.push({...saved[0],id:'filler'+i});
     saved.push(target);
   }else if(cue&&theme==='dark'&&!process.argv.some(arg=>arg.startsWith('--cue-width=')))saved.push(saved.shift());
   for(const row of saved)row.postPreview={author,cover:null,photo:{id:'photo',count:1,publicPost:(!restricted||lateTile)&&row.id==='public'}};
   const slugs=['hoi-an','thien-mu','da-lat','ha-long','son-tra','hoi-an-evening','dai-noi'];
   for(const [i,id] of slugs.entries()){
     const cover='/assets/catalog/'+id+'.webp?saved';
     const title=['Phố cổ Hội An','Ghé chùa Thiên Mụ','Đà Lạt','Một ngày ở Hạ Long','Sơn Trà','Hội An về đêm','Đại Nội'][i];
     const item={id,collectionId:'spring',available:true,title};
     if(i%2===0){
       places.push({...place,id,name:title,photo:cover,destination:['Hội An','','Đà Lạt','','Đà Nẵng','','Huế'][i]});
       saved.push({...item,kind:'place'});
     }else saved.push({...item,kind:'guide',guidePreview:{handle:author.handle,version:2,cover}});
   }
   await page.route(/\/assets\/catalog\/[a-z-]+\.webp\?saved$/,async route=>{
     const path=new URL(route.request().url()).pathname;
     const body=await readFile('apps/web/public'+path);
     reads.push({path,bytes:body.length});
     await route.fulfill({body,contentType:'image/webp'});
   });
 }
 let grants=0,counts={},details={},deny=false;
 const original=Promise.withResolvers();
 let gate;
 // Isolate contention between copies of the selected file. Other rows are
 // unthrottled. Start the shared 256 KiB/s budget at the click.
 const active=new Set();
 let timer;
 const share=remaining=>new Promise(done=>{
   active.add({remaining,done});
   if(timer)return;
   let last=performance.now();
   timer=setInterval(()=>{
     const now=performance.now(),bytes=(now-last)*256*1024/1000/active.size;
     last=now;
     for(const file of active){
       file.remaining-=bytes;
       if(file.remaining<=0){active.delete(file);file.done()}
     }
     if(!active.size){clearInterval(timer);timer=undefined}
   },10);
 });
 if(limitedGrid)await page.addInitScript(()=>{
   document.addEventListener('click',event=>{
     if(event.target.closest('a[href="/posts/other18"]'))window.tapAt=performance.now();
   },true);
 });
 if(loadingTile&&process.argv.includes('--allow'))await page.addInitScript(()=>{
   document.addEventListener('click',event=>{
     if(!event.target.closest('a[href="/posts/public"]'))return;
     const start=performance.now();
     window.tapTime=start;
     window.decodeTime=new Promise(resolve=>{
       const observer=new MutationObserver(()=>{
         const image=document.querySelector('.tm-detail-photo img[src]');
         if(!image)return;
         observer.disconnect();
         image.decode().then(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
           if(image.isConnected&&image.getBoundingClientRect().width)resolve(Math.round(performance.now()-start));
         })));
       });
       observer.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
     });
   },true);
 });
 const chunk=Promise.withResolvers(),reply=Promise.withResolvers();
 const status=process.argv.includes('--allow')?200:process.argv.includes('--offline')?503:404;
 let blocked=false,restoring=false;
 let started=0,replies=0;
 const readStarted=Promise.withResolvers();
 if(coldBack){
   await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
   await page.route('**/features/Community.tsx*',async r=>{
     if(restorePhoto&&!restoring)return r.continue();
     blocked=true;
     await chunk.promise;
     await r.continue();
   });
 }
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   const [,kind,id,media]=path.split('/');
   if(restorePhoto&&path==='/community')return r.fulfill({json:list(restoring?[]:[gallery[0]])});
   if(restorePhoto&&restoring&&media==='comments')replies++;
   if(kind==='posts'&&media==='media'){
     const accept=r.request().headers().accept;
     if(rotate&&accept==='application/vnd.tripmate.photo-opening+json'){
       grants++;
       if(limitedGrid)await new Promise(resolve=>setTimeout(resolve,120));
       if(revokeGrid&&grants===2){
         saved.find(row=>row.id===id).available=false;
         return r.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
       }
       const bytes=await readFile('apps/web/public/assets/catalog/hoi-an-evening.webp');
       const post={...gallery.find(row=>row.id===id),canDelete:false,trip:null,heartCount:2,hearted:false};
       return r.fulfill({contentType:accept,json:{post,mediaId:'photo',photo:{
         bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}}});
     }
     if(restricted&&id==='public'&&accept==='application/vnd.tripmate.photo-opening+json'){
       grants++;
       await reply.promise;
       if(!settled&&status!==200)return r.fulfill({status,json:{code:'unavailable',requestId:crypto.randomUUID()}});
       const bytes=await readFile('apps/web/public/assets/catalog/hoi-an-evening.webp');
       const post={id,author,kind:'photo',body:'Gặp nhau bên sông Hoài',visibility:'followers',mediaIds:['photo'],
         canDelete:false,trip:null,placeIds:[],heartCount:2,hearted:false,createdAt:Date.now()-60000};
       return r.fulfill({contentType:accept,json:{post,mediaId:'photo',photo:{
         bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}}});
     }
     counts[id]=(counts[id]??0)+1;
     if(loadingTile&&id==='public')await original.promise;
     if(pendingGrid&&id==='other18'&&counts[id]===1)await gate.promise;
     if(limitedGrid&&id==='other18')await share((await readFile('apps/web/public/assets/catalog/hoi-an-evening.webp')).length);
     const code=covers||rotate?0:id==='slow'?503:id==='missing'?404:deny&&id==='group'?410:0;
     if(code)return r.fulfill({status:code,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     return r.fulfill({path:'apps/web/public/assets/catalog/hoi-an-evening.webp',contentType:'image/webp'});
   }
   if(kind==='posts'&&!media){
     details[id]=(details[id]??0)+1;
     if(limitedGrid&&id==='other18')await new Promise(resolve=>setTimeout(resolve,120));
     if(restorePhoto&&restoring){
       const first=!started;
       if(first){started=performance.now();readStarted.resolve()}
       if(settled&&details[id]===1)return r.fulfill({json:gallery[0]});
       await new Promise(resolve=>setTimeout(resolve,2400));
       if(first&&(switchTab||backEarly))return r.fulfill({json:gallery[0]});
       if(status!==200)return r.fulfill({status,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     }else if(!restorePhoto&&coldBack&&id==='public'&&(coldWait||details[id]===1)){
       if(loadingTile&&!settled&&status===200){
         await new Promise(resolve=>setTimeout(resolve,2400));
       }else await reply.promise;
       if(settled&&!restricted&&details[id]===1)return r.fulfill({json:{id,kind:'photo',author,body:'Old post',visibility:'public',mediaIds:['photo'],placeIds:[],createdAt:Date.now()}});
       if(status!==200)return r.fulfill({status,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     }
     return r.fulfill({json:{id,kind:'photo',author,body:'Gặp nhau bên sông Hoài',visibility:restricted?'followers':id==='private'?'private':'public',
       groupId:id==='group'?'team':undefined,mediaIds:['photo'],photoDescriptions:['Một tối ở Hội An'],placeIds:['town'],heartCount:2,hearted:false,createdAt:Date.now()-60000}});
   }
   if(profile&&path==='/community')return r.fulfill({json:list(gallery)});
   if(profile&&path==='/profiles/mai-an')return r.fulfill({json:author});
   const json=({'/saved':list(saved),'/saved-collections':list(collection?[{id:'spring',title:'Chuyến đi mùa xuân'}]:[]),'/account':{profile:author},'/places':list(places)})[path]??list([]);
   await r.fulfill({json});
 });
 const wait=()=>page.waitForTimeout(350);
 if(restorePhoto){
   await page.goto('/community');
   await page.locator('.tm-photo-story a').first().click();
   const image=page.locator('.tm-detail-photo img').first();
   await image.waitFor();
   await image.evaluate(el=>el.decode());
   assert.equal(await page.evaluate(()=>history.state.usr.photoId),'photo');
   restoring=true;
   details={};counts={};
   const firstRead=page.waitForRequest(r=>new URL(r.url()).pathname==='/v1/posts/public');
   await page.reload({waitUntil:'commit'});
   await firstRead;
   await readStarted.promise;
   await page.waitForTimeout(1150);
   assert(blocked);
   assert.equal(details.public,1);
   if(switchTab)await page.evaluate(()=>{
     for(const hidden of [true,false]){
       Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
       document.dispatchEvent(new Event('visibilitychange'));
     }
     delete document.hidden;
   });
   if(backEarly){
     await page.goBack({waitUntil:'commit'});
     await page.waitForURL('**/community',{waitUntil:'commit'});
     chunk.resolve();
     await page.locator('.tm-community').waitFor();
     await page.waitForTimeout(1700);
     assert.equal(await page.locator('.tm-dialog-post-detail').count(),0);
     assert.equal(counts.public??0,0);
     assert.equal(details.public,1);
     assert.equal(replies,0);
     assert.deepEqual(report.errors,[]);
     console.log('BACK before route',engine.name(),theme);
     return;
   }
   chunk.resolve();
   const dialog=page.locator('.tm-dialog-post-detail');
   await dialog.waitFor();
   await page.waitForTimeout(250);
   assert.equal(await image.count(),0);
   const capture=status===200&&engine===chromium&&theme==='dark'&&!settled
     ? page.waitForTimeout(Math.max(0,started+3000-performance.now())).then(async()=>{
         console.log('Capture',variant,Math.round(performance.now()-started));
         await page.screenshot({path:'.local/launch/v4-restore-photo-'+variant+'.png'});
       }) : undefined;
   if(status===200){
     await image.waitFor();
     await image.evaluate(async el=>{
       await el.decode();
       await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
       if(!el.isConnected||!el.getBoundingClientRect().width)throw Error('Image hidden');
     });
   }else await dialog.locator('[role=alert]').first().waitFor();
   console.log('RESTORE',engine.name(),theme,variant,status,details.public,counts.public??0,replies,Math.round(performance.now()-started));
   await capture;
   assert.equal(details.public,variant==='before'||settled||switchTab?2:1);
   assert.equal(counts.public??0,Number(status===200));
   assert.equal(replies,0);
   assert.deepEqual(report.errors,[]);
   return;
 }
 const cueWidth=Number(process.argv.find(arg=>arg.startsWith('--cue-width='))?.split('=')[1]??390);
 for(const [lang,width] of cue?[[cueWidth>390?'en':'vi',cueWidth]]:[['vi',390],['en',1440]]){
   await page.setViewportSize({width,height});
   counts={};details={};deny=false;gate=Promise.withResolvers();
   if(revokeGrid)saved.find(row=>row.id==='other18').available=true;
   await page.goto(profile?'/u/mai-an':'/saved');
   await page.evaluate(async lang=>{
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
   },lang);
   const tile=id=>page.locator('.tm-saved-body a[href="/posts/'+id+'"]');
   const photo=id=>tile(id).locator('img');
   if(rotate){
     grants=0;
     const target='other18';
     const link=page.locator((profile?'.tm-profile-grid':'.tm-saved-body')+' a[href="/posts/'+target+'"]');
     await link.waitFor();
     await wait();
     await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     const decodeCard=async()=>{
       const image=link.locator('img[src^="blob:"]');
       await image.waitFor();
       await page.waitForFunction(el=>el.complete&&el.naturalWidth>0,await image.elementHandle());
       await image.evaluate(el=>el.decode());
     };
     if(pendingGrid){
       await link.locator('[role=status]').waitFor();
       for(let i=0;i<150&&!counts[target];i++)await page.waitForTimeout(10);
       assert.equal(counts[target],1);
       assert.equal(await link.locator('img').count(),0);
     }else{
       await decodeCard();
       await wait();
     }
     const back=process.argv.includes('--history-return');
     if(back)await link.click();
     else await link.press('Enter');
     const dialog=page.locator('.tm-dialog-post-detail');
     if(limitedGrid)gate.resolve();
     else if(pendingGrid){
       try{
         for(let i=0;i<150&&!grants&&!details[target];i++)await page.waitForTimeout(10);
         await wait();
         if(variant==='after'){
           assert.equal(grants,1);
           assert.equal(await dialog.locator('img[src^="blob:"]').count(),0);
         }
       }finally{gate.resolve()}
       if(revokeGrid){
         await dialog.locator('[role=alert]').first().waitFor();
         assert.equal(await dialog.locator('img[src^="blob:"]').count(),0);
         await page.keyboard.press('Escape');
         await dialog.waitFor({state:'hidden'});
         await page.locator('[data-saved-post="'+target+'"] .tm-saved-tombstone').waitFor();
         assert.equal(await link.count(),0);
         assert.equal(counts[target],1);
         assert.equal(grants,2);
         console.log('revoked',engine.name(),theme,width,counts[target],grants);
         continue;
       }
     }
     await dialog.locator('img[src^="blob:"]').first().waitFor();
     if(limitedGrid){
       const ms=await dialog.locator('img[src^="blob:"]').first().evaluate(async image=>{
         await image.decode();
         await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
         return Math.round(performance.now()-window.tapAt);
       });
       console.log('decoded',engine.name(),theme,width,ms);
     }
     const size=width===390?{width:844,height:390}:{width:390,height};
     await page.setViewportSize(size);
     await wait();
     if(back)await page.goBack();
     else await page.keyboard.press('Escape');
     await dialog.waitFor({state:'hidden'});
     await wait();
     if(variant==='after')await decodeCard();
     const box=await link.boundingBox();
     const center=box.y+box.height/2;
     console.log('return',engine.name(),theme,profile?'profile':'saved',width,'to',size.width,'center',center,'height',size.height,'files',counts[target],'checks',grants+(details[target]??0));
     if(variant==='after'){
       assert(center>0&&center<size.height);
       assert(await link.evaluate(el=>{
         const rect=el.getBoundingClientRect();
         return el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
       }));
       if(!back)assert(await link.evaluate(el=>el===document.activeElement));
       assert.equal(grants+(details[target]??0),pendingGrid?2:1);
       assert.equal(counts[target],1);
     }
     continue;
   }
   if(covers){
     const last=page.locator('a[href="/places/dai-noi"]');
     const decode=async tile=>tile.locator('img[src]').evaluate(image=>image.decode());
     if(cue&&lateTile)await tile('public').scrollIntoViewIfNeeded();
     if(loadingTile){
       await tile('public').waitFor();
       for(let i=0;i<100&&!counts.public;i++)await page.waitForTimeout(10);
       assert.equal(counts.public,1);
       assert.equal(await photo('public').count(),0);
     }else await decode(tile('public'));
     if(coldBack){
       const card=tile('public');
       const state=()=>page.evaluate(async()=>{
         const {useWorkspace}=await import('/src/state/workspace.ts');
         const {checkingPosts,withdrawnPosts,pausedPosts}=useWorkspace.getState();
         const visible=!!document.querySelector('.tm-saved-image-card[href="/posts/public"]');
         return {visible,checking:checkingPosts.includes('public'),removed:withdrawnPosts.includes('public'),paused:pausedPosts.includes('public')};
       });
       if(restricted&&settled)await page.evaluate(()=>{
         const digest=crypto.subtle.digest.bind(crypto.subtle);
         crypto.subtle.digest=async(...args)=>{
           await new Promise(resolve=>{window.releaseDigest=resolve});
           return digest(...args);
         };
       });
       if(cue){
         await page.evaluate(()=>document.fonts.ready);
         await wait();
         if(theme==='dark')await card.evaluate(link=>{
           // Keep a first-viewport preview in the same authorization path.
           // Place its bottom edge consistently across responsive column counts.
           const delta=link.getBoundingClientRect().bottom-innerHeight+34;
           if(delta<0)link.closest('.tm-saved-grid').style.paddingTop=-delta+'px';
           else scrollBy(0,delta);
         });
         await wait();
         await card.evaluate(link=>{
           link.addEventListener('click',()=>{
             const start=performance.now();
             window.cueFrame=new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
               resolve({ms:Math.round(performance.now()-start),outline:getComputedStyle(link).outlineStyle,mark:link.dataset.openingPhoto});
             })));
           },{capture:true,once:true});
         });
       }
       await card.click();
       await page.waitForURL('**/posts/public');
       if(cue){
         const frame=await page.evaluate(()=>window.cueFrame);
         console.log('CUE',engine.name(),theme,variant,JSON.stringify(frame));
         if(variant==='after'&&!restricted)assert(frame.mark&&frame.outline==='solid');
         else assert(!frame.mark);
       }
       if(loadingTile){
         original.resolve();
         await decode(card);
       }
       const checks=()=>grants+(details.public??0);
       for(let i=0;i<100&&(!blocked||!checks());i++)await page.waitForTimeout(10);
       assert(blocked);
       assert.equal(checks(),1);
       if(restricted)assert.equal(grants,1);
       assert.equal(await page.locator('dialog[open]').count(),0);
       if(cue&&process.argv.includes('--leave-cue')){
         await page.goBack();
         await page.waitForURL('**/saved');
         assert.equal(await page.locator('[data-opening-photo]').count(),0);
         chunk.resolve();
         reply.resolve();
         await wait();
         assert.equal(checks(),1);
         assert.equal((await state()).removed,status===404);
         assert.equal(await page.locator('dialog[open]').count(),0);
         assert.deepEqual(report.errors,[]);
         console.log('PASS left pending',engine.name(),theme,status);
         return;
       }
       if(coldWait){
         if(settled){
           assert.equal(status,404);
           if(theme==='dark')await page.waitForTimeout(1150);
           const received=page.waitForResponse(r=>r.url().endsWith(restricted?'/v1/posts/public/media/photo':'/v1/posts/public'));
           reply.resolve();
           await (await received).finished();
           await page.waitForTimeout(theme==='dark'?200:1150);
           chunk.resolve();
           await page.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();
           if(restricted){
             // The old 200 has arrived but local fingerprinting is unfinished.
             // Finish it after the new denial and ensure the photo stays hidden.
             await page.evaluate(()=>window.releaseDigest());
             await wait();
             assert((await state()).removed);
           }
           assert.equal(checks(),2);
           assert.equal(await page.locator('.tm-detail-photo img').count(),0);
           assert.equal(counts.public,1);
           assert.deepEqual(report.errors,[]);
           console.log('PASS expired response',engine.name(),theme);
           return;
         }
         await page.waitForTimeout(1150);
         chunk.resolve();
         await page.locator('dialog[open]').waitFor({state:'attached'});
         await wait();
         const calls=checks();
         if(cue){
           if(!restricted){
             const overlap=await card.evaluate(link=>{
               const rect=link.getBoundingClientRect(),dialog=document.querySelector('dialog[open]').getBoundingClientRect();
               return Math.round(Math.max(0,Math.min(rect.bottom,dialog.bottom)-Math.max(rect.top,dialog.top)));
             });
             console.log('OVERLAP',engine.name(),theme,overlap);
             if(width===390&&engine===chromium&&theme==='dark'&&status===200)await page.screenshot({path:'.local/launch/v4-tap-cue-'+variant+'.png'});
             if(variant==='before'&&theme==='dark')assert(overlap>0);
             else assert.equal(overlap,0);
           }
         }else if(!loadingTile&&!restricted&&engine===chromium&&theme==='dark'&&status===200)
           await page.screenshot({path:'.local/launch/v4-cold-wait-'+variant+'.png'});
         assert.equal(await page.locator('.tm-detail-photo img').count(),0);
         reply.resolve();
         if(loadingTile&&status===200&&engine===chromium&&theme==='dark'){
           await page.evaluate(()=>new Promise(resolve=>{
             setTimeout(resolve,Math.max(0,3000+window.tapTime-performance.now()));
           }));
           await page.screenshot({path:'.local/launch/v4-loading-tile-'+variant+'.png'});
         }
         if(status===200){
           const image=page.locator('.tm-detail-photo img');
           await image.waitFor();
           await image.evaluate(img=>img.decode());
           if(loadingTile){
             const elapsed=await page.evaluate(()=>Promise.race([window.decodeTime,new Promise(resolve=>setTimeout(resolve,1500))]));
             assert(elapsed>=2400);
             console.log('DECODED',engine.name(),theme,elapsed);
           }
         }
         else {
           await page.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();
           assert.equal(await page.locator('.tm-detail-photo img').count(),0);
         }
         console.log('WAIT',engine.name(),theme,status,calls,counts.public);
         if(cue)assert.equal(await page.locator('[data-opening-photo]').count(),0);
         assert.equal(calls,variant==='before'&&!cue?2:1);
         assert.equal(checks(),calls);
         if(variant==='after')assert.equal(counts.public,1);
         assert.deepEqual(report.errors,[]);
         return;
       }
       const race=process.argv.includes('--race');
       if(race)await page.waitForTimeout(1150);
       else if(theme==='light'){
         reply.resolve();
         await page.waitForTimeout(160);
       }
       await page.goBack();
       await page.waitForURL('**/saved');
       await page.waitForTimeout(90);
       const during=await state();
       if(race){
         assert(during.checking&&!during.visible);
         if(theme==='dark'){
           await page.goForward();
           chunk.resolve();
           await page.locator('.tm-detail-photo img').waitFor();
           assert.equal(details.public,2);
           await page.goBack();
           await card.waitFor();
         }else{
           await page.evaluate(async()=>{
             const {useSession}=await import('/src/lib/session.ts');
             useSession.setState({user:null,verified:false,generation:2});
           });
           await page.waitForURL('**/auth');
           chunk.resolve();
         }
         reply.resolve();
         await wait();
         assert.deepEqual(await state(),{visible:theme==='dark',checking:false,removed:false,paused:false});
         assert.deepEqual(report.errors,[]);
         console.log('PASS delayed denial',engine.name(),theme==='dark'?'forward':'sign out');
         return;
       }
       reply.resolve();
       await wait();
       const after=await state();
       console.log('COLD',engine.name(),theme,status,variant,JSON.stringify({during,after}));
       if(engine===chromium&&theme==='dark'&&status===404)await page.screenshot({path:'.local/launch/v4-cold-back-'+variant+'.png'});
       chunk.resolve();
       if(variant==='after'){
         if(theme==='dark')assert(during.checking&&!during.visible);
         assert.deepEqual(after,{visible:status===200,checking:false,removed:status===404,paused:status===503});
         await page.goForward();
         await page.locator('.tm-detail-photo img').waitFor();
         assert.equal(details.public,2);
         await page.goBack();
         await card.waitFor();
       }
       assert.deepEqual(report.errors,[]);
       return;
     }
     await last.locator('img').waitFor({state:'attached'});
     if(collection)await decode(page.locator('a[href="/saved/spring"]'));
     // Wait for the observer, then check every visible image actually decodes.
     await wait();
     await page.waitForLoadState('networkidle');
     const checkVisible=()=>page.locator('.tm-saved-image-card img').evaluateAll(images=>
       Promise.all(images.filter(image=>{
         const box=image.getBoundingClientRect();
         return box.top<innerHeight&&box.bottom>0;
       }).map(image=>image.decode())));
     await checkVisible();
     const box=await last.boundingBox();
     const assets=new Map(reads.map(r=>[r.path,r.bytes]));
     console.log(engine.name(),theme,width,'requests',reads.length,'unique',assets.size,[...assets.values()].reduce((n,b)=>n+b,0),'last',box.y);
     if(variant==='before')assert.equal(assets.size,7);
     else assert(width===390 ? assets.size===Number(collection) : assets.size<7);
     await shot(lang+'-initial');
     if(width===390){
       assert(box.y>height+240);
       assert.equal(reads.some(r=>r.path.endsWith('/dai-noi.webp')),variant==='before');
       await last.evaluate(a=>a.focus({preventScroll:true}));
       await decode(last);
       assert.equal((await last.boundingBox()).y,box.y);
     }
     await last.evaluate(a=>a.scrollIntoView({behavior:'instant',block:'center'}));
     await decode(last);
     const guide=page.locator('a[href="/guides/hoi-an-evening?version=2"]');
     await decode(guide);
     assert.equal((await last.boundingBox()).height,box.height);
     await wait();
     await checkVisible();
     await shot(lang+'-scroll');
     const filter=page.locator('.tm-library-tools input[type=search]');
     await filter.fill('Đại Nội');
     await decode(last);
     assert.equal(await page.locator('.tm-saved-image-card').count(),1);
     await page.locator('.tm-page-header button[aria-pressed=false]').click();
     const selected=page.getByRole('checkbox',{name:'Đại Nội'});
     await selected.check();
     assert(await selected.isChecked());
     await decode(page.locator('.tm-saved-check').filter({has:selected}));
     assert.deepEqual(report.errors,[]);
     assert.equal(counts.public,1);
     await page.waitForLoadState('networkidle');
     console.log('checked',engine.name(),theme,width);
     reads.length=0;
     continue;
   }
   const modal=page.locator('.tm-dialog-post-detail');
   const shotState=async name=>{
     await wait();
     const state=await page.evaluate(()=>({
       overflow:document.documentElement.scrollWidth-innerWidth,
       cards:[...document.querySelectorAll('.tm-saved-image-card')].slice(0,5).map(a=>({
         blob:a.querySelector('img')?.src.startsWith('blob:')??false,
         fallback:a.querySelector('img')?.src.includes('catalog')??false,
         status:a.querySelector('[role=status]')?.textContent,
         clipped:a.scrollHeight-a.clientHeight
       }))
     }));
     assert(state.overflow<=0);
     report.matrix.push({name,lang,width,height,counts:{...counts},details:{...details},...state});
     await shot(lang+'-'+name);
     return state;
   };
   await photo('public').waitFor();
   if(variant==='after')await tile('missing').locator('[role=status]').filter({hasText:lang==='vi'?'không còn':'unavailable'}).waitFor();
   const first=await shotState('preview');
   assert.equal(first.cards[0].blob,variant==='after');
   if(variant==='after'){
     assert(!details.last);assert(!counts.last);
     assert(first.cards.every(c=>!c.fallback && c.clipped<2),JSON.stringify(first.cards));
     assert.equal(counts.slow,1);
   }
   for(const id of ['public','private','group']){
     const old=await photo(id).getAttribute('src');
     await tile(id).click();
     if(variant==='before')await modal.locator('.tm-view-toggle').click();
     const view=modal.locator('img[src^="blob:"]').first();
     await view.waitFor();
     const shared=old===await view.getAttribute('src');
     assert.equal(shared,variant==='after'&&id==='public');
     await shotState(id);report.matrix.at(-1).sameSource=shared;
     await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
     assert.equal(await photo(id).getAttribute('src'),old);
     assert.equal(counts[id],variant==='before'||id==='public'?1:2);
   }
   const prior=await photo('group').getAttribute('src');
   deny=true;await tile('group').click();
   if(variant==='before')await modal.locator('.tm-view-toggle').click();
   // A denied opening now fails before mounting the viewer. No caption or
   // sibling image may remain exposed underneath a rejected group post.
   if(variant==='after'){
     await modal.locator('[role=alert]').waitFor();
     assert.equal(await modal.locator('.tm-detail-photo img').count(),0);
     assert.equal(await tile('group').count(),0);
   }else await modal.locator('.tm-photo-status').first().waitFor();
   await shotState('denied');
   await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
   const returned=await shotState('closed');
   if(variant==='after'){
     const unavailable=page.locator('.tm-library-item').nth(1);
     await unavailable.locator('.tm-saved-tombstone').waitFor();
     assert.equal(await unavailable.locator('img,a').count(),0);
     assert(!(await unavailable.innerText()).includes('Buổi tối của nhóm'));
     assert.equal(await tile('group').count(),0);
     assert.equal(await photo('private').count(),1);
     assert(!await page.evaluate(src=>fetch(src).then(()=>true,()=>false),prior));
     assert(returned.cards[0].blob);
     await tile('last').scrollIntoViewIfNeeded();await photo('last').waitFor();assert.equal(counts.last,1);
   }
 }
 if(rotate){assert.deepEqual(report.errors,[]);return;}
 if(covers)return;
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 assert.deepEqual(report.errors,[]);console.log(engine.name(),theme,report.matrix.length);
 }finally{await browser.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await server.close()}
