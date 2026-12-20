import {changeVisibility} from './page-transition.mjs';
import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const movedFocus=process.argv.includes('--move-focus');
const retryPage=process.argv.includes('--second-retry');
const dropPage=process.argv.includes('--second-revoked');
const second=retryPage||dropPage||process.argv.includes('--second');
const horizontal=second||process.argv.includes('--horizontal');
const strip=horizontal||process.argv.includes('--strip');
const inViewer=process.argv.includes('--viewer');
const historyBack=process.argv.includes('--history-back');
const pageRestore=process.argv.includes('--page-restore');
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
import {execFileSync} from 'node:child_process';
const srv=await createServer({cacheDir:'node_modules/.vite-return',plugins:variant==='before'?[{
 name:'story-return-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(strip)return file==='features/Stories.tsx'?execFileSync('git',['show',(second?'9130eb3':'a803367')+':src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(['features/Stories.tsx','journal.css'].includes(file))return execFileSync('git',['show','5da1c2f:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4329,strictPort:true,hmr:false}});
async function run(engine,theme){
const out=(strip?'.local/launch/story-hide/'+(inViewer?'viewer/':'feed/'):'../docs/refinement/story-return/')+variant+'/'+engine.name()+'-'+theme;
const recordFiles=!historyBack&&!pageRestore&&!process.argv.includes('--no-artifacts');
if(recordFiles)await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge",ignoreDefaultArgs:historyBack?["--disable-back-forward-cache"]:[]}:{});
try{

 const p=await b.newPage({viewport:{width:390,height:844},colorScheme:theme});
 p.setDefaultTimeout(18000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');

 const author={handle:'mai-an',displayName:'Mai An'};
 const list=items=>({items,nextCursor:null});
 const report={browser:b.version(),theme,errors,cases:[]};
 const cursors=[];
 let listings=0,retired=false,allowList;
 const heldList=new Promise(resolve=>allowList=resolve);
 let status=200, requests=0, release, gate;
 const story={id:'test',author,caption:'Bờ sông lúc hoàng hôn',expiresAt:Date.now()+600000};
 const post={id:'post-one',kind:'photo',author,body:'Chỉ người theo dõi',visibility:'followers',mediaIds:['one'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 const code=status;
 if(strip&&path==='/stories'){
   listings++;
   if(retired)await heldList;
   const extra={...story,id:'retired',author:{handle:'qa-old',displayName:'Tin đã gỡ'}};
   if(second){
     const cursor=new URL(r.request().url()).searchParams.get('cursor');
     cursors.push(cursor);
     const next=retired?(retryPage&&cursors.length>4?'retry-page':'new-page'):'old-page';
     if(!cursor){
       const items=Array.from({length:20},(_,i)=>({...story,id:'first-'+i,author:{handle:'qa-'+i,displayName:'Bạn '+i}}));
       return r.fulfill({json:{items,nextCursor:next}});
     }
     assert.equal(cursor,next);
     if(retryPage&&cursor==='new-page')return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:'fixture'}});
     if(dropPage&&retired)return r.fulfill({json:list([extra])});
     return r.fulfill({json:list([story,extra])});
   }
   if(horizontal){
     const more=Array.from({length:9},(_,i)=>({...story,id:'new-'+i,author:{handle:'qa-'+i,displayName:'Bạn '+i}}));
     return r.fulfill({json:list([...(retired?more:more.slice(1)),story,extra])});
   }
   return r.fulfill({json:list(retired?[story]:[story,extra])});
 }
 if(path.endsWith('/photo')){
   requests++;
   if(gate)await gate;
 }
 await new Promise(ok=>setTimeout(ok,60));
 if(path.includes('/media/')||path.endsWith('/photo')){
 if(code!==200)return r.fulfill({status:code,json:{code:'unavailable',requestId:'local-request'}});
 return r.fulfill({body:img,contentType:'image/webp'});
 }
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':{...author,following:true},'/capabilities':{stories:true,media:true},'/stories':list([story])})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:4329';
 const switchTo=uid=>p.evaluate(async uid=>{
 const {useSession}=await import('/src/lib/session.ts');
 const {useWorkspace}=await import('/src/state/workspace.ts');
 useWorkspace.getState().setActor(uid);
 useSession.setState(s=>({user:uid?{uid,getIdToken:async()=>uid}:null,verified:!!uid,generation:s.generation+1}));
 },uid);
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});
 const hide=hidden=>changeVisibility(p,hidden,pageRestore);
 const chip=p.locator('.tm-story-chip'), reply=p.locator('.tm-story-reply input');
 const frame=p.locator('.tm-story-frame img');
 const draft='Hẹn ở bờ sông';
 async function measure(phase,url){
   await p.waitForTimeout(180);
   const state={phase,requests,caption:await p.locator('.tm-story-frame p').count(),
     reply:await reply.count(),image:await frame.count(),preview:await chip.count(),thumbnail:await p.locator('.tm-story-portrait img').count(),
     viewer:await p.locator('.tm-story-viewer').count(),
     live:url?await p.evaluate(async u=>{try{return (await fetch(u)).ok}catch{return false}},url):false};
   report.cases.push(state);
   if(recordFiles&&phase!=='hidden')await shot(phase);
   return state;
 }
 const check=(ok,state)=>{if(variant==='after')assert(ok,JSON.stringify(state))};
 async function start(){
   status=200;requests=0;gate=null;
   await p.goto(origin+'/community');await switchTo('reader');
   await p.waitForFunction(()=>document.querySelector('.tm-story-portrait img')?.naturalWidth>0);
   await chip.click();await reply.waitFor();await frame.waitFor();await reply.fill(draft);
   return frame.getAttribute('src');
 }
 if(horizontal){
   await p.goto(origin+'/community');await switchTo('reader');
   if(second)await p.locator('.tm-story-strip > .tm-button').click();
   const current=p.getByRole('button',{name:author.displayName,exact:true});
   await current.focus();
   await current.locator('img').waitFor();
   await p.waitForTimeout(300);
   const left=(await current.boundingBox()).x;
   if(inViewer){
     await current.press('Enter');
     await reply.fill(draft);
   }
   await hide(true);
   retired=true;
   await hide(false);
   if(inViewer){
     await reply.waitFor();
     await p.keyboard.press('Escape');
     await frame.waitFor({state:'detached'});
   }
   await p.waitForTimeout(200);
   assert.equal(await chip.count(),0);
   const composer=p.locator('.tm-composer-trigger button').first();
   if(movedFocus)await composer.focus();
   allowList();
   if(second&&variant==='before'){
     await chip.first().waitFor();
     await p.waitForTimeout(400);
     console.log('LOST',engine.name(),await current.count(),cursors);
     assert.equal(await current.count(),0);
     return;
   }
   if(retryPage){
     const again=p.locator('.tm-story-row [role=alert] button');
     await again.waitFor();
     assert.equal(await chip.count(),0);
     await again.click();
   }
   if(dropPage){
     await chip.nth(20).waitFor();
     assert.equal(await current.count(),0);
     assert.equal(await chip.count(),21);
     assert.deepEqual(cursors,[null,'old-page',null,'new-page']);
     assert.deepEqual(errors,[]);
     console.log('REVOKED',engine.name(),theme);
     return;
   }
   await current.waitFor();
   await p.waitForTimeout(350);
   const after=(await current.boundingBox()).x;
   const focused=await current.evaluate(el=>document.activeElement===el);
   console.log('ANCHOR',engine.name(),theme,left,after,focused,
     await p.evaluate(()=>document.activeElement.tagName+' '+document.activeElement.className));
   assert(Math.abs(left-after)<2 && focused===!movedFocus);
   if(movedFocus)assert(await composer.evaluate(el=>el===document.activeElement));
   if(second){
     assert.deepEqual(cursors,[null,'old-page',null,'new-page',...(retryPage?[null,'retry-page']:[])]);
     assert.equal(await p.locator('.tm-story-strip > .tm-button').count(),0);
   }
   assert.deepEqual(errors,[]);
   return;
 }
 if(strip){
   await p.goto(origin+'/community');
   await switchTo('reader');
   const previews=p.locator('.tm-story-portrait > img');
   await previews.nth(1).waitFor();
   await previews.evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode())));
   const old=await previews.nth(1).getAttribute('src');
   const height=await p.locator('.tm-story-strip').evaluate(el=>el.offsetHeight);
   if(inViewer){
     await chip.first().click();
     await reply.fill(draft);
   }
   const count=requests,initial= listings;
   await hide(true);
   retired=true;
   const away=await measure('away',old);
   await hide(false);
   const waiting=await measure('awaiting',old);
   await shot('waiting');
   console.log('STRIP',engine.name(),theme,{away:away.thumbnail,live:away.live,waiting:waiting.thumbnail,lists:listings-initial,photos:requests-count});
   if(variant==='before'){
     assert(away.live&&waiting.live&&waiting.thumbnail>0);
     return;
   }
   assert(!away.live&&!waiting.live&&!away.thumbnail&&!waiting.thumbnail);
   assert.equal(await chip.count(),0);
   assert.equal(await p.locator('.tm-story-strip').evaluate(el=>el.offsetHeight),height);
   if(inViewer){
     assert.equal(listings,initial);
     await reply.waitFor();
     assert.equal(await reply.inputValue(),draft);
     await p.keyboard.press('Escape');
     await frame.waitFor({state:'detached'});
   }
   await p.waitForTimeout(250);
   assert.equal(listings,initial+1);
   assert.equal(requests,count+Number(inViewer));
   assert.equal(await chip.count(),0);
   allowList();
   await previews.first().waitFor();
   assert.equal(await chip.count(),1);
   assert.equal(await chip.first().getAttribute('aria-label'),author.displayName);
   assert.equal(requests,count+Number(inViewer)+1);
   assert.deepEqual(errors,[]);
   return;
 }
 const original=await start();
 if(historyBack){
   await p.evaluate(()=>{
     window.snapshot=null;
     window.addEventListener('pageshow',event=>{
       window.snapshot={persisted:event.persisted,
         exposed:!!document.querySelector('.tm-story-frame img,.tm-story-frame p,.tm-story-reply input,.tm-story-portrait img')};
     });
   });
   await p.waitForLoadState('networkidle');
   await p.route('**/away.html',r=>r.fulfill({contentType:'text/html',body:'<p>Away</p>'}));
   await p.goto(origin+'/away.html');
   status=404;
   await p.goBack({waitUntil:'commit'});
   await p.waitForFunction(()=>window.snapshot);
   const snapshot=await p.evaluate(()=>window.snapshot);
   assert.deepEqual(snapshot,{persisted:true,exposed:false});
   await p.getByText('Tin này không còn khả dụng.',{exact:true}).waitFor();
   const gone=await measure('revoked',original);
   assert(!gone.live&&!gone.image&&!gone.preview&&!gone.reply&&!gone.caption);
   assert.equal(requests,3);
   assert.deepEqual(errors,[]);
   console.log('HISTORY',engine.name(),snapshot,gone);
   return;
 }
 await hide(true);
 const hidden=await measure('hidden',original);
 check(!hidden.thumbnail&&!hidden.image&&!hidden.caption&&!hidden.reply&&!hidden.live,hidden);
 gate=new Promise(done=>release=done);status=503;
 await hide(false);
 const waiting=await measure('checking',original);
 check(!waiting.thumbnail&&!waiting.image&&!waiting.caption&&!waiting.reply&&waiting.requests===3,waiting);
 release();gate=null;
 if(variant==='after')await p.getByRole('button',{name:'Tải lại ảnh'}).waitFor();
 const failed=await measure('offline',original);
 check(!failed.image&&!failed.caption&&!failed.reply,failed);
 status=200;
 if(variant==='after')await p.getByRole('button',{name:'Tải lại ảnh'}).click();
 await reply.waitFor();assert.equal(await reply.inputValue(),draft);
 const recovered=await measure('recovered',original);
 check(recovered.image&&recovered.caption&&recovered.requests===4,recovered);
 const restored=await frame.getAttribute('src');
 await hide(true);await p.waitForTimeout(100);status=404;await hide(false);
 if(variant==='after')await p.getByText('Tin này không còn khả dụng.',{exact:true}).waitFor();
 const revoked=await measure('revoked',restored);
 check(!revoked.live&&!revoked.image&&!revoked.preview&&!revoked.reply&&!revoked.caption,revoked);
 const old=await start();
 await hide(true);await p.waitForTimeout(100);gate=new Promise(done=>release=done);
 await hide(false);await p.waitForTimeout(150);
 await switchTo(null);release();gate=null;
 const signedOut=await measure('logout',old);
 assert(!signedOut.live&&!signedOut.image&&!signedOut.reply&&!signedOut.preview);
 const expiry=await start();
 await hide(true);
 await p.evaluate(ms=>{const now=Date.now;Date.now=()=>now()+ms},700000);
 await hide(false);
 const expired=await measure('expired',expiry);
 assert(!expired.live&&!expired.viewer&&!expired.preview&&!expired.reply);
 check(expired.requests===2,expired);
 if(recordFiles)await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.cases.length);
 assert.deepEqual(errors,[]);
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await srv.close()}