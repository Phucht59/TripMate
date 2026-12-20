import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
const matrix=process.argv.includes('--matrix');
const out=matrix?'.local/launch/v4-matrix':process.argv.includes('--preview') ? '../docs/refinement/preview/continuity' : process.argv.includes('--album') ? '../docs/refinement/album/continuity' : '../docs/refinement/media/'+variant;
await mkdir(out,{recursive:true});
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const srv=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:process.argv.includes('--album')?4194:4188,strictPort:true,hmr:false}});
const b=await chromium.launch({channel:'msedge'});
try{
 await srv.listen();
 const p=await b.newPage({viewport:{width:1536,height:694},colorScheme:'dark'});
 p.setDefaultTimeout(6000);
 p.on('pageerror',e=>console.error(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 let saved=false,following=false,media=0,denied=false;
 const author={handle:'mai-an',displayName:'Mai An'};
 const post={id:'post-one',kind:'photo',author,body:'Một buổi chiều ở Hội An. '+ 'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ dành thời gian ghé mấy tiệm nhỏ bên đường. '.repeat(4),location:'Phố cổ Hội An',visibility:'public',mediaIds:['one'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const list=items=>({items,nextCursor:null});
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 await new Promise(ok=>setTimeout(ok,45));
 if(denied && (path.startsWith('/posts')||path==='/community'))return r.fulfill({status:404,json:{}});
 if(path.includes('/media/')||path.endsWith('/photo')){
 if(path.includes('/media/'))media++;
 await new Promise(ok=>setTimeout(ok,500));return r.fulfill({body:img,contentType:'image/webp'})}
 if(path.startsWith('/saved/')){
 if(r.request().method()==='PUT'){saved=!saved;return r.fulfill({json:{ok:true}})}
 return r.fulfill({body:saved?'{"id":"post-one"}':'null',contentType:'application/json'})
 }
 if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':{...author,following},'/capabilities':{stories:true,media:true},'/stories':list([{id:'today',author,expiresAt:Date.now()+600000}]),'/posts/post-one/heart':{hearted:true,heartCount:3}})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:'+srv.httpServer.address().port;
 await p.goto(origin+'/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});
 const link=p.locator('.tm-photo-story a, a.tm-photo-story').first();
 await link.waitFor();
 const height=()=>p.locator('.tm-story-chip').first().evaluate(x=>x.offsetHeight);
 const loading=await height();await shot('feed-loading');
 await p.waitForFunction(()=>document.querySelector('.tm-photo-story img')?.naturalWidth>0);
 await p.waitForTimeout(200);const ready=await height();await shot('feed');
 await p.evaluate(()=>{
 document.addEventListener('click',()=>{
 const t=performance.now();
 function check(){
 const image=document.querySelector('.tm-detail-photo img');
 if(!image?.naturalWidth){requestAnimationFrame(check);return}
 window.photoMs=performance.now()-t;
 image.decode().then(()=>window.decodedMs=performance.now()-t)
 }
 requestAnimationFrame(check);
 },{once:true,capture:true})
 });
 const start=Date.now(),initial=media;
 await link.click();
 await p.waitForFunction(()=>document.querySelector('.tm-detail-photo img')?.naturalWidth>0);
 const open=Date.now()-start;
 if(await p.locator('.tm-view-toggle').count())await p.locator('.tm-view-toggle').click();
 const f=p.locator('.tm-detail-discussion [aria-label="Theo dõi"]');
 await f.waitFor();await shot('detail');
 const visible=await p.locator('.tm-detail-discussion .tm-post-actions').evaluate(el=>{
 let y=el.getBoundingClientRect().bottom;
 for(let a=el.parentElement;a;a=a.parentElement)if(getComputedStyle(a).overflowY!=='visible')y=Math.min(y,a.getBoundingClientRect().bottom);
 return Math.round(el.getBoundingClientRect().bottom-y)});
 const before=media;
 const field=p.locator('.tm-discussion-compose textarea');
 await field.fill('Nháp còn nguyên');
 if(matrix){
   for(const colorScheme of ['dark','light']){
     await p.emulateMedia({colorScheme});
     for(const width of [320,360,375,390,430,568,599,600,767,768,820,900,1023,1024,1180,1280,1440,1536,1920,2560]){
       const height=width===568?320:width===320?568:width===1536?694:844;
       await p.setViewportSize({width,height});
       await p.waitForTimeout(150);
       const result=await p.locator('.tm-detail-discussion .tm-post-actions').evaluate(el=>{
         const controls=[...el.querySelectorAll('a,button,summary')].filter(e=>e.getClientRects().length);
         const missed=controls.filter(e=>{
           const rect=e.getBoundingClientRect();
           return rect.left<0||rect.right>innerWidth+1||rect.bottom>innerHeight+1||rect.top<0||
             !e.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
         });
         return {actions:controls.length,missed:missed.length,overflow:document.documentElement.scrollWidth-innerWidth};
       });
       assert.equal(await field.inputValue(),'Nháp còn nguyên');
       console.log('MATRIX',colorScheme,width,height,JSON.stringify(result));
       if(result.missed||[320,568,1536].includes(width))await shot(colorScheme+width);
     }
   }
   await p.setViewportSize({width:1536,height:694});
   await p.waitForTimeout(250);
 }
 await p.evaluate(()=>{window.lost=0;const original=document.querySelector('.tm-detail-photo img');function frame(){if(original!==document.querySelector('.tm-detail-photo img'))window.lost++;requestAnimationFrame(frame)}frame()});
 await f.click();await p.waitForTimeout(240);await shot('follow');
 await p.locator('.tm-detail-discussion [aria-label="Bỏ theo dõi"]').waitFor();await p.waitForTimeout(800);
 const timing=await p.evaluate(()=>({photoMs:window.photoMs,decodedMs:window.decodedMs}));
 const result={variant,...timing,loading,ready,open,visibleClippedPx:visible,extraOpen:before-initial,extraFollow:media-before,lost:await p.evaluate(()=>window.lost)};
 console.log(result);await writeFile(out+'/measure.json',JSON.stringify(result,null,2));
 if(variant==='after'){
 assert.equal(result.extraOpen+result.extraFollow+result.lost+visible,0);assert.equal(loading,ready);
 const dialog=p.locator('.tm-detail-discussion');
 await dialog.locator('.tm-heart').click();
 await dialog.locator('.tm-heart[aria-pressed=true]').waitFor();
 await dialog.locator('[aria-label="Lưu bài viết"]').click();
 await dialog.locator('[aria-label="Bỏ lưu"]').waitFor();
 assert.equal(await field.inputValue(),'Nháp còn nguyên');
 await dialog.locator('[aria-label="Gửi bình luận"]').click();
 await p.waitForFunction(()=>document.querySelector('.tm-discussion-compose textarea')?.value==='');
 assert.equal(await p.evaluate(()=>window.lost),0);
 assert.equal(media,before);
 denied=true;await p.evaluate(()=>dispatchEvent(new Event('tripmate:following')));
 await p.locator('.tm-detail-photo img').waitFor({state:'detached'});
 await p.locator('.tm-photo-story img').waitFor({state:'detached'});
 await p.keyboard.press('Escape');
 await p.waitForURL('**/community');
 denied=false;
 await p.evaluate(()=>dispatchEvent(new Event('tripmate:following')));
 await p.goto(origin+'/community');
 await p.waitForFunction(()=>document.querySelector('.tm-photo-story img')?.naturalWidth>0);
 const guestSource=await p.locator('.tm-photo-story img').first().getAttribute('src');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'other',getIdToken:async()=>'other'},verified:true,generation:2})});
 await p.waitForFunction(old=>{const img=document.querySelector('.tm-photo-story img');return img?.naturalWidth>0&&img.src!==old},guestSource);
 denied=true;
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:null,verified:false,generation:3})});
 await p.locator('.tm-photo-story img').waitFor({state:'detached'});
 await p.waitForTimeout(800);
 assert.equal(await p.locator('.tm-photo-story img').count(),0);
 console.log('PASS reactions, draft, media revocation and actor boundary');
 }
}finally{await b.close();await srv.close()}
