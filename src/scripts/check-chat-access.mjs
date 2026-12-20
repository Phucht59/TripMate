import {changeVisibility} from './page-transition.mjs';
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const pageRestore=process.argv.includes('--page-restore');
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
import {proposalAddress} from './check-long-address.mjs';
const longAddress=process.argv.includes('--long-address');
const typedStop=longAddress||process.argv.includes('--typed-stop');
import {checkScheduleKeyboard} from './check-schedule-keyboard.mjs';
import {keyboardPlugin} from './simulate-viewport.mjs';
const scheduleKeyboard=process.argv.includes('--schedule-keyboard');
const movedDay=scheduleKeyboard||process.argv.includes('--moved-day');
const decisions=movedDay||typedStop||process.argv.includes('--decisions');
const fallbackTest=process.argv.includes('--fallback');
const resume=process.argv.includes('--resume-room');
const recovery=process.argv.includes('--shortcut-recovery');
const shortcut=recovery||process.argv.includes('--shortcut');
const foreground=process.argv.includes('--foreground');
const artifacts=!movedDay&&!typedStop&&!foreground&&!process.argv.includes('--no-artifacts');
const port=4383,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-chat-access',plugins:scheduleKeyboard?[keyboardPlugin(variant,'600e915'),{
 name:'schedule-baseline',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(variant==='before'&&['lib/useViewportSpace.ts','features/GroupIdeas.tsx'].includes(file))
     return execFileSync('git',['show','600e915:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:variant==='before'?[{
 name:'chat-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(movedDay||typedStop){
     if(file==='features/GroupIdeas.tsx')return execFileSync('git',['show',(longAddress?'81354fd':movedDay?'889a130':'ce8a0f7')+':src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(fallbackTest){
     if(['lib/api.ts','lib/chatSignal.ts','features/Connections.tsx'].includes(file))
       return execFileSync('git',['show','09d04a0:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(resume){
     if(file==='features/Connections.tsx')return execFileSync('git',['show','b0fa1e8:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(shortcut){
     if(file==='components/tripmate/AdaptiveShell.tsx')return execFileSync('git',['show','cc496f6:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(foreground){
     if(['features/Connections.tsx','components/tripmate/AdaptiveShell.tsx','lib/inboxHint.ts'].includes(file))
       return execFileSync('git',['show','9fb875b:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(['features/Connections.tsx','lib/api.ts'].includes(file))return execFileSync('git',['show','2b903fd:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(process.argv.includes('--no-artifacts')?'.local/launch/transit/':'../docs/refinement/')+ 'chat-access'+'/'+variant+'/' + engine.name()+'-'+theme;
 if(artifacts)await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:decisions?'no-preference':'reduce'});
 if(fallbackTest)await page.addInitScript(()=>{
   const native=window.setInterval.bind(window);
   const clear=window.clearInterval.bind(window);
   const wall=Date.now.bind(Date);
   let offset=0;
   Date.now=()=>wall()+offset;
   const tasks=new Map();
   let seq=0;
   window.setInterval=(fn,ms,...args)=>{
     if(ms!==5000)return native(fn,ms,...args);
     tasks.set(--seq,fn);
     return seq;
   };
   window.clearInterval=id=>{if(!tasks.delete(id))clear(id)};
   window.tickPoll=()=>{offset+=5000;for(const fn of tasks.values())fn();return tasks.size};
 });
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>artifacts&&page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(engine.name(),theme,err.stack??err.message);report.errors.push(err.message)});
 const a={displayName:'Tuấn Phong',handle:'tuan-phong'},b={displayName:'Thanh Nga',handle:'thanh-nga'};
 const group={kind:'trip',id:'group',title:'Nhóm Miền Trung · 5 ngày 4 đêm',members:[a,b,{...b,handle:'nga-2'}],canManage:false};
 if(decisions)group.tripId='circle';
 let idea,shifted=false,accepted=0;
 const activities=typedStop?[
   {id:'manual',title:'Đón nhóm',location:'Bến thuyền',date:'2026-12-12',time:'18:30'},
   {id:'venue',title:'Chợ đêm An Hội',placeId:'market',location:'Chợ đêm An Hội',dayIndex:1},
 ]:[];
 const direct={kind:'direct',id:'direct',participant:a};
 const incoming={...direct,id:'request',canAccept:true,pending:true};
 const waiting={...direct,id:'waiting',pending:true};
 const attachment={type:'trip',available:true,href:'/trips/tour/planner',id:'tour',title:'Tuấn Phong · Một ngày ở Quy Nhơn'};
 const msg=(id,text,sender,extra={})=>({id:String(id),text,sender,mine:!sender,createdAt:Date.UTC(2026,11,13,6,10+id),...extra});
 const chat=[msg(5,'Gặp nhau ở bến xe nhé!',a),msg(4,'Lịch riêng của mình ở Quy Nhơn đây. Đón nắng Eo Gió là điểm đầu tiên nhé!',a,{attachment}),msg(3,'Mình đi cùng nhé.'),msg(2,'',b,{attachment:{available:false}}),msg(1,'Mai ghé Đà Lạt nhé',b)];
 let pointers=0;
 let held,shortcutReads=0,mode='',histories=0;
 if(foreground||process.argv.includes("--head"))for(let i=6;i<25;i++)chat.unshift(msg(i,'QA '+i+' · Đà Lạt',i%2?a:b));
 let access=true,status=200,sent=[],reads=0;
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   const fail=code=>r.fulfill({status:code,json:{code:code===503?'authority-unavailable':'unavailable',requestId:crypto.randomUUID()}});
   if(path==='/trips/circle')return r.fulfill({json:{role:'EDITOR',activities,trip:{title:'Hội An',revision:shifted?2:1,state:'OPEN',startDate:shifted?'2026-12-18':'2026-12-11',endDate:shifted?'2026-12-22':'2026-12-15'}}});
   if(path==='/trips/circle/suggestions')return r.fulfill({json:list(idea?[idea]:[])});
   if(path==='/trips/circle/apply'){
     const data=r.request().postDataJSON();
     if(data.action==='suggest')idea={title:data.location,id:'suggested',votes:0,status:'pending'};
     if(data.action==='vote')Object.assign(idea,{votes:1,supported:true});
     if(data.action==='accept-suggestion'){
       accepted++;
       if(movedDay)assert.equal(data.baseRevision,2);
       assert.equal(data.day,2);
       assert.equal(data.time,'18:30');
       Object.assign(idea,{status:'accepted',stop:{id:'stop',date:shifted?'2026-12-19':'2026-12-12',time:data.time}});
     }
     return r.fulfill({json:{operationId:data.operationId,status:'confirmed',revision:1}});
   }
   if(path==='/inbox/group/messages'){
     if(r.request().method()==='POST'){
       sent.push(r.request().postDataJSON());
       if(status===410){access=false;return fail(404)}
       if(status!==200)return fail(status);
       return r.fulfill({json:{id:'sent'}});
     }
     if(r.request().headers().accept==='application/vnd.tripmate.message-head+json'){
       pointers++;
       if(!access)return fail(404);
       if(status!==200)return fail(status);
       const {id,createdAt}=chat[0];
       return r.fulfill({json:{items:[{id,createdAt}]}});
     }
     histories++;
     if(held)await held;
     if(!access)return fail(404);
     if(fallbackTest&&status===503)return fail(503);
     if(url.searchParams.has('cursor')){
       if(status!==200)return fail(status);
       return r.fulfill({json:list([msg(0,'Gặp lúc tám giờ',a)])});
     }
     return r.fulfill({json:{items:chat,nextCursor:'older'}});
   }
   if(path==='/inbox/group'){
     reads++;
     if(mode==='slow')await new Promise(resolve=>setTimeout(resolve,1100));
     if(!access)return fail(404);
     return r.fulfill({json:group});
   }
   if(mode==='down'&&path==='/community')return fail(503);
   if(path==='/inbox'&&!url.search){
     shortcutReads++;
     if(mode==='down')return fail(503);
     if(mode==='forbidden')return fail(403);
     if(shortcut && variant==='after' && !process.argv.includes('--legacy-directory')){
       const accept='application/vnd.tripmate.inbox-preview+json';
       assert.equal(r.request().headers().accept,accept);
       return r.fulfill({contentType:accept,json:{firstId:access?group.id:direct.id,items:access?[b,group.members[2],a]:[a]}});
     }
   }
   if(path==='/inbox'&&url.search&&mode==='moved')return r.fulfill({json:list([direct])});
   if(path==='/inbox'&&url.search&&mode==='failed')return fail(503);
   const json=path==='/inbox'?list(access?[group,direct]:[direct]):
    path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([]);
   await r.fulfill({json});
 });
 const draft='Chờ mình ở bến thuyền';
 const input=page.locator('.tm-chat-composer textarea'), history=page.locator('.tm-chat-list');
 const send=page.locator('.tm-attachment-trigger');
 const more=history.locator('button').first();
 const denied=page.locator('.tm-inbox-thread > [role=alert]');
 const wait=()=>page.waitForTimeout(320);
 for(const [lang,width] of [['vi',390],['en',1440]]){
   if(shortcut)await page.goto('about:blank');
   await page.setViewportSize({width,height});
   async function start(text=draft){
     status=200;access=true;sent=[];reads=0;
     await page.goto('/inbox/group?trip=tour', { waitUntil:'domcontentloaded', timeout:30000 });
     await page.evaluate(async lang=>{
       const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
       const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
     },lang);
     if(text)await input.fill(text);await history.getByText(chat[0].text).waitFor();await wait();
   }
   if(decisions){
     idea=null;shifted=false;accepted=0;await start();
     await page.locator('.tm-vote-open').click();
     const box=page.locator('.tm-group-ideas');
     if(typedStop){
       const place=box.locator('form input').first();
       const submit=box.locator('form button').first();
       if(longAddress){
         const location=await proposalAddress(page,place,submit,variant,'group',engine===chromium&&theme==='light'&&lang==='vi');
         assert.equal(idea,null);
         if(!location)continue;
         await submit.click();
         await box.locator('.tm-ballot').click();
         await box.locator('.tm-ballot[aria-pressed=true]').waitFor();
         assert.equal(idea.title,location);
         await box.locator('summary').click();
         await box.locator('[name=day]').fill('2');
         await box.locator('[name=time]').fill('18:30');
         await box.locator('details button').click();
         await box.locator('a[href*="stop=stop"]').waitFor();
         assert.equal(accepted,1);
         assert.equal(await box.locator('section strong').first().innerText(),location);
         assert.equal(await input.inputValue(),draft);
         continue;
       }
       const again=box.getByRole('button',{name:lang==='vi'?'Đề xuất ghé thêm lần nữa':'Suggest another visit'});
       const scheduled=box.locator('a[href*="stop=manual"]');
       const name='BẾN   thuyền'.normalize('NFD');
       await place.fill('Chợ đêm An Hội');
       assert.equal(await submit.isEnabled(),true);
       assert.equal(await again.count(),0);
       await place.fill(name);
       await wait();
       if(engine===chromium&&width===390&&theme==='light')
         await page.screenshot({path:'.local/launch/v4-typed-stop-'+variant+'.png'});
       if(variant==='before'){
         assert.equal(await scheduled.count(),0);
         await submit.click();
         await box.locator('.tm-ballot').waitFor();
         assert.equal(idea.title,name);
         console.log('REPRODUCED repeat without schedule',engine.name(),theme,width);
         continue;
       }
       assert.equal(await submit.isDisabled(),true);
       assert.match(await scheduled.innerText(),/18:30/);
       assert.equal(await place.inputValue(),name);
       assert(await place.evaluate(el=>el===document.activeElement));
       await place.press('Enter');
       await wait();
       assert.equal(idea,null);
       await again.click();
       await page.waitForFunction(()=>document.activeElement?.matches('.tm-group-ideas > form button'));
       assert.equal(await submit.isEnabled(),true);
       await place.fill('Bến thuyền phía Nam');
       assert.equal(await submit.isEnabled(),true);
       await place.fill('Bến thuyền');
       assert.equal(await submit.isDisabled(),true);
       await again.click();
       assert.equal(idea,null);
       await submit.click();
       await box.locator('.tm-ballot').waitFor();
       assert.equal(idea.title,'Bến thuyền');
       assert(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
       assert.equal(await input.inputValue(),draft);
       console.log('PASS intentional manual repeat',engine.name(),theme,width);
       continue;
     }
     await box.locator('input').first().fill('Chợ đêm An Hội');
     await box.locator('form button').first().click();
     await box.locator('.tm-ballot').click();
     await box.locator('.tm-ballot[aria-pressed=true]').waitFor();
     await box.locator('summary').click();
     await box.locator('[name=day]').fill('2');
     await box.locator('[name=time]').fill('18:30');
     await box.locator('input').first().fill('Bến thuyền');
     await page.keyboard.press('Escape');
     await box.waitFor({state:'detached'});
     shifted=movedDay;
     await page.locator('.tm-vote-open').click();
     await box.locator('summary').click();
     assert.equal(await box.locator('input').first().inputValue(),'Bến thuyền');
     assert.equal(await box.locator('[name=day]').inputValue(),'2');
     assert.equal(await box.locator('[name=time]').inputValue(),'18:30');
     if(process.argv.includes('--capture')&&engine===chromium)await page.screenshot({path:'.local/launch/ideas-'+theme+width+'.png'});
     assert(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
     if(movedDay){
       if(scheduleKeyboard){
         await checkScheduleKeyboard(page,box.locator('[name=day]'),box.locator('details button[type=button]'),variant,'group-day-'+lang+'-'+engine.name()+'-'+theme);
         assert.equal(accepted,0);
         continue;
       }
       const confirm=box.locator('details [type=submit], details button:not([type])');
       await wait();
       if(engine===chromium&&theme==='light'&&lang==='vi')
         await page.screenshot({path:'.local/launch/v4-moved-day-'+variant+'.png'});
       if(variant==='after'){
         const status=box.locator('details [role=status]');
         assert.match(await status.innerText(),/12.*19/s);
         assert.equal(await confirm.isDisabled(),true);
         await box.locator('[name=time]').fill('19:00');
         await box.locator('[name=day]').press('Enter');
         await wait();
         assert.equal(accepted,0);
         assert.equal(await confirm.isDisabled(),true);
         await box.locator('[name=time]').fill('18:30');
         await box.locator('details button[type=button]').click();
         assert.equal(accepted,0);
         assert.equal(await confirm.isEnabled(),true);
       }
       await confirm.click();
       await box.locator('a[href*="stop="]').waitFor();
       assert.equal(accepted,1);
       assert.equal(idea.stop.date,'2026-12-19');
       console.log(variant==='before'?'REPRODUCED silent calendar shift':'PASS explicit new date',engine.name(),theme,width);
       continue;
     }
     await box.locator('details button').click();
     await box.locator('a[href*="stop="]').waitFor();
     await page.keyboard.press('Escape');
     await box.waitFor({state:'detached'});
     assert.equal(await input.inputValue(),draft);
     await page.locator('.tm-chat-picker summary').click();
     await page.locator('.tm-chat-picker .tm-action-menu-panel button').first().click();
     const picker=page.locator('.tm-attachment-sheet');
     await picker.waitFor();
     await page.waitForTimeout(480);
     await page.keyboard.press('Escape');
     await picker.waitFor({state:'detached'});
     assert.equal(await input.inputValue(),draft);
     console.log('DECISIONS',engine.name(),theme,width);
     continue;
   }
   if(fallbackTest){
     histories=0;
     await start();
     const tick=async()=>{
       assert.equal(await page.evaluate(()=>window.tickPoll()),1);
       await wait();
     };
     assert.equal(histories,1);
     if(process.argv.includes('--head')){
       const anchor=await history.evaluate(el=>el.scrollTop=30);
       await wait();
       const before=pointers;
       await tick();
       assert.equal(pointers,before+1);
       status=503;
       for(let k=0;k<7;k++)await tick();
       assert.equal(pointers,before+4);
       assert.equal(histories,1);
       assert.equal(await input.inputValue(),draft);
       assert.equal(await history.evaluate(el=>el.scrollTop),anchor);
       status=200;
       access=false;
       for(let k=0;k<8;k++)await tick();
       await denied.waitFor();
       assert.equal(await history.count(),0);
       console.log('HEAD',engine.name(),theme,width,pointers-before);
       continue;
     }
     let release;
     held=new Promise(resolve=>{release=resolve});
     await tick();
     assert.equal(histories,2);
     await tick();
     const overlap=histories-2;
     chat.unshift(msg(90+width,'QA slow '+width,b));
     held=undefined;release();
     await history.getByText('QA slow '+width).waitFor();
     await wait();
     const extra=histories-2;
     assert.equal(await input.inputValue(),draft);
     status=503;
     const prior=histories;
     await tick();
     await denied.waitFor();
     for(let i=0;i<6;i++)await tick();
     const attempts=histories-prior;
     console.log('FALLBACK',engine.name(),theme,width,{overlap,extra,attempts});
     if(variant==='after'){
       assert.equal(extra,0);
       assert.equal(attempts,3);
     }
     status=200;
     await denied.locator('button').click();
     await history.getByText('QA slow '+width).waitFor();
     assert.equal(await input.inputValue(),draft);
     await wait();
     const recovered=histories;
     await tick();
     assert.equal(histories,recovered+1);
     access=false;await tick();await denied.waitFor();
     assert.equal(await history.count(),0);
     const stopped=histories;
     await wait();assert.equal(await page.evaluate(()=>window.tickPoll()),0);assert.equal(histories,stopped);
     continue;
   }
   if(resume){
     if(width<1024)continue;
     await start();
     assert.equal(reads,1);
     for(const scenario of ['slow','moved','failed','denied']){
       await page.evaluate(()=>{history.pushState({},'', '/community');dispatchEvent(new PopStateEvent('popstate'))});
       await page.locator('.tm-inbox-avatars').waitFor();
       mode=scenario;
       reads=0;histories=0;
       if(mode==='denied')access=false;
       const begin=Date.now();
       await page.locator('.tm-floating-inbox a[href="/inbox/group"]').click();
       if(mode==='denied'){
         await denied.waitFor();
         assert.equal(await history.count(),0);
         assert.equal(await input.count(),0);
       }else{
         await history.getByText(chat[0].text).waitFor();
         assert.equal(await input.inputValue(),draft);
         assert.match(await page.locator('.tm-inbox-conversation-heading h2').innerText(),/Miền Trung/);
       }
       console.log('RESUME',engine.name(),theme,mode,Date.now()-begin,reads,histories);
       assert.equal(histories,1);
       if(mode!=='denied')assert.equal(reads,mode==='slow'&&variant==='after'?0:1);
     }
     continue;
   }
   if(shortcut){
     shortcutReads=0;
     await start();
     const cold=shortcutReads;
     const community=async()=>{
       await page.evaluate(()=>{history.pushState({},'', '/community');dispatchEvent(new PopStateEvent('popstate'))});
       await page.locator('.tm-community-header').waitFor();
       await wait();
     };
     const avatars=page.locator('.tm-inbox-avatars > *');
     if(recovery && width>=1024){
       mode='down';
       await community();
       const retry=page.locator('.tm-feed-recovery button');
       await retry.waitFor();
       assert.equal(await avatars.count(),0);
       assert.equal(shortcutReads,1);
       mode='';
       await retry.click();
       await retry.waitFor({state:'detached'});
       await wait();
       console.log('RECOVERED',engine.name(),theme,shortcutReads,await avatars.count());
       assert.equal(shortcutReads,2);
       assert.equal(await avatars.count(),3);
       await page.evaluate(()=>window.dispatchEvent(new Event('online')));
       await wait();
       assert.equal(shortcutReads,2);
       await page.goBack();
       await history.getByText(chat[0].text).waitFor();
       mode='forbidden';
       await community();
       await page.evaluate(()=>window.dispatchEvent(new Event('online')));
       await wait();
       assert.equal(shortcutReads,3);
       assert.equal(await avatars.count(),0);
       mode='';
       continue;
     }
     await community();
     assert.equal(await avatars.count(),variant==='after'&&width<1024?0:3);
     await page.goBack();
     await history.getByText(chat[0].text).waitFor();
     status=403;
     await more.click();
     await denied.waitFor();
     access=false;
     await community();
     const count=await avatars.count();
     if(width>=1024&&process.argv.includes('--capture-shortcut')){
       await page.locator('.tm-floating-inbox').screenshot({path:'.local/launch/shortcut-'+variant+'-'+engine.name()+'-'+theme+'.png'});
     }
     console.log('SHORTCUT',engine.name(),theme,width,{cold,count,shortcutReads});
     if(variant==='after'){
       assert.equal(cold,0);
       assert.equal(count,width<1024?0:1);
       assert.equal(shortcutReads,width<1024?0:2);
     }
     continue;
   }
   if(foreground){
     await start();
     const line=history.locator('[data-message-id="12"]');
     await line.evaluate(el=>el.scrollIntoView({block:'start'}));
     await wait();
     const offset=()=>line.evaluate(el=>el.getBoundingClientRect().top-el.closest('.tm-chat-list').getBoundingClientRect().top);
     const top=await offset();
     const visibility=hidden=>changeVisibility(page,hidden,pageRestore);
     for(const revoke of [false,true]){
       let release;
       held=new Promise(resolve=>{release=resolve});
       await visibility(true);
       const hidden=await history.count();
       const head=page.waitForResponse(r=>r.url().endsWith('/v1/inbox/group'));
       let calls=0;
       const record=r=>{if(r.url().includes('/v1/inbox/group/messages'))calls++};
       page.on('request',record);
       const replies=page.waitForResponse(r=>r.url().includes('/v1/inbox/group/messages'));
       await visibility(false);
       await head;
       await page.locator('.tm-inbox-conversation-heading').waitFor();
       await page.waitForTimeout(150);
       const stale=await history.locator('[data-message-id]').count();
       if(revoke)access=false;
       else chat.unshift(msg(25,'QA new '+width,a));
       release();
       const res=await replies;

       if(variant==='after')assert.equal(stale+hidden,0);
       if(revoke){
         assert.equal(res.status(),404);
         await denied.waitFor();
         assert.equal(await input.count(),0);
         assert.equal(await history.count(),0);
       }else{
         await history.getByText('QA new '+width).waitFor();
         await wait();
         assert.equal(await input.inputValue(),draft);
         if(variant==='after')assert(Math.abs(await offset()-top)<2);
       }
       await wait();
       page.off('request',record);
       console.log(engine.name(),theme,width,{revoke,hidden,stale,status:res.status(),calls});
       if(variant==='after')assert.equal(calls,1);
     }
     chat.shift();
     continue;
   }
   async function record(name){
     await wait();
     const state={name,lang,width,reads,posts:sent.length,history:await history.count(),input:await input.count(),
       attachment:await page.locator('.tm-chat-draft-attachment').count(),
       preview:await page.locator('.tm-thread-link').filter({hasText:chat[0].text}).count(),
       shared:await page.locator('.tm-chat-preview').count(),alerts:await page.locator('[role=alert]').count(),
       overflow:await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)};
     report.matrix.push(state);await shot(lang+'-'+name);assert(state.overflow<=1);return state;
   }
   await start();status=503;await more.click();await history.locator('[role=alert]').waitFor();
   const failed=await record('failed');assert(failed.history&&failed.input&&await input.inputValue()===draft);
   status=200;await more.click();await history.getByText('Gặp lúc tám giờ').waitFor();
   assert.equal(await input.inputValue(),draft);
   await record('retry');
   await start();status=403;await more.click();
   if(variant==='after')await denied.waitFor();
   const old=await record('older-denied');
   if(variant==='after')assert(!old.history&&!old.input&&!old.preview&&!old.shared);
   await start();status=404;await send.click();
   if(variant==='after')await page.locator('.tm-chat-composer [role=alert]').waitFor();
   const missing=await record('missing');
   if(variant==='after')assert(missing.reads>=2&&missing.history&&missing.attachment&&missing.alerts&&sent.length===1);
   assert.equal(await input.inputValue(),draft);
   await page.locator('.tm-chat-draft-attachment button').click();
   const edited=await record('edited');
   if(variant==='after')assert(!edited.alerts&&!edited.attachment);
   status=200;await send.click();await page.waitForFunction(()=>document.querySelector('.tm-chat-composer textarea')?.value==='');
   assert.equal(sent[1].text,draft);assert.equal(sent[1].attachment,null);assert.notEqual(sent[0].operationId,sent[1].operationId);
   await start();status=410;await send.click();
   if(variant==='after')await denied.waitFor();
   const gone=await record('send-denied');
   if(variant==='after')assert(!gone.history&&!gone.input&&!gone.preview&&!gone.shared&&sent.length===1);
   await start('');status=503;await send.click();
   await page.locator('.tm-send-failure').waitFor();
   assert.equal(sent.length,1);assert.equal(sent[0].attachment.id,'tour');
   await page.evaluate(()=>{history.pushState({},'', '/community');dispatchEvent(new PopStateEvent('popstate'))});
   await page.locator('.tm-community-header').waitFor();
   await page.goBack();await page.locator('.tm-chat-draft-attachment').waitFor();
   await record('return');
   status=200;await send.click();await page.locator('.tm-chat-draft-attachment').waitFor({state:'detached'});
   assert.equal(sent.length,2);
   const receipt=await record('sent');
   receipt.sameOperation=sent[0].operationId===sent[1].operationId;
   receipt.sameMessage=sent[0].messageId===sent[1].messageId;
   if(variant==='after')assert.deepEqual(sent[0],sent[1]);
 }
 if(artifacts)await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 assert.deepEqual(report.errors,[]);if(!foreground)console.log(engine.name(),theme,report.matrix.length);
 }finally{await browser.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await server.close()}
