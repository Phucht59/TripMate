import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';
import {execFileSync} from 'node:child_process';
const late=process.argv.includes('--late-accept');
const retired=process.argv.includes('--retired-accept');
const native=process.argv.includes('--native');
const suspend=native||process.argv.includes('--suspend');
const denied=suspend||process.argv.includes('--denied');
const resize=process.argv.includes('--resize');
const paged=resize||denied||process.argv.includes('--paged');
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const port=4390,height=844;
const server=await createServer({cacheDir:'node_modules/.vite-notice-links',plugins:variant==='before'?[{
 name:'notice-links-before',enforce:'pre',
 load(id){
   const file=id.split('/apps/web/src/')[1];
   if(late||retired)return file==='features/Notifications.tsx'?execFileSync('git',['show','7e7188d:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(suspend)return file==='features/Notifications.tsx'?execFileSync('git',['show','4d851b8:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(paged)return file==='features/Notifications.tsx'?execFileSync('git',['show','e12f088:src/apps/web/src/'+file],{encoding:'utf8'}):undefined;
   if(['field-notes.css','features/Notifications.tsx','features/Connections.tsx','features/Community.tsx','features/PostCard.tsx','lib/english.ts','lib/api.ts','features/Library.tsx','components/tripmate/PrivatePhoto.tsx','features/Explore.tsx','state/workspace.ts','travel.css'].includes(file))return execFileSync('git',['show','cd78472:src/apps/web/src/'+file],{encoding:'utf8'});
 }
}]:[],root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=suspend?'.local/launch/v4-notice-tab/'+variant+'/'+engine.name()+'-'+theme:denied?'.local/launch/v4-notice-denied/'+engine.name()+'-'+theme:(late||retired||paged||process.argv.includes('--no-artifacts')?'.local/launch/v4-notice-pages/':'../docs/refinement/')+ 'notice-links'+'/'+variant+'/' + engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const tabs=native?await (await import('./check-native-stop.mjs')).nativeTabs():undefined;
 const browser=!tabs&&await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=tabs?.page??await browser.newPage({baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:'reduce'});
 const other=await tabs?.context.newPage();
 if(tabs){await page.bringToFront();await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'})}
 const report={browser:browser?browser.version():'native',theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const author={handle:'mai-an',displayName:'Mai An',tastes:[]};
 const post={id:'river',kind:'status',author,body:'Hẹn ở bến thuyền',visibility:'public',mediaIds:[],placeIds:[],heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const guide={id:'old',title:'Hội An về đêm',author,version:2,destination:'Hội An',visibility:'public',itinerary:[{label:'Ngày 1',placeIds:[]}]};
 const chat={kind:'trip',id:'group',title:'Hội An cuối tuần',members:[author,{handle:'linh',displayName:'Linh'}],canManage:false};
 const rows=[
   ['invite','Bạn được mời vào chuyến Cuối tuần ở Huế','/invites/travel'],
   ['mention','Mai An đã nhắc đến bạn trong bài viết.','/posts/river'],
   ['message','Bạn có tin nhắn mới.','/inbox/group'],
   ['guide','2 người vừa dùng Living Guide của bạn.','/guides/old'],
   ['message','Bạn có tin nhắn mới.','/inbox/muted'],
   ['invite','Nội dung này hiện không khả dụng.',null]
 ].map(([type,label,href],i)=>({id:String(i),version:"1797000000_"+i,type,label,href,read:false,createdAt:Date.UTC(2026,11,15,8,30-i)}));
 const entries=Array.from({length:32},(_,i)=>({...rows[1],id:'note'+i,
   label:'Mai An '+(i+1)+' đã nhắc đến bạn trong bài viết.',createdAt:Date.UTC(2026,11,15,9,30-i)}));
 let acceptance;
 let arrivals=0;
 const reads=[];
 let failRead=false, attempts=0;
 let sparse=false,fail=false,marks=[],next=0;
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3);
   if(path==='/notifications'){
     if(paged){
       const mode=url.searchParams.get('mode');
       const cursor=url.searchParams.get('cursor');
       reads.push(cursor??'head');
       if(denied&&arrivals&&cursor&&fail){
         fail=false;
         return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
       }
       const data=[...entries.slice(0,arrivals).map((row,i)=>({...row,id:'arrival'+i,label:'Tin mới '+i})),...entries]
         .filter(row=>mode==='all'||!marks.includes('/notifications/'+row.id+'/read'));
       const start=cursor?data.findIndex(row=>row.id===cursor)+1:0;
       const items=data.slice(start,start+20);
       const checked=denied&&arrivals?items.map(row=>row.id==='note24'?{...row,href:null,label:'Nội dung này hiện không khả dụng.'}:row):items;
       return r.fulfill({json:{items:checked,nextCursor:items.length===20?items.at(-1).id:null}});
     }
     if(!sparse)return r.fulfill({json:list(attempts>=2?[{...rows[0],href:null},...rows.slice(1)]:rows)});
     if(!url.searchParams.get('cursor'))return r.fulfill({json:{items:[rows[4]],nextCursor:'next'}});
     next++;
     if(fail)return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
     return r.fulfill({json:list([rows[3]])});
   }
   if((late||retired)&&path==='/invites/travel/accept'){
     attempts++;
     if(retired)return r.fulfill({status:theme==='dark'?404:410,json:{code:theme==='dark'?'unavailable':'invite-expired',requestId:crypto.randomUUID()}});
     await acceptance.promise;
     return r.fulfill({json:{id:'joined'}});
   }
   if(path.startsWith('/trips/joined'))return r.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
   if(path==='/invites/travel/accept')return r.fulfill({status:++attempts===1?503:410,json:{code:attempts===1?'authority-unavailable':'gone',requestId:crypto.randomUUID()}});
   if(path.endsWith('/read')){
     if(variant==='after')assert.equal(url.searchParams.get('version'),(paged?entries:rows).find(item=>path==='/notifications/'+item.id+'/read').version);
     marks.push(path);if(paged)entries.find(item=>path==='/notifications/'+item.id+'/read').read=true;if(failRead)return r.fulfill({status:503,json:{code:"authority-unavailable",requestId:crypto.randomUUID()}});return r.fulfill({json:{ok:true}})}
   const json=({'/posts/river':post,'/guides/old':guide,'/account':{profile:author},
     '/inbox':list([chat]),'/inbox/group':chat,'/invites/travel':{state:'pending',role:'VIEWER',tripTitle:'Cuối tuần ở Huế',invitedBy:'Mai An',expiresAt:Date.now()+86400000}})[path]??list([]);
   await r.fulfill({json});
 });
 const wait=()=>page.waitForTimeout(350);
 for(const [lang,width] of [['vi',390],['en',1440]]){
   // Start each matrix cell from an unloaded document. Resizing the
   // previous visit remounts the drawer and races the next full navigation.
   if(lang==='en')await page.goto('about:blank');
   await page.setViewportSize({width,height});
   const panel=page.locator('.tm-notice-list');
   const all=panel.locator('.tm-notice-mode button').last();
   const labels=lang==='vi'
     ? {invite:'Lời mời',mention:'Nhắc đến bạn',message:'Tin nhắn',guide:'Cẩm nang'}
     : {invite:'Invitations',mention:'Mentions',message:'Messages',guide:'Guides'};
   const category=type=>panel.locator('.tm-notice-filters').getByRole('button',{name:labels[type],exact:true});
   async function start(){
     await page.waitForLoadState('networkidle');
     await page.goto('http://127.0.0.1:'+port+'/notifications');
     await page.evaluate(async lang=>{
       localStorage.setItem('tripmate.mute.linh.muted','true');
       const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select(lang);
       const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
     },lang);
     await panel.waitFor();
   }
   async function record(name){
     await wait();
     const result=await page.evaluate(()=>({
       path:location.pathname+location.search,
       selected:document.querySelector('.tm-notice-filters [aria-pressed=true]')?.textContent,
       inbox:document.querySelector('.tm-notice-mode [aria-pressed=true]')?.textContent,
       count:document.querySelectorAll('.tm-notice-row').length,
       overflow:document.documentElement.scrollWidth-innerWidth,
       error:!!document.querySelector('.tm-notice-list [role=alert]')
     }));
     assert(result.overflow<=0);report.matrix.push({name,lang,width,height,...result});await shot(lang+'-'+name);return result;
   }
   attempts=0;sparse=false;marks=[];await start();
   await panel.locator('.tm-notice-row').first().waitFor();
   if(late||retired){
     const invite=panel.locator('.tm-notice-row').first();
     const mention=panel.locator('a[href="/posts/river"]');
     const accept=invite.locator('.tm-primary');
     acceptance=Promise.withResolvers();
     const response=page.waitForResponse(r=>r.url().endsWith('/invites/travel/accept'));
     const receipt=late?page.waitForResponse(r=>new URL(r.url()).pathname==='/v1/notifications/0/read'):null;
     await accept.click();
     if(retired){
       await response;
       await invite.locator('[role=alert]').waitFor();
       await wait();
       if(engine===chromium&&lang==='vi'&&theme==='dark')
         await page.screenshot({path:'.local/launch/v4-retired-invite-'+variant+'.png'});
       const visible=await invite.locator('a').count();
       assert.equal(visible,Number(variant==='before'));
       assert.equal((await invite.innerText()).includes('Cuối tuần ở Huế'),variant==='before');
       if(variant==='after'){
         await category('mention').click();
         await panel.locator('.tm-notice-filters button').first().click();
         await panel.locator('.tm-notice-items').waitFor();
         assert.equal(await invite.locator('a,.tm-primary').count(),0);
         assert(!(await invite.innerText()).includes('Cuối tuần ở Huế'));
       }
       assert.equal(attempts,1);
       assert.deepEqual(marks,[]);
     }else if(process.argv.includes('--change-visit')){
       if(theme==='dark'){
         await category('invite').click();
         await page.waitForURL('**/notifications?type=invite');
         await accept.waitFor();
       }else{
         const {changeVisibility}=await import('./page-transition.mjs');
         await changeVisibility(page,true);
         await invite.waitFor({state:'detached'});
         await changeVisibility(page,false);
         await accept.waitFor();
       }
       acceptance.resolve();
       assert.equal((await response).status(),200);
       assert.equal((await receipt).status(),200);
       await page.waitForLoadState('networkidle');
       await wait();
       assert.equal(new URL(page.url()).pathname,'/notifications');
       assert.deepEqual(marks,['/notifications/0/read']);
       assert.equal(attempts,1);
     }else if(process.argv.includes('--stay')){
       acceptance.resolve();
       assert.equal((await response).status(),200);
       assert.equal((await receipt).status(),200);
       await page.waitForURL('**/trips/joined/planner');
       await page.waitForLoadState('networkidle');
       assert.deepEqual(marks,['/notifications/0/read']);
       assert.equal(attempts,1);
     }else{
       await mention.click();
       const field=page.locator('.tm-dialog-post-detail textarea');
       await field.fill('Đợi mình ở bến nhé');
       acceptance.resolve();
       assert.equal((await response).status(),200);
       assert.equal((await receipt).status(),200);
       await page.waitForURL('**/'+(variant==='before'?'trips/joined/planner':'posts/river'));
       await page.waitForLoadState('networkidle');
       await wait();
       if(variant==='after'){
         assert.equal(new URL(page.url()).pathname,'/posts/river');
         assert.equal(await field.inputValue(),'Đợi mình ở bến nhé');
       }
       assert.deepEqual(marks,['/notifications/1/read','/notifications/0/read']);
       assert.equal(attempts,1);
     }
     assert.deepEqual(report.errors,[]);
     console.log('PASS',late?'late':'retired',variant,engine.name(),theme,lang,new URL(page.url()).pathname);
     continue;
   }
   if(paged){
     if(theme==='light')await all.click();
     await category('mention').click();
     const more=panel.locator('button.tm-button').last();
     await more.click();
     const target=panel.locator('.tm-notice-row').nth(24);
     await target.waitFor();
     await target.evaluate(el=>el.scrollIntoView({block:'center'}));
     await wait();
     const top=await target.evaluate(el=>el.getBoundingClientRect().top);
     await shot(lang+'-selected');
     if(suspend){
       await target.locator('a').focus();
       const change=async hidden=>{
         if(tabs)await (hidden?other:page).bringToFront();
         else await page.evaluate(hidden=>{
           Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
           document.dispatchEvent(new Event('visibilitychange'));
         },hidden);
         await page.waitForFunction(value=>document.hidden===value,hidden,{polling:50});
       };
       reads.length=0;
       await change(true);
       const retained=await panel.locator('.tm-notice-row').count();
       assert.deepEqual(reads,[]);
       arrivals=2;
       fail=true;
       await change(false);
       await wait();
       console.log('SUSPEND',engine.name(),lang,theme,retained,reads);
       await shot(lang+'-resume');
       if(variant==='before'){
         assert.equal(retained,32);
         assert.deepEqual(reads,[]);
         arrivals=0;fail=false;continue;
       }
       assert.equal(retained,0);
       assert.equal(await panel.locator('.tm-notice-row').count(),0);
       assert.deepEqual(reads,['head','note17']);
       reads.length=0;
       await panel.locator('[role=alert] button').click();
       const redacted=panel.locator('.tm-notice-row').filter({has:page.locator('p.tm-muted')});
       await redacted.waitFor();
       await wait();
       assert.equal(await panel.getByText(/Mai An 25 /).count(),0);
       assert.equal(await panel.locator('a').count(),33);
       assert.equal(await category('mention').getAttribute('aria-pressed'),'true');
       assert.deepEqual(reads,['head','note17']);
       assert.deepEqual(marks,[]);
       const restored=await redacted.evaluate(el=>el.getBoundingClientRect().top);
       console.log('RESUME',top,restored);
       assert(Math.abs(top-restored)<2);
       assert(await redacted.evaluate(el=>el.contains(document.activeElement)));
       await shot(lang+'-retry');
       // A second switch without a focused row keeps scroll but must
       // not steal keyboard focus or post an acknowledgement.
       await page.evaluate(()=>document.activeElement.blur());
       reads.length=0;
       await change(true);
       assert.equal(await panel.locator('.tm-notice-row').count(),0);
       await change(false);
       await redacted.waitFor();
       await wait();
       assert(Math.abs(restored-await redacted.evaluate(el=>el.getBoundingClientRect().top))<2);
       assert.equal(await panel.locator('.tm-notice-row :focus').count(),0);
       assert.deepEqual(reads,['head','note17']);
       assert.deepEqual(marks,[]);
       arrivals=0;continue;
     }
     await target.locator('a').click();
     await page.locator('.tm-dialog-post-detail .tm-post-content').waitFor();
     await wait();
     assert.deepEqual(marks,['/notifications/note24/read']);
     fail=denied;
     arrivals=2;
     reads.length=0;
     if(theme==='light')await page.goBack();
     else await page.keyboard.press('Escape');
     if(denied){
       const retry=panel.locator('[role=alert] button');
       await retry.waitFor();
       assert.equal(await panel.locator('.tm-notice-row').count(),0);
       assert.deepEqual(reads,['head','note17']);
       reads.length=0;
       await retry.click();
     }
     await panel.locator('.tm-notice-row').first().waitFor();
     await wait();
     if(denied){
       assert.equal(await panel.getByText(/Mai An 25 /).count(),0);
       assert.equal(await panel.locator('a').count(),33);
     }
     const next=denied&&theme==='light'?panel.locator('.tm-notice-row').filter({has:page.locator('p.tm-muted')}):panel.locator('.tm-notice-row').filter({hasText:theme==='light'?'Mai An 25 ':'Mai An 26 '});
     const after=await next.count()?await next.evaluate(el=>el.getBoundingClientRect().top):null;
     console.log('BACK',engine.name(),lang,theme,top,after,reads);
     await shot(lang+'-back');
     if(variant==='before')assert.equal(after,null);
     else{
       assert(after!==null&&Math.abs(top-after)<2);
       assert.deepEqual(reads,['head','note17']);
       assert(await next.evaluate(el=>el.contains(document.activeElement)));
       assert.equal(await category('mention').getAttribute('aria-pressed'),'true');
       assert.equal(await panel.locator('.tm-notice-row').count(),theme==='light'?34:33);
       const mark=panel.locator('.tm-notice-row').filter({hasText:'Mai An 26 '});
       const prior=await mark.evaluate(el=>el.getBoundingClientRect().top);
       reads.length=0;
       await mark.locator('.tm-mark-read').click();
       await page.waitForFunction(()=>!Array.from(document.querySelectorAll('.tm-notice-row')).some(row=>row.innerText.includes('Mai An 26 ')&&row.querySelector('.tm-mark-read')));
       const saved=panel.locator('.tm-notice-row').filter({hasText:theme==='light'?'Mai An 26 ':'Mai An 27 '});
       await saved.waitFor();
       await wait();
       const restored=await saved.evaluate(el=>el.getBoundingClientRect().top);
       console.log('MARK',engine.name(),lang,theme,prior,restored,reads);
       assert(Math.abs(prior-restored)<2);
       assert(await saved.evaluate(el=>el.contains(document.activeElement)));
       assert.deepEqual(reads,['head','note17']);
       if(resize){
         const initialMarks=[...marks];
         for(const nextWidth of [width===390?1440:390,width]){
           reads.length=0;
           await page.setViewportSize({width:nextWidth,height});
           await page.locator(nextWidth===390?'.tm-screen .tm-notice-list':'.tm-dialog-body .tm-notice-list').waitFor();
           await saved.waitFor();
           await wait();
           const rect=await saved.boundingBox();
           console.log('RESIZE',engine.name(),lang,theme,nextWidth,rect?.y,reads);
           assert(rect&&rect.y>=0&&rect.y+rect.height<=height);
           assert(await saved.evaluate(el=>el.contains(document.activeElement)));
           assert.equal(await category('mention').getAttribute('aria-pressed'),'true');
           assert.deepEqual(reads,['head','note17']);
           assert.deepEqual(marks,initialMarks);
         }
       }
     }
     entries[24].read=false;
     entries[25].read=false;
     arrivals=0;
     continue;
   }
   const initial=await record('all');assert.equal(initial.count,5);
   assert(!await panel.locator('a[href="/inbox/muted"]').count());
   if(variant==='after'){
     assert(initial.inbox.includes('5'));
     assert.equal(await panel.locator('a').count(),4);
     if(lang==='en')for(const phrase of ['Mai An mentioned you','2 people used','You have a new message','You’re invited to join Cuối tuần ở Huế','This invitation has expired or is no longer available.'])assert((await panel.innerText()).includes(phrase),phrase);
   }
   for(const [i,selector] of ['.tm-invitation h2','.tm-dialog-post-detail .tm-post-content','.tm-inbox-conversation-heading :is(h1,h2)','.tm-guide-story h1'].entries()){
     const {type,href}=rows[i];
     await all.click();
     const filter=variant==='before'?panel.locator('.tm-notice-filters button').nth([2,3,4,3][i]):category(type);
     await filter.click();const choice=await filter.innerText();
     await panel.locator('a.tm-inline-action[href="'+href+'"]').click();
     await page.waitForURL('**'+href);await page.locator(selector).first().waitFor();
     await page.waitForLoadState('networkidle');
     await record(type);
     if(i===1)await page.keyboard.press('Escape');
     else if(i===3)await page.locator('.tm-guide-nav .tm-inline-action:not(.tm-send-discovery)').click();
     else if(variant==='after'&&i===0)await page.locator('header .tm-inline-action').last().click();
     else if(variant==='after'&&i===2&&width===390)await page.locator('.tm-inbox-back').click();
     else await page.goBack();
     const back=await record(type+'-back');
     if(variant==='after'){
       assert(back.path.startsWith('/notifications?mode=all&type='+type),back.path);assert.equal(back.selected,choice);
     }else if(!back.path.startsWith('/notifications'))await start();
   }
   assert.deepEqual(marks,['0','1','2','3'].map(id=>'/notifications/'+id+'/read'));
   sparse=true;fail=true;next=0;await start();
   if(variant==='before')await panel.locator('button.tm-button').last().click();
   await wait();const failed=await record('failed');assert.equal(failed.error,variant==='after');
   fail=false;
   await panel.locator(variant==='before'?'button.tm-button':'[role=alert] button').last().click();
   await panel.locator('a[href="/guides/old"]').waitFor();await record('retried');assert.equal(next,2);
   if(variant==='after'){
     sparse=false;await start();
     const invite=panel.locator('.tm-notice-row').first();
     const retry=invite.locator('[role=alert] button');
     failRead=true;await invite.locator('.tm-mark-read').click();await retry.waitFor();await record('mark-error');
     failRead=false;await retry.click();await retry.waitFor({state:'hidden'});await wait();
     assert.deepEqual(marks.slice(4),['/notifications/0/read','/notifications/0/read']);
     await invite.locator('.tm-primary').click();await retry.waitFor();await record('accept-error');
     await retry.click();await wait();assert.equal(attempts,2);await retry.click();
     await invite.locator('p.tm-muted').waitFor();await record('retired');assert.equal(await invite.locator('a,.tm-primary,[role=alert]').count(),0);
     for(const expected of (lang==='vi'?['Tin nhắn','Lịch trình']:['Messages','Itinerary'])){
       await panel.locator('.tm-notice-filters').getByRole('button',{name:expected,exact:true}).click();
       for(const w of [320,375,768,1024,1440,2560]){
         await page.setViewportSize({width:w,height});await wait();
         const fit=await panel.locator('.tm-notice-filters').evaluate(strip=>{
           const el=strip.querySelector('[aria-pressed=true]'),b=strip.getBoundingClientRect(),a=el.getBoundingClientRect();
           return {w:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,left:a.left-b.left,right:b.right-a.right,height:a.height,label:el.innerText};
         });
         (report.resize??=[]).push({lang,...fit});
         assert(fit.overflow<=0&&fit.left>=-1&&fit.right>=-1&&fit.height>=44&&fit.label===expected,JSON.stringify(fit));
       }
     }
   }
 }
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 assert.deepEqual(report.errors,[]);console.log(engine.name(),theme,report.matrix.length);
 }finally{if(tabs)await tabs.close();else await browser.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (native||process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await server.close()}
