import {createHash} from 'node:crypto';
import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
import {execFileSync} from 'node:child_process';
const admission=process.argv.includes('--admission');
const stalled=process.argv.includes('--stalled');
const attached=process.argv.includes('--attached');
const leadingGuide=attached&&process.argv.includes('--first-guide');
const covers=attached||process.argv.includes('--covers');
const density=covers&&process.argv.includes('--density');
const atTwo=covers&&process.argv.includes('--at-two');
const smallCover=process.argv.includes('--small-cover');
const tapLower=smallCover||process.argv.includes('--tap-lower');
const nearby=process.argv.includes('--nearby-grid');
const gatedScroll=nearby||process.argv.includes('--gated-scroll');
const gated=gatedScroll||process.argv.includes('--gated-lead');
const tapLead=(gated&&!gatedScroll)||tapLower||process.argv.includes('--tap-lead');
const mountArrow=tapLead&&process.argv.includes('--mount-arrow');
const keyArrow=tapLead&&process.argv.includes('--arrow-before');
const tapSwitch=tapLead&&(mountArrow||keyArrow||process.argv.includes('--switch-before'));
const tapBack=tapLead&&process.argv.includes('--back-early');
const secondDeny=gated&&tapLead&&process.argv.includes('--second-deny');
const tapDeny=secondDeny||tapLead&&process.argv.includes('--tap-deny');
const four=process.argv.includes('--four');
const slowNetwork=process.argv.includes('--slow-network');
const stacked=process.argv.includes('--stacked');
const headstart=stacked||gatedScroll||slowNetwork||four||tapLead||covers||process.argv.includes('--headstart');
const count=four?4:headstart&&process.argv.includes('--three')?3:5;
const failedCover=headstart&&process.argv.includes('--failed-cover');
const limited=headstart&&process.argv.includes('--limited');
const reveal=gatedScroll||headstart&&(process.argv.includes('--scroll-lead')||process.argv.includes('--resize-lead'));
const lead=headstart||process.argv.includes('--lead');
const fast=process.argv.includes('--fast');
const exposed=stacked||slowNetwork||process.argv.includes('--exposed');
const late=process.argv.includes('--late');
const focus=process.argv.includes('--focus');
const captureLead=lead&&process.argv.includes('--capture');
const priority=admission||lead||stalled||process.argv.includes('--priority');
const bandwidth=priority||process.argv.includes('--bandwidth');
const fling=process.argv.includes('--fling');
const burst=bandwidth||fling||process.argv.includes('--feed-load');
const baseline={name:'feed-baseline',enforce:'pre',load(id){
 if(stacked){
   if(id.endsWith('/apps/web/src/features/PostCard.tsx'))return execFileSync('git',['show','da59953:src/apps/web/src/features/PostCard.tsx'],{encoding:'utf8'});
   return;
 }
 if(nearby){
   if(id.endsWith('/apps/web/src/features/PostCard.tsx'))return execFileSync('git',['show','27c357e:src/apps/web/src/features/PostCard.tsx'],{encoding:'utf8'});
   return;
 }
 if(gated){
   if(/\/apps\/web\/src\/features\/(PostCard|Community)\.tsx$/.test(id))
     return execFileSync('git',['show','ce2a6cf:src/apps/web/src/features/'+id.split('/').at(-1)],{encoding:'utf8'});
   return;
 }
 if(smallCover){
   if(id.endsWith('/apps/web/src/features/PostCard.tsx'))return execFileSync('git',['show','08efd84:src/apps/web/src/features/PostCard.tsx'],{encoding:'utf8'});
   return;
 }
 if(slowNetwork){
   if(id.endsWith('/apps/web/src/features/PostCard.tsx'))return execFileSync('git',['show','4530197:src/apps/web/src/features/PostCard.tsx'],{encoding:'utf8'});
   return;
 }
 if(tapLower&&id.endsWith('/apps/web/src/journal.css'))return execFileSync('git',['show','2331eb7:src/apps/web/src/journal.css'],{encoding:'utf8'});
 if(mountArrow&&id.endsWith('/apps/web/src/features/Community.tsx'))return execFileSync('git',['show','b6ba09a:src/apps/web/src/features/Community.tsx'],{encoding:'utf8'});
 if(attached){
   if(id.endsWith('/apps/web/src/features/PostCard.tsx'))return execFileSync('git',['show','85d8019:src/apps/web/src/features/PostCard.tsx'],{encoding:'utf8'});
   return;
 }
 if(covers){
   if(id.endsWith('/apps/web/src/features/Community.tsx'))return execFileSync('git',['show','f7a0bed:src/apps/web/src/features/Community.tsx'],{encoding:'utf8'});
   return;
 }
 if(priority){
   const file='src/features/PostCard.tsx';
   if(id.endsWith('/apps/web/'+file))return execFileSync('git',['show',(tapLower?'2331eb7':admission?'50d3a42':four?'08952bb':tapLead?'b6ba09a':headstart?'86b98c7':lead?'e0a19bb':stalled?'ba451e7':'0caa967')+':src/apps/web/'+file],{encoding:'utf8'});
   return;
 }
 if(bandwidth&&id.endsWith('/apps/web/src/lib/useNearTile.ts'))return execFileSync('git',['show','6ed8473:src/apps/web/src/lib/useNearTile.ts'],{encoding:'utf8'});
 if(id.endsWith('/apps/web/src/features/PostCard.tsx'))return execFileSync('git',['show',(bandwidth?'6ed8473':fling?'c0f3d89':'a4f0e8f')+':src/apps/web/src/features/PostCard.tsx'],{encoding:'utf8'});
}};
const srv=await createServer({plugins:burst&&variant==='before'?[baseline]:[],root:'apps/web',server:{host:'127.0.0.1',port:4176,strictPort:true,hmr:false}});
async function run(engine,theme){
const out=(four?'.local/launch/v4-four/':tapLead?'.local/launch/v4-tap-lead/':attached?'.local/launch/v4-attached'+(leadingGuide?'-top/':'/'):covers?'.local/launch/v4-covers'+(density?'-density':atTwo?'-two':'')+'/':burst||process.argv.includes('--no-artifacts')?'.local/launch/swipe/':'../docs/refinement/swipe/')+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const scale=density?(theme==='dark'?2:3):1;
 const p=await b.newPage({deviceScaleFactor:scale,viewport:{width:390,height:844},hasTouch:true,colorScheme:theme});
 p.setDefaultTimeout(15000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const native=[];
 if(slowNetwork)await p.addInitScript(type=>{
   Object.defineProperty(navigator,'connection',{configurable:true,value:{effectiveType:type}});
 },theme==='dark'?'3g':'2g');
 if(admission)await p.addInitScript(()=>{
   const observer=new MutationObserver(()=>{
     const grid=document.querySelector('.tm-photo-story');
     if(!grid)return;
     window.gridAt=performance.now();
     observer.disconnect();
   });
   observer.observe(document,{subtree:true,childList:true});
 });
 if(stalled)await p.addInitScript(()=>{
   // Hold only the feed grid's intersection delivery. Other observers stay native.
   window.releaseGrids=[];
   const native=IntersectionObserver.prototype.observe;
   IntersectionObserver.prototype.observe=function(grid){
     if(!grid.matches('.tm-photo-story'))return native.call(this,grid);
     window.releaseGrids.push(()=>{if(grid.isConnected)native.call(this,grid)});
   };
 });
 if(priority){
   if(engine===chromium){
     const session=await p.context().newCDPSession(p);
     await session.send('Network.enable');
     session.on('Network.requestWillBeSent',({request})=>{
       if(request.url.includes('/media/'))native.push(request.initialPriority);
     });
   }
   await p.addInitScript(()=>{
     window.hints=[];
     window.events={};
     document.addEventListener('load',event=>{
       const image=event.target;
       if(!image.matches?.('.tm-photo-story img'))return;
       const grid=image.closest('.tm-photo-story');
       if(grid!==document.querySelector('.tm-photo-story'))return;
       const index=Array.from(grid.querySelectorAll('a')).indexOf(image.parentElement);
       image.decode().then(()=>requestAnimationFrame(()=>{window.events[index]??=performance.now()})).catch(()=>{});
     },true);
     const send=window.fetch;
     window.fetch=(path,options)=>{
       if(options?.headers?.get?.('Accept')==='application/vnd.tripmate.photo-opening+json')window.authorizations=(window.authorizations??0)+1;
       if(String(path).includes('/media/'))window.hints.push([String(path).split('/').pop(),options?.priority??'auto',performance.now(),String(path).split('/').at(-3)]);
       return send(path,options);
     };
   });
 }
 const small=smallCover&&await readFile('apps/web/public/assets/catalog/ha-long.webp');
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 let saved=false,following=false,media=0,denied=false;
 const author={handle:'mai-an',displayName:'Mai An trên những nẻo đường Việt Nam'};
 const post={id:'post-one',kind:'photo',author,body:'Một buổi chiều ở Hội An. '+ 'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ dành thời gian ghé mấy tiệm nhỏ bên đường. '.repeat(4),location:'Phố cổ Hội An',visibility:'public',mediaIds:['one','two','three'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 if(gated)Object.assign(post,{visibility:'followers',canDelete:false});
 const batch=burst?Array.from({length:10},(_,i)=>({...post,id:i?'post-'+i:post.id,mediaIds:['one','two','three','four','five'].slice(0,count)})):[post];
 if(stacked){
   // Keep the final scroll from starting unrelated transfers during browser teardown.
   batch.splice(2);
   batch[0].mediaIds=['one'];
   for(const row of batch){row.body='Hội An';delete row.location}
 }
 if(stalled&&theme==='light')batch.unshift(...Array.from({length:8},(_,i)=>({...post,id:'text-'+i,kind:'status',mediaIds:[]})));
 if(priority&&!exposed&&!leadingGuide)batch.unshift({...post,id:'text-only',kind:'status',mediaIds:[],body:'Chào bạn'});
 const files=[];
 let grants=0;
 const tap=Promise.withResolvers(),secondSlide=Promise.withResolvers();
 let detailReads=0;
 const siblingStarted=Promise.withResolvers();
 // A shared 1 MiB/s pipe, equal shares per in-flight file. Use the actual
 // compressed fixture size, and measure through browser decode and a frame.
 const active=new Set();
 let timer,start;
 const transfer=(remaining=img.length)=>new Promise(done=>{
   active.add({remaining,done});
   if(timer)return;
   let last=performance.now();
   timer=setInterval(()=>{
     const now=performance.now(), share=(now-last)*(limited?0.25:fast?32:1)*1048576/1000/active.size;
     last=now;
     for(const file of active){
       file.remaining-=share;
       if(file.remaining<=0){active.delete(file);file.done()}
     }
     if(!active.size){clearInterval(timer);timer=undefined}
   },10);
 });
 const list=items=>({items,nextCursor:null});
 const coverReads=[];
 const guides=['hoi-an','da-lat','son-tra','dai-noi'].map((id,i)=>({
   id,title:['Phố cổ Hội An','Đà Lạt cuối tuần','Khám phá Sơn Trà','Dạo quanh Đại Nội'][i],
   days:2,handle:'mai-an',cover:'/assets/catalog/'+id+'.webp',
 }));
 if(attached)batch.splice(leadingGuide?0:2,0,{...post,id:'guide-post',kind:'trip',body:'Cùng đi Huế nhé!',location:undefined,mediaIds:[],
   trip:{...guides[3],version:2,placeCount:4,costRange:null}});
 if(covers)await p.route('**/assets/catalog/*.webp',async r=>{
   const path=new URL(r.request().url()).pathname;
   const body=await readFile('apps/web/public'+path);
   coverReads.push({path,bytes:body.length});
   await new Promise(done=>setTimeout(done,45));
   await transfer(body.length);
   await r.fulfill({body,contentType:'image/webp'});
 });
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 if(gatedScroll&&path==='/community'&&!r.request().headers().authorization)return r.fulfill({json:list([])});
 if(tapLead){
   if(path==='/stories')return r.fulfill({json:list([{id:'today',author,expiresAt:Date.now()+600000}])});
   if(path==='/stories/today/photo')return r.fulfill({body:img,contentType:'image/webp'});
   if(path==='/community'&&!r.request().headers().authorization)return r.fulfill({json:list([])});
   if(gated&&path.startsWith('/posts/post-one/media/')&&r.request().headers().accept==='application/vnd.tripmate.photo-opening+json'){
     grants++;
     await new Promise(resolve=>setTimeout(resolve,90));
     if(tapLower)await p.evaluate(()=>{window.grantAt=performance.now()});
     if(tapDeny&&(!secondDeny||grants===2))return r.fulfill({status:404,json:{code:'unavailable'}});
     const photo={bytes:img.length,sha256:createHash('sha256').update(img).digest('hex')};
     return r.fulfill({contentType:'application/vnd.tripmate.photo-opening+json',body:JSON.stringify({
       post:batch.find(row=>row.id===post.id),photo,mediaId:path.split('/').at(-1)
     })});
   }
   if(path==='/posts/post-one'){
     detailReads++;
     await new Promise(resolve=>setTimeout(resolve,tapLower?320:90));
     if(tapLower)await p.evaluate(()=>{window.grantAt=performance.now()});
     if(tapDeny)return r.fulfill({status:404,json:{code:'unavailable'}});
     return r.fulfill({json:batch.find(row=>row.id===post.id)});
   }
   if(path==='/posts/post-one/media/one'||(four&&path==='/posts/post-one/media/two'))await tap.promise;
   if(tapSwitch&&path==='/posts/post-one/media/two')await secondSlide.promise;
 }
 if(failedCover&&path==='/posts/post-one/media/one'){
   files.push(path);
   await new Promise(done=>setTimeout(done,60));
   return theme==='dark'?r.fulfill({status:503,json:{code:'unavailable'}}):
     r.fulfill({contentType:'image/webp',body:'invalid'});
 }
 if(reveal&&path.startsWith('/posts/post-one/media/')){
   // Isolate exposure from release on decode, including on a fast machine.
   if(path.endsWith('/one')||(four&&path.endsWith('/two')))await siblingStarted.promise;
   else siblingStarted.resolve();
 }
 await new Promise(ok=>setTimeout(ok,!lead||!path.includes('/media/')?45:late&&path.endsWith('/one')?1400:fast?15:theme==='dark'?45:300));
 if(covers&&!attached&&path==='/guides')return r.fulfill({json:list(guides)});
 if(denied && (path.startsWith('/posts')||path==='/community'))return r.fulfill({status:404,json:{}});
 if(path.includes('/media/')||path.endsWith('/photo')){
 if(path.includes('/media/')){media++;files.push(path)}
 if(bandwidth&&path.includes('/media/')){
   start??=performance.now();
   const body=small&&path==='/posts/post-one/media/one'?small:img;
   await transfer(body.length);
   return r.fulfill({body,contentType:'image/webp'});
 }
 await new Promise(ok=>setTimeout(ok,500));
 const second=burst||covers?'thien-mu':'hoi-an-evening';
 const third=burst||covers?'ha-long':'hoi-an-chua-cau';
 const file=path.endsWith('two')?second:path.endsWith('three')?third:null;
 return r.fulfill({body:file?await readFile('apps/web/public/assets/catalog/'+file+'.webp'):img,contentType:'image/webp'});
 }
 if(path.startsWith('/saved/')){
 if(r.request().method()==='PUT'){saved=!saved;return r.fulfill({json:{ok:true}})}
 return r.fulfill({body:saved?'{"id":"post-one"}':'null',contentType:'application/json'})
 }
 if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list(batch),'/posts/post-one':batch[0],'/profiles/mai-an':{...author,following},'/capabilities':{stories:true,media:true},'/stories':list([{id:'today',author,expiresAt:Date.now()+600000}]),'/posts/post-one/heart':{hearted:true,heartCount:3}})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:4176';
 await p.goto(origin+'/community');
 if(!admission)await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});

 const images=p.locator('.tm-photo-story img'),viewer=p.locator('.tm-detail-photo img');
 const dialog=p.locator('.tm-detail-discussion'),field=dialog.locator('textarea');
 const btn=name=>p.locator("dialog").getByRole('button',{name,exact:true});
 const ready=()=>p.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth>0);
 if(burst){
   const grids=p.locator('.tm-photo-story');
   await grids.nth(stacked?1:9).waitFor({state:'attached'});
   const first=grids.first().locator('img');
   if(admission){
     const visible=await grids.first().evaluate(grid=>grid.getBoundingClientRect().top<innerHeight);
     if(stalled&&theme==='light'){
       assert(!visible);
       await p.waitForTimeout(550);
       assert.equal(await p.evaluate(()=>window.hints.length),0);
       await p.evaluate(()=>window.releaseGrids.splice(0).forEach(notify=>notify()));
       await grids.first().scrollIntoViewIfNeeded();
       await first.nth(4).waitFor({state:'attached'});
       console.log('PASS initially offscreen',engine.name(),variant);
     }else{
       assert(visible);
       await p.waitForFunction(()=>window.events[0]&&window.hints.length===5);
       const result=await p.evaluate(()=>({
         fetch:Math.round(window.hints[0][2]-window.gridAt),
         frame:Math.round(window.events[0]-window.gridAt),
         ids:window.hints.map(([id])=>id)
       }));
       assert.equal(new Set(result.ids).size,5);
       assert.equal(result.ids[0],'one');
       assert.equal(files.length,5);
       console.log('ADMIT',engine.name(),theme,variant,stalled?'held':'native',result.fetch,result.frame);
     }
     assert.deepEqual(errors,[]);
     return;
   }
   if(stacked){
     await p.waitForFunction(()=>window.hints.length>0);
     const tops=await grids.evaluateAll(rows=>rows.slice(0,2).map(row=>Math.round(row.getBoundingClientRect().top)));
     await p.waitForTimeout(500);
     const initial=await p.evaluate(()=>window.hints.length);
     const next=grids.nth(1);
     assert(tops[1]<844);
     const lower=next.locator('a').nth(four?2:1);
     const edge=await lower.evaluate(el=>el.getBoundingClientRect().top-innerHeight);
     assert(edge>96);
     console.log(engine.name(),theme,tops,initial);
     assert.equal(initial,variant==='before'?count+1:four?3:2);
     if(process.argv.includes('--early-scroll')){
       const delay=await p.evaluate(async({edge,count})=>{
         const begin=performance.now();
         window.scrollBy({top:edge-72,behavior:'instant'});
         while(window.hints.filter(h=>h[3]==='post-1').length<count&&performance.now()-begin<800)
           await new Promise(requestAnimationFrame);
         return Math.round(performance.now()-begin);
       },{edge,count});
       console.log('Approach',delay);
       assert(delay<800);
       assert.equal(await p.evaluate(()=>window.events[0]),undefined);
     }
     if(captureLead&&engine===chromium&&theme==='dark'){
       await p.waitForFunction(()=>performance.now()-window.hints[0][2]>=2100);
       await p.screenshot({path:'.local/launch/v4-stacked-'+variant+'.png'});
     }
     await p.waitForFunction(()=>window.events[0]);
     const frame=await p.evaluate(()=>Math.round(window.events[0]-window.hints[0][2]));
     console.log('Visible cover',frame);
     await next.locator('img').nth(count-1).waitFor({state:'attached'});
     await next.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
     await next.evaluate(async el=>Promise.all([...el.querySelectorAll('img')].map(image=>image.decode())));
     assert.equal(files.filter(path=>path.startsWith('/posts/post-1/media/')).length,count);
     assert.deepEqual(errors,[]);
     assert.equal(new Set(files).size,files.length);
     return;
   }
   if(lead){
     if(!leadingGuide)await p.waitForFunction(()=>window.hints.length>0);
     if(tapLead){
       const links=grids.first().locator('a');
       const y=await links.nth(four?2:1).evaluate(el=>el.getBoundingClientRect().top+el.clientHeight/2);
       assert(slowNetwork?y<844:y>=844);
       await p.evaluate(()=>{
         document.addEventListener('click',()=>{window.tapAt=performance.now()},{capture:true,once:true});
         document.addEventListener('load',e=>{
           if(e.target.matches?.('.tm-detail-photo img'))e.target.decode().then(()=>requestAnimationFrame(()=>{
             window.shown??=Math.round(performance.now()-window.tapAt);
           })).catch(()=>{});
         },true);
       });
       if(gated){
         const top=await links.nth(four?2:1).evaluate(el=>el.getBoundingClientRect().top);
         assert(top>0);
         await p.waitForFunction(n=>window.hints.length>=n,variant==='before'?count:four?2:1);
       }
       assert.equal(await p.evaluate(()=>window.hints.length),gated&&variant==='before'?count:four?2:1);
       if(tapLower){
         const lower=links.nth(four?2:1);
         const hit=await lower.evaluate((el,visible)=>{
           window.touches=[];
           for(const name of ['pointerdown','pointerup','touchend','mousedown','focusin','mouseup','click']){
             document.addEventListener(name,e=>window.touches.push(name+'-'+e.target.tagName),true);
           }
           const rect=el.getBoundingClientRect();
           if(!visible)window.scrollBy({top:rect.top-innerHeight+rect.height*.47,behavior:'instant'});
           const {x,y,width}=el.getBoundingClientRect();
           const point={x:x+width/2,y:y+14};
           return {...point,ok:el.contains(document.elementFromPoint(point.x,point.y))};
         },slowNetwork);
         assert(hit.ok,JSON.stringify(hit));
         await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
         assert(await lower.evaluate((el,pt)=>el.contains(document.elementFromPoint(pt.x,pt.y)),hit));
         await p.touchscreen.tap(hit.x,hit.y);
         if(smallCover)tap.resolve();
         if(!gated&&!smallCover&&variant==='before'){
           await p.waitForTimeout(450);
           const state=await p.evaluate(()=>({path:location.pathname,events:window.touches,click:!!window.tapAt}));
           console.log('TOUCH',engine.name(),theme,JSON.stringify(state));
           if(!state.click){
             if(captureLead)await p.screenshot({path:'.local/launch/v4-lower-tap-'+variant+'.png'});
             assert.equal(state.path,'/community');
             assert.equal(detailReads,0);
             tap.resolve();
             return;
           }
         }
         await p.waitForURL('**/posts/post-one',{timeout:3000});
         if(tapDeny){
           const original=p.locator('.tm-photo-story a[href="/posts/post-one"]');
           await original.first().waitFor({state:'detached'});
           assert.equal(await p.evaluate(()=>window.shown),undefined);
           assert.equal(await viewer.count(),0);
           tap.resolve();
           await p.goBack();
           await p.waitForURL('**/community');
           assert.equal(await original.count(),0);
           if(slowNetwork)await p.waitForLoadState('networkidle');
         }else{
           if(smallCover&&captureLead&&engine===chromium&&theme==='dark'){
             await p.waitForFunction(()=>performance.now()-window.tapAt>=1500);
             await p.screenshot({path:'.local/launch/v4-small-cover-'+variant+'.png'});
           }
           await p.waitForFunction(()=>window.shown>0);
           const sample=await p.evaluate(()=>({ms:window.shown,grant:Math.round(window.grantAt-window.tapAt),requests:window.hints.filter(h=>h[3]==='post-one').map(([id,priority,t])=>[id,priority,Math.round(t-window.tapAt)])}));
           console.log('LOWER',engine.name(),theme,variant,JSON.stringify(sample));
           if(!smallCover&&captureLead)await p.screenshot({path:'.local/launch/v4-lower-tap-'+variant+'.png'});
           assert(sample.ms>=sample.grant);
           if(smallCover){
             const earlier=sample.requests.filter(([id,,at])=>!['one','two'].includes(id)&&at<sample.ms-100);
             assert.equal(earlier.length,variant==='before'?count-2:0);
           }
           assert.equal(await p.locator('.tm-gallery-nav span').innerText(),(four?3:2)+' / '+count);
           if(variant==='after'){
             const target=sample.requests.find(h=>h[0]===(four?'three':'two'));
             assert.equal(target[1],'high');
             assert(target[2]<sample.grant);
             const earlier=sample.requests.filter(h=>h[2]<sample.grant).map(h=>h[0]);
             assert.deepEqual(gated?[...new Set(earlier)]:earlier,four?['one','two','three']:['one','two']);
           }
           tap.resolve();
           await p.goBack();
           await p.waitForURL('**/community');
           await p.waitForFunction(n=>Object.keys(window.events).length===n,failedCover?count-1:count);
           const albumFiles=files.filter(path=>path.startsWith('/posts/post-one/'));
           assert.equal(albumFiles.length,count);
           assert.equal(new Set(albumFiles).size,count);
         }
         if(gated){
           assert.equal(detailReads,0);
           assert.equal(grants,tapDeny&&!secondDeny?1:2);
         }else assert.equal(detailReads,1);
         assert.deepEqual(errors,[]);
         console.log('PASS lower',engine.name(),theme,variant,tapDeny?'deny':'open');
         return;
       }
       const box=await links.nth(four?1:0).boundingBox();
       if(mountArrow)await p.evaluate(()=>{
         const observer=new MutationObserver(()=>{
           if(!document.querySelector('.tm-detail-photo .tm-gallery-nav button'))return;
           observer.disconnect();
           const e=new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true});
           document.activeElement.dispatchEvent(e);
           window.arrow={focus:document.activeElement.tagName,handled:e.defaultPrevented};
         });
         observer.observe(document.body,{childList:true,subtree:true});
       });
       await p.touchscreen.tap(box.x+box.width/2,Math.min(740,box.y+box.height/2));
       if(!tapSwitch)tap.resolve();
       await p.waitForURL('**/posts/post-one');
       if(tapDeny){
         await p.locator('.tm-photo-story a[href="/posts/post-one"]').first().waitFor({state:'detached'});
         assert.equal(await viewer.count(),0);
         await p.goBack();
         assert.equal(await p.locator('.tm-photo-story a[href="/posts/post-one"]').count(),0);
       }else{
         if(tapSwitch){
           await p.locator('.tm-detail-photo').waitFor();
           if(mountArrow){
             const state=await p.evaluate(()=>window.arrow);
             console.log('ARROW',engine.name(),theme,state);
             assert(state.handled);
           }else if(keyArrow)await p.keyboard.press('ArrowRight');
           else await p.locator('.tm-gallery-nav button').last().click();
           await p.waitForFunction(()=>window.hints.some(([key])=>key==='two'));
           assert.equal(await p.evaluate(()=>window.events[0]),undefined);
           const leadFiles=await p.evaluate(()=>window.hints.filter(h=>h[3]==='post-one').map(h=>h[0]));
           assert.deepEqual(leadFiles,['one','two']);
           secondSlide.resolve();
           await ready();
           tap.resolve();
         }else if(tapBack){
           await p.waitForTimeout(240);
           await p.goBack();
           await p.waitForURL('**/community');
         }else{
           if(captureLead){
             await p.waitForFunction(()=>performance.now()-window.tapAt>1350);
             if(gated)await p.screenshot({path:'.local/launch/v4-gated-lead-'+variant+'.png'});
             else await shot('tap');
           }
           await p.waitForFunction(()=>window.shown>0);
         }
         await p.waitForFunction(n=>Object.keys(window.events).length===n,count);
         const result=await p.evaluate(pair=>({
           viewer:window.shown,cover:Math.round((pair?Math.min(window.events[0],window.events[1]):window.events[0])-window.tapAt),
           starts:window.hints.filter(h=>h[3]==='post-one').map(h=>Math.round(h[2]-window.tapAt))
         }),four);
         console.log('TAP',engine.name(),theme,variant,JSON.stringify(result));
         assert.equal(result.starts.length,count+grants);
         if(!tapBack){
           if(four&&!tapSwitch)assert.equal(await p.locator('.tm-gallery-nav span').innerText(),'2 / 4');
           if(variant==='after'&&!tapSwitch)assert(result.starts[(four?2:1)+grants]>=result.cover-70);
           await p.goBack();
           await p.waitForURL('**/community');
         }
         const target=files.filter(path=>path.startsWith('/posts/post-one/'));
         assert.equal(new Set(target).size,count);
         assert.equal(target.length,count);
         assert.equal(await links.count(),count);
       }
       if(tapDeny)await p.waitForLoadState('networkidle');
       if(gated){
         assert.equal(detailReads,0);
         assert.equal(grants,tapDeny&&!secondDeny?1:2);
       }else assert.equal(detailReads,1);
       assert.deepEqual(errors,[]);
       console.log('PASS tap',engine.name(),theme);
       return;
     }
     if(attached){
       const card=p.locator('.tm-feed .tm-post-guide');
       await card.waitFor({state:'attached'});
       const box=await card.boundingBox();
       const link=card.locator('a').first();
       assert.equal(await link.getAttribute('href'),'/guides/dai-noi?version=2');
       if(leadingGuide){
         // A leading guide may push all the albums below the fold.
         assert(box.y>=0&&box.y<844);
       }else{
         if(atTwo){
           await p.waitForFunction(()=>performance.now()-window.hints[0][2]>=2000);
           const time=await p.evaluate(()=>Math.round(performance.now()-window.hints[0][2]));
           await shot('two');
           console.log('AT TWO',time,await p.evaluate(()=>Math.round(performance.now()-window.hints[0][2])));
         }
         await p.waitForFunction(()=>window.events[0]);
         const firstMs=await p.evaluate(()=>Math.round(window.events[0]-window.hints[0][2]));
         console.log('ATTACHED',engine.name(),theme,variant,'top',box.y,'first',firstMs,'early',coverReads.length);
         assert(box.y>1084);
         if(variant==='after')assert.equal(coverReads.length,0);
         await p.waitForFunction(n=>Object.keys(window.events).length===n,count);
         if(theme==='dark'){
           await link.evaluate(el=>el.focus({preventScroll:true}));
           await card.locator('img[src]').waitFor({state:'attached',timeout:1500});
         }
         await card.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
       }
       await card.locator('img[src]').evaluate(el=>el.decode());
       // Firefox's viewport-relative bounds can differ by 1/65536px after scrolling.
       assert(Math.abs((await card.boundingBox()).height-box.height)<0.001);
       assert.equal(coverReads.length,1);
       console.log('COVER',engine.name(),theme,coverReads[0].path,coverReads[0].bytes);
       assert.equal(coverReads[0].path,'/assets/catalog/dai-noi.webp');
       await p.waitForLoadState('networkidle');
       const final=await card.boundingBox();
       assert(final.y>=0&&final.y+final.height<=844,JSON.stringify(final));
       await shot('attached');
       assert.deepEqual(errors,[]);
       return;
     }
     if(covers){
       const shelf=p.locator('.tm-pocket-guides');
       await shelf.waitFor({state:'attached'});
       const top=await shelf.evaluate(el=>el.getBoundingClientRect().top);
       if(atTwo){
         await p.waitForFunction(()=>performance.now()-window.hints[0][2]>=2000);
         const time=await p.evaluate(()=>Math.round(performance.now()-window.hints[0][2]));
         await shot('two');
         console.log('AT TWO',time,await p.evaluate(()=>Math.round(performance.now()-window.hints[0][2])));
       }
       await p.waitForFunction(()=>window.events[0]);
       const firstMs=await p.evaluate(()=>Math.round(window.events[0]-window.hints[0][2]));
       const early=coverReads.length;
       console.log('COVERS',engine.name(),theme,variant,'top',top,'first',firstMs,'early',early);
       await shot('first');
       await p.waitForFunction(n=>Object.keys(window.events).length===n,count);
       if(variant==='after'&&top>1084)assert.equal(early,0);
       const link=shelf.locator('.tm-guide-teaser').first();
       await link.scrollIntoViewIfNeeded();
       await p.waitForFunction(()=>document.querySelector('.tm-pocket-guides img')?.naturalWidth>0);
       for(const tile of await shelf.locator('.tm-guide-teaser').all()){
         await tile.focus();
         await tile.locator('img[src]').evaluate(el=>el.decode());
       }
       await link.focus();
       await p.waitForTimeout(300);
       await shot('shelf');
       console.log('BYTES',engine.name(),theme,coverReads.reduce((sum,x)=>sum+x.bytes,0));
       assert.equal(coverReads.length,4);
       assert.deepEqual(coverReads.map(x=>x.path).sort(),guides.map(g=>variant==='before'||scale===3||(scale===2&&g.id==='dai-noi')?g.cover:g.cover.replace('.webp','-thumb.webp')).sort());
       await p.waitForLoadState('networkidle');
       assert.deepEqual(errors,[]);
       return;
     }
     if(failedCover){
       await grids.first().locator('a').first().getByText('Chưa tải được ảnh.',{exact:true}).waitFor();
       await p.waitForFunction(n=>Object.keys(window.events).length===n,count-1);
       const lag=await p.evaluate(i=>Math.round(window.hints[i][2]-window.hints[0][2]),four?2:1);
       await p.waitForLoadState('networkidle');
       console.log('FAILURE',engine.name(),theme,variant,lag);
       assert.equal(files.length,count);
       assert.equal(new Set(files).size,count);
       assert.deepEqual(errors,[]);
       if(variant==='after')assert(lag<450);
       return;
     }
     if(slowNetwork&&limited&&!focus){
       const center=await grids.first().locator('a').nth(four?2:1).evaluate(el=>el.getBoundingClientRect().top+el.clientHeight/2);
       assert(center>0&&center<844);
       if(captureLead&&engine===chromium&&theme==='dark'&&count===5){
         await p.waitForFunction(()=>performance.now()-window.hints[0][2]>=2000);
         const stamp=()=>p.evaluate(()=>Math.round(performance.now()-window.hints[0][2]));
         const from=await stamp();
         await p.screenshot({path:'.local/launch/v4-slow-album-'+variant+'.png'});
         console.log('FRAME',from,await stamp(),center);
       }
     }else if(four){
       const links=grids.first().locator('a');
       const centers=await links.evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().top+el.clientHeight/2));
       console.log('ROWS',centers);
       assert(centers[0]<844&&centers[1]<844);
       assert.equal(centers[2]<844,exposed);
       if(captureLead){
         await p.waitForFunction(()=>performance.now()-window.hints[0][2]>=2620);
         const stamp=()=>p.evaluate(()=>Math.round(performance.now()-window.hints[0][2]));
         const from=await stamp();
         await shot('row');
         console.log('FRAME',from,await stamp(),await first.count());
       }
     }else if(captureLead&&!nearby){
       await p.waitForFunction(()=>performance.now()-window.hints[0][2]>=600);
       const elapsed=await p.evaluate(()=>Math.round(performance.now()-window.hints[0][2]));
       await shot('lead-pending');
       const end=await p.evaluate(()=>Math.round(performance.now()-window.hints[0][2]));
       console.log('CAPTURE',elapsed,end);
       assert.equal(await first.first().isVisible(),variant==='after');
     }
     if(reveal){
       const tile=grids.first().locator('a').nth(four?2:1);
       const scroll=gatedScroll||process.argv.includes('--scroll-lead');
       const y=await tile.evaluate((el,{scroll,exposed})=>{
         const middle=el.getBoundingClientRect().top+el.clientHeight/2;
         window.revealAt=performance.now();
         if(scroll)scrollBy(0,exposed?35:middle-innerHeight+80);
         return middle;
       },{scroll,exposed});
       assert.equal(y<844,exposed);
       if(!scroll)await p.setViewportSize(exposed?{width:844,height:390}:{width:390,height:Math.ceil(y+80)});
       if(scroll||!exposed)assert(await tile.evaluate(el=>el.getBoundingClientRect().top+el.clientHeight/2<innerHeight));
       else {
         // A lazy blob URL can be outside the landscape viewport. Check
         // dispatch while rotated, then reveal the same tiles for decode.
         await p.waitForFunction(n=>window.hints.filter(h=>h[3]==='post-one').length>=n,count);
         await p.waitForTimeout(550);
         console.log('LANDSCAPE',engine.name(),theme,await tile.evaluate(el=>({
           top:el.getBoundingClientRect().top,height:innerHeight,decoded:Object.keys(window.events).length,
           sources:el.parentElement.querySelectorAll('img[src]').length,
         })));
         await p.setViewportSize({width:390,height:844});
       }
     }
     if(focus)await grids.first().locator('a').nth(2).focus();
     if(nearby){
       const next=grids.nth(1);
       const initial=await next.evaluate(el=>Math.round(el.getBoundingClientRect().top));
       console.log('EDGE',initial);
       assert(initial>=844);
       await p.waitForFunction(()=>window.hints.some(row=>row[3]==='post-1'));
       const asked=()=>p.evaluate(()=>window.hints.filter(h=>h[3]==='post-1').map(h=>h[0]));
       await p.waitForTimeout(250);
       assert.equal((await asked()).length,variant==='before'?count:four?2:1);
       if(process.argv.includes('--continue-scroll')){
         const time=await next.evaluate(el=>{
           const now=performance.now();
           el.scrollIntoView({block:'start',behavior:'instant'});
           return now;
         });
         await p.waitForFunction(n=>window.hints.filter(h=>h[3]==='post-1').length===n,count);
         const lag=await p.evaluate(now=>Math.round(window.hints.filter(h=>h[3]==='post-1').at(-1)[2]-now),time);
         assert(lag>=0&&lag<300);
         // Let all intercepted transfers finish before browser teardown.
         // Otherwise the browser may hand pending requests back to the dev proxy.
         await p.waitForLoadState('networkidle',{timeout:30000});
         await next.locator('img').nth(count-1).waitFor({state:'attached'});
         await next.locator('img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
         assert.equal(new Set(await asked()).size,count);
         assert.equal(new Set(files).size,files.length);
         assert.equal(await p.evaluate(()=>window.authorizations??0),0);
         assert.deepEqual(errors,[]);
         console.log('PASS approach',engine.name(),theme,lag);
         return;
       }
       if(captureLead){
         await p.waitForFunction(()=>performance.now()-window.hints[0][2]>5500);
         await p.screenshot({path:'.local/launch/v4-nearby-grid-'+variant+'.png'});
       }
     }
     await p.waitForFunction(n=>Object.keys(window.events).length===n,count);
     const result=await p.evaluate(secondRow=>{
       const album=window.hints.filter(([, , ,id])=>id==='post-one');
       const base=album[0][2];
       return {reveal:window.revealAt?Math.round(album[secondRow][2]-window.revealAt):undefined,requests:album.map(([, ,time])=>Math.round(time-base)),display:Object.values(window.events).map(time=>Math.round(time-base))};
     },four?2:1);
     console.log('LEAD',engine.name(),theme,variant,JSON.stringify(result));
     // Focusing a lower tile can scroll the next album into the preload
     // margin. Count the target separately but check every URL for repeats.
     assert.equal(files.filter(path=>path.startsWith('/posts/post-one/')).length,count);
     if(!focus&&!reveal)assert.equal(files.length,count);
     if(nearby){
       await p.waitForFunction(n=>window.hints.filter(h=>h[3]==='post-1').length===n,count);
       const next=await p.evaluate(()=>window.hints.filter(h=>h[3]==='post-1').map(h=>Math.round(h[2]-window.hints[0][2])));
       assert.equal(new Set(files).size,files.length);
       console.log('NEARBY',engine.name(),theme,variant,Math.max(...result.display),JSON.stringify(next));
       assert.equal(next.length,count);
     }
     if(gatedScroll)assert.equal(await p.evaluate(()=>window.authorizations??0),0);
     if(reveal&&variant==='after')assert(result.reveal>=0&&result.reveal<260);
     if(headstart&&!exposed&&!focus&&!reveal&&limited){
       if(four){
         assert(result.requests[1]<80);
         if(variant==='before')assert(result.requests[3]<80);
         else {
           assert(result.requests[2]>=500);
           assert(Math.max(...result.display.slice(0,2))<Math.min(...result.display.slice(2)));
         }
       }else{
         assert(result.requests[1]>= (variant==='before'?150:500));
         assert(result.display[0]<Math.min(...result.display.slice(1)));
       }
     }
     assert.equal(new Set(files).size,files.length);
     assert.deepEqual(errors,[]);
     assert.equal(result.requests.length,count);
     if(slowNetwork&&variant==='after'&&!focus&&!reveal){
       const row=four?2:1;
       if(limited){
         assert(result.requests[row]>=500&&result.requests[row]<950);
         assert(Math.max(...result.display.slice(0,row))<Math.min(...result.display.slice(row)));
       }
       if(fast)assert(result.requests[row]<450);
     }else if(exposed&&!focus&&!reveal)assert(Math.max(...result.requests)<80);
     await p.waitForLoadState('networkidle');
     if(late)assert(Math.max(...result.display.slice(1))<result.display[0]);
     if(focus){
       console.log('FOCUS',files.length);
       assert(result.requests[2]<170);
     }
     if(engine===chromium&&!fast&&!late&&!focus)await shot('lead-complete');
     return;
   }
   if(stalled){
     const visible=await grids.first().evaluate(grid=>grid.getBoundingClientRect().top<innerHeight);
     assert.equal(visible,theme==='dark');
     await p.waitForTimeout(600);
     const count=await p.evaluate(()=>window.hints.length);
     assert.equal(count,visible&&variant==='after'?5:0);
     await p.evaluate(()=>window.releaseGrids.splice(0).forEach(notify=>notify()));
     if(!visible){
       await p.waitForTimeout(250);
       assert.equal(await p.evaluate(()=>window.hints.length),0);
       await grids.first().scrollIntoViewIfNeeded();
     }
     await first.nth(4).waitFor({state:'attached'});
     const keys=await p.evaluate(()=>window.hints.map(([id])=>id));
     assert.equal(new Set(keys.slice(0,5)).size,5);
     if(visible)assert.equal(keys.length,5);
     assert.deepEqual(errors,[]);
     console.log('PASS',engine.name(),theme,variant,'requests before observer',count,'after',keys.length);
     return;
   }
   if(bandwidth){
     if(priority){
       const lead=grids.first().locator('a').first().locator('img');
       await lead.evaluate(async img=>{await img.decode();await new Promise(requestAnimationFrame)});
       const elapsed=Math.round(performance.now()-start);
       await first.nth(4).waitFor({state:'attached'});
       const all=Math.round(performance.now()-start);
       const hints=await p.evaluate(()=>window.hints);
       console.log('PRIORITY',engine.name(),theme,elapsed,all,JSON.stringify(hints),native);
       assert.equal(hints.length,5);
       if(variant==='after')assert.deepEqual(await first.evaluateAll(images=>images.map(img=>img.loading)),
         ['eager','lazy','lazy','lazy','lazy']);
       for(const [id,hint] of hints)assert.equal(hint,variant==='before'?'auto':id==='one'?'high':'low');
       if(engine===chromium&&variant==='after'){
         assert.equal(native.filter(x=>x==='High').length,1);
         assert.equal(native.filter(x=>x==='Low').length,4);
       }
       await grids.nth(1).evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
       await grids.nth(1).locator('img').nth(4).waitFor({state:'attached'});
       const next=await p.evaluate(()=>window.hints.slice(5,10));
       assert.equal(next.length,5);
       assert(await grids.nth(1).locator('img').evaluateAll(images=>images.every(img=>img.loading==='lazy')));
       assert(next.every(([,hint])=>hint==='auto'));
       await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
       await p.waitForLoadState('networkidle');
       assert.equal(new Set(files).size,files.length);
       assert.deepEqual(errors,[]);
       return;
     }
     await first.first().evaluate(async img=>{await img.decode();await new Promise(requestAnimationFrame)});
     const ms=Math.round(performance.now()-start);
     await p.waitForLoadState('networkidle');
     const idle=files.length;
     const bounds=await grids.evaluateAll(els=>els.slice(0,3).map(el=>Math.round(el.getBoundingClientRect().top)));
     const near=bounds.filter(y=>y<844).length;
     console.log('BANDWIDTH',engine.name(),theme,{ms,idle,bytes:idle*img.length,bounds});
     assert(bounds[0]<844 && bounds[1]>844);
     if(variant==='after')assert.equal(idle,5*near);
     else assert.equal(idle,10);
     // Reveal the same second grid with and without a scroll event.
     if(theme==='light')await p.setViewportSize({width:390,height:1400});
     else await p.evaluate(()=>window.scrollBy({top:120,behavior:'instant'}));
     await grids.nth(1).locator('img').nth(4).waitFor({state:'attached'});
     await p.waitForLoadState('networkidle');
     assert.equal(new Set(files).size,files.length);
     assert.equal(files.length,10);
     assert.deepEqual(errors,[]);
     return;
   }
   await first.nth(4).waitFor({state:'attached'});
   await p.waitForTimeout(400);
   const initial=media;
   const jump=async i=>{
     await grids.nth(i).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     const before=await grids.nth(i).boundingBox();
     await grids.nth(i).locator('img').nth(4).waitFor({state:'attached'});
     const after=await grids.nth(i).boundingBox();
     assert(Math.abs(before.height-after.height)<2);
   };
   if(fling){
     // Traverse the same distance in the same time regardless of frame rate.
     await grids.evaluateAll(async nodes=>{
       const start=performance.now(), from=window.scrollY;
       const last=nodes[9].getBoundingClientRect();
       const distance=last.top+(last.height-innerHeight)/2;
       let fraction=0;
       while(fraction<1){
         await new Promise(resolve=>requestAnimationFrame(resolve));
         fraction=Math.min(1,(performance.now()-start)/500);
         window.scrollTo({top:from+distance*fraction,behavior:'instant'});
       }
     });
     await grids.nth(9).locator('img').nth(4).waitFor({state:'attached'});
     await p.waitForLoadState('networkidle');
     const stopped=media;
     const target=grids.nth(9).locator('img').nth(3);
     const source=await target.getAttribute('src');
     const actions=grids.nth(4).getByRole('link');
     await actions.first().evaluate(el=>el.focus({preventScroll:true}));
     await grids.nth(4).locator('img').nth(4).waitFor({state:'attached'});
     await jump(0);await jump(9);
     assert.equal(await target.getAttribute('src'),source);
     assert.equal(new Set(files).size,files.length);
     console.log('FLING',engine.name(),theme,{initial,stopped,withFocus:media});
     if(variant==='after'){
       assert(initial<=10);
       assert(stopped<=20);
       assert.equal(media,stopped+5);
       // An album that stays on screen through a continuous scroll must not
       // be starved while waiting for the user's finger to stop moving.
       const started=Date.now();
       let requestMs;
       p.on('request',req=>{
         if(req.url().includes('/posts/post-6/media/'))requestMs??=Date.now()-started;
       });
       await grids.nth(6).evaluate(async el=>{
         const start=performance.now();
         const top=window.scrollY+el.getBoundingClientRect().top-innerHeight+20;
         while(performance.now()-start<550){
           window.scrollTo({top:top+2.1*(performance.now()-start),behavior:'instant'});
           await new Promise(resolve=>requestAnimationFrame(resolve));
         }
       });
       console.log('STEADY',engine.name(),requestMs);
       assert(requestMs!==undefined && requestMs<550);
       await grids.nth(6).locator('img').nth(4).waitFor({state:'attached'});
       await p.waitForLoadState('networkidle');
     }
     assert.deepEqual(errors,[]);
     return;
   }
   await jump(9);
   const jumped=media;
   await jump(0);
   await p.waitForTimeout(300);
   if(variant==='after')assert.equal(media,jumped,'returning should not load the row behind the reader');
   const url=await first.first().getAttribute('src');
   await first.first().click();await ready();
   assert.equal(await viewer.getAttribute('src'),url);
   assert.equal(files.filter(path=>path==='/posts/post-one/media/one').length,1);
   console.log(engine.name(),theme,{initial,jumped,detail:media});
   if(variant==='before')assert.equal(initial,50);
   else {assert(initial<=10);assert(jumped<=20);assert.equal(media,jumped)}
   assert.deepEqual(errors,[]);
   return;
 }
 await images.nth(2).waitFor();await p.evaluate(()=>document.fonts.ready);
 await p.waitForTimeout(400);await shot('feed');
 const initial=media,report={browser:b.version(),theme,errors,matrix:[]};

 await images.nth(1).evaluate(el=>el.scrollIntoView({block:'center'}));
 await p.waitForTimeout(180);
 report.before=await p.evaluate(()=>scrollY);
 await images.nth(1).tap();await ready();
 const pageNo=()=>p.locator('.tm-gallery-nav span').innerText();
 assert.equal(await pageNo(),'2 / 3');
 const cdp=engine===chromium?await p.context().newCDPSession(p):null;
 report.input=cdp?'CDP Input.dispatchTouchEvent':'DOM touch lists';
 const swipe=async(dx,dy,cancel=false)=>{
  const grid=p.locator('.tm-detail-photo .tm-media-grid');
  const rect=await grid.boundingBox();
  const x=rect.x+rect.width/2-dx/2,y=rect.y+rect.height/2-dy/2;
  if(cdp){
   const fire=(type,t)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:t==null?[]:[{x:x+t*dx,y:y+t*dy,id:0}]});
   await fire('touchStart',0);
   for(let i=1;i<=6;i++)await fire('touchMove',i/6);
   await fire(cancel?'touchCancel':'touchEnd');
  }else{
   await grid.evaluate((el,{x,y,dx,dy,cancel})=>{
    const send=(type,point,end=false)=>{
     const event=new Event(type,{bubbles:true,cancelable:true});
     Object.assign(event,{touches:end?[]:[point],changedTouches:[point]});
     el.dispatchEvent(event);
    };
    send('touchstart',{clientX:x,clientY:y,identifier:0});
    const last={clientX:x+dx,clientY:y+dy,identifier:0};
    send('touchmove',last);
    send(cancel?'touchcancel':'touchend',last,true);
   },{x,y,dx,dy,cancel});
  }
  await p.waitForTimeout(130);return pageNo();
 };
 report.swipes=[];
 for(const args of [[-115,0],[115,0],[30,0],[-100,120],[-100,0,true]])report.swipes.push(await swipe(...args));
 if(await pageNo()!=='2 / 3')await btn('Ảnh trước').click();
 await ready();
 for(const [width,height] of [[320,568],[390,844],[568,320],[667,375],[768,390],[844,390],[1024,768],[1440,900],[2560,1080]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(200);
  const row=await viewer.evaluate(el=>{
   const r=el.getBoundingClientRect(),dlg=el.closest('dialog'),nav=dlg.querySelector('.tm-gallery-nav');
   const counter=nav.querySelector('span').getBoundingClientRect();
   const collision=[...nav.querySelectorAll('button')].some(n=>{
    const b=n.getBoundingClientRect();
    return b.left<counter.right && b.right>counter.left && b.bottom>counter.top && b.top<counter.bottom;
   });
   const hit=n=>{const b=n.getBoundingClientRect();return n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))};
   const bounds=nav.getBoundingClientRect();
   const captions=[...dlg.querySelectorAll('.tm-photo-context > :not(.tm-gallery-nav),.tm-dialog-header button,.tm-post-step button')];
   const covered=captions.filter(node=>{
     const b=node.getBoundingClientRect();
     return b.width && b.height && b.left<bounds.right && b.right>bounds.left && b.top<bounds.bottom && b.bottom>bounds.top;
   }).map(node=>node.className||node.tagName);
   return {covered,width:innerWidth,height:innerHeight,collision,shown:Math.round(Math.min(r.height,r.width*el.naturalHeight/el.naturalWidth)),fit:getComputedStyle(el).objectFit,
   overflow:dlg.scrollWidth-dlg.clientWidth,visible:[...dlg.querySelectorAll('.tm-dialog-header button:last-child,.tm-gallery-nav button,.tm-thread-pull')].every(hit),
   overlap:Math.max(0,...[...nav.children].map(el=>{
    const a=el.getBoundingClientRect();
    return Math.min(r.right-a.left,a.right-r.left,r.bottom-a.top,a.bottom-r.top);
   })),bottom:r.bottom};
  });
  report.matrix.push(row);
  if(row.overlap>1){
   // The current viewer overlays controls. A single tap must remove them
   // all, leaving the whole, uncropped image, and a second tap restore them.
   const tap=()=>viewer.tap({position:{x:width*.46,y:height*.42}});
   await tap();
   row.unobstructed=await viewer.evaluate(el=>{
     const dlg=el.closest('dialog');
     return el.closest('.tm-detail-photo').dataset.quiet==='true' &&
       [...dlg.querySelectorAll('.tm-gallery-nav,.tm-dialog-header,.tm-photo-context,.tm-post-step')].every(n=>getComputedStyle(n).visibility==='hidden');
   });
   await tap();
   row.returned=await p.locator('.tm-gallery-nav').isVisible();
  }
  if([320,390,568,844,1440].includes(width))await shot('view-'+width);
  if(width===568 && variant==='after'){
   await btn('Ảnh tiếp theo').tap();await ready();
   assert.equal(await pageNo(),'3 / 3');
   await shot('wide');
   await btn('Ảnh trước').tap();await ready();
   assert.equal(await pageNo(),'2 / 3');
  }
 }
 await p.setViewportSize({width:390,height:844});
 const discussions=p.locator('dialog .tm-thread-pull:visible');
 const returnToPhoto=p.locator('dialog .tm-thread-collapse:visible');
 await discussions.tap();await field.fill('Hẹn ở Chùa Cầu nhé.');
 await returnToPhoto.focus();await p.keyboard.press('ArrowRight');
 await returnToPhoto.tap();await ready();
 report.afterHiddenArrow=await pageNo();
 await p.keyboard.press('Escape');await p.waitForURL('**/community');await p.waitForTimeout(300);
 report.restored=await p.evaluate(()=>scrollY);
 await p.locator('.tm-feed [aria-label="Thảo luận"]').first().tap();
 await field.waitFor();report.draft=await field.inputValue();
 await returnToPhoto.tap();await ready();
 report.reopen=await pageNo();
 report.extra=media-initial;
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.swipes,report.afterHiddenArrow,report.reopen,report.before,report.restored,report.extra);
 if(variant==='after'){
  assert.deepEqual(report.swipes,['3 / 3','2 / 3','2 / 3','2 / 3','2 / 3']);
  assert.equal(report.afterHiddenArrow,'2 / 3');assert.equal(report.reopen,'2 / 3');
  assert.equal(report.draft,'Hẹn ở Chùa Cầu nhé.');assert(Math.abs(report.before-report.restored)<2);
  assert.equal(report.extra,0);assert.deepEqual(errors,[]);
  for(const r of report.matrix)assert(!r.collision&&(r.height>512||r.shown>=r.height-60)&&r.overflow<=1&&r.visible&&r.fit==='contain'&&r.bottom<=r.height+1&&!r.covered.length&&(r.overlap<=1||(r.unobstructed&&r.returned)),JSON.stringify(r));
 }
}finally{await b.close()}
}
try{
 await srv.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:process.argv.includes('--webkit')?[webkit]:process.argv.includes('--firefox')?[firefox]:[chromium]))
 for(const theme of (process.argv.includes('--all')||process.argv.includes('--both')?['dark','light']:['dark']))await run(engine,theme)
}finally{await srv.close()}
