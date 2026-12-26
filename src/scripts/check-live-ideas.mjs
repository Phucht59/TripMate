import {observeJourney} from './check-journey-ui.mjs';
import {changeVisibility} from './page-transition.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import { chromium, firefox, webkit } from 'playwright-core';
import { build, createServer, preview } from 'vite';
import { createAuthority } from '../services/api/index.ts';
import { getFirebaseAdmin,usesFirebaseEmulators } from '../services/api/lib/firebase-admin.mjs';

assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
const admin=getFirebaseAdmin(),api=createAuthority({publicBrowsing:true,origins:['http://127.0.0.1:4389']});
process.env.VITE_FIREBASE_PROJECT_ID=process.env.GCLOUD_PROJECT;
process.env.VITE_FIREBASE_AUTH_EMULATOR_URL='http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST;
process.env.VITE_API_BASE_URL='';
const exploreTab=process.argv.includes('--explore-tab')?'explore':process.argv.includes('--place-tab')?'place':undefined;
const priorExplore=process.argv.includes('--prior-explore');
if(priorExplore)assert(exploreTab);
const priorGuideTab=process.argv.includes('--prior-guide-tab');
const shareTab=process.argv.includes('--share-tab');
const guideTab=shareTab||priorGuideTab||process.argv.includes('--guide-tab');
const priorSavedTab=process.argv.includes('--prior-saved-tab');
const savedTab=priorSavedTab||process.argv.includes('--saved-tab');
const profileTab=process.argv.includes('--profile-tab')||process.argv.includes('--prior-profile-tab');
const priorFeed=process.argv.includes('--prior-feed-tab')||process.argv.includes('--prior-profile-tab');
const feedTab=exploreTab||profileTab||priorFeed||process.argv.includes('--feed-tab');
const priorStop=process.argv.includes('--prior-stop');
const nativeStop=process.argv.includes('--native-stop');
if(priorStop||guideTab||savedTab||feedTab||process.argv.includes('--board-tab')||process.argv.includes('--native-history'))assert(nativeStop);
const dateReview=process.argv.includes('--date-review');
const priorScheduled=process.argv.includes('--prior-scheduled');
const scheduled=priorScheduled||process.argv.includes('--scheduled');
if(scheduled)assert(process.argv.includes('--meeting'));
const priorVenue=process.argv.includes('--prior-venue');
const priorNoticeMark=process.argv.includes('--prior-notice-mark');
const priorLinked=process.argv.includes('--prior-linked-comment');
const linkedComment=priorLinked||process.argv.includes('--linked-comment');
const venue=linkedComment||priorVenue||process.argv.includes('--venue');
if(linkedComment)assert(process.argv.includes('--plan-comment')&&process.argv.includes('--nearby'));
if(venue&&!linkedComment)assert(process.argv.includes('--meeting'));
const priorReceipt=process.argv.includes('--prior-vote-recovery');
const voteRecovery=priorReceipt||process.argv.includes('--vote-recovery');
let dropAction,holdVoteReceipt,holdPlan,holdComment,holdDelivery;
const priorOverlap=process.argv.includes('--prior-overlap');
let rejectReceipt=false;
const priorPress=process.argv.includes('--prior-press');
const press=priorPress||process.argv.includes('--press-ballot');
const priorPages=process.argv.includes('--prior-pages');
const decisionPages=priorPages||process.argv.includes('--decision-pages');
const priorTwin=process.argv.includes('--prior-twin');
const twin=priorTwin||process.argv.includes('--twin');
const lateVote=process.argv.includes('--late-ballot');
const priorVote=process.argv.includes('--prior-ballot');
const grantRace=lateVote||process.argv.includes('--grant-race');
const priorGrant=process.argv.includes('--prior-grant');
const compiled=process.argv.includes('--compiled');
const lostChat=process.argv.includes('--lost-chat');
const engine=process.argv.includes('--webkit')?webkit:process.argv.includes('--firefox')?firefox:chromium;
const transport=lostChat?(await import('./check-chat-transport.mjs')).chatTransport(api):null;
if(lostChat)assert(compiled);
const options={root:'apps/web',envDir:false,cacheDir:'node_modules/.vite-live-ideas',
 plugins:[transport?.plugin,{name:'local-signal',enforce:'pre',transform(code,id){
   if(process.argv.includes('--publish-retry')&&process.argv.includes('--prior')&&id.endsWith('/features/TripMemories.tsx'))
     return execFileSync('git',['show','d3a65eb:src/apps/web/src/features/TripMemories.tsx'],{encoding:'utf8'});
   if(process.argv.includes('--late-direct')&&process.argv.includes('--prior')&&/\/features\/(Library|Connections)\.tsx$/.test(id))
     return execFileSync('git',['show','54a472c:src/apps/web/src/features/'+id.split('/').at(-1)],{encoding:'utf8'});
   if(process.argv.includes('--late-forward')&&process.argv.includes('--prior')&&id.endsWith('/features/PostInteraction.tsx'))
     return execFileSync('git',['show','8dc204b:src/apps/web/src/features/PostInteraction.tsx'],{encoding:'utf8'});
   if(process.argv.includes('--old-focus')&&['/App.tsx','/features/Library.tsx'].some(path=>id.endsWith(path)))
     return execFileSync('git',['show','3f7c8f3:src/apps/web/src/'+id.split('/apps/web/src/').at(-1)],{encoding:'utf8'});
   if(process.argv.includes('--deep-library')&&process.argv.includes('--old-depth')&&/\/features\/(Library|SavedRoute)\.tsx$/.test(id))
     return execFileSync('git',['show','b235804:src/apps/web/src/features/'+id.split('/').at(-1)],{encoding:'utf8'});
   if(process.argv.includes('--library-denial')&&process.argv.includes('--prior')&&id.endsWith('/features/Library.tsx'))
     return execFileSync('git',['show','c6f8631:src/apps/web/src/features/Library.tsx'],{encoding:'utf8'});
   if(process.argv.includes('--notice-block')&&process.argv.includes('--prior')&&id.endsWith('/features/CommunityRoute.tsx'))
     return execFileSync('git',['show','268e06a:src/apps/web/src/features/CommunityRoute.tsx'],{encoding:'utf8'});
   if(process.argv.includes('--notice-feed')&&process.argv.includes('--prior')&&id.endsWith('/lib/postOpen.ts'))
     return execFileSync('git',['show','8707c24:src/apps/web/src/lib/postOpen.ts'],{encoding:'utf8'});
   if(process.argv.includes('--relink')&&process.argv.includes('--stale')&&id.endsWith('/features/Community.tsx')){
     const control=code.replace(/const watchedId = albumId .*?;/,'const watchedId = albumId;');
     assert.notEqual(control,code);
     return control;
   }
   if(process.argv.includes('--audience-photos')&&process.argv.includes('--prior')&&id.endsWith('/features/Community.tsx'))
     return execFileSync('git',['show','6fe3b6b:src/apps/web/src/features/Community.tsx'],{encoding:'utf8'});
   if(process.argv.includes('--audience-signal')&&process.argv.includes('--prior')&&id.endsWith('/features/Community.tsx'))
     return execFileSync('git',['show','2cc27a2:src/apps/web/src/features/Community.tsx'],{encoding:'utf8'});
   if(process.argv.includes('--group-signal')&&process.argv.includes('--prior')&&['Community','Connections'].some(name=>id.endsWith('/features/'+name+'.tsx')))
     return execFileSync('git',['show','d9b851b:src/apps/web/src/features/'+id.split('/').at(-1)],{encoding:'utf8'});
   if(process.argv.includes('--rail-follow')&&process.argv.includes('--prior')&&id.endsWith('/features/Community.tsx'))
     return execFileSync('git',['show','adea753:src/apps/web/src/features/Community.tsx'],{encoding:'utf8'});
   if(process.argv.includes('--memory-denial')&&process.argv.includes('--prior')&&id.endsWith('/features/TripMemories.tsx'))
     return execFileSync('git',['show','e06212d:src/apps/web/src/features/TripMemories.tsx'],{encoding:'utf8'});
   if(process.argv.includes('--member-denial')&&process.argv.includes('--prior')&&id.endsWith('/features/Connections.tsx'))
     return execFileSync('git',['show','decad18:src/apps/web/src/features/Connections.tsx'],{encoding:'utf8'});
   if(process.argv.includes('--expense-denial')&&process.argv.includes('--prior')&&/\/features\/(Trips|Expenses)\.tsx$/.test(id))
     return execFileSync('git',['show','e4e74f2:src/apps/web/src/features/'+id.split('/').at(-1)],{encoding:'utf8'});
   if(process.argv.includes('--comment-reload')&&process.argv.includes('--prior')&&id.endsWith('/state/workspace.ts'))
     return execFileSync('git',['show','0612bc5:src/apps/web/src/state/workspace.ts'],{encoding:'utf8'});
   if(priorNoticeMark&&id.endsWith('/features/Notifications.tsx'))
     return execFileSync('git',['show','9b5610a:src/apps/web/src/features/Notifications.tsx'],{encoding:'utf8'});
   if(priorLinked&&/\/features\/(Community|PostCard|AddPlaceToTrip)\.tsx$/.test(id))
     return execFileSync('git',['show','2829ab4:src/apps/web/src/features/'+id.split('/').at(-1)],{encoding:'utf8'});
   if(priorGuideTab&&/\/(features\/(Explore|ShareDiscovery)|components\/tripmate\/GuideCopyDialog)\.tsx$/.test(id))
     return execFileSync('git',['show','969b988:src/apps/web/src/'+id.split('/apps/web/src/')[1]],{encoding:'utf8'});
   if(priorExplore&&id.endsWith('/features/Explore.tsx'))
     return execFileSync('git',['show','bf69079:src/apps/web/src/features/Explore.tsx'],{encoding:'utf8'});
   if(priorSavedTab&&/\/features\/(Library|SavedRoute)\.tsx$/.test(id))
     return execFileSync('git',['show','c391cf2:src/apps/web/src/features/'+id.split('/').at(-1)],{encoding:'utf8'});
   if(priorFeed&&profileTab&&id.endsWith('/features/Library.tsx'))
     return execFileSync('git',['show','b31377a:src/apps/web/src/features/Library.tsx'],{encoding:'utf8'});
   if(priorFeed&&!profileTab&&/\/features\/Community(Route)?\.tsx$/.test(id))
     return execFileSync('git',['show','a4f40ae:src/apps/web/src/features/'+id.split('/').at(-1)],{encoding:'utf8'});
   if(priorStop&&id.endsWith('/features/AddPlaceToTrip.tsx'))
     return execFileSync('git',['show','c3fcdd4:src/apps/web/src/features/AddPlaceToTrip.tsx'],{encoding:'utf8'});
   if(dateReview&&process.argv.includes('--prior')&&id.endsWith('/features/GroupIdeas.tsx'))
     return execFileSync('git',['show','561f1d4:src/apps/web/src/features/GroupIdeas.tsx'],{encoding:'utf8'});
   if(priorScheduled&&id.endsWith('/features/GroupIdeas.tsx'))
     return execFileSync('git',['show','7cc4267:src/apps/web/src/features/GroupIdeas.tsx'],{encoding:'utf8'});
   if(priorVenue&&/\/features\/(Connections|GroupIdeas)\.tsx$/.test(id)){
     return execFileSync('git',['show','7cb730e:src/apps/web/src/'+id.split('/apps/web/src/')[1]],{encoding:'utf8'});
   }
   if(process.argv.includes('--prior-slots')&&id.endsWith('/features/TripMemories.tsx'))
     return code.replace('nextSlot.current = reserved + 1;', 'nextSlot.current = 0;');
   if(process.argv.includes('--prior-profile-album')&&id.endsWith('/features/TripMemories.tsx'))
     return execFileSync('git',['show','81973cb:src/apps/web/src/features/TripMemories.tsx'],{encoding:'utf8'});
   if(priorOverlap&&id.endsWith('/features/GroupIdeas.tsx')){
     return execFileSync('git',['show','664e9e6:src/apps/web/src/features/GroupIdeas.tsx'],{encoding:'utf8'});
   }
   if(priorReceipt&&id.endsWith('/features/GroupIdeas.tsx')){
     return execFileSync('git',['show','b7e7074:src/apps/web/src/features/GroupIdeas.tsx'],{encoding:'utf8'});
   }
   if(priorPress&&id.endsWith('/features/GroupIdeas.tsx')){
     return execFileSync('git',['show','e1f5a3c:src/apps/web/src/features/GroupIdeas.tsx'],{encoding:'utf8'});
   }
   if(priorPages&&/\/(features\/GroupIdeas\.tsx|lib\/api\.ts)$/.test(id)){
     const file=id.split('/apps/web/src/')[1];
     return execFileSync('git',['show','10994fc:src/apps/web/src/'+file],{encoding:'utf8'});
   }
   if(priorTwin&&id.endsWith('/features/GroupIdeas.tsx')){
     return execFileSync('git',['show','3736a31:src/apps/web/src/features/GroupIdeas.tsx'],{encoding:'utf8'});
   }
   // Scope the historical signal module to the historical decision screen.
   if(grantRace&&priorGrant&&id.endsWith('/features/GroupIdeas.tsx')){
     code=execFileSync('git',['show','c7b40b0:src/apps/web/src/features/GroupIdeas.tsx'],{encoding:'utf8'})
       .replace('@/lib/chatSignal','@/lib/chatSignal.ts?prior-grant');
   }
   if(grantRace&&priorGrant&&id.endsWith('/lib/chatSignal.ts?prior-grant')){
     return execFileSync('git',['show','c7b40b0:src/apps/web/src/lib/chatSignal.ts'],{encoding:'utf8'}).replace('8080','19830');
   }
   if(lateVote&&priorVote&&id.endsWith('/features/GroupIdeas.tsx')){
     code=execFileSync('git',['show','61add64:src/apps/web/src/features/GroupIdeas.tsx'],{encoding:'utf8'});
   }
   if(grantRace&&id.endsWith('/features/GroupIdeas.tsx')){
     // Hold the notification at the UI boundary, never change API authorization.
     return code.replace('if (!disposed) lost();','if (!disposed) (window.delayGrant ? window.pendingGrant = () => { if (!disposed) lost(); } : lost());');
   }
   if(id.endsWith('/lib/chatSignal.ts'))return code.replace('8080','19830');
   if(id.endsWith('/lib/session.ts')){
     if(compiled)return code.replace('import.meta.env.DEV &&','true &&')+
       "\nimport {signInWithEmailAndPassword} from 'firebase/auth';window.testSession={firebaseAuth,signInWithEmailAndPassword};";
     return code+"\nexport {signInWithEmailAndPassword} from 'firebase/auth';";
   }
 }}],server:{host:'127.0.0.1',port:4389,strictPort:true,hmr:false}};
