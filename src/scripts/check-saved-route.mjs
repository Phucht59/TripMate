import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const port=variant==='before'?4427:4428,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-saved-route-'+variant,plugins:variant==='before'?[{
 name:'saved-route-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(['features/Trips.tsx','journal.css','lib/english.ts'].includes(file))return execFileSync('git',['show','47e608d:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(process.argv.includes('--recovery')?'.local/launch/create-tests/':'../docs/refinement/')+ 'saved-route'+'/'+variant+'/' + engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const places=[['dai-noi','Đại Nội','Huế'],['hoi-an','Phố cổ','Hội An'],['thien-mu','Chùa Thiên Mụ','Huế']].map(([id,name,destination])=>({id,name,destination,photo:'/assets/catalog/'+id+'.webp'}));
 let bodies=[];
 await page.route('**/v1/**',async route=>{
   const req=route.request(),path=new URL(req.url()).pathname.slice(3);
   if(path==='/trips'&&req.method()==='POST'){
     bodies.push(req.postDataJSON());
     return route.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
   }
   const json=path==='/account'?{profile:{handle:'mai-an',displayName:'Mai An',tastes:[]}}:path==='/places'?list(places):path==='/saved'?list(places.map(place=>({...place,available:true,kind:'place'}))):list([]);
   await route.fulfill({json});
 });
 for(const [lang,width] of [['vi',390],['en',1440],['vi',320]]){
   await page.setViewportSize({width,height});
   await page.goto('/community');
   await page.evaluate(async lang=>{
     const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor('linh');
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
   },lang);
   await page.evaluate(()=>{history.pushState({usr:{selected:['dai-noi','hoi-an','thien-mu']}},'', '/trips/new?from=saved');dispatchEvent(new PopStateEvent('popstate'))});
   const form=page.locator('.tm-departure');
   await form.locator('input[name=startDate]').fill('2026-12-31');
   await form.locator('input[name=endDate]').fill('2027-01-01');
   await form.locator('.tm-placement button[aria-pressed=true]').first().waitFor();
   const label=lang+'-'+width;
   bodies=[];
   if(variant==='after'){
     await form.locator('.tm-route-modes button').last().click();
     const rows=form.locator('.tm-route-line select');
     assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(n=>n.value)),['1','1','2']);
     await form.locator('.tm-route-draft').evaluate(n=>n.scrollIntoView({block:'center'}));
     await page.waitForTimeout(250);await shot(label+'-draft');
     await rows.nth(1).selectOption('2');
     await form.locator('input[name=endDate]').fill('2026-12-31');
     assert(await form.locator('.tm-primary').last().isDisabled());
     await form.locator('input[name=endDate]').fill('2027-01-01');
   }else await form.locator('input[name=endDate]').evaluate(n=>n.scrollIntoView({block:'center'}));
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert(overflow<=0);await shot(label+'-review');
   if(variant==='after'){
     await form.locator('.tm-primary').last().click();
     const recovery=page.locator('.tm-resume-create');
     await recovery.waitFor();
     await recovery.locator('li').nth(2).waitFor();
     assert.deepEqual(await recovery.locator('li small').allTextContents(),[1,2,2].map(day=>(lang==='en'?'Day ':'Ngày ')+day));
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     await shot(label+'-recovery');
     await recovery.getByRole('button',{name:lang==='en'?'Continue creating trip':'Tiếp tục tạo chuyến',exact:true}).click();
     await recovery.locator('.tm-message').waitFor();
     await recovery.getByRole('button',{name:lang==='en'?'Start a different trip':'Tạo chuyến khác',exact:true}).click();
     await recovery.getByRole('button',{name:lang==='en'?'Discard draft':'Bỏ bản nháp',exact:true}).click();
     await form.waitFor();
     assert.equal(await page.evaluate(()=>sessionStorage.getItem('tripmate.create.v1')),null);
   }else for(let i=0;i<2;i++){
     await form.locator('.tm-primary').last().click();
     await form.locator('[role=alert]').first().waitFor();
     await page.waitForTimeout(180);
   }
   assert.equal(bodies.length,2);assert.deepEqual(bodies[0],bodies[1]);
   if(variant==='after')assert.deepEqual(bodies[0].savedSchedule.map(stop=>stop.day),[1,2,2]);
   else assert(!bodies[0].savedSchedule);
   report.matrix.push({width,lang,overflow,payload:bodies[0]});
 }
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 assert.deepEqual(report.errors,[]);console.log(engine.name(),theme,report.matrix.length);
 }finally{await browser.close()}
}
try{
 await server.listen();
 await Promise.all([chromium,webkit,firefox].map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await server.close()}
