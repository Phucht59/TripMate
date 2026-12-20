import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const srv=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4198,strictPort:true,hmr:false}});
async function run(engine,theme){
const out='../docs/refinement/focus/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:1536,height:694},colorScheme:theme});
 p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 let saved=false,following=false,media=0,denied=false;
 const author={handle:'mai-an',displayName:'Mai An'};
 const post={id:'post-one',kind:'photo',author,body:'Một buổi chiều ở Hội An. '+ 'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ dành thời gian ghé mấy tiệm nhỏ bên đường. '.repeat(14),location:'Phố cổ Hội An',visibility:'public',mediaIds:['one','two','three'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const list=items=>({items,nextCursor:null});
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 await new Promise(ok=>setTimeout(ok,45));
 if(denied && (path.startsWith('/posts')||path==='/community'))return r.fulfill({status:404,json:{}});
 if(path.includes('/media/')||path.endsWith('/photo')){
 if(path.includes('/media/'))media++;
 await new Promise(ok=>setTimeout(ok,500));return r.fulfill({body:path.endsWith("two")?await readFile("apps/web/public/assets/catalog/da-lat.webp"):path.endsWith("three")?await readFile("apps/web/public/assets/catalog/ha-long.webp"):img,contentType:'image/webp'})}
 if(path.startsWith('/saved/')){
 if(r.request().method()==='PUT'){saved=!saved;return r.fulfill({json:{ok:true}})}
 return r.fulfill({body:saved?'{"id":"post-one"}':'null',contentType:'application/json'})
 }
 if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':{...author,following},'/capabilities':{stories:true,media:true},'/stories':list([{id:'today',author,expiresAt:Date.now()+600000}]),'/posts/post-one/heart':{hearted:true,heartCount:3}})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:4198';
 await p.goto(origin+'/community');
 const report={browser:b.version(),theme,errors,matrix:[]};
 const dialog=p.locator('dialog.tm-dialog-post-detail[open]');
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});
 const focus=()=>p.evaluate(()=>{
 const el=document.activeElement,box=el.getBoundingClientRect();
 const hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
 return {tag:el.tagName,label:el.getAttribute('aria-label')||el.innerText?.slice(0,20),inside:!!el.closest('dialog[open]'),visible:el.contains(hit)&&el.matches(':focus-visible')};
 });
 await p.locator('.tm-photo-story img').nth(2).waitFor();await p.evaluate(()=>document.fonts.ready);
 for(const width of (process.argv.includes('--quick')?[1280]:[1280,320,390,768,1536])){
 await p.setViewportSize({width,height:width===1280?720:width<768?844:694});
 for(const photo of [false,true]){
 const opener=photo?p.locator('.tm-photo-story a').nth(1):p.locator('.tm-feed [aria-label="Thảo luận"]').first();
 await opener.focus();await p.keyboard.press('Enter');
 await dialog.locator('.tm-detail-photo img').first().waitFor({state:'attached'});
 await p.waitForTimeout(280);
 const row={width,photo,steps:[]};
 for(const direction of ['Tab','Shift+Tab']){
 for(let n=1;n<=16;n++){
 const previous=await p.evaluateHandle(()=>document.activeElement);
 await p.keyboard.press(direction);
 const info=await focus();const moved=await previous.evaluate(el=>el!==document.activeElement);
 await previous.dispose();row.steps.push({direction,n,...info,moved});
 if(!info.inside&&variant==='before'&&width===1280&&!photo&&direction==='Tab')await shot('lost');
 if(width===1280&&n===13&&direction==='Tab')await shot(photo?'photo':'discussion');
 }
 }
 if(variant==='after'&&!photo){
 const menu=dialog.locator('summary[aria-label="Tùy chọn bài viết"]');
 await menu.focus();await p.keyboard.press('Enter');await p.keyboard.press('Tab');
 row.menu=await dialog.locator('details[open] .tm-action-menu-panel').evaluate(el=>el.contains(document.activeElement));
 await p.keyboard.press('Escape');await dialog.locator('details[open]').waitFor({state:'hidden'});
 row.menuReturn=await menu.evaluate(el=>el===document.activeElement);
 }
 await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});await p.waitForURL('**/community');
 await p.waitForTimeout(120);
 row.returned=await opener.evaluate(el=>el===document.activeElement);
 report.matrix.push(row);
 console.log(engine.name(),theme,width,photo,row.steps.filter(s=>!s.inside).length,row.steps.filter(s=>!s.visible).length,row.returned);
 }
 }
 if(variant==='after'){
 await p.setViewportSize({width:1280,height:720});
 const fromFeed=p.locator('.tm-photo-story a').nth(1);
 await fromFeed.focus();await p.keyboard.press('Enter');
 await dialog.locator('.tm-detail-photo img').first().waitFor({state:'attached'});
 await p.goBack();await dialog.waitFor({state:'hidden'});await p.waitForTimeout(160);
 report.back=await fromFeed.evaluate(el=>el===document.activeElement);
 await p.goto(origin+'/posts/post-one');await dialog.waitFor();
 await p.reload();await dialog.locator('.tm-detail-photo img').first().waitFor({state:'attached'});
 await p.waitForTimeout(250);await p.keyboard.press('Shift+Tab');
 report.reload=await focus();await p.keyboard.press('Escape');await p.waitForURL('**/community');
 }
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 if(variant==='after'){
 assert.deepEqual(errors,[]);assert(report.back&&report.reload.inside&&report.reload.visible);
 for(const x of report.matrix){
 assert(x.returned && x.steps.every(s=>s.inside&&s.visible&&s.moved));
 if(!x.photo)assert(x.menu&&x.menuReturn);
 for(const direction of ['Tab','Shift+Tab']){
 const labels=x.steps.filter(s=>s.direction===direction).map(s=>s.label);
 const gallery=x.photo||x.width>=768;
 assert.equal(labels.includes('Ảnh trước'),gallery);assert.equal(labels.includes('Ảnh tiếp theo'),gallery);
 for(const label of ['Đóng',x.photo?'Thảo luận':'Xem ảnh',...(x.photo?['Thảo luận']:['Tùy chọn bài viết','Chia sẻ bài viết','Viết bình luận','Hồ sơ của Mai An','Nội dung và bình luận'])])assert(labels.includes(label),label);
 }
 }
 }
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await srv.close()}