async function serve(){
 if(compiled){
   // Build the regular module graph, with only the local emulator bridges above.
   const config={...options,mode:'device-review',build:{outDir:'../../.local/launch/ideas-compiled',emptyOutDir:true}};
   await build(config);
   return preview({...config,preview:options.server});
 }
 const dev=await createServer(options);
 await dev.listen();
 return dev;
}
const server=await serve();
const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
const errors=[];
let interruptReminder=false,delaySuggestions,delayBallot,delayProposal;
const missingReceipt=process.argv.includes('--missing-receipt');
let tabs,reloadingPublisher;
async function actor(handle,width,isolated){
 const email=key()+'@example.test',password=key();
 const {uid}=await admin.auth.createUser({email,password,emailVerified:true});
 await admin.db.doc('members/'+uid).set({enabled:true,status:'active'});
 const context=isolated?.context??await browser.newContext({hasTouch:dateReview,baseURL:'http://127.0.0.1:4389',viewport:{width,height:844}});
 const page=isolated?.page??await context.newPage();
 if(isolated)await page.setViewportSize({width,height:844});
 let signalLoads=0;
 if(compiled)page.on('response',res=>{
   if(res.ok()&&new URL(res.url()).pathname.startsWith('/assets/firestore-'))signalLoads++;
 });
 page.setDefaultTimeout(15000);
 page.on('pageerror',e=>{
   if(transport?.interrupted(page,e,engine.name()))return;
   if(page===reloadingPublisher&&engine===webkit&&e.name==='Fetch API cannot load http'&&
     /127[.]0[.]0[.]1:19830\/google[.]firestore[.]v1[.]Firestore\/Listen\/channel[?].* due to access control checks[.]$/.test(e.message)){
     console.log('TRANSPORT WebKit cancelled emulator listener during publisher reload');
     return;
   }
   errors.push(e.name);
 });
 await page.context().route(lostChat?/\/v1\/(?!inbox\/[^/]+\/messages(?:\?|$))/:'**/v1/**',async r=>{
   const req=r.request(),url=new URL(req.url());
   if(url.port!=='4389')return r.continue();
   if(delayProposal && url.pathname.endsWith('/apply') && req.postDataJSON()?.action==='suggest'){
     const wait=delayProposal;
     delayProposal=undefined;
     await wait();
   }
   if(delayBallot && url.pathname.endsWith('/apply') && req.postDataJSON()?.action==='vote'){
     const wait=delayBallot;
     delayBallot=undefined;
     await wait();
   }
   if(delaySuggestions && url.pathname.endsWith('/suggestions') && req.frame().page()===page){
     const wait=delaySuggestions;
     delaySuggestions=undefined;
     await wait();
   }
   if(missingReceipt && interruptReminder && url.pathname.endsWith('/apply') && req.postDataJSON()?.action==='reminder'){
     interruptReminder=false;
     return r.abort();
   }
   if(rejectReceipt&&url.pathname.includes('/operations/')){
     rejectReceipt=false;
     return r.fulfill({status:503,json:{code:'authority-unavailable'}});
   }
   const interrupt=dropAction && url.pathname.endsWith('/apply') && req.postDataJSON()?.action===dropAction;
   if(interrupt)dropAction=undefined;
   if(interrupt&&missingReceipt)return r.abort();
   const res=await api.request(url.pathname+url.search,{headers:req.headers(),method:req.method(),body:req.postData()??undefined});
   if(holdDelivery&&req.method()==='POST'&&url.pathname===holdDelivery.path){
     const gate=holdDelivery;
     holdDelivery=undefined;
     assert.equal(res.status,200);
     gate.arrived.resolve();
     await gate.release.promise;
     if(gate.unavailable)return r.fulfill({status:503,json:{code:'authority-unavailable'}});
     if(!gate.confirm)return r.abort().catch(()=>{});
   }
   if(holdComment&&req.method()==='POST'&&url.pathname.endsWith('/comments')){
     const gate=holdComment;
     holdComment=undefined;
     gate.arrived.resolve();
     await gate.resume.promise;
   }
   if(holdPlan&&url.pathname===holdPlan.path&&req.method()==='GET'){
     const gate=holdPlan;
     holdPlan=undefined;
     gate.arrived.resolve();
     await gate.resume.promise;
   }
   if(holdVoteReceipt&&url.pathname.endsWith('/apply')&&req.postDataJSON()?.action==='vote'){
     const wait=holdVoteReceipt;
     holdVoteReceipt=undefined;
     assert.equal(res.status,200);
     await wait();
   }
   if(interrupt){assert.equal(res.status,200);return r.abort()}
   if(interruptReminder && url.pathname.endsWith('/apply') && req.postDataJSON()?.action==='reminder'){
     assert.equal(res.status,200);
     interruptReminder=false;
     return r.abort();
   }
   if(res.status>=400)console.log(req.method(),url.pathname.split('/')[2],res.status,
     req.frame().page()===page?'primary':'other',url.pathname.split('/')[2]==='trips'?(url.pathname.split('/')[4]??'summary'):'other',
     (await res.clone().json().catch(()=>null))?.code);
   await r.fulfill({status:res.status,contentType:res.headers.get('content-type')||'application/json',body:Buffer.from(await res.arrayBuffer())});
 });
 await page.goto('http://127.0.0.1:4389/auth');
 assert.equal(signalLoads,0);
 const token=await page.evaluate(async({email,password})=>{
   const {firebaseAuth,signInWithEmailAndPassword}=window.testSession??await import('/src/lib/session.ts');
   const {user}=await signInWithEmailAndPassword(firebaseAuth,email,password);
   return user.getIdToken();
 },{email,password});
 async function call(path,body,method=body?'POST':'GET',expected=200){
   const result=await api.request('/v1/'+path,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:body&&JSON.stringify(body)});
   assert.equal(result.status,expected,path.split('/')[0]);return result.json();
 }
 await call('account/onboarding',{handle,displayName:handle,tastes:process.argv.includes('--rail-follow')?['Ẩm thực']:[]});
 return {page,call,uid,handle,signals:()=>signalLoads};
}
const endBaseline=Symbol();
try{
 if(nativeStop)tabs=await (await import('./check-native-stop.mjs')).nativeTabs();
 const a=await actor('mai-an',1440),b=await actor('linh-an',390,tabs);
 const demand=process.argv.includes('--catalog-demand');
 const sourceAddress=process.argv.includes('--source-place')?'Cổng phụ, Chợ đêm, Hội An, Đà Nẵng':'';
 const inspiration=await b.call('community',{operationId:key(),body:'Ngắm đèn lồng bên sông Hoài',kind:'status',
   ...(sourceAddress&&{location:sourceAddress}),
   visibility:'public',placeIds:demand||linkedComment?[]:['hoi-an'],guideId:null,mediaIds:[]});
 const author=(await a.call('posts/'+inspiration.id)).author;
 assert.equal(author.handle,b.handle);
 await a.call('profiles/'+author.handle+'/follow',{enabled:true},'PUT');
 assert((await a.call('community?mode=following')).items.some(row=>row.id===inspiration.id));
 const day=offset=>new Date(Date.now()+7*3600000+offset*86400000).toISOString().slice(0,10);
 const {id}=await a.call('trips',{operationId:key(),title:'Hội An cùng nhau',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',startDate:day(-1),endDate:day(3),savedPlaceIds:[]});
 const trip='trips/'+id;
 const invite=await a.call(trip+'/invites',{operationId:key(),handle:b.handle,role:'COMPANION'});
 await b.call('invites/'+invite.id+'/accept',{});
 if(process.argv.includes('--planner-duplicate')){
   const p=b.page;
   const writes=[];
   p.on('request',req=>{
     if(req.url().endsWith('/apply'))writes.push(req.postDataJSON().action);
   });
   await p.goto('/'+trip+'/planner');
   await p.locator('.tm-plan-ideas-trigger').click();
   await p.locator('.tm-suggest-place summary').click();
   const field=p.locator('.tm-suggest-place input');
   const raw=' PHỐ   cổ Hội An '.normalize('NFD');
   await field.fill(raw);
   const send=p.getByRole('button',{name:'Gửi đề xuất',exact:true});
   await p.waitForFunction(()=>!document.querySelector('.tm-suggest-place button')?.disabled);
   const revision=(await a.call(trip)).trip.revision;
   await a.call(trip+'/apply',{action:'suggest',location:'Phố cổ Hội An',operationId:key(),baseRevision:revision});
   const conflict=p.waitForResponse(r=>r.url().endsWith('/apply'));
   await send.click();
   const response=await conflict;
   assert.equal(response.status(),409);
   assert.equal((await response.json()).code,'suggestion-pending');
   const jump=p.locator('.tm-suggest-place').getByText('Xem đề xuất',{exact:true});
   await jump.click();
   const vote=p.locator('.tm-proposal-list .tm-ballot');
   assert(await vote.evaluate(el=>el===document.activeElement));
   assert.equal(await field.inputValue(),raw);
   assert.deepEqual(writes,['suggest']);
   for(const flag of [true,false]){
     await vote.click();
     await p.locator('.tm-ballot[aria-pressed='+flag+']').waitFor();
     const items=(await a.call(trip+'/suggestions?status=pending')).items;
     assert.equal(items.length,1);
     assert.equal(items[0].votes,Number(flag));
     assert.equal(items[0].supported,false);
     assert.equal((await b.call(trip+'/suggestions')).items[0].supported,flag);
   }
   assert.deepEqual(writes,['suggest','vote','vote']);
   assert.deepEqual(errors,[]);
   console.log('PASS concurrent planner suggestion, retained address, vote and withdrawal');
 }else if(nativeStop){
   const {verifyStop,verifyFeed,verifyBoard,verifySaved,verifyGuide}=await import('./check-native-stop.mjs');
   const hold=gate=>{holdPlan=gate};
   if(process.argv.includes('--board-tab'))await verifyBoard({a,b,id,hold});
   else if(guideTab)await verifyGuide({a,b,prior:priorGuideTab,hold,key,day,shareTab,tripId:id});
   else if(savedTab)await verifySaved({a,b,prior:priorSavedTab,hold,key});
   else if(feedTab)await verifyFeed({a,b,prior:priorFeed||priorExplore,hold,key,profileTab,exploreTab});
   else await verifyStop({a,b,id,trip,day,prior:priorStop,hold});
   assert.deepEqual(errors,[]);
 }else if(process.argv.includes('--publish-retry')){
   const p=a.page;
   await a.call(trip+'/apply',{action:'save-stop',operationId:key(),baseRevision:(await a.call(trip)).trip.revision,stopId:key(),
     fields:{title:'Bến đèn lồng',placeId:null,location:'Cổng sau',date:day(0),dayIndex:null,time:'07:45',sharedNote:'TEAM_ONLY'},privateNote:'OWNER_ONLY'});
   const path='/v1/'+trip+'/share/guide';
   const writes=[];
   p.on('request',r=>{
     if(new URL(r.url()).pathname===path)writes.push(r.postDataJSON());
   });
   await p.goto('/'+trip+'/planner');
   const form=p.locator('.tm-share-preview');
   const priorForm=process.argv.includes('--prior');
   const tips='Đến trước giờ hẹn mười phút';
   const editor=form.locator('[name=summary]');
   async function publish(summary,retry=false){
     await p.locator('.tm-trip-publish').click();
     await editor.waitFor();
     if(retry){
       await p.setViewportSize({width:390,height:844});
       await p.waitForTimeout(400);
       const restored=await editor.inputValue()===summary;
       console.log('DRAFT after reload',engine.name(),restored);
       if(engine===chromium)await p.screenshot({path:'.local/launch/v4-publication-draft-'+(priorForm?'before':'after')+'.png'});
       assert.equal(restored,!priorForm);
       assert.equal(writes.length,1);
       if(restored){
         assert.equal(await form.locator('[name=tips]').inputValue(),tips);
         assert.equal(await form.locator('input[type=month]').inputValue(),'2026-12');
         assert.equal(await form.locator('select').inputValue(),'members');
         assert(await form.getByText(/Chưa xác nhận được kết quả/).isVisible());
       }
     }
     if(!retry||priorForm){
       await editor.fill(summary);
       await form.locator('[name=tips]').fill(tips);
       await form.locator('input[type=month]').fill('2026-12');
     }
     await p.getByRole('button',{name:'Xem trước',exact:true}).click();
     const article=form.locator('.tm-guide-story');
     await article.getByText('Bến đèn lồng',{exact:true}).first().waitFor();
     assert(!/TEAM_ONLY|OWNER_ONLY/.test(await form.innerText()));
     await p.getByRole('button',{name:priorForm?'Xác nhận xuất bản':'Đăng cho thành viên',exact:true}).click();
   }
   const summary='Một buổi sáng ở Hội An';
   const unavailable=process.argv.includes('--receipt-503');
   const gate={path,arrived:Promise.withResolvers(),release:Promise.withResolvers(),unavailable};
   holdDelivery=gate;
   const failed=unavailable?p.waitForResponse(r=>new URL(r.url()).pathname===path&&r.status()===503):
     p.waitForEvent('requestfailed',r=>new URL(r.url()).pathname===path);
   gate.release.resolve();
   await publish(summary);
   await failed;
   assert.equal(holdDelivery,undefined);
   await form.getByRole('alert').waitFor();
   assert.equal(writes.length,1);
   assert.equal(writes[0].visibility,'members');
   reloadingPublisher=p;
   try{await p.reload()}finally{reloadingPublisher=undefined}
   await publish(summary,true);
   await p.waitForURL('**/guides/*');
   await p.locator('.tm-guide-story h1').waitFor();
   assert.equal(writes.length,2);
   if(priorForm)assert.notEqual(writes[0].operationId,writes[1].operationId);
   else{
     assert.deepEqual(writes[0],writes[1]);
     assert.equal(await p.evaluate(()=>sessionStorage.getItem('tripmate.tab.publications.v1')),null);
   }
   const guidePath='guides/'+new URL(p.url()).pathname.split('/').pop();
   const version=async()=> (await b.call(guidePath)).version;
   const prior=process.argv.includes('--expect-duplicate');
   const current=await version();
   console.log('PASS published version after lost receipt and reload',engine.name(),current);
   assert.equal(current,prior?2:1);
   const result=await b.call(guidePath);
   assert(!/OWNER_ONLY|TEAM_ONLY/.test(JSON.stringify(result)));
   const reader=b.page;
   await reader.goto('/'+guidePath);
   await reader.getByRole('button',{name:'Tạo chuyến riêng',exact:true}).click();
   await reader.locator('dialog input[name=startDate]').fill(day(7));
   await reader.getByRole('button',{name:'Tạo chuyến riêng',exact:true}).click();
   await reader.waitForURL('**/trips/*/planner');
   const copy={id:new URL(reader.url()).pathname.split('/')[2]};
   const changed={...writes[0],operationId:key(),summary:'Đón nắng sớm'};
   await a.call(trip+'/share/guide',changed);
   assert.equal(await version(),current+1);
   await a.call(trip+'/share/guide',writes[1]);
   assert.equal((await b.call(guidePath)).summary,changed.summary);
   const own=await b.call('trips/'+copy.id);
   assert.equal(own.activities[0].title,'Bến đèn lồng');
   assert.equal(own.activities[0].date,day(8));
   assert.equal(own.trip.source.version,current);
   assert.deepEqual(errors,[]);
   console.log('PASS changed release, stale retry, member copy and note privacy');
   if(!priorForm){
     const tabDraft=()=>p.evaluate(()=>sessionStorage.getItem('tripmate.tab.publications.v1'));
     const openEditor=async()=>{
       await p.locator('.tm-trip-publish').click();
       await editor.waitFor();
     };
     const closeEditor=async()=>{
       await p.locator('.tm-dialog-publish .tm-dialog-header button').first().click();
       await form.waitFor({state:'detached'});
     };
     await p.setViewportSize({width:1440,height:844});
     await p.goBack();
     await p.waitForURL('**/'+trip+'/planner');
     await openEditor();
     assert.equal(await editor.inputValue(),'');
     await editor.click();
     await p.evaluate(()=>document.fonts.ready);
     await form.evaluate(el=>Promise.allSettled(el.closest('dialog').getAnimations({subtree:true})
       .filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished)).then(()=>true));
     const top=(await editor.boundingBox()).y;
     await editor.fill('Nháp riêng');
     const shift=Math.abs((await editor.boundingBox()).y-top);
     console.log('DRAFT typing shift',engine.name(),shift);
     assert(shift<2);
     await form.locator('select').selectOption('public');
     assert(!/TEAM_ONLY|OWNER_ONLY|Bến đèn lồng/.test(await tabDraft()));
     await closeEditor();
     await openEditor();
     assert.equal(await editor.inputValue(),'Nháp riêng');
     assert.equal(await form.locator('select').inputValue(),'public');
     await form.getByRole('button',{name:'Xóa nháp'}).click();
     const confirm=p.locator('.tm-confirm-removal');
     await confirm.getByRole('button',{name:'Giữ lại'}).click();
     assert.equal(await editor.inputValue(),'Nháp riêng');
     await form.getByRole('button',{name:'Xóa nháp'}).click();
     await confirm.getByRole('button',{name:'Xóa nháp'}).click();
     await confirm.waitFor({state:'detached'});
     assert.equal(await editor.inputValue(),'');
     assert.equal(await form.locator('select').inputValue(),'members');
     assert.equal(await tabDraft(),null);
     await editor.fill('Mất quyền');
     await closeEditor();
     assert((await tabDraft()).includes('Mất quyền'));
     await p.route(url=>url.pathname.endsWith('/share/preview'),r=>r.fulfill({status:404,json:{code:'unavailable'}}));
     await p.locator('.tm-trip-publish').click();
     await p.locator('.tm-dialog-publish [role=alert]').waitFor();
     assert.equal(await editor.count(),0);
     assert.equal(await tabDraft(),null);
     assert.equal(writes.length,2);
     assert.deepEqual(errors,[]);
     console.log('PASS stable editor, close, resume, cancel, discard and denied preview');
   }
 }else if(process.argv.includes('--profile-album')){
   const previous=process.argv.includes('--prior-profile-album');
   const p=b.page,stopId=key();
   await a.call(trip+'/apply',{action:'save-stop',operationId:key(),baseRevision:(await a.call(trip)).trip.revision,stopId,
     fields:{title:'Bến đèn lồng',placeId:null,location:'Cổng sau',date:day(0),dayIndex:null,time:'07:45',sharedNote:''},privateNote:''});
   await b.call(trip+'/apply',{action:'check-in',operationId:key(),baseRevision:(await b.call(trip)).trip.revision,stopId});
   const entry=(await b.call('memories?tripId='+id)).items[0];
   assert(entry);
   await b.call('memories/'+entry.id,{note:'Chỉ mình tôi đọc',baseRevision:entry.revision,mediaIds:[]},'PUT');
   const view=p.locator('.tm-memory-card'),field=p.locator('dialog textarea');
   await p.goto('/profile?tab=memories');
   await p.locator('.tm-album-open').click();
   await view.getByText('Chỉ mình tôi đọc').waitFor();
   await view.getByRole('button',{name:'Thêm ảnh hoặc ghi chú'}).click();
   await field.fill('Chưa lưu');
   await p.waitForTimeout(850);
   for(const persisted of [false,true]){
     await changeVisibility(p,true,persisted);
     const exposed=await field.isVisible();
     console.log('ALBUM hidden',persisted,exposed);
     assert.equal(exposed,previous);
     await changeVisibility(p,false,persisted);
     await field.waitFor();
     await field.click({timeout:3000});
     assert.equal(await field.inputValue(),'Chưa lưu');
   }
   let checks=0;
   p.on('request',r=>{if(new URL(r.url()).pathname==='/v1/'+trip)checks++});
   if(!previous){
     const gate={path:'/v1/'+trip,arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
     holdPlan=gate;
     await a.call(trip+'/members/'+b.uid,{role:'EDITOR'},'PUT');
     await Promise.race([gate.arrived.promise,p.waitForTimeout(5000).then(()=>{throw Error('Album did not recheck membership')})]);
     await p.waitForTimeout(300);
     assert(!await field.isVisible());
     gate.resume.resolve();
     await field.click({timeout:4000});
     assert.equal(await field.inputValue(),'Chưa lưu');
     await p.keyboard.insertText(' nữa');
     assert.match(await field.inputValue(),/nữa/);
     console.log('ALBUM editor checks',checks);
     assert.equal(checks,1);
   }
   await p.waitForTimeout(900);
   let late;
   if(process.argv.includes('--late-album')){
     late={path:'/v1/'+trip,arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
     holdPlan=late;
     await a.call(trip+'/members/'+b.uid,{role:'COMPANION'},'PUT');
     await Promise.race([late.arrived.promise,p.waitForTimeout(5000).then(()=>{throw Error('Missing album check')})]);
     assert(!await field.isVisible());
     await p.evaluate(()=>{
       window.albumLeaked=false;
       const sample=()=>{
         if(document.querySelector('dialog textarea')?.getClientRects().length)window.albumLeaked=true;
         if(!window.endAlbum)requestAnimationFrame(sample);
       };
       sample();
     });
   }
   const start=Date.now();
   await a.call(trip+'/members/'+b.uid,{role:'VIEWER'},'PUT');
   if(previous)await p.waitForTimeout(1500);
   else await field.waitFor({state:'detached'});
   console.log('ALBUM revoke',Date.now()-start,'exposed',await field.isVisible(),'checks',checks);
   await b.call('memories/'+entry.id,undefined,'GET',404);
   if(late){
     late.resume.resolve();
     await p.waitForTimeout(600);
     assert(!await p.evaluate(()=>{window.endAlbum=true;return window.albumLeaked}));
     console.log('ALBUM delayed contributor response stayed hidden');
   }
   assert.equal(await field.isVisible(),previous);
   if(!previous){
     await p.locator('.tm-trip-album').waitFor({state:'detached'});
     assert.equal(await p.locator('.tm-memory-card,dialog').count(),0);
   }
   assert.deepEqual(errors,[]);
 }else if(process.argv.includes('--save-icon')){
   await b.call('posts/'+inspiration.id+'/comments',{operationId:key(),body:'Hẹn ở đây nhé!',placeIds:['hoi-an']});
   for(const {page} of [a,b]){
     await page.goto('/community');
     const post=page.locator('[data-feed-id="'+inspiration.id+'"]');
     const save=post.locator('button:has(.tm-brand-icon svg)');
     await save.waitFor();
     await post.locator('button[aria-pressed="false"][aria-disabled="false"] .tm-brand-icon svg').waitFor();
     for(const state of ['true','false']){
       await save.click();
       await post.locator('button[aria-pressed="'+state+'"][aria-disabled="false"] .tm-brand-icon svg').waitFor();
     }
     await page.goto('/posts/'+inspiration.id);
     await page.locator('.tm-post-locations a[href="/places/hoi-an"] .tm-brand-icon svg').first().waitFor();
   }
   assert.deepEqual(errors,[]);
   console.log('PASS save and undo, bookmark and location icons on mobile and desktop');
 }else if(process.argv.includes('--library-denial')){
   const p=a.page;
   const saved=process.argv.includes('--saved-grid');
   const prior=process.argv.includes('--prior');
   const deleted=process.argv.includes('--delete-one');
   await p.setViewportSize({width:390,height:844});
   const sibling=await b.call('community',{operationId:key(),body:'Hẹn ở bến thuyền',kind:'status',
     visibility:'public',placeIds:[],guideId:null,mediaIds:[]});
   if(saved)for(const post of [inspiration,sibling])await a.call('saved/post/'+post.id,{enabled:true},'PUT');
   const deep=process.argv.includes('--deep-library');
   const keyboard=process.argv.includes('--library-focus');
   const oldFocus=process.argv.includes('--old-focus');
   const fast=process.argv.includes('--fast-list');
   const moved=process.argv.includes('--move-focus');
   if(keyboard)assert(deep&&deleted);
   let chosen,chosenY;
   const oldDepth=process.argv.includes('--old-depth');
   const source=saved?'saved':'community?handle='+b.handle;
   const read=()=>a.call(source+(deep?(saved?'?':'&')+'restore=1':''));
   let target=inspiration.id,nearby=sibling.id;
   if(deep){
     const {writeKey}=await import('../services/api/src/accounts.ts');
     const batch=admin.db.batch();
     const doc=(await admin.db.doc('beta2Posts/'+sibling.id).get()).data();
     for(let n=0;n<30;n++){
       const id='gallery'+String(n).padStart(2,'0');
       batch.create(admin.db.doc('beta2Posts/'+id),{...doc,body:'Ven sông '+n});
       if(saved)batch.create(admin.db.doc('beta2Accounts/'+a.uid+'/saved/'+writeKey('post',id)),{kind:'post',id,collectionId:'default'});
     }
     await batch.commit();
     const items=(await read()).items;
     assert.equal(items.length,32);
     target=items[24].id;
     nearby=items[23].id;
   }
   const path=saved?'/saved':'/u/'+b.handle;
   const tile=id=>p.locator('a[href="/posts/'+id+'"]');
   await p.goto(path);
   if(deep)await p.getByRole('button',{name:/Tải thêm|Load more/i}).last().click();
   await tile(nearby).waitFor();
   await tile(target).waitFor();
   if(deep)await tile(target).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   const start=await tile(nearby).evaluate(el=>el.getBoundingClientRect().top);
   const list=saved?'/v1/saved':'/v1/community';
   const heading=p.locator('.tm-profile-heading');
   if(!saved)await heading.waitFor();
   if(deleted)await b.call('posts/'+target,undefined,'DELETE');
   else await b.call('profiles/'+a.handle+'/block',{enabled:true},'PUT');
   const rows=await read();
   assert.equal(rows.items.some(row=>row.id===nearby&&row.available!==false),deleted);
   let requests=0;
   const gate=Promise.withResolvers();
   await p.route(url=>url.pathname===list||url.pathname==='/v1/profiles/'+b.handle,async route=>{
     if(new URL(route.request().url()).pathname===list)requests++;
     await gate.promise;
     await route.fallback();
   });
   try{
     if(keyboard)await tile(target).press('Enter');
     else await tile(target).click();
     await p.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();
     if(fast){
       gate.resolve();
       await tile(nearby).waitFor();
       assert(await p.locator('.tm-dialog-post-detail').evaluate(el=>el.contains(document.activeElement)));
     }
     await p.keyboard.press('Escape');
     await p.waitForURL('**'+path);
     await p.waitForTimeout(350);
     assert.equal(await tile(nearby).count(),prior||fast?1:0);
     if(!saved)assert.equal(await heading.count(),prior||fast?1:0);
     if(moved){
       for(let i=0;i<3;i++){
         await p.keyboard.press('Tab');
         if(await p.evaluate(()=>document.activeElement!==document.body))break;
       }
       chosen=await p.evaluateHandle(()=>document.activeElement);
       assert(await chosen.evaluate(el=>el!==document.body),'Tab has not reached a page control');
       chosenY=await p.evaluate(()=>window.scrollY);
     }
   }finally{gate.resolve();}
   if(deleted&&!oldDepth)await tile(nearby).waitFor();
   if(!prior&&!deleted)await p.locator(saved?'.tm-saved-tombstone':'.tm-profile-content [role=alert]').first().waitFor();
   await p.waitForTimeout(350);
   assert.equal(await tile(target).count(),0);
   assert.equal(await tile(nearby).count(),prior||(deleted&&!oldDepth)?1:0);
   if(deep&&deleted){
     const end=await tile(nearby).count()?await tile(nearby).evaluate(el=>el.getBoundingClientRect().top):null;
     console.log('PASS depth geometry',start,end,'rows',await p.locator(saved?'[data-saved-post]':'.tm-profile-story').count());
     if(moved){
       assert(await chosen.evaluate(el=>el!==document.body&&el===document.activeElement));
       assert.equal(await p.evaluate(()=>window.scrollY),chosenY);
     }else if(!oldDepth)assert(Math.abs(start-end)<3);
   }
   if(keyboard){
     const focus=saved?p.locator('[data-saved-post="'+target+'"] .tm-saved-tombstone'):p.locator('.tm-profile-story').nth(24);
     const returned=await focus.evaluate(el=>document.activeElement===el);
     const body=await p.evaluate(()=>document.activeElement===document.body);
     console.log('PASS focus measurement returned',returned,'body',body);
     assert.equal(returned,!oldFocus&&!moved);
     assert.equal(body,oldFocus);
   }
   assert.equal(requests,prior?0:1);
   assert.deepEqual(errors,[]);
   console.log('PASS library',saved?'saved':'profile','sibling links',await tile(nearby).count(),'allowed',deleted,'requests',requests);
 }else if(process.argv.includes('--notice-feed')||process.argv.includes('--notice-block')){
   const p=a.page;
   await p.setViewportSize({width:1440,height:900});
   await admin.db.doc('beta2Accounts/'+a.uid+'/notifications/test01').set({
     type:'mention',targetId:inspiration.id,read:false,createdAt:Date.now(),
   });
   for(let i=0;i<6;i++)await b.call('community',{operationId:key(),body:'Nhật ký Hội An ngày '+(i+1),kind:'status',
     visibility:'public',placeIds:['hoi-an'],guideId:null,mediaIds:[]});
   await p.goto('/community?feed=following');
   const entry=p.locator('[data-feed-id="'+inspiration.id+'"]').first();
   await entry.waitFor();
   await entry.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await p.waitForTimeout(350);
   const start=await p.evaluate(()=>window.scrollY);
   assert(start>300);
   const original=await entry.elementHandle();
   let feeds=0;
   p.on('request',r=>{if(new URL(r.url()).pathname==='/v1/community')feeds++;});
   await p.locator('a.tm-nav-link[href="/notifications"]:visible').first().click();
   const link=p.locator('.tm-notice-row a[href="/posts/'+inspiration.id+'"]').first();
   await link.waitFor();
   assert(await original.evaluate(el=>el.isConnected));
   if(process.argv.includes('--notice-block')){
     const prior=process.argv.includes('--prior');
     assert.equal(await p.locator('[data-feed-id]').count(),7);
     const deleted=process.argv.includes('--delete-one');
     if(deleted)await b.call('posts/'+inspiration.id,undefined,'DELETE');
     else await b.call('profiles/'+a.handle+'/block',{enabled:true},'PUT');
     const allowed=(await a.call('community?mode=following')).items.length;
     assert.equal(allowed,deleted?6:0);
     const siblings=p.getByText('Nhật ký Hội An ngày',{exact:false});
     const gate=Promise.withResolvers();
     const response=prior?null:p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/community');
     await p.route('**/v1/community?*',async route=>{
       await gate.promise;
       await route.fallback();
     });
     try{
       await link.click();
       await p.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();
       await p.keyboard.press('Escape');
       await p.locator('.tm-notice-list').waitFor();
       await p.keyboard.press('Escape');
       await p.waitForURL('**/community?feed=following');
       await p.waitForTimeout(350);
       assert.equal(await siblings.count(),prior?6:0);
     }finally{gate.resolve();}
     if(response)assert.equal((await response).status(),200);
     if(deleted)await siblings.first().waitFor();
     await p.waitForTimeout(350);
     assert.equal(await siblings.count(),prior?6:allowed);
     assert.equal(feeds,prior?0:1);
     assert.deepEqual(errors,[]);
     console.log('PASS notice denial sibling posts',await siblings.count(),'allowed',allowed,'feed requests',feeds);
   }else{
     await link.click();
     await p.locator('.tm-discussion-compose textarea').waitFor();
     const kept=await original.evaluate(el=>el.isConnected);
     await p.keyboard.press('Escape');
     await p.locator('.tm-notice-list').waitFor();
     await p.keyboard.press('Escape');
     await p.waitForURL('**/community?feed=following');
     await entry.waitFor();
     await p.waitForTimeout(350);
     const drift=Math.abs(start-await p.evaluate(()=>window.scrollY));
     assert.equal(kept,!process.argv.includes('--prior'));
     if(kept){
       assert(await original.evaluate(el=>el.isConnected));
       assert.equal(feeds,0);
       assert(drift<2);
     }
     assert.deepEqual(errors,[]);
     console.log('PASS desktop notice feed retained',kept,'feed requests',feeds,'start',start,'drift',drift);
   }
 }else if(process.argv.includes('--notice-pages')){
   const p=a.page;
   await p.setViewportSize({width:390,height:844});
   const batch=admin.db.batch();
   for(let i=0;i<32;i++)batch.create(admin.db.doc('beta2Accounts/'+a.uid+'/notifications/test'+String(31-i).padStart(2,'0')),{
     type:'mention',targetId:inspiration.id,read:false,createdAt:Date.now()-60000*i,
   });
   await batch.commit();
   const list=p.locator('.tm-notice-list');
   const items=list.locator('.tm-notice-row');
   const reads=[],marks=[];
   p.on('request',r=>{
     const url=new URL(r.url());
     if(url.pathname==='/v1/notifications')reads.push(url.searchParams.get('cursor'));
     if(url.pathname.endsWith('/read'))marks.push(url.pathname.split('/').at(-2));
   });
   await p.goto('/notifications?mode=all&type=mention');
   await list.locator('button.tm-button').last().click();
   const target=items.nth(24);
   await target.waitFor();
   await target.evaluate(el=>el.scrollIntoView({block:'center'}));
   await p.waitForTimeout(350);
   const top=await target.evaluate(el=>el.getBoundingClientRect().top);
   await target.locator('a').click();
   await p.locator('.tm-discussion-compose textarea').waitFor();
   assert.deepEqual(marks,['test07']);
   await b.call('profiles/'+a.handle+'/block',{enabled:true},'PUT');
   await a.call('posts/'+inspiration.id,undefined,'GET',404);
   reads.length=0;
   await p.keyboard.press('Escape');
   await target.waitFor();
   await p.waitForTimeout(350);
   const after=await target.evaluate(el=>el.getBoundingClientRect().top);
   assert.equal(await items.count(),32);
   assert.equal(await list.locator('a').count(),0);
   assert.equal(await target.locator('.tm-mark-read').count(),0);
   assert(await target.evaluate(el=>el===document.activeElement));
   assert.equal(reads.length,2);
   assert.equal(reads[0],null);
   assert.match(reads[1],/^nt1_\d+_test12$/);
   assert(Math.abs(top-after)<2);
   assert.deepEqual(errors,[]);
   console.log('PASS 32 notices, blocked post links removed, focused row drift',Math.abs(top-after));
 }else if(process.argv.includes('--group-forward')){
   const groupId=(await a.call('inbox',{tripId:id})).id;
   const group='inbox/'+groupId;
   const member=enabled=>a.call(group+'/members/'+b.handle,{enabled},'PUT');
   await member(true);
   const direct='inbox/'+(await b.call('inbox',{handle:a.handle})).id;
   const post=await a.call('community',{groupId,operationId:key(),kind:'status',visibility:'private',
     body:'Hẹn tại sảnh nhóm',mediaIds:[],placeIds:[],guideId:null});
   const p=a.page;
   await p.setViewportSize({width:390,height:844});
   await p.goto('/posts/'+post.id);
   await p.getByRole('button',{name:'Gửi qua tin nhắn',exact:true}).click();
   const recipient=p.locator('.tm-send-to').filter({hasText:b.handle});
   await recipient.waitFor();
   await member(false);
   const prior=process.argv.includes('--prior');
   const sent=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/'+direct+'/messages'));
   await recipient.click();
   assert.equal((await sent).status(),prior?200:404);
   const messages=async()=>(await b.call(direct+'/messages')).items;
   if(prior){
     const history=await messages();
     assert.equal(history.length,1);
     assert.deepEqual(history[0].attachment,{available:false});
     console.log('PASS prior group forward delivered an unavailable reference after removal');
   }else{
     assert.deepEqual(await messages(),[]);
     await recipient.waitFor({state:'detached'});
     const same=p.locator('.tm-send-to').filter({hasText:'Hội An cùng nhau'});
     await same.waitFor();
     await same.click();
     await p.waitForURL('**/'+group);
     assert.equal((await a.call(group+'/messages')).items[0].attachment.id,post.id);
     await member(true);
     await p.goBack();
     await p.getByRole('button',{name:'Gửi qua tin nhắn',exact:true}).click();
     await recipient.click();
     await p.waitForURL('**/'+direct);
     const history=await messages();
     assert.equal(history.length,1);
     assert.equal(history[0].attachment.id,post.id);
     assert.equal(history[0].attachment.previewId,undefined);
     const trip2=await a.call('trips',{operationId:key(),title:'Nhóm khác',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',startDate:day(0),endDate:day(2),savedPlaceIds:[]});
     const other='inbox/'+(await a.call('inbox',{tripId:trip2.id})).id;
     const denied=await a.call(other+'/messages',{messageId:key(),operationId:key(),text:'',attachment:{type:'post',id:post.id}},'POST',404);
     assert.equal(denied.code,'recipient-unavailable');
     assert.deepEqual((await a.call(other+'/messages')).items,[]);
     const reader=b.page;
     await reader.goto('/posts/'+post.id);
     await reader.getByRole('button',{name:'Gửi qua tin nhắn',exact:true}).click();
     const source=reader.locator('.tm-send-to').filter({hasText:'Hội An cùng nhau'});
     await source.waitFor();
     const inFlight=process.argv.includes('--sending');
     const path='/v1/'+group+'/messages';
     const requests=[];
     reader.on('request',r=>{
       if(r.method()==='POST'&&new URL(r.url()).pathname===path)requests.push(r.method());
     });
     if(inFlight){
       // Hold the actual send between the browser and the emulator until
       // the sender is no longer a member. Do not block the live signal.
       const arrived=Promise.withResolvers(),resume=Promise.withResolvers();
       await reader.route('**'+path,async route=>{
         if(route.request().method()==='POST'){
           arrived.resolve();
           await resume.promise;
         }
         await route.fallback();
       });
       const declined=reader.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===path);
       try{
         await source.click();
         await Promise.race([arrived.promise,reader.waitForTimeout(4000).then(()=>{throw Error('Missing share request')})]);
         await member(false);
       }finally{resume.resolve()}
       const failure=await declined;
       assert.equal(failure.status(),404);
       assert.equal((await failure.json()).code,'post-unavailable');
     }else{
       const recheck=reader.waitForResponse(r=>new URL(r.url()).pathname==='/v1/posts/'+post.id&&r.status()===404);
       await member(false);
       await recheck;
     }
     await reader.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();
     assert.equal(await reader.locator('.tm-post-body,.tm-send-to,.tm-discussion-compose').count(),0);
     assert.equal(requests.length,inFlight?1:0);
     console.log('PASS group share revoke',inFlight?'during send':'before send',requests.length);
     assert.equal((await a.call(group+'/messages')).items.length,1);
     assert.deepEqual((await messages())[0].attachment,{available:false});
     console.log('PASS group forward denied after removal, same group and restored member allowed');
     console.log('PASS other group rejected, revoked sender hidden, prior reference redacted');
   }
   assert.deepEqual(errors,[]);
 }else if(process.argv.includes('--late-direct')){
   const p=a.page;
   const prior=process.argv.includes('--prior');
   await p.setViewportSize({width:390,height:844});
   const feed='/community?feed=following';
   const card=p.locator('[data-feed-id="'+inspiration.id+'"]');
   const profile=card.locator('.tm-author-photo');
   const direct=p.locator('.tm-profile-connect').getByRole('button',{name:'Nhắn tin',exact:true});
   const start=p.getByRole('button',{name:'Tin nhắn mới',exact:true});
   const recipient=p.getByLabel('Tên người nhận',{exact:true});
   const open=p.getByRole('button',{name:'Mở cuộc trò chuyện',exact:true});
   const composer=p.locator('.tm-chat-composer textarea');
   const modes=['profile','recipient','edit'];
   if(!prior&&engine===chromium)modes.push('dismiss');
   for(const mode of modes){
     const fromProfile=mode==='profile';
     await p.goto(fromProfile?feed:'/inbox');
     if(fromProfile)await profile.click();
     else{
       await start.click();
       await recipient.fill(b.handle);
     }
     const gate={path:'/v1/inbox',arrived:Promise.withResolvers(),release:Promise.withResolvers(),confirm:true};
     holdDelivery=gate;
     const confirmed=p.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===gate.path);
     try{
       await (fromProfile?direct:open).click();
       await Promise.race([gate.arrived.promise,p.waitForTimeout(6000).then(()=>{throw Error('Missing direct request')})]);
       if(fromProfile){
         await p.goBack();
         await card.waitFor();
         assert(p.url().endsWith(feed));
       }else if(mode==='dismiss'){
         // Hold the closing animation until the response has been processed.
         await p.emulateMedia({reducedMotion:'no-preference'});
         await recipient.evaluate(input=>{
           const dialog=input.closest('dialog');
           dialog.dispatchEvent(new Event('cancel',{cancelable:true}));
           if(!dialog.dataset.closing)throw Error('Expected closing dialog');
           dialog.getAnimations().forEach(animation=>animation.pause());
         });
       }else{
         if(mode==='recipient'){
           await p.keyboard.press('Escape');
           await recipient.waitFor({state:'detached'});
           await start.click();
         }
         await recipient.fill('nguoi-khac');
       }
     }finally{gate.release.resolve()}
     const response=await confirmed;
     assert.equal(response.status(),200);
     const room='/inbox/'+(await response.json()).id;
     if(prior)await composer.waitFor();
     await p.waitForTimeout(650);
     if(mode==='dismiss'){
       assert(p.url().endsWith('/inbox'));
       await recipient.evaluate(input=>input.closest('dialog').getAnimations().forEach(animation=>animation.finish()));
       await recipient.waitFor({state:'detached'});
       assert(p.url().endsWith('/inbox'));
       console.log('PASS direct response during dismiss');
       continue;
     }
     const base='late-'+mode;
     console.log('PASS',base,engine.name(),p.url().endsWith(room)?'room':'retained');
     if(engine===chromium)await p.screenshot({path:'.local/launch/v4-'+base+(prior?'-before':'-after')+'.png'});
     if(prior)assert(p.url().endsWith(room));
     else{
       if(fromProfile){
         assert(p.url().endsWith(feed));
         await profile.click();
         await direct.click();
       }else{
         assert(p.url().endsWith('/inbox'));
         assert.equal(await recipient.inputValue(),'nguoi-khac');
         await recipient.fill(b.handle);
         await open.click();
       }
       await composer.waitFor();
       assert(p.url().endsWith(room));
       assert.equal(await composer.inputValue(),'');
     }
   }
   assert.deepEqual(errors,[]);
 }else if(process.argv.includes('--late-forward')){
   const room='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(room+'/members/'+b.handle,{enabled:true},'PUT');
   const path=room+'/messages';
   const p=a.page;
   const prior=process.argv.includes('--prior');
   await p.setViewportSize({width:390,height:844});
   const feed='/community?feed=following';
   const card=p.locator('[data-feed-id="'+inspiration.id+'"]');
   const detail=p.locator('.tm-dialog-post-detail');
   await p.goto(feed);
   await card.getByRole('link',{name:'Thảo luận',exact:true}).click();
   const draft='Chờ ở bến sông';
   const field=detail.locator('.tm-discussion-compose textarea');
   await field.fill(draft);
   await detail.locator('.tm-forward').click();
   const target=p.locator('.tm-send-to').filter({hasText:'Hội An cùng nhau'});
   const gate={path:'/v1/'+path,arrived:Promise.withResolvers(),release:Promise.withResolvers(),confirm:true};
   const writes=[];
   p.on('request',r=>{
     if(r.method()==='POST'&&new URL(r.url()).pathname===gate.path)writes.push(r.method());
   });
   holdDelivery=gate;
   const confirmed=p.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===gate.path);
   try{
     await target.click();
     await Promise.race([gate.arrived.promise,p.waitForTimeout(6000).then(()=>{throw Error('Missing forward')})]);
     assert(await target.isDisabled());
     await p.goBack();
     await detail.waitFor({state:'detached'});
     await card.waitFor();
     assert(p.url().endsWith(feed));
   }finally{gate.release.resolve()}
   assert.equal((await confirmed).status(),200);
   await p.waitForFunction(()=>!sessionStorage.getItem('tripmate.forwards.v1'));
   await p.waitForTimeout(650);
   console.log('PASS late forward location',engine.name(),p.url().endsWith(feed)?'feed':'other');
   if(prior)await p.waitForURL('**/'+room);
   else assert(p.url().endsWith(feed));
   if(engine===chromium)await p.screenshot({path:'.local/launch/v4-late-forward-'+(prior?'before':'after')+'.png'});
   if(prior)await p.goBack();
   await card.getByRole('link',{name:'Thảo luận',exact:true}).click();
   assert.equal(await field.inputValue(),draft);
   assert.equal(writes.length,1);
   assert.equal((await b.call(path)).items.filter(m=>m.attachment?.id===inspiration.id).length,1);
   assert.deepEqual(errors,[]);
   console.log('PASS single delivery, retained discussion draft',engine.name());
 }else if(process.argv.includes('--forward-retry')){
   const room='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(room+'/members/'+b.handle,{enabled:true},'PUT');
   const path=room+'/messages';
   const p=a.page;
   await p.setViewportSize({width:390,height:844});
   const prior=process.argv.includes('--prior');
   const second=process.argv.includes('--other-room');
   let other;
   if(second){
     assert(!prior);
     const trip2=await a.call('trips',{operationId:key(),title:'Hội An chiều mai',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',startDate:day(0),endDate:day(2),savedPlaceIds:[]});
     other='inbox/'+(await a.call('inbox',{tripId:trip2.id})).id;
   }
   const writes=[];
   p.on('request',r=>{
     if(r.method()==='POST'&&new URL(r.url()).pathname==='/v1/'+path)writes.push(r.postDataJSON());
   });
   await p.goto('/posts/'+inspiration.id);
   const open=p.getByRole('button',{name:'Gửi qua tin nhắn',exact:true});
   const target=p.locator('.tm-send-to').filter({hasText:'Hội An cùng nhau'});
   await open.click();
   const pending=process.argv.includes('--pending-forward');
   const reload=pending||process.argv.includes('--reload-forward');
   const received=async()=>(await b.call(path)).items.filter(m=>m.attachment?.id===inspiration.id).length;
   const gate={path:'/v1/'+path,arrived:Promise.withResolvers(),release:Promise.withResolvers()};
   holdDelivery=gate;
   try{
     await target.click();
     await Promise.race([gate.arrived.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('forward missing')),8000))]);
     assert.equal(await received(),1);
     if(pending){
       assert(await target.isDisabled());
       await p.reload();
     }
   }finally{gate.release.resolve()}
   if(!pending){
     await p.locator('dialog[open] [role=alert]').first().waitFor();
     await p.keyboard.press('Escape');
     await target.waitFor({state:'hidden'});
     if(reload)await p.reload();
   }
   await open.click();
   await target.waitFor();
   assert.equal(writes.length,1);
   if(!prior)assert.match(await target.innerText(),/Thử lại/);
   if(reload&&prior)assert.doesNotMatch(await target.innerText(),/Thử lại/);
   if(second){
     const alternate=p.locator('.tm-send-to').filter({hasText:'Hội An chiều mai'});
     assert.doesNotMatch(await alternate.innerText(),/Thử lại/);
     await alternate.click();
     await p.waitForURL('**/'+other);
     assert.equal((await a.call(other+'/messages')).items.length,1);
     assert.equal(await received(),1);
     await p.goBack();
     await open.click();
     await target.waitFor();
     assert.match(await target.innerText(),/Thử lại/);
     assert.equal(writes.length,1);
   }
   await target.click();
   await p.waitForURL('**/'+room);
   assert.equal(writes.length,2);
   assert.equal(writes[0].operationId===writes[1].operationId,!prior);
   assert.equal(await received(),prior?2:1);
   if(!prior){
     assert.deepEqual(writes[0],writes[1]);
     assert.equal(await p.evaluate(()=>sessionStorage.getItem('tripmate.forwards.v1')),null);
     const draft=p.locator('.tm-chat-composer textarea');
     await draft.fill('Nháp chưa gửi trong nhóm');
     await p.goBack();
     await open.click();
     await target.waitFor();
     assert.doesNotMatch(await target.innerText(),/Thử lại/);
     await target.click();
     await p.waitForURL('**/'+room);
     assert.notEqual(writes[1].operationId,writes[2].operationId);
     assert.equal(await received(),2);
     await draft.waitFor();
     assert.equal(await draft.inputValue(),'Nháp chưa gửi trong nhóm');
     if(second)console.log('PASS different room independent, original draft intact');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS forward lost acknowledgement, close, retry',reload?'with reload':'no reload',prior?'duplicate':'single, new explicit share distinct');
 }else if(process.argv.includes('--interaction-block')){
   const p=a.page;
   await p.setViewportSize({width:390,height:844});
   const path='posts/'+inspiration.id;
   const prior=process.argv.includes('--prior');
   const saved='saved/post/'+inspiration.id;
   const dialog=p.locator('.tm-dialog-post-detail');
   const title=dialog.locator('.tm-post-body');
   const block=enabled=>b.call('profiles/'+a.handle+'/block',{enabled},'PUT');
   if(!prior){
     const missing=await a.call(saved,{enabled:true,collectionId:'missing'},'PUT',404);
     assert.equal(missing.code,'collection-unavailable');
     assert.equal((await a.call(path)).id,inspiration.id);
   }
   for(const save of [false,true]){
     await p.goto('/'+path);
     await title.waitFor();
     const label=save?'Lưu bài viết':'Thích bài viết';
     const action=dialog.getByRole('button',{name:label,exact:true});
     await action.waitFor();
     if(save)await dialog.locator('[aria-label="Lưu bài viết"][aria-disabled=false]').waitFor();
     await block(true);
     const denied=p.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith('/'+(save?saved:path+'/heart')));
     await action.click();
     assert.equal((await denied).status(),404);
     await dialog.locator('[role=alert]').first().waitFor();
     if(prior){
       assert(await title.isVisible());
       assert(await dialog.locator('textarea').isVisible());
     }else{
       await title.waitFor({state:'detached'});
       assert.equal(await dialog.locator('textarea,.tm-post-actions').count(),0);
     }
     await block(false);
     if(!prior){
       await dialog.locator('[role=alert] button').click();
       await title.waitFor();
       await action.waitFor();
     }
     assert.equal((await a.call(path)).heartCount,0);
     assert.equal(await a.call(saved),null);
     console.log('PASS blocked',save?'save':'heart',prior?'retained':'hidden, recovered after recheck');
   }
   if(!prior){
     const stale=await a.call('saved-collections',{operationId:key(),title:'Bộ cũ'});
     const other=await a.call('saved-collections',{operationId:key(),title:'Bộ mới'});
     await a.call(saved,{enabled:true},'PUT');
     await p.goto('/saved');
     const card=p.locator('[data-saved-post="'+inspiration.id+'"]');
     const menu=card.locator('.tm-saved-item-menu summary');
     await menu.click();
     const move=title=>card.getByRole('button',{name:'Chuyển vào '+title,exact:true});
     await move(stale.title).waitFor();
     // Remove only this test's synthetic collection in the local emulator.
     await admin.db.doc('beta2Accounts/'+a.uid+'/collections/'+stale.id).delete();
     await move(stale.title).click();
     await p.getByText('Bộ sưu tập không còn khả dụng. Hãy chọn bộ khác.').waitFor();
     await p.locator('a[href="/saved/'+stale.id+'"]').waitFor({state:'detached'});
     await card.locator('a.tm-saved-image-card').waitFor();
     await menu.click();
     await move(other.title).waitFor();
     assert.equal(await move(stale.title).count(),0);
     const moved=p.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith('/'+saved));
     await move(other.title).click();
     assert.equal((await moved).status(),200);
     assert.equal((await a.call(saved)).collectionId,other.id);
     console.log('PASS missing collection keeps the post, refreshes destinations and permits a move');
   }
   assert.deepEqual(errors,[]);
 }else if(process.argv.includes('--comment-reload')){
   const p=a.page;
   await p.setViewportSize({width:390,height:844});
   const path='posts/'+inspiration.id;
   const endpoint='/v1/'+path+'/comments';
   const attempts=[];
   p.on('request',req=>{
     if(req.method()==='POST'&&new URL(req.url()).pathname===endpoint)attempts.push(req.postDataJSON());
   });
   await p.goto('/'+path);
   const form=p.locator('.tm-discussion-compose');
   const input=form.locator('textarea');
   const chip=form.locator('.tm-custom-address');
   const note='  Hẹn lúc 7 giờ';
   const place='Cổng phía đông, chợ Hội An';
   await input.fill(note);
   await form.locator('.tm-discussion-picker summary').click();
   await form.locator('input[type=search]').fill(place);
   await form.locator('.tm-comment-custom').click();
   await chip.waitFor();
   assert.equal(await input.inputValue(),note);
   await p.reload();
   await input.waitFor();
   assert.equal(attempts.length,0);
   if(process.argv.includes('--prior')){
     assert.equal(await input.inputValue(),'');
     assert.equal(await chip.count(),0);
     console.log('PASS reproduced lost comment and address on reload');
     throw endBaseline;
   }
   assert.equal(await input.inputValue(),note);
   await chip.getByText(place,{exact:true}).waitFor();
   const send=form.locator('.tm-comment-field button');
   // A hidden post must not expose the restored address or send a request.
   await b.call('profiles/'+a.handle+'/block',{enabled:true},'PUT');
   await p.reload();
   await p.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();
   assert.equal(await form.count(),0);
   assert.equal(await p.getByText(place,{exact:true}).count(),0);
   await b.call('profiles/'+a.handle+'/block',{enabled:false},'PUT');
   await p.reload();
   await chip.waitFor();
   assert.equal(await input.inputValue(),note);
   assert.equal(attempts.length,0);
   const gate={arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
   holdComment=gate;
   await send.click();
   try{
     await Promise.race([gate.arrived.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('missing submit')),5000))]);
     assert.equal((await b.call(path+'/comments')).items.length,1);
     await p.reload();
   }finally{gate.resume.resolve()}
   await p.locator('.tm-reply-meeting').waitFor();
   await p.waitForFunction(()=>document.querySelector('.tm-discussion-compose textarea')?.value==='');
   assert.equal(await chip.count(),0);
   assert.equal(attempts.length,1);
   const rows=(await b.call(path+'/comments')).items;
   assert.equal(rows.length,1);
   assert.deepEqual(rows[0].placeNames,[place]);
   assert.equal(rows[0].body,note.trim());
   assert.equal(await p.evaluate(()=>sessionStorage.getItem('tripmate.tab.comments.v1')),null);
   // Equal content alone cannot acknowledge a new draft.
   await input.fill(note);
   await form.locator('.tm-discussion-picker summary').click();
   await form.locator('input[type=search]').fill(place);
   await form.locator('.tm-comment-custom').click();
   await chip.waitFor();
   await p.reload();
   await p.locator('.tm-reply-meeting').waitFor();
   await chip.waitFor();
   assert.equal(await input.inputValue(),note);
   assert.equal(attempts.length,1);
   await chip.locator('button').last().click();
   await input.fill('');
   assert.equal(await p.evaluate(()=>sessionStorage.getItem('tripmate.tab.comments.v1')),null);
   assert.deepEqual(errors,[]);
   console.log('PASS comment reload, revoked visibility, restored text and committed address once');
   throw endBaseline;
 }else if(process.argv.includes('--comment-block')){
   const path='posts/'+inspiration.id;
   const p=a.page;
   await p.setViewportSize({width:390,height:844});
   const late=process.argv.includes('--early-back');
   const card=p.locator('.tm-post-body').filter({hasText:'Ngắm đèn lồng bên sông Hoài'});
   if(late){
     await p.goto('/community');
     await card.first().waitFor();
     await p.locator('a.tm-post-action-icon[href="/'+path+'"]').first().click();
   }else await p.goto('/'+path);
   const dialog=p.locator('.tm-dialog-post-detail');
   const composer=dialog.locator('.tm-discussion-compose');
   const draft=composer.locator('textarea');
   const attempts=[];
   p.on('request',request=>{
     if(request.method()==='POST'&&new URL(request.url()).pathname==='/v1/'+path+'/comments')
       attempts.push(request.postDataJSON());
   });
   await draft.fill('Hẹn ở đây nhé');
   await composer.locator('.tm-discussion-picker summary').click();
   await composer.locator('input[type=search]').fill('Cổng chợ, đường ven sông');
   await composer.locator('.tm-comment-custom').click();
   const address=composer.locator('.tm-custom-address');
   await address.waitFor();
   await b.call('profiles/'+a.handle+'/block',{enabled:true},'PUT');
   const gate={arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
   if(late)holdComment=gate;
   const denied=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/comments'));
   await composer.locator('.tm-comment-field button').click();
   if(late){
     try{
       await Promise.race([gate.arrived.promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('comment missing')),4000))]);
       await p.goBack();
       await dialog.waitFor({state:'detached'});
       assert(await card.first().isVisible());
     }finally{gate.resume.resolve()}
   }
   assert.equal((await denied).status(),404);
   if(late){
     await p.locator('.tm-withdrawn-post').first().waitFor();
     assert.equal(await card.count(),0);
     assert.equal(attempts.length,1);
     assert.deepEqual((await b.call(path+'/comments')).items,[]);
     console.log('PASS blocked comment after Back also removed the feed post');
   }else{
     await dialog.locator('[role=alert]').first().waitFor();
     assert.equal(attempts.length,1);
     assert.deepEqual((await b.call(path+'/comments')).items,[]);
     if(process.argv.includes('--prior')){
       assert(await address.isVisible());
       assert(await dialog.getByText('Ngắm đèn lồng bên sông Hoài').first().isVisible());
       console.log('PASS reproduced old post and address after comment denial');
     }else{
       await composer.waitFor({state:'detached'});
       assert.equal(await dialog.getByText('Ngắm đèn lồng bên sông Hoài').count(),0);
       assert.equal(await dialog.locator('.tm-reply,.tm-custom-address').count(),0);
       await b.call('profiles/'+a.handle+'/block',{enabled:false},'PUT');
       await dialog.locator('[role=alert] button').click();
       await address.waitFor();
       assert.equal(await draft.inputValue(),'Hẹn ở đây nhé');
       assert.equal(attempts.length,1);
       await composer.locator('.tm-comment-field button').click();
       await dialog.locator('.tm-reply-meeting').waitFor();
       assert.deepEqual(attempts,[attempts[0],attempts[0]]);
       const replies=(await b.call(path+'/comments')).items;
       assert.equal(replies.length,1);
       assert.deepEqual(replies[0].placeNames,['Cổng chợ, đường ven sông']);
       console.log('PASS blocked comment hidden, draft recovered after authorization, explicit submit only');
     }
   }
   assert.deepEqual(errors,[]);
 }else if(demand){
   const path='/posts/'+inspiration.id;
   const count=page=>{
     const calls=[];
     page.on('request',req=>{
       if(new URL(req.url()).pathname==='/v1/places')calls.push(req.method());
     });
     return calls;
   };
   const own=count(b.page),other=count(a.page);
   for(const p of [a.page,b.page]){
     await p.setViewportSize({width:390,height:844});
     await p.goto(path);
     await p.locator('.tm-discussion-compose textarea').waitFor();
   }
   const composer=b.page.locator('.tm-discussion-compose');
   const send=composer.locator('.tm-comment-field button');
   const draft=composer.locator('textarea');
   await draft.fill('Hẹn nhau ở đâu?');
   await send.click();
   await b.page.locator('.tm-reply').filter({hasText:'Hẹn nhau ở đâu?'}).waitFor();
   await draft.fill('Ở đây nhé!');
   assert.deepEqual(own,[]);
   assert.deepEqual(other,[]);
   const menu=composer.locator('.tm-discussion-picker');
   await menu.locator('summary').click();
   await menu.locator('input[type=search]').fill('pho co hoi an');
   await menu.locator('button[aria-pressed]').filter({hasText:'Phố cổ Hội An'}).click();
   assert.equal(await draft.inputValue(),'Ở đây nhé!');
   await send.click();
   for(const p of [b.page,a.page]){
     if(p===a.page)await p.reload();
     const tag=p.locator('.tm-reply a[href="/places/hoi-an"]');
     await tag.filter({hasText:'Phố cổ Hội An'}).waitFor();
     assert.equal(await tag.count(),1);
   }
   assert.deepEqual(own,['GET']);
   assert.deepEqual(other,['GET']);
   const comments=(await a.call('posts/'+inspiration.id+'/comments')).items;
   assert.equal(comments.length,2);
   assert.deepEqual(comments.find(c=>c.body==='Ở đây nhé!').placeIds,['hoi-an']);
   assert.deepEqual(errors,[]);
   console.log('PASS no directory for plain replies, one GET for picker and one for tagged reply on second reader');
 }else if(process.argv.includes('--plan-conflict')){
   const address='Quán Mơ & Mây, 12 Bạch Đằng';
   await b.call('posts/'+inspiration.id+'/comments',{operationId:key(),body:'Hẹn ở đây nhé!',placeIds:[],placeNames:[address]});
   const p=a.page;
   await p.setViewportSize({width:390,height:844});
   await p.goto('/posts/'+inspiration.id);
   const draft=p.locator('.tm-discussion-compose textarea');
   await draft.fill('Nháp ngày ba');
   await p.locator('.tm-reply-meeting button').click();
   const picker=p.locator('dialog').filter({has:p.locator('a[href="/trips/new"]')}).last();
   await picker.locator('select').selectOption(id);
   const date=picker.locator('input[type=date]'),time=picker.locator('input[type=time]');
   await date.fill(day(1));
   await time.fill('09:30');
   const baseRevision=(await b.call(trip)).trip.revision;
   const undate=process.argv.includes('--remove-dates');
   const ideaOnly=process.argv.includes('--idea-only');
   const move=ideaOnly||process.argv.includes('--shift-dates');
   if(undate||move)await a.call(trip+'/apply',{
     action:'dates',operationId:key(),baseRevision,startDate:move?day(5):null,endDate:move?day(9):null,
   });
   else await b.call(trip+'/expenses',{operationId:key(),baseRevision,originalAmount:49000,currency:'VND',
     category:'Ăn uống',visibility:'private',note:'private-meal',splitWith:[]});
   const writes=[];
   p.on('response',r=>{if(r.url().endsWith('/apply'))writes.push(r.status())});
   const send=picker.locator('button[type=submit]');
   await send.click();
   if(undate||move){
     await picker.getByRole('button',{name:'Bỏ ngày và giờ'}).waitFor();
     assert.equal(await picker.locator('select').inputValue(),id);
     assert(await send.isDisabled());
     assert.equal(await time.inputValue(),'09:30');
     if(ideaOnly)await picker.getByRole('button',{name:'Bỏ ngày và giờ'}).click();
     else if(undate)await picker.locator('input[type=number]').fill('4');
     else await date.fill(day(7));
   }else{
     await picker.getByText('Lịch trình đã thay đổi. Kiểm tra ngày giờ trước khi thêm lại.',{exact:true}).waitFor();
     assert.equal(await date.inputValue(),day(1));
   }
   assert.equal(await time.inputValue(),ideaOnly?'':'09:30');
   assert.deepEqual(writes,[409]);
   assert.equal((await b.call(trip)).activities.length,0);
   await send.click();
   await p.waitForURL(ideaOnly?'**/planner?ideas=1':'**/planner?stop=*');
   const row=p.locator('.tm-plan-row[aria-current=location]');
   await row.waitFor();
   assert((await row.innerText()).includes(address));
   assert.equal(await row.getAttribute('data-idea'),ideaOnly?'true':null);
   assert.equal(await p.locator('.tm-planner-inspector').count(),0);
   assert(!p.url().includes(encodeURIComponent(address)));
   const plan=await b.call(trip);
   assert.deepEqual(writes,[409,200]);
   assert.equal(plan.activities.length,1);
   const [stop]=plan.activities;
   if(ideaOnly)assert(!stop.date&&!stop.dayIndex);
   else if(undate)assert.equal(stop.dayIndex,4);
   else assert.equal(stop.date,move?day(7):day(1));
   assert.equal(stop.time,ideaOnly?null:'09:30');
   assert.equal(stop.location,address);
   assert(!JSON.stringify(stop).includes('Hẹn ở đây'));
   await p.goBack();
   await draft.waitFor();
   assert.equal(await draft.inputValue(),'Nháp ngày ba');
   assert.deepEqual(errors,[]);
   console.log('PASS',move?'date shift':undate?'dates removed':'expense','conflict, explicit resubmit, linked',ideaOnly?'idea':'stop','intact draft');
 }else if(process.argv.includes('--proposal-recovery')){
   const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
   const base=(await a.call(trip)).trip.revision;
   const panel=a.page.locator('.tm-group-ideas');
   const writes=[],receipts=[];
   a.page.on('request',req=>{
     if(req.url().endsWith('/apply'))writes.push(req.postDataJSON());
     if(req.url().includes('/operations/'))receipts.push(new URL(req.url()).pathname.split('/').pop());
   });
   await a.page.goto('/'+chat);
   await a.page.locator('.tm-vote-open').click();
   const field=panel.locator('form input').first();
   await field.fill('Bến phía đông');
   const send=panel.getByRole('button',{name:'Gửi đề xuất',exact:true});
   const alert=panel.locator('[role=alert]');
   dropAction='suggest';
   await send.click();
   await alert.waitFor();
   assert.equal(await field.inputValue(),'Bến phía đông');
   await send.click();
   await panel.locator('.tm-ballot').waitFor();
   assert.equal(await field.inputValue(),'');
   assert.equal((await b.call(trip+'/suggestions')).items.length,1);
   await panel.locator('summary').click();
   await panel.locator('[name=day]').fill('2');
   await panel.locator('[name=time]').fill('18:30');
   const accept=panel.locator('details button');
   dropAction='accept-suggestion';
   await accept.click();
   await alert.waitFor();
   assert.equal(await panel.locator('[name=time]').inputValue(),'18:30');
   assert.equal(await panel.locator('[name=day]').inputValue(),'2');
   await accept.click();
   await panel.locator('a[href*="stop="]').filter({hasText:'18:30'}).waitFor();
   const plan=await b.call(trip);
   assert.equal(plan.activities.length,1);
   assert.equal(plan.activities[0].date,day(0));
   assert.equal(plan.activities[0].time,'18:30');
   assert.equal(plan.trip.revision,base+1);
   assert.equal(writes.length,missingReceipt?4:2);
   assert.deepEqual(receipts,[writes[0].operationId,writes.at(-1).operationId]);
   if(missingReceipt){
     assert.deepEqual(writes[0],writes[1]);
     assert.deepEqual(writes[2],writes[3]);
   }
   assert.deepEqual(errors,[]);
   console.log('RECOVERY proposal + schedule',writes.length,'attempts',receipts.length,'receipts, 1 stop, 1 revision');
 }else if(priorOverlap||process.argv.includes('--vote-overlap')){
   const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
   const baseRevision=(await a.call(trip)).trip.revision;
   await a.call(trip+'/apply',{action:'suggest',operationId:key(),baseRevision,location:'Ghé bờ sông'});
   const panel=b.page.locator('.tm-group-ideas');
   const button=panel.locator('.tm-ballot');
   await b.page.goto('/'+chat);
   await b.page.locator('.tm-vote-open').click();
   await button.waitFor();
   await panel.locator('form input').fill('Nháp riêng');
   await b.page.waitForTimeout(1000);
   const reads=[],writes=[];
   b.page.on('request',req=>{
     if(req.url().endsWith('/'+trip))reads.push('summary');
     if(req.url().endsWith('/apply'))writes.push(req.postDataJSON().baseRevision);
   });
   const arrived=Promise.withResolvers(),resume=Promise.withResolvers();
   holdVoteReceipt=async()=>{arrived.resolve();await resume.promise};
   await button.click();
   await Promise.race([arrived.promise,b.page.waitForTimeout(5000).then(()=>{throw Error('No vote')})]);
   assert.equal((await a.call(trip+'/suggestions')).items[0].votes,1);
   await a.call(trip+'/expenses',{operationId:key(),baseRevision,originalAmount:49000,currency:'VND',
     category:'Ăn uống',visibility:'private',note:'private-meal',splitWith:[]});
   assert.equal((await b.call(trip)).trip.revision,baseRevision+1);
   await b.page.waitForTimeout(1400);
   assert(await button.isDisabled());
   const gate={path:'/v1/'+trip,arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
   if(!priorOverlap)holdPlan=gate;
   resume.resolve();
   await button.filter({hasText:'· 1'}).waitFor();
   if(priorOverlap)await b.page.waitForTimeout(600);
   else{
     await Promise.race([gate.arrived.promise,b.page.waitForTimeout(4000).then(()=>{throw Error('Missing fresh plan')})]);
     assert(await button.isDisabled());
     assert(await panel.locator('form button').isDisabled());
     await panel.getByText('Đang cập nhật lịch nhóm…',{exact:true}).waitFor();
     assert.equal(await panel.locator('form input').inputValue(),'Nháp riêng');
     if(process.argv.includes('--revoke-overlap')){
       await a.call(trip+'/members/'+b.uid,{role:null},'PUT');
       await panel.locator('[role=alert]').waitFor({timeout:4000});
     }
     gate.resume.resolve();
     if(process.argv.includes('--revoke-overlap')){
       await b.page.waitForTimeout(700);
       assert.equal(await panel.locator('form,section,a').count(),0);
       assert.deepEqual(writes,[baseRevision]);
       assert.deepEqual(errors,[]);
       console.log('PASS revoked while fresh plan was in flight');
     }else{
       await panel.locator('.tm-ballot:enabled').waitFor();
     }
   }
   if(!process.argv.includes('--revoke-overlap')){
     const withdrawal=b.page.waitForResponse(r=>r.url().endsWith('/apply'));
     await button.click();
     const status=(await withdrawal).status();
     console.log('OVERLAP summary reads',reads.length,'revisions',writes,'withdrawal',status);
     assert.equal(await panel.locator('form input').inputValue(),'Nháp riêng');
     assert.equal(status,priorOverlap?409:200);
     assert.deepEqual(writes,[baseRevision,baseRevision+Number(!priorOverlap)]);
     assert.equal(reads.length,Number(!priorOverlap));
     if(!priorOverlap)await button.filter({hasText:'· 0'}).waitFor();
     assert.equal((await a.call(trip+'/suggestions')).items[0].votes,Number(priorOverlap));
     assert.deepEqual(errors,[]);
   }
 }else if(voteRecovery){
   const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
   await a.call(trip+'/apply',{action:'suggest',operationId:key(),baseRevision:(await a.call(trip)).trip.revision,location:'Ghé bờ sông'});
   const panel=b.page.locator('.tm-group-ideas');
   const button=panel.locator('.tm-ballot');
   const writes=[],receipts=[];
   b.page.on('request',req=>{
     if(req.url().endsWith('/apply'))writes.push(req.postDataJSON());
     if(req.url().includes('/operations/'))receipts.push(new URL(req.url()).pathname.split('/').pop());
   });
   await b.page.goto('/'+chat);
   await b.page.locator('.tm-vote-open').click();
   await button.waitFor();
   await panel.locator('form input').fill('Nháp riêng');
   dropAction='vote';
   await button.click();
   await panel.locator('[role=alert]').waitFor();
   const tally=async()=>(await a.call(trip+'/suggestions')).items[0].votes;
   assert.equal(await tally(),missingReceipt?0:1);
   const unavailable=process.argv.includes('--receipt-unavailable');
   if(unavailable){
     rejectReceipt=true;
     const failed=b.page.waitForResponse(r=>r.url().includes('/operations/')&&r.status()===503,{timeout:5000});
     await button.click();
     await failed;
     await panel.locator('.tm-ballot:enabled').waitFor();
     await panel.locator('[role=alert]').waitFor();
     assert.equal(writes.length,1);
     assert.equal(await button.getAttribute('aria-pressed'),'false');
   }
   if(process.argv.includes('--retry-ballot'))await button.click();
   else await panel.locator('[role=alert] button').click();
   await button.filter({hasText:'· 1'}).waitFor({timeout:4000});
   const count=writes.length;
   const external=process.argv.includes('--external-withdrawal');
   if(external){
     // Another client of the same voter withdraws after our list caught up.
     await b.call(trip+'/apply',{...writes[0],support:false,operationId:key()});
   }else await button.click();
   await button.filter({hasText:'· 0'}).waitFor();
   const returned=b.page.waitForResponse(r=>r.url().endsWith('/apply')&&r.status()===200,{timeout:5000});
   await button.click();
   await returned;
   if(!priorReceipt || process.argv.includes('--retry-ballot'))await button.filter({hasText:'· 1'}).waitFor({timeout:4000});
   if(!external&&!process.argv.includes('--retry-ballot')){
     await panel.getByText('Đã cập nhật phiếu',{exact:true}).waitFor();
     await panel.locator('.tm-ballot:enabled').waitFor();
     await panel.screenshot({path:'.local/launch/v4-recovery-'+(priorReceipt?'before':'after')+'.png',animations:'disabled'});
   }
   const votes=await tally();
   console.log('RECOVERY first attempts',count,'receipt reads',receipts.length,'distinct writes',new Set(writes.map(w=>w.operationId)).size,'final votes',votes);
   assert.equal(await panel.locator('form input').inputValue(),'Nháp riêng');
   if(priorReceipt){
     assert.equal(votes,process.argv.includes('--retry-ballot')?1:0);
     assert.equal(receipts.length,0);
   }else{
     assert.equal(votes,1);
     assert.equal(count,missingReceipt?2:1);
     if(missingReceipt)assert.deepEqual(writes[0],writes[1]);
     assert.equal(new Set(writes.map(w=>w.operationId)).size,external?2:3);
     if(process.argv.includes('--retry-ballot'))assert.deepEqual(receipts,Array(unavailable?2:1).fill(writes[0].operationId));
   }
   assert.deepEqual(errors,[]);
 }else if(press){
   const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
   const baseRevision=(await a.call(trip)).trip.revision;
   await a.call(trip+'/apply',{action:'suggest',operationId:key(),baseRevision,location:'Cổng Đông'});
   const suggestionId=(await a.call(trip+'/suggestions')).items[0].id;
   const panel=b.page.locator('.tm-group-ideas');
   const button=panel.locator('.tm-ballot');
   const writes=[];
   b.page.on('request',r=>{if(r.url().endsWith('/apply'))writes.push(r.postDataJSON().action)});
   await b.page.goto('/'+chat);
   await b.page.locator('.tm-vote-open').click();
   await button.waitFor();
   await b.page.waitForTimeout(1000);
   await button.evaluate(node=>{
     window.press=[];
     for(const type of ['pointerdown','pointerup','click'])node.addEventListener(type,()=>window.press.push([type,node.disabled]));
   });
   const arrived=Promise.withResolvers(),resume=Promise.withResolvers();
   delaySuggestions=async()=>{arrived.resolve();await resume.promise};
   const box=await button.boundingBox();
   await b.page.mouse.move(box.x+box.width/2,box.y+box.height/2);
   await b.page.mouse.down();
   await a.call(trip+'/apply',{action:'vote',operationId:key(),baseRevision,suggestionId,support:true});
   await Promise.race([arrived.promise,b.page.waitForTimeout(4000).then(()=>{throw Error('Missing refresh')})]);
   const committed=Promise.withResolvers(),finishRead=Promise.withResolvers();
   if(!priorPress)delaySuggestions=async()=>{committed.resolve();await finishRead.promise};
   await b.page.mouse.up();
   resume.resolve();
   if(!priorPress){
     await Promise.race([committed.promise,b.page.waitForTimeout(4500).then(()=>{throw Error('Missing vote read')})]);
     assert(await button.isDisabled());
     await b.page.mouse.click(box.x+box.width/2,box.y+box.height/2);
     finishRead.resolve();
   }
   await button.filter({hasText:priorPress?'· 1':'· 2'}).waitFor({timeout:4500});
   const result=(await b.call(trip+'/suggestions')).items[0];
   console.log('PRESS',JSON.stringify(await b.page.evaluate(()=>window.press)),writes,result.votes);
   assert.equal(result.supported,!priorPress);
   assert.equal(result.votes,priorPress?1:2);
   assert.deepEqual(writes,priorPress?[]:['vote']);
   if(!priorPress){
     await button.click();
     await button.filter({hasText:'· 1'}).waitFor();
     assert.deepEqual(writes,['vote','vote']);
     assert.equal((await b.call(trip+'/suggestions')).items[0].supported,false);
   }
   assert.deepEqual(errors,[]);
 }else if(decisionPages){
   const {writeKey}=await import('../services/api/src/accounts.ts');
   const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
   const revision=(await a.call(trip)).trip.revision;
   const sorted=Array.from({length:21},key).sort((x,y)=>writeKey(a.uid,x)<writeKey(a.uid,y)?-1:1);
   const label='Bến phía đông';
   for(const [i,operationId] of sorted.entries()){
     await a.call(trip+'/apply',{action:'suggest',operationId,baseRevision:revision,location:i===20?label:'Cổng '+(i+1)});
   }
   const panel=b.page.locator('.tm-group-ideas');
   const target=panel.locator('section').filter({hasText:label});
   const vote=target.locator('.tm-ballot');
   const reads=[],writes=[];
   b.page.on('response',res=>{
     const url=new URL(res.url());
     if(url.pathname.endsWith('/suggestions'))reads.push(url.searchParams.has('cursor')?'next':'first');
     if(url.pathname.endsWith('/apply'))writes.push(res.status());
   });
   await b.page.goto('/'+chat);
   await b.page.locator('.tm-vote-open').click();
   await panel.locator('section').nth(19).waitFor();
   await b.page.waitForTimeout(700);
   const field=panel.locator('form input');
   await field.fill(label);
   await panel.locator('form button').click();
   await panel.getByText('Địa điểm này đã được đề xuất. Tải thêm để tìm và bỏ phiếu.',{exact:true}).waitFor();
   await b.page.waitForTimeout(350);
   assert.equal(await target.count(),0);
   await panel.getByRole('button',{name:'Tải thêm',exact:true}).click();
   await vote.waitFor();
   await vote.scrollIntoViewIfNeeded();
   assert(await panel.locator('form button').isDisabled());
   const before=(await vote.boundingBox()).y;
   reads.length=0;
   await vote.click();
   if(priorPages)await vote.waitFor({state:'detached',timeout:4500});
   else await vote.filter({hasText:'· 1'}).waitFor({timeout:4500});
   await b.page.waitForTimeout(1200);
   console.log('PAGES local vote',await target.count(),before,(await vote.boundingBox({timeout:300}).catch(()=>null))?.y,reads,writes);
   assert.deepEqual(writes,[409,200]);
   assert.equal(await field.inputValue(),label);
   assert.equal(await target.count(),priorPages?0:1);
   if(!priorPages){
     assert.deepEqual(reads,['first','next']);
     assert.equal(await vote.getAttribute('aria-pressed'),'true');
     assert(Math.abs((await vote.boundingBox()).y-before)<=2);
     reads.length=0;
     await a.call(trip+'/apply',{operationId:key(),action:'vote',baseRevision:revision,suggestionId:writeKey(a.uid,sorted[20]),support:true});
     await vote.filter({hasText:'· 2'}).waitFor({timeout:4500});
     assert.deepEqual(reads,['first','next']);
     assert.equal(await panel.locator('section').count(),21);
     assert(Math.abs((await vote.boundingBox()).y-before)<=2);
     console.log('PAGES remote vote',await target.count(),(await vote.boundingBox()).y,reads);
     await a.call(trip+'/members/'+b.uid,{role:'VIEWER'},'PUT');
     await panel.getByText('Bạn chỉ có quyền xem chuyến đi này.',{exact:true}).waitFor();
     assert.equal(await panel.locator('form,section').count(),0);
     console.log('PASS paged vote and downgrade');
   }
   assert.deepEqual(errors,[]);
 }else if(twin){
   const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
   const location='Bến thuyền, cổng Đông';
   async function prepare({page}){
     await page.goto('/'+chat);
     await page.locator('.tm-vote-open').click();
     const panel=page.locator('.tm-group-ideas');
     await panel.getByText('Nhóm chưa đề xuất điểm nào.',{exact:true}).waitFor();
     await panel.locator('form input').fill(location);
     return panel;
   }
   const owner=await prepare(a),guest=await prepare(b);
   const reads=[],writes=[];
   b.page.on('response',r=>{
     if(r.url().endsWith('/suggestions'))reads.push(r.status());
     if(r.url().endsWith('/apply'))writes.push(r.status());
   });
   const arrived=Promise.withResolvers(),resume=Promise.withResolvers();
   delayProposal=async()=>{arrived.resolve();await resume.promise};
   await guest.locator('form button').click();
   await Promise.race([arrived.promise,b.page.waitForTimeout(4000).then(()=>{throw Error('Missing proposal')})]);
   await owner.locator('form button').click();
   const ballot=owner.locator('.tm-ballot');
   await ballot.waitFor();
   await ballot.click();
   await ballot.filter({hasText:'· 1'}).waitFor();
   await b.page.waitForTimeout(1200);
   const response=b.page.waitForResponse(r=>r.url().endsWith('/apply')&&r.status()===409);
   resume.resolve();
   await response;
   if(priorTwin)await guest.locator('[role=alert]').waitFor();
   else await guest.locator('.tm-ballot').filter({hasText:'· 1'}).waitFor({timeout:4500});
   await ballot.click();
   await ballot.filter({hasText:'· 0'}).waitFor();
   if(priorTwin)await b.page.waitForTimeout(1800);
   else await guest.locator('.tm-ballot').filter({hasText:'· 0'}).waitFor({timeout:4500});
   const data=(await b.call(trip+'/suggestions')).items;
   assert.equal(data.length,1);
   assert.equal(data[0].votes,0);
   assert.equal(await guest.locator('form input').inputValue(),location);
   assert.deepEqual(writes,[409]);
   console.log('TWIN pending',await guest.locator('.tm-ballot').count(),'alerts',await guest.locator('[role=alert]').count(),'reads',reads,'writes',writes);
   if(priorTwin)assert.equal(await guest.locator('.tm-ballot').count(),0);
   else{
     assert.equal(await guest.locator('[role=alert]').count(),0);
     assert(await guest.locator('form button').isDisabled());
     await guest.locator('.tm-ballot').click();
     await ballot.filter({hasText:'· 1'}).waitFor({timeout:4500});
     assert.deepEqual(writes,[409,200]);
     assert.equal((await b.call(trip+'/suggestions')).items[0].supported,true);
     console.log('PASS twin proposals, withdrawal, explicit vote and no duplicate write');
   }
   assert.deepEqual(errors,[]);
 }else if(process.argv.includes('--resume-grant')){
   const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
   await a.call(trip+'/apply',{action:'suggest',operationId:key(),baseRevision:(await a.call(trip)).trip.revision,location:'Bến phía đông'});
   const p=b.page,box=p.locator('.tm-group-ideas');
   const ballot=box.locator('.tm-ballot');
   await p.goto('/'+chat);
   await p.locator('.tm-vote-open').click();
   await ballot.waitFor();
   await box.locator('form input').fill('Nháp chưa gửi');
   await p.waitForTimeout(1000);
   const persisted=process.argv.includes('--persisted');
   await changeVisibility(p,true,persisted);
   await ballot.waitFor({state:'detached'});
   await p.waitForTimeout(300);
   const revoke=process.argv.includes('--revoke');
   if(revoke){
     await a.call(trip+'/members/'+b.uid,{role:null,removeFromChat:false},'PUT');
     await b.call(trip,undefined,'GET',404);
     assert.equal((await b.call(chat)).tripId,undefined);
   }
   const gate=Promise.withResolvers(),started=Promise.withResolvers();
   await p.route('**/v1/inbox**',async r=>{
     started.resolve();
     await gate.promise;
     return r.fallback();
   });
   assert.equal(await box.count(),0);
   await p.evaluate(()=>{
     const panel=document.body;
     window.exposed=false;
     const observe=()=>{if(panel.querySelector('.tm-group-ideas :is(form,section,a),.tm-vote-open'))window.exposed=true};
     new MutationObserver(observe).observe(panel,{childList:true,subtree:true});
     observe();
   });
   await changeVisibility(p,false,persisted);
   await Promise.race([started.promise,p.waitForTimeout(5000).then(()=>{throw Error('No revalidation')})]);
   await p.waitForTimeout(400);
   assert(!await p.evaluate(()=>window.exposed));
   gate.resolve();
   await p.locator('a[href*="/community?groupId="]').waitFor();
   if(revoke){
     assert(!await p.evaluate(()=>window.exposed));
     assert.equal(await p.locator('.tm-vote-open,.tm-group-ideas').count(),0);
   }else{
     await p.locator('.tm-vote-open').click();
     await ballot.waitFor();
     assert.equal(await box.locator('form input').inputValue(),'Nháp chưa gửi');
   }
   console.log('PASS resume authorized chat',persisted,'trip revoked',revoke);
   assert.deepEqual(errors,[]);
 }else if(grantRace){
   const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
   const role=value=>a.call(trip+'/members/'+b.uid,{role:value},'PUT');
   const box=b.page.locator('.tm-group-ideas');
   const planner=box.locator('a[href$="/planner"]');
   const form=box.locator('form');
   const start=async()=>{
     await b.page.goto('/'+chat);
     await b.page.locator('.tm-vote-open').click();
     await form.waitFor();
     await planner.waitFor();
   };
   const reads=[];
   b.page.on('response',res=>{
     const path=new URL(res.url()).pathname;
     if(path==='/v1/'+trip||path==='/v1/'+trip+'/suggestions')reads.push([path.endsWith('suggestions')?'ideas':'trip',res.status()]);
   });
   await start();
   await box.locator('p').waitFor();
   await b.page.evaluate(()=>{window.delayGrant=true});
   const revision=(await a.call(trip)).trip.revision;
   const arrived=Promise.withResolvers(),resume=Promise.withResolvers();
   delaySuggestions=async()=>{arrived.resolve();await resume.promise};
   await a.call(trip+'/apply',{action:'suggest',operationId:key(),baseRevision:revision,location:'Bến phía đông'});
   await Promise.race([arrived.promise,b.page.waitForTimeout(5000).then(()=>{throw Error('No decision read')})]);
   await role('VIEWER');
   await b.page.waitForFunction(()=>!!window.pendingGrant);
   resume.resolve();
   await box.locator('[role=alert]').waitFor({timeout:4000});
   assert.equal(await form.count(),0);
   assert.equal(await box.locator('section').count(),0);
   await b.page.waitForTimeout(200);
   await b.page.evaluate(()=>{window.delayGrant=false;window.pendingGrant()});
   if(priorGrant)await b.page.waitForTimeout(1000);
   else await planner.waitFor({timeout:3500});
   console.log('RACE after late grant',await planner.count(),JSON.stringify(reads));
   assert.equal(await planner.count(),priorGrant?0:1);
   assert.equal(await form.count(),0);
   if(!priorGrant){
     await box.getByText('Bạn chỉ có quyền xem chuyến đi này.',{exact:true}).waitFor();
     assert.equal(reads.at(-1)[0],'trip');
   }
   await role('COMPANION');
   if(priorGrant)await start();
   await form.waitFor({timeout:4000});
   await box.locator('.tm-ballot').waitFor();
   const voted=Promise.withResolvers(),finishVote=Promise.withResolvers();
   if(lateVote){
     delayBallot=async()=>{voted.resolve();await finishVote.promise};
     await box.locator('.tm-ballot').click();
     await Promise.race([voted.promise,b.page.waitForTimeout(3000).then(()=>{throw Error('Missing vote')})]);
   }
   await role('VIEWER');
   await form.waitFor({state:'detached'});
   await planner.waitFor({timeout:4000});
   const last=reads.length;
   if(!priorGrant)await box.getByText('Bạn chỉ có quyền xem chuyến đi này.',{exact:true}).waitFor();
   if(lateVote){
     const refused=b.page.waitForResponse(r=>r.url().endsWith('/apply')&&r.status()===403,{timeout:4000});
     finishVote.resolve();
     await refused;
     if(priorVote)await box.locator('[role=alert]').waitFor();
     else await box.getByText('Thay đổi chưa được lưu vì quyền của bạn đã thay đổi.',{exact:true}).waitFor({timeout:3500});
     console.log('RACE late vote',await planner.count(),await box.locator('[role=alert]').count());
     assert.equal(await planner.count(),priorVote?0:1);
     assert.equal(await box.locator('section,form').count(),0);
     assert.equal((await a.call(trip+'/suggestions')).items[0].votes,0);
   }
   await role(null);
   if(priorGrant)await b.page.waitForTimeout(1200);
   else await box.locator('[role=alert]').waitFor({timeout:4000});
   console.log('RACE revoked viewer',await planner.count(),JSON.stringify(reads));
   assert.equal(await planner.count(),priorGrant?1:0);
   if(!priorGrant)assert.deepEqual(reads.slice(last),[['trip',404]]);
   assert.equal(await box.locator('section,form').count(),0);
   assert.deepEqual(errors,[]);
 }else if(process.argv.includes('--decision-owner')){
   const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
   await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
   await a.page.goto('/'+chat);
   await a.page.locator('.tm-vote-open').click();
   const panel=a.page.locator('.tm-group-ideas');
   await panel.locator('form input').fill('Bản nháp của chủ chuyến');
   const editor=a.page.waitForResponse(async res=>new URL(res.url()).pathname==='/v1/'+trip &&
     res.status()===200 && (await res.json()).role==='EDITOR',{timeout:5000});
   await a.call(trip+'/transfer',{operationId:key(),baseRevision:(await a.call(trip)).trip.revision,uid:b.uid});
   await editor;
   await panel.locator('a[href$="/planner"]').waitFor();
   assert.equal(await panel.locator('form input').inputValue(),'Bản nháp của chủ chuyến');
   await b.call(trip+'/members/'+a.uid,{role:null},'PUT');
   await panel.locator('[role=alert]').waitFor({timeout:4000});
   assert.equal(await panel.locator('a,form,section').count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS decision sheet owner transfer, editor draft, revocation');
 }else if(process.argv.includes('--settlement-race')){
   const {settlementRace}=await import('./check-ledger-media.mjs');
   await settlementRace({a,b,trip,key,db:admin.db});
 }else if(process.argv.includes('--ledger-media')){
   const {ledgerMedia}=await import('./check-ledger-media.mjs');
   await ledgerMedia({a,b,trip,key,api,db:admin.db});
   assert.deepEqual(errors,[]);
 }else if(process.argv.includes('--audience-photos')){
   const group='inbox/'+(await a.call('inbox',{tripId:id})).id;
   const member=enabled=>a.call(group+'/members/'+b.handle,{enabled},'PUT');
   await member(true);
   const p=b.page,title=(await b.call(group)).title;
   const dialog=p.locator('.tm-dialog-composer');
   const body=dialog.locator('[aria-labelledby="tm-post-composer-body"]');
   const picker=dialog.locator('.tm-composer-author summary');
   const send=dialog.locator('button[type=submit]');
   const photos=['hoi-an','da-lat','ha-long','dai-noi','son-tra'];
   const note='Năm góc phố trong chuyến đi';
   const descriptions=dialog.locator('.tm-photo-descriptions textarea');
   const toggle=dialog.locator('.tm-photo-descriptions summary');
   const previews=dialog.locator('.tm-roll img');
   const save=async()=>{
     await dialog.getByRole('button',{name:'Lưu nháp',exact:true}).click();
     await dialog.waitFor({state:'hidden'});
     await p.goto('/community?create=post');
     await previews.nth(4).waitFor({state:'attached'});
     assert.equal(await body.inputValue(),note);
   };
   // Canvas resampling can round a channel differently after navigation.
   // Compare the exact encoded files in their rendered order instead.
   const fingerprints=()=>previews.evaluateAll(async images=>Promise.all(images.map(async image=>{
     image.loading='eager';
     await image.decode();
     const response=await fetch(image.src);
     if(!response.ok||!image.naturalWidth)throw new Error('Missing photo preview');
     return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())));
   })));
   let writes=0;
   p.on('request',req=>{
     if(req.method()!=='GET'&&/\/v1\/(media|community)/.test(req.url()))writes++;
   });
   await p.goto('/community?create=post');
   await body.fill(note);
   await picker.click();
   await dialog.getByRole('button',{name:title,exact:true}).click();
   await dialog.getByRole('button',{name:'Ảnh',exact:true}).click();
   await dialog.locator('.tm-roll input').setInputFiles(photos.map(name=>'apps/web/public/assets/catalog/'+name+'.webp'));
   await previews.nth(4).waitFor({state:'attached'});
   await dialog.getByText('Kỷ niệm · Hội An cùng nhau').waitFor();
   await toggle.click();
   for(const [index,name] of photos.entries())await descriptions.nth(index).fill(name);
   await save();
   await picker.getByText(title).waitFor();
   await dialog.getByText('Kỷ niệm · Hội An cùng nhau').waitFor();
   const original=await fingerprints();
   assert.equal(new Set(original.map(row=>row.join(','))).size,5);
   await p.waitForTimeout(900);
   await member(false);
   const denied=dialog.getByText(/Nhóm này không còn khả dụng/);
   await denied.waitFor();
   assert(await send.isDisabled());
   assert.equal(writes,0);
   await save();
   await denied.waitFor();
   assert(await send.isDisabled());
   assert.equal((await picker.innerText()).trim(),'Chọn lại người xem');
   assert.deepEqual(await fingerprints(),original);
   await toggle.click();
   for(const [index,name] of photos.entries())assert.equal(await descriptions.nth(index).inputValue(),name);
   await toggle.click();
   await denied.scrollIntoViewIfNeeded();
   await p.waitForTimeout(500);
   const prior=process.argv.includes('--prior');
   const pending=dialog.getByText('Đang kiểm tra chuyến đi…');
   const linked=dialog.getByText('Kỷ niệm · Hội An cùng nhau');
   if(prior)await pending.waitFor();
   else await linked.waitFor();
   if(!process.argv.includes('--relink')&&engine===chromium)await p.screenshot({path:'.local/launch/v4-audience-photos-'+(prior?'before':'after')+'.png'});
   console.log('PASS audience photos restored, pending trip label',await pending.count());
   assert.equal(writes,0);
   await member(true);
   await dialog.getByRole('button',{name:'Thử lại',exact:true}).click();
   await picker.getByText(title).waitFor();
   await dialog.getByText('Kỷ niệm · Hội An cùng nhau').waitFor();
   assert(await send.isEnabled());
   assert.equal(writes,0);
   console.log('PASS restored group, no upload or submit',engine.name());
   const relink=process.argv.includes('--relink');
   const attach=dialog.getByRole('button',{name:'Gắn với Hội An cùng nhau',exact:true});
   if(relink){
     await dialog.getByRole('button',{name:'Bỏ liên kết chuyến đi'}).click();
     await attach.waitFor();
     await attach.scrollIntoViewIfNeeded();
   }
   await p.waitForTimeout(900);
   const refreshed=relink&&!process.argv.includes('--stale')?p.waitForResponse(res=>
     new URL(res.url()).pathname==='/v1/trips' && res.status()===200,{timeout:8000}):null;
   await a.call(trip+'/members/'+b.uid,{role:null,removeFromChat:false},'PUT');
   await b.call(trip,undefined,'GET',404);
   await b.call(group);
   if(relink){
     const stale=process.argv.includes('--stale');
     if(stale)await p.waitForTimeout(1800);
     else {
       await (await refreshed).finished();
       await attach.waitFor({state:'detached',timeout:5000});
       await p.waitForTimeout(300);
     }
     assert.equal(await attach.count(),Number(stale));
     assert(await send.isEnabled());
     assert(await picker.getByText(title).isVisible());
     assert.deepEqual(await fingerprints(),original);
     assert.equal(writes,0);
     console.log('PASS unlinked group after trip removal, suggestions',await attach.count(),engine.name());
   }else if(prior){
     await p.waitForTimeout(1200);
     assert(await linked.isVisible()&&await send.isEnabled());
   }else{
     await dialog.getByText(/Chuyến đã đóng hoặc bạn không còn quyền lưu/).waitFor({timeout:5000});
     assert(await send.isDisabled());
     assert.equal(await linked.count(),0);
     await dialog.getByRole('button',{name:'Bỏ liên kết chuyến đi'}).click();
     assert(await send.isEnabled());
     assert.deepEqual(await fingerprints(),original);
   }
   assert.equal(writes,0);
   if(!relink)console.log('PASS trip removed with group retained',prior?'stale link':'explicit unlink',engine.name());
 }else if(process.argv.includes('--group-mention')){
   const groupId=(await a.call('inbox',{tripId:id})).id;
   const group='inbox/'+groupId;
   const member=enabled=>a.call(group+'/members/'+b.handle,{enabled},'PUT');
   await member(true);
   const title=(await a.call(group)).title;
   const p=a.page,dialog=p.locator('.tm-dialog-composer');
   const body=dialog.locator('[aria-labelledby="tm-post-composer-body"]');
   const tag=dialog.locator('.tm-people-picker button').filter({hasText:'@'+b.handle});
   const alerts=admin.db.collection('beta2Accounts/'+b.uid+'/notifications');
   for(const removed of [false,true]){
     await p.goto('/community?create=post');
     const note='Gặp ở cổng số '+(removed?2:1)+'\n';
     await body.fill(note);
     await dialog.locator('.tm-composer-author summary').click();
     await dialog.getByRole('button',{name:title,exact:true}).click();
     await dialog.getByRole('button',{name:'Gắn thẻ',exact:true}).click();
     await tag.click();
     assert.equal(await body.inputValue(),note+'@'+b.handle+' ');
     if(removed){
       await member(false);
       await b.call(group,undefined,'GET',404);
     }
     const sent=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/v1/community'));
     await dialog.locator('button[type=submit]').click();
     const res=await sent;
     assert.equal(res.status(),200);
     const postId=(await res.json()).id;
     const post=await a.call('posts/'+postId);
     assert.equal(post.body,note+'@'+b.handle);
     assert.equal(post.visibility,'private');
     assert.equal(post.groupId,groupId);
     await b.call('posts/'+postId,undefined,'GET',removed?404:200);
     const notices=(await alerts.where('targetId','==',postId).get()).docs.filter(n=>n.data().type==='mention');
     assert.equal(notices.length,removed?0:1);
     console.log('PASS group mention',engine.name(),removed?'removed':'member',notices.length);
   }
 }else if(process.argv.includes('--audience-signal')){
   const groupId=(await a.call('inbox',{tripId:id})).id;
   const group='inbox/'+groupId;
   const member=enabled=>a.call(group+'/members/'+b.handle,{enabled},'PUT');
   await member(true);
   const p=b.page,prior=process.argv.includes('--prior');
   const title=(await b.call(group)).title;
   const note='Gặp nhau ở bến thuyền';
   const dialog=p.locator('.tm-dialog-composer');
   const body=dialog.locator('[aria-labelledby="tm-post-composer-body"]');
   const picker=dialog.locator('.tm-composer-author summary');
   const send=dialog.locator('button[type=submit]');
   const tag=dialog.locator('.tm-people-picker button').filter({hasText:a.handle});
   const submissions=[];
   p.on('request',req=>{
     if(req.method()==='POST'&&req.url().endsWith('/v1/community'))submissions.push(req.postDataJSON());
   });
   await p.goto('/community?create=post');
   await body.fill(note);
   await picker.click();
   await dialog.getByRole('button',{name:title,exact:true}).click();
   await dialog.getByRole('button',{name:'Gắn thẻ'}).click();
   await tag.waitFor();
   assert(await send.isEnabled());
   await p.waitForTimeout(1000);
   for(let round=0;round<2;round++){
     const gate=Promise.withResolvers();
     const hold=async route=>{await gate.promise;await route.fallback();};
     await p.route('**/v1/inbox**',hold);
     try{
       await member(false);
       if(prior){
         await p.waitForTimeout(1200);
         assert(await tag.isVisible()&&await send.isEnabled());
       }else{
         await tag.waitFor({state:'hidden',timeout:4000});
         assert(await send.isDisabled());
         assert(!(await picker.innerText()).includes(title));
       }
     }finally{gate.resolve();}
     await b.call(group,undefined,'GET',404);
     if(!prior){
       await dialog.getByRole('alert').first().waitFor();
       assert.equal((await picker.innerText()).trim(),'Chọn lại người xem');
       assert(await dialog.getByRole('button',{name:'Gắn thẻ'}).isDisabled());
     }
     await p.unroute('**/v1/inbox**',hold);
     assert.equal(await body.inputValue(),note);
     assert.equal(submissions.length,0);
     if(!round)await p.screenshot({path:'.local/launch/v4-audience-signal-'+(prior?'before':'after')+'.png'});
     if(prior)break;
     if(!round){
       await member(true);
       await dialog.getByRole('button',{name:'Thử lại',exact:true}).click();
       await tag.waitFor();
       assert(await send.isEnabled());
       await p.waitForTimeout(800);
     }
   }
   if(!prior){
     await picker.click();
     assert.equal(await dialog.getByRole('button',{name:title,exact:true}).count(),0);
     await dialog.getByRole('button',{name:'Chỉ mình tôi',exact:true}).click();
     const sent=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/v1/community'));
     await send.click();
     const res=await sent;
     assert.equal(res.status(),200);
     assert.equal(submissions.length,1);
     assert.equal(submissions[0].visibility,'private');
     assert(!submissions[0].groupId);
     assert.equal(submissions[0].body,note);
     await a.call('posts/'+(await res.json()).id,undefined,'GET',404);
   }
   console.log('PASS audience',prior?'old name, tags and enabled submit after removal':'two removals, retry and explicit private post');
 }else if(process.argv.includes('--group-signal')){
   const groupId=(await a.call('inbox',{tripId:id})).id;
   const group='inbox/'+groupId;
   const member=enabled=>a.call(group+'/members/'+b.handle,{enabled},'PUT');
   const body='Hẹn nhóm ở sảnh phía Nam',chat='Chờ nhau bên cổng Tây';
   const post=await a.call('community',{groupId,operationId:key(),kind:'status',visibility:'private',
     body,mediaIds:[],placeIds:[],guideId:null});
   await a.call(group+'/messages',{operationId:key(),messageId:key(),text:chat,attachment:null});
   const p=b.page,prior=process.argv.includes('--prior');
   for(const view of ['board','composer','detail','overlay','chat']){
     await member(true);
     await p.goto(view==='chat'?'/'+group:view==='detail'?'/posts/'+post.id:'/community?groupId='+groupId);
     const content=p.getByText(view==='chat'?chat:body,{exact:true}).filter({visible:true});
     await content.first().waitFor();
     if(view==='composer'){
       await p.getByRole('button',{name:'Chia sẻ với nhóm'}).click();
       await p.locator('.tm-dialog-composer textarea').first().fill('Bài chưa gửi');
     }
     if(view==='overlay')await p.locator('article.tm-post [aria-label="Thảo luận"]').first().click();
     if(['overlay','detail'].includes(view))await p.locator('.tm-comment-field textarea').fill('Chưa gửi');
     await p.waitForTimeout(1200);
     const gate=Promise.withResolvers();
     let reads=0,writes=0;
     const hold=async route=>{
       const req=route.request();
       if(req.method()==='GET'){reads++;await gate.promise;}
       else if(req.url().endsWith('/comments'))writes++;
       await route.fallback();
     };
     await p.route('**/v1/**',hold);
     const start=performance.now();
     try{
       await member(false);
       if(prior){
         await p.waitForTimeout(1200);
         assert(await content.last().isVisible(),view);
       }else{
         await content.first().waitFor({state:'hidden',timeout:4500});
         await p.locator('.tm-dialog-composer textarea,.tm-comment-field textarea').first().waitFor({state:'hidden',timeout:1500});
       }
     }finally{gate.resolve();}
     const ms=Math.round(performance.now()-start);
     if(!prior){
       await p.locator('[role=alert]').first().waitFor({timeout:5000});
       if(view==='overlay')await p.keyboard.press('Escape');
       if(['board','composer','overlay'].includes(view))await p.getByText('Nhóm này không còn khả dụng.').first().waitFor();
       await p.waitForTimeout(500);
       assert.equal(await content.count(),0);
       assert(reads>0&&reads<12);
     }
     if(view==='board')await p.screenshot({path:'.local/launch/v4-group-signal-'+(prior?'before':'after')+'.png'});
     assert.equal(writes,0);
     await p.unroute('**/v1/**',hold);
     await b.call('posts/'+post.id,undefined,'GET',404);
     assert.equal((await b.call(trip)).role,'COMPANION');
     console.log('PASS group',view,prior?'still visible':'hidden',ms,'ms',reads,'reads');
   }
 }else if(process.argv.includes('--rail-follow')){
   const p=a.page,prior=process.argv.includes('--prior');
   const body='Điểm hẹn dành cho người theo dõi';
   const limited=await b.call('community',{operationId:key(),body,kind:'status',visibility:'followers',placeIds:[],guideId:null,mediaIds:[]});
   const path='posts/'+limited.id;
   const writes=[];
   p.on('request',req=>{
     if(req.method()==='PUT'&&req.url().endsWith('/follow'))writes.push(req.postDataJSON().enabled);
   });
   await p.goto('/community?feed=following');
   const row=p.locator('.tm-rail-person').filter({hasText:'@'+b.handle});
   const card=p.getByText(body,{exact:true});
   await card.waitFor();
   const change=p.waitForResponse(res=>res.url().endsWith('/follow')&&res.request().method()==='PUT');
   await row.locator('button').click();
   assert.equal((await change).status(),200);
   await a.call(path,undefined,'GET',404);
   if(prior){
     await row.getByRole('button',{name:'Theo dõi',exact:true}).waitFor();
     assert(await card.isVisible());
   }else{
     await card.waitFor({state:'detached'});
     await p.getByText('Chưa có bài viết từ người bạn theo dõi.',{exact:false}).first().waitFor();
     await p.goto('/u/'+b.handle);
     await p.getByRole('button',{name:'Theo dõi',exact:true}).first().click();
     await p.getByRole('button',{name:'Bỏ theo dõi',exact:true}).first().waitFor();
     assert.equal((await a.call(path)).body,body);
     await p.goto('/'+path);
     await card.waitFor();
     await p.locator('dialog .tm-post-follow').click();
     await p.locator('dialog [role=alert]').first().waitFor();
     assert.equal(await card.count(),0);
     await a.call(path+'/comments',undefined,'GET',404);
   }
   assert.deepEqual(writes,prior?[false]:[false,true,false]);
   assert.deepEqual(errors,[]);
   console.log('PASS rail follow',prior?'prior leaked card':'rail profile detail permissions');
 }else if(process.argv.includes('--memory-denial')){
   const p=b.page,stopId=key();
   await a.call(trip+'/apply',{action:'save-stop',operationId:key(),baseRevision:(await a.call(trip)).trip.revision,stopId,
     fields:{title:'Bến đèn lồng',placeId:null,location:'Cổng sau',date:day(0),dayIndex:null,time:'07:45',sharedNote:''},privateNote:''});
   await b.call(trip+'/apply',{action:'check-in',operationId:key(),baseRevision:(await b.call(trip)).trip.revision,stopId});
   const entry=(await b.call('memories?tripId='+id)).items[0];
   assert(entry);
   await b.call('memories/'+entry.id,{note:'Chỉ mình tôi đọc',baseRevision:entry.revision,mediaIds:[]},'PUT');
   const view=p.locator('.tm-memory-card'),field=p.locator('dialog textarea');
   const gate=Promise.withResolvers(),posts=Promise.withResolvers();
   let delayed=false;
   await p.route('**/assets/firestore-*.js',async route=>{
     delayed=true;
     await gate.promise;
     await route.continue().catch(()=>{});
   });
   await p.route('**/v1/community?albumTripId=*',async route=>{
     await posts.promise;
     await route.fallback();
   });
   try{
     await p.goto('/'+trip+'/memories',{waitUntil:'domcontentloaded'});
     await view.getByText('Chỉ mình tôi đọc').waitFor();
     await view.getByRole('button',{name:'Thêm ảnh hoặc ghi chú'}).click();
     await field.fill('Chưa lưu');
     assert(delayed);
     await a.call(trip+'/members/'+b.uid,{role:'VIEWER'},'PUT');
     const reply=p.waitForResponse(r=>r.url().includes('community?albumTripId=')&&r.request().method()==='GET');
     posts.resolve();
     assert.equal((await reply).status(),404);
     if(process.argv.includes('--prior')){
       await p.waitForTimeout(500);
       assert.equal(await field.inputValue(),'Chưa lưu');
     }else{
       await p.getByText('Kỷ niệm không khả dụng trong chế độ Chỉ xem.').waitFor();
       assert.equal(await field.count()+await view.count(),0);
     }
     assert.deepEqual(errors,[]);
     console.log('PASS memory permission',process.argv.includes('--prior')?'prior retained':'viewer hidden');
   }finally{gate.resolve();posts.resolve()}
 }else if(process.argv.includes('--member-denial')){
   const page=a.page;
   const gate=Promise.withResolvers();
   let delayed=false;
   await page.route('**/assets/firestore-*.js',async route=>{
     delayed=true;
     await gate.promise;
     await route.continue().catch(()=>{});
   });
   try{
     await page.setViewportSize({width:390,height:844});
     await page.goto('/'+trip+'/members',{waitUntil:'domcontentloaded'});
     await page.locator('.tm-member button[aria-expanded]').first().click();
     await page.getByRole('button',{name:'Thu hồi',exact:true}).click();
     const confirm=page.getByRole('button',{name:'Xác nhận thu hồi',exact:true});
     await confirm.waitFor();
     await page.waitForTimeout(350);
     assert(delayed);
     await a.call(trip+'/transfer',{operationId:key(),baseRevision:(await a.call(trip)).trip.revision,uid:b.uid});
     const target='/v1/'+trip+'/members/'+b.uid;
     let writes=0;
     page.on('request',r=>{if(r.method()==='PUT'&&new URL(r.url()).pathname===target)writes++});
     const response=page.waitForResponse(r=>r.request().method()==='PUT'&&new URL(r.url()).pathname===target);
     await confirm.click();
     assert.equal((await response).status(),403);
     const prior=process.argv.includes('--prior');
     if(prior)await page.locator('dialog[open] [role=alert]').first().waitFor();
     else{
       await page.locator('.tm-invite-form,dialog[open],.tm-trip-publish').first().waitFor({state:'detached'});
       await page.locator('.tm-trip-badge').filter({hasText:/Biên tập|Chỉnh sửa/i}).waitFor();
       await page.locator('.tm-member').nth(1).waitFor();
       assert.equal(await page.locator('.tm-member button').count(),0);
     }
     assert.equal(writes,1);
     assert.equal((await a.call(trip)).role,'EDITOR');
     assert.equal((await b.call(trip)).role,'OWNER');
     assert.deepEqual(errors,[]);
     console.log('PASS member permission',prior?'prior retained':'editor only','one refused write');
   }finally{gate.resolve()}
 }else if(process.argv.includes('--ownership')){
   await a.page.goto('/'+trip+'/planner');
   await a.page.locator('.tm-trip-publish').click();
   await a.page.locator('.tm-dialog').first().waitFor();
   const transfer={operationId:key(),baseRevision:(await a.call(trip)).trip.revision,uid:b.uid};
   const receipt=await a.call(trip+'/transfer',transfer);
   assert.deepEqual(await a.call(trip+'/transfer',transfer),receipt);
   assert.equal((await a.call(trip)).role,'EDITOR');
   await a.page.locator('.tm-trip-publish,.tm-dialog').first().waitFor({state:'detached',timeout:3500});
   await a.page.locator('.tm-trip-share').waitFor();
   console.log('old owner tools and dialog',await a.page.locator('.tm-trip-publish').count(),await a.page.locator('.tm-dialog').count());
   await b.call(trip+'/members/'+a.uid,{role:null},'PUT');
   await a.call(trip,undefined,'GET',404);
   await a.page.locator('.tm-trip-unavailable').waitFor({timeout:3500});
   assert.equal(await a.page.locator('.tm-dialog,.tm-trip-publish').count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS owner transfer, replay and removal from a second session');
 }else{
 const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
 await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
 const share={operationId:key(),messageId:key(),text:'Cùng ghé nhé?',attachment:{type:'post',id:inspiration.id}};
 const shared=await a.call(chat+'/messages',share);
 assert.deepEqual(await a.call(chat+'/messages',share),shared);
 assert.equal((await b.call(chat+'/messages')).items[0].attachment.id,inspiration.id);
 if(transport){
   await transport.verify(a,b,chat,engine.name());
   assert.deepEqual(errors,[]);
   throw endBaseline;
 }
 if(process.argv.includes('--message-receipt')){
   const meeting={operationId:key(),messageId:key(),text:'Hẹn lúc 7 giờ',attachment:null,placeName:'12 Bạch Đằng'};
   const posted=await a.call(chat+'/messages',meeting);
   assert.deepEqual(await a.call(chat+'/messages',meeting),posted);
   await a.call(chat+'/messages',{...meeting,placeName:'21 Bạch Đằng'},'POST',409);
   const own=(await a.call(chat+'/messages')).items;
   assert.equal(own.length,2);
   assert.equal(own[0].id,posted.id);
   assert.equal(own[0].clientMessageId,meeting.messageId);
   assert.equal(own[1].clientMessageId,share.messageId);
   const other=(await b.call(chat+'/messages')).items;
   assert.equal(other.length,2);
   assert.equal(other[0].placeName,meeting.placeName);
   assert(other.every(message=>!('clientMessageId' in message)&&!('messageId' in message)));
   console.log('PASS sender-only receipt, retry and conflicting address');
   throw endBaseline;
 }
 if(process.argv.includes('--notice-delivery')){
   const {watchNotice}=await import('./check-notice-delivery.mjs');
   const verify=await watchNotice(chat,(url,method,status)=>b.call(url,undefined,method,status));
   await a.call(chat+'/messages',{...share,operationId:key(),messageId:key(),text:'Đổi giờ hẹn nhé'});
   await verify();
   throw endBaseline;
 }
 if(priorNoticeMark||process.argv.includes('--notice-race')){
   const page=b.page;
   const path='notifications?mode=unread';
   const current=async()=> (await b.call(path)).items.find(n=>n.href==='/'+chat);
   const first=await current();
   assert(first);
   await page.goto('/notifications?type=message');
   const row=page.locator('.tm-notice-row').filter({has:page.locator('a[href="/'+chat+'"]')});
   const button=row.locator('.tm-mark-read');
   await button.waitFor();
   await a.call(chat+'/messages',{...share,operationId:key(),messageId:key(),text:'Đổi giờ hẹn nhé'});
   const newer=await current();
   assert.equal(first.id,newer.id);
   assert(newer.createdAt>first.createdAt);
   const mark=async()=>{
     const result=page.waitForResponse(r=>r.request().method()==='PUT'&&new URL(r.url()).pathname.endsWith('/read'));
     const refresh=page.waitForResponse(r=>new URL(r.url()).pathname==='/v1/notifications');
     await button.click();
     const ack=await result;
     assert.equal((await refresh).status(),200);
     return ack;
   };
   const response=await mark();
   const remaining=await current();
   console.log('NOTICE stale mark',response.status(),'new message unread',!!remaining);
   if(priorNoticeMark){
     assert(!remaining);
     await row.waitFor({state:'detached'});
   }else{
     assert.equal(response.status(),409);
     assert.equal(new URL(response.url()).searchParams.get('version'),first.version);
     assert.notEqual(first.version,newer.version);
     assert.deepEqual(remaining,newer);
     await row.getByRole('status').filter({hasText:'Có cập nhật mới'}).waitFor();
     await button.waitFor();
     assert.equal(await page.locator('[role=alert]').count(),0);
   }
   await page.waitForTimeout(500);
   await page.screenshot({path:'.local/launch/v4-notice-version-'+(priorNoticeMark?'before':'after')+'.png'});
   if(!priorNoticeMark){
     const next=await mark();
     assert.equal(next.status(),200);
     assert.equal(new URL(next.url()).searchParams.get('version'),newer.version);
     await row.waitFor({state:'detached'});
     assert.equal(await current(),undefined);
     assert((await b.call('notifications?mode=all')).items.find(n=>n.id===first.id).read);
     console.log('PASS only fresh mark removed unread message');
   }
   assert.deepEqual(errors,[]);
   throw endBaseline;
 }
 async function open({page}){
   await page.goto('/'+chat);
   await page.locator('.tm-vote-open').click();
   const box=page.locator('.tm-group-ideas');
   await box.locator('form input').first().waitFor();
   return box;
 }
 const nearby=process.argv.includes('--nearby');
 const longAddress=process.argv.includes('--long-address');
 if(longAddress)assert(!venue);
 const nearHue=process.argv.includes('--near-hue');
 if(nearHue)assert(linkedComment);
 const meeting=nearHue?'Chùa Thiên Mụ':longAddress?'Sảnh đón khách phía sau nhà trưng bày, bên cạnh quầy vé, trên đường ven sông, phường Minh An, Hội An, Đà Nẵng, cổng số 3':venue?'Phố cổ Hội An':nearby?'Chợ đêm, Hội An, Đà Nẵng':'Chợ đêm An Hội';
 const fromComment=process.argv.includes('--plan-comment');
 const linkPlace=process.argv.includes('--link-place');
 if(linkPlace)assert(nearby);
 if(nearby)assert(fromComment);
 if(fromComment){
   assert(!process.argv.includes('--meeting'));
   await a.page.goto('/posts/'+inspiration.id);
   const composer=a.page.locator('.tm-discussion-compose');
   const onlyPlace=process.argv.includes('--place-only');
   const submit=composer.locator('.tm-comment-field button');
   assert(await submit.isDisabled());
   if(!onlyPlace)await composer.locator('textarea').fill('Hẹn gặp ở cổng chính nhé!');
   await composer.locator('.tm-discussion-picker summary').click();
   if(nearby){
     const {installNearbyProbe}=await import('./check-nearby-search.mjs');
     await installNearbyProbe(a.page,true);
     const search=composer.locator('input[type=search]');
     await composer.locator('.tm-nearby-search').click();
     if(nearHue){
       await a.page.evaluate(()=>window.locateRequests[0].ok({coords:{latitude:16.454,longitude:107.545,accuracy:20}}));
       const landmark=composer.locator('[data-meeting-venue]').filter({hasText:meeting});
       await landmark.getByText('Gần bạn').waitFor();
       assert.equal(await search.inputValue(),'Chùa Thiên Mụ, Huế');
       await search.press('End');
       await search.press('Space');
       await landmark.waitFor();
       assert.equal(await landmark.getByText('Gần bạn').count(),0);
       assert.equal(await composer.locator('.tm-comment-chips .tm-chip').count(),0);
     }else await a.page.evaluate(accuracy=>window.locateRequests[0].ok({coords:{latitude:15.87944,longitude:108.335,accuracy}}),linkedComment?2500:20);
     if(linkedComment&&!nearHue){
       await composer.locator('.tm-area-matches button').filter({hasText:'Hội An, Đà Nẵng'}).click();
     }
     if(!nearHue)await a.page.waitForFunction(()=>document.querySelector('.tm-discussion-compose input[type=search]')?.value==='Hội An, Đà Nẵng');
     if(!linkedComment){
       await search.press('Home');
       await search.pressSequentially('Chợ đêm, ');
       assert.equal(await search.inputValue(),meeting);
     }
     assert.equal((await a.call('posts/'+inspiration.id+'/comments')).items.length,0);
   }else await composer.locator('input[type=search]').fill(meeting);
   if(linkedComment)await composer.locator('[data-meeting-venue]').filter({hasText:meeting}).click();
   else await composer.locator('.tm-comment-custom').click();
   assert(await submit.isEnabled());
   if(onlyPlace){
     await composer.getByRole('button',{name:'Bỏ địa điểm '+meeting,exact:true}).click();
     assert(await submit.isDisabled());
     await composer.locator('.tm-discussion-picker summary').click();
     const search=composer.locator('input[type=search]');
     const initial=process.argv.includes('--edit-place')?'Cổng phụ, '+meeting:meeting;
     if(sourceAddress){
       assert.equal(initial,sourceAddress);
       await composer.locator('.tm-comment-address').click();
       await composer.getByRole('button',{name:'Sửa địa điểm '+initial,exact:true}).waitFor();
       console.log('PASS attached the address from the original post');
     }else{
       await search.fill(initial);
       await composer.locator('.tm-comment-custom').click();
     }
     if(initial!==meeting){
       await composer.getByRole('button',{name:'Sửa địa điểm '+initial,exact:true}).click();
       assert.equal(await search.inputValue(),initial);
       await search.fill(meeting);
       await composer.locator('.tm-comment-custom').click();
       await composer.getByRole('button',{name:'Sửa địa điểm '+meeting,exact:true}).waitFor();
       console.log('PASS corrected an attached address before publication');
     }
     assert.equal((await a.call('posts/'+inspiration.id+'/comments')).items.length,0);
   }
   if(linkPlace){
     const picker=composer.locator('.tm-discussion-picker');
     const toggle=picker.locator('summary');
     const manual=picker.locator('.tm-comment-custom');
     const linked=picker.locator('button[aria-pressed]').filter({hasText:'Phố cổ Hội An'});
     await toggle.click();
     await picker.locator('input[type=search]').fill('pho co hoi an');
     await linked.waitFor();
     await manual.click();
     const chips=composer.locator('.tm-comment-chips .tm-chip');
     await chips.filter({hasText:'pho co hoi an'}).waitFor();
     assert.equal(await chips.count(),2);
     await toggle.click();
     await picker.locator('input[type=search]').fill('pho co hoi an');
     await picker.locator('.tm-comment-replace').click();
     await chips.filter({hasText:'Phố cổ Hội An'}).waitFor();
     assert.equal(await chips.count(),2);
     assert.equal((await a.call('posts/'+inspiration.id+'/comments')).items.length,0);
   }
   const submitted=nearby?a.page.waitForRequest(req=>req.method()==='POST'&&req.url().endsWith('/comments')):null;
   await submit.click();
   await a.page.locator(linkedComment?'.tm-reply .tm-post-locations':'.tm-reply-meeting').waitFor();
   if(submitted){
     const body=(await submitted).postDataJSON();
     assert.deepEqual(body.placeNames??[],linkedComment?[]:[meeting]);
     assert(!/15[.]87944|108[.]335|latitude|longitude/.test(JSON.stringify(body)));
     const replies=await b.call('posts/'+inspiration.id+'/comments');
     assert.equal(replies.items.length,1);
     assert.deepEqual(replies.items[0].placeNames??[],linkedComment?[]:[meeting]);
     if(nearHue){
       assert.deepEqual(body.placeIds,['thien-mu']);
       assert.deepEqual(replies.items[0].placeIds,['thien-mu']);
       assert(!/16[.]45|107[.]5|latitude|longitude|centre|Pagoda/.test(JSON.stringify([body,replies.items[0]])));
       assert.deepEqual(errors,[]);
       console.log('PASS near Hue comment, explicit selection, catalog ID only, second reader');
       throw endBaseline;
     }
     if(linkPlace||linkedComment){
       assert.deepEqual(body.placeIds,['hoi-an']);
       assert.deepEqual(replies.items[0].placeIds,['hoi-an']);
       console.log('PASS linked venue in comment, custom addresses',replies.items[0].placeNames?.length??0);
     }
   }
 }
 if(process.argv.includes('--meeting')){
   await a.page.goto('/'+chat);
   await a.page.getByRole('button',{name:'Gắn địa điểm',exact:true}).click();
   const sheet=a.page.locator('.tm-attachment-sheet');
   const addressInput=sheet.locator('input[type=search]');
   if(longAddress){
     assert.equal(meeting.length,120);
     await addressInput.focus();
     await a.page.keyboard.insertText(meeting+' phía đông');
     assert.equal(await addressInput.inputValue(),meeting+' phía đông');
     assert.equal(await sheet.locator('.tm-meeting-add').count(),0);
   }
   await addressInput.fill(meeting);
   if(venue)await sheet.locator('[data-meeting-venue]').filter({hasText:meeting}).click();
   else await sheet.locator('.tm-meeting-add').click();
   await a.page.locator('.tm-attachment-trigger').click();
   await a.page.locator(venue?'.tm-chat-content a[href="/places/hoi-an"]':'.tm-chat-content .tm-comment-map').waitFor();
 }
 const owner=await open(a),guest=b.page.locator('.tm-group-ideas');
 if(!fromComment)await open(b);
 if(process.argv.includes('--meeting')){
   const prior=venue?meeting:'Một bản nháp riêng';
   await guest.locator('input').fill(prior);
   await b.page.keyboard.press('Escape');
   const map=b.page.locator(venue?'.tm-chat-content a[href="/places/hoi-an"]':'.tm-chat-content .tm-comment-map');
   await map.waitFor();
   if(!venue)assert.equal(new URL(await map.getAttribute('href')).searchParams.get('query'),meeting);
   await guest.waitFor({state:'detached'});
   await b.page.waitForTimeout(400);
   if(venue){
     await map.locator('img').waitFor();
     await map.scrollIntoViewIfNeeded();
     await b.page.waitForTimeout(350);
     await b.page.screenshot({path:'.local/launch/v4-venue-'+(priorVenue?'before':'after')+'.png'});
     assert.equal(await b.page.locator('.tm-meeting-propose').count(),priorVenue?0:1);
     assert.equal((await b.call(trip+'/suggestions')).items.length,0);
     if(priorVenue){
       console.log('PASS venue baseline has no direct action');
       throw endBaseline;
     }
   }else await b.page.screenshot({path:'.local/launch/v4-idea-chat.png'});
   await b.page.locator('.tm-meeting-propose').click();
   const field=guest.locator('input').first();
   const review=async()=>{
     if(!venue){
       await field.waitFor();
       assert.equal(await field.inputValue(),meeting);
     }else{
       await guest.locator('form strong').filter({hasText:meeting}).waitFor();
       assert.equal(await field.count(),0);
     }
   };
   await review();
   if(venue){
     for(const width of [320,390]){
       await b.page.setViewportSize({width,height:width===320?568:844});
       const button=guest.locator('form button').first();
       await button.waitFor();
       await button.evaluate(async el=>{
         await Promise.allSettled(el.closest('dialog').getAnimations({subtree:true})
           .filter(a=>a.effect?.getComputedTiming().endTime<1000).map(a=>a.finished));
       });
       assert(await guest.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
       const box=await button.boundingBox();
       assert(box.x>=0&&box.x+box.width<=width&&box.height>=44,JSON.stringify({width,box}));
     }
   }else if(longAddress){
     await field.focus();
     await field.press('End');
     await b.page.keyboard.insertText(' phía đông');
     assert.equal(await field.inputValue(),meeting+' phía đông');
     assert(await guest.locator('form button').first().isDisabled());
     await field.press('Enter');
     assert.equal((await b.call(trip+'/suggestions')).items.length,0);
   }else await field.fill('Điểm chưa xác nhận');
   await b.page.keyboard.press('Escape');
   await b.page.locator('.tm-vote-open').click();
   await field.waitFor();
   assert.equal(await field.inputValue(),prior);
   await b.page.keyboard.press('Escape');
   await b.page.locator('.tm-meeting-propose').click();
   await review();
   assert.equal((await b.call(trip+'/suggestions')).items.length,0);
   await b.page.waitForTimeout(450);
   await b.page.screenshot({path:venue?'.local/launch/v4-venue-review.png':'.local/launch/v4-idea-review.png'});
 }else if(!fromComment)await guest.locator('input').fill(meeting);
 if(fromComment){
   await b.page.goto('/posts/'+inspiration.id);
   await b.page.locator('.tm-discussion-compose textarea').fill('Nháp chưa gửi');
   if(linkedComment){
     const link=b.page.locator('.tm-reply a[href="/places/hoi-an"]');
     await link.filter({hasText:meeting}).waitFor();
     await link.scrollIntoViewIfNeeded();
     await b.page.waitForTimeout(500);
     await b.page.screenshot({path:'.local/launch/v4-linked-comment-'+(priorLinked?'before':'after')+'.png'});
     const add=b.page.locator('.tm-reply').getByRole('button',{name:priorLinked?'Thêm '+meeting+' vào lịch':'Thêm vào lịch · '+meeting,exact:true});
     assert.equal(await add.count(),priorLinked?0:1);
     assert.equal((await b.call(trip+'/suggestions')).items.length,0);
     if(priorLinked){console.log('PASS prior comment requires navigation');throw endBaseline}
     await add.click();
   }else await b.page.locator('.tm-reply-meeting button').click();
   const picker=b.page.locator('dialog').filter({has:b.page.locator('a[href="/trips/new"]')}).last();
   assert.equal(await picker.locator('select').inputValue(),'');
   if(process.argv.includes('--create-from-comment')){
     const page=b.page;
     const button=name=>page.getByRole('button',{name,exact:true});
     await picker.locator('a[href="/trips/new"]').click();
     const first=page.locator('.tm-first-place');
     await first.getByText(meeting).waitFor();
     await page.locator('input[name=destination]').fill('Hội An');
     if(linkedComment)await page.locator('input[name=startDate]').fill('2027-02-10');
     else await page.getByLabel('Chưa chốt ngày').check();
     await button('Bỏ điểm').click();
     await button('Từ Đã lưu').click();
     await button('Tự lên lịch').click();
     await button('Hoàn tác').click();
     await first.getByText(meeting).waitFor();
     const created=page.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips'&&r.request().method()==='POST');
     await button('Tạo chuyến đi').click();
     const response=await created;
     assert.equal(response.status(),200);
     const payload=response.request().postDataJSON();
     assert.equal(payload.firstPlaceId,linkedComment?'hoi-an':undefined);
     assert.equal(payload.firstLocation,linkedComment?undefined:meeting);
     assert(!payload.postPlaces&&!JSON.stringify(payload).includes('Nháp chưa gửi'));
     const createdId=(await response.json()).id;
     await page.waitForURL('**/trips/'+createdId+'/planner');
     await page.locator('.tm-plan-row').getByText(meeting,{exact:true}).waitFor();
     const plan=await b.call('trips/'+createdId);
     assert.equal(plan.activities.length,1);
     const [stop]=plan.activities;
     assert.equal(stop.title,meeting);
     assert.equal(stop.date,linkedComment?'2027-02-10':null);
     if(!linkedComment)assert.equal(stop.dayIndex,1);
     await button('Quay lại bài viết').click();
     await page.waitForURL('**/posts/'+inspiration.id);
     assert.equal(await page.locator('.tm-discussion-compose textarea').inputValue(),'Nháp chưa gửi');
     assert.equal((await b.call(trip+'/suggestions')).items.length,0);
     assert.deepEqual(errors,[]);
     console.log('PASS new trip from comment, undo, first day, return to draft',linkedComment?'catalog':'manual');
     throw endBaseline;
   }
   await picker.locator('select').selectOption(id);
   if(linkedComment){
     const revoke=process.argv.includes('--withdraw-linked');
     await picker.getByText(/không kèm bình luận/).waitFor();
     await changeVisibility(b.page,true,false);
     await picker.waitFor({state:'detached'});
     assert.equal(await b.page.locator('.tm-reply').count(),0);
     if(revoke)await b.call('posts/'+inspiration.id,undefined,'DELETE');
     const read=b.page.waitForResponse(r=>new URL(r.url()).pathname==='/v1/posts/'+inspiration.id);
     await changeVisibility(b.page,false,false);
     assert.equal((await read).status(),revoke?404:200);
     if(revoke){
       await b.page.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();
       assert.equal(await picker.count(),0);
       assert.equal(await b.page.locator('.tm-reply').count(),0);
       assert.equal((await b.call(trip+'/suggestions')).items.length,0);
       assert.deepEqual(errors,[]);
       console.log('PASS withdrawn post cannot restore venue or create a proposal');
       throw endBaseline;
     }
     await picker.getByText(/không kèm bình luận/).waitFor();
     assert.equal(await picker.locator('select').inputValue(),id);
     assert.equal(await picker.locator('a[target=_blank]').count(),0);
     console.log('PASS linked venue and selection reauthorized after tab change');
   }
   assert.equal((await b.call(trip+'/suggestions')).items.length,0);
 }
 const start=Date.now();
 if(fromComment)await b.page.getByRole('button',{name:'Gửi đề xuất',exact:true}).click();
 else await guest.locator('form button').click();
 await owner.locator('.tm-ballot').waitFor();
 console.log('suggest to owner',Date.now()-start);
 if(fromComment){
   await b.page.waitForURL('**/planner?ideas=1');
   const suggestions=(await b.call(trip+'/suggestions')).items;
   assert.equal(suggestions.length,1);
   assert.equal(suggestions[0].title,meeting);
   if(process.argv.includes('--verify-ballot')){
     const target=b.page.locator('.tm-proposal-list [aria-current=location]');
     await target.waitFor();
     assert.equal(await target.locator('span').first().innerText(),meeting);
     assert.equal(await target.locator('.tm-ballot').getAttribute('aria-pressed'),'false');
     const navigation=await b.page.evaluate(()=>history.state.usr);
     assert.equal(navigation.proposalId,suggestions[0].id);
     assert(!JSON.stringify(navigation).includes(meeting));
     assert.equal(suggestions[0].votes,0);
     console.log('PASS confirmed proposal ID matches the pending ballot, no auto-vote');
   }
   assert(!JSON.stringify(suggestions).includes('Hẹn gặp'));
   assert(!JSON.stringify(suggestions).includes(a.handle));
   await b.page.goBack();
   await b.page.locator(linkedComment?'.tm-reply .tm-post-locations':'.tm-reply-meeting').waitFor();
   assert.equal(await b.page.locator('.tm-discussion-compose textarea').inputValue(),'Nháp chưa gửi');
   await open(b);
   console.log('PASS comment to companion proposal and back with intact reply draft');
 }
 if(process.argv.includes('--meeting')){
   await guest.locator('.tm-ballot').waitFor();
   await b.page.keyboard.press('Escape');
   await b.page.locator('.tm-vote-open').click();
   await guest.locator('input').first().waitFor();
   assert.equal(await guest.locator('input').first().inputValue(),venue?meeting:'Một bản nháp riêng');
   if(venue)assert(await guest.locator('form button').first().isEnabled());
   await b.page.keyboard.press('Escape');
   await b.page.locator('.tm-meeting-propose').click();
   await guest.locator('.tm-ballot').waitFor();
   assert(await guest.locator('form button').first().isDisabled());
   assert.equal((await b.call(trip+'/suggestions')).items.length,1);
   if(venue)assert.equal((await b.call(trip+'/suggestions')).items[0].placeId,'hoi-an');
   console.log('PASS meeting point, review, prior draft and pending duplicate');
 }
 assert.equal(await guest.locator('details').count(),0);
 await owner.locator('summary').click();
 await owner.locator('[name=day]').fill('2');
 await owner.locator('[name=time]').fill('18:30');
 for(const count of [1,0,1]){
   const clock=Date.now();
   await guest.locator('.tm-ballot').click();
   try{
     await owner.locator('.tm-ballot').filter({hasText:'· '+count}).waitFor();
   }catch(error){
     const snapshot=async box=>({
       panel:await box.count(),alert:await box.locator('[role=alert]').count(),
       ballot:await box.locator('.tm-ballot').count(),retry:await box.getByText('Tải lại',{exact:true}).count(),
     });
     console.log('ballot timeout',count,(await a.call(trip+'/suggestions')).items[0]?.votes,await snapshot(owner),await snapshot(guest));
     throw error;
   }
   console.log('ballot',count,Date.now()-clock);
   assert.equal(await owner.locator('[name=time]').inputValue(),'18:30');
 }
 if(process.argv.includes('--move-departure')){
   // Simulate another device editing the trip while the owner's panel stays open.
   const prior=await a.call(trip);
   const dates=async(startDate,endDate,baseRevision)=>a.call(trip+'/apply',{
     action:'dates',startDate,endDate,baseRevision,operationId:key(),
   });
   const shorter=await dates(day(6),day(6),prior.trip.revision);
   const accept=owner.locator('details button[type=submit]');
   await owner.locator('[name=day][max="1"]').waitFor();
   assert(await accept.isDisabled());
   assert.equal(await owner.locator('[name=time]').inputValue(),'18:30');
   assert.equal(await owner.locator('details button[type=button]').count(),0);
   await dates(day(6),day(10),shorter.revision);
   const useNew=owner.getByRole('button',{name:'Dùng lịch mới',exact:true});
   await useNew.waitFor();
   assert(await accept.isDisabled());
   assert.equal(await owner.locator('[name=day]').inputValue(),'2');
   assert.equal((await b.call(trip)).activities.length,0);
   if(dateReview){
     const prior=process.argv.includes('--prior');
     const page=a.page;
     const width=process.argv.includes('--small')?320:390;
     await page.setViewportSize({width,height:width===320?568:844});
     await useNew.scrollIntoViewIfNeeded();
     await page.waitForTimeout(400);
     const writes=[];
     page.on('request',r=>{if(r.url().endsWith('/apply'))writes.push(r.postDataJSON().action)});
     const box=await useNew.boundingBox();
     const x=Math.round(box.x+box.width-34),y=Math.round(box.y+box.height/2);
     const hit=()=>page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.textContent??'outside',[x,y]);
     assert.equal(await hit(),'Dùng lịch mới');
     await page.touchscreen.tap(x,y);
     await page.waitForTimeout(130);
     const target=await hit();
     await page.touchscreen.tap(x,y);
     await page.waitForTimeout(550);
     console.log('Review target',engine.name(),width,target,writes);
     assert.equal((await b.call(trip)).activities.length,0);
     assert.deepEqual(writes,[]);
     const dayInput=owner.locator('[name=day]');
     await dayInput.press('Enter');
     if(prior)await guest.locator('a[href*="stop="]').filter({hasText:'18:30'}).waitFor();
     else await page.waitForTimeout(600);
     const result=await b.call(trip);
     console.log('PASS day Enter',engine.name(),width,writes,result.activities.length);
     if(engine===chromium&&width===390)await page.screenshot({path:'.local/launch/v4-date-review-'+(prior?'before':'after')+'.png'});
     assert.equal(result.activities.length,Number(prior));
     assert.deepEqual(writes,prior?['accept-suggestion']:[]);
     if(prior)throw endBaseline;
     const status=owner.locator('details [role=status]');
     assert(await status.evaluate(el=>document.activeElement===el));
     const time=owner.locator('[name=time]');
     await time.press('Enter');
     assert(await status.evaluate(el=>document.activeElement===el));
     await page.keyboard.press('Tab');
     assert(await accept.evaluate(el=>document.activeElement===el));
     assert.equal(await dayInput.inputValue(),'2');
     assert.equal(await time.inputValue(),'18:30');
     assert.deepEqual(writes,[]);
   }else await useNew.click();
   assert(await accept.isEnabled());
   assert.equal((await b.call(trip)).activities.length,0);
   if(dateReview)await a.page.keyboard.press('Enter');
   else await accept.click();
   await guest.locator('a[href*="stop="]').filter({hasText:'18:30'}).waitFor();
   const result=await b.call(trip);
   assert.equal(result.activities.length,1);
   assert.equal(result.activities[0].date,day(7));
   assert.equal(result.activities[0].time,'18:30');
   console.log('PASS changed trip dates in open ballot, shortened trip, explicit choice, one stop');
   throw endBaseline;
 }
 await owner.locator('details button').click();
 await guest.locator('a[href*="stop="]').filter({hasText:'18:30'}).waitFor();
 const plan=await b.call(trip);
 assert.equal(plan.activities.length,1);
 const stop=plan.activities[0];
 assert.equal(stop.date,day(0));
 if(venue){assert.equal(stop.placeId,'hoi-an');assert.equal(stop.title,meeting);assert(!stop.location)}
 else if(fromComment||process.argv.includes('--meeting'))assert.equal(stop.location,meeting);
 if(longAddress){
   assert.equal(stop.title,meeting);
   assert.equal(stop.location,meeting);
   console.log('PASS address length',meeting.length,'in title and location, overflow prevented in both forms');
 }
 if(scheduled){
   const reopen=async()=>{
     await b.page.keyboard.press('Escape');
     await guest.waitFor({state:'detached'});
     await b.page.locator('.tm-meeting-propose').click();
     await guest.locator('a[href$="?stop='+stop.id+'"]').filter({hasText:'18:30'}).first().waitFor();
     await b.page.waitForTimeout(430);
   };
   await reopen();
   const send=guest.getByRole('button',{name:'Gửi đề xuất',exact:true});
   await b.page.screenshot({path:'.local/launch/v4-scheduled-'+(venue?'venue':'custom')+'-'+(priorScheduled?'before':'after')+'.png'});
   if(priorScheduled){
     assert(await send.isEnabled());
     console.log('PASS venue baseline offers another submission after acceptance');
     throw endBaseline;
   }
   assert.equal(await send.count(),0);
   const repeat=guest.getByRole('button',{name:'Đề xuất ghé thêm lần nữa'});
   await repeat.click();
   assert(await send.isEnabled());
   if(!venue)assert.equal(await guest.locator('form input').inputValue(),meeting);
   await reopen();
   assert.equal(await send.count(),0);
   const link=guest.locator('a[href$="?stop='+stop.id+'"]');
   assert.equal(await link.count(),1);
   await link.click();
   await b.page.waitForURL('**/planner?stop='+stop.id);
   const node=b.page.locator('.tm-plan-node').filter({hasText:meeting});
   await node.getByText('18:30',{exact:true}).waitFor();
   await b.page.goBack();
   await b.page.locator('.tm-meeting-propose').click();
   await repeat.waitFor();
   assert.equal((await b.call(trip+'/suggestions')).items.length,1);
   console.log('PASS venue schedule, intentional repeat, Back and no duplicate');
 }
 const expense={operationId:key(),baseRevision:plan.trip.revision,originalAmount:49000,currency:'VND',category:'Ăn uống',
   visibility:'private',note:'private-meal',splitWith:[]};
 const paid=await b.call(trip+'/expenses',expense);
 assert.deepEqual(await b.call(trip+'/expenses',expense),paid);
 await a.call(trip+'/expenses',{...expense,operationId:key()},'POST',409);
 const revision=(await a.call(trip)).trip.revision;
 await a.call(trip+'/expenses',{...expense,operationId:key(),baseRevision:revision,visibility:'shared',note:'shared-meal',currency:'USD',originalAmount:12.50});
 const totals=await b.call(trip+'/expenses/overview');
 assert.deepEqual(totals.privateActual,{VND:49000});
 assert.deepEqual(totals.sharedActual,{USD:1250});
 assert.deepEqual((await a.call(trip+'/expenses/overview')).privateActual,{});
 if(process.argv.includes('--capture-custom')){
   assert(fromComment);
   const camera=await b.page.context().newPage();
   const writes=[];
   camera.on('request',request=>{
     const {pathname}=new URL(request.url());
     if(pathname.startsWith('/v1/') && !['GET','HEAD','OPTIONS'].includes(request.method())){
       writes.push([request.method(),pathname]);
     }
   });
   try{
     await camera.goto('/today');
     await camera.locator('.tm-next-stop h2').filter({hasText:stop.title}).waitFor();
     if(!stop.placeId){
       const map=new URL(await camera.locator('.tm-next-stop a[href*="/maps/"]').getAttribute('href'));
       assert.equal(map.pathname,'/maps/search/');
       assert.equal(map.searchParams.get('query'),meeting);
       console.log('PASS Today map search retains the exact comment address');
     }
     await camera.locator('.tm-capture input').setInputFiles({name:'qa.png',mimeType:'image/png',buffer:await camera.screenshot()});
     const hint=camera.locator('button.tm-trip-hint').filter({hasText:meeting});
     await hint.waitFor({timeout:10000});
     const address=camera.locator('.tm-location-field input');
     assert.equal(await address.count(),0);
     await hint.click();
     assert.equal(await address.inputValue(),meeting);
     await address.press('Enter');
     assert.equal(await address.inputValue(),meeting);
     await camera.getByRole('button',{name:'Xóa địa chỉ',exact:true}).click();
     assert.equal(await address.inputValue(),'');
     await hint.waitFor();
     // The live chat listener keeps the page busy. Observe our API through
     // editor dismissal instead of waiting for unrelated sockets to close.
     await camera.keyboard.press('Escape');
     await camera.locator('.tm-dialog-composer').getByRole('button',{name:'Bỏ bản nháp',exact:true}).click({timeout:5000});
     await camera.locator('.tm-dialog-composer').waitFor({state:'detached',timeout:4000});
     await camera.waitForURL('**/today');
     assert.deepEqual(writes,[]);
     console.log('PASS comment through ballot and itinerary to optional camera hint without publication');
   }finally{await camera.close()}
 }
 const today=await b.page.context().newPage();
 const trace=observeJourney(today,'http://127.0.0.1:4389');
 trace.enter('check-in');
 const operations=[], receipts=[];
 let receiptReads=0, reminderWrites=0;
 today.on('request',req=>{
   if(req.url().includes('/v1/operations/')){receiptReads++;receipts.push(new URL(req.url()).pathname.split('/').pop())}
   if(req.url().endsWith('/apply') && req.postDataJSON()?.action==='reminder'){reminderWrites++;operations.push(req.postDataJSON().operationId)}
 });
 await today.goto('/today');
 await today.locator('.tm-next-stop h2').filter({hasText:stop.title}).waitFor();
 await today.locator('.tm-today-links').getByText(/12[.,]50/).waitFor();
 assert(!await today.locator('.tm-today-links').getByText(/49[.,]000/).count());
 await today.locator('.tm-on-route .tm-primary').click();
 await today.locator('.tm-checkin-receipt').waitFor();
 const reminder=today.locator('.tm-reminders input:not([type=checkbox])');
 await reminder.fill('Mang áo mưa');
 await today.locator('.tm-today-links a[href$="/expenses"]').click();
 await today.getByText('shared-meal').first().waitFor();
 await today.goBack();
 await reminder.waitFor();
 console.log('check-in receipt reads',receiptReads,'reminder retained on Back',await reminder.inputValue()==='Mang áo mưa');
 if(!process.argv.includes('--before')){
   assert.equal(receiptReads,0);
   assert.equal(await reminder.inputValue(),'Mang áo mưa');
   trace.enter('reminder');
   interruptReminder=true;
   await reminder.press('Enter');
   await today.locator('.tm-reminders [role=alert]').waitFor();
   await reminder.press('Enter');
   await today.locator('.tm-reminders label').filter({hasText:'Mang áo mưa'}).waitFor();
   assert.equal(receiptReads,1);
   assert.equal(reminderWrites,missingReceipt?2:1);
   assert(operations.every(id=>id && id===receipts[0]));
   assert.equal(await today.locator('.tm-reminders label').filter({hasText:'Mang áo mưa'}).count(),1);
   await reminder.fill('Mang áo mưa');
 }else await reminder.fill('Mang áo mưa');
 trace.enter('ledger');
 const ledger=await b.page.context().newPage();
 await ledger.goto('/'+trip+'/expenses');
 await ledger.getByText('shared-meal').first().waitFor();
 for(const p of [today,ledger]){
   await changeVisibility(p,true,true);
   const stillVisible=await p.locator('.tm-screen-body:visible').count();
   console.log('foreground content during suspension',stillVisible);
   if(!process.argv.includes('--before'))assert.equal(stillVisible,0);
   await changeVisibility(p,false,true);
 }
 await reminder.waitFor();
 assert.equal(await reminder.inputValue(),'Mang áo mưa');
 await ledger.getByText('shared-meal').first().waitFor();
 assert((await b.call('memories?tripId='+id)).items.length);
 const bytes=await readFile('apps/web/public/assets/catalog/hoi-an-thumb.webp');
 const original=globalThis.fetch;
 process.env.TRIPMATE_MEDIA_SUPABASE_URL='https://storage.example.test';
 process.env.TRIPMATE_MEDIA_SUPABASE_KEY='fixture';
 delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
 globalThis.fetch=async(input,options)=>{
   if(new URL(String(input)).hostname!=='storage.example.test')return original(input,options);
   if(options.method==='POST')return Response.json({url:'/object/upload/sign/test?token=synthetic'});
   return new Response(bytes,{headers:{'content-type':'image/webp'}});
 };
 try{
   if(process.argv.includes('--memory-edit')){
     const {memoryEdits}=await import('./check-memory-edits.mjs');
     await memoryEdits({actor:b,other:a,trip,id,db:admin.db});
   }
   const operationId=key();
   const ticket=await b.call('media/upload-intent',{scope:'post',targetId:operationId,index:0,bytes:bytes.length,
     mime:'image/webp',sha256:createHash('sha256').update(bytes).digest('hex')});
   const photo=await b.call('community',{operationId,kind:'photo',body:'private-album',visibility:'private',albumTripId:id,
     mediaIds:[ticket.id],placeIds:[],guideId:null});
   await a.call('posts/'+photo.id,undefined,'GET',404);
   assert((await b.call('community?albumTripId='+id)).items.some(row=>row.id===photo.id));
 }finally{globalThis.fetch=original}
 const preview=await a.call(trip+'/share/preview?schedule=1');
 assert.equal(preview.itinerary[1].stops[0].title,stop.title);
 assert(!/private-album|private-meal|shared-meal/.test(JSON.stringify(preview)));
 const publish={operationId:key(),baseRevision:preview.revision,includeSchedule:true,visibility:'members',
   tips:'Đi bộ từ phố cổ',summary:'Đi dọc sông Hoài lúc lên đèn'};
 const guide=nearby||venue?await a.call(trip+'/share/guide',publish):await a.call('guides',{operationId:key(),title:'Đèn lồng bên sông',destination:'Hội An',visibility:'members',
   tips:'Đi bộ từ phố cổ',summary:'Đi dọc sông Hoài lúc lên đèn',itinerary:[{label:'Buổi tối',placeIds:[],stops:preview.itinerary[1].stops}]});
 if(nearby||venue){
   assert.deepEqual(await a.call(trip+'/share/guide',publish),guide);
   const published=await b.call('guides/'+guide.id);
   assert.equal(published.itinerary.length,5);
   assert.equal(published.itinerary[1].stops[0].title,meeting);
   if(venue)assert.deepEqual(published.itinerary[1].placeIds,['hoi-an']);
   assert(!/15[.]87944|108[.]335|private-album|private-meal|shared-meal|Mang áo mưa|Hẹn gặp/.test(JSON.stringify(published)));
 }
 const copy={operationId:key(),guideId:guide.id,version:1,startDate:day(7)};
 const fork=await b.call('trips/copy',copy);
 assert.deepEqual(await b.call('trips/copy',copy),fork);
 await a.call('guides/'+guide.id,undefined,'DELETE');
 const solo=await b.call('trips/'+fork.id);
 assert.equal(solo.activities[0].title,stop.title);
 assert.equal(solo.activities[0].time,'18:30');
 assert.equal(solo.trip.source.author,a.handle);
 if(nearby||venue){
   if(venue)assert.equal(solo.activities[0].placeId,'hoi-an');
   assert.equal(solo.activities.length,1);
   assert.equal(solo.activities[0].date,day(8));
   assert.equal(solo.trip.endDate,day(11));
   console.log('PASS',linkedComment?'venue from comment':venue?'venue from chat':'edited nearby label from comment','vote, five-day guide and independent day-two copy');
 }
 console.log('PASS post, follow, share, private album, check-in, two currencies, conflict, preview, independent copy');
 trace.enter('downgrade');
 const decisionState=()=>b.page.evaluate(()=>({
   hidden:document.hidden,dialog:!!document.querySelector('.tm-group-ideas'),
   alert:!!document.querySelector('.tm-group-ideas [role=alert]'),
   trigger:!!document.querySelector('.tm-vote-open'),
   planner:!!document.querySelector('.tm-group-ideas a[href$="/planner"]'),
   ballot:!!document.querySelector('.tm-group-ideas .tm-ballot'),
 }));
 if(compiled){
   assert(a.signals()>0&&b.signals()>0);
   console.log('PASS deferred Firestore loaded in both sessions');
 }
 console.log('decision before downgrade',await decisionState());
 b.page.on('response',res=>{
   const path=new URL(res.url()).pathname;
   if(path==='/v1/'+trip||path==='/v1/'+trip+'/suggestions')console.log('decision read',path.endsWith('suggestions')?'suggestions':'trip',res.status());
 });
 await a.call(trip+'/members/'+b.uid,{role:'VIEWER'},'PUT');
 await guest.locator('form').waitFor({state:'detached'});
 await b.page.waitForTimeout(650);
 console.log('original content after downgrade',await today.locator('.tm-today-links a[href*="'+id+'"]').count(),await ledger.getByText('shared-meal').first().isVisible());
 if(!process.argv.includes('--before')){
   await today.locator('.tm-today-links a[href*="'+id+'"]').first().waitFor({state:'detached',timeout:3000});
   await today.locator('.tm-today-links a[href*="'+fork.id+'"]').first().waitFor();
   assert.equal(await reminder.inputValue(),'');
   await ledger.getByText('shared-meal').first().waitFor({state:'detached',timeout:3000});
 }
 await ledger.close();
 await today.close();
 console.log('decision after downgrade',await decisionState());
 await guest.locator('a[href$="/planner"]').waitFor();
 assert.equal(await guest.locator('a[href*="stop="]').count(),0);
 await a.call(trip+'/members/'+b.uid,{role:'COMPANION'},'PUT');
 await b.page.keyboard.press('Escape');
 await guest.waitFor({state:'detached'});
 await b.page.locator(scheduled?'.tm-meeting-propose':'.tm-vote-open').click();
 await guest.locator('a[href*="stop="]').waitFor();
 if(process.argv.includes('--replan')){
   const baseRevision=(await a.call(trip)).trip.revision;
   const edit={action:'save-stop',operationId:key(),baseRevision,stopId:stop.id,
     fields:{title:'Đi bộ cuối phố',placeId:venue?stop.placeId:null,location:stop.location,date:day(1),dayIndex:null,time:'07:45',sharedNote:''},
     privateNote:'not-in-chat'};
   const changed=await a.call(trip+'/apply',edit);
   await guest.getByText('Đi bộ cuối phố',{exact:true}).waitFor();
   await guest.locator('a[href*="stop="]').filter({hasText:'07:45'}).waitFor();
   assert(!await guest.getByText(edit.privateNote).count());
   let revision=changed.revision;
   if(scheduled){
     assert.equal(await guest.locator('form').count(),0);
     const unscheduled=await a.call(trip+'/apply',{...edit,operationId:key(),baseRevision:revision,
       fields:{...edit.fields,date:null,time:null}});
     revision=unscheduled.revision;
     await guest.locator('a[href$="stop='+stop.id+'&ideas=1"]').click();
     await b.page.locator('.tm-plan-ideas[data-open=true]').getByText('Đi bộ cuối phố',{exact:true}).waitFor();
     await b.page.goBack();
     await b.page.locator('.tm-meeting-propose').click();
     await guest.locator('a[href$="stop='+stop.id+'&ideas=1"]').waitFor();
   }
   await a.call(trip+'/apply',{action:'remove-stop',operationId:key(),baseRevision:revision,stopId:stop.id});
   await guest.locator('a[href*="stop="]').waitFor({state:'detached'});
   await b.page.screenshot({path:'.local/launch/replan-'+(process.argv.includes('--prior')?'before':'after')+'.png'});
   if(scheduled){
     await guest.getByRole('button',{name:'Gửi đề xuất'}).waitFor();
     assert.equal(await guest.getByText('Đã có trong chuyến').count(),0);
     console.log('PASS updated schedule, idea drawer and removed stop');
   }
   console.log('removed status',await guest.locator('section div').first().innerText());
   if(!process.argv.includes('--prior'))await guest.getByText('Đã gỡ khỏi lịch trình',{exact:true}).waitFor();
 }
 const revokedAt=Date.now();
 await a.call(trip+'/members/'+b.uid,{role:null},'PUT');
 await guest.locator('a[href$="/planner"]').waitFor({state:'detached'});
 console.log('withdrawal to removal',Date.now()-revokedAt);
 await guest.locator('[role=alert]').waitFor();
 assert.equal(await guest.locator('form').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS concurrent sessions, vote withdrawal, preserved time, schedule, grant revocation');
 }
}catch(error){if(error!==endBaseline)throw error}
finally{await browser.close();await server.close();await tabs?.close()}
