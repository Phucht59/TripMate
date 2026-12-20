import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { createServer } from 'vite';

const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
import {proposalAddress} from './check-long-address.mjs';
const linkedStop=process.argv.includes('--linked-stop');
const pagedDuplicate=process.argv.includes('--paged-duplicate');
const duplicate=pagedDuplicate||process.argv.includes('--duplicate-place');
const longAddress=process.argv.includes('--long-address');
const stopAddress=process.argv.includes('--stop-address');
const retryDelete=process.argv.includes('--retry-delete');
const lostDelete=retryDelete||process.argv.includes('--delete-outage');
const retryCopy=process.argv.includes('--retry-copy');
const removed=retryCopy||process.argv.includes('--removed');
const notes=stopAddress||lostDelete||removed||process.argv.includes('--notes');
const merge=notes&&process.argv.includes('--merge');
const noteOffline=merge&&process.argv.includes('--note-outage');
const both=noteOffline||merge&&process.argv.includes('--both');
const calendar=process.argv.includes('--calendar');
const clearDay=calendar && process.argv.includes('--unschedule');
const denySave=calendar && process.argv.includes('--deny-save');
const loseRole=denySave || calendar && process.argv.includes('--lose-role');
const beforePlanner = {
 name:'planner-baseline', enforce:'pre',
 load(id){
   for(const file of ['features/Planner.tsx','features/Trips.tsx','state/workspace.ts']){
     if(id.endsWith('/apps/web/src/'+file))return execFileSync('git',['show',(linkedStop?'10500eb':duplicate?'62f95ba':stopAddress?'3511577':longAddress?'81354fd':lostDelete?'019afe2':removed?'21aeccf':notes?'0976f05':calendar?'9628d78':'ce10fe3')+':src/apps/web/src/'+file],{encoding:'utf8'});
   }
 },
};
const server = await createServer({ root:'apps/web',plugins:variant==='before'&&(linkedStop||duplicate||longAddress||notes||calendar||process.argv.includes('--resume'))?[beforePlanner]:[],server:{ host:'127.0.0.1',port:4189,strictPort:true,hmr:false } });
const resume=process.argv.includes('--resume');
const proposals=duplicate||longAddress||process.argv.includes('--suggestions');
const widths=[320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1599,1600,1920,2560];
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=notes?'.local/launch/v4-planner-notes/'+variant+'/'+engine.name()+'-'+theme:calendar?'.local/launch/v4-calendar/'+variant+'/'+engine.name()+'-'+theme:linkedStop||duplicate||resume||longAddress||process.argv.includes('--no-artifacts')?'.local/launch/plan-return/'+variant+'/'+engine.name()+'-'+theme:'../docs/refinement/'+(proposals?'suggestions':'planner')+'/'+variant+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:4189',colorScheme:theme,viewport:{width:390,height:844},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
 const base={id:'stop-one',date:'2026-12-14',dayIndex:null,time:null,placeId:place.id,title:'Dạo phố cổ',sharedNote:'Hẹn ở Chùa Cầu'};
 const idea={...base,id:'idea-one',date:null,title:'Ghé tiệm bánh',placeId:null,location:'Bến sông'};
 const attempts=[],reads=[];
 const checking=Promise.withResolvers(),proceed=Promise.withResolvers();
 const originalNote='Nhớ mang máy ảnh',remoteNote='Nhớ sạc pin',localNote='Mang thêm thẻ nhớ';
 let personal=originalNote,privateReads=0;
 let rev=1,saved,revoked=false,release;
 let pending=duplicate&&theme==='dark',accepted=false,failed=false,supported=false;
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3),id=path.split('/')[2];
   if(loseRole && path==='/trips/short/private')privateReads++;
   if(notes && path==='/trips/short/private'){
     privateReads++;
     if(noteOffline&&privateReads===2)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
     return r.fulfill({json:{stopNotes:{'stop-one':personal}}});
   }
   if(proposals && path.endsWith('/suggestions')){
     reads.push(id);
     if(pagedDuplicate&&!url.searchParams.has('cursor'))return r.fulfill({json:{items:[{id:'other',title:'Chợ',placeId:null,status:'pending',votes:0}],nextCursor:'second'}});
     if(duplicate)return r.fulfill({json:list(pending?[{id:'proposal',title:place.name,placeId:null,status:'pending',supported,votes:Number(supported)}]:[])});
     if(id==='editor'&&variant==='after'&&!failed){failed=true;return r.fulfill({status:503,json:{code:'authority-unavailable'}})}
     if(variant==='after')assert.equal(url.searchParams.get('status'),'pending');
     return r.fulfill({json:list(pending?[{id:'proposal',title:longAddress?attempts.at(-1).location:place.name,placeId:longAddress?null:place.id,status:'pending'}]:[])});
   }
   if(proposals && path==='/trips/'+id){
     const trip={id,title:'Hội An',destination:'Hội An',state:'OPEN',revision:rev,startDate:'2026-12-13',endDate:'2026-12-15',timezone:'Asia/Ho_Chi_Minh'};
     return r.fulfill({json:{trip,role:id==='member'?'COMPANION':id==='editor'?'EDITOR':'VIEWER',activities:accepted?[base,{...idea,title:place.name,placeId:place.id}]:[base]}});
   }
   if(path==='/trips/isolation/private') {
     const isSecond=r.request().headers().authorization==='Bearer local-second';
     if(isSecond)await new Promise(resolve=>setTimeout(resolve,320));
     return r.fulfill({json:{stopNotes:{'stop-one':isSecond?'B · Nhật ký riêng':'A · Nhật ký riêng'}}});
   }
   if(path.includes('/viewer/'))reads.push(path);
   if(lostDelete && rev===2 && path==='/operations/'+attempts[0].operationId){
     return r.fulfill({json:{operationId:attempts[0].operationId,status:'confirmed',revision:rev}});
   }
   if(retryCopy && theme==='dark' && saved && attempts.length===2 && path==='/operations/'+attempts[1].operationId){
     return r.fulfill({json:{operationId:attempts[1].operationId,status:'confirmed',revision:rev}});
   }
   if(path.startsWith('/operations/'))return r.fulfill({status:404,json:{code:'not-found'}});
   if(path.endsWith('/apply')){
     const data=r.request().postDataJSON();attempts.push(data);
     if(denySave){
       assert.equal(data.action,'save-stop');
       rev++;
       return r.fulfill({status:403,json:{code:'role-denied',requestId:crypto.randomUUID()}});
     }
     if(lostDelete){
       if(attempts.length===1){
         if(theme==='dark')rev=2;
         return r.fulfill({status:503,json:{code:'authority-unavailable'}});
       }
       if(rev!==data.baseRevision)return r.fulfill({status:409,json:{code:'conflict',currentRevision:rev}});
       rev++;
       return r.fulfill({json:{operationId:data.operationId,status:'confirmed',revision:rev}});
     }
     if(notes){
       if((removed||merge)&&attempts.length===1){
         rev++;
         personal=both||theme==='light'?remoteNote:originalNote;
         saved={...base,title:'Đi bộ ven sông',time:'10:30',sharedNote:'Hẹn ở cổng chợ'};
         return r.fulfill({status:409,json:{code:'conflict',currentRevision:rev}});
       }
       if(!retryCopy || attempts.length!==2 || theme==='dark'){
         rev++;
         saved={...base,...data.fields,id:data.stopId};
         personal=data.privateNote;
       }
       if(retryCopy && attempts.length===2)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
       return r.fulfill({json:{operationId:data.operationId,status:'confirmed',revision:rev}});
     }
     if(resume){
       await new Promise(resolve=>{release=resolve});
       return r.fulfill({json:{operationId:data.operationId,status:'confirmed',revision:rev+1}});
     }
     if(duplicate){
       if(data.action==='suggest'){
         pending=true;
         return r.fulfill({status:409,json:{code:'suggestion-pending',requestId:crypto.randomUUID()}});
       }
       assert.equal(data.action,'vote');assert.equal(data.suggestionId,'proposal');
       supported=data.support;
       return r.fulfill({json:{operationId:data.operationId,status:'confirmed',revision:rev}});
     }
     if(proposals){
       if(variant==='after' && attempts.length===1)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
       if(data.action==='suggest'){assert.equal(id,'member');pending=true}
       else {assert.equal(id,'editor');assert.equal(data.action,'accept-suggestion');assert.equal(data.suggestionId,'proposal');pending=false;accepted=true;rev++}
       return r.fulfill({json:{operationId:data.operationId,status:'confirmed',revision:rev}});
     }
     if(attempts.length===1){rev=2;return r.fulfill({status:409,json:{code:'revision-conflict',currentRevision:2}})}
     if(!calendar&&attempts.length===2)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
     saved={...base,...data.fields};rev=3;return r.fulfill({json:{status:'confirmed',revision:3}})
   }
   const long=id==='long';
   const trip={id,title:'Hội An cuối tuần',destination:'Hội An',state:'OPEN',revision:rev,startDate:'2026-12-13',endDate:long?'2027-01-02':'2026-12-15',timezone:'Asia/Ho_Chi_Minh'};
   if(linkedStop&&path==='/trips/'+id){
     const unscheduled=id==='ideas';
     const activities=Array.from({length:14},(_,i)=>({
       id:'stop-'+i,date:unscheduled?null:base.date,dayIndex:null,placeId:null,
       title:i===11?'Gặp nhau ở cổng sau':'Điểm dừng '+(i+1),location:i===11?'12 Trần Phú, Hội An':'Đường ven sông',
       sharedNote:'',time:unscheduled?null:String(i+7).padStart(2,'0')+':00'
     }));
     return r.fulfill({json:{trip,role:id==='viewer'?'VIEWER':id==='member'?'COMPANION':'EDITOR',activities}});
   }
   if(lostDelete && path==='/trips/short'){
     reads.push(rev);
     if(variant==='after'&&!retryDelete&&attempts.length){
       checking.resolve();
       await proceed.promise;
     }
     return r.fulfill({json:{trip,role:'EDITOR',activities:rev===1?[base]:[]}});
   }
   if(removed && path==='/trips/short')return r.fulfill({json:{trip,role:'EDITOR',activities:rev===1?[base]:rev===2?[]:[saved]}});
   if(calendar && path==='/trips/short'){
     const relative=(theme==='dark')===(rev===1);
     if(relative)trip.startDate=trip.endDate=null;
     const row={...base,title:rev===2?'Đi bộ ven sông':base.title,date:relative?null:base.date,dayIndex:relative?2:null};
     return r.fulfill({json:{trip,role:loseRole&&rev>1?'COMPANION':'EDITOR',activities:[saved??row]}});
   }
   const json=path==='/places'?list([place]):path.endsWith('/private')?{stopNotes:{'stop-one':'Nhớ mang máy ảnh'}}:
    path.endsWith('/overview')?{sharedActual:{},budget:null}:path==='/trips/'+id?{trip,role:id==='viewer'||(revoked&&id==='alpha')?'VIEWER':id==='editor'?'EDITOR':'OWNER',
      activities:long?[{...base,date:trip.startDate}]:[saved??{...base,title:rev===2?'Đi bộ ven sông':base.title},idea]}:
    path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([]);
   await r.fulfill({json});
 });
 await page.goto('/community');
 const login=()=>page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
 await login();await page.locator('.tm-mobile-bottom button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 const go=id=>page.evaluate(id=>{history.pushState({},'', '/trips/'+id+'/planner');dispatchEvent(new PopStateEvent('popstate'))},id);
 const btn=name=>page.getByRole('button',{name,exact:true});
 const privateNote=async()=>{
   const toggle=page.locator('.tm-stop-field:not([open]):has(.tm-plan-notes)>summary');
   if(await toggle.count())await toggle.click();
   await btn('Chỉ mình tôi').click();
 };
 const revealDate=async()=>{
   const toggle=page.locator('.tm-slot-date[aria-expanded=false]');
   if(await toggle.count())await toggle.click();
 };
 const days=page.locator('.tm-plan-day-list button');
 if(linkedStop){
   if(theme==='light')await page.setViewportSize({width:1440,height:900});
   for(const id of ['editor','member','viewer','ideas']){
     await page.evaluate(id=>{
       history.pushState({usr:{tripOrigin:'post'},key:'link-'+id},'', '/trips/'+id+'/planner?stop=stop-11'+(id==='ideas'?'&ideas=1':''));
       dispatchEvent(new PopStateEvent('popstate',{state:history.state}));
     },id);
     const target=page.getByText('Gặp nhau ở cổng sau',{exact:false}).first();
     await target.waitFor({state:'attached'});
     await page.waitForLoadState('networkidle');
     const current=await target.evaluate(el=>{
       const box=el.getBoundingClientRect();
       const node=el.closest('.tm-plan-row,article');
       return {top:Math.round(box.top),hit:node.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)),
         address:node.innerText.includes('12 Trần Phú'),marked:node.getAttribute('aria-current')==='location'};
     });
     console.log('LINK',variant,engine.name(),theme,id,current);
     if(engine===chromium&&theme==='dark'&&['viewer','editor'].includes(id))
       await page.screenshot({path:'.local/launch/v4-linked-stop-'+id+'-'+variant+'.png'});
     if(variant==='after'){
       assert(current.hit&&current.marked&&current.address);
       const marked=page.locator('[aria-current=location]');
       assert.equal(await marked.count(),1);
       if(id!=='ideas')assert.match(await marked.innerText(),/14\/12/);
       assert(await marked.evaluate(el=>el===document.activeElement));
       assert.equal(await page.locator('.tm-planner-inspector').count(),0);
     }
     await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
   }
   if(variant==='after'){
     await page.evaluate(()=>{
       history.pushState({key:'removed'},'', '/trips/editor/planner?stop=gone');
       dispatchEvent(new PopStateEvent('popstate',{state:history.state}));
     });
     await page.getByText('Hoạt động này không còn trong lịch trình.').waitFor();
     assert.equal(await page.locator('[aria-current=location]').count(),0);
   }
   assert.equal(attempts.length,0);
   assert.deepEqual(report.errors,[]);
   return;
 }
 if(notes){
   if(theme==='light')await page.setViewportSize({width:1440,height:844});
   await go('short');
   await days.nth(1).click();
   const row=page.locator('.tm-plan-timeline .tm-plan-row');
   const title=page.locator('.tm-writing-title input');
   const note=page.locator('.tm-plan-notes textarea');
   const save=page.locator('.tm-plan-save button[type=submit]');
   await row.click();
   await privateNote();
   assert.equal(await note.inputValue(),originalNote);
   if(stopAddress){
     if(variant==='after')await page.locator('.tm-stop-field:has(.tm-place-match)>summary').click();
     await btn('Bỏ địa điểm').click();
     const field=page.locator('.tm-activity-note input[placeholder="Tên hoặc địa chỉ"]');
     const address=await proposalAddress(page,field,save,variant,'stop',engine===chromium&&theme==='dark');
     assert.equal(attempts.length,0);
     if(!address)return;
     const map=page.locator('.tm-activity-note a[target=_blank]');
     assert.equal(new URL(await map.getAttribute('href')).searchParams.get('query'),address);
     await save.click();
     await title.waitFor({state:'detached'});
     assert.equal(attempts.length,1);
     assert.equal(attempts[0].fields.location,address);
     assert.equal(attempts[0].fields.placeId,null);
     assert.equal(attempts[0].privateNote,originalNote);
     await page.waitForLoadState('networkidle');
     await row.click();
     assert.equal(await field.inputValue(),address);
     assert.deepEqual(report.errors,[]);
     console.log('PASS stop address',engine.name(),theme);
     return;
   }
   if(!merge||both||theme==='dark')await note.fill(!merge&&theme==='light'?'':localNote);
   else await page.locator('input[type=time]').fill('11:15');
   const fixed=variant==='after';
   if(lostDelete){
     const dialog=page.locator('.tm-confirm-removal');
     await title.fill('Tên chưa lưu');
     await btn('Xóa hoạt động').click();
     assert((await dialog.innerText()).includes(fixed?base.title:'Tên chưa lưu'));
     await btn('Xác nhận xóa').click();
     await dialog.getByText(fixed?'Chưa xác nhận xóa':'Chưa thể kết nối. Hãy kiểm tra và thử lại.',{exact:true}).waitFor();
     assert.equal(attempts[0].action,'remove-stop');
     if(fixed)assert((await dialog.innerText()).includes(base.title));
     if(!retryDelete&&engine===chromium&&theme==='dark')await page.screenshot({path:'.local/launch/v4-delete-outage-'+variant+'.png',animations:'disabled'});
     if(retryDelete){
       await btn('Thử xóa lại').click();
       await title.waitFor({state:'detached'});
       assert.equal(rev,2);
       assert.equal(attempts.length,theme==='dark'?1:2);
       if(attempts.length===2)assert.deepEqual(attempts[0],attempts[1]);
     }else{
       if(fixed&&theme==='light')await page.keyboard.press('Escape');
       else await dialog.locator('[data-cancel]').click();
       await dialog.waitFor({state:'detached'});
       if(!fixed){
         const unintended=page.waitForResponse(response=>response.url().endsWith('/short/apply'));
         await btn('Kiểm tra & thử lại').click();
         await unintended;
         assert.deepEqual(attempts.map(row=>row.action),['remove-stop','save-stop']);
       }else{
         await page.locator('.tm-plan-save button[type=submit]:disabled').waitFor();
         await checking.promise;
         await page.locator('.tm-activity-note').evaluate(form=>form.requestSubmit());
         proceed.resolve();
         await page.waitForLoadState('networkidle');
         assert.equal(await title.inputValue(),'Tên chưa lưu');
         assert.deepEqual(reads,[1,rev]);
         assert.equal(attempts.length,1);
         await btn(theme==='dark'?'Tạo bản sao từ nháp':'Lưu thay đổi').waitFor();
         assert.equal(await btn('Kiểm tra & thử lại').count(),0);
         assert.equal(await note.inputValue(),theme==='dark'?localNote:'');
       }
     }
     assert.deepEqual(report.errors,[]);
     console.log(engine.name(),theme,reads,attempts.map(row=>row.action));
     return;
   }
   await save.click();
   if(removed){
     const dialog=page.locator('.tm-dialog-conflict');
     const copy=btn('Tạo bản sao từ nháp');
     const resolve=btn('Dùng bản mới làm mốc');
     await (fixed?copy:resolve).waitFor();
     await page.waitForLoadState('networkidle');
     if(!retryCopy&&engine===chromium&&theme==='dark')await page.screenshot({path:'.local/launch/v4-removed-stop-'+variant+'.png',animations:'disabled'});
     assert.equal(attempts.length,1);
     if(fixed){
       assert.equal(await resolve.count(),0);
       if(theme==='light'){
         await btn('Giữ bản nháp').click();
         await title.waitFor();
         await page.locator('.tm-activity-note').evaluate(form=>form.requestSubmit());
         assert.equal(attempts.length,1);
       }
       await copy.click();
     }else await resolve.click();
     await save.waitFor();
     assert.equal(attempts.length,1);
     assert.equal(await note.inputValue(),theme==='dark'?localNote:'');
     await save.click();
     if(retryCopy){
       await btn('Kiểm tra & thử lại').click();
     }
     await title.waitFor({state:'detached'});
     assert.equal(attempts.length,retryCopy&&theme==='light'?3:2);
     if(attempts.length===3)assert.deepEqual(attempts[2],attempts[1]);
     assert.equal(rev,3);
     assert.equal(attempts[1].baseRevision,2);
     assert.notEqual(attempts[1].operationId,attempts[0].operationId);
     assert.deepEqual(attempts[1].fields,attempts[0].fields);
     assert.equal(attempts[1].privateNote,attempts[0].privateNote);
     const reused=attempts[1].stopId===base.id;
     console.log(engine.name(),theme,'reused removed id',reused);
     assert.equal(reused,!fixed);
   }else if(merge){
     const dialog=page.locator('.tm-dialog-conflict');
     await dialog.getByText('Đi bộ ven sông').waitFor();
     const resolve=btn('Dùng bản mới làm mốc');
     if(both&&fixed){
       if(noteOffline){
         const retry=dialog.locator('[role=alert] button');
         await retry.waitFor();
         assert(await resolve.isDisabled());
         assert.equal(attempts.length,1);
         await retry.click();
       }
       await dialog.getByText('Ghi chú riêng cũng đã được sửa ở nơi khác.').waitFor();
       assert(await resolve.isDisabled());
       assert(!await dialog.getByText(remoteNote,{exact:true}).isVisible());
       await dialog.locator('summary').click();
       if(engine===chromium&&theme==='dark')await shot('private-choice');
       assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
       await dialog.getByText(theme==='dark'?remoteNote:localNote,{exact:true}).click();
     }
     await resolve.click();
     await title.waitFor();
     assert.equal(attempts.length,1);
     if(!both&&theme==='dark'&&engine===chromium)await page.screenshot({path:'.local/launch/v4-rebase-notes-'+variant+'.png',animations:'disabled'});
     assert.equal(await title.inputValue(),fixed?'Đi bộ ven sông':base.title);
     await save.click();
     await title.waitFor({state:'detached'});
     const item=attempts[1];
     assert.equal(item.fields.sharedNote,fixed?'Hẹn ở cổng chợ':base.sharedNote);
     assert.equal(item.fields.time,!both&&theme==='light'?'11:15':fixed?'10:30':null);
     const useRemote=both?theme==='dark':theme==='light';
     assert.equal(item.privateNote,fixed&&useRemote?remoteNote:both||theme==='dark'?localNote:originalNote);
   }else{
     await title.waitFor({state:'detached'});
     await page.waitForLoadState('networkidle');
     await row.click();
     await privateNote();
     assert.equal(await note.inputValue(),fixed?personal:originalNote);
     await title.fill('Chỉ đổi tên');
     await save.click();
     await title.waitFor({state:'detached'});
     assert.equal(attempts[1].privateNote,fixed?attempts[0].privateNote:originalNote);
   }
   if(!removed)assert.equal(attempts.length,2);
   assert.deepEqual(report.errors,[]);
   console.log(engine.name(),theme,{merge,both,privateReads,stale:!fixed});
   return;
 }
 if(calendar){
   if(theme==='light')await page.setViewportSize({width:1440,height:844});
   await go('short');
   if(theme==='light')await days.nth(1).click();
   await page.locator('.tm-plan-timeline .tm-plan-row').click();
   const editor=page.locator('.tm-activity-note');
   const title=editor.locator('.tm-writing-title input');
   const save=page.locator('.tm-plan-save button[type=submit]');
   await title.fill('Chụp ảnh phố cổ');
   await editor.locator('input[type=time]').fill('08:20');
   await privateNote();
   const note=editor.locator('.tm-plan-notes textarea');
   await note.fill('Ảnh dành riêng cho mình');
   await save.click();
   if(loseRole&&variant==='after'){
     await page.getByText('Bạn đồng hành',{exact:true}).first().waitFor();
     assert.equal(await page.locator('.tm-activity-note,.tm-conflict-columns').count(),0);
     assert.equal(attempts.length,1);
     await page.waitForLoadState('networkidle');
     assert.equal(privateReads,1);
     console.log('PASS role revoked',engine.name(),theme);
     return;
   }
   await page.locator('.tm-conflict-columns').getByText('Đi bộ ven sông').waitFor();
   await btn('Dùng bản mới làm mốc').click();
   await editor.waitFor();
   await revealDate();
   const day=editor.locator('.tm-slot-editor input[type=number],.tm-slot-editor input[type=date],.tm-calendar-pair input[type=number],.tm-calendar-pair input[type=date]');
   const type=await day.getAttribute('type');
   const nextType=theme==='dark'?'date':'number';
   console.log(engine.name(),theme,type,'expected',nextType,'disabled',await save.isDisabled());
   assert.equal(await title.inputValue(),'Chụp ảnh phố cổ');
   assert.equal(await note.inputValue(),'Ảnh dành riêng cho mình');
   assert.equal(await editor.locator('input[type=time]').inputValue(),'08:20');
   if(!clearDay&&engine===chromium&&theme==='dark')await page.screenshot({path:'.local/launch/v4-calendar-'+variant+'.png',animations:'disabled'});
   if(variant==='after'){
     assert.equal(type,nextType);
     assert(await save.isDisabled());
     await editor.evaluate(form=>form.requestSubmit());
     assert.equal(attempts.length,1);
     if(clearDay){
       await btn('Bỏ ngày và giờ').first().click();
       await revealDate();
       await btn('Lưu vào ý tưởng').waitFor();
       assert.equal(await day.inputValue(),'');
       assert.equal(await editor.locator('input[type=time]').inputValue(),'');
     }else await day.fill(theme==='dark'?'2026-12-15':'3');
   }else assert.notEqual(type,nextType);
   // A confirmed revision reopens the private-note reader. Keep its
   // interception alive until the response has finished, including WebKit.
   const privateRefresh=variant==='after' ? page.waitForResponse(response=>
     rev===3 && new URL(response.url()).pathname==='/v1/trips/short/private') : null;
   await save.click();
   await editor.waitFor({state:'detached'});
   assert.equal(attempts.length,2);
   const item=attempts[1];
   assert.equal(item.baseRevision,2);
   assert.equal(item.fields.time,clearDay?null:'08:20');
   assert.equal(item.privateNote,'Ảnh dành riêng cho mình');
   if(clearDay){
     assert.equal(item.fields.date,null);
     assert.equal(item.fields.dayIndex,null);
     await page.getByText('Chụp ảnh phố cổ',{exact:true}).first().waitFor();
   }else if(variant==='after'){
     assert.equal(item.fields.date,theme==='dark'?'2026-12-15':null);
     assert.equal(item.fields.dayIndex,theme==='dark'?null:3);
     await page.locator('.tm-plan-timeline').getByText('Chụp ảnh phố cổ').waitFor();
   }else assert.deepEqual(item.fields,attempts[0].fields);
   if(privateRefresh){
     const response=await privateRefresh;
     assert.equal(response.status(),200);
     assert.equal(await response.finished(),null);
   }
   assert.deepEqual(report.errors,[]);
   return;
 }
 if(resume){
   const current=()=>days.evaluateAll(items=>items.findIndex(el=>el.hasAttribute('aria-current')));
   const title=page.locator('.tm-writing-title input');
   const note=page.locator('.tm-plan-notes textarea');
   const nav=async id=>{await go(id);await days.nth(2).waitFor()};
   const away=async()=>{
     await page.evaluate(()=>{history.pushState({},'', '/inbox');dispatchEvent(new PopStateEvent('popstate'))});
     await days.first().waitFor({state:'detached'});
   };
   const back=async()=>{await page.goBack();await days.nth(2).waitFor()};
   const open=async text=>{
     await page.locator('.tm-plan-timeline .tm-add-day-stop').click();
     await title.fill(text);
     await privateNote();
     await note.fill(text+' riêng');
   };
   await nav('alpha');
   await days.nth(2).click();
   await page.locator('.tm-plan-ideas-trigger').click();
   await away();await back();
   const day=await current();
   const tray=await page.locator('.tm-plan-ideas-trigger').getAttribute('aria-expanded');
   await days.nth(2).click();
   await open('Chợ đêm');
   await away();await nav('beta');
   await days.nth(1).click();await open('Đón bình minh');
   await away();await nav('alpha');
   console.log('PLAN',engine.name(),theme,{day,tray,preserved:await title.count(),selected:await current()});
   if(variant==='before'){
     assert.equal(day,0);assert.equal(await title.count(),0);return;
   }
   assert.equal(day,2);assert.equal(tray,'true');assert.equal(await current(),2);
   assert.equal(await title.inputValue(),'Chợ đêm');
   assert.equal(await note.inputValue(),'Chợ đêm riêng');
   await page.setViewportSize({width:1440,height:900});
   await page.locator('.tm-planner-inspector').waitFor();
   await page.locator('.tm-planner-inspector footer [type=submit]').click();
   for(let i=0;i<100&&!release;i++)await page.waitForTimeout(20);
   assert(release);
   await away();await nav('beta');
   assert.equal(await current(),1);
   assert.equal(await note.inputValue(),'Đón bình minh riêng');
   const result=page.waitForResponse(r=>r.url().includes('/alpha/apply'));
   release(); await result;await page.waitForTimeout(200);
   assert.equal(await title.inputValue(),'Đón bình minh');
   assert.equal(await note.inputValue(),'Đón bình minh riêng');
   assert.equal(attempts.length,1);
   await away();await nav('alpha');
   assert.equal(await title.count(),0);
   await open('Ghé chợ');
   await away();revoked=true;await go('alpha');
   await page.locator('.tm-reader').waitFor();
   assert.equal(await note.count(),0);
   await away();revoked=false;await nav('alpha');
   assert.equal(await title.count(),0);
   await away();await nav('beta');assert.equal(await title.inputValue(),'Đón bình minh');
   await page.evaluate(async()=>{const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor('new-reader')});
   await title.waitFor({state:'detached'});
   assert.equal(await current(),0);
   assert.deepEqual(report.errors,[]);
   console.log('PASS planner return, delayed save, role and actor changes');
   return;
 }
 if(proposals){
   await page.setViewportSize(duplicate?{width:390,height:844}:{width:320,height:740});
   const tray=page.locator('.tm-plan-ideas-trigger');
   const picker=page.locator('.tm-suggest-place select');
   const row=page.locator('.tm-plan-ideas').getByText(/Phố cổ Hội An/).filter({visible:true}).first();
   await go('member');await tray.click();
   await page.locator('.tm-suggest-place summary').click();
   if(duplicate){
     const field=page.locator('.tm-suggest-place input'),send=btn('Gửi đề xuất');
     const vote=page.locator('.tm-proposal-list > div').filter({hasText:place.name}).locator('.tm-ballot');
     const raw='  PHỐ   cổ Hội An  '.normalize('NFD');
     if(pending&&pagedDuplicate)await page.locator('.tm-plan-ideas').getByText('Tải thêm',{exact:true}).click();
     if(pending)await vote.waitFor();
     await field.fill(raw);
     const capture=async()=>{
       if(!pagedDuplicate&&engine===chromium&&theme==='dark')await page.screenshot({path:'.local/launch/v4-planner-duplicate-'+variant+'.png'});
     };
     if(variant==='before'||theme==='light'){
       if(theme==='dark')await capture();
       await send.click();
       if(variant==='before'){
         await page.locator('.tm-plan-ideas [role=alert]').waitFor();
         assert.equal(attempts.length,1);
         console.log('BEFORE duplicate',engine.name(),theme,attempts[0].location);
         return;
       }
     }
     const jump=page.locator('.tm-suggest-place').getByText('Xem đề xuất',{exact:true});
     await jump.waitFor();
     await capture();
     assert.equal(await field.inputValue(),raw);
     await field.press('Enter');
     await field.evaluate(el=>el.form.requestSubmit());
     await jump.click();
     await vote.waitFor();
     assert(await vote.evaluate(el=>el===document.activeElement));
     assert.equal(attempts.length,theme==='dark'?0:1);
     await vote.click();
     await page.locator('.tm-ballot[aria-pressed=true]').waitFor();
     assert.equal(attempts.at(-1).support,true);
     assert.equal(attempts.length,theme==='dark'?1:2);
     await picker.selectOption(place.id);
     assert(await send.isEnabled());
     assert.equal(await jump.count(),0);
     assert.deepEqual(report.errors,[]);
     console.log('PASS duplicate',engine.name(),theme);
     return;
   }
   if(longAddress){
     const field=page.locator('.tm-suggest-place input'),send=btn('Gửi đề xuất');
     const location=await proposalAddress(page,field,send,variant,'planner',engine===chromium&&theme==='light');
     assert.equal(attempts.length,0);
     if(!location)return;
     await send.click();
     await page.locator('.tm-plan-ideas [role=alert]').waitFor();
     assert.equal(await field.inputValue(),location);
     await send.click();
     await page.locator('.tm-proposal-list').getByText(location,{exact:true}).waitFor();
     assert.equal(attempts.length,2);
     assert.deepEqual(attempts[0],attempts[1]);
     assert.equal(attempts[0].location,location);
     assert.equal(await field.inputValue(),'');
     assert.deepEqual(report.errors,[]);
     return;
   }
   await picker.selectOption(place.id);
   await btn('Gửi đề xuất').click();
   if(variant==='after'){
     await page.locator('.tm-plan-ideas [role=alert]').waitFor();
     assert.equal(await picker.inputValue(),place.id);
     await btn('Gửi đề xuất').click();
   }
   await row.waitFor();
   if(variant==='after')assert.deepEqual(attempts[0],attempts[1]);
   await shot('sent');
   assert.equal(await page.locator('.tm-plan-ideas .tm-plan-row').count(),0);
   if(variant==='after'){
     assert.equal(await picker.inputValue(),'');
     assert(await btn('Gửi đề xuất').isDisabled());
     assert.equal(await btn('Thêm vào ý tưởng').count(),0);
   }
   await go('editor');await tray.waitFor();
   if(variant==='after'){
     await tray.filter({hasText:'Thử lại'}).waitFor();
     await tray.click();
     await page.locator('.tm-plan-ideas').getByRole('button',{name:/thử lại/i}).click();
     await row.waitFor();await tray.click();
     await tray.filter({hasText:'đề xuất'}).waitFor();
   }else await page.waitForTimeout(400);
   await shot('closed');
   await tray.click();await row.waitFor();await shot('review');
   await page.setViewportSize({width:1440,height:900});await shot('wide');
   await btn(variant==='after'?'Thêm vào ý tưởng':'Đưa vào lịch trình').click();
   await page.locator('.tm-plan-ideas .tm-plan-row').first().waitFor();
   await shot('accepted');
   assert.equal(await page.locator('.tm-plan-ideas .tm-plan-row').count(),1);
   await go('viewer');await page.getByText('Dạo phố cổ',{exact:true}).first().waitFor();
   assert.equal(await picker.count(),0);assert(!reads.includes('viewer'));
   assert.equal(attempts.length,variant==='after'?3:2);assert.notEqual(attempts[0].operationId,attempts.at(-1).operationId);
   assert.deepEqual(report.errors,[]);
   await writeFile(dir+'/report.json',JSON.stringify({...report,reads,actions:attempts.map(a=>a.action),accepted,rev,failed},null,2)+'\n');
   console.log(engine.name(),theme,reads,accepted);return;
 }
 if(process.argv.includes('--actors')){
   const switchActor=uid=>page.evaluate(async uid=>{
     const {useSession}=await import('/src/lib/session.ts');
     const {useWorkspace}=await import('/src/state/workspace.ts');
     useWorkspace.getState().setActor(uid);
     useSession.setState(s=>({user:{uid,getIdToken:async()=>'local-'+uid},verified:true,generation:s.generation+1}));
     return useWorkspace.getState().plannerViews.size===0;
   },uid);
   await switchActor('first');
   await go('isolation');
   const note=page.locator('.tm-plan-notes textarea');
   async function openNote(){
     await days.nth(1).click();
     await page.locator('.tm-plan-timeline .tm-plan-row').click();
     await privateNote();
   }
   await openNote();
   assert.equal(await note.inputValue(),'A · Nhật ký riêng');
   await note.fill('A · Bản nháp chưa lưu');
   const response=page.waitForResponse(r=>r.url().endsWith('/isolation/private')&&r.request().headers().authorization==='Bearer local-second');
   assert(await switchActor('second'));
   await page.locator('.tm-activity-note').waitFor({state:'detached'});
   await response;
   await openNote();
   assert.equal(await note.inputValue(),'B · Nhật ký riêng');
   assert.equal(attempts.length,0);
   assert.deepEqual(report.errors,[]);
   console.log(engine.name(),theme,'isolated',true);
   await writeFile(dir+'/actors.json',JSON.stringify({browser:report.browser,theme,cleared:true,secondOwnNote:true,posts:attempts.length},null,2)+'\n');
   return;
 }
 const selected=page.locator('.tm-plan-day-list [aria-current]');
 const pad=()=>selected.evaluate(el=>el.getBoundingClientRect().bottom-el.querySelector('small').getBoundingClientRect().bottom);
 await page.setViewportSize({width:1917,height:929});await go('long');await days.nth(20).waitFor();await page.waitForTimeout(250);
 report.longPad=await pad();await shot('long');
 await page.setViewportSize({width:1536,height:694});await go('short');await page.waitForFunction(()=>document.querySelectorAll('.tm-plan-day-list button').length===3);
 await page.waitForTimeout(250);await shot('empty');
 if(variant==='before')await days.nth(1).click();else {
   await page.locator('.tm-schedule-idea').click();
   await revealDate();
   assert.equal(await page.locator('.tm-activity-note input[type=date]').inputValue(),'2026-12-13');
   assert.equal(await page.locator('.tm-activity-note').getByLabel('Địa điểm',{exact:true}).inputValue(),'Bến sông');
   await btn('Đóng chi tiết').click();
   await page.locator('.tm-jump-day').click();
   report.idea=true;
 }
 await page.locator('.tm-plan-timeline .tm-plan-row').waitFor();await shot('scheduled');
 for(const width of widths){
   await page.setViewportSize({width,height:844});await page.waitForTimeout(70);
   const row=await selected.evaluate(el=>{
     const count=el.querySelector('small'),r=el.getBoundingClientRect();
     return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,visible:count.clientWidth>2&&r.left>=0&&r.right<=innerWidth+1,pad:Math.round(r.bottom-count.getBoundingClientRect().bottom)};
   });
   report.matrix.push(row);
   if([320,390,768,1024,1440].includes(width))await shot('days-'+width);
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('.tm-plan-timeline .tm-plan-row').click();await page.locator('.tm-activity-note').waitFor();await shot('editor');
 const field=page.locator('.tm-writing-title input');
 await field.fill('Chụp ảnh phố cổ');await page.locator('input[type=time]').fill('08:20');
 await privateNote();const note=page.locator('.tm-plan-notes textarea');assert.equal(await note.inputValue(),'Nhớ mang máy ảnh');
 await note.fill('Ảnh dành riêng cho mình');
 await page.setViewportSize({width:1440,height:844});await page.locator('.tm-planner-inspector').waitFor();await shot('inspector');
 assert.equal(await note.inputValue(),'Ảnh dành riêng cho mình');
 if(variant==='after'){assert.equal(await page.locator('.tm-add-day-stop:visible').count(),0);assert.equal(await field.inputValue(),'Chụp ảnh phố cổ');report.protected=true}
 await btn('Lưu thay đổi').click();await page.locator('.tm-conflict-columns').getByText('Đi bộ ven sông').waitFor();await shot('conflict');
 await btn('Dùng bản mới làm mốc').click();await page.locator('.tm-planner-inspector').waitFor();
 assert.equal(await field.inputValue(),'Chụp ảnh phố cổ');
 await page.locator('.tm-plan-save button').click();await btn('Kiểm tra & thử lại').waitFor();await shot('retry');
 await btn('Kiểm tra & thử lại').click();await page.locator('.tm-plan-timeline').getByText('Chụp ảnh phố cổ').waitFor();
 assert.equal(attempts.length,3);assert.equal(attempts[1].baseRevision,2);assert.deepEqual(attempts[1],attempts[2]);
 assert.equal(attempts[2].privateNote,'Ảnh dành riêng cho mình');assert.equal(attempts[2].fields.time,'08:20');assert.equal(attempts[2].fields.placeId,place.id);
 report.retry=true;
 if(variant==='after'){await go('editor');await page.getByText('Biên tập viên',{exact:true}).waitFor();await page.locator('.tm-add-day-stop').waitFor();assert.equal(await page.locator('.tm-trip-publish').count(),0)}
 await go('viewer');await page.locator('.tm-reader').waitFor();assert.equal(await page.locator('.tm-trip-publish,.tm-add-day-stop,.tm-activity-note').count(),0);
 report.viewerReads=reads;
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 const issues=report.matrix.filter(x=>x.overflow||!x.visible||x.pad<4);
 console.log(engine.name(),theme,report.errors,report.longPad,issues.map(x=>x.width));
 if(variant==='after'){assert.deepEqual(report.errors,[]);assert.deepEqual(reads,[]);assert.deepEqual(issues,[]);assert(report.longPad>=4)}
 } finally {await browser.close()}
}
try{
 await server.listen();
 for(const engine of (process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme);
 }
}finally{await server.close()}
