import {execFileSync} from 'node:child_process';
import {denyBeforeTyping,openTestMap,proximity,huePlaces,checkProximity,installNearbyProbe,checkNearby,refineTown,coarseVenues,meetingAddress} from './check-nearby-search.mjs';
const keepText=process.argv.includes('--keep-text');
const partialTown=process.argv.includes('--partial-town');
const aliasTown=partialTown||process.argv.includes('--alias-town');
const coarse=process.argv.includes('--coarse-area');
const typedTown=coarse||aliasTown||keepText||process.argv.includes('--typed-town');
const refine=typedTown||process.argv.includes('--refine-town');
const nearby=proximity||refine||process.argv.includes('--nearby');
import {keyboardPlugin,simulateViewport} from './simulate-viewport.mjs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

const variant = process.argv[2] ?? 'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
import {checkLongAddress} from './check-long-address.mjs';
const longAddress=process.argv.includes('--long-address');
const resumePin=longAddress||process.argv.includes('--resume-pin');
const editVenue=resumePin||process.argv.includes('--edit-venue');
const namesakes=editVenue||process.argv.includes('--namesakes');
const paged=process.argv.includes('--paged-places');
const lateTown=process.argv.includes('--late-town');
const pressing=lateTown||process.argv.includes('--press-address');
const secondary=pressing&&process.argv.includes('--secondary-area');
const finger=process.argv.includes('--gps-touch')||pressing&&process.argv.includes('--finger');
const cancelPress=pressing&&process.argv.includes('--drag-away');
const intent=refine||pressing||namesakes||paged||process.argv.includes('--intent');
const interruptedChat=process.argv.includes('--interrupted-chat');
const reloadChat=editVenue||interruptedChat||process.argv.includes('--reload-chat');
const receipt=reloadChat||process.argv.includes('--message-receipt');
const meeting=receipt||nearby||intent||process.argv.includes('--meeting');
const share=process.argv.includes('--share-draft');
const transit=process.argv.includes('--transit');
const identity=process.argv.includes('--identity');
const audit=process.argv.includes('--audit');
const port=interruptedChat?4197:receipt?4196:cancelPress?4194:identity?(variant==='before'?4324:4325):audit?4195:4189;
const height=audit?694:844;
const server = await createServer({ cacheDir:interruptedChat?'node_modules/.vite-chat-interrupted':receipt?'node_modules/.vite-chat-receipt':cancelPress?'node_modules/.vite-chat-cancel':identity?'node_modules/.vite-chat-'+variant:undefined,plugins:variant==='before'?[{
 name:'comparison-snapshot',enforce:'pre',
 async load(id){
   const file=id.split('?')[0].replaceAll('\\','/').split('/apps/web/src/')[1];
   if(proximity){
     const src=id.split('/apps/web/src/')[1];
     if(process.argv.includes('--gps-area')){
       if(['features/LocationHint.tsx','features/useMeetingSearch.ts','features/MeetingSearchField.tsx','journal.css'].includes(src))
         return execFileSync('git',['show','86e750c:src/apps/web/src/'+src],{encoding:'utf8'});
       return;
     }
     if(process.argv.includes('--gps-double')){
       if(['features/LocationHint.tsx','features/useMeetingSearch.ts'].includes(src))
         return execFileSync('git',['show','8ff385e:src/apps/web/src/'+src],{encoding:'utf8'});
       return;
     }
     if(process.argv.includes('--gps-range')){
       if(src==='lib/vietnam.ts')return execFileSync('git',['show','9641d6b:src/apps/web/src/'+src],{encoding:'utf8'});
       return;
     }
     if(process.argv.includes('--clear-pin')){
       if(['features/MeetingSearchField.tsx','journal.css','components/tripmate/ActionMenu.tsx'].includes(src))
         return execFileSync('git',['show','c3920aa:src/apps/web/src/'+src],{encoding:'utf8'});
       return;
     }
     if(process.argv.includes('--gps-press')){
       if(src==='features/LocationHint.tsx')return execFileSync('git',['show','4a6e932:src/apps/web/src/'+src],{encoding:'utf8'});
       return;
     }
     if(process.argv.includes('--landmarks')){
       if(file==='lib/vietnam.ts')return execFileSync('git',['show','a44398f:src/apps/web/src/'+file],{encoding:'utf8'});
       return;
     }
     if(['features/Community.tsx','features/Connections.tsx','features/LocationHint.tsx','features/useMeetingSearch.ts','lib/vietnam.ts'].includes(src))
       return execFileSync('git',['show','335ae69:src/apps/web/src/'+src],{encoding:'utf8'});
     return;
   }
   if(editVenue){
     if(file==='features/Connections.tsx')return execFileSync('git',['show',(longAddress?'79fde76':resumePin?'83a26d9':'73e50a9')+':src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(reloadChat){
     if(file==='state/workspace.ts')return execFileSync('git',['show','93dcc38:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(receipt){
     if(file==='features/Connections.tsx')return execFileSync('git',['show','cf8f8a7:src/apps/web/src/'+file],{encoding:'utf8'});
     return;
   }
   if(coarse){
     if(id.endsWith('/components/tripmate/DestinationMatches.tsx')){
       return execFileSync('git',['show','65495cf:src/apps/web/src/components/tripmate/DestinationMatches.tsx'],{encoding:'utf8'});
     }
     return;
   }
   if(aliasTown){
     if(['lib/vietnam.ts','features/useMeetingSearch.ts'].includes(file)){
       return execFileSync('git',['show',(partialTown?'c1f22a4':'9c712f3')+':src/apps/web/src/'+file],{encoding:'utf8'});
     }
     return;
   }
   const previousHook=file==='features/useMeetingSearch.ts'&&!refine;
   const previousPicker=file==='features/Connections.tsx'&&(lateTown||refine);
   if(previousHook||previousPicker){
     return execFileSync('git',['show','ad177f5:src/apps/web/src/'+file],{encoding:'utf8'});
   }
   if(lateTown)return;
   if(file==='components/tripmate/DestinationMatches.tsx'){
     return execFileSync('git',['show','07adf1e:src/apps/web/src/'+file],{encoding:'utf8'});
   }
   if((refine?['features/useMeetingSearch.ts']:pressing?['features/Connections.tsx','components/tripmate/Controls.tsx','journal.css']:identity?['journal.css','features/Connections.tsx','lib/english.ts','lib/language.ts']:['coast.css','journal.css','features/Connections.tsx']).includes(file)){
     return execFileSync('git',['show',(typedTown?'07adf1e':refine?'c07fc5b':pressing?'33db80b':namesakes?'4a71747':intent?'515d744':meeting?'d4107c5':share?'dff7057':transit?'27d525e':identity?'22f4552':'be1e884')+':src/apps/web/src/'+file],{encoding:'utf8'});
   }
 }
}]:meeting?[keyboardPlugin(variant)]:[], root:'apps/web',server:{ host:'127.0.0.1',port,strictPort:true,hmr:false,proxy:{'/v1':{bypass:()=>false}} } });
const widths=audit?[768,1536]:[320,360,375,390,430,600,767,768,820,959,960,1023,1024,1199,1200,1279,1280,1440,1536,1599,1600,1920,2560];
const list=items=>({items,nextCursor:null});
async function run(engine,theme) {
 const dir=(meeting||share||transit||process.argv.includes('--no-artifacts')?'.local/launch/inbox-relay/':'../docs/refinement/')+(editVenue?'venue-restore':typedTown?'typed-town':refine?'refine-town':pressing?(lateTown?'late-town':'held-pin')+(secondary?'-second':'')+(finger?'-touch':'')+(cancelPress?'-cancel':''):namesakes?'meeting-namesakes':paged?'meeting-paged':intent?'meeting-intent':meeting?'chat-meeting':identity?'chat-identity':'inbox')+'/'+variant+'/'+(audit?'audit-':'')+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try {
 const page=await browser.newPage({hasTouch:finger||process.argv.includes('--gps-double'),baseURL:'http://127.0.0.1:'+port,colorScheme:theme,viewport:{width:390,height},reducedMotion:'reduce'});
 const report={browser:browser.version(),theme,errors:[],matrix:[]};
 const shot=name=>page.screenshot({path:dir+'/'+name+'.png'});
 page.setDefaultTimeout(9000);
 page.on('pageerror',err=>{console.log(err.message);report.errors.push(err.message)});
 const a={displayName:'Tuấn Phong',handle:'tuan-phong'},b={displayName:'Thanh Nga',handle:'thanh-nga'};
 const group={kind:'trip',id:'group',title:'Nhóm Miền Trung · 5 ngày 4 đêm',members:[a,b,{...b,handle:'nga-2'}],canManage:false};
 const direct={kind:'direct',id:'direct',participant:a};
 const incoming={...direct,id:'request',canAccept:true,pending:true};
 const waiting={...direct,id:'waiting',pending:true};
 const attachment={type:'trip',available:true,href:'/trips/tour/planner',id:'tour',title:'Tuấn Phong · Một ngày ở Quy Nhơn'};
 const msg=(id,text,sender,extra={})=>({id:String(id),text,sender,mine:!sender,createdAt:Date.UTC(2026,11,13,6,10+id),...extra});
 const chat=[msg(5,'Gặp nhau ở bến xe nhé!',a),msg(4,'Lịch riêng của mình ở Quy Nhơn đây. Đón nắng Eo Gió là điểm đầu tiên nhé!',a,{attachment}),msg(3,'Mình đi cùng nhé.'),msg(2,'',b,{attachment:{available:false}}),msg(1,'Mai ghé Đà Lạt nhé',b)];
 const sent=[];let empty=false,release,venueReads=0;
 const late=meeting&&process.argv.includes('--late-catalog');
 const directory=Promise.withResolvers();
 if(lateTown)await page.route('**/lib/vietnam.ts*',async route=>{
   await directory.promise;
   await route.continue();
 });
 let directoryReads=0;
 await page.route('**/v1/**',async r=>{
   const url=new URL(r.request().url()),path=url.pathname.slice(3),id=path.split('/')[2];
   // An empty feed also asks for destination cards. Isolate the first
   // directory failure to the meeting picker, even on a fast guest start.
   if((intent||late)&&path==='/community')return r.fulfill({json:list([{id:'welcome',kind:'status',author:a,
     body:'Đi Hội An',createdAt:Date.now(),visibility:'public',mediaIds:[],placeIds:[],heartCount:0,hearted:false}])});
   if(intent&&!late&&path==='/places')directoryReads++;
   if(pressing&&path==='/places'){
     assert.equal(url.search,'');
     if(!lateTown)await directory.promise;
     return r.fulfill({json:list(['Chùa Cầu','Chợ đêm Hội An','Bảo tàng Văn hóa Dân gian Hội An','Làng gốm Thanh Hà','Phố cổ Hội An'].map((name,i)=>({id:'place-'+i,name,destination:'Hội An'})))});
   }
   if(late&&path==='/places'){
     if(++directoryReads===1)return r.fulfill({status:503,json:{}});
     await directory.promise;
   }
   if(paged&&path==='/places'){
     assert.equal(url.searchParams.get('query'),null,'Keep manual addresses local until sent');
     const cursor=url.searchParams.get('cursor');
     if(!cursor)return r.fulfill({json:{items:Array.from({length:20},(_,i)=>({id:'m'+i,name:'Điểm '+i,destination:'Huế'})),nextCursor:'m19'}});
     assert.equal(cursor,'m19');
     return r.fulfill({json:list([{id:'old-town',name:'Chùa Cầu',destination:'Hội An'}])});
   }
   if(editVenue&&path==='/places/b'&&++venueReads===1){
     if(theme==='light')return r.fulfill({status:503,json:{code:'authority-unavailable'}});
     return r.fulfill({json:{id:'a',name:'Chợ Đông',destination:'Huế'}});
   }
   if(namesakes&&path==='/places/b')return r.fulfill({json:{id:'b',name:'Chợ Đông',destination:'Đà Nẵng',category:'Ẩm thực'}});
   if(namesakes&&path==='/places')return r.fulfill({json:list([{id:'a',name:'Chợ Đông',destination:'Huế'},{id:'b',name:'Chợ Đông',destination:'Đà Nẵng'}])});
   if(typedTown&&path==='/places')assert.equal(url.search,'');
   if(typedTown&&path==='/places')return r.fulfill({json:list(coarse?coarseVenues:[{id:'da-lat',name:'Hồ Xuân Hương',destination:'Đà Lạt'}])});
   if(proximity&&path==='/places')return r.fulfill({json:list(huePlaces)});
   if(meeting&&path==='/places')return r.fulfill({json:list([{id:'old-town',name:'Chùa Cầu',destination:'Hội An'},{id:'market',name:'Chợ đêm',destination:'Đà Nẵng'}])});
   if(share&&path==='/trips/tour')return r.fulfill({json:{trip:{id:'tour',title:'Ba ngày ở Hội An cùng bạn bè'}}});
   if(identity&&path==='/profiles/'+a.handle)return r.fulfill({json:{...a,tastes:[],following:false}});
   if(identity&&path==='/community')return r.fulfill({json:list([{id:'post-one',kind:'text',author:a,body:'Đón nắng Eo Gió lúc 6 giờ nhé!',visibility:'public',mediaIds:[],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000}])});
   if(path==='/places/hoi-an')return r.fulfill({json:{destination:'Hội An',photo:'/assets/catalog/hoi-an.webp',category:'Văn hóa'}});
   if(path.startsWith('/saved/'))return r.fulfill({body:'null',contentType:'application/json'});
   if(path==='/inbox/revoked/messages')return r.fulfill({status:403,json:{code:'role-denied'}});
   if(path==='/inbox/revoked')return r.fulfill({json:{...direct,id:'revoked'}});
   if(path==='/inbox'&&empty)return r.fulfill({json:list([])});
   if(path.endsWith('/messages')&&r.request().method()==='POST'){
     sent.push(r.request().postDataJSON());
     if(transit)await new Promise(resolve=>{release=resolve});
     if(sent.length===1&&!share)return r.fulfill({status:503,json:{code:'unavailable'}});
     if(namesakes){
       chat.unshift(msg(6,sent.at(-1).text,null,{attachment:{...sent.at(-1).attachment,title:'Chợ Đông',available:true,href:'/places/b'}}));
       return r.fulfill({json:{id:'sent'}});
     }
     chat.unshift(msg(6,sent.at(-1).text,null,meeting?{placeName:sent.at(-1).placeName}:{}));return r.fulfill({json:{id:'sent'}});
   }
   if(path.endsWith('/accept')){incoming.canAccept=false;incoming.pending=false;return r.fulfill({json:{ok:true}})}
   const json=path==='/inbox'?list(url.searchParams.get('box')==='waiting'?[incoming]:[group,direct,waiting]):
    path.endsWith('/messages')?list(id==='group'?chat:[msg(2,'Hẹn mai nhé',id==='request'?a:null),msg(1,'Xin chào',a)]):
    path==='/inbox/'+id?[group,direct,waiting,incoming].find(x=>x.id===id):
    path==='/account'?{profile:{handle:'linh',displayName:'Linh',tastes:[]}}:list([]);
   await r.fulfill({json:json??list([])});
 });
 if(nearby||intent)await installNearbyProbe(page);
 await page.goto('/community');
 const login=()=>page.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
 if(reloadChat)await page.evaluate(async()=>{(await import('/src/state/workspace.ts')).useWorkspace.getState().setActor('linh')});
 await login();await page.locator('.tm-mobile-bottom button').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 const go=id=>page.evaluate(id=>{history.pushState({},'', '/inbox/'+id);dispatchEvent(new PopStateEvent('popstate'))},id);
 const btn=name=>page.getByRole('button',{name,exact:true});
 const input=page.locator('.tm-chat-composer textarea');
 if(meeting){
   await go('group');
   const note='Hẹn cả nhóm lúc 7 giờ nhé!',place='Quán Mơ & Mây, 12 Bạch Đằng';
   const open=async()=>{
     const pin=btn('Gắn địa điểm');
     if(await pin.isVisible())await pin.click();
     else {
       await page.locator('.tm-chat-picker summary').click();
       await page.locator('.tm-chat-picker button').first().click();
     }
     await page.locator('.tm-attachment-sheet').waitFor();
   };
   const picker=page.locator('.tm-attachment-sheet'),search=picker.locator('input[type=search]');
   const draft=page.locator('.tm-chat-draft-attachment'),send=page.locator('.tm-attachment-trigger');
   await input.fill(note);
   await open();
   const browse=picker.locator('.tm-browse-places');
   if(proximity){
     await checkProximity(page,picker,search,variant,'chat',engine===(process.argv.includes('--clear-pin')||process.argv.includes('--gps-double')?firefox:chromium)&&theme==='dark');
     if(variant==='after')await draft.getByText(process.argv.includes('--gps-press')?/Quán bên sông/:/Chùa Thiên Mụ/).first().waitFor();
     assert.equal(sent.length,0);
     assert.equal(await input.inputValue(),note);
     assert.deepEqual(report.errors,[]);
     console.log('PASS proximity chat',variant,engine.name(),theme);
     return;
   }
   if(reloadChat){
     const reload=async(actor='linh')=>{
       await page.reload();
       await page.goto('/community');
       await page.evaluate(async uid=>{
         const {useWorkspace}=await import('/src/state/workspace.ts');
         const {useSession}=await import('/src/lib/session.ts');
         useWorkspace.getState().setActor(uid);
         useSession.setState({user:{uid,getIdToken:async()=>'local'},verified:true,generation:1});
       },actor);
       await go('group');
       await input.waitFor();
     };
     if(editVenue){
       if(longAddress){
         const address=await checkLongAddress(page,picker,search,variant,'chat',engine===chromium&&theme==='light');
         assert.equal(sent.length,0);
         assert.equal(await input.inputValue(),note);
         if(address){
           await draft.waitFor();
           assert((await draft.innerText()).includes(address));
           await send.click();
           await page.waitForTimeout(300);
           assert.equal(sent[0].placeName,address);
         }
         assert.deepEqual(report.errors,[]);
         return;
       }
       if(resumePin){
         await search.fill(place);
         for(const hidden of [true,false]){
           await page.evaluate(hidden=>{
             Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
             document.dispatchEvent(new Event('visibilitychange'));
           },hidden);
           await page.waitForTimeout(300);
         }
         await input.waitFor();
         assert.equal(await picker.isVisible(),false);
         await open();
         assert.equal(await search.inputValue(),variant==='before'?'':place);
         await page.keyboard.press('Escape');
         await picker.waitFor({state:'detached'});
         await open();
         assert.equal(await search.inputValue(),'');
         assert.equal(await input.inputValue(),note);
         assert.equal(await draft.count(),0);
         assert.equal(sent.length,0);
         assert.deepEqual(report.errors,[]);
         console.log('PASS chat resume pin',engine.name(),theme);
         return;
       }
       await search.fill('cho dong');
       const choose=async town=>picker.locator('[data-meeting-venue]').filter({hasText:town}).click();
       await choose('Đà Nẵng');
       await draft.getByText('Chợ Đông · Đà Nẵng',{exact:true}).waitFor();
       await reload();
       await draft.waitFor();
       if(variant==='before'){
         assert.doesNotMatch(await draft.innerText(),/Chợ Đông/);
         await shot('restored');
         return;
       }
       const retryName=draft.getByRole('button',{name:'Tải lại tên địa điểm'});
       await retryName.waitFor();
       assert.equal(venueReads,1);
       assert(await send.isDisabled());
       assert.doesNotMatch(await draft.innerText(),/Huế/);
       await input.evaluate(el=>el.form.requestSubmit());
       assert.equal(sent.length,0);
       await retryName.click();
       const edit=async town=>{
         await draft.getByRole('button',{name:'Sửa địa điểm Chợ Đông · '+town,exact:true}).click();
         await search.waitFor();
         assert.equal(await search.inputValue(),'Chợ Đông');
       };
       await draft.getByText('Chợ Đông · Đà Nẵng',{exact:true}).waitFor();
       assert.equal(await input.inputValue(),note);
       assert.equal(venueReads,2);
       assert(await send.isEnabled());
       await shot('restored');
       await edit('Đà Nẵng');
       await choose('Huế');
       await edit('Huế');
       await search.fill(place);
       await picker.getByRole('button',{name:'Đóng',exact:true}).click();
       await edit('Huế');
       await search.fill(place);
       await search.press('Enter');
       await picker.locator('.tm-meeting-add').click();
       await draft.getByText(place,{exact:true}).waitFor();
       assert.equal(sent.length,0);
       assert.equal(await input.inputValue(),note);
       await draft.getByRole('button',{name:'Bỏ đính kèm'}).click();
       await open();
       await search.fill('cho dong');
       await choose('Đà Nẵng');
       await send.click();
       await btn('Thử lại').waitFor();
       await btn('Thử lại').click();
       await draft.waitFor({state:'detached'});
       assert.deepEqual(sent[0].attachment,{type:'place',id:'b'});
       assert.deepEqual(sent,[sent[0],sent[0]]);
       assert.equal(sent[0].placeName,undefined);
       assert.equal(sent[0].text,note);
       assert.deepEqual(report.errors,[]);
       console.log('PASS restore venue, edit, cancel, manual address, remove and retry',engine.name(),theme);
       return;
     }
     await search.fill(place);
     await picker.locator('.tm-meeting-add').click();
     await draft.getByText(place).waitFor();
     assert.equal(await input.inputValue(),note);
     await reload();
     if(variant==='before'){
       assert.equal(await input.inputValue(),'');
       assert.equal(await draft.count(),0);
       console.log('BASELINE lost address and note on reload');
       return;
     }
     assert.equal(await input.inputValue(),note);
     await draft.getByText(place).waitFor();
     assert.equal(sent.length,0);
     if(interruptedChat){
       // Hold the acknowledgement after the transport completes so WebKit
       // does not treat an intentionally aborted request as a page error.
       await page.evaluate(()=>{
         const send=window.fetch;
         window.fetch=async(url,opts)=>{
           const response=await send(url,opts);
           if(opts?.method==='POST'&&String(url).endsWith('/inbox/group/messages')){
             await response.clone().json();
             window.awaitingReceipt=true;
             return new Promise(()=>{});
           }
           return response;
         };
       });
       await page.route('**/v1/inbox/group/messages*',async r=>{
         if(r.request().method()!=='POST')return r.fallback();
         const payload=r.request().postDataJSON();
         sent.push(payload);
         chat.unshift(msg(6,payload.text,null,{placeName:payload.placeName,clientMessageId:payload.messageId}));
         await r.fulfill({json:{id:'6'}});
       });
       await send.click();
       await page.waitForFunction(()=>window.awaitingReceipt);
       const next='Tôi sẽ đến sớm';
       await input.fill(next);
       await reload();
       await page.locator('[data-message-id="6"] .tm-comment-map').waitFor();
       await page.locator('.tm-send-failure').waitFor({state:'detached'});
       assert.equal(await input.inputValue(),next);
       assert(await send.isEnabled());
       assert.equal(sent.length,1);
       assert.equal(await page.locator('[data-message-id="6"]').count(),1);
       assert.equal(await page.evaluate(()=>sessionStorage.getItem('tripmate.tab.chat.v1')?.includes('Bạch Đằng')),false);
       await input.fill('');
       assert.equal(await page.evaluate(()=>sessionStorage.getItem('tripmate.tab.chat.v1')),null);
       assert.deepEqual(report.errors,[]);
       console.log('PASS reload during write, confirmed once and kept new text',engine.name(),theme);
       return;
     }
     await send.click();
     const failure=page.locator('.tm-send-failure');
     await failure.waitFor();
     await reload();
     await failure.waitFor();
     assert.equal(sent.length,1);
     assert.equal(await input.inputValue(),note);
     const next='Bản nháp tiếp theo';
     await input.fill(next);
     await reload();
     await failure.waitFor();
     assert.equal(await input.inputValue(),next);
     assert(await send.isDisabled());
     assert.equal(sent.length,1);
     await btn('Thử lại').click();
     await failure.waitFor({state:'detached'});
     await page.locator('[data-message-id="6"]').waitFor();
     assert.deepEqual(sent,[sent[0],sent[0]]);
     assert.equal(await input.inputValue(),next);
     await reload();
     assert.equal(await input.inputValue(),next);
     assert.equal(await failure.count(),0);
     await reload('other');
     assert.equal(await input.inputValue(),'');
     assert.equal(await draft.count(),0);
     await reload();
     assert.equal(await input.inputValue(),'');
     assert.equal(sent.length,2);
     assert.deepEqual(report.errors,[]);
     console.log('PASS reload chat draft, exact retry, separate message and actor switch',engine.name(),theme);
     return;
   }
   if(receipt){
     const failure=page.locator('.tm-send-failure');
     const changed='21 Bạch Đằng, Hội An';
     for(const edit of variant==='before'?[true]:[false,true]){
       sent.length=0;
       const seen=Promise.withResolvers(),resume=Promise.withResolvers();
       const path='**/v1/inbox/group/messages*';
       const intercept=async r=>{
         if(r.request().method()!=='GET'||!sent.length)return r.fallback();
         const mine=sent[0];
         seen.resolve();
         if(edit)await resume.promise;
         const echo=msg(8,note,null,{placeName:place,clientMessageId:mine.messageId});
         return r.fulfill({json:list([echo,...chat])});
       };
       await page.route(path,intercept);
       await search.fill(place);
       await picker.locator('.tm-meeting-add').click();
       await send.click();
       if(variant==='after')await Promise.race([seen.promise,page.waitForTimeout(5000).then(()=>{throw Error('missing receipt check')})]);
       if(edit){
         await failure.waitFor();
         await draft.locator('.tm-edit-meeting').click();
         await search.fill(changed);
         await picker.locator('.tm-meeting-add').click();
         await draft.getByText(changed,{exact:true}).waitFor();
         if(variant==='before'){
           assert(await send.isEnabled());
           assert.equal(await failure.count(),0);
           await shot('uncertain');
           console.log('BASELINE edited draft lost unresolved receipt');
           return;
         }
         assert(await send.isDisabled());
         assert.match(await failure.innerText(),/Tin trước có thể đã gửi/);
         assert.match(await failure.innerText(),/12 Bạch Đằng/);
         await shot('uncertain');
         resume.resolve();
       }
       await page.locator('[data-message-id="8"] .tm-comment-map').waitFor();
       await failure.waitFor({state:'detached'});
       assert.equal(sent.length,1);
       assert.equal(sent[0].placeName,place);
       assert.equal(await input.inputValue(),edit?note:'');
       assert.equal(await draft.count(),Number(edit));
       if(edit){
         assert(await send.isEnabled());
         await draft.getByText(changed).waitFor();
       }
       await page.unroute(path,intercept);
       if(!edit){
         await go('direct');await page.locator('[data-message-id="8"]').waitFor({state:'detached'});
         await go('group');await input.fill(note);await open();
       }
     }
     assert.deepEqual(report.errors,[]);
     console.log('PASS unconfirmed message reconciled, edited address retained',engine.name(),theme);
     return;
   }
   if(refine){
     await refineTown(page,picker,search,shot,variant);
     assert.equal(sent.length,0);
     assert.equal(await input.inputValue(),note);
     if(variant==='before')return;
     await draft.waitFor();
     await send.click();
     await page.locator('.tm-send-failure').waitFor();
     await send.click();
     await draft.waitFor({state:'detached'});
     assert.deepEqual(sent,[sent[0],sent[0]]);
     assert.deepEqual(sent[0].attachment,keepText?null:{type:'place',id:coarse?'hoi-an':typedTown?'da-lat':'old-town'});
     assert.equal(sent[0].placeName,keepText?meetingAddress:undefined);
     assert.deepEqual(report.errors,[]);
     return;
   }
   if(pressing){
     const area=secondary||theme==='light';
     const areaName=secondary?'Hoi An Market, Đà Nẵng':'Hội An, Đà Nẵng';
     await search.fill('Hội An');
     const target=lateTown?picker.getByText('Chùa Cầu',{exact:true}):area?picker.locator('.tm-area-matches button').filter({hasText:areaName}):picker.locator('.tm-meeting-add');
     await target.waitFor();
     await page.waitForTimeout(450);
     const start=await target.boundingBox();
     const x=start.x+start.width/2,y=start.y+start.height/2;
     await shot('held');
     const cdp=finger?await page.context().newCDPSession(page):null;
     if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
     else { await page.mouse.move(x,y);await page.mouse.down(); }
     const loaded=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith(lateTown?'/lib/vietnam.ts':'/v1/places'));
     directory.resolve();
     await loaded;
     await page.waitForTimeout(220);
     const end=await target.count()?await target.boundingBox():null;
     await shot('loaded');
     if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:cancelPress?'touchCancel':'touchEnd',touchPoints:[]});
     else {
       if(cancelPress)await page.mouse.move(386,160,{steps:5});
       await page.mouse.up();
     }
     await page.waitForTimeout(300);
     await shot('selected');
     console.log('PRESS',engine.name(),theme,'shift',end?end.y-start.y:'removed','draft',await draft.allInnerTexts(),'query',await search.count()?await search.inputValue():'closed');
     assert.equal(await input.inputValue(),note);
     assert.equal(sent.length,0);
     assert.equal(await page.evaluate(()=>window.locateRequests.length),0);
     if(lateTown){
       if(variant==='before'){
         assert.ok(end.y-start.y>70);
         assert.equal(await draft.count(),0);
       }else{
         assert.equal(start.y,end.y);
         if(cancelPress){
           assert.equal(await draft.count(),0);
           await picker.locator('.tm-area-matches button').first().waitFor();
           await target.click();
         }
         await draft.getByText('Chùa Cầu · Hội An',{exact:true}).waitFor();
         await send.click();
         await page.locator('.tm-send-failure').waitFor();
         await send.click();
         await page.waitForFunction(()=>!document.querySelector('.tm-send-failure'));
         assert.deepEqual(sent[0].attachment,{type:'place',id:'place-0'});
         assert.deepEqual(sent,[sent[0],sent[0]]);
         assert.deepEqual(report.errors,[]);
       }
       return;
     }
     if(variant==='before'){
       if(cancelPress&&!finger)assert.equal(await picker.count(),0);
       else if(secondary){
         assert.equal(end,null);
         assert.notEqual(await search.count()?await search.inputValue():'',areaName);
       }
       return;
     }
     assert.equal(start.y,end.y);
     if(cancelPress){
       assert.equal(await draft.count(),0);
       assert.equal(await search.inputValue(),'Hội An');
       await picker.getByText('Chùa Cầu',{exact:true}).waitFor();
       if(secondary){
         assert.equal(await target.count(),0);
         await page.keyboard.press('Escape');
         // A focused native search field may consume Escape to clear its text.
         if(await search.isVisible()&&await search.inputValue()===''){
           console.log('Escape cleared search');
           await page.keyboard.press('Escape');
         }
         await picker.waitFor({state:'detached'});
         assert.equal(await input.inputValue(),note);
         assert.equal(sent.length,0);
         assert.deepEqual(report.errors,[]);
         return;
       }
       if(!finger){
         assert.equal(await page.evaluate(()=>getSelection()?.toString()),'');
         await search.selectText();
         assert.equal(await search.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'Hội An');
         await page.mouse.click(386,160);
         await picker.waitFor({state:'detached'});
         assert.equal(await input.inputValue(),note);
         assert.equal(sent.length,0);
         await open();
         await search.fill('Hội An');
       }
       await target.click();
     }
     if(area){
       assert.equal(await search.inputValue(),areaName);
       assert.equal(await search.evaluate(el=>el===document.activeElement),true);
       assert.equal(await draft.count(),0);
       await picker.locator('.tm-meeting-add').click();
     }
     const chosen=area?areaName:'Hội An';
     await draft.getByText(chosen,{exact:true}).waitFor();
     await send.click();
     await page.locator('.tm-send-failure').waitFor();
     await send.click();
     await page.locator('.tm-chat-content a.tm-comment-map').waitFor();
     assert.equal(sent.length,2);
     assert.deepEqual(sent[0],sent[1]);
     assert.equal(sent[1].attachment,null);
     assert.equal(sent[1].placeName,chosen);
     assert.equal(sent[1].text,note);
     assert.equal(directoryReads,1);
     assert.deepEqual(report.errors,[]);
     return;
   }
   if(namesakes){
     await search.fill('cho d');
     const venues=picker.locator('button').filter({hasText:'Chợ Đông'});
     await venues.nth(1).waitFor();
     const labels=await venues.allInnerTexts();
     await shot('choices');
     assert.equal(new Set(labels).size,variant==='before'?1:2);
     await venues.nth(1).click();
     await draft.waitFor();
     await shot('draft');
     console.log('CHAT',engine.name(),theme,labels,await draft.innerText());
     if(variant==='before'){assert.doesNotMatch(await draft.innerText(),/Đà Nẵng/);return}
     assert.match(await draft.innerText(),/Chợ Đông · Đà Nẵng/);
     await input.fill(note+'!');
     await go('direct');
     await page.locator('p').filter({hasText:/^Hẹn mai nhé$/}).waitFor();
     assert.equal(await draft.count(),0);
     await go('group');
     await draft.waitFor();
     assert.match(await draft.innerText(),/Chợ Đông · Đà Nẵng/);
     assert.equal(await input.inputValue(),note+'!');
     await send.click();
     await btn('Thử lại').waitFor();
     assert.match(await draft.innerText(),/Chợ Đông · Đà Nẵng/);
     assert.deepEqual(sent[0].attachment,{id:'b',type:'place'});
     assert.deepEqual(Object.keys(sent[0]).sort(),['attachment','messageId','operationId','text']);
     await btn('Thử lại').click();
     await draft.waitFor({state:'detached'});
     const link=page.locator('[data-message-id="6"] a[href="/places/b"]');
     await link.getByText(/Đà Nẵng/).waitFor();
     assert.match(await link.getAttribute('aria-label'),/Chợ Đông · Đà Nẵng/);
     await shot('sent');
     assert.deepEqual(sent,[sent[0],sent[0]]);
     assert.deepEqual(report.errors,[]);
     console.log('PASS draft label, room isolation and id-only retry');
     return;
   }
   if(paged){
     if(variant==='after')await picker.locator('.tm-browse-places').click();
     await picker.getByText('Điểm 19',{exact:true}).waitFor();
     assert.equal(directoryReads,1);
     await search.fill('hoi an, chua cau');
     const result=picker.getByText('Chùa Cầu',{exact:true});
     if(variant==='before')await page.waitForTimeout(400);
     else await result.waitFor();
     console.log('PAGED',engine.name(),theme,'hits',await result.count(),'reads',directoryReads);
     await shot('page-two');
     assert.equal(await result.count(),variant==='before'?0:1);
     if(variant==='before')return;
     assert.equal(directoryReads,2);
     await result.click();
     await draft.waitFor();
     assert.equal(await input.inputValue(),note);
     assert.equal(sent.length,0);
     assert.deepEqual(report.errors,[]);
     return;
   }
   if(intent){
     await page.waitForTimeout(400);
     const count=await picker.getByText(/Chùa Cầu|Chợ đêm/).count();
     const height=await picker.locator('.tm-dialog-panel').evaluate(el=>el.getBoundingClientRect().height);
     console.log('INTENT',engine.name(),theme,'rows',count,'reads',directoryReads,'height',height);
     await shot('entry');
     assert.equal(count,variant==='before'?2:0);
     assert.equal(directoryReads,variant==='before'?1:0);
     assert.equal(await page.evaluate(()=>window.locateRequests.length),0);
     if(variant==='before')return;
     await browse.waitFor();
     await page.keyboard.press('Escape');
     await picker.waitFor({state:'detached'});
     assert.equal(await input.inputValue(),note);
     assert.equal(sent.length,0);
     await open();
     assert.equal(directoryReads,0);
   }
   if(late){
     const label='Chùa Cầu';
     await search.fill(label);
     const manual=picker.locator('.tm-meeting-add');
     const control=await manual.elementHandle();
     await picker.locator('.tm-message button').click();
     assert.equal(await search.inputValue(),label);
     directory.resolve();
     const venue=picker.locator('button:not(.tm-meeting-add)').filter({hasText:label});
     await venue.waitFor();
     assert(await control.evaluate(el=>el.isConnected));
     assert.equal(await search.inputValue(),label);
     assert.equal(directoryReads,2);
     await page.waitForTimeout(250);
     await shot('same-label');
     await manual.click();
     await draft.getByText(label,{exact:true}).waitFor();
     assert.equal(await input.inputValue(),note);
     assert.equal(sent.length,0);
     await draft.getByRole('button',{name:'Bỏ đính kèm'}).click();
     await open();
   }
   if(variant==='after'){
     await browse.click();
     assert.equal(await browse.getAttribute('aria-expanded'),'true');
   }
   await picker.getByText('Chùa Cầu').waitFor();
   await page.waitForTimeout(360);
   await shot('picker');
   if(variant==='before'){assert.equal(await search.count(),0);return}
   if(intent){
     await browse.click();
     assert.equal(await picker.getByText(/Chùa Cầu|Chợ đêm/).count(),0);
     assert.equal(await browse.getAttribute('aria-expanded'),'false');
     assert.equal(sent.length,0);
   }
   if(nearby){
     await checkNearby(page,picker,search,shot);
     assert.equal(await draft.count(),0);
     assert.equal(sent.length,0);
     console.log('PASS nearby chat',engine.name(),theme);
   }
   await search.fill('da nang');
   assert.equal(await picker.getByText('Chùa Cầu').count(),0);
   await picker.getByText('Chợ đêm').waitFor();
   await search.fill('chua cau');
   await picker.getByText('Chùa Cầu').click();
   await draft.waitFor();
   await draft.getByRole('button',{name:'Bỏ đính kèm'}).click();
   await open();
   await denyBeforeTyping(page,picker);
   await search.fill(place);
   await search.press('Enter');
   assert.equal(sent.length,0);
   const blocked=[];
   for(const [w,h,top,bottom,side,offset,visible] of [[390,844,47,34,0,0,510],[320,568,20,0,0,45,280],[844,390,0,21,47,0,175]]){
     await simulateViewport(page,w,h,top,bottom,side,offset,visible);
     const bounds=await picker.evaluate(el=>[...el.querySelectorAll('input,.tm-meeting-add')].map(node=>{
       const box=node.getBoundingClientRect();
       return [Math.round(box.top),Math.round(box.bottom),node.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))];
     }));
     if(bounds.length!==2||bounds.some(([y,end,ok])=>!ok||y<offset+top-1||end>offset+visible+1))blocked.push([w,bounds]);
     if(w===390)await shot('keyboard');
   }
   assert.deepEqual(blocked,[]);
   await simulateViewport(page,390,height,0,0,0,0,height);
   await picker.locator('.tm-meeting-add').click();
   await draft.getByText(place).waitFor();
   await go('direct');
   await page.waitForFunction(()=>document.querySelector('.tm-chat-composer textarea')?.value==='');
   assert.equal(await draft.count(),0);
   await go('group');
   await draft.getByText(place).waitFor();
   assert.equal(await input.inputValue(),note);
   assert.equal(sent.length,0);
   await shot('draft');
   const edit=async name=>{
     await draft.getByRole('button',{name:'Sửa địa điểm '+name,exact:true}).click();
     await picker.waitFor();
     assert.equal(await search.inputValue(),name);
     assert(await search.evaluate(el=>document.activeElement===el));
     assert(await picker.locator('.tm-meeting-add').isDisabled());
   };
   await edit(place);
   const corrected=place.replace('12','21')+' #2, Hội An';
   await search.fill(corrected);
   await picker.getByRole('button',{name:'Đóng',exact:true}).click();
   await picker.waitFor({state:'detached'});
   assert.equal(sent.length,0);
   assert.equal(await input.inputValue(),note);
   await edit(place);
   await search.fill(corrected);
   await search.press('Enter');
   assert.equal(sent.length,0);
   await picker.locator('.tm-meeting-add').click();
   await draft.getByText(corrected,{exact:true}).waitFor();
   assert.equal(await input.inputValue(),note);
   await send.click();
   await page.locator('.tm-send-failure').waitFor();
   await draft.getByText(corrected).waitFor();
   await send.click();
   const map=page.locator('.tm-chat-content a.tm-comment-map');
   await map.waitFor();
   assert.equal(await map.count(),1);
   assert.equal(new URL(await map.getAttribute('href')).searchParams.get('query'),corrected);
   assert.equal(sent.length,2);
   assert.deepEqual(sent[0],sent[1]);
   assert.equal(sent[1].attachment,null);
   assert.equal(sent[1].placeName,corrected);
   await openTestMap(page,map,corrected);
   assert.equal(sent[1].text,note);
   assert.equal(await draft.count(),0);
   assert.equal(await input.inputValue(),'');
   await page.waitForTimeout(350);
   await shot('sent');
   await simulateViewport(page,320,568,0,0,0,0,568);
   await open();
   await search.fill('B'.repeat(120));
   await picker.locator('.tm-meeting-add').click();
   await draft.waitFor();
   assert(await send.isEnabled());
   assert(await draft.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await draft.getByRole('button',{name:'Bỏ đính kèm'}).click();
   assert(await send.isDisabled());
   assert.deepEqual(report.errors,[]);
   console.log(engine.name(),theme,'meeting passed');
   return;
 }
 if(share){
   const tile=page.locator('.tm-chat-draft-attachment');
   const send=page.locator('.tm-attachment-trigger');
   await page.setViewportSize({width:1440,height:900});
   await go('group');await input.fill('Lời nhắn riêng đang viết dở');
   const choose=()=>page.evaluate(()=>{history.pushState({},'', '/inbox?trip=tour');dispatchEvent(new PopStateEvent('popstate'))});
   await choose();
   await page.locator('.tm-thread-link').first().waitFor();
   await page.waitForTimeout(250);
   const auto=await input.count();
   await page.locator('.tm-thread-link[href*="/group"]').first().click();
   await input.waitFor();
   await page.waitForTimeout(200);
   console.log(engine.name(),theme,{auto,attached:await tile.count(),prior:await input.inputValue()});
   if(variant==='before'){assert.equal(auto,1);assert.equal(await tile.count(),0);return}
   assert.equal(auto,0);
   await tile.getByText('Ba ngày ở Hội An cùng bạn bè').waitFor();
   assert.equal(sent.length,0);
   assert.equal(await input.inputValue(),'Lời nhắn riêng đang viết dở');
   assert(await send.isDisabled());
   for(const width of [1440,390,320]){
     await page.setViewportSize({width,height:740});
     await page.waitForTimeout(120);
     assert(await tile.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
     await shot('share-'+width);
   }
   await tile.locator('.tm-share-alone').click();
   await tile.waitFor({state:'detached'});
   await page.waitForFunction(()=>document.querySelector('.tm-attachment-trigger:not(:disabled)'));
   assert.equal(sent.length,1);
   assert.equal(sent[0].text,'');
   assert.deepEqual(sent[0].attachment,{type:'trip',id:'tour'});
   assert.equal(await input.inputValue(),'Lời nhắn riêng đang viết dở');
   await go('direct');await input.waitFor();
   assert.equal(await tile.count(),0);
   await go('direct?trip=tour');await tile.waitFor();
   await page.waitForURL('**/inbox/direct');
   await tile.locator('button').last().click();
   await go('direct?trip=tour');await tile.waitFor();
   await page.waitForURL('**/inbox/direct');
   await input.fill('Hẹn cuối tuần');await send.click();
   await page.waitForFunction(()=>document.querySelector('.tm-attachment-trigger')&&!document.querySelector('.tm-chat-sending'));
   assert.equal(sent.length,2);
   assert.equal(sent[1].text,'Hẹn cuối tuần');
   assert.deepEqual(sent[1].attachment,{type:'trip',id:'tour'});
   assert.deepEqual(report.errors,[]);
   console.log('PASS explicit recipient, old draft protected, repeated trip intent and caption');
   return;
 }
 if(transit){
   await page.setViewportSize({width:390,height:844});
   const send=page.locator('.tm-attachment-trigger');
   const away=async()=>{
     await page.evaluate(()=>{history.pushState({},'', '/community');dispatchEvent(new PopStateEvent('popstate'))});
     await input.waitFor({state:'detached'});
   };
   const back=async()=>{await page.goBack();await input.waitFor()};
   const waitSend=async()=>{
     for(let i=0;i<100&&!release;i++)await page.waitForTimeout(20);
     assert(release);
     const allow=release;release=undefined;
     return async()=>{const response=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/messages'));allow();await response;await page.waitForTimeout(160)};
   };
   await go('group');await input.fill('Hẹn ở bến thuyền');
   await send.click();const fail=await waitSend();
   const locked=await input.isDisabled();
   if(!locked)await input.fill('Mình mang theo máy ảnh');
   await away();await back();
   console.log(engine.name(),theme,{locked,sendAgain:await send.isEnabled(),text:await input.inputValue()});
   if(variant==='before'){assert(locked);assert(await send.isEnabled());await fail();return}
   assert(!locked);assert(await send.isDisabled());
   await shot('pending');
   assert.equal(await input.inputValue(),'Mình mang theo máy ảnh');
   await fail();
   await page.locator('.tm-send-failure').waitFor();
   assert.equal(await input.inputValue(),'Mình mang theo máy ảnh');
   await shot('separate');
   await btn('Thử lại').click();const pass=await waitSend();
   if(process.argv.includes('--persisted')){
     const {changeVisibility}=await import('./page-transition.mjs');
     await changeVisibility(page,true,true);
     await changeVisibility(page,false,true);
   }
   assert.deepEqual(sent[0],sent[1]);
   await go('direct');await input.fill('Tin riêng');
   await go('group');await page.locator('.tm-chat-composer [role=status]').waitFor();
   await pass();
   await page.locator('.tm-chat-bubble').filter({hasText:sent[0].text}).waitFor();
   assert.equal(await input.inputValue(),'Mình mang theo máy ảnh');
   assert(await send.isEnabled());
   await go('direct');await page.waitForFunction(()=>document.querySelector('.tm-chat-composer textarea')?.value==='Tin riêng');
   await send.click();const finish=await waitSend();
   await page.evaluate(async()=>{const {useWorkspace}=await import('/src/state/workspace.ts');useWorkspace.getState().setActor('someone-else')});
   await finish();
   assert(await page.evaluate(async()=>{const {useWorkspace}=await import('/src/state/workspace.ts');const state=useWorkspace.getState();return !state.deliveries.size&&!Object.keys(state.messages).length}));
   assert.deepEqual(report.errors,[]);
   console.log('PASS next draft, retry, late acknowledgement, room and actor isolation');
   return;
 }
 if(identity){
   const sizes=[[320,100],[390,100],[768,100],[1440,100],[320,125],[390,150]];
   const collect=async kind=>{
     for(const [width,scale] of sizes){
       await page.setViewportSize({width,height});
       await page.evaluate(scale=>document.documentElement.style.fontSize=scale+'%',scale);
       await page.waitForTimeout(100);
       const result=await page.evaluate(kind=>{
         const feed=kind==='feed';
         const name=document.querySelector(feed?'.tm-post-identity strong':'.tm-chat-author a[href="/u/tuan-phong"] strong');
         const row=name.closest(feed?'.tm-post':'.tm-chat-bubble');
         const avatar=row.querySelector(feed?'.tm-author-photo .tm-avatar':'.tm-avatar');
         const a=avatar.getBoundingClientRect(),n=name.getBoundingClientRect();
         const style=sel=>getComputedStyle(document.querySelector(sel));
         const header=feed?'.tm-community-header':'.tm-inbox-conversation-heading';
         const list=feed?'.tm-feed':'.tm-chat-list';
         const link=avatar.closest('a');
         return {name:name.innerText,initials:avatar.innerText,gap:n.left-a.right,offset:a.top-n.top,link:link?.pathname??null,
           ink:style(feed?'.tm-post-meta time':'.tm-chat-author time').color,
           divider:style(header).borderBottom,listTop:style(list).borderTop,
           overflow:document.documentElement.scrollWidth-innerWidth,
           hiddenLinks:document.querySelectorAll('.tm-chat-bubble .sr-only a').length,
           card:document.querySelector('.tm-chat-preview')?.getBoundingClientRect().height,
           label:document.querySelector('.tm-chat-preview')?.getAttribute('aria-label'),
           clip:[...document.querySelectorAll('.tm-chat-author,.tm-chat-preview,.tm-chat-preview strong,.tm-chat-composer,.tm-post-identity')].some(el=>el.scrollWidth>el.clientWidth+1)};
       },kind);
       if(scale===100 && [390,1440].includes(width)){
         const selectors=kind==='feed'?['.tm-post-meta time']:['.tm-chat-author time','.tm-chat-preview small'];
         const texts=await page.evaluate(selectors=>selectors.map(selector=>{
           const el=document.querySelector(selector);
           const {x,y,right,bottom}=el.getBoundingClientRect();
           return {selector,x,y,right,bottom,ink:getComputedStyle(el).color};
         }),selectors);
         const hidden=await page.addStyleTag({content:selectors.join(',')+'{visibility:hidden!important}'});
         const rgb=await sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
         await hidden.evaluate(el=>el.remove());
         const lum=rgb=>{
           const [r,g,b]=rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
           return r*.2126+g*.7152+b*.0722;
         };
         result.contrast=texts.map(({selector,x,y,right,bottom,ink})=>{
           assert(ink.startsWith('rgb(')&&x>=0&&y>=0&&bottom<=height&&right<=width,selector+' '+ink);
           const fg=lum(ink.match(/[0-9]+/g).map(Number));
           let ratio=Infinity;
           for(let i=Math.ceil(x);i<right;i++)for(let j=Math.ceil(y);j<bottom;j++){
             const offset=3*(width*j+i);
             const bg=lum([...rgb.subarray(offset,offset+3)]);
             ratio=Math.min(ratio,(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05));
           }
           return {selector,ink,ratio:+ratio.toFixed(3)};
         });
       }
       report.matrix.push({kind,width,scale,...result});
       if(width!==768)await shot(kind+'-'+width+'-'+scale);
     }
   };
   await page.locator('.tm-post-identity strong').first().waitFor();
   await collect('feed');
   await go('group');await page.locator('.tm-chat-preview').waitFor();
   await collect('chat');
   await page.evaluate(()=>document.documentElement.style.fontSize='');
   await page.setViewportSize({width:390,height});
   const sender=page.locator('.tm-chat-author a[href="/u/tuan-phong"]');
   await sender.focus();
   await page.keyboard.press('Tab');
   report.tabToPreview=await page.locator('.tm-chat-preview').evaluate(el=>document.activeElement===el);
   if(!report.tabToPreview)await page.locator('.tm-chat-preview').focus();
   await page.keyboard.press('Tab');
   report.focusAfter=await page.evaluate(()=>document.activeElement.closest('.sr-only')?'hidden':document.activeElement.tagName);
   await page.evaluate(async()=>{const {useLanguage}=await import('/src/lib/language.ts');useLanguage.getState().select('en')});
   const preview=page.locator('.tm-chat-preview');
   await page.locator('.tm-chat-input textarea[placeholder="Message…"]').waitFor();
   report.en=await preview.getAttribute('aria-label');
   await shot('english');
   await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
   console.log(engine.name(),theme,report.focusAfter,report.en,report.matrix.filter(m=>m.clip||m.overflow).map(m=>m.kind+m.width));
   if(variant==='after'){
     assert.deepEqual(report.errors,[]);
     assert(report.matrix.every(m=>m.listTop.startsWith('0px')&&m.divider.startsWith('1px')));
     assert(report.matrix.flatMap(m=>m.contrast??[]).every(c=>c.ratio>=4.5));
     assert.notEqual(report.focusAfter,'hidden');
     assert(report.matrix.every(m=>!m.hiddenLinks&&!m.overflow&&!m.clip&&m.link==='/u/tuan-phong'&&m.name===a.displayName));
     assert.equal(report.en,'View trip · '+attachment.title);
     await page.locator('.tm-chat-author a[href="/u/tuan-phong"] .tm-avatar').click();
     await page.waitForURL('**/u/tuan-phong');
     await page.locator('.tm-profile-identity h2').filter({hasText:a.displayName}).waitFor();
     await page.goBack();
     await preview.waitFor();
     assert.equal(await preview.getAttribute('aria-label'),report.en);
     assert.deepEqual(report.errors,[]);
   }
   return;
 }
 await go('group');await page.locator('.tm-chat-preview').waitFor();
 await input.fill('Nhớ mang theo nước.');
 for(const width of widths){
   await page.setViewportSize({width,height});await page.waitForTimeout(75);
   const row=await page.evaluate(()=>{
     const rect=s=>document.querySelector(s).getBoundingClientRect();
     const card=rect('.tm-chat-preview'),log=rect('.tm-chat-list'),composer=rect('.tm-chat-composer');
     return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,card:Math.round(card.height),thread:Math.round(log.width),bottom:Math.round(composer.bottom),
       clipped:card.right>log.right+1||card.left<log.left-1||composer.bottom>innerHeight+1||rect('.tm-chat-input textarea').width<55};
   });
   report.matrix.push(row);
   if([320,390,768,1024,1536].includes(width))await shot('group-'+width);
 }
 if(audit){
   await writeFile(dir+'/report.json',JSON.stringify({...report,height},null,2)+'\n');
   console.log(variant,report.matrix);
   if(variant==='after')assert.deepEqual(report.matrix.filter(x=>x.overflow||x.clipped),[]);
   return;
 }
 assert.equal(await input.inputValue(),'Nhớ mang theo nước.');
 await page.setViewportSize({width:1536,height});
 await go('direct');await page.locator('.tm-inbox-conversation-heading h2').filter({hasText:a.displayName}).waitFor();await page.getByText('Hẹn mai nhé',{exact:true}).first().waitFor();await shot('direct');
 await go('waiting');await input.waitFor({state:'detached'});await page.waitForTimeout(250);await shot('waiting');
 await go('request');await btn('Chấp nhận').waitFor();await shot('request');
 if(variant==='after'){
    assert.deepEqual(report.matrix.filter(x=>x.overflow||x.clipped||x.card>96),[]);
    await btn('Chấp nhận').click();await input.waitFor();
    await go('group');await page.locator('.tm-chat-preview').waitFor();
    assert.equal(await input.inputValue(),'Nhớ mang theo nước.');
    assert.equal(await page.locator('.tm-chat-list .tm-chat-author').count(),3);
    assert.equal(await page.locator('.tm-chat-list .tm-chat-author').filter({hasText:'@thanh-nga'}).count(),1);
    assert.equal(await page.locator('.tm-chat-preview').getAttribute('href'),attachment.href);
    await btn('Mở thông tin').click();await page.locator('.tm-inbox-person').waitFor();await shot('info');
    await btn('Ẩn thông tin').click();await page.setViewportSize({width:320,height:700});
    await btn('Gửi').click();await btn('Thử lại').waitFor();await shot('retry');
    assert.equal(await input.inputValue(),sent[0].text);
    await btn('Thử lại').click();await page.locator('.tm-chat-bubble').filter({hasText:sent[0].text}).waitFor();
    assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);assert.equal(await input.inputValue(),'');report.retry=true;
    chat.unshift(msg(7,'',b,{attachment:{type:'place',title:'Phố cổ Hội An',id:'hoi-an',available:true,href:'/places/hoi-an'}}));
    await go('direct');await page.locator('.tm-inbox-conversation-heading h2').filter({hasText:a.displayName}).waitFor();await go('group');
    await page.locator('.tm-chat-saveable img').waitFor();
    assert.equal(await page.locator('.tm-chat-saveable a').getAttribute('href'),'/places/hoi-an');
    await btn('Lưu địa điểm').waitFor();
    await page.waitForTimeout(180);
    const log=page.locator('.tm-chat-list');
    report.bottomGap=await log.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop);
    assert(Math.abs(report.bottomGap)<3,'Bottom gap: '+report.bottomGap);
    await shot('place');
    await log.evaluate(el=>el.scrollTop=0);
    await page.waitForTimeout(100);
    await page.setViewportSize({width:320,height:575});await page.waitForTimeout(160);
    report.readingOffset=await log.evaluate(el=>el.scrollTop);assert(report.readingOffset<3);
    await page.setViewportSize({width:320,height:700});
    await go('revoked');await page.locator('.tm-inbox-thread [role="alert"]').waitFor();
    assert.equal(await page.locator('.tm-chat-bubble,.tm-chat-composer,.tm-chat-preview').count(),0);report.denied=true;
    await page.getByRole('link',{name:'Về hộp thư'}).click();
    const field=page.getByRole('searchbox');await field.fill('zzzzz');await btn('Xóa tìm kiếm').click();assert.equal(await field.inputValue(),'');
    empty=true;await btn('Tin nhắn chờ').click();await page.getByText('Không có tin nhắn chờ.').waitFor();
    await btn('Chính').click();await btn('Bắt đầu trò chuyện').waitFor();await shot('empty');
    await btn('Bắt đầu trò chuyện').click();await page.getByRole('dialog').waitFor();
    assert.deepEqual(report.errors,[]);
 }
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report.errors,report.matrix.filter(x=>x.overflow||x.clipped));
 } finally {await browser.close()}
}
try{
 await server.listen();
 for(const engine of (!finger&&process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium])){
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme);
 }
}finally{await server.close()}
