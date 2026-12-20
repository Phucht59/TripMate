import {changeVisibility} from './page-transition.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir,writeFile,readFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const closeEarly=process.argv.includes('--close-resume');
const contention=closeEarly||process.argv.includes('--resume-bandwidth');
const interrupt=contention||process.argv.includes('--interrupt-open');
const first=process.argv.includes('--first-discussion');
const profileBack=process.argv.includes('--profile-back');
const profileRetry=process.argv.includes('--profile-retry');
const missingFile=process.argv.includes('--missing-file');
const profileDenied=missingFile||process.argv.includes('--profile-denied');
const profile=profileDenied||profileRetry||process.argv.includes('--profile-media');
const tripChat=process.argv.includes('--trip-chat');
const chatReturn=process.argv.includes('--chat-return');
const deepChat=process.argv.includes('--deep-chat');
const directory=process.argv.includes('--inbox-search');
const chatRetry=process.argv.includes('--chat-retry');
const chat=chatRetry||directory||deepChat||tripChat||chatReturn||process.argv.includes('--chat-photo');
const rapidFeed=process.argv.includes('--rapid-feed');
const tail=process.argv.includes('--tail');
const changing=process.argv.includes('--changing-feed');
const deepFeed=changing||rapidFeed||process.argv.includes('--deep-feed');
const headStart=process.argv.includes('--album-headstart');
const transferTiming=process.argv.includes('--transfer-timing');
const racing=transferTiming||process.argv.includes('--race-album');
const idleAlbum=racing||process.argv.includes('--album-idle');
const albumReturn=idleAlbum||process.argv.includes('--album-return');
const savedReturn=albumReturn||process.argv.includes('--saved-return');
const ownReview=process.argv.includes('--own-review');
const placeReturn=ownReview||process.argv.includes('--place-return');
const pageRestore=process.argv.includes('--page-restore');
const recordFiles=!interrupt&&!pageRestore&&!profileBack&&!placeReturn&&!savedReturn&&!deepFeed&&!chat&&!profile&&!first&&!process.argv.includes('--no-artifacts');
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const port=4388,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-post-return',plugins:variant==='before'?[{
 name:'post-return-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(transferTiming)return file==='components/tripmate/PrivatePhoto.tsx'?execFileSync('git',['show','d32cb03:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(contention)return ['features/Community.tsx','features/PostCard.tsx','state/workspace.ts'].includes(file)?execFileSync('git',['show','80a6bc3:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(interrupt)return ['features/Community.tsx','lib/postReading.ts'].includes(file)?execFileSync('git',['show','48b0e5f:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(missingFile)return ['App.tsx','features/Library.tsx','lib/openingProfile.ts'].includes(file)?execFileSync('git',['show','7647b0e:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(profileDenied)return file==='features/Library.tsx'?execFileSync('git',['show','84c006c:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(profileRetry)return ['features/PostCard.tsx','features/Community.tsx'].includes(file)?execFileSync('git',['show','6f54f45:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(chatRetry)return file==='features/Connections.tsx'?execFileSync('git',['show','0220d95:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(['features/Connections.tsx','features/Community.tsx','features/PostCard.tsx','lib/english.ts','lib/api.ts','features/Library.tsx','components/tripmate/PrivatePhoto.tsx','features/Explore.tsx','state/workspace.ts','travel.css'].includes(file))return execFileSync('git',['show',(racing?'b39e851':profileBack?'34b5a56':directory?'fc489e1':changing?'56c4108':albumReturn?'806f13b':'91b04df')+':src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(process.argv.includes('--thread-return')?'../docs/refinement/thread-return/':'../docs/refinement/')+ 'post-return'+'/'+variant+'/' + engine.name()+'-'+theme;
 if(recordFiles)await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>!recordFiles||process.argv.includes('--thread-return')&&!name.endsWith('other-reader')?Promise.resolve():page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 await page.addInitScript(()=>{
   const original=console.error;
   console.error=(...args)=>{
     if(String(args[0]).includes('Cannot update a component')) console.warn('RENDER-UPDATE',new Error().stack);
     original.apply(console,args);
   };
 });
 page.on('console',msg=>{
   if(msg.text().startsWith('RENDER-UPDATE')){
     console.log(engine.name(),theme,msg.text());
     report.errors.push(msg.text());
   }
 });
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const author={handle:'mai-an',displayName:'Mai An',tastes:[]};
 const post={id:'river',kind:'photo',author,body:'Hẹn ở bến thuyền',visibility:'private',mediaIds:['one','two'],placeIds:[],heartCount:2,hearted:false,createdAt:Date.now()-60000};
 if(first){post.mediaIds=[];post.kind='status'}
 let comments=0,mine,albumBytes=0,checks=0,mismatch=false;
 if(interrupt||savedReturn||profile||chat)post.visibility='public';
 if(profileDenied){
   post.location='Bến riêng bên sông';
   post.photoDescriptions=['Cổng phía sau'];
 }
 let release,gate,holdSecond,measure;
 const files=contention?await Promise.all(['hoi-an','hoi-an-evening'].map(id=>readFile('apps/web/public/assets/catalog/'+id+'.webp'))):[];
 const saved={id:post.id,kind:'post',collectionId:'spring',available:true,title:post.body};
 let code=200,reads=0,photos=0,writes=0;
 let inserted=0,removed=false,burst=0;
 let incoming=false,legacy=false;const historyReads=[];
 let reordered=false,blocked=false,holdHistory;
 let holdProfile;
 const chatMedia=[],profileMedia=[];
 await page.route('**/v1/**',async route=>{
   const path=new URL(route.request().url()).pathname.slice(3);
   if(route.request().method()!=='GET')writes++;
   if(route.request().headers().authorization==='Bearer second'){
     if(path==='/posts/river'||(directory&&path.startsWith('/inbox/')))return route.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     return route.fulfill({json:path==='/account'?{profile:{handle:'other',displayName:'Other',tastes:[]}}:list([])});
   }
   if(placeReturn&&path==='/saved')return route.fulfill({json:list([{
     id:'hoi-an',kind:'place',collectionId:'default',available:true,title:'Phố cổ Hội An'
   }])});
   if(tripChat&&path==='/trips/tour')return route.fulfill({json:{role:'OWNER',trip:{id:'tour',title:'Huế',destination:'Huế',timezone:'Asia/Ho_Chi_Minh',startDate:null,endDate:null,state:'OPEN',revision:1},activities:[]}});
   if(directory&&path==='/inbox'){
     const params=new URL(route.request().url()).searchParams;
     const waiting=params.get('box')==='waiting';
     const offset=Number(params.get('cursor'));
     const items=Array.from({length:offset?5:20},(_,i)=>({
       id:offset&&i===3?'room':'item'+(offset+i),kind:'direct',pending:waiting,canAccept:waiting,
       participant:{...author,handle:'guest'+(offset+i),displayName:offset&&i===3?'Đặng   Bảo Châu':'Mai An '+(offset+i)}
     }));
     if(waiting)historyReads.push(offset);
     return route.fulfill({json:{items,nextCursor:offset?null:'20'}});
   }
   if(directory&&path==='/inbox/room')return route.fulfill({json:{id:'room',kind:'direct',canAccept:true,pending:true,participant:{...author,handle:'guest23',displayName:'Đặng Bảo Châu'}}});
   if(directory&&path.startsWith('/inbox/item'))return route.fulfill({json:list([])});
   if(chat&&path.startsWith('/inbox')){
     if(deepChat&&holdHistory&&path==='/inbox/room/messages')await holdHistory;
     if(deepChat&&blocked&&path==='/inbox/room/messages')return route.fulfill({status:403,json:{code:'forbidden',requestId:crypto.randomUUID()}});
     if(deepChat&&path==='/inbox/other')return route.fulfill({json:{id:'other',kind:'direct',pending:false,canAccept:false,participant:{...author,handle:'other'}}});
     if(deepChat&&path==='/inbox/other/messages')return route.fulfill({json:list(Array.from({length:20},(_,i)=>({id:'other'+i,mine:false,sender:author,createdAt:1700000000000-i*120000,text:'Other '+i,attachment:null})))});
     if(path==='/inbox/room/messages'&&deepChat){
       const query=new URL(route.request().url()).searchParams;
       const offset=Number(query.get('cursor'));
       const restore=legacy?0:Number(query.get('restore'));
       historyReads.push([offset,query.get('restore')]);
       const count=Math.min(20*(1+restore),(tail?59:67)+burst-offset);
       const items=Array.from({length:count},(_,i)=>({id:'message'+(i+offset-burst),mine:false,sender:author,
         createdAt:1700000000000-(i+offset)*120000,text:'Bến thuyền '+(i+offset-burst),attachment:null}));
       if(incoming&&!offset)items.unshift({...items[0],id:'fresh',text:'Fresh',createdAt:Date.now()});
       return route.fulfill({json:{items,nextCursor:offset+count<(tail?59:67)+burst?String(offset+count):null,...(restore&&{restoredPages:restore})}});
     }
     if(path==='/inbox/room/messages'&&holdHistory)await holdHistory;
     const room={id:'room',kind:'direct',pending:false,canAccept:false,participant:author};
     const messages=Array.from({length:20},(_,i)=>({id:'message'+i,mine:false,sender:author,createdAt:Date.now()-i*120000,
       text:'Hẹn ở bến thuyền '+i,attachment:blocked?{available:false,type:'post'}:tripChat&&i===4?{available:true,type:'trip',id:'tour',title:'Huế',href:'/trips/tour/planner'}:i===4?{available:true,type:'post',id:'river',title:'Mai An',previewId:'one',href:'/posts/river'}:null}));
     return route.fulfill({json:path==='/inbox/room'?room:path==='/inbox/room/messages'?list(messages):path==='/inbox/other/messages'?list([]):list(reordered?[{...room,id:'other'},room]:[room])});
   }
   if(profileBack&&path==='/profiles/reader-24'){
     if(variant!=='before'&&holdProfile)await holdProfile;
     return route.fulfill({json:{...author,handle:'reader-24',following:false}});
   }
   if(profileBack&&path==='/community'){
     const query=new URL(route.request().url()).searchParams;
     const offset=Number(query.get('cursor')),restore=Number(query.get('restore'));
     historyReads.push([offset,restore]);
     if(gate)await gate;
     const end=Math.min(55,offset+20*(1+restore));
     const items=[];
     for(let i=Math.max(20,offset);i<end;i++){
       if(blocked&&i===42)continue;
       items.push({...post,id:'story'+i,author:{...author,handle:'reader-24'},body:'Bờ sông '+i,kind:i===42?'photo':'status',mediaIds:i===42?['one']:[],visibility:'public'});
     }
     return route.fulfill({json:{items,nextCursor:end===55?null:String(end),restoredPages:restore}});
   }
   if(placeReturn&&path==='/profiles/reader-24')return route.fulfill({json:{...author,handle:'reader-24',following:false}});
   if(placeReturn&&path==='/places/hoi-an')return route.fulfill({json:{id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa'}});
   if(ownReview&&path==='/places/hoi-an/review'){
     const {baseUpdatedAt,...data}=route.request().postDataJSON();
     if(baseUpdatedAt!==mine.updatedAt)return route.fulfill({status:409,json:{code:'conflict',requestId:crypto.randomUUID()}});
     mine={...data,updatedAt:3};
     return route.fulfill({json:{ok:true}});
   }
   if(placeReturn&&path==='/places/hoi-an/reviews'){
     const params=new URL(route.request().url()).searchParams;
     const start=Number(params.get('cursor')),restore=Number(params.get('restore'));
     historyReads.push([start,restore]);
     const count=start?7:restore?27:20;
     const items=Array.from({length:count},(_,i)=>({id:'review'+(i+start),author:{...author,handle:'reader-'+(i+start)},stars:4,text:'Bến sông '+(i+start),updatedAt:Date.now()}));
     return route.fulfill({json:{items,...(!start&&{ownReview:mine??null}),nextCursor:start+count<27?'20':null,...(restore&&{restoredPages:restore})}});
   }
   if(savedReturn&&path==='/guides/lantern')reads++;
   if(savedReturn&&path==='/saved'){
     const rows=[{...saved,postPreview:{author,cover:null,photo:{id:'one',count:2,publicPost:true,description:'Đèn lồng'}}},
       {available:true,kind:'guide',id:'lantern',collectionId:'spring',title:'Hội An',guidePreview:{version:3,handle:author.handle,cover:null}}];
     return route.fulfill({json:list(blocked?rows.map(({kind,id,collectionId})=>({kind,id,collectionId,available:false})):rows)});
   }
   if(deepFeed&&path==='/community'){
     if(rapidFeed&&gate)await gate;
     const query=new URL(route.request().url()).searchParams;
     const offset=Number(query.get('cursor'));
     const depth=legacy?0:Number(query.get('restore'));
     historyReads.push([offset,query.get('restore')]);
     if(blocked)return route.fulfill({json:list([])});
     const total=(tail?59:67)+inserted;
     const count=Math.min(20*(1+depth),total-offset);
     const items=Array.from({length:count},(_,n)=>{
       const i=n+offset-inserted;
       return {...post,id:'post'+i,body:'Bờ sông '+i,visibility:'public',kind:i===51?'photo':'status',mediaIds:i===51?['one']:[]};
     });
     return route.fulfill({json:{items:removed?items.filter(item=>item.id!=='post51'):items,nextCursor:offset+count<total?String(offset+count):null,...(depth&&{restoredPages:depth})}});
   }
   if(savedReturn&&path==='/community'&&gate)await gate;
   if((interrupt||savedReturn||profile)&&path==='/community')return route.fulfill({json:list([post])});
   if(path==='/posts/river/comments')comments++;
   if(first&&path==='/posts/river/comments'){
     return route.fulfill({json:list([{author,id:'reply',body:'Private answer',createdAt:Date.now(),placeIds:[]}])});
   }
   if(path==='/posts/river'){
     reads++;
     if(gate)await gate;
     if(code!==200)return route.fulfill({status:code,json:{code:code===503?'authority-unavailable':'unavailable',requestId:crypto.randomUUID()}});
     return route.fulfill({json:post});
   }
   if(path.includes('/media/')){
     if(profile)profileMedia.push(path);
     if(profileDenied&&blocked){
       photos++;
       return route.fulfill({status:theme==='dark'?404:410,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     }
     if(measure){
       const index=Number(path.endsWith('/two'));
       const sample=measure;
       sample.requests.push(index);
       // Equal sharing of a fixed link, in 10ms slices. No browser throttling.
       if(closeEarly&&index===1)await sample.hold.promise;
       sample.active++;
       sample.peak=Math.max(sample.peak,sample.active);
       let bytes=files[index].length;
       let tick=performance.now();
       while(bytes>0){
         await new Promise(resolve=>setTimeout(resolve,10));
         const now=performance.now();
         bytes-=(now-tick)*524.288/sample.active;
         tick=now;
       }
       sample.active--;
       sample.done.push(index);
       return route.fulfill({contentType:'image/webp',body:files[index]});
     }
     if(albumReturn&&path.endsWith('/two')){
       const verifying=route.request().headers().accept==='application/vnd.tripmate.photo-check+json';
       if(holdSecond&&(!(racing||headStart)||!verifying))await holdSecond;
       if(racing&&verifying)await new Promise(resolve=>setTimeout(resolve,360));
       if(gate)await gate;
       if(blocked&&(!racing||verifying))return route.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
       const type='application/vnd.tripmate.photo-check+json';
       if(route.request().headers().accept===type){
         checks++;
         const file=await readFile('apps/web/public/assets/catalog/hoi-an-evening.webp');
         return route.fulfill({contentType:type,body:JSON.stringify({sha256:mismatch?'0'.repeat(64):createHash('sha256').update(file).digest('hex'),bytes:file.length})});
       }
       albumBytes++;
       await page.waitForTimeout(racing?220:450);
     }
     if(chat)chatMedia.push(path);
     if(!savedReturn||path.endsWith('/one'))photos++;
     const name=path.endsWith('two')?'hoi-an-evening':'hoi-an';
     return route.fulfill({path:'apps/web/public/assets/catalog/'+name+'.webp',contentType:'image/webp'});
   }
   await route.fulfill({json:path==='/saved'?list([saved]):path==='/account'?{profile:author}:list([])});
 });
 const hide=hidden=>changeVisibility(page,hidden,pageRestore);
 const wait=()=>page.waitForTimeout(400);
 const modal=page.locator('.tm-dialog-post-detail'),toggle=modal.locator('.tm-view-toggle'),field=modal.locator('textarea');
 const slide=modal.locator('.tm-detail-photo img');
 const draft='Đi cùng mình nhé';
 for(const [lang,width] of [['vi',390],['en',1440]]){
   // Resizing the previous mobile discussion activates its desktop photo
   // column. Finish that visit before counting the next profile's transfers.
   if(profile&&width===1440)await page.goto('about:blank');
   await page.setViewportSize({width,height});
   code=200;reads=0;photos=0;profileMedia.length=0;
   if(profileDenied){
     blocked=true;
     post.visibility=width===390?'public':'private';
   }
   await page.goto(profileDenied&&width===1440?'/profile?tab=private':interrupt?'/community':profile?'/profile':'/saved');
   await page.evaluate(async lang=>{
     const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor('linh');
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
   },lang);
   if(interrupt){
     const tiles=page.locator('.tm-feed .tm-photo-story img');
     await tiles.nth(1).evaluate(img=>img.decode());
     await page.waitForLoadState('networkidle');
     const first=Promise.withResolvers(),resume=Promise.withResolvers();
     gate=first.promise;
     const detail=r=>new URL(r.url()).pathname==='/v1/posts/river';
     const start=page.waitForRequest(detail);
     await tiles.nth(1).click();
     await start;
     await modal.locator('.tm-opening-photo').waitFor({state:'attached'});
     await hide(true);
     await wait();
     assert.equal(await page.locator('img[src^="blob:"]').count(),0);
     gate=resume.promise;
     const again=page.waitForRequest(detail);
     await hide(false);
     await again;
     first.resolve();
     await wait();
     assert.equal(await slide.count(),0,'late authorization must not reveal a slide');
     assert.equal(reads,2);
     gate=undefined;
     if(contention){
       measure={active:0,peak:0,requests:[],done:[],hold:Promise.withResolvers()};
     }
     if(contention&&!closeEarly){
       await page.evaluate(()=>{
         const start=performance.now();
         window.framesSeen={};
         requestAnimationFrame(function sample(){
           const active=document.querySelector('.tm-detail-photo img');
           const tiles=Array.from(document.querySelectorAll('.tm-feed .tm-photo-story img'));
           const time=Math.round(performance.now()-start);
           if(active?.naturalWidth&&active.getBoundingClientRect().height)window.framesSeen.shown??=time;
           if(tiles.length===2&&tiles.every(tile=>tile.naturalWidth))window.framesSeen.restored??=time;
           if(!window.framesSeen.shown||!window.framesSeen.restored)requestAnimationFrame(sample);
         });
       });
     }
     const loading=closeEarly?page.waitForRequest(r=>r.url().endsWith('/media/two')):null;
     resume.resolve();
     if(loading){
       await loading;
       await wait();
       assert.deepEqual(measure.requests,[1]);
       assert.equal(await slide.count(),0);
       await page.keyboard.press('Escape');
       await modal.waitFor({state:'detached'});
       await tiles.first().evaluate(img=>img.decode());
       measure.hold.resolve();
       await tiles.nth(1).evaluate(img=>img.decode());
       await wait();
       assert.deepEqual(measure.requests,[1,0]);
       assert.equal(reads,2);
       assert.equal(photos,2);
       assert.equal(writes,0);
       measure=undefined;
       report.matrix.push({lang,width});
       console.log('CLOSE',engine.name(),theme,width,'restored both, one transfer each');
       continue;
     }
     await slide.evaluate(img=>img.decode());
     const index=modal.locator('.tm-gallery-nav span');
     const active=await index.innerText();
     if(contention){
       await tiles.nth(1).evaluate(img=>img.decode());
       await tiles.first().evaluate(img=>img.decode());
       await page.waitForFunction(()=>window.framesSeen.shown&&window.framesSeen.restored);
       const {shown,restored}=await page.evaluate(()=>window.framesSeen);
       console.log('BANDWIDTH',engine.name(),theme,width,shown,restored,measure.peak);
       assert.equal(measure.peak,variant==='before'?2:1);
       assert.equal(active,'2 / 2');
       assert.deepEqual([...measure.requests].sort(),[0,1]);
       if(variant==='after')assert.equal(measure.done[0],1);
       measure=undefined;
       await page.keyboard.press('Escape');
       await modal.waitFor({state:'detached'});
       await wait();
       assert.equal(await tiles.count(),2);
       assert.equal(photos,2);
       report.matrix.push({lang,width,shown,restored});
       continue;
     }
     if(width===390&&engine===chromium&&theme==='dark'&&!pageRestore){
       await page.screenshot({path:'.local/launch/v4-interrupted-'+variant+'.png',animations:'disabled'});
     }
     console.log('INTERRUPT',engine.name(),theme,width,'active',active,'reads',reads,'photos',photos);
     assert.equal(active,variant==='before'?'1 / 2':'2 / 2');
     if(variant==='after'){
       await modal.locator('.tm-gallery-nav button').first().click();
       await index.filter({hasText:'1 / 2'}).waitFor();
       await slide.evaluate(img=>img.decode());
       await hide(true);await wait();await hide(false);
       await index.filter({hasText:'1 / 2'}).waitFor();
       await slide.evaluate(img=>img.decode());
       await hide(true);code=404;await hide(false);
       await modal.locator('[role=alert]').waitFor();
       await wait();
       assert.equal(await page.locator('img[src^="blob:"]').count(),0);
       assert.equal(reads,4);
     }
     assert.equal(writes,0);
     report.matrix.push({lang,width,active});
     continue;
   }
   if(profileBack){
     await page.locator('.tm-saved-body').waitFor();
     blocked=false;historyReads.length=0;
     const go=url=>page.evaluate(url=>{history.pushState({idx:1,key:url},'',url);dispatchEvent(new PopStateEvent('popstate'))},url);
     let showProfile;
     holdProfile=new Promise(resolve=>showProfile=resolve);
     const pending=page.waitForResponse(r=>r.url().includes('/community?handle=reader-24'));
     await go('/u/reader-24');
     await pending;
     const grid=page.locator('.tm-profile-grid');
     if(variant!=='before')assert.equal(await grid.count(),0);
     showProfile();holdProfile=null;
     const more=page.locator('.tm-profile-content > button.tm-button').last();
     await more.or(grid).first().waitFor();
     await wait();
     console.log('FIRST',engine.name(),width,historyReads,await grid.count());
     if(engine===chromium&&theme==='dark')await page.screenshot({path:'.local/launch/profile-first-'+variant+'-'+width+'.png'});
     if(variant!=='before')assert.deepEqual(historyReads,[[0,0],[20,0]]);
     if(variant==='before'&&!await grid.count())await more.click();
     await grid.waitFor();
     await more.click();
     const tile=grid.locator('[href="/posts/story42"]');
     await tile.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-90));
     await tile.locator('img').evaluate(img=>img.decode());
     await wait();
     const top=await tile.evaluate(el=>el.getBoundingClientRect().top);
     const initial=photos;
     for(const revoke of [false,true]){
       await go('/inbox');
       await grid.waitFor({state:'detached'});
       blocked=revoke;historyReads.length=0;
       gate=new Promise(resolve=>release=resolve);
       const read=page.waitForRequest(r=>r.url().includes('/community?handle=reader-24'));
       await page.goBack();
       await read;
       assert.equal(await tile.count(),0);
       release();gate=null;
       await wait();
       const next=grid.locator('[href="/posts/story43"]');
       const y=await next.count()?await next.evaluate(el=>el.getBoundingClientRect().top):null;
       console.log('PROFILE',engine.name(),width,revoke,historyReads,top,y,photos-initial);
       if(variant==='before')break;
       assert.deepEqual(historyReads,[[0,3]]);
       assert.equal(await tile.count(),Number(!revoke));
       if(!revoke){
         await tile.locator('img').evaluate(img=>img.decode());
         assert(Math.abs(await tile.evaluate(el=>el.getBoundingClientRect().top)-top)<3);
       }else assert(y!==null&&Math.abs(y-top)<3);
       assert.equal(photos,initial);
     }
     report.matrix.push({width,lang});
     continue;
   }
   if(directory){
     historyReads.length=0;
     const go=url=>page.evaluate(url=>{history.pushState({idx:1,key:url},'',url);dispatchEvent(new PopStateEvent('popstate'))},url);
     await go('/inbox');
     const listPane=page.locator('.tm-inbox-list');
     const search=listPane.locator('input[type=search]');
     const waiting=listPane.locator('.tm-segments button').last();
     await waiting.click();
     await listPane.locator('.tm-thread-link').nth(19).waitFor();
     if(variant==='after'){
       const anchor=listPane.locator('.tm-thread-link').nth(10);
       await anchor.evaluate(el=>el.scrollIntoView({block:'center'}));
       await wait();
       const top=await anchor.evaluate(el=>el.getBoundingClientRect().top);
       await go('/saved');
       await listPane.waitFor({state:'detached'});
       await page.goBack();
       await anchor.waitFor();
       await wait();
       const drift=Math.abs(await anchor.evaluate(el=>el.getBoundingClientRect().top)-top);
       console.log('DIRECTORY',engine.name(),width,drift);
       assert(drift<3);
       historyReads.length=0;
       await search.focus();
     }
     await search.fill('dang bao chau');
     await wait();await wait();
     const match=listPane.locator('a[href="/inbox/room"]');
     if(variant==='after'){
       await match.waitFor({timeout:4000});
       assert.equal(await page.locator('.tm-chat-request button').count(),0);
     }
     console.log('SEARCH',width,await match.count(),historyReads);
     if(engine===chromium&&theme==='dark')await page.screenshot({path:'.local/launch/directory-'+variant+'-'+width+'.png'});
     if(variant==='before'&&!await match.count()){
       await search.fill('');
       await listPane.locator('button.tm-button').last().click();
       await match.waitFor();
       await search.fill('Châu');
     }
     await match.click({timeout:4000});
     await page.waitForURL('**/inbox/room');
     await go('/saved');
     await listPane.waitFor({state:'detached'});
     await page.goBack();
     await listPane.waitFor({state:'attached'});
     if(width===390)await page.locator('.tm-inbox-back').first().click();
     await search.waitFor();
     console.log('RESUME',width,await waiting.getAttribute('aria-pressed'),await search.inputValue());
     if(variant==='after'){
       await match.waitFor({timeout:4000});
       assert.equal(await search.inputValue(),'dang bao chau');
       assert.equal(await waiting.getAttribute('aria-pressed'),'true');
       assert.deepEqual(historyReads,[20,0,20]);
       assert(!page.url().includes('dang'));
       await page.evaluate(async()=>{
         const {useWorkspace}=await import('/src/state/workspace.ts');
         const {useSession}=await import('/src/lib/session.ts');
         useWorkspace.getState().setActor('second');
         useSession.setState({user:{uid:'second',getIdToken:async()=>'second'},verified:true,generation:2});
       });
       await wait();
       assert.equal(await search.inputValue(),'');
       assert.equal(await waiting.getAttribute('aria-pressed'),'false');
       assert.equal(await match.count(),0);
     }
     report.matrix.push({width,lang});
     continue;
   }
   if(placeReturn){
     if(ownReview)mine={text:'Ghé trước giờ trưa',stars:3,visitLength:'1to2h',updatedAt:1};
     await page.locator('.tm-saved-image-card[href="/places/hoi-an"]').click();
     await page.locator('.tm-place-content .tm-page-tabs button').last().click();
     if(ownReview){
       const form=page.locator('.tm-review-editor');
       const note=form.locator('textarea');
       assert.equal(await note.inputValue(),mine.text);
       assert.equal(await form.locator('select').inputValue(),mine.visitLength);
       assert.equal(await form.locator('input:checked').inputValue(),'3');
       await note.fill(draft);
       mine={text:'Có đường ven sông',stars:5,visitLength:'under30m',updatedAt:2};
       await form.locator('button.tm-primary').click();
       const conflict=form.locator('[role="alert"]');
       await conflict.getByText(mine.text,{exact:true}).waitFor();
       assert.equal(await note.inputValue(),draft);
       assert(await form.locator('button.tm-primary').isDisabled());
       await wait();
       assert(await conflict.locator('button').evaluateAll(buttons=>buttons.length===2&&buttons.every(button=>{
         const box=button.getBoundingClientRect();
         return button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
       })));
       await conflict.locator('button').last().click();
       assert.equal(mine.updatedAt,2);
       await form.locator('button.tm-primary').click();
       await page.locator('.tm-place-content [role="status"]').filter({hasText:/đã lưu|saved/i}).first().waitFor();
       await form.waitFor();
       assert.equal(await note.inputValue(),draft);
       assert.deepEqual(mine,{text:draft,stars:3,visitLength:'1to2h',updatedAt:3});
       report.matrix.push({width,lang});
       continue;
     }
     await page.locator('.tm-place-content .tm-result-next button').click();
     const target=page.locator('.tm-place-review a[href="/u/reader-24"]');
     const form=page.locator('.tm-review-editor');
     await form.locator('.tm-rating label').nth(3).click();
     await form.locator('select').selectOption('1to2h');
     await form.locator('textarea').fill(draft);
     await target.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-140));
     await wait();
     const y=await page.evaluate(()=>scrollY);
     historyReads.length=0;
     await target.evaluate(el=>el.addEventListener('click',()=>{window.clickY=scrollY},{once:true}));
     await target.click();
     await page.waitForURL('**/u/reader-24');
     console.log('Leaving',width,await page.evaluate(async()=>[window.clickY,(await import('/src/state/workspace.ts')).useWorkspace.getState().placeView.scrollTop]));
     await page.goBack();
     await page.locator('.tm-place-content .tm-page-tabs').waitFor();
     await wait();
     console.log('Place',engine.name(),width,historyReads,await form.count(),await page.evaluate(()=>scrollY),y);
     assert.equal(await form.count(),1);
     assert.equal(await form.locator('textarea').inputValue(),draft);
     assert.equal(await form.locator('select').inputValue(),'1to2h');
     assert.equal(await form.locator(':checked[type=radio]').inputValue(),'4');
     assert.deepEqual(historyReads,[[0,1]]);
     assert.equal(await target.count(),1);
     assert(Math.abs(y-await page.evaluate(()=>scrollY))<3);
     await page.evaluate(async()=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');
       const {useSession}=await import('/src/lib/session.ts');
       useWorkspace.getState().setActor('second');
       useSession.setState({user:{uid:'second',getIdToken:async()=>'second'},verified:true,generation:2});
     });
     await page.locator('.tm-place-content .tm-page-tabs button').last().click();
     assert.equal(await form.locator('textarea').inputValue(),'');
     report.matrix.push({width,lang});
     continue;
   }
   if(albumReturn){
     albumBytes=checks=0;
     if(idleAlbum)await page.evaluate(mode=>Object.defineProperty(navigator,'connection',{
       value:{saveData:mode==='save',effectiveType:mode==='slow'?'3g':'4g'},configurable:true,
     }),process.argv.includes('--save-data')?'save':process.argv.includes('--slow')?'slow':'normal');
     blocked=false;
     const tile=page.locator('.tm-saved-image-card[href="/posts/river"] img');
     await tile.evaluate(img=>img.decode());
     // Separate an in-flight prefetch from a cold first swipe. Both must
     // verify each later revisit exactly once.
     if(headStart)assert(!idleAlbum);
     const intercept=headStart||racing||(idleAlbum&&process.argv.includes('--during'));
     const pending=intercept?page.waitForRequest(r=>r.url().endsWith('/media/two')):null;
     holdSecond=null;
     if(intercept)holdSecond=new Promise(resolve=>release=resolve);
     await tile.click();
     const ready=()=>slide.evaluate(img=>img.decode());
     await ready();
     const advance=async()=>{
       const previous=await slide.getAttribute('src');
       await modal.locator('.tm-gallery-nav button').last().click();
       await page.waitForFunction(src=>{const img=document.querySelector('.tm-detail-photo img');return img&&img.src!==src&&img.naturalWidth>0},previous);
       await ready();
     };
     if(pending&&!headStart){
       await pending;
       if(racing){
         // The browser can deliver a 220 ms file after a 360 ms check.
         // Assert the exact read count against actual body consumption.
         await page.evaluate(()=>{
           window.albumOrder=[];
           for(const method of ['blob','json']){
             const consume=Response.prototype[method];
             Response.prototype[method]=async function(){
               const result=await consume.call(this);
               if(this.ok&&this.url.endsWith('/media/two'))window.albumOrder.push(method);
               return result;
             };
           }
         });
         if(transferTiming)await page.evaluate(()=>{
           const read=Blob.prototype.arrayBuffer;
           const dispatch=window.fetch;
           window.fetch=async(...args)=>{
             const response=await dispatch(...args);
             if(response.headers.get('content-type')?.includes('photo-check'))window.latestGrant=performance.now();
             return response;
           };
           Blob.prototype.arrayBuffer=async function(){
             if(this.type==='image/webp'){
               window.localStart=performance.now();
               await new Promise(resolve=>setTimeout(resolve,120));
             }
             return read.call(this);
           };
         });
         const verify=r=>r.url().endsWith('/media/two')&&r.headers().accept==='application/vnd.tripmate.photo-check+json';
         await page.evaluate(()=>{
           const prior=document.querySelector('.tm-detail-photo img').src;
           document.querySelector('.tm-gallery-nav button:last-child').addEventListener('click',()=>{
             const start=performance.now();
             window.swipe=new Promise(resolve=>requestAnimationFrame(function frame(){
               const img=document.querySelector('.tm-detail-photo img');
               if(img&&img.src!==prior&&img.naturalWidth)resolve(Math.round(performance.now()-start));
               else if(performance.now()-start>4000)resolve(null);
               else requestAnimationFrame(frame);
             }));
           },{once:true,capture:true});
         });
         const start=Date.now();
         const started=page.waitForRequest(verify).then(()=>Date.now()-start);
         const deny=width===1440&&process.argv.includes("--race-denial");
         const lateFile=process.argv.includes('--late-transfer');
         const stale=theme==='light'&&process.argv.includes('--race-denial')&&!deny;
         const firstCheck=page.waitForResponse(r=>verify(r.request()));
         if(deny){blocked=true;code=404}
         await modal.locator('.tm-gallery-nav button').last().click();
         assert.equal(await slide.count(),0);
         if(deny){
           await tile.waitFor({state:'detached',timeout:4000});
           assert.equal(await slide.count(),0);
           release();holdSecond=null;
           console.log('Denied while pending',engine.name(),theme,await started);
         }else{
           if(stale||lateFile)await firstCheck;
           if(stale){blocked=true;code=404}
           release();holdSecond=null;
           if(stale){
             await tile.waitFor({state:'detached',timeout:4000});
             assert.equal(await slide.count(),0);
             console.log('Stale grant rejected',engine.name(),theme,await started);
           }else{
             await ready();
             const frame=await page.evaluate(()=>window.swipe);
             assert(frame);
             if(transferTiming){
               const delta=await page.evaluate(()=>window.localStart-window.latestGrant);
               assert(Number.isFinite(delta)&&((delta<0)===(variant==='after')),String(delta));
             }
             console.log('RACE',engine.name(),theme,width,await started,frame,albumBytes,checks);
             assert.equal(albumBytes,1);
             const order=await page.evaluate(()=>window.albumOrder);
             const late=order[0]==='json';
             if(lateFile)assert(late);
             assert.deepEqual(order,late?['json','blob','json']:['blob','json']);
             assert.equal(checks,late?2:1);
           }
         }
         report.matrix.push({width,lang});
         continue;
       }
       if(width===390){
         await modal.locator('.tm-gallery-nav button').last().click();
         assert.equal(await slide.count(),0);
         release();holdSecond=null;
         await ready();
         assert.equal(albumBytes,1);
         // An immediate check finished before the delayed file. Verify again
         // after its arrival so an early grant cannot outlive a block.
         assert.equal(checks,2);
       }else{
         blocked=true;code=404;
         release();holdSecond=null;
         await tile.waitFor({state:'detached'});
         assert.equal(await slide.count(),0);
       }
       report.matrix.push({width,lang});
       continue;
     }
     if(idleAlbum){
       await page.waitForTimeout(1250);
       const expected=process.argv.includes('--save-data')||process.argv.includes('--slow')?0:1;
       assert.equal(albumBytes,expected);
       assert.equal(checks,0);
       assert.equal(await slide.count(),1);
       const start=Date.now();
       await advance();
       console.log('NEXT',engine.name(),width,Date.now()-start,albumBytes,checks);
       assert.equal(albumBytes,1);
       assert.equal(checks,expected);
       await advance();
       gate=new Promise(resolve=>release=resolve);
       const requested=page.waitForRequest(r=>r.url().endsWith('/media/two'));
       await modal.locator('.tm-gallery-nav button').last().click();
       await requested;
       assert.equal(await slide.count(),0);
       blocked=true;code=404;
       release();gate=undefined;
       await tile.waitFor({state:'detached'});
       assert.equal(await slide.count(),0);
       report.matrix.push({width,lang});
       continue;
     }
     if(headStart){
       await pending;
       const firstCheck=page.waitForResponse(r=>r.url().endsWith('/media/two')&&
         r.request().headers().accept==='application/vnd.tripmate.photo-check+json');
       const moved=advance();
       await firstCheck;
       release();holdSecond=null;
       await moved;
     }else await advance();
     const initialChecks=checks;
     console.log('INITIAL',engine.name(),width,{albumBytes,initialChecks});
     if(variant==='after')assert.equal(initialChecks,headStart?2:0);
     const timings=[];
     for(let i=0;i<3;i++){
       await advance();
       const start=Date.now();
       await advance();
       timings.push(Date.now()-start);
     }
     console.log('ALBUM',engine.name(),width,{albumBytes,checks,timings});
     if(variant==='after'){
       assert.equal(albumBytes,1);
       assert.equal(checks,initialChecks+3);
       await advance();
       mismatch=true;
       await advance();
       mismatch=false;
       assert.equal(checks,initialChecks+4);
       assert.equal(albumBytes,2);
       await advance();
       gate=new Promise(resolve=>release=resolve);
       const requested=page.waitForRequest(r=>r.url().endsWith('/media/two'));
       await modal.locator('.tm-gallery-nav button').last().click();
       await requested;
       assert.equal(await slide.count(),0);
       blocked=true;code=404;
       release();gate=undefined;
       await tile.waitFor({state:'detached'});
       assert.equal(await slide.count(),0);
     }
     report.matrix.push({width,lang});
     continue;
   }
   if(savedReturn){
     const tile=page.locator('.tm-saved-image-card[href="/posts/river"] img');
     const leave=()=>page.evaluate(()=>{history.pushState({idx:1,key:'inbox'},'', '/inbox');dispatchEvent(new PopStateEvent('popstate'))});
     await tile.evaluate(img=>img.decode());
     assert((await tile.getAttribute('alt')).includes('Đèn lồng'));
     await page.locator('a[href*="lantern?version=3"]').waitFor();
     const initial=photos;
     assert.equal(reads,0);
     await leave();
     await tile.waitFor({state:'detached'});
     await page.goBack();
     await tile.evaluate(img=>img.decode());
     assert.equal(photos,initial);
     assert.equal(reads,0);
     gate=new Promise(resolve=>{release=resolve});
     const listing=page.waitForRequest(r=>new URL(r.url()).pathname==='/v1/community');
     await page.evaluate(()=>{history.pushState({idx:1,key:'community'},'', '/community');dispatchEvent(new PopStateEvent('popstate'))});
     await listing;
     await wait();
     assert.equal(await page.locator('.tm-feed [data-feed-id="river"]').count(),0);
     release();
     gate=undefined;
     const selector='.tm-feed [data-feed-id="river"] a[href="/posts/river"] img[src^="blob:"]';
     await page.waitForFunction(selector=>{
       const img=document.querySelector(selector);
       return img?.complete&&img.naturalWidth>0;
     },selector);
     const rendered=await page.locator(selector).first().elementHandle();
     await rendered.evaluate(img=>img.decode());
     await wait();
     assert(await rendered.evaluate(img=>img.isConnected&&img.naturalWidth>0));
     console.log('Saved to Community',width,photos-initial);
     assert.equal(photos,initial);
     await page.goBack();
     await tile.evaluate(img=>img.decode());
     assert.equal(photos,initial);
     await tile.click();
     await slide.first().evaluate(img=>img.decode());
     assert.equal(reads,1);
     await page.keyboard.press('Escape');
     await modal.waitFor({state:'detached'});
     await tile.waitFor();
     await leave();
     await tile.waitFor({state:'detached'});
     blocked=true;
     await page.goBack();
     await page.locator('.tm-saved-tombstone').first().waitFor();
     assert.equal(await tile.count(),0);
     blocked=false;
     report.matrix.push({width,lang});
     continue;
   }
   if(deepFeed){
     // The synthetic popstate must reach a mounted router on each new page.
     await page.locator('.tm-saved-body').waitFor();
     inserted=0;removed=false;blocked=false;
     const go=url=>page.evaluate(url=>{history.pushState({idx:1,key:url},'',url);dispatchEvent(new PopStateEvent('popstate'))},url);
     await go('/community?feed=following');
     const feed=page.locator('.tm-feed');
     const entries=feed.locator('[data-feed-id]');
     for(const size of [40,tail?59:60]){
       await page.locator('.tm-feed > .tm-result-next button').click();
       await entries.nth(size-1).waitFor();
     }
     const row=feed.locator('[data-feed-id="post51"]');
     const photo=row.locator('img[src^="blob:"]').first();
     await row.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-80));
     await photo.evaluate(img=>img.decode());
     await wait();
     const position=()=>row.evaluate(el=>el.getBoundingClientRect().top);
     const top=await position(),initial=photos;
     if(changing){
       for(const drop of [false,true]){
         await go('/inbox');
         await row.waitFor({state:'detached'});
         inserted=12;removed=drop;
         historyReads.length=0;
         await page.goBack();
         await entries.first().waitFor();
         await wait();
         const expected=drop?feed.locator('[data-feed-id="post52"]'):row;
         const y=await expected.count()?await expected.evaluate(el=>el.getBoundingClientRect().top):null;
         console.log('anchor',engine.name(),theme,width,drop,top,y,historyReads,photos-initial);
         if(engine===chromium&&theme==='dark'&&width===390)await page.screenshot({path:'.local/launch/anchor-'+variant+'-'+drop+'.png'});
         if(variant==='after'){
           assert(y!==null&&Math.abs(y-top)<3);
           assert.equal(await row.count(),Number(!drop));
           assert.equal(photos,initial);
           assert.deepEqual(historyReads,drop?[[0,'4']]:tail?[[0,'3']]:[[0,'2'],[60,null]]);
         }
       }
       report.matrix.push({width,lang});
       continue;
     }
     if(rapidFeed){
       await go('/inbox');
       await row.waitFor({state:'detached'});
       gate=new Promise(resolve=>{release=resolve});
       const pending=page.waitForRequest(r=>r.url().includes('/v1/community?mode=following'));
       await page.goBack();
       await pending;
       await go('/inbox');
       await feed.waitFor({state:'detached'});
       release();
       gate=undefined;
       historyReads.length=0;
       await page.goBack();
       await entries.first().waitFor();
       await wait();
       const check=async phase=>{
         console.log(phase,engine.name(),width,await entries.count(),photos-initial);
         assert.equal(await entries.count(),60);
         assert(Math.abs(await position()-top)<3);
         await photo.evaluate(img=>img.decode());
         assert.equal(photos,initial);
       };
       await check('interrupted');
       await go('/community?feed=for-you');
       await row.waitFor({state:'detached'});
       await entries.nth(19).waitFor();
       await entries.nth(8).evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-80));
       await wait();
       const second=await entries.nth(8).evaluate(el=>el.getBoundingClientRect().top);
       await page.goBack();
       await row.waitFor();
       await wait();
       await check('following');
       await page.goForward();
       await row.waitFor({state:'detached'});
       await entries.nth(8).waitFor();
       await wait();
       assert(Math.abs(await entries.nth(8).evaluate(el=>el.getBoundingClientRect().top)-second)<3);
       await page.goBack();
       await row.waitFor();
       await wait();
       await check('back');
     }
     for(legacy of [false,true]){
       await go('/inbox');
       await row.waitFor({state:'detached'});
       historyReads.length=0;
       await page.goBack();
       await photo.evaluate(img=>img.decode());
       await wait();
       const drift=Math.abs(await position()-top);
       console.log(engine.name(),width,legacy,historyReads,drift,photos-initial);
       assert(drift<3);
       assert.equal(initial,photos);
       assert.deepEqual(historyReads,legacy?[[0,'2'],[20,null],[40,null]]:[[0,'2']]);
     }
     legacy=false;
     await go('/inbox');
     await row.waitFor({state:'detached'});
     blocked=true;
     await page.goBack();
     await feed.waitFor();
     await wait();
     assert.equal(await entries.count(),0);
     assert.equal(initial,photos);
     if(rapidFeed){
       blocked=false;
       await go('/inbox');
       await feed.waitFor({state:'detached'});
       gate=new Promise(resolve=>{release=resolve});
       const pending=page.waitForRequest(r=>r.url().includes('/v1/community?mode=following'));
       await page.goBack();
       await pending;
       await page.evaluate(async()=>{
         const {useWorkspace}=await import('/src/state/workspace.ts');
         const {useSession}=await import('/src/lib/session.ts');
         useWorkspace.getState().setActor('second');
         useSession.setState({user:{uid:'second',getIdToken:async()=>'second'},verified:true,generation:2});
       });
       release();
       gate=undefined;
       await wait();
       assert.equal(await entries.count(),0);
       assert.equal(photos,initial);
       assert.equal(await page.evaluate(async()=>(await import('/src/state/workspace.ts')).useWorkspace.getState().feedViews.length),0);
     }
     report.matrix.push({width,lang});
     continue;
   }
   if(deepChat){
     burst=0;
     incoming=false;
     blocked=false;
     const go=url=>page.evaluate(url=>{history.pushState({idx:1,key:url},'',url);dispatchEvent(new PopStateEvent('popstate'))},url);
     await go('/inbox/room');
     const log=page.locator('.tm-chat-list');
     const input=page.locator('.tm-chat-input textarea').first();
     await input.fill(draft);
     for(const size of [40,tail?59:60]){
       await log.locator('.tm-result-next button').click();
       await log.locator('[data-message-id]').nth(size-1).waitFor();
     }
     const line=log.locator('[data-message-id="message51"]');
     await line.evaluate(el=>el.scrollIntoView({block:'start'}));
     const offset=()=>line.evaluate(el=>el.getBoundingClientRect().top-el.parentElement.getBoundingClientRect().top);
     const top=await offset();
     if(process.argv.includes('--burst-chat')){
       await wait();
       await go('/saved');
       await log.waitFor({state:'detached'});
       historyReads.length=0;
       burst=25;
       await page.goBack();
       await log.locator('[data-message-id="message-25"]').waitFor();
       await wait();
       console.log('BURST',engine.name(),theme,width,await line.count(),historyReads);
       assert.equal(await line.count(),1);
       assert(Math.abs(await offset()-top)<3);
       assert.equal(await input.inputValue(),draft);
       assert.deepEqual(historyReads,tail?[[0,'3']]:[[0,'2'],[60,null]]);
       await page.locator('.tm-chat-catchup').click();
       await wait();
       assert.equal(await page.locator('.tm-chat-catchup').count(),0);
       assert(await log.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop<3));
       assert.equal(await input.inputValue(),draft);
       report.matrix.push({width,lang});
       continue;
     }
     if(process.argv.includes('--reconnect')){
       await go('/inbox/other');
       await log.locator('[data-message-id="other0"]').waitFor();
       await page.goBack();
       await line.waitFor();
       await wait();
       assert(Math.abs(await offset()-top)<3);
       const wake=()=>page.evaluate(()=>window.dispatchEvent(new Event('online')));
       const badge=page.locator('.tm-chat-catchup');
       historyReads.length=0;
       await wake();
       await page.waitForTimeout(650);
       console.log('unchanged',width,await badge.count(),historyReads);
       assert.equal(await badge.count(),0);
       assert.equal(await input.inputValue(),draft);
       assert(Math.abs(await offset()-top)<3);
       incoming=true;
       await wake();
       await badge.waitFor({timeout:4000});
       assert(Math.abs(await offset()-top)<3);
       await badge.click();
       await log.locator('[data-message-id="fresh"]').waitFor();
       await wait();
       assert.equal(await badge.count(),0);
       assert.equal(await input.inputValue(),draft);
       assert(await log.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop<3));
       await log.evaluate(el=>{el.scrollTop=0});
       blocked=true;
       const denial=page.waitForResponse(r=>r.url().includes('/inbox/room/messages')&&r.status()===403);
       await wake();
       await denial;
       await log.waitFor({state:'detached',timeout:3000});
       assert.equal(await badge.count(),0);
       assert.equal(await input.count(),0);
       holdHistory=new Promise(resolve=>release=resolve);
       const retry=page.waitForRequest(r=>r.url().includes('/inbox/room/messages'));
       await page.locator('.tm-inbox .tm-message button').first().click();
       await retry;
       await wait();
       assert.equal(await log.locator('[data-message-id]').count(),0);
       blocked=false;
       release();
       holdHistory=null;
       await log.locator('[data-message-id="fresh"]').waitFor();
       report.matrix.push({width,lang});
       continue;
     }
     if(process.argv.includes('--return-tab')){
       historyReads.length=0;
       const fresh=page.waitForResponse(r=>r.url().includes('/inbox/room/messages')&&r.status()===200);
       await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
       await fresh;
       await wait();
       console.log('visibility',width,historyReads,await line.count());
       assert.equal(await line.count(),1);
       assert.equal(await input.inputValue(),draft);
       assert(Math.abs(await offset()-top)<3);
     }
     for(legacy of [false,true]){
       await go('/saved');
       await log.waitFor({state:'detached'});
       historyReads.length=0;
       await page.goBack();
       await line.waitFor();
       await wait();
       assert.equal(await input.inputValue(),draft);
       assert(Math.abs(await offset()-top)<3);
       assert.deepEqual(historyReads,legacy?[[0,'2'],[20,null],[40,null]]:[[0,'2']]);
     }
     legacy=false;
     if(process.argv.includes('--switch-chat')){
       await go('/inbox/other');
       await log.locator('[data-message-id="other0"]').waitFor();
       assert.equal(await input.inputValue(),'');
       await input.fill('Other draft');
       historyReads.length=0;
       await page.goBack();
       await log.locator('[data-message-id="message0"]').waitFor();
       await wait();
       console.log('switch chat',width,historyReads,await line.count());
       assert.equal(await line.count(),1);
       assert.deepEqual(historyReads,[[0,'2']]);
       assert.equal(await input.inputValue(),draft);
       assert(Math.abs(await offset()-top)<3);
     }
     legacy=false;
     await log.locator('.tm-result-next button').click();
     await log.locator('[data-message-id="message66"]').waitFor();
     assert.deepEqual(historyReads.at(-1),[60,null]);
     if(process.argv.includes('--switch-chat')){
       await go('/inbox/other');
       await log.locator('[data-message-id="other0"]').waitFor();
       assert.equal(await input.inputValue(),'Other draft');
       const bookmarks=()=>page.evaluate(async()=>(await import('/src/state/workspace.ts')).useWorkspace.getState().chatViews.map(v=>v.thread));
       assert((await bookmarks()).includes('room'));
       blocked=true;
       const rejected=page.waitForResponse(r=>r.url().includes('/inbox/room/messages')&&r.status()===403);
       await page.goBack();
       await rejected;
       await wait();
       assert.equal(await log.locator('[data-message-id]').count(),0);
       assert(!(await bookmarks()).includes('room'));
     }
     report.matrix.push({width,lang});
     continue;
   }
   if(chatReturn){
     blocked=false;
     const go=url=>page.evaluate(url=>{history.pushState({idx:1,key:url},'',url);dispatchEvent(new PopStateEvent('popstate'))},url);
     const savedTile=page.locator('.tm-saved-image-card img').first();
     const tile=page.locator('.tm-chat-content .tm-chat-post-photo img').first();
     await savedTile.evaluate(img=>img.decode());
     const initial=photos;
     await go('/inbox/room');
     await tile.evaluate(img=>img.decode());
     const chatReads=photos-initial;
     await go('/saved');
     await savedTile.evaluate(img=>img.decode());
     const savedReads=photos-initial-chatReads;
     console.log('chat',chatReads,'saved',savedReads);
     assert.equal(photos,initial);
     blocked=true;
     holdHistory=new Promise(resolve=>release=resolve);
     await go('/inbox/room');
     await wait();
     assert.equal(await tile.count(),0);
     release();holdHistory=null;
     await page.locator('.tm-chat-content .tm-muted').first().waitFor();
     assert.equal(await tile.count(),0);
     assert.equal(photos,initial);
     report.matrix.push({width,lang,chatReads,savedReads});
     continue;
   }
   if(tripChat){
     reordered=false;
     const destination=width===390?'/inbox/room':'/inbox';
     await page.evaluate(url=>{history.pushState({idx:1,key:'chat'},'',url);dispatchEvent(new PopStateEvent('popstate'))},destination);
     const input=page.locator('.tm-chat-input textarea').first();
     await input.fill(draft);
     await page.locator('.tm-chat-content a[data-kind=trip]').first().click();
     for(const tab of ['expenses','planner']){
       await page.locator('.tm-trip-tabs a[href$="/'+tab+'"]').click();
       await page.waitForURL('**/'+tab);
     }
     reordered=true;
     await page.locator('.tm-trip-title .tm-icon-button').first().click();
     await page.waitForURL('**'+destination,{timeout:3000});
     assert.equal(await input.inputValue(),draft);
     report.matrix.push({width,lang,tripChat:true});
     continue;
   }
   if(chat){
     comments=0;
     await page.locator('nav a[href="/inbox"]:visible').first().click();
     await page.locator('.tm-thread-link[href="/inbox/room"]').click();
     await page.waitForURL('**/inbox/room');
     const tile=page.locator('.tm-chat-content .tm-chat-post-photo img').first();
     const input=page.locator('.tm-chat-input textarea').first();
     await input.fill(draft);
     await tile.evaluate(img=>img.decode());
     await tile.evaluate(img=>img.scrollIntoView({block:'center'}));
     await wait();
     const log=page.locator('.tm-chat-list').first();
     const top=await log.evaluate(el=>el.scrollTop);
     if(chatRetry){
       code=503;
       await tile.click();
       await modal.locator('[role=alert]').waitFor();
       await page.keyboard.press('Escape');
       await modal.waitFor({state:'detached'});
       await wait();
       assert.equal(await input.inputValue(),draft);
       assert.equal(await tile.count(),0);
       const reopen=page.locator('.tm-chat-content a[href="/posts/river"]').first();
       const images='.local/launch/v4-chat-recovery/'+variant+'/'+engine.name()+'-'+theme;
       await mkdir(images,{recursive:true});
       await page.screenshot({path:images+'/'+lang+'.png',animations:'disabled'});
       assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
       console.log(engine.name(),lang,'retry',await reopen.count(),'shift',await log.evaluate(el=>el.scrollTop)-top);
       if(variant==='before'){assert.equal(await reopen.count(),0);continue}
       assert(Math.abs(await log.evaluate(el=>el.scrollTop)-top)<2);
       code=200;
       const previous=photos;
       gate=new Promise(resolve=>{release=resolve});
       const request=page.waitForRequest(r=>new URL(r.url()).pathname==='/v1/posts/river');
       await reopen.click();
       await request;
       await modal.waitFor();
       assert.equal(await tile.count(),0);
       assert.equal(await slide.count(),0);
       assert.equal(photos,previous);
       release();
       await slide.evaluate(img=>img.decode());
       assert.equal(comments,0);
       await page.keyboard.press('Escape');
       await modal.waitFor({state:'detached'});
       await tile.waitFor();
       assert.equal(await input.inputValue(),draft);
       assert(Math.abs(await log.evaluate(el=>el.scrollTop)-top)<2);
       code=404;
       await tile.click();
       await modal.locator('[role=alert]').waitFor();
       await page.keyboard.press('Escape');
       await modal.waitFor({state:'detached'});
       assert.equal(await reopen.count(),0);
       assert.equal(await tile.count(),0);
       assert.equal(await input.inputValue(),draft);
       report.matrix.push({width,lang,top});
       continue;
     }
     await hide(true);
     await tile.waitFor({state:'detached'});
     const suspended=photos;
     await hide(false);
     await tile.evaluate(img=>img.decode());
     assert(photos>suspended);
     assert.equal(chatMedia.at(-1),'/posts/river/media/one');
     const before=chatMedia.length;
     await tile.click();
     await slide.evaluate(img=>img.decode());
     assert(await slide.isVisible());
     await page.waitForTimeout(850);
     assert.equal(comments,0);
     // Idle prefetch may read the adjacent file once. A second GET of
     // the displayed photo, or any other album request, is a regression.
     const extra=chatMedia.slice(before);
     assert.deepEqual(extra,extra.length?['/posts/river/media/two']:[]);
     console.log('chat-photo',engine.name(),theme,width,'repeated 0 adjacent',extra.length);
     assert.equal(await tile.getAttribute('src'),await slide.getAttribute('src'));
     if(width===390)await page.keyboard.press('Escape');
     else await page.goBack();
     await modal.waitFor({state:'detached'});
     assert.equal(new URL(page.url()).pathname,'/inbox/room');
     assert.equal(await input.inputValue(),draft);
     assert(Math.abs(await log.evaluate(el=>el.scrollTop)-top)<2);
     code=404;
     await tile.click();
     await tile.waitFor({state:'detached'});
     assert.equal(await modal.locator('img').count(),0);
     report.matrix.push({width,lang,top});
     continue;
   }
   if(profileDenied){
     const card=page.locator('.tm-profile-story');
     const reopen=page.locator('a.tm-profile-story.tm-saved-tombstone');
     await (variant==='before'&&!missingFile?card.locator('[role=status]'):reopen).waitFor();
     await wait();
     const leaked=await card.evaluate(el=>[el.textContent,el.getAttribute('aria-label')].some(text=>
       text?.includes('Bến riêng')||text?.includes('Cổng phía sau')||text?.includes('Hẹn ở bến thuyền')));
     console.log('PROFILE DENIAL',engine.name(),theme,width,variant,'exposed',leaked,'photos',photos,'detail',reads);
     await page.screenshot({path:'.local/launch/'+(missingFile?'profile-missing-':'profile-denied-')+variant+'-'+engine.name()+'-'+theme+'-'+lang+'.png'});
     assert.equal(leaked,variant==='before'&&!missingFile);
     assert.equal(reads,0);
     assert.equal(photos,1);
     if(variant==='before'&&!missingFile)continue;
     assert.equal(await card.locator('img,.tm-story-flags,.tm-story-caption').count(),0);
     // A missing file alone doesn't prove the whole post was withdrawn.
     await reopen.locator('small[role=status]').waitFor();
     blocked=missingFile;
     code=missingFile||theme==='dark'?200:404;
     await reopen.click();
     if(missingFile){
       await toggle.waitFor();
       await reopen.waitFor();
       await wait();
       const end=[photos,reads];
       await wait();
       assert.deepEqual([photos,reads],end);
       console.log('PERSISTENT',engine.name(),theme,width,photos,reads);
       assert.equal(photos,width===390?(variant==='after'?1:2):(variant==='after'?2:4));
       assert.equal(reads,width===390?1:2);
       await page.keyboard.press('Escape');
       await modal.waitFor({state:'detached'});
       await reopen.waitFor();
       await wait();
       console.log('CLOSED',engine.name(),theme,width,photos,reads);
       assert.equal(photos,end[0]+Number(variant==='after'));
       assert.equal(reads,end[1]);
       assert.equal(await card.locator('img,.tm-story-caption').count(),0);
       assert.equal(writes,0);
       continue;
     }
     if(code===200){
       await toggle.waitFor();
       await reopen.waitFor();
     }else{
       await modal.locator('[role=alert]').waitFor();
       assert.equal(await modal.locator('.tm-post-detail').count(),0);
     }
     await page.keyboard.press('Escape');
     await modal.waitFor({state:'detached'});
     await wait();
     assert.equal(reads,1);
     assert.equal(writes,0);
     if(code===200){
       assert.match(await card.innerText(),/Bến riêng/);
       await card.locator('img').evaluate(image=>image.decode());
     }else{
       assert.equal(await card.count(),0);
       assert.equal(photos,1);
     }
     report.matrix.push({width,lang,photos,reads});
     continue;
   }
   if(profile){
     comments=0;
     const tile=page.locator('.tm-profile-story img');
     await tile.evaluate(img=>img.decode());
     const initial=photos;
     await tile.click();
     await slide.evaluate(img=>img.decode());
     assert(await slide.isVisible());
     assert.equal(await tile.getAttribute('src'),await slide.getAttribute('src'));
     // A slow assertion can run after the idle request for slide two.
     // Pin the selected file and reject duplicate or unrelated reads.
     console.log('OPEN',engine.name(),theme,lang,initial,profileMedia.join(','));
     assert.equal(initial,1);
     assert.deepEqual(profileMedia,photos===1?['/posts/river/media/one']:
       ['/posts/river/media/one','/posts/river/media/two']);
     assert.equal(comments,0);
     await modal.locator('.tm-gallery-nav button').last().click();
     await modal.locator('.tm-gallery-nav span').filter({hasText:'2 / 2'}).waitFor();
     if(profileRetry){
       const reopen=page.locator('a.tm-profile-story.tm-saved-tombstone');
       const recover=async()=>{
         await page.waitForLoadState('networkidle');
         await hide(true);code=503;await hide(false);
         await modal.locator('[role=alert]').waitFor();
         await page.keyboard.press('Escape');
         await modal.waitFor({state:'detached'});
         await reopen.waitFor();
         assert.equal(await reopen.locator('img').count(),0);
         code=200;
         await reopen.click();await toggle.waitFor();await page.waitForLoadState('networkidle');
         return modal.evaluate(el=>el.classList.contains('tm-viewing'));
       };
       const photo=await recover();
       console.log(engine.name(),theme,lang,'photo',photo);
       await page.screenshot({path:'.local/launch/profile-retry-'+variant+'-'+engine.name()+'-'+theme+'-'+lang+'.png'});
       assert.equal(photo,variant==='after');
       if(photo){
         await slide.waitFor();
         assert.equal(await modal.locator('.tm-gallery-nav span').innerText(),'2 / 2');
         await toggle.click();
       }
       await field.fill(draft);
       assert.equal(await recover(),false);
       assert.equal(await field.inputValue(),draft);
       assert.equal(writes,0);
       await page.waitForLoadState('networkidle');
       report.matrix.push({width,lang,photo});
       continue;
     }
     await toggle.click();await field.fill(draft);
     await page.keyboard.press('Escape');
     await modal.waitFor({state:'detached'});
     await tile.click();await slide.waitFor();
     await toggle.click();
     assert.equal(await field.inputValue(),draft);
     if(process.argv.includes('--repeat-profile')){
       for(let step=0;step<12;step++){
         await page.keyboard.press('Escape');
         await modal.waitFor({state:'detached'});
         await tile.click();
         await slide.waitFor();
         await toggle.click();
         assert.equal(await field.inputValue(),draft);
       }
     }
     assert.equal(writes,0);
     await page.waitForLoadState('networkidle');
     report.matrix.push({width,lang});
     continue;
   }
   if(first){
     const link=page.locator('a[href="/posts/river"]').filter({hasText:'@mai-an'});
     await link.waitFor();
     gate=new Promise(resolve=>{release=resolve});
     code=width===390?404:200;
     const comments=page.waitForResponse(r=>r.url().endsWith('/posts/river/comments'));
     await link.click();
     await (await comments).finished();
     await wait();
     assert.equal(await page.locator('.tm-reply').count(),0);
     assert.equal(await field.count(),0);
     release();gate=null;
     if(code===200)await modal.locator('.tm-reply').filter({hasText:'Private answer'}).waitFor();
     else{
       await wait();
       assert.equal(await page.locator('.tm-reply').count(),0);
       assert.equal(await field.count(),0);
     }
     report.matrix.push({width,lang,code});
     continue;
   }
   const card=page.locator('a[href="/posts/river"] img');
   await card.waitFor();await card.click();await slide.waitFor();
   await modal.locator('.tm-gallery-nav button').last().click();await slide.waitFor();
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
     report.matrix.push({name,lang,width,height,reads,photos,writes,...result});
     await shot(lang+'-'+name);return result;
   }
   const before=await record('album');assert.equal(before.selected,'2 / 2');
   await hide(true);const hidden=await record('hidden');
   if(variant==='after')assert(!hidden.live&&!hidden.blobs&&!hidden.field&&!hidden.caption);
   code=503;await hide(false);const failed=await record('offline');
   if(variant==='after'){
     assert(failed.error&&!failed.blobs&&!failed.caption);
     code=200;await modal.locator('[role=alert] button').click();await slide.waitFor();
   }
   const back=await record('back');assert.equal(back.selected,'2 / 2');
   await toggle.click();await field.waitFor();assert.equal(await field.inputValue(),draft);await record('draft');
   if(variant==='after'){
     await hide(true);code=503;await hide(false);
     await modal.locator('[role=alert]').waitFor();
     await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
     const reopen=page.getByRole('link',{name:lang==='vi'?'Mở lại bài viết':'Reopen post'});
     await reopen.waitFor();
     const paused=await record('paused');assert(!paused.blobs&&!paused.caption);
     code=200;await reopen.click();await field.waitFor();
     assert.equal(await field.inputValue(),draft);await record('reopened');
   }
   code=404;
   await page.evaluate(()=>{
     for(const value of [true,false]){
       Object.defineProperty(document,'hidden',{configurable:true,value});
       document.dispatchEvent(new Event('visibilitychange'));
     }
   });
   const lost=await record('denied');
   if(variant==='after')assert(lost.error&&!lost.blobs&&!lost.caption&&!lost.field);
   else assert(lost.blobs&&lost.field);
   await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
   const closed=await record('closed');
   if(variant==='after')assert(!closed.blobs&&!closed.caption);
   if(variant==='after'){
     // Simulate a restored permission, then switch accounts while reading.
     code=200;await page.goForward();await field.waitFor();
     assert.equal(await field.inputValue(),draft);
     await hide(true);await wait();
     await page.evaluate(async()=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');
       const {useSession}=await import('/src/lib/session.ts');
       useWorkspace.getState().setActor('second');
       useSession.setState({user:{uid:'second',getIdToken:async()=>'second'},verified:true,generation:2});
     });
     await page.evaluate(()=>{
       window.exposure=false;
       const check=()=>{
         if(document.querySelector('img[src^="blob:"],.tm-comment-field textarea')||
            document.body.innerText.includes('Hẹn ở bến thuyền'))window.exposure=true;
       };
       window.guard=new MutationObserver(check);
       window.guard.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
       check();
     });
     await hide(false);
     await modal.locator('[role=alert]').waitFor();
     const other=await record('other-reader');
     assert.equal(await page.evaluate(()=>{window.guard.disconnect();return window.exposure}),false);
     assert(!other.blobs&&!other.field&&!other.caption&&other.error);
     assert(await page.evaluate(async()=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');
       const state=useWorkspace.getState();
       return state.actor==='second'&&!state.comments.river&&!state.postPhotos.river&&
         !state.pausedPosts.includes('river');
     }));
   }
   assert.equal(writes,0);
 }
 if(recordFiles)await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 assert.deepEqual(report.errors,[]);console.log(engine.name(),theme,report.matrix.length);
 if(racing)await page.unrouteAll({behavior:'wait'});
 }finally{await browser.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await server.close()}
