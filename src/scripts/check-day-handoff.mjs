import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

import {execFileSync} from 'node:child_process';
const phase=process.argv[2];
const zone=process.argv.includes('--zone');
const discard=process.argv.includes('--discard');
const offline=discard || process.argv.includes('--offline');
const during=offline || process.argv.includes('--during-check');
const revoke=process.argv.includes('--revoke');
const camera=process.argv.includes('--camera-midnight');
const unavailable=process.argv.includes('--roster-outage');
const roster=unavailable || process.argv.includes('--expense-roster');
const midnight=roster || camera || process.argv.includes('--expense-midnight');
assert(['before','after'].includes(phase));
assert(!during || camera || (offline && midnight));
assert(!revoke || (midnight && (during || phase==='after')));
assert(!(zone && midnight));
assert(!discard || (phase==='after' && !revoke));
assert(!unavailable || phase==='after');
assert(!roster || !(camera || during || revoke));
const baseline = roster ? '8811905' : zone ? 'd1c897f'
  : offline ? (camera ? '59851a7' : 'd3c3d8f')
  : during ? '76697c6'
  : camera ? 'fc0451c'
  : midnight ? '5852e72'
  : 'f73fc0f';
const entryKind=camera?'camera':'expense';
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4391,watch:null,strictPort:true,hmr:false},
 plugins:phase==='before'?[{name:'before-calendar',enforce:'pre',load(id){
   const file=id.split('/apps/web/src/')[1];
   if(['features/Trips.tsx','features/Planner.tsx'].includes(file) || (midnight && file==='features/Expenses.tsx'))return execFileSync('git',['show',baseline+':src/apps/web/src/'+file],{encoding:'utf8'});
 }}]:[]});
