import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const port=4384,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-saved-return',plugins:variant==='before'?[{
 name:'chat-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(['features/Library.tsx','features/Explore.tsx','state/workspace.ts','travel.css'].includes(file))return execFileSync('git',['show','fba76dd:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir='../docs/refinement/'+ 'saved-return'+'/'+variant+'/' + engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const rows=Array.from({length:18},(_,i)=>({id:'guide-'+i,kind:'guide',collectionId:'spring',available:true,title:'Hội An · '+(i+1)}));
 const author={handle:'mai-an',displayName:'Mai An'};
 let fail=true, reads=0, collectionFail=false;
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   if(path==='/saved-collections' && collectionFail)return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
   if(path==='/saved'){
     if(!url.searchParams.has('cursor'))return r.fulfill({json:{items:[{kind:'place',id:'hue',title:'Huế',available:true}],nextCursor:'next'}});
     reads++;
     if(fail)return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
     return r.fulfill({json:list(rows)});
   }
   if(path.startsWith('/guides/')){
     const row=rows.find(row=>path.endsWith('/'+row.id));
     return r.fulfill({json:{...row,author,version:2,summary:'Dạo phố bên sông',destination:'Hội An',cover:'/assets/catalog/hoi-an.webp',visibility:'public',itinerary:[{label:'Ngày 1',placeIds:[]}]}});
   }
   await r.fulfill({json:path==='/saved-collections'?list([{id:'spring',title:'Tháng Ba'}]):path==='/account'?{profile:author}:list([])});
 });
 const wait=()=>page.waitForTimeout(380);
 for(const [lang,width] of [['vi',390],['en',1440]]){
   await page.setViewportSize({width,height});
   fail=true;reads=0;
   await page.goto('/saved/spring');
   await page.evaluate(async lang=>{
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
   },lang);
   const body=page.locator('.tm-saved-body'),input=body.locator('input[type=search]');
   const chip=body.locator('.tm-chip').nth(2);
   const next=body.locator('.tm-result-next button, :scope > button.tm-button').last();
   const card=body.locator('a[href^="/guides/guide-17"]');
   async function record(name){
     await wait();
     const state=await page.evaluate(()=>({
       path:location.pathname+location.search,scroll:scrollY,overflow:document.documentElement.scrollWidth>innerWidth,
       query:document.querySelector('.tm-saved-body input')?.value,
       kind:document.querySelector('.tm-saved-body [aria-pressed=true]')?.textContent,
       back:document.querySelector('.tm-guide-nav .tm-inline-action')?.textContent,
       alert:document.querySelector('.tm-saved-body [role=alert]')?.textContent,
       visible:[...document.querySelectorAll('a[href^="/guides/guide-17"]')].some(el=>el.getBoundingClientRect().top<innerHeight)
     }));
     assert(!state.overflow);report.matrix.push({name,lang,width,height,reads,...state});
     await shot(lang+'-'+name);return state;
   }
   await input.fill('Hội An');await chip.click();await wait();
   if(variant==='before')await next.click();
   await page.waitForFunction(()=>!!document.querySelector('.tm-saved-body'));
   const failed=await record('failed');
   assert.equal(Boolean(failed.alert),variant==='after');
   fail=false;await next.click();
   await card.locator('small').filter({hasText:'@mai-an'}).waitFor();
   await card.scrollIntoViewIfNeeded();
   const selected=await record('selected');
   await card.click();await page.locator('.tm-guide-story h1').waitFor();
   const detail=await record('detail');
   if(variant==='after'){
     assert.equal(await page.locator('.tm-guide-story h1').textContent(),rows[17].title);
     assert.equal((await page.locator('.tm-guide-nav button').last().innerText()).trim(),lang==='en'?'Send':'Gửi');
     assert(detail.path.endsWith('?version=2'));assert.equal(detail.back,lang==='vi'?'Đã lưu':'Saved');
     await page.locator('.tm-guide-nav button.tm-inline-action').first().click();
   }else await page.goBack();
   await input.waitFor();
   async function returned(name){
     if(variant==='after')await card.waitFor();
     const result=await record(name);
     if(variant==='after'){
       assert.equal(result.query,'Hội An');assert.equal(result.kind,selected.kind);
       assert.equal(result.path,'/saved/spring');assert(result.visible,JSON.stringify([selected,result]));
       assert(Math.abs(selected.scroll-result.scroll)<4,JSON.stringify([selected,result]));
     }else assert.equal(result.query,'');
   }
   await returned(variant==='after'?'returned':'browser');
   if(variant==='after'){
     await card.click();await page.locator('.tm-guide-story h1').waitFor();await page.goBack();
     await returned('browser');
     await input.fill('No result');await body.locator('.tm-empty button').click();assert.equal(await input.inputValue(),'');
     collectionFail=true;
     await body.locator('a[href="/saved"]').click();
     const retry=body.locator('section [role=alert] button');
     await retry.waitFor();collectionFail=false;
     const previous=reads;
     await retry.click();await body.locator('a[href="/saved/spring"]').waitFor();
     assert.equal(previous,reads);
   }else{
     await page.goForward();await page.locator('.tm-guide-nav a').click();
     await page.waitForURL('**/explore');assert.equal((await record('returned')).path,'/explore');
   }
 }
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
