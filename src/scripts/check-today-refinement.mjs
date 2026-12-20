import assert from 'node:assert/strict';
import { mkdir,writeFile,readFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

import {execFileSync} from 'node:child_process';
const quick=process.argv.includes('--quick-v5');
const conflict=process.argv.includes('--conflict');
const custom=process.argv.includes('--capture-custom');
const capture=custom||process.argv.includes('--capture-trip');
const slowVisited=process.argv.includes('--slow-visited');
const touchCheck=process.argv.includes('--touch-check');
const checkTap=touchCheck||slowVisited||process.argv.includes('--check-tap');
const retryMap=process.argv.includes('--retry-map');
const locations=retryMap||process.argv.includes('--locations');
const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
const server = await createServer({plugins:(locations||custom||checkTap)&&variant==='before'?[{
 name:'location-baseline',enforce:'pre',
 load(id){
   if(touchCheck&&id.endsWith('/features/Trips.tsx'))return execFileSync('git',['show','bca9682:src/apps/web/src/features/Trips.tsx'],{encoding:'utf8'});
   if(checkTap&&id.endsWith('/features/Trips.tsx'))return execFileSync('git',['show','4ac6907:src/apps/web/src/features/Trips.tsx'],{encoding:'utf8'});
   if(retryMap&&id.endsWith('/features/Trips.tsx'))return execFileSync('git',['show','f30988a:src/apps/web/src/features/Trips.tsx'],{encoding:'utf8'});
   if(custom&&/\/features\/(Trips|Community)\.tsx$/.test(id))return execFileSync('git',['show','5850248:src/apps/web/src/features/'+id.split('/').at(-1)],{encoding:'utf8'});
   if(id.endsWith('/features/Trips.tsx'))return execFileSync('git',['show','479877b:src/apps/web/src/features/Trips.tsx'],{encoding:'utf8'});
 }
}]:[], root:'apps/web',server:{ host:'127.0.0.1',port:4189,strictPort:true,hmr:false } });
const widths=[320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1599,1600,1920,2560];
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(checkTap?'.local/launch/v4-check-tap':retryMap?'.local/launch/v4-retry-map':custom?'.local/launch/v4-capture-custom':(process.argv.includes('--local')?'.local/launch/v4-regression/':'../docs/refinement/')+(locations?'locations':'today'))+'/'+variant+'/'+engine.name()+'-'+theme;
 if(!capture||custom)await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 for(const state of quick?['active']:touchCheck?(engine===chromium?['clock','double','waiting']:['double','waiting']):slowVisited?['two']:checkTap?['clock','double','waiting']:retryMap?['failed','custom','removed']:custom?(variant==="after"?["custom","changed"]:["custom"]):capture||conflict?['active']:locations?['custom','invalid','zero','known']:['active','empty','done','upcoming','past','undated','none']){
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4189',colorScheme:theme,viewport:{width:390,height:844},hasTouch:touchCheck,reducedMotion:'reduce'});
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const place={coordinates:state==='invalid'?[95,200]:state==='zero'?[0,0]:[15.883,108.333],id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
 await page.clock.setFixedTime(new Date(state==='clock'?'2026-12-13T02:00:59.800Z':'2026-12-13T01:30:00Z'));
 const startDate={upcoming:'2026-12-15',past:'2026-12-01',undated:null}[state]===undefined?'2026-12-13':({upcoming:'2026-12-15',past:'2026-12-01',undated:null})[state];
 const trip={id:'demo',title:'Hội An cuối tuần',destination:'Hội An',state:'OPEN',timezone:'Asia/Ho_Chi_Minh',revision:1,startDate,endDate:startDate};
 const entry={available:true,id:trip.id,trip,role:'OWNER'};
 const activities=state==='empty'?[]:['Ăn sáng','Dạo phố cổ','Uống cà phê bên sông'].map((title,i)=>({title,id:'stop'+i,time:['07:00','09:00',null][i],date:startDate,dayIndex:1,placeId:i===1?place.id:null}));
 if(quick)activities[1].photoSuggestionId='idea';
 if(quick)activities[1].previousSlot={date:startDate,time:'08:45',revision:1,source:'EDITOR'};
 if(checkTap){
   activities[1].placeId=null;
   activities[2].title='Ghé bến thuyền';
   activities[2].time='09:30';
 }
 if(custom||state==='custom')Object.assign(activities[1],{placeId:null,location:'Quán ven sông & chợ đêm'});
 const visited=state==='done'?activities.map(s=>s.id):['stop0'];
 const written=[],reminders=[];
 let placeReads=0,tripReads=0;
 const held=Promise.withResolvers();
 await page.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 if(quick&&path==='/trips/demo/suggestions/idea/photo')return r.fulfill({body:await readFile('apps/web/public/assets/catalog/hoi-an.webp'),contentType:'image/webp'});
 if(retryMap&&path==='/places'){
   placeReads++;
   if(placeReads===2)await held.promise;
   if(state==='removed')return r.fulfill({json:list([])});
   if(placeReads===1)return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
 }
 if(path==='/trips/demo')tripReads++;
 if(slowVisited&&path.endsWith('/private')&&written.length)await held.promise;
 if(path.startsWith('/operations/'))return r.fulfill({status:404,json:{code:'not-found'}});
 if(path.endsWith('/apply')){
 const data=r.request().postDataJSON();written.push(data);
 if(conflict && (written.length===1 || written.length===3)){
   trip.revision++;
   if(written.length===1)activities[1].title='Dạo phố sau mưa';
   return r.fulfill({status:409,json:{code:'conflict',requestId:crypto.randomUUID(),currentRevision:trip.revision}});
 }
 if(checkTap&&state==='waiting')await held.promise;
 if(!checkTap&&written.length===1)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
 if(data.action==='reminder'){
 const c=data.change;
 if(c.kind==='add')reminders.push({text:c.text,id:data.operationId,done:false});
 if(c.kind==='mark')reminders[0].done=c.done;
 if(c.kind==='remove')reminders.pop();
 }else visited.push(data.stopId);return r.fulfill({json:{status:'confirmed',revision:1}});
 }
 await r.fulfill({json:path==='/saved'?list([{id:place.id,available:true}]):path==='/places'?list([place]):path==='/trips'?list(state==='none'?[]:[entry]):path.endsWith('/private')?{visited,stopNotes:{},reminders}:path.endsWith('/overview')?{sharedActual:{},budget:null,members:[{uid:'linh',name:'Linh'},{uid:'an',name:'An'}],canManage:true}:path==='/trips/demo'?{...entry,activities}:path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([])});
 });
 await page.goto(retryMap||checkTap?'/today':'/community');
 const login=()=>page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
 await login();await page.locator('.tm-mobile-bottom button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 const go=id=>page.evaluate(id=>{history.pushState({},'', '/today');dispatchEvent(new PopStateEvent('popstate'))},id);
 const btn=name=>page.getByRole('button',{name,exact:true});
 if(!retryMap&&!checkTap)await go('today');
 await page.locator('.tm-first-journey,[data-today-backdrop]').waitFor();
 if(state==='active'||locations||custom)await btn('Đã ghé').waitFor();
 await page.evaluate(()=>Promise.all([...document.querySelectorAll('.tm-today-content img')].map(i=>i.decode())));
 if(quick){
   await page.waitForFunction(()=>document.querySelector('.tm-next-description .tm-proposal-photo img')?.naturalWidth>0);
   const origin=page.locator('.tm-next-description a:has(.tm-proposal-photo)');
   assert.equal(await origin.getAttribute('href'),'/places/'+place.id);
   await shot('next-photo');
   const link=page.locator('a:has(.tm-slot-change)');
   assert.equal(await link.getAttribute('href'),'/trips/demo/planner?stop=stop1');
   assert.match(await link.innerText(),/08:45.*09:00/s);
   await btn('Ghi chi phí').click();
   const panel=page.locator('.tm-dialog-expense');
   await panel.getByText(trip.title,{exact:true}).waitFor();
   await panel.getByLabel('Số tiền',{exact:true}).fill('10001');
   await btn('Lưu khoản chi').waitFor();
   assert.equal(written.length,0);
   await shot('quick');
   await page.close();
   continue;
 }
 if(checkTap){
   const next=page.locator('.tm-next-stop h2');
   const check=btn('Đã ghé');
   await check.waitFor();
   await page.waitForTimeout(250);
   assert.equal(await next.innerText(),activities[1].title);
   const box=await check.boundingBox();
   const x=box.x+box.width/2,y=box.y+box.height/2;
   await page.mouse.move(x,y);
   if(slowVisited){
     try{
       await check.click();
       await next.filter({hasText:activities[2].title}).waitFor();
       await page.waitForTimeout(500);
       await check.press('Enter');
       await page.locator('.tm-checkin-receipt').filter({hasText:activities[2].title}).waitFor();
       await page.waitForTimeout(250);
       const done=page.locator('.tm-today-timeline li[data-stop=visited]');
       console.log('VISITED',engine.name(),theme,await done.count());
       assert.equal(await done.count(),variant==='before'?2:3);
       assert.equal(await check.count(),variant==='before'?1:0);
       assert.deepEqual(written.map(w=>w.stopId),['stop1','stop2']);
     }finally{held.resolve()}
     await page.locator('.tm-today-timeline li[data-stop=visited]').nth(2).waitFor();
     await page.close();
     continue;
   }
   if(touchCheck){
     await page.evaluate(()=>{
       window.presses=[];
       document.addEventListener('click',event=>{
         if(event.target.closest('.tm-next-stop button.tm-primary'))window.presses.push([event.detail,Math.round(performance.now())]);
       },true);
     });
     if(state==='clock'){
       const cdp=await page.context().newCDPSession(page);
       await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
       await page.clock.setFixedTime(new Date('2026-12-13T02:01:00.000Z'));
       await next.filter({hasText:activities[2].title}).waitFor();
       await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     }else{
       await page.touchscreen.tap(x,y);
       try{
         if(state==='waiting')await page.waitForFunction(()=>document.querySelector('.tm-next-stop button.tm-primary')?.disabled);
         else await next.filter({hasText:activities[2].title}).waitFor();
         await page.touchscreen.tap(x,y);
       }finally{held.resolve()}
     }
     await page.waitForTimeout(550);
     const clicks=await page.evaluate(()=>window.presses);
     console.log('TOUCH',engine.name(),theme,state,clicks,written.map(w=>w.stopId));
     if(variant==='after'){
       assert.deepEqual(written.map(w=>w.stopId),state==='clock'?[]:['stop1']);
       const [sync]=await Promise.all([
         page.waitForResponse(r=>r.url().endsWith('/demo/private')),
         page.waitForResponse(r=>r.url().endsWith('/demo/apply')),check.tap(),
       ]);
       assert.equal(sync.status(),200);
       await sync.finished();
       await page.locator('.tm-checkin-receipt').filter({hasText:activities[2].title}).waitFor();
       assert.deepEqual(written.map(w=>w.stopId),state==='clock'?['stop2']:['stop1','stop2']);
     }
     await page.close();
     continue;
   }
   if(state==='clock'){
     await page.mouse.down();
     await page.clock.setFixedTime(new Date('2026-12-13T02:01:00.000Z'));
     await next.filter({hasText:activities[2].title}).waitFor();
     await page.mouse.up();
   }else{
     await page.mouse.click(x,y);
     if(state==='waiting'){
       try{
         await page.waitForFunction(()=>document.querySelector('.tm-next-stop button.tm-primary')?.disabled);
         await page.mouse.click(x,y);
       }finally{held.resolve()}
     }
     await next.filter({hasText:activities[2].title}).waitFor();
     if(state==='double'){
       await page.mouse.down({clickCount:2});
       await page.mouse.up({clickCount:2});
     }
   }
   await page.waitForTimeout(350);
   console.log('CHECK',engine.name(),theme,state,written.map(w=>w.stopId));
   const expected=state==='clock'?[]:['stop1'];
   if(variant==='before'&&state!=='waiting')expected.push('stop2');
   assert.deepEqual(written.map(w=>w.stopId),expected);
   if(variant==='after'){
     assert(await check.evaluate(button=>!button.dispatchEvent(new KeyboardEvent('keydown',
       {key:'Enter',repeat:true,bubbles:true,cancelable:true}))));
     await Promise.all([page.waitForResponse(r=>r.url().endsWith('/demo/apply')),check.press('Enter')]);
     await page.waitForTimeout(250);
     assert.deepEqual(written.map(w=>w.stopId),[...expected,'stop2']);
   }
   await page.close();
   continue;
 }
 if(retryMap){
   const next=page.locator('.tm-next-stop');
   const maps=next.locator('a[href*="/maps/"]');
   const retry=next.locator('.tm-retry-place');
   await page.waitForTimeout(400);
   assert.equal(placeReads,1);
   if(state==='custom'){
     assert.equal(new URL(await maps.getAttribute('href')).searchParams.get('query'),activities[1].location);
     assert.equal(await retry.count(),0);
   }else{
     assert.equal(await maps.count(),0);
     if(state==='failed'&&engine===chromium&&theme==='dark')await page.screenshot({path:'.local/launch/v4-retry-map-'+variant+'.png'});
     if(variant==='after'){
       const reminder=page.getByRole('textbox',{name:'Việc cần nhớ'});
       await reminder.fill('Giữ nháp');
       const reads=tripReads;
       if(state==='failed'){
         await retry.waitFor();
         await page.setViewportSize({width:320,height:780});
         await page.evaluate(async()=>{(await import('/src/lib/language.ts')).useLanguage.getState().select('en')});
         await next.getByRole('button',{name:'Reload place'}).waitFor();
         assert(await next.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
         const rect=await retry.boundingBox();
         try{
           await retry.click();
           await page.waitForTimeout(150);
           const action=await page.evaluate(({x,y,width,height})=>
             document.elementFromPoint(x+width/2,y+height/2)?.closest('button')?.className,rect);
           assert(action?.includes('tm-retry-place'));
           assert(await retry.isDisabled());
           await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
           assert.equal(written.length,0);
         }finally{held.resolve()}
         assert.equal(new URL(await maps.getAttribute('href')).searchParams.get('destination'),place.coordinates.join(','));
         assert.equal(placeReads,2);
         assert.equal(await retry.count(),0);
       }else{
         await next.getByText('Địa điểm không còn trong danh mục.').waitFor();
         assert.equal(await retry.count(),0);
       }
       assert.equal(tripReads,reads);
       assert.equal(await page.locator('.tm-today-rail input').first().inputValue(),'Giữ nháp');
     }else assert.equal(await retry.count(),0);
   }
   assert.deepEqual(written,[]);
   console.log('PASS map',engine.name(),theme,state,placeReads);
   await page.close();
   continue;
 }
 if(conflict){
   const input=page.getByRole('textbox',{name:'Việc cần nhớ'});
   await input.fill('Mang áo mưa');
   for(const button of ['Đã ghé','Thêm việc']){
     const action=page.getByRole('button',{name:button,exact:true});
     await action.click();
     const alert=page.locator('[role=alert]');
     await alert.waitFor();
     if(!process.argv.includes('--baseline')){
       const target=alert.locator('button');
       assert(await target.evaluate(el=>{
         const box=el.getBoundingClientRect();
         return [box.top+2,box.bottom-2].every(y=>el.contains(document.elementFromPoint(box.left+box.width/2,y)));
       }),'conflict action is obscured');
     }
     await shot('conflict'+written.length);
     console.log('recovery actions',await alert.locator('button').count());
     if(process.argv.includes('--baseline'))break;
     await alert.getByRole('button',{name:'Tải lại lịch trình'}).click();
     await alert.waitFor({state:'detached'});
     assert.equal(await input.inputValue(),'Mang áo mưa');
     assert.equal(written.length,button==='Đã ghé'?1:3);
     if(written.length===1)await page.locator('.tm-next-stop h2').filter({hasText:'Dạo phố sau mưa'}).waitFor();
     await action.click();
     if(button==='Đã ghé')await page.locator('.tm-checkin-receipt').waitFor();
     else await page.getByRole('checkbox',{name:'Mang áo mưa'}).waitFor();
     assert.equal(written.at(-1).baseRevision,trip.revision);
   }
   await page.close();
   continue;
 }
 if(capture){
   if(state==='changed')trip.revision++;
   await page.locator('.tm-capture input').setInputFiles({name:'trip.png',mimeType:'image/png',buffer:await page.screenshot()});
   await page.locator('.tm-dialog-composer').waitFor();
   if(custom){
     const label=activities[1].location;
     const unlink=btn('Bỏ liên kết chuyến đi');
     await unlink.waitFor();
     await page.waitForLoadState('networkidle');
     const hint=page.locator('button.tm-trip-hint').filter({hasText:label});
     assert.equal(await page.evaluate(()=>JSON.stringify(history.state)+decodeURIComponent(location.href)).then(s=>s.includes(label)),false);
     const draft=()=>page.evaluate(async()=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');
       const {location,placeIds}=useWorkspace.getState().scopedPosts['trip:demo'];
       return {location,placeIds};
     });
     assert.deepEqual(await draft(),{location:'',placeIds:[]});
     if(state==='custom')await shot('offer');
     if(variant==='before'||state==='changed')assert.equal(await hint.count(),0);
     else{
       await hint.click();
       const input=page.locator('.tm-location-field input');
       assert.equal(await input.inputValue(),label);
       await shot('selected');
       await input.fill('Bờ sông');
       assert.deepEqual(await draft(),{location:'Bờ sông',placeIds:[]});
       await input.fill('');
       await hint.waitFor();
       await unlink.click();
       assert.equal(await hint.count(),0);
       assert.deepEqual(await draft(),{location:'',placeIds:[]});
     }
     assert.equal(await page.locator('.tm-roll img').count(),1);
     assert.deepEqual(report.errors,[]);
     console.log('PASS',variant,state,engine.name(),theme);
     await page.close();
     continue;
   }
   const hint=page.locator('button.tm-trip-hint').filter({hasText:place.name});
   await hint.waitFor();
   assert.equal(await page.locator('[aria-label="Bỏ địa điểm '+place.name+'"]').count(),0);
   await hint.click();
   await page.locator('[aria-label="Bỏ địa điểm '+place.name+'"]').click();
   await hint.waitFor();
   await btn('Bỏ gợi ý vị trí').click();
   assert.equal(await hint.count(),0);
   assert.equal(await btn('Bỏ liên kết chuyến đi').count(),1);
   assert.equal(await page.locator('.tm-roll img').count(),1);
   assert.deepEqual(report.errors,[]);
   console.log('PASS capture',engine.name(),theme);
   await page.close();
   continue;
 }
 for(const width of widths){
 await page.setViewportSize({width,height:width>800?900:844});
 const data=await page.evaluate(()=>{
 const bottom=q=>Math.round(document.querySelector(q)?.getBoundingClientRect().bottom??0);
 const overflow=[document.documentElement,...document.querySelectorAll('.tm-today-layout,.tm-today-header,.tm-today-timeline li,.tm-next-stop')].some(e=>e.scrollWidth>e.clientWidth+1);
 return {overflow,checkBottom:bottom('[data-today-backdrop] button.tm-primary'),firstRow:bottom('.tm-today-timeline li'),directions:bottom('[href*="/maps/dir/"]')};
 });
 report.matrix.push({width,state,...data});
 if(width===390||width===1440)await shot(state+width);
 }
 if(locations){
   const directions=await page.locator('a[href*="/maps/dir/"]').getAttribute('href',{timeout:300}).catch(()=>null);
   const search=await page.locator('a[href*="/maps/search/"]').getAttribute('href',{timeout:300}).catch(()=>null);
   report[state]={directions,search};
   if(variant==='after'){
    if(state==='known')assert.equal(new URL(directions).searchParams.get('destination'),place.coordinates.join(','));
    else {
      assert.equal(await page.locator('a[href*="/maps/dir/"]').count(),0);
      assert.equal(new URL(search).searchParams.get('query'),state==='custom'?activities[1].location:place.name+', '+place.destination);
      await page.setViewportSize({width:320,height:780});
      await page.evaluate(async()=>{(await import('/src/lib/language.ts')).useLanguage.getState().select('en')});
      await page.getByRole('link',{name:'Find on map'}).waitFor();
      await shot(state+'-en');
    }
   }
 }else if(variant==='after'){
 if(state==='empty'){
 await page.setViewportSize({width:390,height:844});
 await page.locator('.tm-today-content a[href="/trips/new?from=saved&trip=demo"]').click();
 await page.locator('.tm-trip-create').getByText(trip.title).waitFor();
 await btn(place.name).click();
 assert.equal(await page.locator('.tm-create-modes').count(),0);await shot('saved390');
 await Promise.all([page.waitForResponse(res=>res.url().endsWith('/demo/apply')),btn('Thêm vào chuyến đi').click()]);await btn('Thêm vào chuyến đi').waitFor();
 assert.equal(written[0].action,'append-saved');assert.deepEqual(written[0].placeIds,[place.id]);assert.equal(await btn(place.name).getAttribute('aria-pressed'),'true');
 report.saved=true;
 }
 if(state==='active'){
 await page.setViewportSize({width:390,height:844});
 const dir=await page.locator('[href*="/maps/dir/"]').getAttribute('href');assert.equal(new URL(dir).searchParams.get('destination'),place.coordinates.join(','));
 for(let i=0;i<2;i++){await Promise.all([page.waitForResponse(res=>res.url().endsWith('/demo/apply')),btn('Đã ghé').click()]);await btn('Đã ghé').waitFor()}
 await page.locator('[data-today-backdrop]').getByText('Uống cà phê bên sông').waitFor();
 assert.equal(await page.locator('[href*="/maps/dir/"]').count(),0);
 await btn('Đã ghé').click();
 await page.locator('.tm-today-timeline li[data-stop=visited]').nth(2).waitFor();
 assert.equal(written[0].operationId,written[1].operationId);assert.notEqual(written[1].operationId,written[2].operationId);
 assert.deepEqual(written.map(d=>d.stopId),['stop1','stop1','stop2']);report.retry=true;
 await page.getByRole('textbox',{name:'Việc cần nhớ'}).fill('Mang áo mưa');
 await btn('Thêm việc').click();
 await page.getByRole('checkbox',{name:'Mang áo mưa'}).click();
 await page.locator('.tm-reminders input:checked').waitFor();
 await shot('reminder390');await btn('Xóa Mang áo mưa').click();await page.locator('.tm-reminders input[type=checkbox]').waitFor({state:'hidden'});report.reminders=true;
 }
 }
 await page.close();
 }
 if(!capture)await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 const issues=report.matrix.filter(x=>x.overflow||(variant==='after'&&x.state==='active'&&(!x.directions||!x.checkBottom||x.checkBottom>670)));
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
