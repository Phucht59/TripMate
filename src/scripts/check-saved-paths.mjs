import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const port=4385,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-saved-paths',plugins:variant==='before'?[{
 name:'paths-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(['features/Library.tsx','features/Community.tsx','features/Explore.tsx','state/workspace.ts','travel.css'].includes(file))return execFileSync('git',['show','14712f4:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir='../docs/refinement/'+ 'saved-paths'+'/'+variant+'/' + engine.name()+'-'+theme;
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
 const guide={id:'lanterns',title:'Đèn lồng bên sông',author,version:2,summary:'Tản bộ bên sông',destination:'Hội An',cover:place.photo,visibility:'public',itinerary:[{label:'Ngày 1',placeIds:['town']}]};
 const post={id:'story',kind:'status',author,body:'Gặp nhau bên sông Hoài',visibility:'public',mediaIds:[],placeIds:['town'],heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const saved=[...Array.from({length:14},(_,i)=>({kind:'place',id:'idea-'+i,title:'Hội An · '+(i+1),available:true})),
   {kind:'place',id:'town',title:'Hội An · Phố cổ',available:true},{kind:'post',id:'story',title:'Hội An · Sông Hoài',available:true}];
 let feed=0,reads=0,deny=0;
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   if(path==='/community'&&!url.searchParams.has('placeId'))feed++;
   if(path==='/saved')reads++;
   if(path==='/posts/story'&&deny)return r.fulfill({status:deny,json:{code:'unavailable',requestId:crypto.randomUUID()}});
   const json=({'/saved':list(saved),'/saved-collections':list([{id:'spring',title:'Tháng Ba'}]),
     '/account':{profile:author},'/places':list([place]),'/places/town':place,'/posts/story':post,
     '/guides':list([guide]),'/guides/lanterns':guide})[path]??list([]);
   await r.fulfill({json});
 });
 const wait=()=>page.waitForTimeout(420);
 for(const [lang,width] of [['vi',390],['en',1440]]){
   await page.setViewportSize({width,height});
   const input=page.locator('.tm-saved-body input[type=search]');
   async function start(){
     await page.goto('/saved/spring');
     await page.evaluate(async lang=>{
       const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
       const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
     },lang);
     await input.fill('Hội An');await wait();
     feed=0;reads=0;
   }
   async function record(name){
     await wait();
     const state=await page.evaluate(()=>({
       path:location.pathname,scroll:scrollY,overflow:document.documentElement.scrollWidth>innerWidth,
       query:document.querySelector('.tm-saved-body input')?.value,
       tab:document.querySelector('.tm-page-tabs [aria-pressed=true]')?.textContent,
       post:!!document.querySelector('.tm-dialog-post-detail[open]'),
       saved:!!document.querySelector('.tm-saved-body')
     }));
     if(state.overflow)console.log(engine.name(),lang,name,await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth).slice(-6).map(el=>[el.className,el.getBoundingClientRect().right])));
     assert(!state.overflow);
     const observation={name,lang,width,height,feed,reads,...state};
     report.matrix.push(observation);
     await shot(lang+'-'+name);return observation;
   }
   async function open(kind,route){
     await start();
     const link=page.locator('.tm-saved-body a[href="'+route+'"]');
     await link.scrollIntoViewIfNeeded();
     const initial=await record(kind+'-start');
     await link.click();await page.waitForURL('**'+route);
     return initial;
   }
   async function check(name,initial,oldPath){
     await page.waitForURL('**'+(variant==='after'?'/saved/spring':oldPath));
     const result=await record(name);
     if(variant==='after'){
       assert.equal(result.query,initial.query);assert.equal(result.scroll,initial.scroll);
       assert.equal(feed,0);
     }
   }
   const initial=await open('post','/posts/story');
   await page.locator('.tm-dialog-post-detail').getByText(post.body).first().waitFor();
   const active=await record('opened');
   assert(active.post);assert.equal(active.saved,variant==='after');
   await page.keyboard.press('Escape');await check('closed',initial,'/community');
   if(variant==='after'){
     assert.equal(reads,0);
     await input.fill('');
     deny=404;
     await page.locator('.tm-saved-body a[href="/posts/story"]').click();
     await page.locator('.tm-dialog-post-detail [role=alert]').waitFor();
     await page.keyboard.press('Escape');
     await page.waitForURL('**/saved/spring');
     const marker=page.locator('.tm-library-item:has(.tm-saved-tombstone)');
     await marker.waitFor();
     assert.equal(await page.locator('.tm-saved-body a[href="/posts/story"]').count(),0);
     assert(!await page.locator('.tm-saved-body').evaluate(el=>el.outerHTML.includes('Sông Hoài')));
     await marker.locator('summary').click();
     await page.getByRole('button',{name:lang==='vi'?'Bỏ lưu':'Unsave',exact:true}).waitFor();
     await page.keyboard.press('Escape');
     const unavailable=await record('withdrawn');deny=0;
     unavailable.widths=[];
     for(const size of [320,375,768,1024,1280,1440,1920,2560]){
       await page.setViewportSize({width:size,height});
       const check=await marker.evaluate(el=>({
         width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
         excess:el.querySelector('.tm-saved-tombstone').getBoundingClientRect().width-el.getBoundingClientRect().width
       }));
       assert(check.overflow<=0 && check.excess<=1,JSON.stringify(check));
       unavailable.widths.push(check);
     }
     await page.setViewportSize({width,height});
   }
   const original=await open('place','/places/town');
   const back=page.locator('.tm-screen .tm-page-header .tm-inline-action').first();
   await page.locator('.tm-place-intro h1').waitFor();await record('place');
   await back.click();await check('place-back',original,'/explore');
   await start();await page.locator('.tm-saved-body a[href="/places/town"]').click();
   await page.locator('.tm-page-tabs button').nth(1).click();
   const tile=page.locator('.tm-place-content a.tm-guide-card');
   await tile.scrollIntoViewIfNeeded();const tab=await record('tab');
   await tile.click();await page.locator('.tm-guide-story h1').waitFor();await record('reading');
   await page.locator('.tm-guide-nav .tm-inline-action:not(.tm-send-discovery)').click();
   await page.waitForURL(variant==='after'?'**/places/town':'**/explore');
   const result=await record('tab-back');
   if(variant==='after'){
     assert.equal(result.tab,tab.tab);assert(Math.abs(result.scroll-tab.scroll)<4,JSON.stringify([tab,result]));
     await back.click();await page.waitForURL('**/saved/spring');await input.waitFor();assert.equal(await input.inputValue(),'Hội An');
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
