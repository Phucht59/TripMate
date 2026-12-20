import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

import {execFileSync} from 'node:child_process';
const enter=process.argv.includes('--enter');
const changed=process.argv.includes('--source-change');
const replay=changed||process.argv.includes('--replay');
const en=replay && process.argv.includes('--en');
const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
const server = await createServer({plugins:(enter||replay)&&variant==='before'?[{
  name:'copy-baseline',enforce:'pre',
  load(id){
    if(enter){
      if(id.endsWith('/features/GuideEditor.tsx'))return execFileSync('git',['show','cf0a006:src/apps/web/src/features/GuideEditor.tsx'],{encoding:'utf8'});
      return;
    }
    if(changed){
      if(id.endsWith('/features/Explore.tsx'))return execFileSync('git',['show','3225451:src/apps/web/src/features/Explore.tsx'],{encoding:'utf8'});
      return;
    }
    if(id.endsWith('/components/tripmate/GuideCopyDialog.tsx'))return execFileSync('git',['show','6678993:src/apps/web/src/components/tripmate/GuideCopyDialog.tsx'],{encoding:'utf8'});
  }
}]:[], root:'apps/web',server:{ host:'127.0.0.1',port:4189,strictPort:true,hmr:false } });
const widths=[320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1599,1600,1920,2560];
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=enter?'.local/launch/v4-enter/'+variant+'/'+engine.name()+'-'+theme:changed?'../docs/refinement/read-pages/copy-version/'+variant+'/'+engine.name()+'-'+theme+(en?'-en':''):'../docs/refinement/'+(replay?(en?'copy-retry/en':'copy-retry'):'guide')+'/'+variant+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4189',colorScheme:theme,viewport:{width:390,height:844},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(25000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
 const guide={id:'example',author:{handle:'mai-an'},version:3,title:'Hai ngày bên sông Hoài',visibility:'public',cover:place.photo,destination:'Hội An',travelMonth:'2026-06',publishedAt:1784000000000,costRange:{min:800000,max:1200000},summary:'Một vòng phố cổ rồi qua Cẩm Kim bằng xe đạp.',tips:'Đi từ sớm để tránh nắng. Nhớ mang tiền lẻ đi đò.',itinerary:[{label:'Ngày 1',placeIds:[place.id],stops:[{title:place.name,placeId:place.id,time:'06:00'},{title:'Ăn cao lầu'}]},{label:'Ngày 2',placeIds:[],stops:[{title:'Làng mộc Kim Bồng'}]}]};
 const attempts=[],publications=[];
 let source='original',checks=0;
 const receipts=new Map();
 const trip={id:'copy-1',title:guide.title,destination:guide.destination,state:'OPEN',revision:1,timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-15',endDate:'2026-12-16'};
 await page.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 if(changed&&path==='/trips/copy/status'){
   checks++;
   const original=attempts[0];
   assert.deepEqual(r.request().postDataJSON(),original);
   if(source==='timeout')return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:'test'}});
   return r.fulfill({json:source==='absent'?null:{id:'copy-1'}});
 }
 if(changed&&path==='/guides/example'&&source!=='original'){
   if(source==='removed')return r.fulfill({status:404,json:{code:'unavailable',requestId:'test'}});
   return r.fulfill({json:{...guide,version:4,title:'Cẩm nang mới'}});
 }
 if(replay&&path==='/trips/copy'){
   const input=r.request().postDataJSON();attempts.push(input);
   const key=r.request().headers().authorization+'/'+input.operationId;
   if(!receipts.has(key))receipts.set(key,{id:'copy-'+(receipts.size+1),input});
   const record=receipts.get(key);
   assert.deepEqual(record.input,input);
   if(attempts.length===1)return r.abort('failed');
   return r.fulfill({json:{id:record.id}});
 }
 if(replay&&path.match(/^\/trips\/copy-\d+$/))return r.fulfill({json:{trip:{...trip,id:path.split('/')[2]},role:'OWNER',activities:[]}});
 if(path==='/trips/copy'){attempts.push(r.request().postDataJSON());return r.fulfill({status:503,json:{code:'authority-unavailable'}})}
 if(path==='/guides'&&r.request().method()==='POST'){
   report.unexpectedPost=true;
   if(enter){
     publications.push(r.request().postDataJSON());
     if(variant==='after'&&publications.length===1)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
     return r.fulfill({json:{id:'example'}});
   }
 }
 await r.fulfill({json:path==='/places'?list([place]):path==='/guides/example'?guide:path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([])});
 });
 if(en)await page.addInitScript(()=>localStorage.setItem('tripmate.language','en'));
 await page.goto('/community');
 const login=()=>page.evaluate(async restore=>{
   const {useSession}=await import('/src/lib/session.ts');
   if(restore)(await import('/src/state/workspace.ts')).useWorkspace.getState().setActor('linh');
   useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
 },enter);
 await login();await page.locator('.tm-mobile-bottom button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 const go=id=>page.evaluate(id=>{history.pushState({},'', '/guides/'+id);dispatchEvent(new PopStateEvent('popstate'))},id);
 const btn=name=>page.getByRole('button',{name,exact:true});
 if(enter){
   await go('new');
   for(const name of ['title','destination','summary','tips'])await page.locator('[name='+name+']').fill(guide[name]);
   await page.getByLabel('Điểm dừng 1',{exact:true}).fill('Ghé chợ Hội An');
   const field=theme==='dark'?'title':'destination';
   await page.locator('.tm-write-guide select').selectOption('public');
   await page.locator('[name='+field+']').press('Enter');
   await page.waitForTimeout(450);
   console.log('ENTER',variant,engine.name(),field,publications.length);
   if(engine===chromium&&theme==='dark')await page.screenshot({path:'.local/launch/v4-enter-guide-'+variant+'.png'});
   if(variant==='after'){
     assert.equal(publications.length,0);
     const tips=page.locator('[name=tips]');
     await tips.press('End');
     await tips.press('Enter');
     assert((await tips.inputValue()).includes('\n'));
     await page.locator('.tm-write-guide').evaluate(form=>form.requestSubmit());
     await page.waitForTimeout(100);
     assert.equal(publications.length,0);
     await btn('Xuất bản cẩm nang').press('Enter');
     const retry=btn('Thử xuất bản lại');
     await retry.waitFor();
     assert.equal(publications.length,1);
     await page.goto('/community');
     await login();
     await page.locator('.tm-mobile-bottom button').waitFor();
     await go('new');
     await retry.waitFor();
     assert.equal(publications.length,1);
     await retry.press('Space');
     await page.waitForURL('**/guides/example');
     assert.equal(publications.length,2);
     assert.deepEqual(publications[0],publications[1]);
     assert.equal(publications[0].visibility,'public');
     assert.equal(await page.evaluate(()=>sessionStorage.getItem('tripmate.tab.guide.v1')),null);
     assert.deepEqual(report.errors,[]);
   }
   await page.locator('.tm-guide-day').last().waitFor();
   await page.waitForLoadState('networkidle');
   assert.deepEqual(report.errors,[]);
   return;
 }
 await go('example');
 await page.locator('.tm-guide-day').last().waitFor();
 await page.locator('.tm-guide-lead img').evaluate(el=>el.decode());
 async function check(state){
 for(const width of widths){
 await page.setViewportSize({width,height:width>800?900:844});
 const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.tm-guide-intro,.tm-guide-day,.tm-guide-visit,.tm-write-guide,[role=dialog],.tm-guide-route')].some(e=>e.scrollWidth>e.clientWidth+1));
 report.matrix.push({width,state,overflow});
 if(width===390||width===1440)await shot(state+width);
 }
 await page.setViewportSize({width:390,height:844});
 }
 if(replay){
   const date=page.locator('[name=startDate]');
   const open=async()=>{await btn(en?'Create my own trip':'Tạo chuyến riêng').click();await date.waitFor()};
   const submit=async()=>{
     const sent=page.waitForRequest(req=>req.url().endsWith('/trips/copy'));
     await page.locator('dialog button.tm-primary').click();
     await sent;
   };
   await open();await date.fill(trip.startDate);await submit();
   await page.locator('dialog [role=alert]').waitFor();
   if(changed){
     await page.keyboard.press('Escape');
     await date.waitFor({state:'hidden'});
     const reopen=async status=>{
       source=status;
       await page.reload({waitUntil:'domcontentloaded'});await login();
       if(status!=='removed')await page.locator('.tm-guide-day').last().waitFor();
       const selector=variant==='before'?'.tm-guide-story .tm-message':'.tm-copy-result';
       if(variant==='after'||status==='removed')await page.locator(status==='timeout'?'.tm-guide-story .tm-message':selector).waitFor();
       for(const width of [320,390,768,1440]){
         await page.setViewportSize({width,height:844});
         const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
         assert(!overflow);
         report.matrix.push({width,status,overflow});
         if(width===390)await shot(status);
       }
     };
     const link=page.locator('.tm-copy-result a[href="/trips/copy-1/planner"]');
     if(variant==='after'){
       await reopen('timeout');
       source='updated';
       await page.locator('.tm-guide-story .tm-message button').click();
       await link.waitFor();
       await reopen('absent');
       assert.equal(await link.count(),0);
       assert.equal(await page.locator('.tm-copy-result a').getAttribute('href'),'/guides/example?version=3');
     }
     await reopen('updated');
     assert.equal(await link.count(),variant==='after'?1:0);
     await reopen('removed');
     assert.equal(await page.locator('.tm-guide-day').count(),0);
     assert.equal(await link.count(),variant==='after'?1:0);
     if(variant==='after'){
       await link.click();
       await page.waitForURL('**/trips/copy-1/planner');
       await page.locator('.tm-plan-timeline').waitFor();
     }
     assert.equal(attempts.length,1);
     assert.deepEqual(report.errors,[]);
     await writeFile(dir+'/report.json',JSON.stringify({...report,checks,writes:attempts.length},null,2)+'\n');
     console.log('PASS',variant,engine.name(),theme,{checks,writes:attempts.length});
     return;
   }
   await shot('lost');
   await page.keyboard.press('Escape');await date.waitFor({state:'hidden'});
   await page.reload();await login();await page.locator('.tm-guide-day').last().waitFor();
   await open();report.restored=await date.inputValue();
   if(variant==='after'){
     await btn(en?'Check & retry':'Kiểm tra & thử lại').waitFor();
     assert.match(await page.locator('dialog [role=status]').innerText(),en?/No confirmation yet/:/Chưa nhận được xác nhận/);
   }
   await shot('reopened');
   if(!report.restored)await date.fill(trip.startDate);
   await submit();await page.waitForURL('**/trips/copy-*/planner');
   report.duplicates=receipts.size-1;
   report.sameIntent=attempts[0].operationId===attempts[1].operationId;
   await page.locator('.tm-plan-timeline').waitFor();await shot('confirmed');
   await go('example');await open();
   assert.equal(await date.inputValue(),'');
   await date.fill(trip.startDate);await submit();await page.waitForURL('**/trips/copy-*/planner');
   await page.locator('.tm-plan-timeline').waitFor();
   assert(page.url().endsWith('/trips/copy-'+receipts.size+'/planner'));
   report.fresh=attempts[2].operationId!==attempts[1].operationId;
   await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
   console.log(engine.name(),theme,report.duplicates,report.restored,report.fresh);
   assert.deepEqual(report.errors,[]);
   if(variant==='after'){assert.equal(report.duplicates,0);assert.equal(report.restored,trip.startDate);assert(report.fresh&&report.sameIntent)}
   return;
 }
 await check('reader');
 await btn('Tạo chuyến riêng').click();
 const date=page.locator('[name=startDate]');
 await date.waitFor();await check('copy');
 if(variant==='after'){
 for(const value of ['2026-12-15','2026-12-15','2027-01-03']){
 await date.fill(value);await page.locator('dialog button.tm-primary').click();await btn('Kiểm tra & thử lại').waitFor();assert.equal(await date.inputValue(),value)
 }
 assert.equal(attempts[0].operationId,attempts[1].operationId);assert.notEqual(attempts[1].operationId,attempts[2].operationId);assert(attempts.every(x=>x.version===3));report.retry=true;
 }
 await page.keyboard.press('Escape');await date.waitFor({state:'hidden'});
 await go('new');
 for(const field of ['title','destination','summary','tips']){
 if(field==='summary'&&variant==='before')await page.getByText('Thêm lời giới thiệu và kinh nghiệm').click();
 await page.locator('[name='+field+']').fill(guide[field]);
 }
 await page.getByLabel('Điểm dừng 1',{exact:true}).fill('Ghé chợ Hội An');
 await page.evaluate(()=>window.scrollTo(0,0));await check('editor');
 if(variant==='after'){
 await btn('Xem trước').click();await page.locator('.tm-guide-day').waitFor();await check('preview');
 await btn('Tiếp tục viết').click();assert.equal(await page.locator('[name=tips]').inputValue(),guide.tips);assert(!report.unexpectedPost);report.draft=true;
 await page.getByLabel('Điểm dừng 1',{exact:true}).fill(place.name);
 await page.locator('.tm-stop-matches button').first().click();await btn('Xem trước').click();
 await page.locator('.tm-preview-place img').evaluate(el=>el.decode());await shot('linked390');assert(!report.unexpectedPost);report.linked=true;
 }
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 const issues=report.matrix.filter(x=>x.overflow);
 console.log(engine.name(),theme,report.errors,issues);
 if(variant==='after'){assert.deepEqual(report.errors,[]);assert.deepEqual(issues,[])}
 } finally {await browser.close()}
}
try{
 await server.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme);
 }
}finally{await server.close()}
