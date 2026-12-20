import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const authorTiming=process.argv.includes('--author-timing');
const restricted=process.argv.includes('--restricted');
const replaced=restricted&&process.argv.includes('--replaced');
const backDuringReplacement=replaced&&process.argv.includes('--back-during-replacement');
const bodyTiming=restricted&&process.argv.includes('--body-timing');
const hashTiming=bodyTiming||restricted&&process.argv.includes('--hash-timing');
const decodeTrial=hashTiming||restricted&&process.argv.includes('--decode');
const insert=restricted&&process.argv.includes('--insert');
const closeInsert=insert&&process.argv.includes('--close-insert');
const transferTiming=restricted&&process.argv.includes('--transfer-timing');
const failedTransfer=restricted&&process.argv.includes('--failed-transfer');
const refuseRetry=failedTransfer&&process.argv.includes('--refuse-retry');
const early=failedTransfer||transferTiming||insert||restricted&&process.argv.includes('--early');
const revokeEarly=early&&process.argv.includes('--revoke');
const opening=process.argv.includes('--opening');
const creation=process.argv.includes('--create-recovery');
import {changeVisibility} from './page-transition.mjs';
const lateStop=process.argv.includes('--late-stop');
const recheck=lateStop||process.argv.includes('--resume-stop');
const switchStop=process.argv.includes('--switch-stop');
const recovering=switchStop||recheck||process.argv.includes('--stop-recovery');
const loop=creation||recovering||process.argv.includes('--place-loop');
const busy=process.argv.includes('--busy-thread');
const overlap=busy||process.argv.includes('--overlap');
const resume=overlap||loop||process.argv.includes('--resume-thread');
const retryDenial=process.argv.includes('--retry-denial');
const retryTile=retryDenial||process.argv.includes('--retry-tile');
const quick=process.argv.includes('--quick-return');
const mobileRecovery=failedTransfer&&process.argv.includes('--mobile');
const port=mobileRecovery?4199:lateStop?4184:4198;
const srv=await createServer({root:'apps/web',cacheDir:mobileRecovery?'node_modules/.vite-recover-mobile':lateStop?'node_modules/.vite-late-stop':undefined,plugins:(switchStop||retryTile||recheck||authorTiming||busy||early||decodeTrial||replaced)&&variant==='before'?[{
 name:'thread-baseline',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(failedTransfer){
     if(['lib/postOpen.ts','lib/visiblePhoto.ts','components/tripmate/PrivatePhoto.tsx'].includes(file))
       return execFileSync('git',['show','9f2b1f3:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(transferTiming){
     if(file==='lib/postOpen.ts')return execFileSync('git',['show','d32cb03:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   // Historical photo readers consume the grant as a Blob.
   if((early||replaced||hashTiming)&&file==='lib/api.ts')
     return execFileSync('git',['show','e93bd4a:src/apps/web/src/'+file],{encoding:'utf8'});
   if(switchStop){
     if(['lib/api.ts','features/journey.ts'].includes(file))
       return execFileSync('git',['show','037f2a6:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(retryTile){
     if(file==='components/tripmate/PrivatePhoto.tsx')return execFileSync('git',['show','929857b:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
    // Keep the route compatible with the historical postOpen exports.
    if((replaced||insert||early)&&['App.tsx','features/Community.tsx'].includes(file))
      return execFileSync('git',['show','5146dc1:src/apps/web/src/'+file],{encoding:'utf8'});
   if(recheck){
     if(file==='features/AddPlaceToTrip.tsx')return execFileSync('git',['show','c3fcdd4:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(authorTiming){
     if(file==='features/PostCard.tsx')return execFileSync('git',['show','fab04ea:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(replaced){
     if(['lib/postOpen.ts','lib/visiblePhoto.ts','components/tripmate/PrivatePhoto.tsx'].includes(file))
       return execFileSync('git',['show','f448c1f:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(insert){
     if(['lib/visiblePhoto.ts','lib/postOpen.ts'].includes(file))
       return execFileSync('git',['show','318caa5:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(bodyTiming){
     if(['lib/postOpen.ts','components/tripmate/PrivatePhoto.tsx'].includes(file))
       return execFileSync('git',['show','e93bd4a:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(hashTiming){
     if(['lib/postOpen.ts','components/tripmate/PrivatePhoto.tsx'].includes(file))
       return execFileSync('git',['show','0d55ea5:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(decodeTrial){
     if(file==='components/tripmate/PrivatePhoto.tsx')
       return execFileSync('git',['show','1e8e0e0:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(early){
     if(['lib/postOpen.ts','lib/visiblePhoto.ts','components/tripmate/PrivatePhoto.tsx'].includes(file))
       return execFileSync('git',['show','18e3c51:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(['features/Community.tsx','lib/postReading.ts','lib/api.ts'].includes(file))
     return execFileSync('git',['show','4823e67:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,proxy:{'/v1':{bypass:()=>false}}}});
async function run(engine,theme){
const out=quick&&process.argv.includes('--local')?'.local/launch/quick-return/'+variant+'/'+engine.name()+'-'+theme:retryTile?'.local/launch':recheck?'.local/launch/v4-resume-stop/'+variant+'/'+engine.name()+'-'+theme:authorTiming||restricted?'.local/launch':busy?'.local/launch/busy-thread/'+variant+'/'+engine.name()+'-'+theme+(process.argv.includes('--mobile')?'-mobile':''):creation?'.local/launch/create/'+engine.name()+'-'+theme:recovering?'.local/launch/recovery/'+engine.name()+'-'+theme:overlap?'.local/launch/overlap/'+variant+'/'+engine.name()+'-'+theme:'../docs/refinement/'+(loop?'place-loop':resume?'thread-return':process.argv.includes('--regression')?'quick-return/regression':quick?'quick-return':opening?'opening':'preview')+'/'+variant+'/'+engine.name()+'-'+theme+(resume&&process.argv.includes('--mobile')?'-mobile':'');
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:1536,height:694},colorScheme:theme});
 p.setDefaultTimeout(30000);
 // Keep the independent Story transfer pending through the post denial.
 const portrait=Promise.withResolvers();
 let portraitReads=0;
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 let delay=45,threads=0,longThread=false;
 let saved=false,following=false,media=0,denied=false;
 const author={handle:'mai-an',displayName:'Mai An'};
 const post={canDelete:false,id:'post-one',kind:'photo',author,body:'Một buổi chiều ở Hội An. '+ 'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ dành thời gian ghé mấy tiệm nhỏ bên đường. '.repeat(4),location:'Phố cổ Hội An',visibility:restricted?'followers':'public',mediaIds:['one','two','three'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 if(retryTile)post.mediaIds=['one'];
 const list=items=>({items,nextCursor:null});
 const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp',photoCredit:{url:'https://commons.wikimedia.org/',author:'Christophe95',license:'CC BY-SA 4.0'}};
 const trip={id:'demo',title:'Ghé Hội An',destination:'Hội An',state:'OPEN',timezone:'Asia/Ho_Chi_Minh',revision:1,startDate:'2026-12-30',endDate:'2027-01-03'};
 const entry={id:trip.id,available:true,role:'OWNER',trip};
 const activities=[];
 const attempts=[],checks=[];
 const companion=!recheck&&recovering&&theme==='light';
 if(companion)entry.role='COMPANION';
 let hold, requests=0;
 let tripReads=0;
 const restored=Promise.withResolvers();
 const confirmed=Promise.withResolvers();
 let returning=0,lateDenial=false,arrival=0;
 const starts=[];
 const openingType='application/vnd.tripmate.photo-opening+json';
 let releaseFile,files=0,grantEnd=0,retryStart=0;
 const lateGrant=Promise.withResolvers();
 const replacing=Promise.withResolvers();
 let checksOfTile=0,changed=false;
 const source=restricted?await readFile('apps/web/public/assets/catalog/da-lat.webp'):null;
 const reads=[];
 let measure=false;
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 if(revokeEarly&&path==='/stories/today/photo'){
   portraitReads++;
   await portrait.promise;
   return r.fulfill({body:img,contentType:'image/webp'});
 }
 if(authorTiming&&measure&&['/account','/profiles/mai-an','/posts/post-one'].includes(path)){
   reads.push(path);
   await new Promise(done=>setTimeout(done,180));
   if(path==='/account'&&post.canDelete)return r.fulfill({json:{profile:author}});
 }
 if(restricted&&r.request().headers().accept===openingType){
   checksOfTile++;
   if(closeInsert)await lateGrant.promise;
   await new Promise(ok=>setTimeout(ok,280));
   grantEnd=performance.now();
   if(refuseRetry&&theme==='light'&&checksOfTile===2)return r.fulfill({status:404,json:{code:'unavailable'}});
   if(denied||(revokeEarly&&checksOfTile===2))return r.fulfill({status:404,json:{code:'unavailable'}});
   return r.fulfill({contentType:openingType,body:JSON.stringify({
     post:{...post,canDelete:false},mediaId:'two',
     photo:replaced&&changed?{bytes:img.length,sha256:createHash('sha256').update(img).digest('hex')}:{bytes:source.length,sha256:changed?'0'.repeat(64):createHash('sha256').update(source).digest('hex')},
   })});
 }
 if(backDuringReplacement&&changed&&path==='/posts/post-one/media/two'){
   media++;
   replacing.resolve();
   await lateGrant.promise;
   if(theme==='dark'){
     denied=true;
     return r.fulfill({status:404,json:{code:'unavailable'}});
   }
   return r.fulfill({body:img,contentType:'image/webp'});
 }
 if(revokeEarly&&denied&&path.startsWith('/posts/'))return r.fulfill({status:404,json:{code:'unavailable'}});
 if(restricted&&denied&&path.startsWith('/posts/')){
   const file=path.endsWith('/media/two');
   const refuse=file===(theme==='dark');
   await new Promise(ok=>setTimeout(ok,refuse?400:50));
   if(refuse)return r.fulfill({status:404,json:{code:'unavailable'}});
   return file?r.fulfill({body:img,contentType:'image/webp'}):r.fulfill({json:post});
 }
 if(restricted&&path==='/posts/post-one')await new Promise(ok=>setTimeout(ok,320));
 const denyThread=busy&&theme==='light';
 if(lateDenial&&denyThread&&path.endsWith('/comments')){
   threads++;
   await new Promise(done=>setTimeout(done,220));
   return r.fulfill({status:404,json:{code:'unavailable'}});
 }
 if(lateDenial&&!denyThread&&path==='/posts/post-one'){
   await new Promise(done=>setTimeout(done,800));
   return r.fulfill({status:404,json:{}});
 }
 if(returning&&(path==='/posts/post-one'||path.endsWith('/comments'))){
   starts.push({kind:path.endsWith('/comments')?'comments':'post',ms:Date.now()-returning});
   await new Promise(done=>setTimeout(done,path.endsWith('/comments')?255:455));
 }
 if(quick&&path==='/posts/post-one'){
   requests++;
   const status=await new Promise(resolve=>{hold=resolve});
   return r.fulfill({status,json:status===200?post:{}}).catch(()=>{});
 }
 await new Promise(ok=>setTimeout(ok,delay));
 if(loop){
   if(creation){
     const routePost={...post,placeIds:['hoi-an','thien-mu']};
     if(path==='/places')return r.fulfill({json:list([place,{...place,id:'thien-mu',destination:'Huế',name:'Chùa Thiên Mụ',photo:'/assets/catalog/thien-mu.webp'}])});
     if(path==='/community')return r.fulfill({json:list([routePost])});
     if(path==='/posts/post-one')return r.fulfill({json:routePost});
   }
   if(path==='/places')return r.fulfill({json:list([place])});
   if(path==='/places/hoi-an')return r.fulfill({json:place});
   if(creation&&path==='/trips'&&r.request().method()==='POST'){
     attempts.push(r.request().postDataJSON());
     if(attempts.length===1)return r.abort('failed');
     return r.fulfill({json:{id:'demo'}});
   }

   if(recheck&&path==='/trips'&&++tripReads>1){
     if(lateStop)return r.fulfill({json:list([{...entry,trip:{...trip,revision:2}}])});
     await restored.promise;
     if(process.argv.includes('--keep-stop'))return r.fulfill({json:list([{...entry,trip:{...trip,revision:2}}])});
     if(process.argv.includes('--mode-stop'))return r.fulfill({json:list([{...entry,trip:{...trip,startDate:null,endDate:null,revision:2}}])});
     if(process.argv.includes('--role-stop'))return r.fulfill({json:list([{...entry,role:'COMPANION'}])});
     return r.fulfill({json:list([{...entry,id:'next',trip:{...trip,id:'next',title:'Chuyến khác'}}])});
   }
   if(path==='/trips')return r.fulfill({json:list([entry])});
   if(path==='/trips/demo')return r.fulfill({json:{...entry,activities}});
   if(recovering&&path.startsWith('/operations/')){
     const id=path.split('/').pop();
     checks.push(id);
     if(switchStop)return r.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     if(lateStop)return r.fulfill({json:{status:'confirmed',operationId:id,revision:2}});
     if(checks.length===1)return r.fulfill({status:503,json:{}});
     if(checks.length===2)return r.fulfill({json:{status:'pending',operationId:id}});
     if(id===attempts[0].operationId)return r.fulfill({json:{status:'confirmed',operationId:id,revision:2}});
     return r.fulfill({status:404,json:{}});
   }
   if(path==='/trips/demo/apply'){
     const write=r.request().postDataJSON();
     if(recovering){
       attempts.push(write);
       if(lateStop){
         await confirmed.promise;
         return r.fulfill({json:{status:'confirmed',operationId:write.operationId,revision:2}});
       }
       assert.equal(write.action,companion?'suggest':'save-stop');
       if(attempts.length===1){
         trip.revision=2;
         return r.abort('failed');
       }
       if(attempts.length===2)return r.abort('failed');
       assert.deepEqual(write,attempts[1]);
       return r.fulfill({json:{status:'confirmed',operationId:write.operationId,revision:3}});
     }
     assert.equal(write.fields.placeId,'hoi-an');
     activities.push({...write.fields,id:write.stopId});
     return r.fulfill({json:{status:'confirmed',operationId:write.operationId,revision:2}});
   }
 }
 if(resume&&path.endsWith('/comments')){
   threads++;
   if(busy){
     const q=new URL(r.request().url()).searchParams;
     const offset=Number(q.get('cursor'));
     const restoredPages=Number(q.get('restore'));
     const end=Math.min(37+arrival,offset+20*(1+restoredPages));
     const items=Array.from({length:end-offset},(_,i)=>{
       const index=i+offset-arrival;
       return {id:'r'+index,author,body:'Mình sẽ đợi mọi người bên bờ sông. '+index,placeIds:[],createdAt:post.createdAt-index};
     });
     return r.fulfill({json:{items,nextCursor:end<37+arrival?String(end):null,restoredPages}});
   }
   const next=new URL(r.request().url()).searchParams.has('cursor');
   const rows=Array.from({length:20},(_,i)=>({
      id:'r'+(i+(next?20:0)),author,body:'Gặp nhau ở bến thuyền nhé. Mình sẽ đến sớm gần Chùa Cầu. '+(i+(next?20:0)),placeIds:loop&&i===6&&next?['hoi-an']:[],createdAt:post.createdAt+i
   }));
   if(threads>=3&&!next)rows.unshift({...rows[0],id:'fresh',body:'Mình vừa tới!'});
   return r.fulfill({json:{items:rows,nextCursor:next?null:'next'}});
 }
 if(path.endsWith('/comments')){
  threads++;
  if(longThread)return r.fulfill({json:list(Array.from({length:20},(_,i)=>({
   id:String(i),author,body:'Mình hẹn gặp ở bến thuyền nhé.',placeIds:[],createdAt:post.createdAt+i
  })))});
 }
 if(denied && (path.startsWith('/posts')||path==='/community'))return r.fulfill({status:404,json:{}});
 if(path.includes('/media/')||path.endsWith('/photo')){
 if(path.includes('/media/'))media++;
 if(retryTile&&path==='/posts/post-one/media/one'&&++files===1){
   if(theme==='dark')await new Promise(done=>{releaseFile=done});
   return r.fulfill({status:503,json:{code:'media-unavailable'}});
 }
 if(retryDenial&&path==='/posts/post-one/media/one'&&files===2){
   denied=true;
   return r.fulfill({status:404,json:{code:'unavailable'}});
 }
 if(early&&path==='/posts/post-one/media/two'&&++files===1){
   await new Promise(done=>{releaseFile=done});
   if(failedTransfer)return r.fulfill({status:503,json:{code:'media-unavailable'}});
   if(revokeEarly&&theme==='dark'){
     denied=true;
     return r.fulfill({status:404,json:{code:'unavailable'}});
   }
   return r.fulfill({body:source,contentType:'image/webp'});
 }
 if(failedTransfer&&path==='/posts/post-one/media/two'){
   retryStart=performance.now();
   await new Promise(ok=>setTimeout(ok,refuseRetry?120:500));
   if(refuseRetry&&theme==='dark')return r.fulfill({status:404,json:{code:'unavailable'}});
   return r.fulfill({body:source,contentType:'image/webp'});
 }
 await new Promise(ok=>setTimeout(ok,500));return r.fulfill({body:changed?img:path.endsWith("two")?await readFile("apps/web/public/assets/catalog/da-lat.webp"):path.endsWith("three")?await readFile("apps/web/public/assets/catalog/ha-long.webp"):img,contentType:'image/webp'})}
 if(path.startsWith('/saved/')){
 if(r.request().method()==='PUT'){saved=!saved;return r.fulfill({json:{ok:true}})}
 return r.fulfill({body:saved?'{"id":"post-one"}':'null',contentType:'application/json'})
 }
 if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
 if(resume&&path==='/profiles/mai-an')return r.fulfill({json:{...author,following,tastes:[],bio:'Hội An',postCount:1,followerCount:2,followingCount:3}});
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':{...author,following},'/capabilities':{stories:true,media:true},'/stories':list(insert?[]:[{id:'today',author,expiresAt:Date.now()+600000}]),'/posts/post-one/heart':{hearted:true,heartCount:3}})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:'+port;
 await p.addInitScript(()=>{
 window.trace=null;
 const modal=HTMLDialogElement.prototype.showModal;
 HTMLDialogElement.prototype.showModal=function(){
   const log=window.trace;
   if(log)log.showStart=performance.now()-log.t;
   const result=modal.call(this);
   if(log)log.showEnd=performance.now()-log.t;
   return result;
 };
 document.addEventListener('focusin',e=>{
  const log=window.trace;
  if(log&&e.target.closest('dialog'))log.focus=performance.now()-log.t;
 },true);
 const fetch=window.fetch;
 window.fetch=async (...args)=>{
  const log=window.trace;
  if(!log||!String(args[0]).endsWith('/v1/posts/post-one'))return fetch(...args);
  log.start=performance.now()-log.t;
  log.requests++;
  const response=await fetch(...args);
  log.response=performance.now()-log.t;
  const json=response.json.bind(response);
  response.json=async()=>{const data=await json();log.body=performance.now()-log.t;return data};
  return response;
 };
 document.addEventListener('click',e=>{
  if(!e.target.closest('.tm-photo-story'))return;
  const log=window.trace={t:performance.now(),requests:0};
  const observer=new MutationObserver(()=>{
    if(!log.mount&&document.querySelector('.tm-dialog-post-detail'))log.mount=performance.now()-log.t;
    if(!log.modal&&document.querySelector('.tm-dialog-post-detail[open]'))log.modal=performance.now()-log.t;
    const img=document.querySelector('.tm-detail-photo img');
    if(!img)return;
    observer.disconnect();
    log.element=performance.now()-log.t;
    const decode=()=>img.decode().then(()=>{log.decoded=performance.now()-log.t});
    decode().catch(()=>{
      log.decodeRetried=true;
      if(img.naturalWidth)void decode();
      else img.addEventListener('load',decode,{once:true});
    });
  });
  observer.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
  function frame(){
   const img=document.querySelector('.tm-detail-photo img');
   if(!img?.naturalWidth){requestAnimationFrame(frame);return}
   log.ready=performance.now()-log.t;
   log.opacity=Number(getComputedStyle(img).opacity);
   log.panel=Number(getComputedStyle(img.closest('dialog')).opacity);
   function visible(){
    if(!img.isConnected)return;
    if(Number(getComputedStyle(img).opacity)*Number(getComputedStyle(img.closest('dialog')).opacity)<.95){requestAnimationFrame(visible);return}
    log.visible=performance.now()-log.t;
   }
   visible();
  }
  requestAnimationFrame(frame);
 },true);
});
 if(creation){
   p.setDefaultTimeout(8000);
   await p.setViewportSize({width:390,height:844});
   const button=name=>p.getByRole('button',{name,exact:true});
   const auth=()=>p.evaluate(async()=>{
     const {useWorkspace}=await import('/src/state/workspace.ts');
     const {useSession}=await import('/src/lib/session.ts');
     useWorkspace.getState().setActor('reader');
     useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
   });
   const fromPost=theme==='dark';
   await p.goto(origin+(fromPost?'/community':'/trips/new'));
   await auth();
   if(fromPost){
     await p.locator('.tm-post-route a[href*="from=post"]').first().click();
     await p.locator('.tm-route-intro strong').waitFor();
   }else{
     await p.locator('input[name=destination]').fill('Hội An');
     await p.locator('input[name=startDate]').fill('2027-02-10');
     await p.locator('input[name=endDate]').fill('2027-02-14');
   }
   await button('Tạo chuyến đi').click();
   const retry=button('Tiếp tục tạo chuyến');
   await retry.waitFor();
   assert.equal(attempts.length,1);
   if(fromPost){
     assert.deepEqual(attempts[0].postPlaces,{postId:'post-one',placeIds:['hoi-an','thien-mu']});
     assert.deepEqual(attempts[0].savedSchedule,[{placeId:'hoi-an',day:1},{placeId:'thien-mu',day:2}]);
   }
   await p.reload({waitUntil:'domcontentloaded',timeout:30000});
   await auth();
   await retry.waitFor();
   await button('Tạo chuyến khác').click();
   await button('Giữ lại').click();
   assert.equal(attempts.length,1);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(fromPost){
     await p.locator('.tm-resume-stops img').nth(1).waitFor();
     await p.locator('.tm-resume-stops img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
   }
   await p.screenshot({path:out+'/resume.png'});
   await retry.click();
   await p.waitForURL('**/trips/demo/planner**');
   assert.deepEqual(attempts[0],attempts[1]);
   assert.equal(await p.evaluate(()=>sessionStorage.getItem('tripmate.create.v1')),null);
   assert.deepEqual(errors,[]);
   console.log('PASS',engine.name(),theme,fromPost?'post':'manual','reload, keep draft, identical retry, planner, cleared');
   return;
 }
 if(recovering){
   p.setDefaultTimeout(9000);
   await p.setViewportSize({width:390,height:844});
   const button=name=>p.getByRole('button',{name,exact:true});
   const retry=button('Kiểm tra và thử lại');
   const alert=p.locator('dialog [role=alert]');
   const open=async()=>{
     await p.goto(origin+'/places/hoi-an');
     await p.evaluate(async()=>{
       const {useSession}=await import('/src/lib/session.ts');
       const {useWorkspace}=await import('/src/state/workspace.ts');
       useWorkspace.getState().setActor('reader');
       useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1});
     });
     await button('Thêm vào chuyến đi').click();
   };
   const save=button(companion?'Gửi đề xuất':'Lưu vào ý tưởng');
   await open();
   if(recheck){
     const dialog=p.locator('dialog[open]').last();
     const choice=dialog.locator('select');
     const date=dialog.locator('input[type=date]'),time=dialog.locator('input[type=time]');
     await date.fill('2026-12-31');
     await time.fill('18:30');
     await p.waitForTimeout(350);
     assert.equal(await choice.inputValue(),'demo');
     assert.equal(tripReads,1);
     if(lateStop){
       const submitted=p.waitForRequest('**/trips/demo/apply');
       await button('Thêm vào lịch').click();
       await submitted;
       await changeVisibility(p,true,theme==='light');
       const response=p.waitForResponse('**/trips/demo/apply');
       confirmed.resolve();
       await response;
       await p.waitForTimeout(300);
       await changeVisibility(p,false,theme==='light');
       await p.waitForTimeout(350);
       console.log('LATE STOP',engine.name(),theme,variant,attempts.length,checks.length,await retry.count(),new URL(p.url()).pathname);
       assert.equal(attempts.length,1);
       assert.equal(checks.length,0);
       if(variant==='before'){
         assert.match(p.url(),/planner/);
         return;
       }
       assert.match(p.url(),/places\/hoi-an$/);
       await retry.click();
       await p.waitForURL('**/planner?stop='+attempts[0].stopId);
       assert.deepEqual(checks,[attempts[0].operationId]);
       assert.equal(attempts.length,1);
       assert.deepEqual(errors,[]);
       return;
     }
     await changeVisibility(p,true,theme==='light');
     const hidden=await choice.count();
     await changeVisibility(p,false,theme==='light');
     await p.waitForTimeout(380);
     const visible=await choice.count();
     if(!process.argv.some(flag=>['--mode-stop','--keep-stop','--role-stop'].includes(flag)))await p.screenshot({path:out+'/waiting.png'});
     console.log('RESUME',engine.name(),theme,variant,{hidden,visible,tripReads});
     assert.equal(attempts.length,0);
     if(variant==='before'){
       assert.equal(visible,1);
       assert.equal(tripReads,1);
       return;
     }
     assert.equal(hidden+visible,0);
     assert.equal(await date.count(),0);
     restored.resolve();
     await choice.waitFor();
     assert.equal(tripReads,2);
     if(process.argv.includes('--keep-stop')){
       assert.equal(await choice.inputValue(),'demo');
       assert.equal(await date.inputValue(),'2026-12-31');
       assert.equal(await time.inputValue(),'18:30');
       await dialog.getByText(/Lịch trình đã thay đổi/).waitFor();
     }else{
       assert.equal(await choice.inputValue(),'');
       assert.equal(await date.count(),0);
       assert(await dialog.locator('button[type=submit]').isDisabled());
       if(!process.argv.includes('--role-stop')&&!process.argv.includes('--mode-stop'))assert.equal(await choice.locator('option[value=demo]').count(),0);
       await choice.selectOption({index:1});
       if(process.argv.includes('--role-stop'))await button('Gửi đề xuất').waitFor();
       else{
         assert.equal(await dialog.locator('input[type=date],input[type=number]').inputValue(),'');
         assert.equal(await time.inputValue(),'');
       }
     }
     assert.equal(attempts.length,0);
     assert.deepEqual(errors,[]);
     return;
   }
   await save.click();
   await alert.waitFor();
   await p.keyboard.press('Escape');
   await open();
   await retry.waitFor();
   assert.equal(attempts.length,1);
   assert.equal(checks.length,0);
   if(switchStop){
     // The old account received headers. Switch while reading the body,
     // before the caller can decide whether to repeat the original write.
     await p.evaluate(async()=>{
       const {useSession}=await import('/src/lib/session.ts');
       const {useWorkspace}=await import('/src/state/workspace.ts');
       const read=Response.prototype.json;
       window.lateWrites=[];
       const dispatch=window.fetch;
       window.fetch=(url,options)=>{
         if(String(url).endsWith('/trips/demo/apply'))window.lateWrites.push(useSession.getState().user.uid);
         return dispatch(url,options);
       };
       Response.prototype.json=async function(){
         const data=await read.call(this);
         if(this.status===404&&this.url.includes('/v1/operations/')){
           useWorkspace.getState().setActor('replacement');
           useSession.setState({user:{uid:'replacement',getIdToken:async()=>'fixture'},verified:true,generation:2});
           window.switched=true;
         }
         return data;
       };
     });
     await retry.click();
     await p.waitForFunction(()=>window.switched);
     await p.waitForLoadState('networkidle');
     const late=await p.evaluate(()=>window.lateWrites);
     assert.deepEqual(checks,[attempts[0].operationId]);
     assert.deepEqual(late,variant==='before'?['replacement']:[]);
     assert.equal(attempts.length,variant==='before'?2:1);
     assert.equal(await retry.count(),0);
     assert.deepEqual(errors,[]);
     console.log('SWITCH',variant,engine.name(),theme,attempts[0].action,'late writes',late.length);
     return;
   }
   await retry.click();
   await alert.waitFor();
   assert.equal(attempts.length,1);
   await p.screenshot({path:out+'/uncertain.png'});
   await retry.click();
   await alert.waitFor();
   assert.equal(attempts.length,1);
   await retry.click();
   await p.waitForURL('**/planner?ideas=1');
   assert.equal(attempts.length,1);
   await open();
   await save.click();
   await alert.waitFor();
   await open();
   await retry.click();
   await p.waitForURL('**/planner?ideas=1');
   assert.equal(attempts.length,3);
   assert.notEqual(attempts[0].operationId,attempts[1].operationId);
   assert.deepEqual(checks,[attempts[0].operationId,attempts[0].operationId,attempts[0].operationId,attempts[1].operationId]);
   assert.deepEqual(errors,[]);
   console.log('PASS',engine.name(),theme,attempts[0].action,'503 and pending no write, confirmed no replay, missing identical replay');
   return;
 }
 if(retryTile){
   await p.setViewportSize({width:390,height:844});
   await p.goto(origin+'/community');
   const tile=p.locator('.tm-photo-story a').first();
   const slide=p.locator('.tm-detail-photo');
   const failed=tile.getByText('Chưa tải được ảnh.');
   if(theme==='dark'){
     await tile.getByText('Đang tải ảnh…').waitFor();
     await tile.click();
     await slide.getByText('Đang tải ảnh…').waitFor();
     assert.equal(files,1);
     releaseFile();
     await slide.getByRole('button',{name:'Tải lại ảnh'}).click();
   }else{
     await failed.waitFor();
     await tile.click();
   }
   if(retryDenial){
     await p.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();
     assert(denied);
     assert.equal(await p.locator('.tm-detail-photo img,.tm-photo-story img').count(),0);
     await p.goBack();
     await p.waitForURL('**/community');
     await p.waitForTimeout(400);
     assert.equal(await p.locator('.tm-photo-story,.tm-detail-photo').count(),0);
     assert.equal(files,2);
     assert.deepEqual(errors,[]);
     console.log('PASS retry denial',engine.name(),theme,files);
     return;
   }
   const image=slide.locator('img');
   await image.evaluate(img=>img.decode());
   const url=await image.getAttribute('src');
   assert.equal(files,2);
   await p.goBack();
   await slide.waitFor({state:'detached'});
   await tile.waitFor();
   await p.waitForTimeout(400);
   const returned=await tile.locator('img').count();
   console.log('TILE',engine.name(),theme,variant,returned,files);
   if(engine===chromium&&theme==='dark')await p.screenshot({path:out+'/v4-retry-tile-'+variant+'.png'});
   assert.equal(returned,variant==='before'?0:1);
   if(variant==='after'){
     await tile.locator('img').evaluate(img=>img.decode());
     assert.equal(await tile.locator('img').getAttribute('src'),url);
     await tile.click();
     await image.evaluate(img=>img.decode());
     assert.equal(files,2);
   }else await failed.waitFor();
   assert.deepEqual(errors,[]);
   return;
 }
 if(mobileRecovery)await p.setViewportSize({width:390,height:844});
 await p.goto(origin+'/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});

 if(authorTiming){
   await p.setViewportSize({width:390,height:844});
   const open=p.locator('.tm-post-actions a[href="/posts/post-one"]').first();
   await open.waitFor();
   await p.waitForLoadState('networkidle');
   const follow=p.locator('dialog .tm-post-follow');
   const times=[];
   const launch=async(timed=false)=>{
     reads.length=0;
     measure=true;
     return open.evaluate((el,timed)=>{
       window.authorReady=null;
       const start=performance.now();
       const observe=()=>{
         const button=document.querySelector('dialog[open] .tm-post-follow');
         if(button?.getClientRects().length&&!button.disabled)window.authorReady=performance.now()-start;
         else if(performance.now()-start<5000)requestAnimationFrame(observe);
       };
       el.click();
       if(timed)requestAnimationFrame(observe);
     },timed);
   };
   const close=async()=>{
     measure=false;
     await p.goBack();
     await p.locator('.tm-dialog-post-detail').waitFor({state:'detached'});
   };
   for(let i=0;i<3;i++){
     await launch(true);
     await p.waitForFunction(()=>window.authorReady!==null);
     times.push(Math.round(await p.evaluate(()=>window.authorReady)));
     assert.deepEqual(reads,variant==='before'?['/posts/post-one','/account','/profiles/mai-an']:['/posts/post-one','/profiles/mai-an']);
     if(i===2){
       measure=false;
       await follow.click();
       await p.locator('dialog .tm-post-follow[aria-label="Bỏ theo dõi"]').waitFor();
       assert(following);
     }
     await close();
   }
   post.canDelete=true;
   const ownerAccount=variant==='before'?p.waitForResponse('**/v1/account'):null;
   await launch();
   await p.locator('dialog .tm-post-content').waitFor();
   await ownerAccount;
   await p.waitForTimeout(550);
   assert.equal(await follow.count(),0);
   assert.deepEqual(reads,variant==='before'?['/posts/post-one','/account']:['/posts/post-one']);
   await close();
   post.canDelete=false;
   const pending=p.waitForRequest('**/v1/profiles/mai-an');
   await launch();
   await pending;
   measure=false;
   // Let the guest feed's intercepted image responses settle before WebKit
   // releases its request handlers on close.
   const guestPhotos=Promise.all(post.mediaIds.map(id=>p.waitForResponse(r=>
     r.url().endsWith('/posts/post-one/media/'+id)&&!r.request().headers().authorization)));
   await p.evaluate(async()=>{
     const {useSession}=await import('/src/lib/session.ts');
     useSession.setState({user:null,verified:false,generation:2});
   });
   await p.locator('dialog .tm-post-content').waitFor();
   await guestPhotos;
   await p.waitForLoadState('networkidle');
   assert.equal(await follow.count(),0);
   assert.deepEqual(errors,[]);
   console.log('AUTHOR',engine.name(),theme,times.join(','),'hidden for owner and guest after signout');
   return;
 }
 if(resume&&process.argv.includes('--mobile'))await p.setViewportSize({width:390,height:844});
 if(early){
   const link=p.locator('.tm-photo-story a').nth(1);
   await link.locator('[role=status]').waitFor();
   for(let i=0;!releaseFile&&i<100;i++)await p.waitForTimeout(20);
   assert(releaseFile);
   const slide=p.locator('.tm-detail-photo img');
   if(insert){
     // Tap the actual anchor as React replaces the loading indicator.
     // No override of image completion, decoding or browser scheduling.
     await link.evaluate(el=>{
       window.shown=false;
       new MutationObserver(()=>{if(document.querySelector('.tm-detail-photo img'))window.shown=true})
         .observe(document.body,{childList:true,subtree:true});
       new MutationObserver((_,observer)=>{
         const image=el.querySelector('img');
         if(!image)return;
         observer.disconnect();
         window.atTap={complete:image.complete,width:image.naturalWidth};
         window.clickedBlob=image.src;
         el.click();
       }).observe(el,{childList:true,subtree:true});
     });
     releaseFile();
     await p.locator('.tm-dialog-post-detail').waitFor();
     const tap=await p.evaluate(()=>window.atTap);
     if(closeInsert){
       await p.goBack();
       await p.locator('.tm-dialog-post-detail').waitFor({state:'detached'});
       const checking=p.locator('article.tm-post[data-checking]');
       await checking.waitFor({state:'attached'});
       assert(await checking.evaluate(el=>el.inert&&getComputedStyle(el).visibility==='hidden'));
       denied=true;
       lateGrant.resolve();
       await link.waitFor({state:'detached',timeout:2500});
       await p.locator('.tm-withdrawn-post').waitFor();
       assert(await p.evaluate(()=>window.clickedBlob.startsWith('blob:')));
       assert.equal(await p.evaluate(()=>fetch(window.clickedBlob).then(()=>true,()=>false)),false);
       assert.equal(await p.evaluate(()=>window.shown),false);
     }else{
       await p.waitForFunction(()=>window.trace?.visible&&window.trace?.decoded);
       assert.equal(await slide.evaluate(async img=>(await (await fetch(img.src)).blob()).size),source.length);
     }
     console.log(engine.name(),theme,variant,JSON.stringify(tap),'files',files,'checks',checksOfTile,
       'frame',await p.evaluate(()=>Math.round(window.trace?.visible??0)));
     assert.deepEqual(errors,[]);
     const repeated=variant==='before'&&(!tap.complete||!tap.width);
     assert.equal(files,repeated?2:1);
     assert.equal(checksOfTile,repeated?0:1);
     return;
   }
   if(transferTiming)await p.evaluate(()=>{
     const read=Blob.prototype.arrayBuffer;
     const dispatch=window.fetch;
     window.fetch=async(...args)=>{
       const response=await dispatch(...args);
       if(response.headers.get('content-type')?.includes('photo-opening'))window.trace.allowed=performance.now()-window.trace.t;
       return response;
     };
     Blob.prototype.arrayBuffer=async function(){
       if(this.type==='image/webp'&&window.trace){
         window.trace.localStart=performance.now()-window.trace.t;
         await new Promise(resolve=>setTimeout(resolve,120));
       }
       return read.call(this);
     };
   });
   if(replaced)changed=true;
   if(refuseRetry)await link.evaluate(el=>{
     window.tileExposed=false;
     new MutationObserver(records=>{
       if(records.some(r=>[...r.addedNodes].some(n=>n.nodeName==='IMG')))window.tileExposed=true;
     }).observe(el,{subtree:true,childList:true});
   });
   if(revokeEarly||refuseRetry)await p.evaluate(()=>{
     window.shown=false;
     new MutationObserver(()=>{if(document.querySelector('.tm-detail-photo img'))window.shown=true})
       .observe(document.body,{subtree:true,childList:true});
   });
   await link.click();
   await p.waitForTimeout(theme==='dark'?40:400);
   assert.equal(await slide.count(),0);
   releaseFile();
   if(failedTransfer){
     if(refuseRetry){
       await link.waitFor({state:'detached',timeout:5000});
       await p.waitForTimeout(400);
       assert.equal(await p.evaluate(()=>window.shown||window.tileExposed),false);
     }else{
       await p.waitForFunction(()=>window.trace?.visible&&window.trace?.decoded,null,{timeout:5000});
       const visible=Math.round(await p.evaluate(()=>window.trace.visible));
       assert.equal(await slide.evaluate(async img=>(await (await fetch(img.src)).blob()).size),source.length);
       await p.goBack();
       await p.locator('.tm-dialog-post-detail').waitFor({state:'detached'});
       const restored=await link.locator('img').count();
       console.log('RECOVERY',engine.name(),theme,variant,visible,Math.round(retryStart-grantEnd),restored);
       assert.equal(restored,Number(variant==='after'));
       assert.equal(retryStart<grantEnd,variant==='after');
       if(mobileRecovery&&engine===chromium&&theme==='dark'){
         await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
         await p.screenshot({path:out+'/v4-recover-inflight-'+variant+'.png',animations:'disabled'});
       }
       if(restored){
         await link.click();
         await slide.waitFor();
       }
     }
     assert.equal(files,2);
     assert.equal(checksOfTile,(theme==='dark'?1:2)+Number(!refuseRetry&&variant==='after'));
     assert.deepEqual(errors,[]);
     console.log('PASS',engine.name(),theme,refuseRetry?'refused':'recovered');
     return;
   }
   if(revokeEarly){
     await link.waitFor({state:'detached'});
     await p.waitForTimeout(450);
     assert.equal(await p.evaluate(()=>window.shown),false);
     assert.equal(files,1);
     assert.equal(checksOfTile,theme==='dark'?1:2);
     assert.equal(portraitReads,1);
     portrait.resolve();
     const chip=p.locator('[data-story-id="today"] .tm-story-portrait > img');
     await chip.waitFor({state:'attached'});
     assert(await chip.evaluate(async el=>{await el.decode();return el.naturalWidth>0}));
     assert.equal(portraitReads,1);
     assert.equal(await p.evaluate(()=>window.shown),false);
     assert.deepEqual(errors,[]);
     console.log('PASS',engine.name(),theme,'early denial',checksOfTile,'portrait decoded',portraitReads);
     return;
   }
   await p.waitForFunction(()=>window.trace?.visible&&window.trace?.decoded);
   const size=await slide.evaluate(async img=>(await (await fetch(img.src)).blob()).size);
   if(replaced){
     assert.equal(size,img.length);
     assert.equal(files,2);
     assert.equal(checksOfTile,theme==='dark'?1:2);
     await p.goBack();
     const updated=link.locator('img');
     assert.equal(await updated.evaluate(async el=>(await (await fetch(el.src)).blob()).size),img.length);
     await link.click();
     await slide.waitFor();
     assert.equal(files,2);
     assert.equal(checksOfTile,theme==='dark'?2:3);
     assert.deepEqual(errors,[]);
     console.log('PASS early replacement',engine.name(),theme,files,checksOfTile);
     return;
   }
   assert.equal(size,source.length);
   if(transferTiming){
     const {localStart,allowed,visible}=await p.evaluate(()=>window.trace);
     assert(visible>=allowed&&visible>=localStart+115);
     assert.equal(localStart<allowed,variant==='after');
     assert.equal(files,1);
     assert.equal(checksOfTile,theme==='dark'?1:2);
     assert.deepEqual(errors,[]);
     console.log('TRANSFER',engine.name(),theme,variant,...[localStart,allowed,visible].map(Math.round));
     return;
   }
   console.log(engine.name(),theme,variant,'downloads',files,'opening checks',checksOfTile);
   assert.equal(files,variant==='before'?2:1);
   assert.equal(checksOfTile,variant==='before'?0:theme==='dark'?1:2);
   assert.deepEqual(errors,[]);
   return;
 }
 const image=p.locator('.tm-photo-story img').nth(1);
 await image.waitFor();await p.evaluate(()=>document.fonts.ready);
 await p.waitForFunction(()=>[...document.querySelectorAll('.tm-photo-story img')].filter(i=>i.naturalWidth).length===3);
 await image.evaluate(el=>el.scrollIntoView({block:'center'}));
 const initial=media,rows=[];
 if(restricted){
   const slide=p.locator('.tm-detail-photo img');
   if(process.argv.includes('--hash-errors')){
     await p.evaluate(()=>{
       const read=Blob.prototype.arrayBuffer;
       window.localReads=0;
       Blob.prototype.arrayBuffer=async function(){
         if(this.type!=='image/webp')return read.call(this);
         if(++window.localReads===1)throw Error('simulated file read failure');
         await new Promise(resolve=>{window.releaseLocal=resolve});
         throw Error('late file read failure');
       };
     });
     await image.click();
     await p.waitForFunction(()=>window.trace?.visible&&window.trace?.decoded);
     assert.equal(await p.evaluate(()=>window.localReads),1);
     assert.equal(media,initial+1);
     assert.equal(checksOfTile,1);
     await p.goBack();
     await image.waitFor();
     denied=true;
     await p.evaluate(()=>{
       window.leaked=false;
       new MutationObserver(()=>{if(document.querySelector('.tm-detail-photo img'))window.leaked=true})
         .observe(document.body,{subtree:true,childList:true});
     });
     await image.click();
     await p.waitForFunction(()=>!!window.releaseLocal);
     await image.waitFor({state:'detached',timeout:3000});
     await p.evaluate(()=>window.releaseLocal());
     await p.waitForTimeout(200);
     assert.equal(await p.evaluate(()=>window.leaked),false);
     assert.equal(checksOfTile,2);
     assert.equal(media,initial+1);
     assert.deepEqual(errors,[]);
     console.log('PASS local failure downloads once, denial wins stalled read',engine.name(),theme);
     return;
   }
   if(replaced){
     const old=await image.getAttribute('src');
     const siblings=()=>p.locator('.tm-photo-story img').evaluateAll(nodes=>nodes.filter((_,i)=>i!==1).map(el=>el.src));
     const untouched=await siblings();
     changed=true;
     await image.click();
     const readSize=locator=>locator.evaluate(async el=>(await (await fetch(el.src)).blob()).size);
     if(backDuringReplacement){
       await Promise.race([replacing.promise,p.waitForTimeout(5000).then(()=>{throw Error('No replacement')})]);
       await p.goBack();
       const checking=p.locator('article.tm-post[data-checking]');
       await checking.waitFor({state:'attached',timeout:2500});
       assert(await checking.evaluate(el=>el.inert&&getComputedStyle(el).visibility==='hidden'));
       assert.equal(await p.evaluate(url=>fetch(url).then(()=>true,()=>false),old),false);
       lateGrant.resolve();
       if(theme==='dark'){
         await p.locator('.tm-withdrawn-post').waitFor({timeout:4000});
         assert.equal(await image.count(),0);
       }else{
         await image.waitFor();
         assert.equal(await readSize(image),img.length);
         assert.deepEqual(await siblings(),untouched);
       }
       assert.equal(media-initial,1);
       assert.equal(checksOfTile,1);
       assert.deepEqual(errors,[]);
       console.log('PASS',engine.name(),theme,'Back before replacement',theme==='dark'?'denied':'allowed');
       return;
     }
     await slide.waitFor();
     assert.equal(await readSize(slide),img.length);
     await p.goBack();
     await image.waitFor();
     const size=await readSize(image);
     const retained=await p.evaluate(url=>fetch(url).then(()=>true,()=>false),old);
     await image.click();
     await slide.waitFor();
     assert.equal(await readSize(slide),img.length);
     console.log('REPLACED',variant,engine.name(),theme,{size,retained,downloads:media-initial,checksOfTile});
     assert.equal(size,variant==='before'?source.length:img.length);
     assert.equal(retained,variant==='before');
     assert.equal(media-initial,variant==='before'?2:1);
     assert.equal(checksOfTile,2);
     assert.deepEqual(await siblings(),untouched);
     assert.deepEqual(errors,[]);
     return;
   }
   if(decodeTrial){
     if(hashTiming)await p.evaluate(()=>{
       const read=Blob.prototype.arrayBuffer;
       const dispatch=window.fetch;
       window.fetch=async(...args)=>{
         const log=window.trace;
         const response=await dispatch(...args);
         if(log&&response.headers.get('content-type')?.includes('photo-opening')){
           log.allowed=performance.now()-log.t;
           if(!window.measureBody)return response;
           for(const method of ['blob','json']){
             const consume=response[method].bind(response);
             response[method]=async()=>{
               const result=await consume();
               log[method]=performance.now()-log.t;
               if(method==='blob'){
                 const text=result.text.bind(result);
                 result.text=async()=>{
                   const body=await text();
                   log.text=performance.now()-log.t;
                   return body;
                 };
               }
               return result;
             };
           }
         }
         return response;
       };
       Blob.prototype.arrayBuffer=async function(){
         const log=window.trace;
         if(log&&this.type==='image/webp'){
           log.localStart=performance.now()-log.t;
           if(window.cost)await new Promise(resolve=>setTimeout(resolve,window.cost));
         }
         return read.call(this);
       };
     });
     for(let i=0;i<10;i++){
       if(hashTiming)await p.evaluate(([cost,body])=>{window.cost=cost;window.measureBody=body},[bodyTiming?0:i%2?120:0,bodyTiming]);
       await image.click();
       await p.waitForFunction(()=>window.trace?.visible&&window.trace?.decoded);
       rows.push(await p.evaluate(()=>window.trace));
       assert.equal(media,initial);
       assert.equal(checksOfTile,i+1);
       await p.goBack();
       await image.waitFor();
     }
     if(hashTiming)for(const [index,sample] of rows.entries()){
       assert(sample.visible>=sample.allowed);
       if(bodyTiming){
         assert.equal(sample.localStart<sample.allowed,true);
         assert(Number.isFinite(variant==='before'?sample.text:sample.json));
         console.log('BODY',variant,engine.name(),theme,...[sample.allowed,sample.blob??sample.json,sample.text??sample.json,sample.element,sample.decoded,sample.visible].map(Math.round));
         continue;
       }
       assert.equal(sample.localStart<sample.allowed,variant==='after');
       console.log('HASH',variant,engine.name(),theme,index%2?120:0,...[sample.localStart,sample.allowed,sample.visible].map(Math.round));
     }
     console.log(engine.name(),theme,variant,'retries',rows.filter(r=>r.decodeRetried).length,
       'element to visible',rows.map(r=>Math.round(r.visible-r.element)).join(','),
       'tap to visible',rows.map(r=>Math.round(r.visible)).join(','));
     assert.deepEqual(errors,[]);
     return;
   }
   await p.evaluate(()=>{
     const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
     window.openFiles=new Set();
     URL.createObjectURL=file=>{
       const url=create(file);
       if(file.type==='image/webp')window.openFiles.add(url);
       return url;
     };
     URL.revokeObjectURL=url=>{window.openFiles.delete(url);revoke(url)};
   });
   for(let i=0;i<3;i++){
     changed=i===2;
     await image.click();
     await p.waitForTimeout(100);
     assert.equal(await slide.count(),0);
     await p.waitForFunction(()=>window.trace?.visible&&window.trace?.decoded);
     const size=await slide.evaluate(async img=>(await (await fetch(img.src)).blob()).size);
     assert.equal(size,changed?img.length:source.length);
     assert.equal(media,initial+Number(changed));
     assert.equal(checksOfTile,i+1);
     const src=await slide.getAttribute('src');
     assert(await p.evaluate(url=>window.openFiles.has(url),src));
     await p.goBack();
     await image.waitFor();
     await p.waitForFunction(url=>!window.openFiles.has(url),src,{timeout:3000});
     // The Story portrait may finish after tracing begins. A replaced tile
     // also keeps its own URL. Neither may keep the viewer's URL alive.
     assert.deepEqual(await p.evaluate(()=>{
       const live=new Set([...document.querySelectorAll('.tm-story-portrait img,.tm-photo-story img')].map(el=>el.src));
       return [...window.openFiles].filter(url=>!live.has(url));
     }),[]);
   }
   denied=true;
   await p.evaluate(()=>{
     window.shown=false;
     new MutationObserver(()=>{if(document.querySelector('.tm-detail-photo img'))window.shown=true})
       .observe(document.body,{subtree:true,childList:true});
   });
   await image.click();
   await image.waitFor({state:'detached'});
   await p.waitForTimeout(450);
   assert.equal(await p.evaluate(()=>window.shown),false);
   assert.equal(checksOfTile,4);
   console.log(engine.name(),theme,'PASS matching tile twice, digest mismatch and revoked access');
   assert.equal(await slide.count(),0);
   assert.deepEqual(errors,[]);
   return;
 }
 if(resume){
   const modal=p.locator('dialog.tm-dialog-post-detail');
   const panel=modal.locator('.tm-discussion-scroll');
   const draft=modal.locator('textarea');
   const target=modal.locator('[data-reply-id="r26"]');
   const details=async()=>p.evaluate(()=>{
     const pane=document.querySelector('.tm-discussion-scroll');
     const row=pane?.querySelector('[data-reply-id="r26"]');
     return {photo:document.querySelector('.tm-gallery-nav span')?.textContent,
       draft:document.querySelector('dialog textarea')?.value,
       offset:row?Math.round(row.getBoundingClientRect().top-pane.getBoundingClientRect().top):null,
       top:pane?.scrollTop,overflow:document.documentElement.scrollWidth>innerWidth};
   });
   await image.click();
   await modal.locator('.tm-gallery-nav button').last().click();
   await modal.locator('.tm-view-toggle').click();
   await draft.fill('Tụi mình đi lúc 5 giờ nhé?');
   await modal.locator('.tm-detail-thread-list button').last().click();
   await target.waitFor();
   await target.evaluate(el=>{const scroll=el.closest('.tm-discussion-scroll');scroll.scrollTop+=el.getBoundingClientRect().top-scroll.getBoundingClientRect().top-35});
   await p.waitForTimeout(350);
   const left=await details();
   assert.equal(left.photo,'3 / 3');
   await p.screenshot({path:out+'/left.png'});
   if(loop){
     p.setDefaultTimeout(7000);
     await target.locator('a[href="/places/hoi-an"]').click();
     await p.waitForURL('**/places/hoi-an');
     await p.getByRole('button',{name:'Thêm vào chuyến đi',exact:true}).click();
     if(variant==='after'){
       await p.getByText('Tạo chuyến đi với địa điểm này',{exact:true}).click();
       await p.waitForURL('**/trips/new');
       await p.getByRole('button',{name:'Quay lại địa điểm',exact:true}).click();
       await p.waitForURL('**/places/hoi-an');
       await p.getByRole('button',{name:'Thêm vào chuyến đi',exact:true}).click();
     }
     await p.getByRole('button',{name:'Lưu vào ý tưởng',exact:true}).click();
     await p.waitForURL('**/trips/demo/planner?ideas=1');
     await p.locator('.tm-trip-header h1').filter({hasText:'Ghé Hội An'}).waitFor();
     await p.waitForTimeout(300);
     await p.screenshot({path:out+'/planner.png'});
     const backButton=p.locator('.tm-trip-title .tm-icon-button').first();
     const label=await backButton.getAttribute('aria-label');
     await backButton.click();
     await p.waitForURL(u=>!u.pathname.endsWith('/planner'));
     const first=new URL(p.url()).pathname;
     if(variant==='before')await p.goBack().then(()=>p.goBack());
     else assert.equal(first,'/places/hoi-an');
     await p.getByText('Quay lại bài viết',{exact:true}).click();
     await p.waitForURL('**/posts/post-one');
     await draft.waitFor();
     await p.waitForTimeout(600);
     const back=await details();
     await p.screenshot({path:out+'/back.png'});
     await p.keyboard.press('Escape');
     await p.waitForURL(u=>u.pathname!=='/posts/post-one');
     const end=new URL(p.url()).pathname;
     const result={first,end,label,left,back,media,initial,threads,writes:activities.length,errors,viewport:p.viewportSize()};
     console.log(engine.name(),theme,JSON.stringify(result));
     if(variant==='after'){
       assert.equal(end,'/community');
       assert.equal(back.draft,left.draft);
       assert.equal(back.photo,left.photo);
       assert(back.offset!==null&&Math.abs(back.offset-left.offset)<=2);
       assert.equal(media,initial);
       assert(!back.overflow);
     }
     assert.equal(activities.length,1);
     assert.deepEqual(errors,[]);
     await writeFile(out+'/trace.json',JSON.stringify(result,null,2)+'\n');
     return;
   }
   await target.locator('header a').click();
   await p.waitForURL('**/u/mai-an');
   await p.locator('a[href="/inbox"]:visible').first().click();
   await p.waitForURL('**/inbox');
   await p.goBack();await p.waitForURL('**/u/mai-an');
   if(busy)arrival=20;
   if(overlap)returning=Date.now();
   await p.goBack();await p.waitForURL('**/posts/post-one');
   if(overlap){
     await p.waitForTimeout(380);
     assert.equal(await modal.locator('textarea,.tm-detail-photo img,.tm-reply').count(),0);
     if(busy&&variant==='before'){
       await modal.locator('[data-reply-id="r19"]').waitFor({state:'attached'});
       console.log('Before',engine.name(),theme,JSON.stringify({left,back:await details(),threads}));
       assert.equal(await target.count(),0);
       return;
     }
     await p.waitForFunction(()=>document.querySelector('[data-reply-id="r26"]'),null,{timeout:5000});
     const elapsed=Date.now()-returning;
     returning=0;
     const postStart=starts.find(e=>e.kind==='post').ms;
     const pages=starts.filter(e=>e.kind==='comments');
     assert.equal(pages.length,busy?1:2);
     if(variant==='after')assert(pages[0].ms-postStart<200);
     await writeFile(out+'/times.json',JSON.stringify({starts,elapsed})+'\n');
   }
   await modal.locator('.tm-gallery-nav').waitFor({state:'attached'});
   if(variant==='after')await target.waitFor({state:'attached',timeout:5000});
   await p.waitForTimeout(850);
   const back=await details();
   const data={left,back,threads,media,initial,errors,viewport:p.viewportSize()};
   console.log(engine.name(),theme,JSON.stringify(data));
   await p.screenshot({path:out+'/back.png'});
   if(variant==='after'){
     assert.equal(back.photo,left.photo);
     assert.equal(back.draft,left.draft);
     assert(Math.abs(back.offset-left.offset)<=2);
     assert(!back.overflow);
     assert.equal(threads,busy?3:4);
     if(overlap){
       await p.goForward();
       await p.waitForURL('**/u/mai-an');
       lateDenial=true;
       const deniedRead=p.waitForResponse(r=>new URL(r.url()).pathname.endsWith(busy&&theme==='light'?'/posts/post-one/comments':'/posts/post-one')&&r.status()===404);
       await p.goBack();
       await p.waitForURL('**/posts/post-one');
       await p.waitForTimeout(450);
       assert.equal(threads,busy?4:6);
       const sensitive=modal.locator('textarea,.tm-detail-photo img,.tm-reply,.tm-post-identity');
       assert.equal(await sensitive.count(),0);
       await deniedRead;
       await p.waitForTimeout(500);
       assert.equal(await sensitive.count(),0);
       assert.equal(media,initial);
       assert.deepEqual(errors,[]);
       await writeFile(out+'/denial.json',JSON.stringify({threads,media,initial,errors})+'\n');
       return;
     }
     assert.equal(media,initial);
     await p.keyboard.press('Escape');await p.waitForURL('**/community');
     await image.click();await modal.locator('.tm-gallery-nav').waitFor();
     assert.equal((await details()).photo,'2 / 3');
     assert.equal(await panel.count(),0);
   }
   assert.deepEqual(errors,[]);
   await writeFile(out+'/trace.json',JSON.stringify(data,null,2)+'\n');
   return;
 }
 if(quick){
   const feed=p.locator('[data-feed-id="post-one"]');
   const visible=()=>feed.evaluateAll(cards=>cards.some(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!el.inert));
   const source=await image.getAttribute('src');
   const results=[];
   async function back(status){
     hold=null;
     await image.click();
     await p.locator('dialog[open]').waitFor();
     for(let i=0;i<100&&!hold;i++)await p.waitForTimeout(25);
     assert(hold);
     await p.keyboard.press('Escape');
     await p.waitForURL('**/community');
     await p.waitForTimeout(100);
     const during=await visible();
     if(status===200&&variant==='after')await p.screenshot({path:out+'/checking.png'});
     hold(status);
     await p.waitForTimeout(400);
     const after=await visible();
     results.push({status,during,after,requests,media});
     if(variant==='after'){assert(!during);assert.equal(after,status===200)}
   }
   await back(200);
   assert.equal(await image.getAttribute('src'),source);
   assert.equal(media,initial);
   await back(404);
   await p.screenshot({path:out+'/return.png'});
   assert.equal(requests,2);
   assert.deepEqual(errors,[]);
   if(variant==='after'){
     assert.equal(await feed.count(),0);
     await p.goForward();
     await p.locator('dialog[open]').waitFor();
     await p.waitForTimeout(250);
     assert.equal(requests,3);
     hold(200);
     await p.locator('.tm-detail-photo img').waitFor();
     await p.keyboard.press('Escape');
     await image.waitFor();
     await back(503);
     await p.getByText('Mở lại bài viết',{exact:true}).waitFor();
     await p.getByText('Mở lại bài viết',{exact:true}).click();
     await p.locator('dialog[open]').waitFor();
     await p.waitForTimeout(250);
     assert.equal(requests,5);
     hold(200);
     // Recovery resumes the photo selected before the failed check.
     await p.locator('.tm-detail-photo img').waitFor();
     assert.equal(await p.locator('.tm-gallery-nav span').innerText(),'2 / 3');
     await p.locator('.tm-view-toggle').click();
     await p.locator('.tm-post-content').waitFor();
     await p.keyboard.press('Escape');
     await image.waitFor();
     assert.deepEqual(errors,[]);
   }
   console.log(engine.name(),theme,results);
   await writeFile(out+'/trace.json',JSON.stringify({browser:b.version(),theme,results,errors},null,2)+'\n');
   return;
 }
 for(let i=0;i<11;i++){
  await p.waitForTimeout(150);await p.evaluate(()=>window.trace=null);
  await image.click();
  await p.waitForFunction(()=>window.trace?.visible && window.trace?.decoded);
  const row=await p.evaluate(()=>window.trace);
  assert.equal(row.requests,1);
  assert(row.element>=row.body);
  assert.equal(media,initial);
  if(opening&&!i)await p.screenshot({path:out+'/first.png'});
  rows.push(row);
  await p.keyboard.press('Escape');await p.waitForURL('**/community');
 }
 if(opening&&variant==='after'){
  assert.equal(threads,0);
  delay=500;longThread=true;
  await image.click();
  const panel=p.locator('.tm-dialog-post-detail[open] .tm-dialog-panel');
  await panel.locator('[aria-busy=true]').waitFor();
  const pending=await panel.boundingBox();
  assert.equal(await panel.locator('img').count(),0);
  await p.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth>0);
  const ready=await panel.boundingBox();
  for(const key of ['x','y','width','height'])assert(Math.abs(pending[key]-ready[key])<=1,JSON.stringify({pending,ready}));
  assert.equal(threads,0);
  assert.equal(media,initial);
  delay=45;
  await panel.locator('.tm-view-toggle').click();
  const field=panel.locator('textarea');
  await field.fill('Hẹn ở bến thuyền');
  await panel.locator('.tm-reply').nth(19).waitFor({state:'attached'});
  assert(threads>0);
  const commentReads=threads;
  const scroll=panel.locator('.tm-discussion-scroll');
  const pos=await scroll.evaluate(el=>{el.scrollTop=60;return el.scrollTop});
  assert(pos>0);
  await panel.locator('.tm-view-toggle').click();
  await panel.locator('.tm-view-toggle').click();
  assert.equal(await field.inputValue(),'Hẹn ở bến thuyền');
  assert.equal(await scroll.evaluate(el=>el.scrollTop),pos);
  assert.equal(threads,commentReads);
  await writeFile(out+'/switch.json',JSON.stringify({pending,ready,commentReads,scroll:pos},null,2)+'\n');
  await p.keyboard.press('Escape');await p.waitForURL('**/community');
 }
 if(variant==='after'||opening){
  denied=true;
  await p.evaluate(()=>{
    window.detailLeaks=0;
    const observer=new MutationObserver(()=>{
      if(document.querySelector('.tm-detail-photo img'))window.detailLeaks++;
    });
    observer.observe(document.body,{childList:true,subtree:true});
  });
  await image.click();
  await p.locator('dialog [role=alert]').first().waitFor();
  await p.locator('.tm-photo-story img').first().waitFor({state:'detached'});
  assert.equal(await p.evaluate(()=>window.detailLeaks),0);
  assert.equal(media,initial);
  await p.keyboard.press('Escape');await p.waitForURL('**/community');
  await p.goForward();await p.locator('dialog [role=alert]').first().waitFor();
  assert.equal(await p.evaluate(()=>window.detailLeaks),0);
  assert.equal(media,initial);
  await p.keyboard.press('Escape');await p.waitForURL('**/community');
  // A response that resolved before logout must not be usable in the next session.
  denied=false;
  const key=await p.evaluate(async()=> (await import('/src/lib/postOpen.ts')).startPostOpen('post-one'));
  await p.waitForTimeout(250);
  denied=true;
  const status=await p.evaluate(async key=>{
    const {useSession}=await import('/src/lib/session.ts');
    const {readPostOpen}=await import('/src/lib/postOpen.ts');
    useSession.setState({user:null,verified:false,generation:2});
    try{await readPostOpen('/v1/posts/post-one',new AbortController().signal,key);return 200}
    catch(e){return e.status}
  },key);
  assert.equal(status,404);
  // Session change also reloads the community. Keep routing active until that read settles.
  await p.waitForLoadState('networkidle');
 }
 assert.deepEqual(errors,[]);
 await writeFile(out+'/trace.json',JSON.stringify({version:b.version(),theme,rows},null,2)+'\n');
 console.log(engine.name(),theme,'visible',rows.map(r=>Math.round(r.visible)).join(','));
}finally{await b.close()}
}
try{
 await srv.listen();
 for(const engine of (process.argv.includes('--all')?[webkit,chromium,firefox]:process.argv.includes('--firefox')?[firefox]:[webkit]))
 for(const theme of ((process.argv.includes('--all')||process.argv.includes('--firefox')||process.argv.includes('--both'))?['dark','light']:['dark']))await run(engine,theme)
}finally{await srv.close()}
