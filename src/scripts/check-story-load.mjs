import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const baseline=process.argv.includes('--baseline');
const finger=process.argv.includes('--finger');
const press=finger||process.argv.includes('--press');
const strip=process.argv.includes('--strip');
const english=process.argv.includes('--en');
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
import { execFileSync } from 'node:child_process';
const srv=await createServer({plugins:variant==='before'||baseline?[{
 name:'story-before',enforce:'pre',
 load(id){
  const file=id.split('/apps/web/src/')[1];
  if(press){
    if(['features/Stories.tsx','journeys.css'].includes(file))
      return execFileSync('git',['show','0058314:src/apps/web/src/'+file],{encoding:'utf8'});
    return;
  }
  if(baseline&&file==='features/ReadingPosition.tsx')return execFileSync('git',['show','4b4cfe4:src/apps/web/src/'+file],{encoding:'utf8'});
  if(strip||baseline)return file==='features/Stories.tsx'?execFileSync('git',['show','4b4cfe4:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
  if(['features/Stories.tsx','journal.css','journeys.css'].includes(file))return execFileSync('git',['show','f28bf3e:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port:4294,strictPort:true,hmr:false}});
async function run(engine,theme){
const root=press||strip||baseline||process.argv.includes('--local')?'.local/launch/story-load/':'../docs/refinement/story-load/';
const out=root+(english?'en/':'')+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({hasTouch:finger,viewport:{width:390,height:844},colorScheme:theme});
 p.setDefaultTimeout(15000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 const reads=[];
 let saved=false,following=false,media=0,denied=false;
 const author={handle:'mai-an',displayName:'Mai An'};
 let release;const wait=new Promise(resolve=>{release=resolve});
 const authors=[author,...['Thanh Nga','Bảo Lan','Đức Minh','Hoàng Anh Khôi','Minh Duy','Quỳnh Chi','Hải Bình','Hà','Linh','Huy','Trần Nguyễn Thanh Hương'].map((displayName,i)=>({displayName,handle:'ban-'+i}))];
 const post={id:'post-one',kind:'photo',author,body:'Một buổi chiều ở Hội An. '+ 'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ dành thời gian ghé mấy tiệm nhỏ bên đường. '.repeat(14),location:'Phố cổ Hội An',visibility:'public',mediaIds:['one','two','three'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const list=items=>({items,nextCursor:null});
 let allowList,allowCaps,unblock,mode='full',gate=Promise.resolve();
 const caps=new Promise(done=>allowCaps=done),listGate=new Promise(done=>allowList=done);
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 await new Promise(ok=>setTimeout(ok,45));
 if(mode!=='full' && ['/capabilities','/stories'].includes(path)){
   await gate;
   return r.fulfill({json:path==='/capabilities'?{stories:mode!=='off',media:mode==='empty'}:list([])});
 }
 if(path==='/capabilities')await caps;
 if(path==='/stories')await listGate;
 if(denied && (path.startsWith('/posts')||path==='/community'))return r.fulfill({status:404,json:{}});
 if(path.includes('/media/')||path.endsWith('/photo')){
 if(path.endsWith('/photo'))reads.push(path);
 if(path.includes('/media/'))media++;
 if(press&&path.endsWith('/photo')){
   await wait;
   if(reads.filter(key=>key===path).length===1){
     if(path.includes('story-1/'))return r.fulfill({status:503,json:{code:'unavailable'}});
     if(path.includes('story-2/'))return r.fulfill({body:'unreadable',contentType:'image/webp'});
     if(path.includes('story-3/'))return r.fulfill({status:404,json:{code:'unavailable'}});
   }
   return r.fulfill({body:img,contentType:'image/webp'});
 }
 if(path.endsWith("/photo"))await wait;else await new Promise(ok=>setTimeout(ok,150));return r.fulfill({body:path.endsWith("two")?await readFile("apps/web/public/assets/catalog/da-lat.webp"):path.endsWith("three")?await readFile("apps/web/public/assets/catalog/ha-long.webp"):img,contentType:'image/webp'})}
 if(path.startsWith('/saved/')){
 if(r.request().method()==='PUT'){saved=!saved;return r.fulfill({json:{ok:true}})}
 return r.fulfill({body:saved?'{"id":"post-one"}':'null',contentType:'application/json'})
 }
 if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':{...author,following},'/capabilities':{stories:true,media:true},'/stories':list(authors.map((author,i)=>({id:'story-'+i,author,expiresAt:Date.now()+600000}))),'/posts/post-one/heart':{hearted:true,heartCount:3}})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:4294';
 if(english)await p.addInitScript(()=>localStorage.setItem('tripmate.language','en'));
 await p.goto(origin+'/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');
 const {useWorkspace}=await import('/src/state/workspace.ts');
 // Match the auth listener so the guest's reading position cannot follow the test account.
 useWorkspace.getState().setActor('reader');
 useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});

 const report={browser:b.version(),theme,errors,matrix:[]};
 const chips=p.locator('.tm-story-chip');

 async function measure(phase){
   await p.evaluate(()=>document.fonts.ready);
   await p.waitForTimeout(330);
   const sample=await p.evaluate(phase=>{
     const rect=q=>{
       const e=document.querySelector(q);
       if(!e)return null;
       const {top,left,width,height}=e.getBoundingClientRect();
       const center=document.elementFromPoint(left+width/2,top+height/2);
       return {top,left,width,height,y:top+scrollY,visible:e.contains(center),cover:center?.className};
     };
     return {phase,scrollY,width:innerWidth,overlay:document.querySelectorAll('dialog[open]').length,
       tools:rect('.tm-feed-tools'),chip:rect('.tm-story-chip'),strip:rect('.tm-story-strip'),write:rect('.tm-composer-trigger'),post:rect('.tm-post')};
   },phase);
   report.matrix.push(sample);
   await shot(phase);
 }
 await p.locator('.tm-composer-trigger').waitFor();await measure('capabilities');
 allowCaps();await p.locator('.tm-new-story').waitFor();await measure('list');
 await p.getByRole('button',{name:english?'Create story':'Tạo Story',exact:true}).waitFor();
 allowList();await chips.last().waitFor();await measure('photos');
 if(press){
   const chip=i=>p.locator('[data-story-id="story-'+i+'"]');
   const portrait=chip(0).locator('.tm-story-portrait');
   const postY=async()=>(await p.locator('.tm-post').first().boundingBox()).y;
   const y=await postY();
   const box=await portrait.boundingBox();
   assert.equal(reads.length,4);
   const x=box.x+box.width/2,yCenter=box.y+box.height/2;
   const cdp=finger?await p.context().newCDPSession(p):null;
   if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:yCenter}]});
   else{
     await p.mouse.move(x,yCenter);
     await p.mouse.down();
   }
   release();
   await portrait.locator('> img').evaluate(el=>el.decode());
   await chip(3).waitFor({state:'detached'});
   if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   else await p.mouse.up();
   const viewer=p.locator('.tm-story-frame img');
   if(variant==='after')await viewer.waitFor();
   else await p.waitForTimeout(600);
   const opened=await viewer.count();
   console.log('PRESS',engine.name(),theme,variant,opened);
   if(variant==='after')assert.equal(opened,1);
   if(opened){
     assert.equal(await p.locator('.tm-story-byline strong').innerText(),author.displayName);
     assert.equal(reads.filter(path=>path==='/stories/story-0/photo').length,2);
     await viewer.evaluate(el=>el.decode());
     await p.keyboard.press('Escape');
     await viewer.waitFor({state:'detached'});
   }
   assert(Math.abs(await postY()-y)<2);
   if(!finger&&engine===chromium&&theme==='light')await p.screenshot({path:'.local/launch/v4-story-press-'+variant+'.png'});
   for(const i of [1,2]){
     const avatar=chip(i).locator('.tm-avatar');
     const width=(await avatar.boundingBox()).width;
     console.log('FALLBACK',i,width);
     if(variant==='after')assert(width>=box.width-2);
     await chip(i).click();
     await viewer.evaluate(el=>el.decode());
     await p.keyboard.press('Escape');
     await viewer.waitFor({state:'detached'});
     assert.equal(reads.filter(path=>path==='/stories/story-'+i+'/photo').length,2);
   }
   assert.equal(await chip(3).count(),0);
   assert.equal(reads.filter(path=>path==='/stories/story-3/photo').length,1);
   assert(Math.abs(await postY()-y)<2);
   assert.deepEqual(errors,[]);
   return;
 }
 release();await chips.first().locator('.tm-story-portrait > img').waitFor();await measure('ready');
 if(strip){
   const initial=reads.slice();
   const visible=await chips.evaluateAll(nodes=>nodes.flatMap((node,i)=>{
     const r=node.getBoundingClientRect(),box=node.parentElement.getBoundingClientRect();
     return r.left<box.right&&r.right>box.left?[i]:[];
   }));
   console.log(engine.name(),theme,'initial',initial.length,'bytes',img.length*initial.length,'visible',visible);
   assert.equal(initial.length,variant==='before'?authors.length:visible.length);
   for(const i of visible)assert(initial.includes('/stories/story-'+i+'/photo'));
   const rail=p.locator('.tm-story-strip');
   await rail.evaluate(el=>{el.scrollLeft=el.scrollWidth});
   await chips.last().locator('.tm-story-portrait > img').waitFor();
   await measure('end');
   await rail.evaluate(el=>{el.scrollLeft=0});
   await measure('start');
   assert.equal(reads.filter(x=>x==='/stories/story-0/photo').length,1);
   await chips.nth(6).focus();
   await chips.nth(6).locator('.tm-story-portrait > img').waitFor();
   await measure('focus');
   assert.equal(reads.length,new Set(reads).size);
   assert(report.matrix.every(m=>m.scrollY===0&&Math.abs(m.write.top-report.matrix[0].write.top)<1),JSON.stringify(report.matrix.map(m=>[m.phase,m.scrollY,m.write.top])));
   assert.deepEqual(errors,[]);
   return;
 }
 await p.setViewportSize({width:1536,height:694});await measure('wide');
 await p.setViewportSize({width:390,height:844});await measure('resized');
 await p.locator('.tm-mobile-bottom a[href="/explore"]').click();
 await p.waitForURL('**/explore');await p.getByRole('searchbox').waitFor();
 await p.goBack();await chips.last().waitFor();await measure('back');
 await writeFile(out+'/report.json',JSON.stringify(report,null,2));
 console.log(engine.name(),theme,report.matrix.map(m=>[m.phase,m.scrollY,m.write.top,m.write.visible,m.strip?.height]));
 assert.deepEqual(errors,[]);
 assert(report.matrix.every(m=>!m.overlay&&m.scrollY===0));
 if(variant==='after'){
   const mobile=report.matrix.filter(m=>m.width===390);
   const reference=mobile[0].write;
   for(const m of mobile){
     assert(m.write.width>300&&m.write.visible,JSON.stringify(m));
     assert(Math.abs(m.write.top-reference.top)<1,JSON.stringify(m));
     if(m.chip){
      assert.equal(m.chip.height,report.matrix[2].chip.height);
      assert.equal(m.chip.width,report.matrix[2].chip.width);
     }
   }
   const leave=async()=>{
     await p.locator('.tm-mobile-bottom a[href="/explore"]').click();
     await p.waitForURL('**/explore');await p.getByRole('searchbox').waitFor();
   };
   for(mode of ['empty','off','readonly']){
     await leave();await p.goBack();await p.locator('.tm-composer-trigger').waitFor();
     await p.waitForTimeout(450);await measure(mode+'-ready');
     await leave();gate=new Promise(resolve=>unblock=resolve);
     await p.goBack();await p.locator('.tm-composer-trigger').waitFor();await measure(mode+'-waiting');
     assert.equal(await p.locator('.tm-new-story,.tm-story-chip').count(),0);
     unblock();await p.waitForTimeout(450);await measure(mode+'-back');
     assert.equal(await p.locator('.tm-new-story').count(),Number(mode==='empty'));
     assert.equal(await p.locator('.tm-story-chip,.tm-story-wait').count(),0);
     const states=report.matrix.slice(-3);
     console.log(engine.name(),mode,states.map(m=>[m.write.top,m.write.left,m.write.width]));
     for(const {write} of states){
       assert(write.visible&&write.width>140&&write.height>=44,JSON.stringify(write));
       for(const key of ['top','left','width'])assert(Math.abs(write[key]-states[0].write[key])<1,JSON.stringify(write));
     }
   }
   report.empty=report.matrix.splice(7);
   assert(await p.evaluate(async()=>{
     const {useWorkspace}=await import('/src/state/workspace.ts');
     useWorkspace.getState().setActor('other');
     return useWorkspace.getState().storyLayout===null;
   }));
   assert.deepEqual(errors,[]);
   await writeFile(out+'/report.json',JSON.stringify(report,null,2));
 }
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all((process.argv.includes('--all')&&!finger?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await srv.close()}