async function run(engine){
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try{
 const dir = roster ? '.local/launch/v4-today-roster/'+(unavailable?'outage':phase)+'/'+engine.name()
   : zone ? '.local/launch/v4-zone/'+phase+'/'+engine.name()
   : discard ? '.local/launch/v4-'+entryKind+'-discard/'+engine.name()
   : offline ? '.local/launch/v4-'+entryKind+'-offline/'+phase+'/'+(revoke?'removed':'allowed')+'/'+engine.name()
   : during ? '.local/launch/v4-picker-check/'+phase+'/'+(revoke?'removed':'allowed')+'/'+engine.name()
   : revoke ? '.local/launch/v4-midnight-revoke/' + entryKind + '/'+engine.name()
   : midnight ? '.local/launch/'+(camera?'v4-camera-midnight':'v4-midnight')+'/'+phase+'/'+engine.name()
   : '../docs/refinement/day-handoff/'+phase+'/'+engine.name();
 await mkdir(dir,{recursive:true});
 const matrix=[],errors=[];
 for(const [width,colorScheme,lang] of [[roster?390:320,'dark','vi'],[1440,'light','en']]){
   const page=await browser.newPage({baseURL:'http://127.0.0.1:4391',timezoneId:zone && engine===chromium ? undefined : 'America/Los_Angeles',colorScheme,viewport:{width,height:844},reducedMotion:'reduce'});
   page.setDefaultTimeout(8000);
   page.on('pageerror',e=>errors.push(e.message));
   const trip={id:'demo',title:'Hội An đón năm mới',destination:'Hội An',state:'OPEN',timezone:'Asia/Ho_Chi_Minh',revision:1,startDate:'2026-12-30',endDate:'2027-01-03'};
   const entry={id:'demo',available:true,role:'OWNER',trip};
   const activities=['Chợ đêm','Bên sông','Đón năm mới'].map((title,i)=>({id:'stop'+i,title,time:'23:59',date:['2026-12-30','2026-12-31','2027-01-01'][i],dayIndex:null,placeId:null}));
   const visited=[],expenses=[];
   let outage=unavailable,resumed=false,removed=false,hold=false;
   const barrier=Promise.withResolvers();
   const reading=Promise.withResolvers();
   if(camera)activities[1].placeId='river';
   if(midnight)trip.endDate='2026-12-31';
   const other={...entry,id:'other',trip:{...trip,id:'other',title:'Đà Nẵng',destination:'Đà Nẵng',startDate:'2027-01-01',endDate:'2027-01-02'}};
   await page.route('**/v1/**',async r=>{
     const path=new URL(r.request().url()).pathname.slice(3);
     if(hold && path.startsWith('/trips')){
       if(path==='/trips/demo')reading.resolve();
       await barrier.promise;
       if(offline)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
     }
     let json={items:[],nextCursor:null};
     if(path.endsWith('/apply')){visited.push(r.request().postDataJSON().stopId);json={status:'confirmed',revision:1}}
     if(camera && path==='/places')json.items.push({id:'river',name:'Bến sông',destination:'Hội An',category:'Cảnh quan'});
     if(path==='/trips'){
       if(!removed)json.items.push(entry);
       if(midnight)json.items.push(other);
     }
     if(path==='/trips/other')json={...other,activities:[]};
     if(midnight && path.endsWith('/expenses') && r.request().method()==='POST'){
       const body=r.request().postDataJSON();
       expenses.push({path,body});
       json={id:'tea',operationId:body.operationId};
     }
     if(removed && path.startsWith('/trips/demo'))return r.fulfill({status:404,json:{code:'NOT_FOUND'}});
     if(path==='/trips/demo')json={...entry,activities};
     if(path.endsWith('/private'))json={visited,stopNotes:{},reminders:[]};
     if(path.endsWith('/overview'))json=midnight?{actual:{VND:200000},privateActual:{VND:200000},members:[],budget:null}:{sharedActual:{},budget:null};
     if(roster && path==='/trips/demo/expenses/overview'){
       if(resumed){reading.resolve();await barrier.promise}
       if(resumed && outage)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
       const departed=resumed && lang==='vi';
       json={...json,sharedActual:{},split:[],canManage:!resumed || departed,
         members:[{uid:'linh',name:'Linh'},departed?{uid:'ha',name:'Hà'}:{uid:'tuan',name:'Tuấn'}]};
     }
     if(path==='/account')json={profile:{handle:'linh',displayName:'Linh',tastes:[]}};
     await r.fulfill({json});
   });
   const device=zone && engine===chromium ? await page.context().newCDPSession(page) : null;
   if(zone){
     await device?.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'});
     activities[2].time='00:00';
     activities.push({...activities[2],id:'dawn',title:'Bình minh',time:'06:00'});
     await page.clock.install({time:new Date('2026-12-31T16:59:10Z')});

   }else await page.clock.setFixedTime(new Date('2026-12-31T16:59:00Z'));
   await page.goto('/today');
   await page.evaluate(async lang=>{
     const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
     const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
     history.replaceState({},'', '/today');dispatchEvent(new PopStateEvent('popstate'));
   },lang);
   const title=page.locator('.tm-next-description h2');
   await title.filter({hasText:'Bên sông'}).waitFor();
   if(zone){
     await page.waitForLoadState('networkidle');
     await page.clock.pauseAt(new Date('2026-12-31T16:59:58Z'));
     await page.clock.runFor(3000);
     const actual=await title.innerText();
     const day=await page.locator('a[href*="planner?day="]').first().getAttribute('href');
     console.log(engine.name(),lang,actual,day);
     matrix.push({width,lang,actual,day});
     if(phase==='after'){
       await title.filter({hasText:'Đón năm mới'}).waitFor();
       assert(day.endsWith('day=2027-01-01'));
       if(device){
         await device.send('Emulation.setTimezoneOverride',{timezoneId:'Pacific/Kiritimati'});
         assert.equal(await page.evaluate(()=>new Intl.DateTimeFormat().resolvedOptions().timeZone),'Pacific/Kiritimati');
       }
       await page.clock.runFor(60000);
       await title.filter({hasText:'Bình minh'}).waitFor();
       await page.clock.resume();
       await page.locator('a[href*="planner?day="]').first().click();
       const chosen=page.locator('.tm-plan-day-list [aria-current]');
       await chosen.waitFor();
       assert((await chosen.innerText()).includes('01/01'));
     }
     await page.close();
     continue;
   }
   const crossMidnight=async()=>{
     const recheck=removed && !hold && page.waitForResponse(r=>r.url().endsWith('/v1/trips') && r.status()===200);
     if(roster || removed || hold)await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
     await page.clock.setFixedTime(new Date('2026-12-31T17:00:01Z'));
     await page.evaluate(resume=>{
       if(resume)dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
       document.dispatchEvent(new Event('visibilitychange'));
     },roster || removed || hold);
     if(hold || roster)return reading.promise;
     if(recheck){
       await recheck;
       await title.filter({hasText:'Đà Nẵng'}).waitFor();
     }
     await page.waitForLoadState('networkidle');
   };
   if(camera){
     const file={name:'tea.png',mimeType:'image/png',buffer:await page.screenshot()};
     const open=async()=>{
       const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.locator('.tm-capture label').click()]);
       await crossMidnight();
       return chooser;
     };
     if(phase==='after'){
       const cancelled=await open();
       await cancelled.element().dispatchEvent('cancel',{bubbles:true});
       await page.locator('.tm-today-header').getByText(/Đà Nẵng/).first().waitFor();
       await page.clock.setFixedTime(new Date('2026-12-31T16:59:00Z'));
       await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
       await title.filter({hasText:'Bên sông'}).waitFor();
     }
     // Playwright Firefox emits a trusted cancel immediately on interception.
     // Delay that event for the selection case only. Cancellation is tested above.
     if(engine===firefox)await page.evaluate(()=>document.addEventListener('cancel',event=>{
       if(event.target.matches('.tm-capture input'))event.stopImmediatePropagation();
     },{capture:true,once:true}));
     removed=revoke;
     hold=during && camera;
     const chooser=await open();
     const detached=await chooser.element().evaluate(el=>!el.isConnected);
     await chooser.setFiles(file);
     if(hold){
       const pending=await page.evaluate(async()=>{
         const {useWorkspace}=await import('/src/state/workspace.ts');
         return [location.pathname,Object.keys(useWorkspace.getState().scopedPosts).length];
       });
       console.log(engine.name(),lang,'checking',pending);
       hold=false;
       barrier.resolve();
       if(phase==='after')assert.deepEqual(pending,['/today',0]);
       if(offline){
         const retry=page.locator('.tm-today-content .tm-message button').first();
         await retry.waitFor();
         assert.equal(await page.locator('.tm-dialog-composer').count(),0);
         if(phase==='after'){
           const drop=page.getByRole('button',{name:lang==='vi'?'Bỏ ảnh':'Remove photo',exact:true});
           await drop.waitFor();
           if(discard)await drop.click();
         }
         await retry.click();
         if(discard)await title.filter({hasText:'Đà Nẵng'}).waitFor();
         await page.waitForLoadState('networkidle');
       }
       if(phase==='after' && revoke)await title.filter({hasText:'Đà Nẵng'}).waitFor();
       if(phase==='after' && !revoke && !discard)await page.locator('.tm-dialog-composer').waitFor();
     }
     await page.waitForLoadState('networkidle');
     const result=await page.evaluate(async()=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');
       const posts=useWorkspace.getState().scopedPosts;
       return {keys:Object.keys(posts),files:posts['trip:demo']?.files.length,hint:history.state?.usr?.capturePlace};
     });
     console.log(engine.name(),lang,'detached',detached,result);
     if(during && phase==='before'){await page.close();continue}
     assert.equal(detached,!during && (revoke || phase==='before'));
     assert.deepEqual(result.keys,discard || revoke || phase==='before'?[]:['trip:demo']);
     if(discard){
       assert.equal(await page.locator('.tm-dialog-composer').count(),0);
     }else if(revoke){
       assert.equal(await page.locator('.tm-dialog-composer').count(),0);
       assert(!await page.getByText(/Hội An/).count());
     }else if(phase==='after'){
       assert.equal(result.files,1);
       assert.equal(result.hint,undefined);
       await page.locator('button.tm-trip-hint').filter({hasText:'Bến sông'}).waitFor();
       await page.locator('.tm-dialog-composer').waitFor();
     }
     matrix.push({width,colorScheme,lang,detached,...result});
     await page.close();
     continue;
   }
   if(midnight){
     const mixed=await page.locator('.tm-today-links').getByText(/200[.,]000/).count();
     await page.locator('.tm-today-shortcuts > button').first().click();
     const box=page.locator('.tm-dialog-expense[open]');
     const amount=box.locator('[name=vnd-display]');
     await amount.fill('48000');
     if(offline)await box.locator('.tm-expense-private').click();
     await box.locator('summary').click();
     await box.locator('[name=note]').fill('Trà cuối năm');
     if(roster){
       if(!unavailable || lang==='en')await box.locator('[name=payer]').selectOption('tuan');
       if(!unavailable || lang==='vi')await box.locator('fieldset input[type=checkbox]').last().check();
       resumed=true;
     }
     await box.locator('summary').click();
     removed=revoke;
     hold=offline;
     await crossMidnight();
     if(roster){
       const save=box.locator('.tm-dialog-footer .tm-primary');
       await save.waitFor();
       const blocked=await save.isDisabled();
       console.log(engine.name(),lang,'blocked while checking',blocked);
       if(!unavailable && engine===chromium && lang==='vi')await page.screenshot({path:'.local/launch/v4-today-roster-'+phase+'.png',animations:'disabled'});
       if(phase==='after')await box.locator('form').evaluate(form=>form.requestSubmit());
       barrier.resolve();
       assert.equal(blocked,phase==='after');
       const repair=box.locator('[role=alert] button');
       if(unavailable){
         await repair.waitFor();
         await page.waitForLoadState('networkidle');
         assert(await save.isDisabled());
         await box.locator('form').evaluate(form=>form.requestSubmit());
         outage=false;
         await repair.click();
         await box.locator('[role=alert] .tm-inline-action').waitFor();
       }
       await repair.waitFor();
       assert(await save.isDisabled());
       assert.equal(expenses.length,0);
       await repair.click();
       assert(await save.isEnabled());
     }
     if(offline){
       hold=false;
       barrier.resolve();
       const retry=page.locator('.tm-today-content .tm-message button').first();
       await retry.waitFor();
       assert.equal(await box.count(),0);
       assert(!await page.getByText(/Hội An/).count());
       if(phase==='after'){
         const drop=page.getByRole('button',{name:lang==='vi'?'Bỏ bản nháp':'Discard draft',exact:true});
         await drop.waitFor();
         if(discard)await drop.click();
       }
       await retry.click();
       if(phase==='after' && !revoke && !discard)await box.waitFor();
       else await title.filter({hasText:'Đà Nẵng'}).waitFor();
       await page.waitForLoadState('networkidle');
     }
     if(!revoke)await page.screenshot({path:dir+'/'+lang+'-handoff.png',animations:'disabled'});
     console.log(engine.name(),lang,'draft',await box.count(),'combined amount shown as shared',mixed);
     assert.equal(expenses.length,0);
     if(discard){
       assert.equal(await box.count(),0);
     }else if(revoke){
       assert.equal(await box.count(),0);
       assert(!await page.getByText(/Hội An/).count());
     }else if(roster || phase==='after'){
       assert.equal(mixed,0);
       assert.equal(await box.locator('.tm-muted').first().innerText(),trip.title);
       assert.equal(await amount.inputValue(),lang==='vi'?'48.000':'48,000');
       assert.equal(await box.locator('[name=note]').inputValue(),'Trà cuối năm');
       await box.locator('.tm-dialog-footer .tm-primary').click();
       await box.waitFor({state:'hidden'});
       assert.equal(expenses.length,1);
       assert.equal(expenses[0].path,'/trips/demo/expenses');
       if(roster){
         assert.equal(expenses[0].body.payerUid,unavailable && lang==='vi'?undefined:'linh');
         assert.deepEqual(expenses[0].body.splitWith,unavailable && lang==='en'?[]:[lang==='vi'?'linh':'tuan']);
       }
       assert.equal(expenses[0].body.originalAmount,48000);
       assert.equal(expenses[0].body.visibility,offline?'private':'shared');
       assert.equal(expenses[0].body.note,'Trà cuối năm');
       await page.locator('.tm-today-header').getByText(/Đà Nẵng/).first().waitFor();
     }else assert.equal(await box.count(),0);
     matrix.push({width,colorScheme,lang,mixed,writes:expenses.length,target:expenses[0]?.path});
     await page.close();
     continue;
   }
   await page.locator('[data-today-backdrop] button.tm-primary').first().click();
   await page.locator('.tm-checkin-receipt').waitFor();
   assert.deepEqual(visited,['stop1']);
   const changeTime=async utc=>{
     await page.clock.setFixedTime(new Date(utc));
     await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
   };
   await changeTime('2026-12-31T17:01:00Z');
   await title.filter({hasText:/^Đón năm mới$/}).waitFor();
   const previousReceipt=await page.locator('.tm-checkin-receipt').count();
   await page.screenshot({path:dir+'/'+lang+'-midnight.png'});
   if(phase==='after')assert.equal(previousReceipt,0);
   await changeTime('2026-12-31T16:59:00Z');
   for(const [day,utc,expected] of [[2,null,trip.title],[3,'2026-12-31T17:01:00Z','Đón năm mới'],[4,'2027-01-01T17:01:00Z',trip.title]]){
     if(utc)await changeTime(utc);
     await title.filter({hasText:new RegExp('^'+expected+'$')}).waitFor();
     const shot=async name=>{
       await page.waitForLoadState('networkidle');
       assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
       await page.screenshot({path:dir+'/'+lang+'-'+day+'-'+name+'.png'});
     };
     await shot('today');
     const stale=day>2&&await page.locator('.tm-checkin-receipt').count()>0;
     await page.locator('a[href^="/trips/demo/planner"]:not([href*="stop="])').first().click();
     const active=page.locator('.tm-plan-day-list [aria-current]');
     await active.waitFor();await shot('planner');
     const actual=await active.locator('span').innerText();
     matrix.push({width,colorScheme,lang,day,actual,stale,previousReceipt,url:new URL(page.url()).search});
     if(phase==='after'){
       assert(actual.includes(['31/12','01/01','02/01'][day-2]),actual);
       assert(!stale);
       await page.locator('.tm-plan-day-list button').first().click();
       assert((await active.innerText()).includes('30/12'));
     }
     await page.goBack();await title.waitFor();
   }
   await page.close();
 }
 await writeFile(dir+'/report.json',JSON.stringify({matrix,errors},null,2));
 assert.deepEqual(errors,[]);console.log(engine.name(),matrix.map(x=>camera?x.files:midnight?x.writes:x.actual));
 }finally{await browser.close()}
}
try{await server.listen();await Promise.all([chromium,webkit,firefox].map(run))}finally{await server.close()}
