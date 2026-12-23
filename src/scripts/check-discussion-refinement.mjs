import {denyBeforeTyping,openTestMap,proximity,huePlaces,checkProximity,installNearbyProbe,checkNearby,refineTown,coarseVenues,meetingAddress} from './check-nearby-search.mjs';
const keepText=process.argv.includes('--keep-text');
const partialTown=process.argv.includes('--partial-town');
const aliasTown=partialTown||process.argv.includes('--alias-town');
const coarse=process.argv.includes('--coarse-area');
const typedTown=coarse||aliasTown||keepText||process.argv.includes('--typed-town');
const refine=typedTown||process.argv.includes('--refine-town');
const pinKeys=process.argv.includes('--pin-keys');
const nearby=pinKeys||proximity||refine||process.argv.includes('--nearby');
import {execFileSync} from 'node:child_process';
import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
import {keyboardPlugin,simulateViewport} from './simulate-viewport.mjs';
import {checkScheduleKeyboard} from './check-schedule-keyboard.mjs';
const scheduleKeyboard=process.argv.includes('--schedule-keyboard');
const enterCalendar=process.argv.includes('--enter-calendar');
const redate=enterCalendar||scheduleKeyboard||process.argv.includes('--redate');
const clearTime=process.argv.includes('--clear-time');
const conflict=redate||clearTime||process.argv.includes('--plan-conflict');
const downgrade=conflict&&process.argv.includes('--downgrade');
const namesakes=process.argv.includes('--namesakes');
const sameTrips=process.argv.includes('--same-trips');
const nativeMap=process.argv.includes('--native-map');
const mapRetry=process.argv.includes('--map-retry');
const mapPages=process.argv.includes('--map-pages');
const mapReturn=mapPages||mapRetry||nativeMap||process.argv.includes('--map-return');
const expiredVote=process.argv.includes('--vote-expired');
const lostVote=expiredVote||process.argv.includes('--vote-denied');
const lostBallot=process.argv.includes('--ballot-denied');
const editBallot=process.argv.includes('--ballot-edit');
const ballotEntry=lostVote||lostBallot||editBallot||process.argv.includes('--ballot-entry');
const newTrip=process.argv.includes('--new-trip');
const plan=newTrip||ballotEntry||mapReturn||sameTrips||conflict||process.argv.includes('--plan-comment');
const intent=process.argv.includes('--intent');
const lateTown=process.argv.includes('--late-town');
const pressing=lateTown||process.argv.includes('--press-address');
const pressArea=pressing&&process.argv.includes('--press-area');
const dragAway=pressing&&process.argv.includes('--drag-away');
const finger=process.argv.includes('--gps-touch')||pressing&&process.argv.includes('--finger');
const pinPress=process.argv.includes('--pin-press');
const demand=pinPress||pressing||intent||process.argv.includes('--catalog-demand');
const slow=demand||process.argv.includes('--late-catalog');
const sourcePlace=process.argv.includes('--source-place');
const priorHeader=sourcePlace&&process.argv.includes('--prior-header');
const delaySource=sourcePlace&&process.argv.includes('--delay-source');
import {checkLongAddress} from './check-long-address.mjs';
const longAddress=process.argv.includes('--long-address');
const photoPin=process.argv.includes('--photo-pin');
const resumePin=photoPin||longAddress||process.argv.includes('--resume-pin');
const editVenue=resumePin||process.argv.includes('--edit-venue');
const editPlace=editVenue||process.argv.includes('--edit-place');
const custom=nearby||namesakes||sourcePlace||editPlace||slow||plan||process.argv.includes('--custom-place');
const typingPicker=process.argv.includes('--picker-keyboard');
const restoring=process.argv.includes('--slow-restore');
const recover=restoring||process.argv.includes('--recover-place');
const tagged=recover||custom||typingPicker||process.argv.includes('--tagged');
const multiline=tagged||process.argv.includes('--multiline');
const keyboard=multiline||process.argv.includes('--keyboard');
const baseline=enterCalendar?'1d9bb44':process.argv.includes('--gps-area')?'86e750c':process.argv.includes('--gps-double')?'8ff385e':process.argv.includes('--gps-range')?'9641d6b':photoPin?'2d6dd89':pinKeys?'f13bd54':pinPress?'85da3d1':proximity?'335ae69':lostVote?'c4cc528':ballotEntry?'f530825':longAddress?'79fde76':scheduleKeyboard?'600e915':redate||clearTime?'a9a10d6':resumePin?'83a26d9':editVenue?'73e50a9':partialTown?'c1f22a4':aliasTown?'9c712f3':mapPages?'5526f6c':mapReturn?'3fcca81':lateTown?'ad177f5':typedTown?'07adf1e':refine?'c07fc5b':pressing?'d7dd192':namesakes?'4a71747':sameTrips?'12c1c08':intent?'ed39f3f':restoring||demand?'b0fd616':conflict?'94a5c9f':sourcePlace?'58d3e45':editPlace?'793baba':slow?'5f5c6ad':plan?'22b46ad':custom?'d4a8d85':typingPicker?'be15ca2':tagged?'a08367f':multiline?'e4739a4':'3d7e18d';
const plugins=keyboard?[keyboardPlugin(priorHeader?'before':variant,baseline)]:[];
if(restoring&&variant==='before')plugins.push({
  name:'restore-before',enforce:'pre',
  load(id){
    if(id.endsWith('/src/lib/api.ts'))return execFileSync('git',['show','b0fd616:src/apps/web/src/lib/api.ts'],{encoding:'utf8'});
  }
});
if(typingPicker&&variant==='before')plugins.push({
  name:'picker-before',enforce:'pre',
  load(id){
    const file='src/components/tripmate/ActionMenu.tsx';
    if(id.endsWith('/'+file))return execFileSync('git',['show','be15ca2:src/apps/web/'+file],{encoding:'utf8'});
  }
});
if(custom&&variant==='before')plugins.push({
  name:'custom-before',enforce:'pre',
  load(id){
   if(photoPin&&id.endsWith('/components/tripmate/ActionMenu.tsx'))return execFileSync('git',['show',baseline+':src/apps/web/src/components/tripmate/ActionMenu.tsx'],{encoding:'utf8'});
   if(pinKeys){
     if(id.endsWith('/components/tripmate/ActionMenu.tsx'))return execFileSync('git',['show',baseline+':src/apps/web/src/components/tripmate/ActionMenu.tsx'],{encoding:'utf8'});
     return;
   }
   if(proximity||pinPress){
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
       if(src==='lib/vietnam.ts')return execFileSync('git',['show','a44398f:src/apps/web/src/'+src],{encoding:'utf8'});
       return;
     }
     if(['features/Community.tsx','features/Connections.tsx','features/LocationHint.tsx','features/useMeetingSearch.ts','lib/vietnam.ts'].includes(src))
       return execFileSync('git',['show',baseline+':src/apps/web/src/'+src],{encoding:'utf8'});
     return;
   }
    if(newTrip){
      const file=id.split('/apps/web/src/')[1];
      if(['features/Trips.tsx','journal.css','journeys.css'].includes(file))return execFileSync('git',['show','bda9e0e:src/apps/web/src/'+file],{encoding:'utf8'});
      return;
    }
    if(ballotEntry){
      const file=id.split('/apps/web/src/')[1];
      if(['features/AddPlaceToTrip.tsx','features/Planner.tsx'].includes(file))
        return execFileSync('git',['show',baseline+':src/apps/web/src/'+file],{encoding:'utf8'});
      return;
    }
    if(scheduleKeyboard&&id.endsWith('/lib/useViewportSpace.ts'))
      return execFileSync('git',['show',baseline+':src/apps/web/src/lib/useViewportSpace.ts'],{encoding:'utf8'});
    if(redate||clearTime){
      if(id.endsWith('/features/AddPlaceToTrip.tsx'))
        return execFileSync('git',['show',baseline+':src/apps/web/src/features/AddPlaceToTrip.tsx'],{encoding:'utf8'});
      return;
    }
    if(editVenue){
      if(id.endsWith('/features/Community.tsx'))
        return execFileSync('git',['show',baseline+':src/apps/web/src/features/Community.tsx'],{encoding:'utf8'});
      return;
    }
    if(coarse){
     if(id.endsWith('/components/tripmate/DestinationMatches.tsx')){
       return execFileSync('git',['show','65495cf:src/apps/web/src/components/tripmate/DestinationMatches.tsx'],{encoding:'utf8'});
     }
     return;
   }
   if(aliasTown){
      const file=id.split('/apps/web/src/')[1];
      if(['lib/vietnam.ts','features/useMeetingSearch.ts'].includes(file))
        return execFileSync('git',['show',baseline+':src/apps/web/src/'+file],{encoding:'utf8'});
      return;
    }
    if(mapReturn){
      const file=id.split('/apps/web/src/features/')[1];
      if(['Community.tsx','AddPlaceToTrip.tsx'].includes(file))
        return execFileSync('git',['show',baseline+':src/apps/web/src/features/'+file],{encoding:'utf8'});
      return;
    }
    if((refine&&id.endsWith('/features/Community.tsx'))||(!refine&&id.endsWith('/features/useMeetingSearch.ts'))){
      return execFileSync('git',['show','ad177f5:src/apps/web/src/features/'+id.split('/').at(-1)],{encoding:'utf8'});
    }
    if(!lateTown&&id.endsWith('/components/tripmate/DestinationMatches.tsx'))return execFileSync('git',['show','07adf1e:src/apps/web/src/components/tripmate/DestinationMatches.tsx'],{encoding:'utf8'});
    const file=refine?'src/features/useMeetingSearch.ts':conflict||sameTrips?'src/features/AddPlaceToTrip.tsx':'src/features/Community.tsx';
    if(id.endsWith('/'+file))return execFileSync('git',['show',baseline+':src/apps/web/'+file],{encoding:'utf8'});
  }
});
const port=mapRetry?4194:finger?4195:demand?4196:sourcePlace?4197:4198;
const srv=await createServer({cacheDir:mapRetry?'node_modules/.vite-map-retry':finger?'node_modules/.vite-discussion-touch':demand?'node_modules/.vite-discussion-demand':sourcePlace?'node_modules/.vite-discussion-source':'node_modules/.vite-discussion',plugins,root:'apps/web',server:{host:'127.0.0.1',port,strictPort:true,hmr:false,proxy:{'/v1':{bypass:()=>false}}}});
async function run(engine,theme){
const out=(newTrip?'.local/launch/v4-first-stop':ballotEntry?'.local/launch/v4-ballot-entry':redate||clearTime?'.local/launch/v4-redate':resumePin?'.local/launch/v4-resume-pin':editVenue?'.local/launch/v4-edit-venue':mapPages?'.local/launch/v4-map-pages'+(nativeMap?'-native':''):mapRetry?'.local/launch/v4-map-retry':mapReturn?'.local/launch/v4-map-return'+(nativeMap?'-native':''):typedTown?'.local/launch/v4-typed-town':refine?'.local/launch/v4-refine-town':pressing?'.local/launch/v4-press-address'+(lateTown?'-town':'')+(pressArea?'-area':'')+(finger?'-finger':'')+(dragAway?'-drag':''):namesakes?'.local/launch/v4-namesakes':sameTrips?'.local/launch/v4-same-trips':process.argv.includes('--local')?'.local/launch/v4-picker-'+(typingPicker?'keyboard':'tagged'):intent?'.local/launch/v4-intent':demand?'.local/launch/v4-catalog-demand':conflict?'.local/launch/v4-plan-conflict'+(downgrade?'-role':''):priorHeader?'.local/launch/v4-prior-header':sourcePlace?'.local/launch/v4-source-place':editPlace?'.local/launch/v4-edit-place':slow?'.local/launch/v4-late-catalog':recover?'.local/launch/v4-recover-place':plan?'.local/launch/v4-plan-comment':custom?'.local/launch/v4-custom-place':typingPicker?'.local/launch/v4-typing-picker':tagged?'.local/launch/v4-tagged-comment':multiline?'.local/launch/v4-comment-lines':'../docs/refinement/'+(keyboard?'comment-keyboard':'discussion'))+'/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const tabs=nativeMap?await (await import('./check-native-stop.mjs')).nativeTabs():undefined;
const b=!tabs&&await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=tabs?.page??await b.newPage({hasTouch:finger||process.argv.includes('--gps-double'),viewport:process.argv.includes('--gps-area')||process.argv.includes('--gps-double')||refine||namesakes||restoring||sourcePlace||editPlace||slow?{width:390,height:844}:{width:1536,height:694},colorScheme:theme});
 if(tabs){
   await p.setViewportSize({width:390,height:844});
   await p.emulateMedia({colorScheme:theme});
   await tabs.context.route('https://www.google.com/maps/**',r=>r.fulfill({body:'Local map stand-in',contentType:'text/html'}));
 }
 p.setDefaultTimeout(6000);
 if(nearby||sourcePlace||demand||photoPin)await installNearbyProbe(p);
 const errors=[];p.on('pageerror',e=>{
   errors.push(e.message);
   if(pinKeys)console.error(e.name,e.stack?.slice(0,800));
 });
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 const catalog=Promise.withResolvers();
 if(lateTown)await p.route('**/lib/vietnam.ts*',async route=>{
   await catalog.promise;
   await route.continue();
 });
 let catalogReads=0;
 let unavailable=recover;
 let saved=false,following=false,media=0,denied=false;
 const author={handle:'mai-an',displayName:'Mai An'};
 const post={id:'post-one',kind:'photo',author,body:'Một buổi chiều ở Hội An. '+ 'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ dành thời gian ghé mấy tiệm nhỏ bên đường. '.repeat(14),location:'Phố cổ Hội An',visibility:'public',mediaIds:['one','two','three'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const submitted=[];
 const writes=[],targets=[],memberReads=[];
 const name='Quán Mơ & Mây, 12 Bạch Đằng';
 if(intent||pressing)delete post.location;
 if(sourcePlace){
   post.location=name;
   post.placeIds=['place-3'];
 }
 const trip={id:'central',title:'Đi dọc miền Trung',state:'OPEN',revision:2,destination:'Huế',timezone:'Asia/Ho_Chi_Minh',startDate:'2027-01-01',endDate:'2027-01-04'};
 let changed=false,demoted=false,tripReads=0,commentFailure=0;
 const cursors=[];
 const resumeBallot=Promise.withResolvers(),checkTrip=Promise.withResolvers(),allowTrip=Promise.withResolvers();
 let withdrawn=false;
 let pageFailure=false;
 if((conflict||mapReturn)&&theme==='light')trip.startDate=trip.endDate=null;
 const places=['Chùa Cầu','Chợ đêm Hội An','Bảo tàng Văn hóa Dân gian Hội An','Làng gốm Thanh Hà','Phố cổ Hội An'].map((name,i)=>({id:'place-'+i,name,destination:'Hội An'}));
 if(proximity)places.splice(0,places.length,...huePlaces);
 else if(coarse)places.splice(0,places.length,...coarseVenues);
 else if(typedTown)places.splice(0,places.length,{id:'da-lat',name:'Hồ Xuân Hương',destination:'Đà Lạt'});
 if(namesakes)places.push({id:'north',name:'Chợ Đông',destination:'Huế'},{id:'south',name:'Chợ Đông',destination:'Đà Nẵng'});
 // The desktop feed renders a catalog thumbnail before the dialog opens.
 for(const place of places)Object.assign(place,{photo:'/assets/catalog/hoi-an.webp',category:'Văn hóa'});
 const list=items=>({items,nextCursor:null});
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 await new Promise(ok=>setTimeout(ok,45));
 if(denied && (path.startsWith('/posts')||path==='/community'))return r.fulfill({status:404,json:{}});
 if(path.includes('/media/')||path.endsWith('/photo')){
 if(path.includes('/media/'))media++;
 await new Promise(ok=>setTimeout(ok,500));return r.fulfill({body:path.endsWith("two")?await readFile("apps/web/public/assets/catalog/da-lat.webp"):path.endsWith("three")?await readFile("apps/web/public/assets/catalog/ha-long.webp"):img,contentType:'image/webp'})}
 if(plan){
   if(newTrip&&path==='/trips'&&r.request().method()==='POST'){
     const data=r.request().postDataJSON();
     writes.push(data);
     const id='created';
     const activities=data.firstLocation?[{id,title:data.firstLocation,location:data.firstLocation,placeId:null,time:null,
       date:data.startDate,dayIndex:data.startDate?null:1}]:[];
     return r.fulfill({json:{id,initial:{role:'OWNER',trip:{...trip,...data,id,revision:1},activities}}});
   }
   if(commentFailure&&path==='/posts/post-one/comments'&&r.request().method()==='GET'){
     const status=commentFailure;
     commentFailure=0;
     return r.fulfill({status,json:{code:status===404?'unavailable':'authority-unavailable',requestId:crypto.randomUUID()}});
   }
   if(path==='/posts/post-one/comments'&&r.request().method()==='GET')return r.fulfill({json:list([{id:'reply',author,body:'Hẹn ở đây nhé!',createdAt:Date.now(),placeIds:[],placeNames:[changed?'Quán mới':name]}])});
   if(sameTrips&&path.endsWith('/members')){
     memberReads.push(path);
     if(path==='/trips/spring/members'){
       if(new URL(r.request().url()).searchParams.has('cursor'))return r.fulfill({status:403,json:{code:'forbidden',requestId:crypto.randomUUID()}});
       return r.fulfill({json:{items:[{uid:'three',name:'Thảo',role:'OWNER'}],nextCursor:'more'}});
     }
     return r.fulfill({json:list([{uid:'one',name:'An Hạ',role:'OWNER'},{uid:'two',name:'Minh',role:'EDITOR'}])});
   }
   if(sameTrips&&path==='/trips'&&r.request().method()==='GET'){
     const options=['central','spring','summer','autumn','closed','view'].map((id,i)=>({
       id,available:true,role:i===5?'VIEWER':'EDITOR',trip:{...trip,id,title:'Cuối tuần',state:i===4?'CLOSED':'OPEN',
         destination:i<2?'Huế':'Đà Nẵng',startDate:i===0?'2027-01-01':i===1?'2027-03-01':null,
         endDate:i===0?'2027-01-04':i===1?'2027-03-04':null},
     }));
     return r.fulfill({json:list(options)});
   }
   if(mapReturn&&path==='/trips'&&r.request().method()==='GET')tripReads++;
   if(mapPages&&path==='/trips'&&r.request().method()==='GET'){
     const cursor=new URL(r.request().url()).searchParams.get('cursor');
     cursors.push(cursor);
     const tail=trip.revision===2?'a19':'a18';
     if(!cursor){
       const items=Array.from({length:20},(_,i)=>{
         const id='a'+String(i-(trip.revision===2?0:1)).padStart(2,'0');
         return {id,available:true,role:i?'VIEWER':'EDITOR',trip:{...trip,id,destination:'Đà Nẵng'}};
       });
       return r.fulfill({json:{items,nextCursor:tail}});
     }
     if(cursor!==tail)return r.fulfill({status:400,json:{}});
     if(pageFailure){
       pageFailure=false;
       return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID()}});
     }
     return r.fulfill({json:list([{id:trip.id,available:true,role:demoted?'COMPANION':'EDITOR',trip}])});
   }
   if(path==='/trips'&&r.request().method()==='GET')return r.fulfill({json:list(['EDITOR','COMPANION','VIEWER'].map((role,i)=>({role:(demoted||downgrade&&writes.length)&&!i?'COMPANION':role,available:true,id:i?'trip-'+i:trip.id,trip:{...trip,title:i?'Nhóm '+i:trip.title}})))});
   if(path.startsWith('/trips/')&&path.endsWith('/apply')){
     const data=r.request().postDataJSON();
     targets.push(path);
     writes.push(data);
     if(lostVote&&data.action==='vote'){
       withdrawn=true;
       return r.fulfill(expiredVote||theme==='dark'?{status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}}
         :{status:403,json:{code:'role-denied',requestId:crypto.randomUUID()}});
     }
     if(ballotEntry&&theme==='light')return r.fulfill({status:409,json:{code:'suggestion-pending',requestId:crypto.randomUUID()}});
     if(conflict&&!clearTime&&writes.length===1){
       if(redate){
         trip.startDate=theme==='dark'?null:'2027-01-10';
         trip.endDate=theme==='dark'?null:'2027-01-14';
       }
       trip.revision++;
       return r.fulfill({status:409,json:{code:'conflict',requestId:crypto.randomUUID(),currentRevision:trip.revision}});
     }
     return r.fulfill({json:{status:'confirmed',operationId:data.operationId,revision:3}});
   }
   if(ballotEntry&&path==='/trips/trip-1'&&withdrawn){
     checkTrip.resolve();
     await allowTrip.promise;
     if(expiredVote)return r.fulfill({json:{trip:{...trip,id:'trip-1'},activities:[],role:'COMPANION'}});
     if(theme==='dark')return r.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     return r.fulfill({json:{trip:{...trip,id:'trip-1'},activities:[],role:'VIEWER'}});
   }
   if(ballotEntry&&path==='/trips/trip-1')return r.fulfill({json:{trip:{...trip,id:'trip-1'},activities:[],role:'COMPANION'}});
   if(ballotEntry&&path==='/trips/trip-1/suggestions'){
     const cursor=new URL(r.request().url()).searchParams.get('cursor');
     cursors.push(cursor);
     if(!cursor)return r.fulfill({json:{items:Array.from({length:20},(_,i)=>({id:'other'+i,status:'pending',title:i?'Điểm dừng '+i:name,placeId:i?null:'catalog',votes:0})),nextCursor:'second'}});
     if(expiredVote&&withdrawn)return r.fulfill({json:list([])});
     if(lostBallot){
       withdrawn=true;
       return r.fulfill({status:404,json:{code:'unavailable',requestId:crypto.randomUUID()}});
     }
     if(editBallot){
       await resumeBallot.promise;
       if(theme==='light')return r.fulfill({json:list([])});
     }
     const {createHash}=await import('node:crypto');
     const id=createHash('sha256').update(JSON.stringify(['reader',writes[0].operationId])).digest('hex').slice(0,32);
     return r.fulfill({json:list([{id:theme==='dark'?id:'other-member',title:name,status:'pending',placeId:null,votes:3}])});
   }
   if(path==='/trips/central'||path==='/trips/trip-1')return r.fulfill({json:{trip,activities:[],role:'EDITOR'}});
 }
 if(tagged&&path==='/posts/post-one/comments'&&r.request().method()==='POST'){
   submitted.push(r.request().postDataJSON());
   return r.fulfill({json:{id:'reply'}});
 }
 if(tagged&&path==='/posts/post-one/comments'&&submitted.length){
   return r.fulfill({json:list([{...submitted[0],id:'reply',author:{handle:'reader',displayName:'Linh'},createdAt:Date.now()}])});
 }
 if((slow||delaySource)&&path==='/places'){
   catalogReads++;
   if(process.argv.includes('--retry')&&catalogReads===1)return r.fulfill({status:503,json:{}});
   if(!lateTown)await catalog.promise;
 }
 if(restoring&&path==='/places'&&++catalogReads===2)await catalog.promise;
 if(unavailable&&path==='/places')return r.fulfill({status:503,json:{}});
 if(typedTown&&path==='/places')assert.equal(new URL(r.request().url()).search,'');
 if(tagged&&path==='/places')return r.fulfill({json:list(places)});
 if(path.startsWith('/saved/')){
 if(r.request().method()==='PUT'){saved=!saved;return r.fulfill({json:{ok:true}})}
 return r.fulfill({body:saved?'{"id":"post-one"}':'null',contentType:'application/json'})
 }
 if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
 const json=({'/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post]),'/posts/post-one':post,'/profiles/mai-an':{...author,following},'/capabilities':{stories:true,media:true},'/stories':list([{id:'today',author,expiresAt:Date.now()+600000}]),'/posts/post-one/heart':{hearted:true,heartCount:3}})[path]||list([]);
 await r.fulfill({json});
 });
 const origin='http://127.0.0.1:'+port;
 await p.goto(origin+'/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});

 const images=p.locator('.tm-photo-story img'),viewer=p.locator('.tm-detail-photo img');
 const dialog=p.locator('.tm-detail-discussion'),field=dialog.locator('textarea');
 await images.nth(2).waitFor();await p.evaluate(()=>document.fonts.ready);
 await p.waitForTimeout(400);await shot('feed');
 const report={browser:b?b.version():'native',theme,errors,matrix:[]};

 if(demand)assert.equal(catalogReads,0);
 await p.locator('.tm-feed [aria-label="Thảo luận"]').first().click();
 await field.waitFor();
 if(p.viewportSize().width>=768)await viewer.waitFor({state:'attached'});
 await dialog.locator('.tm-heart').waitFor();
 await p.waitForTimeout(450);
 if(keyboard){
   const chips=dialog.locator('.tm-comment-chips .tm-chip');
   if(pinPress){
     const draft='Mình hẹn ở đây nhé!';
     await p.evaluate(async({draft,name})=>{
         const {useWorkspace}=await import('/src/state/workspace.ts');
         useWorkspace.setState({comments:{'post-one':{body:draft,placeIds:['place-0'],placeNames:[name],operationId:'op123456789012345678'}}});
     },{draft,name});
     const remove=dialog.getByRole('button',{name:'Bỏ địa điểm '+name,exact:true});
     await remove.scrollIntoViewIfNeeded();
     const box=await remove.boundingBox();
     await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
     await p.mouse.down();
     const response=p.waitForResponse('**/v1/places');
     catalog.resolve();
     await (await response).finished();
     await p.waitForTimeout(250);
     const shift=Math.round((await remove.boundingBox()).x-box.x);
     if(theme==='light')await p.mouse.move(12,200,{steps:6});
     await p.mouse.up();
     await chips.first().getByText('Chùa Cầu').waitFor();
     const count=await chips.count();
     if(engine===chromium&&theme==='dark'){
       await p.waitForTimeout(250);
       await p.screenshot({path:'.local/launch/v4-pin-press-'+variant+'.png'});
     }
     console.log('PIN PRESS',engine.name(),theme,shift,count);
     if(variant==='after')assert.equal(shift,0);
     else assert(shift>20);
     assert.equal(count,variant==='after'&&theme==='dark'?1:2);
     assert.equal(await field.inputValue(),draft);
     assert.equal(submitted.length,0);
     assert.deepEqual(errors,[]);
     return;
   }
   if(recover){
     const restore=()=>p.evaluate(async()=>{
       const {useWorkspace}=await import('/src/state/workspace.ts');
       useWorkspace.setState({comments:{'post-one':{body:'',placeIds:['place-0'],operationId:'op123456789012345678'}}});
     });
     const send=dialog.locator('.tm-comment-field button');
     const remove=chips.first();
     await restore();
     const retry=dialog.getByText('Tải lại tên địa điểm',{exact:true});
     await retry.waitFor();
     assert(await send.isDisabled());
     assert.equal(await remove.innerText(),'Địa điểm 1');
     await remove.click();
     assert(await send.isDisabled());
     assert.equal(await chips.count(),0);
     await restore();
     if(restoring){
       await p.waitForTimeout(400);
       assert.equal(catalogReads,2);
       console.log('RESTORE stale retry',engine.name(),theme,await retry.count());
       assert.equal(await retry.count(),Number(variant==='before'));
       assert(await send.isDisabled());
       catalog.resolve();
       await p.waitForTimeout(250);
     }
     await retry.waitFor();
     unavailable=false;
     await retry.click();
     await dialog.locator('.tm-comment-chips').getByText('Chùa Cầu').waitFor();
     assert(await send.isEnabled());
     assert.equal(submitted.length,0);
     await send.click();
     await dialog.locator('.tm-reply a[href="/places/place-0"]').waitFor();
     assert.equal(submitted.length,1);
     assert.equal(submitted[0].body,'');
     assert.deepEqual(submitted[0].placeIds,['place-0']);
     assert.deepEqual(errors,[]);
     console.log('PASS catalog recovery',engine.name(),theme);
     return;
   }
   if(plan){
     await simulateViewport(p,390,844,0,0,0,0,844);
     const draft='Bản nháp của mình';
     await field.fill(draft);
     const row=dialog.locator('[data-reply-id=reply]');
     await row.scrollIntoViewIfNeeded();
     await p.waitForTimeout(400);
     await shot('comment');
     const add=row.locator('.tm-reply-meeting button');
     if(variant==='before'&&!newTrip&&!ballotEntry&&!conflict&&!sameTrips&&!mapReturn){assert.equal(await add.count(),0);return}
     const sheet=p.locator('dialog').filter({has:p.locator('a[href="/trips/new"]')}).last();
     const select=sheet.locator('select');
     await add.click();
     await select.waitFor();
     assert.equal(await select.inputValue(),'');
     if(newTrip){
       await sheet.locator('a[href="/trips/new"]').click();
       await p.locator('.tm-first-place').getByText(name).waitFor();
       const city=p.locator('input[name=destination]');
       await city.fill('Hội An');
       if(theme==='dark')await p.getByLabel('Chưa chốt ngày').check();
       else await p.locator('input[name=startDate]').fill('2027-02-10');
       const button=name=>p.getByRole('button',{name,exact:true});
       await button('Bỏ điểm').click();
       const undo=button('Hoàn tác');
       assert.equal(await undo.count(),Number(variant==='after'));
       await p.waitForTimeout(250);
       if(theme==='dark'&&engine===chromium)await p.screenshot({path:'.local/launch/v4-first-stop-'+variant+'.png'});
       const back=await button('Quay lại bài viết').boundingBox();
       assert.equal(back.x<32,variant==='after');
       assert(back.width>=44&&back.height>=44);
       await button('Từ Đã lưu').click();
       await button('Tự lên lịch').click();
       assert.equal(await city.inputValue(),'Hội An');
       if(theme==='dark'&&variant==='after'){
         await undo.click();
         await p.locator('.tm-first-place').getByText(name).waitFor();
       }
       assert.equal(writes.length,0);
       await button('Tạo chuyến đi').click();
       await p.waitForURL('**/trips/created/planner');
       const included=theme==='dark'&&variant==='after';
       assert.equal(writes.length,1);
       assert.equal(writes[0].firstLocation,included?name:undefined);
       assert.equal(writes[0].startDate,theme==='dark'?null:'2027-02-10');
       assert(!JSON.stringify(writes).includes(author.handle));
       assert(!JSON.stringify(writes).includes('Hẹn ở đây'));
       if(included)await p.locator('.tm-plan-row').getByText(name).waitFor();
       await button('Quay lại bài viết').click();
       if(variant==='before')await p.waitForURL('**/trips/new?from=saved');
       else{
         await p.waitForURL('**/posts/post-one');
         await field.waitFor();
         assert.equal(await field.inputValue(),draft);
       }
       console.log('CREATE',engine.name(),theme,included,new URL(p.url()).pathname);
       assert.deepEqual(errors,[]);
       return;
     }
     if(mapReturn){
       const day=sheet.locator('input[type=date],input[type=number]');
       const time=sheet.locator('input[type=time]');
       const value=theme==='dark'?'2027-01-03':'3';
       if(mapPages){
         await sheet.getByText('Tải thêm',{exact:true}).click();
         await select.locator('option[value=central]').waitFor({state:'attached'});
         assert.deepEqual(cursors,[null,'a19']);
       }
       await select.selectOption('central');
       await day.fill(value);
       await time.fill('09:30');
       const toggle=async hidden=>p.evaluate(hidden=>{
         Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
         document.dispatchEvent(new Event('visibilitychange'));
       },hidden);
       async function roundTrip(change){
         const priorWrites=writes.length;
         const map=sheet.locator('a[target=_blank]');
         assert.equal(new URL(await map.getAttribute('href')).searchParams.get('query'),name);
         let popup;
         if(tabs){
           const next=tabs.context.waitForEvent('page');
           await map.click();
           popup=await next;
           await popup.bringToFront();
           await p.waitForFunction(()=>document.hidden,undefined,{polling:50});
         }else await toggle(true);
         await sheet.waitFor({state:'detached'});
         assert.equal(await field.count(),0);
         change();
         if(tabs){await popup.close();await p.bringToFront()}else await toggle(false);
         if(mapRetry){
           const retry=p.locator('.tm-dialog-post-detail [role=alert] button').first();
           await retry.waitFor();
           assert.equal(await sheet.count(),0);
           assert.equal(await row.count(),0);
           assert.equal(tripReads,demoted?2:1);
           await retry.click();
         }
         await field.waitFor();
         await row.waitFor();
         await p.waitForTimeout(400);
         assert.equal(await field.inputValue(),draft);
         assert.equal(writes.length,priorWrites);
         assert.equal(submitted.length,0);
       }
       await roundTrip(()=>{trip.revision++;if(mapRetry)commentFailure=503});
       console.log('MAP',engine.name(),theme,'sheet',await sheet.count(),'trip reads',tripReads);
       await shot('return');
       if(mapPages){
         console.log('PAGE RESUME',engine.name(),theme,await select.inputValue(),cursors);
         if(variant==='before'){
           assert.equal(await select.inputValue(),'');
           assert.deepEqual(cursors,[null,'a19',null]);
           return;
         }
         assert.deepEqual(cursors,[null,'a19',null,'a18']);
       }else if(variant==='before'){assert.equal(await sheet.count(),0);return}
       assert.equal(await select.inputValue(),'central');
       assert.equal(await day.inputValue(),value);
       assert.equal(await time.inputValue(),'09:30');
       assert.equal(tripReads,mapPages?4:2);
       if(mapPages){
         assert.equal(await sheet.locator('.tm-trip-choice').count(),1);
         await roundTrip(()=>{pageFailure=true});
         const retry=sheet.locator('[role=alert] button');
         await retry.waitFor();
         assert.equal(await select.count(),0);
         assert.equal(await time.count(),0);
         assert.equal(await sheet.locator('button[type=submit]').count(),0);
         await retry.click();
         await select.waitFor();
         assert.equal(await select.inputValue(),'central');
         assert.equal(await time.inputValue(),'09:30');
         assert.deepEqual(cursors,[null,'a19',null,'a18',null,'a18',null,'a18']);
       }
       await sheet.getByText(/Lịch trình đã thay đổi/).waitFor();
       if(mapPages&&conflict){
         const submit=sheet.locator('button[type=submit]');
         const changed=p.waitForResponse(r=>r.url().endsWith('/central/apply')&&r.status()===409);
         await submit.click();
         await changed;
         await p.waitForFunction(()=>document.querySelector('dialog select')?.value==='central'&&
           document.querySelector('dialog input[type=time]')?.value==='09:30'&&
           document.querySelector('dialog select')?.disabled===false);
         await p.waitForTimeout(300);
         assert.equal(writes.length,1);
         assert.deepEqual(cursors.slice(8),[null,'a18']);
         await roundTrip(()=>{});
         assert.equal(await select.inputValue(),'central');
         assert.equal(await day.inputValue(),value);
         assert.equal(await time.inputValue(),'09:30');
         await sheet.getByText(/Lịch trình đã thay đổi/).waitFor();
         await submit.click();
         await p.waitForURL('**/planner?stop=*');
         assert.deepEqual(writes.map(w=>w.baseRevision),[3,4]);
         assert.deepEqual(writes[0].fields,writes[1].fields);
         assert.deepEqual(targets,['/trips/central/apply','/trips/central/apply']);
         assert.deepEqual(errors,[]);
         console.log('PASS paged conflict, retry and confirmation',engine.name(),theme);
         return;
       }
       if(mapRetry){
         await roundTrip(()=>{demoted=true;commentFailure=404});
         assert.equal(await sheet.count(),0);
         assert.equal(tripReads,2);
         // Finish the background feed's new media reads after reauthorization
         // before closing the intercepted page.
         await images.nth(2).waitFor({state:'attached'});
         await images.evaluateAll(nodes=>Promise.all(nodes.map(node=>node.decode())));
         assert.equal(await sheet.count(),0);
         assert.deepEqual(errors,[]);
         console.log('PASS retry after 503 and discard after 404',engine.name(),theme);
         return;
       }
       if(process.argv.includes('--confirm-map')){
         await sheet.locator('button[type=submit]').click();
         await p.waitForURL('**/planner?stop=*');
         assert.deepEqual(targets,['/trips/central/apply']);
         assert.equal(writes.length,1);
         assert.equal(writes[0].baseRevision,3);
         assert.equal(writes[0].fields.location,name);
         assert.equal(writes[0].fields.time,'09:30');
         assert.equal(writes[0].fields.date,theme==='dark'?value:null);
         assert.equal(writes[0].fields.dayIndex,theme==='light'?3:null);
         assert(!JSON.stringify(writes).includes(draft));
         assert(!JSON.stringify(writes).includes(author.handle));
         await p.goBack();
         await field.waitFor();
         assert.equal(await field.inputValue(),draft);
         assert.equal(await sheet.count(),0);
         assert.equal(writes.length,1);
         assert.deepEqual(errors,[]);
         console.log('PASS confirmed once',engine.name(),theme);
         return;
       }
       await roundTrip(()=>{demoted=true});
       assert.equal(await select.inputValue(),'');
       assert.equal(await time.count(),0);
       assert(await sheet.locator('button[type=submit]').isDisabled());
       assert.equal(tripReads,mapPages?10:3);
       await roundTrip(()=>{changed=true});
       assert.equal(await sheet.count(),0);
       assert.equal(tripReads,mapPages?10:3);
       await row.getByText('Quán mới').waitFor();
       await add.click();
       await select.waitFor();
       assert.equal(await select.inputValue(),'');
       await p.keyboard.press('Escape');
       await sheet.waitFor({state:'detached'});
       assert.equal(await field.inputValue(),draft);
       assert.deepEqual(errors,[]);
       console.log('PASS map return, demotion and changed address',engine.name(),theme);
       return;
     }
     if(sameTrips){
       if(theme==='light')await p.evaluate(async()=>(await import('/src/lib/language.ts')).useLanguage.getState().select('en'));
       const labels=()=>select.locator('option').evaluateAll(rows=>rows.filter(row=>row.value).map(row=>row.textContent));
       const titles=await labels();
       console.log('SAME',engine.name(),theme,titles);
       assert.equal(titles.length,4);
       assert.equal(new Set(titles).size,variant==='before'?1:4);
       assert(await sheet.locator('button[type=submit]').isDisabled());
       await select.selectOption('autumn');
       await p.waitForTimeout(350);
       await shot('choice');
       if(variant==='before')return;
       const review=sheet.locator('.tm-trip-choice');
       const current=()=>select.locator('option:checked').innerText();
       assert.match(await current(),/Đà Nẵng/);
       assert.match(await review.innerText(),theme==='light'?/Editor/:/Biên tập viên/);
       assert.deepEqual(memberReads,[]);
       await review.locator('button').first().click();
       await review.getByText('An Hạ').waitFor();
       assert.deepEqual(memberReads,['/trips/autumn/members']);
       assert.equal(await select.inputValue(),'autumn');
       assert.equal(await field.inputValue(),draft);
       await p.waitForTimeout(300);
       await shot('members');
       assert.match(await current(),theme==='light'?/Dates undecided/:/Chưa chốt ngày/);
       assert.equal(writes.length,0);
       await select.selectOption('spring');
       await p.waitForTimeout(250);
       await shot('dated');
       assert.equal(await review.getByText('An Hạ').count(),0);
       assert.deepEqual(memberReads,['/trips/autumn/members']);
       assert.match(await current(),/Huế/);
       assert.match(await current(),/2027/);
       assert(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
       await review.locator('button').first().click();
       await review.getByText('Thảo').waitFor();
       await review.locator('.tm-button').click();
       await review.waitFor({state:'detached'});
       await select.waitFor();
       assert.equal(await select.inputValue(),'');
       assert.equal(await sheet.getByText('Thảo').count(),0);
       assert(await sheet.locator('button[type=submit]').isDisabled());
       await p.keyboard.press('Escape');
       await sheet.waitFor({state:'detached'});
       assert.equal(await field.inputValue(),draft);
       assert.equal(writes.length,0);
       await add.click();
       await select.waitFor();
       assert.equal(await select.inputValue(),'');
       await select.selectOption({label:titles[0]});
       const loaded=p.waitForResponse('**/v1/trips/central');
       await sheet.locator('button[type=submit]').click();
       await p.waitForURL('**/central/planner?ideas=1');
       assert.equal((await loaded).status(),200);
       assert.deepEqual(targets,['/trips/central/apply']);
       assert.equal(writes[0].fields.location,name);
       assert(!JSON.stringify(writes).includes(author.handle));
       assert.deepEqual(errors,[]);
       console.log('PASS unique choices, preserved draft and exact trip');
       return;
     }
     if(ballotEntry){
       await select.selectOption('trip-1');
       await sheet.locator('button[type=submit]').click();
       if(theme==='light')await sheet.getByText('Xem đề xuất',{exact:true}).click();
       await p.waitForURL('**/planner?ideas=1');
       if(lostVote){
         await p.locator('.tm-proposal-list [aria-current=location] .tm-ballot').click();
         for(let i=0;i<100&&!withdrawn;i++)await p.waitForTimeout(25);
         if(variant==='before')await p.waitForLoadState('networkidle');
         assert.equal(writes[1].action,'vote');
         if(variant==='before')assert(await p.locator('.tm-ballot:visible').count()>0);
       }
       if(lostBallot||lostVote){
         if(lostVote&&variant==='before'){
           if(engine===chromium&&theme==='dark')await p.screenshot({path:'.local/launch/v4-vote-denied-before.png'});
           console.log('REPRO vote',engine.name(),theme);
           return;
         }
         await Promise.race([checkTrip.promise,p.waitForTimeout(4000).then(()=>{throw Error('Trip authorization missing')})]);
         assert.equal(await p.locator('.tm-trip-title:visible,.tm-proposal-list:visible').count(),0);
         allowTrip.resolve();
         if(expiredVote){
           await p.getByText('Đề xuất này không còn trong danh sách chờ.').waitFor({timeout:5000});
           assert.equal(await p.locator('.tm-ballot').count(),20);
           assert.equal(writes.length,2);
           assert.deepEqual(cursors,[null,'second',null,'second']);
           console.log('PASS expired vote',engine.name(),theme);
           return;
         }
         await p.locator(theme==='dark'?'.tm-trip-unavailable':'.tm-reader').waitFor();
         assert.equal(await p.locator('.tm-ballot,.tm-suggest-place').count(),0);
         if(lostVote&&engine===chromium&&theme==='dark')await p.screenshot({path:'.local/launch/v4-vote-denied-after.png'});
         assert.equal(writes.length,lostVote?2:1);
         assert.deepEqual(cursors,[null,'second']);
         console.log('PASS lost ballot',engine.name(),theme);
         return;
       }
       await p.locator('.tm-proposal-list').waitFor();
       if(editBallot){
         await p.locator('.tm-suggest-place summary').click();
         const input=p.locator('.tm-suggest-place input');
         await input.fill('Địa chỉ khác');
         resumeBallot.resolve();
         if(theme==='light')await p.getByText('Đề xuất này không còn trong danh sách chờ.').waitFor();
         else await p.locator('.tm-proposal-list [aria-current=location]').waitFor();
         assert.equal(await input.inputValue(),'Địa chỉ khác');
         assert(await input.evaluate(el=>el===document.activeElement));
         assert.equal(writes.length,1);
         console.log('PASS edit ballot',engine.name(),theme);
         return;
       }
       const hit=p.locator('.tm-proposal-list [aria-current=location]');
       if(variant==='after')await hit.waitFor({timeout:5000});
       await p.waitForLoadState('networkidle');
       if(engine===chromium&&theme==='dark')await p.screenshot({path:'.local/launch/v4-ballot-entry-'+variant+'.png'});
       console.log('BALLOT',variant,engine.name(),theme,cursors,await hit.count());
       assert.equal(writes.length,1);
       assert.equal(writes[0].location,name);
       assert(!JSON.stringify(await p.evaluate(()=>history.state)).includes(name));
       assert.deepEqual(cursors,variant==='after'?[null,'second']:[null]);
       if(variant==='after'){
         assert.equal(await hit.count(),1);
         assert((await hit.innerText()).includes(name));
         assert((await hit.innerText()).includes('3'));
         assert(await hit.evaluate(el=>{
           const rect=el.getBoundingClientRect();
           return el.contains(document.activeElement)&&el.contains(document.elementFromPoint(rect.x+20,rect.y+rect.height/2));
         }));
       }
       await p.goBack();
       await add.waitFor();
       assert.equal(await field.inputValue(),draft);
       assert.deepEqual(errors,[]);
       return;
     }
     assert.equal(await select.locator('option').count(),3);
     assert(await sheet.locator('button[type=submit]').isDisabled());
     if(conflict){
       await select.selectOption('central');
       const day=sheet.locator('input[type=date],input[type=number]');
       const time=sheet.locator('input[type=time]');
       const value=theme==='dark'?'2027-01-03':'3';
       await day.fill(value);
       await time.fill('09:30');
       const send=sheet.locator('button[type=submit]');
       if(enterCalendar){
         const before=variant==='before';
         const tested=process.argv.includes('--time-field')?time:day;
         await tested.focus();
         await p.keyboard.down('Enter');
         if(!before)await p.keyboard.down('Enter');
         await p.keyboard.up('Enter');
         await p.waitForTimeout(600);
         console.log('ENTER CALENDAR',engine.name(),theme,variant,writes.length);
         if(engine===chromium&&theme==='dark')await p.screenshot({path:'.local/launch/v4-enter-calendar-'+variant+'.png'});
         if(before){
           assert.equal(writes.length,1);
           return;
         }
         assert.equal(writes.length,0);
         assert(await send.evaluate(el=>el===document.activeElement));
         assert.equal(await day.inputValue(),value);
         assert.equal(await time.inputValue(),'09:30');
       }
       if(clearTime){
         await day.fill('');
         assert.equal(await time.inputValue(),'09:30');
         if(variant==='before'){
           assert.equal(await time.isDisabled(),true);
           await send.click();
           await p.waitForURL('**/planner?ideas=1');
           assert.equal(writes[0].fields.time,null);
         }else{
           assert.equal(await time.isEnabled(),true);
           assert.equal(await send.isDisabled(),true);
           await time.fill('');
           await send.click();
           await p.waitForURL('**/planner?ideas=1');
           assert.equal(writes.length,1);
           assert.equal(writes[0].fields.time,null);
         }
         console.log('CLEAR',engine.name(),theme,variant);
         return;
       }
       const reload=p.waitForResponse(r=>r.url().endsWith('/v1/trips'));
       await send.click();
       await reload;
       await select.waitFor();
       await p.waitForTimeout(350);
       await shot('conflict');
       assert.equal(writes.length,1);
       console.log('CONFLICT',engine.name(),theme,await select.inputValue(),await day.count(),await time.count());
       if(scheduleKeyboard){
         await checkScheduleKeyboard(p,time,sheet.getByRole('button',{name:'Bỏ ngày và giờ'}),variant,'comment-time-'+engine.name()+'-'+theme);
         assert.equal(writes.length,1);
         assert.deepEqual(errors,[]);
         return;
       }
       if(redate&&variant==='after'&&!downgrade){
         assert.equal(await select.inputValue(),'central');
         assert.equal(await day.inputValue(),'');
         assert.equal(await time.inputValue(),'09:30');
         assert(await send.isDisabled());
         const reset=sheet.getByRole('button',{name:'Bỏ ngày và giờ',exact:true});
         await reset.waitFor();
         const drop=process.argv.includes('--drop-time');
         if(drop)await reset.click();
         else await day.fill(theme==='dark'?'4':'2027-01-13');
         assert.equal(await time.inputValue(),drop?'':'09:30');
         assert.equal(writes.length,1);
         await send.click();
         await p.waitForURL(drop?'**/planner?ideas=1':'**/planner?stop=*');
         assert.equal(writes.length,2);
         assert.equal(writes[1].baseRevision,3);
         assert.notEqual(writes[0].operationId,writes[1].operationId);
         assert.equal(writes[1].fields.time,drop?null:'09:30');
         assert.equal(writes[1].fields.date,!drop&&theme==='light'?'2027-01-13':null);
         assert.equal(writes[1].fields.dayIndex,!drop&&theme==='dark'?4:null);
         assert.deepEqual(errors,[]);
         console.log('PASS changed calendar',engine.name(),theme,drop?'unscheduled':'rescheduled');
         return;
       }
       if(variant==='before'||downgrade){
         assert.equal(await select.inputValue(),'');
         assert.equal(await time.count(),0);
         assert(await send.isDisabled());
         return;
       }
       assert.equal(await select.inputValue(),'central');
       assert.equal(await day.inputValue(),value);
       assert.equal(await time.inputValue(),'09:30');
       await send.click();
       await p.waitForURL('**/planner?stop=*');
       assert.equal(writes.length,2);
       assert.deepEqual(writes.map(item=>item.baseRevision),[2,3]);
       assert.notEqual(writes[0].operationId,writes[1].operationId);
       assert.deepEqual(writes[0].fields,writes[1].fields);
       assert.equal(writes[1].fields.location,name);
       await p.goBack();
       await add.waitFor();
       assert.equal(await field.inputValue(),draft);
       console.log('PASS confirmed schedule after conflict');
       return;
     }
     await select.selectOption(theme==='dark'?'central':'trip-1');
     await p.waitForTimeout(350);
     await shot('review');
     assert.equal(writes.length,0);
     await p.keyboard.press('Escape');
     await sheet.waitFor({state:'detached'});
     assert.equal(await field.inputValue(),draft);
     await add.click();
     await select.selectOption(theme==='dark'?'central':'trip-1');
     await sheet.locator('button[type=submit]').click();
     await p.waitForURL('**/planner?ideas=1');
     assert.equal(writes.length,1);
     const body=writes[0];
     assert.equal(body.action,theme==='dark'?'save-stop':'suggest');
     assert.equal(body.fields?.location??body.location,name);
     assert(!JSON.stringify(body).includes('Hẹn ở đây'));
     assert(!JSON.stringify(body).includes(author.handle));
     await p.goBack();
     await add.waitFor();
     await sheet.waitFor({state:'detached'});
     assert.equal(await field.inputValue(),draft);
     await add.click();
     await sheet.locator('a[href="/trips/new"]').click();
     await p.locator('.tm-first-place').getByText(name).waitFor();
     assert.equal(await p.locator('input[name=destination]').inputValue(),'');
     assert(!await p.evaluate(text=>JSON.stringify(history.state).includes(text)||decodeURIComponent(location.href).includes(text),name));
     await p.goBack();
     await add.waitFor();
     await p.goForward();
     await p.locator('.tm-first-place').getByText(name).waitFor();
     await p.evaluate(async()=>{
       (await import('/src/state/workspace.ts')).useWorkspace.getState().setActor('reader-two');
       (await import('/src/lib/session.ts')).useSession.setState({user:{uid:'reader-two',getIdToken:async()=>'other'},generation:2});
     });
     await p.locator('.tm-first-place').waitFor({state:'detached'});
     await p.locator('input[name=destination]').waitFor();
     assert(!await p.locator('body').innerText().then(value=>value.includes(name)));
     assert.equal(await p.locator('input[name=destination]').inputValue(),'');
     assert.equal(writes.length,1);
     assert.deepEqual(errors,[]);
     console.log(engine.name(),theme,'comment planning passed');
     return;
   }
   if(custom){
     await simulateViewport(p,390,844,47,34,0,0,844);
     const picker=dialog.locator('.tm-discussion-picker');
     const trigger=picker.locator('summary'),search=picker.locator('input[type=search]');
     const draft='Mình hẹn ở đây nhé!',name='Quán Mơ & Mây, 12 Bạch Đằng';
     await field.fill(draft);
     const beforePicker=catalogReads;
     if(pinKeys){
       await trigger.press('ArrowDown');
       await search.waitFor();
       await p.waitForTimeout(350);
       const active=locator=>locator.evaluate(el=>el===document.activeElement);
       const focused=await active(search);
       if(engine===chromium&&theme==='dark')await p.screenshot({path:'.local/launch/v4-pin-keys-'+variant+'.png'});
       assert.equal(focused,variant==='after');
       if(focused){
         await p.keyboard.insertText(name);
         await picker.locator('.tm-comment-custom').waitFor();
         await search.dispatchEvent('keydown',{key:'ArrowDown',isComposing:true,bubbles:true,cancelable:true});
         assert(await active(search));
         await p.keyboard.press('Home');
         assert.equal(await search.evaluate(el=>el.selectionStart),0);
         await p.keyboard.press('End');
         assert.equal(await search.evaluate(el=>el.selectionStart),name.length);
         await p.keyboard.press('ArrowDown');
         assert(await active(picker.locator('.tm-comment-custom')));
         await p.keyboard.press('ArrowUp');
         assert(await active(search));
         assert.equal(await search.inputValue(),name);
         await p.keyboard.press('ArrowDown');
         await p.keyboard.press('Enter');
         await chips.filter({hasText:name}).waitFor();
         assert(await active(trigger));
         await trigger.press('ArrowDown');
         await search.waitFor();
         assert(await active(search));
         await p.keyboard.press('Escape');
         await search.waitFor({state:'hidden'});
         assert(await active(trigger));
       }
       assert.equal(await p.evaluate(()=>window.locateRequests.length),0);
       assert.equal(submitted.length,0);
       assert.equal(await field.inputValue(),draft);
       assert.deepEqual(errors,[]);
       console.log('PASS pin keys',variant,engine.name(),theme);
       return;
     }
     await trigger.click();
     await p.waitForTimeout(300);
     if(proximity){
       await checkProximity(p,picker,search,variant,'comment',engine===(process.argv.includes('--clear-pin')||process.argv.includes('--gps-double')?firefox:chromium)&&theme==='dark');
       if(variant==='after')await chips.filter({hasText:process.argv.includes('--gps-press')?'Quán bên sông':'Chùa Thiên Mụ'}).waitFor();
       assert.equal(submitted.length,0);
       assert.equal(await field.inputValue(),draft);
       assert.deepEqual(errors,[]);
       console.log('PASS proximity comment',variant,engine.name(),theme);
       return;
     }
     if(longAddress){
       const address=await checkLongAddress(p,picker,search,variant,'comment',engine===chromium&&theme==='light');
       assert.equal(submitted.length,0);
       assert.equal(await field.inputValue(),draft);
       if(address){
         await chips.first().waitFor();
         await dialog.locator('.tm-comment-field button').click();
         await p.waitForTimeout(300);
         assert.deepEqual(submitted[0].placeNames,[address]);
       }
       assert.deepEqual(errors,[]);
       return;
     }
     if(resumePin){
       const switchApps=async()=>{
         if(photoPin){
           const toggle=p.locator('.tm-dialog-post-detail .tm-view-toggle');
           await toggle.click();
           await p.locator('.tm-detail-photo img').waitFor();
           assert(!await search.isVisible());
           await toggle.click();
           await field.waitFor();
           assert.equal(await field.inputValue(),draft);
           assert(!await search.isVisible());
           assert.equal(submitted.length,0);
           return;
         }
         for(const hidden of [true,false]){
           await p.evaluate(hidden=>{
             Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
             document.dispatchEvent(new Event('visibilitychange'));
           },hidden);
           await field.waitFor({state:hidden?'detached':'visible'});
         }
         assert.equal(await field.inputValue(),draft);
         assert.equal(await search.isVisible(),false);
         assert.equal(submitted.length,0);
       };
       await search.fill(name);
       await switchApps();
       await trigger.click();
       await search.waitFor();
       await p.waitForTimeout(300);
       if(photoPin&&engine===chromium&&theme==='dark')await p.screenshot({path:'.local/launch/v4-photo-pin-'+variant+'.png'});
       else await shot('resume');
       assert.equal(await search.inputValue(),variant==='before'?'':name);
       assert.equal(await chips.count(),0);
       if(variant==='before'){
         console.log('PASS prior lost query',engine.name(),theme);
         return;
       }
       await picker.locator('.tm-comment-custom').click();
       await search.waitFor({state:'hidden'});
       const edit=dialog.getByRole('button',{name:'Sửa địa điểm '+name,exact:true});
       await edit.click();
       await search.fill('Cổng sau');
       await switchApps();
       await edit.click();
       assert.equal(await search.inputValue(),'Cổng sau');
       await search.press('Escape');
       await search.waitFor({state:'hidden'});
       await edit.click();
       assert.equal(await search.inputValue(),name);
       await search.press('Escape');
       await search.waitFor({state:'hidden'});
       await trigger.click();
       await search.waitFor();
       assert.equal(await search.inputValue(),'');
       assert.equal(await chips.count(),1);
       assert.deepEqual(errors,[]);
       if(photoPin){
         await search.fill('Chưa gắn');
         await field.click();
         await search.waitFor({state:'hidden'});
         await trigger.click();
         await search.waitFor();
         assert.equal(await search.inputValue(),'');
         await picker.locator('.tm-nearby-search').click();
         await switchApps();
         await trigger.click();
         await search.waitFor();
         await p.evaluate(()=>window.locateRequests.at(-1).ok({coords:{latitude:14.60064,longitude:108.29088,accuracy:10}}));
         await p.waitForTimeout(250);
         assert.equal(await search.inputValue(),'');
         assert.equal(await chips.count(),1);
         assert.equal(await field.inputValue(),draft);
         assert.equal(submitted.length,0);
         assert.deepEqual(errors,[]);
       }
       console.log('PASS resume pin',photoPin?'photo':'tab',engine.name(),theme);
       return;
     }
     if(refine){
       await refineTown(p,picker,search,shot,variant);
       assert.equal(submitted.length,0);
       assert.equal(await field.inputValue(),draft);
       if(variant==='before')return;
       await chips.first().waitFor();
       await dialog.locator('.tm-comment-field button').click();
       await dialog.locator('[data-reply-id=reply]').waitFor();
       assert.equal(submitted.length,1);
       assert.deepEqual(submitted[0].placeIds,keepText?[]:[coarse?'hoi-an':typedTown?'da-lat':'place-0']);
       assert.deepEqual(submitted[0].placeNames??[],keepText?[meetingAddress]:[]);
       assert.deepEqual(errors,[]);
       return;
     }
     if(namesakes){
       const buttons=picker.locator('button[aria-pressed]');
       const typed=picker.locator('.tm-comment-custom');
       await search.fill('cho d');
       await buttons.filter({hasText:'Chợ Đông'}).last().waitFor();
       await p.waitForTimeout(200);
       const options=buttons.filter({hasText:'Chợ Đông'});
       const titles=await options.allInnerTexts();
       assert.equal(titles.length,2);
       await shot('choices');
       assert.equal(new Set(titles).size,variant==='before'?1:2);
       await options.nth(1).click();
       await chips.first().waitFor();
       if(variant==='after'){
         for(const [from,to] of [['Đà Nẵng','Huế'],['Huế','Đà Nẵng']]){
           await chips.first().getByRole('button',{name:'Sửa địa điểm Chợ Đông · '+from}).click();
           assert.equal(await search.inputValue(),'Chợ Đông');
           const replace=picker.locator('.tm-comment-replace').filter({hasText:'Chợ Đông · '+to});
           await replace.waitFor();
           assert((await replace.innerText()).includes('Chợ Đông · '+from));
           await replace.click();
           await search.waitFor({state:'hidden'});
           assert.equal(await chips.count(),1);
           assert.equal(await chips.first().textContent(),'Chợ Đông · '+to);
         }
       }
       await trigger.click();
       await search.fill('Bến Đa');
       await typed.click();
       await trigger.click();
       await search.fill('Bến Đá');
       await p.waitForTimeout(250);
       await shot('accent');
       console.log('NAMES',engine.name(),theme,titles,'blocked',await typed.isDisabled());
       assert.equal(await typed.isDisabled(),variant==='before');
       if(variant==='before')return;
       assert.match(await chips.first().innerText(),/Đà Nẵng/);
       await typed.click();
       await trigger.click();
       await search.fill('  BẾN   ĐÁ  '.normalize('NFD'));
       assert(await typed.isDisabled());
       await search.fill('cho dong');
       await buttons.filter({hasText:'Huế'}).click();
       await chips.nth(3).waitFor();
       assert.equal(await field.inputValue(),draft);
       assert.equal(submitted.length,0);
       await dialog.locator('.tm-comment-field button').click();
       const reply=dialog.locator('[data-reply-id=reply]');
       await reply.waitFor();
       assert.equal(submitted.length,1);
       assert.deepEqual(submitted[0].placeIds,['south','north']);
       assert.deepEqual(submitted[0].placeNames,['Bến Đa','Bến Đá']);
       assert.match(await reply.locator('a[href="/places/south"]').innerText(),/Đà Nẵng/);
       assert.match(await reply.locator('a[href="/places/north"]').innerText(),/Huế/);
       assert.deepEqual(await reply.locator('.tm-comment-map').evaluateAll(links=>links.map(link=>new URL(link.href).searchParams.get('query'))),['Bến Đa','Bến Đá']);
       await p.waitForTimeout(300);
       await shot('published');
       assert.deepEqual(errors,[]);
       console.log('PASS names, links and original identifiers');
       return;
     }
     if(pressing){
       const text=lateTown||pressArea||finger||theme==='dark'?'Hội An':'Chùa Cầu';
       await search.fill(text);
       const manual=lateTown?picker.getByText('Chùa Cầu',{exact:true}):pressArea?picker.locator('.tm-area-matches button').filter({hasText:'Hội An, Đà Nẵng'}):picker.locator('.tm-comment-custom');
       await manual.waitFor();
       await p.waitForTimeout(400);
       const first=await manual.boundingBox();
       await shot('held');
       const x=first.x+first.width/2,y=first.y+first.height/2;
       const cdp=finger?await p.context().newCDPSession(p):null;
       if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
       else {
         await p.mouse.move(x,y);
         await p.mouse.down();
       }
       const loaded=p.waitForResponse(r=>new URL(r.url()).pathname.endsWith(lateTown?'/lib/vietnam.ts':'/v1/places'));
       catalog.resolve();
       await loaded;
       await p.waitForTimeout(200);
       const last=await manual.boundingBox();
       await shot('loaded');
       if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:dragAway?'touchCancel':'touchEnd',touchPoints:[]});
       else {
         if(dragAway)await p.mouse.move(380,300,{steps:4});
         await p.mouse.up();
       }
       await p.waitForTimeout(200);
       const attached=await chips.count();
       await shot('selected');
       console.log('PRESS',engine.name(),theme,'shift',last.y-first.y,'attached',attached,await chips.allInnerTexts());
       assert.equal(submitted.length,0);
       assert.equal(await field.inputValue(),draft);
       assert.equal(await p.evaluate(()=>window.locateRequests.length),0);
       if(lateTown){
         if(variant==='after'){
           assert.ok(Math.abs(last.y-first.y)<0.5);
           if(dragAway){
             assert.equal(attached,0);
             await picker.locator('.tm-area-matches button').first().waitFor();
             await manual.click();
           }
           assert.deepEqual(await chips.allInnerTexts(),['Chùa Cầu']);
           await dialog.locator('.tm-comment-field button').click();
           await dialog.locator('[data-reply-id=reply]').waitFor();
           assert.equal(submitted.length,1);
           assert.deepEqual(submitted[0].placeIds,['place-0']);
           assert.deepEqual(errors,[]);
         }
         return;
       }
       if(pressArea){
         console.log('AREA',await search.inputValue());
         if(variant==='before'&&finger)assert.deepEqual(await chips.allInnerTexts(),['Bảo tàng Văn hóa Dân gian Hội An']);
         if(variant==='after'){
           assert.equal(last.y,first.y);
           assert.equal(attached,0);
           assert.equal(await search.inputValue(),'Hội An, Đà Nẵng');
           assert.equal(await search.evaluate(el=>el===document.activeElement),true);
         }
         return;
       }
       if(variant==='before'){
         if(finger&&!dragAway)assert.deepEqual(await chips.allInnerTexts(),['Chùa Cầu']);
         return;
       }
       assert.equal(last.y,first.y);
       if(dragAway){
         assert.equal(attached,0);
         assert.equal(await picker.locator('.tm-action-menu-panel').evaluate(el=>el.style.height),'');
         await manual.click();
         await chips.first().waitFor();
       }else assert.equal(attached,1);
       assert.equal(await chips.first().innerText(),text);
       await dialog.locator('.tm-comment-field button').click();
       await dialog.locator('[data-reply-id=reply]').waitFor();
       assert.equal(submitted.length,1);
       assert.deepEqual(submitted[0].placeIds,[]);
       assert.deepEqual(submitted[0].placeNames,[text]);
       assert.deepEqual(errors,[]);
       return;
     }
     if(intent){
       catalog.resolve();
       if(variant==='before')await picker.getByText('Chùa Cầu',{exact:true}).waitFor();
       await p.waitForTimeout(280);
       await shot('initial');
       const fixed=picker.locator('button[aria-pressed]');
       console.log('INTENT',engine.name(),theme,await fixed.count(),catalogReads);
       assert.equal(await fixed.count(),variant==='before'?5:0);
       assert.equal(catalogReads,variant==='before'?1:0);
       assert.equal(await p.evaluate(()=>window.locateRequests.length),0);
       if(variant==='before')return;
       await picker.locator('.tm-nearby-search').click();
       await p.evaluate(()=>window.locateRequests[0].fail({code:1}));
       await picker.getByText(/Bạn chưa cho phép/).waitFor();
       assert.equal(catalogReads,0);
       await search.fill(name);
       await picker.locator('.tm-comment-custom').click();
       await chips.first().waitFor();
       await trigger.click();
       await picker.locator('.tm-browse-places').click();
       await fixed.last().waitFor();
       assert.equal(await fixed.count(),5);
       await shot('expanded');
       await fixed.first().click();
       await chips.nth(1).waitFor();
       await trigger.click();
       await p.waitForTimeout(200);
       assert.equal(await fixed.count(),0);
       assert.equal(await field.inputValue(),draft);
       assert.equal(submitted.length,0);
       await search.fill('chua cau');
       await picker.locator('button[aria-pressed=true]').waitFor();
       await p.keyboard.press('Escape');
       await dialog.locator('.tm-comment-field button').click();
       await dialog.locator('.tm-reply a[href="/places/place-0"]').waitFor();
       assert.equal(submitted.length,1);
       assert.deepEqual(submitted[0].placeNames,[name]);
       assert.deepEqual(submitted[0].placeIds,['place-0']);
       assert.equal(catalogReads,1);
       assert.deepEqual(errors,[]);
       console.log('PASS intent',engine.name(),theme);
       return;
     }
     if(demand){
       if(variant==='after'){
         assert.equal(catalogReads,0);
         await picker.locator('.tm-browse-places').click();
         await picker.locator('.tm-comment-loading').waitFor();
         await p.waitForTimeout(250);
       }
       const gps=picker.locator('.tm-nearby-search');
       const fix=theme==='dark'?gps:search;
       await fix.waitFor();
       await shot('loading');
       assert.equal(catalogReads,1);
       const before=await fix.boundingBox();
       await p.mouse.move(before.x+before.width/2,before.y+before.height/2);
       await p.mouse.down();
       catalog.resolve();
       await picker.getByText('Chùa Cầu',{exact:true}).waitFor();
       await p.waitForTimeout(250);
       const after=await fix.boundingBox();
       await p.mouse.up();
       await p.waitForTimeout(180);
       const calls=await p.evaluate(()=>window.locateRequests.length);
       const focused=await search.evaluate(el=>document.activeElement===el);
       console.log('DEMAND',engine.name(),theme,'before',beforePicker,'jump',after.y-before.y,'gps',calls,'focus',focused);
       await shot('ready');
       if(variant==='before'){assert.equal(beforePicker,1);return}
       assert.equal(beforePicker,0);
       assert(Math.abs(after.y-before.y)<1);
       assert.equal(calls,Number(theme==='dark'));
       if(theme==='light')assert(focused);
       else await p.evaluate(()=>window.locateRequests[0].fail({code:1}));
       await search.fill('chua cau');
       await picker.getByRole('button',{name:'Chùa Cầu'}).click();
       await trigger.click();
       await picker.locator('.tm-browse-places').click();
       await picker.locator('button[aria-pressed=true]').waitFor();
       await p.keyboard.press('Escape');
       await search.waitFor({state:'hidden'});
       assert(await trigger.evaluate(el=>el===document.activeElement));
       assert(await dialog.isVisible());
       assert.equal(await field.inputValue(),draft);
       assert.equal(catalogReads,1);
       assert.equal(submitted.length,0);
       await dialog.locator('.tm-comment-field button').click();
       await dialog.locator('.tm-reply a[href="/places/place-0"]').waitFor();
       assert.equal(submitted.length,1);
       assert.deepEqual(submitted[0].placeIds,['place-0']);
       assert.deepEqual(errors,[]);
       return;
     }
     if(sourcePlace){
       if(!delaySource)await picker.getByText('Làng gốm Thanh Hà',{exact:true}).waitFor();
       const source=picker.getByRole('button',{name,exact:true});
       await shot('initial');
       if(variant==='before'){
         assert.equal(await source.count(),0);
         assert.equal(await picker.getByText('Trong bài viết').count(),0);
         console.log('BASELINE custom post location absent',engine.name(),theme);
         return;
       }
       await picker.getByText('Trong bài viết',{exact:true}).waitFor();
       assert.equal(await picker.locator('button[aria-pressed]').count(),delaySource?0:1);
       assert.equal(await source.count(),1);
       assert.equal(await picker.getByText('Làng gốm Thanh Hà',{exact:true}).count(),delaySource?0:1);
       assert.equal(await chips.count(),0);
       assert.equal(await p.evaluate(()=>window.locateRequests.length),0);
       if(theme==='dark'){
         await search.fill('bach dang');
         await source.waitFor();
         await search.fill('khong lien quan');
         assert.equal(await source.count(),0);
         await search.fill('quan mo');
         await source.waitFor();
       }else{
         await picker.locator('.tm-nearby-search').click();
         assert.equal(await p.evaluate(()=>window.locateRequests.length),1);
       }
       await source.click();
       await search.waitFor({state:'hidden'});
       catalog.resolve();
       assert.equal(await chips.count(),1);
       assert.equal(await field.inputValue(),draft);
       assert.equal(submitted.length,0);
       await trigger.click();
       assert.equal(await source.count(),0);
       if(theme==='light'){
         await p.evaluate(()=>window.locateRequests[0].ok({coords:{latitude:14.60064,longitude:108.29088,accuracy:10}}));
         await p.waitForTimeout(250);
         assert.equal(await search.inputValue(),'');
       }
       await picker.getByText('Làng gốm Thanh Hà',{exact:true}).click();
       await search.waitFor({state:'hidden'});
       assert.equal(await chips.count(),2);
       await dialog.getByRole('button',{name:'Sửa địa điểm '+name}).click();
       assert.equal(await search.inputValue(),name);
       const corrected='Cổng sau '+name;
       await search.fill(corrected);
       await picker.locator('.tm-comment-custom').click();
       await search.waitFor({state:'hidden'});
       await p.waitForTimeout(400);
       await shot('edited');
       const close=p.locator('.tm-dialog-post-detail .tm-dialog-header button:last-child');
       const state=await close.evaluate(el=>{
         const rect=el.getBoundingClientRect();
         const visible=el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
         return {visible,scroll:el.closest('dialog').scrollTop};
       });
       console.log('HEADER',engine.name(),theme,state);
       if(priorHeader){
         assert.equal(state.visible,false);
         return;
       }
       assert.deepEqual(state,{visible:true,scroll:0});
       assert.equal(await p.evaluate(()=>window.locateRequests.length),theme==='dark'?0:1);
       assert.equal(submitted.length,0);
       await dialog.locator('.tm-comment-field button').click();
       await dialog.locator('.tm-reply-meeting a').filter({hasText:corrected}).waitFor();
       assert.equal(submitted.length,1);
       assert.deepEqual(submitted[0].placeNames,[corrected]);
       assert.deepEqual(submitted[0].placeIds,['place-3']);
       assert.equal(submitted[0].body,draft);
       await close.click();
       await dialog.waitFor({state:'detached'});
       await p.waitForURL('**/community');
       assert.deepEqual(errors,[]);
       console.log('PASS custom post location + tagged venue',engine.name(),theme);
       return;
     }
     if(editVenue){
       const venue=picker.locator('[data-meeting-venue]');
       const choose=async text=>{
         await search.fill(text);
         await venue.filter({hasText:text}).first().click();
         await search.waitFor({state:'hidden'});
       };
       await choose(places[0].name);
       await trigger.click();
       await choose(places[1].name);
       const extra=theme==='light'?['Bến xe','Cổng sau']:[];
       for(const label of extra){
         await trigger.click();
         await search.fill(label);
         await picker.locator('.tm-comment-custom').click();
         await search.waitFor({state:'hidden'});
       }
       const edit=label=>dialog.getByRole('button',{name:'Sửa địa điểm '+label,exact:true});
       await p.waitForTimeout(250);
       await shot('attached');
       if(variant==='before'){
         assert.equal(await edit(places[0].name).count(),0);
         await dialog.getByRole('button',{name:'Bỏ địa điểm '+places[0].name}).click();
         assert.equal(await chips.count(),1+extra.length);
         return;
       }
       await edit(places[0].name).click();
       assert.equal(await search.inputValue(),places[0].name);
       await search.fill('Thử đổi');
       await search.press('Escape');
       await search.waitFor({state:'hidden'});
       await edit(places[0].name).click();
       assert.equal(await search.inputValue(),places[0].name);
       await search.fill(places[1].name);
       await venue.filter({hasText:places[1].name}).first().waitFor();
       assert(await venue.filter({hasText:places[1].name}).first().isDisabled());
       if(extra.length){
         await search.fill(extra[0]);
         assert(await picker.locator('.tm-comment-custom').isDisabled());
       }
       await choose(places[3].name);
       assert.equal(await chips.count(),2+extra.length);
       assert.equal(await chips.first().textContent(),places[3].name);
       await edit(places[1].name).click();
       await search.fill(name);
       await simulateViewport(p,390,844,47,34,0,0,510);
       await search.press('Enter');
       assert.equal(submitted.length,0);
       await p.waitForTimeout(250);
       await shot('replace');
       await picker.locator('.tm-comment-custom').click();
       await simulateViewport(p,390,844,47,34,0,0,844);
       await edit(name).waitFor();
       assert.equal(await chips.count(),2+extra.length);
       assert.equal(await field.inputValue(),draft);
       assert.equal(submitted.length,0);
       await dialog.locator('.tm-comment-field button').click();
       await dialog.locator('[data-reply-id=reply]').waitFor();
       assert.equal(submitted.length,1);
       assert.deepEqual(submitted[0].placeIds,['place-3']);
       assert.deepEqual(submitted[0].placeNames,[...extra,name]);
       assert.equal(submitted[0].body,draft);
       assert.deepEqual(errors,[]);
       console.log('PASS replace venue, cancel, duplicate guard and manual address',engine.name(),theme);
       return;
     }
     if(editPlace){
       const other=theme==='light'?['Bến xe','Cổng sau','Hẻm số 2']:[];
       for(const [i,text] of [name,...other].entries()){
         if(i)await trigger.click();
         await search.fill(text);
         await picker.locator('.tm-comment-custom').click();
         await search.waitFor({state:'hidden'});
       }
       const count=other.length+1;
       const edit=dialog.getByRole('button',{name:'Sửa địa điểm '+name,exact:true});
       await p.waitForTimeout(200);
       await shot('attached');
       if(variant==='before'){
         assert.equal(await edit.count(),0);
         await chips.first().click();
         assert.equal(await chips.count(),count-1);
         console.log('PASS old chip removes label',engine.name(),theme);
         return;
       }
       await edit.click();
       await search.waitFor();
       assert.equal(await search.inputValue(),name);
       await search.fill('Chưa lưu');
       await search.press('Escape');
       await search.waitFor({state:'hidden'});
       await edit.click();
       assert.equal(await search.inputValue(),name);
       const update=picker.locator('.tm-comment-custom');
       if(other.length){
         await search.fill(other[0]);
         assert(await update.isDisabled());
       }
       const corrected=name.replace('12','21');
       await search.fill(corrected);
       await simulateViewport(p,390,844,47,34,0,0,510);
       await search.press('Enter');
       assert.equal(await chips.count(),count);
       assert.equal(submitted.length,0);
       await p.waitForTimeout(300);
       await shot('editing');
       await update.click();
       await simulateViewport(p,390,844,47,34,0,0,844);
       await search.waitFor({state:'hidden'});
       assert.equal(await chips.count(),count);
       const revised=dialog.getByRole('button',{name:'Sửa địa điểm '+corrected,exact:true});
       await revised.waitFor();
       if(other.length){
         await revised.click();
         await search.fill('chua cau');
         await picker.locator('.tm-comment-replace').click();
         assert.equal(await chips.count(),4);
       }
       assert.equal(await field.inputValue(),draft);
       assert.equal(submitted.length,0);
       await dialog.locator('.tm-comment-field button').click();
       await dialog.locator('[data-reply-id=reply]').waitFor();
       assert.equal(submitted.length,1);
       assert.deepEqual(submitted[0].placeNames,other.length?other:[corrected]);
       assert.deepEqual(submitted[0].placeIds,other.length?['place-0']:[]);
       assert.deepEqual(errors,[]);
       console.log('PASS edit, cancel, publish',engine.name(),theme);
       return;
     }
     if(slow){
       const typed=theme==='dark'?'chua cau':'Chùa Cầu';
       const other=theme==='dark'?[]:['Bến xe','Nhà khách','12 Lê Lợi'];
       for(const [i,text] of [typed,...other].entries()){
         if(i)await trigger.click();
         await search.fill(text);
         await picker.locator('.tm-comment-custom').click();
         await search.waitFor({state:'hidden'});
       }
       await trigger.click();
       await search.fill('chua cau');
       assert.equal(await chips.count(),other.length+1);
       assert.equal(submitted.length,0);
       if(process.argv.includes('--retry')){
         await picker.getByRole('button',{name:'Tải lại gợi ý'}).click();
         assert.equal(await search.inputValue(),'chua cau');
       }
       catalog.resolve();
       const place=picker.locator('button[aria-pressed]').filter({hasText:'Chùa Cầu'});
       await place.waitFor();
       await p.waitForTimeout(250);
       assert.equal(await search.inputValue(),'chua cau');
       assert.equal(await chips.count(),other.length+1);
       assert.equal(await chips.first().innerText(),typed);
       await shot('replacement');
       const disabled=await place.isDisabled();
       if(!disabled)await place.click();
       else await p.keyboard.press('Escape');
       await search.waitFor({state:'hidden'});
       await p.waitForTimeout(200);
       await shot('chips');
       console.log(engine.name(),theme,variant,'disabled',disabled,'chips',await chips.count());
       if(variant==='before'){
         assert.equal(disabled,other.length===3);
         assert.equal(await chips.count(),other.length?4:2);
         return;
       }
       assert(!disabled);
       assert.equal(await chips.count(),1+other.length);
       assert.equal(await field.inputValue(),draft);
       assert.equal(submitted.length,0);
       await dialog.locator('.tm-comment-field button').click();
       await dialog.locator('[data-reply-id=reply]').waitFor();
       assert.equal(submitted.length,1);
       assert.deepEqual(submitted[0].placeIds,['place-0']);
       assert.deepEqual(submitted[0].placeNames??[],other);
       assert.equal(catalogReads,process.argv.includes('--retry')?2:1);
       assert.deepEqual(errors,[]);
       return;
     }
     await shot('initial');
     if(variant==='before'){assert.equal(await search.count(),0);return}
     if(nearby){
       await checkNearby(p,picker,search,shot);
       assert.equal(await chips.count(),0);
       assert.equal(submitted.length,0);
       await picker.locator('.tm-nearby-search').click();
       await p.keyboard.press('Escape');
       await picker.locator('.tm-nearby-search').waitFor({state:'detached'});
       await trigger.click();
       await p.evaluate(()=>window.locateRequests.at(-1).ok({coords:{latitude:14.60064,longitude:108.29088,accuracy:10}}));
       await p.waitForTimeout(150);
       assert.equal(await search.inputValue(),'');
       console.log('PASS nearby comment',engine.name(),theme);
     }
     // Keyboard input can arrive before the asynchronously dispatched toggle event.
     await p.keyboard.press('Escape');
     await search.waitFor({state:'hidden'});
     await picker.evaluate(node=>{
       node.querySelector('summary').click();
       const input=node.querySelector('input');
       Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'chua cau');
       input.dispatchEvent(new Event('input',{bubbles:true}));
     });
     await p.waitForTimeout(350);
     assert.equal(await search.inputValue(),'chua cau');
     await picker.getByRole('button',{name:'Chùa Cầu'}).click();
     await trigger.click();
     assert.equal(await search.inputValue(),'');
     await search.fill(name);
     await simulateViewport(p,390,844,47,34,0,0,510);
     await shot('custom');
     await search.press('Enter');
     assert.equal(submitted.length,0);
     await picker.locator('button').filter({hasText:name}).click();
     await simulateViewport(p,390,844,47,34,0,0,844);
     assert.equal(await chips.count(),2);
     assert.equal(await field.inputValue(),draft);
     await p.keyboard.press('Escape');
     await p.locator('.tm-dialog-post-detail').waitFor({state:'detached'});
     await p.locator('.tm-feed [aria-label="Thảo luận"]').first().click();
     await chips.nth(1).waitFor();
     assert.equal(await field.inputValue(),draft);
     const removeTyped=dialog.getByRole('button',{name:'Bỏ địa điểm '+name,exact:true});
     await removeTyped.click();
     assert.equal(await chips.count(),1,'Removing the typed pin must leave only the catalog venue');
     await trigger.click();
     assert.equal(await search.inputValue(),'');
     await denyBeforeTyping(p,picker);
     await search.fill(name);
     await picker.locator('button').filter({hasText:name}).click();
     await dialog.locator('.tm-comment-field button').click();
     const reply=dialog.locator('[data-reply-id=reply]');
     await reply.waitFor();
     const map=reply.locator('a[href^="https://www.google.com/maps/search/"]');
     assert.equal(new URL(await map.getAttribute('href')).searchParams.get('query'),name);
     assert.equal(await reply.locator('a[href="/places/place-0"]').count(),1);
     assert.equal(submitted.length,1);
     assert.deepEqual(submitted[0].placeIds,['place-0']);
     assert.deepEqual(submitted[0].placeNames,[name]);
     await openTestMap(p,map,name);
     assert.equal(submitted[0].body,draft);
     await p.waitForLoadState('networkidle');
     await shot('sent');
     assert.deepEqual(errors,[]);
     console.log(engine.name(),theme,'custom comment passed');
     return;
   }
   if(typingPicker){
     const picker=dialog.locator('.tm-discussion-picker');
     const trigger=picker.locator('summary'),menu=picker.locator('.tm-action-menu-panel');
     const draft='Gặp nhau ở bến thuyền lúc 17 giờ.';
     await field.fill(draft);
     for(const [w,h,top,bottom,side,offset,visible] of [
       [390,844,47,34,0,0,510],[390,844,47,34,0,40,410],[320,568,20,0,0,0,288],
       [844,390,0,21,47,15,175],[568,320,0,0,0,0,160]
     ]){
       await field.focus();
       await simulateViewport(p,w,h,top,bottom,side,offset,visible);
       await trigger.click();
       await menu.waitFor();
       await p.waitForTimeout(250);
       await menu.evaluate(el=>{el.scrollTop=0});
       const measure=()=>menu.evaluate((el,{side,top,offset,visible})=>{
         const {x,y,right,bottom,height}=el.getBoundingClientRect();
         const hit=el.contains(document.elementFromPoint(x+36,y+26));
         return {x,y,right,bottom,height,hit,ok:hit&&x>=side-1&&right<=innerWidth-side+1&&y>=offset+top-1&&bottom<=offset+visible+1};
       },{side,top,offset,visible});
       const result=await measure();
       report.matrix.push({w,h,offset,visible,...result});
       await shot('open-'+report.matrix.length);
       if(variant==='after'&&result.ok){
         // Close and reopen the keyboard without dismissing the list.
         await simulateViewport(p,w,h,top,bottom,side,0,h);
         assert(await menu.isVisible());
         await simulateViewport(p,w,h,top,bottom,side,offset,visible);
         assert((await measure()).ok);
         await picker.locator('.tm-browse-places').click();
         await picker.locator('button[aria-pressed]').last().waitFor();
         const last=picker.locator('button').last();
         await menu.evaluate(el=>{el.scrollTop=el.scrollHeight});
         const target=await last.boundingBox();
         assert(target && target.y+target.height<=offset+visible+1);
         await p.mouse.click(target.x+target.width/2,target.y+target.height/2);
         await menu.waitFor({state:'hidden'});
         assert.equal(await chips.count(),1);
         assert.equal(await chips.first().textContent(),places.at(-1).name);
         await chips.first().getByRole('button',{name:/Bỏ địa điểm/}).click();
         assert.equal(await chips.count(),0);
       }else await trigger.click();
       assert.equal(await field.inputValue(),draft);
       assert.equal(submitted.length,0);
     }
     await writeFile(out+'/report.json',JSON.stringify(report,null,2));
     console.log(engine.name(),theme,report.matrix.map(r=>Number(r.ok)).join(''));
     assert.deepEqual(errors,[]);
     if(variant==='after')assert(report.matrix.every(row=>row.ok));
     return;
   }
   if(tagged){
     await simulateViewport(p,390,844,47,34,0,0,844);
     const picker=dialog.locator('.tm-discussion-picker');
     for(let i=0;i<4;i++){
       await picker.locator('summary').click();
       if(variant==='after')await picker.locator('.tm-browse-places').click();
       const next=picker.locator('button[aria-pressed]').nth(i);
       await next.waitFor();
       await p.waitForTimeout(240);
       const reachable=await next.evaluate(el=>{
         const box=el.getBoundingClientRect();
         return el.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
       });
       await shot('picker-'+(i+1));
       console.log(engine.name(),theme,'choice',i+1,reachable);
       if(!reachable&&variant==='before'){
         assert.equal(i,1);
         assert.equal(submitted.length,0);
         return;
       }
       assert(reachable);
       await next.click();
       await chips.nth(i).waitFor();
     }
   }
   let draft=multiline?'Hẹn ở Chùa Cầu lúc 17 giờ.\nĐi dọc bờ sông rồi ghé chợ đêm nhé.\n'.repeat(5)+'Gặp nhau ở cổng chợ lúc':'Hẹn ở Chùa Cầu';
   await field.fill(draft);
   if(multiline)await field.press('Control+End');
   const start=media;
   for(const [w,h,top,bottom,side,offset,visible] of [
    [390,844,47,34,0,0,844],[390,844,47,34,0,0,510],[390,844,47,34,0,40,410],
    [320,568,20,0,0,0,288],[844,390,0,21,47,15,175],[568,320,0,0,0,0,160],
    ...(tagged?[[844,390,0,21,47,15,220],[320,568,20,0,0,0,260]]:[]),
    [390,844,47,34,0,0,844]
   ]){
    await simulateViewport(p,w,h,top,bottom,side,offset,visible);
    if(multiline){
      assert(await field.evaluate(f=>f===document.activeElement && f.selectionEnd===f.value.length));
      const key=(tagged?' 17:30 :)':' 17:30!')[report.matrix.length];
      await p.keyboard.type(key);
      draft+=key;
      await p.waitForTimeout(100);
    }
    const result=await field.evaluate((field,{top,bottom,side,offset,visible})=>{
      const d=field.closest('dialog');
      const bounds=[side,offset+top,innerWidth-side,offset+visible-(visible===innerHeight?bottom:0)];
      const controls=[field,field.closest('form').querySelector('.tm-attachment-trigger'),...d.querySelectorAll('.tm-dialog-header button'),d.querySelector('.tm-heart')].map(el=>{
       const {x,y,width,height,right,bottom}=el.getBoundingClientRect();
       return {x,y,width,height,ok:x>=bounds[0]-1&&y>=bounds[1]-1&&right<=bounds[2]+1&&bottom<=bounds[3]+1&&el.contains(document.elementFromPoint(x+width/2,y+height/2))};
      });
      return {bounds,controls,mode:d.dataset.keyboard,
        padding:parseFloat(getComputedStyle(field).paddingInlineEnd),
        lastLineGap:field.scrollHeight-field.clientHeight-field.scrollTop};
    },{top,bottom,side,offset,visible});
    assert.equal(await field.inputValue(),draft);
    if(tagged){
      assert.equal(await chips.count(),4);
      assert(await field.evaluate(field=>{
        const list=field.closest('form').querySelector('.tm-comment-chips');
        const rect=list.getBoundingClientRect(),input=field.getBoundingClientRect();
        return rect.bottom<=visualViewport.height+visualViewport.offsetTop+1
          &&(rect.top>=input.bottom-1||rect.right<=input.left+1)
          &&list.contains(document.elementFromPoint(rect.left+24,rect.top+22));
      }));
    }
    report.matrix.push({w,h,offset,visible,...result});
    await shot('comment-'+report.matrix.length);
   }
   if(tagged){
     assert.equal(submitted.length,0);
     const picker=dialog.locator('.tm-discussion-picker');
     await picker.locator('summary').click();
     await picker.locator('.tm-browse-places').click();
     assert(await picker.locator('button[aria-pressed]').nth(4).isDisabled());
     await p.keyboard.press('Escape');
     await chips.nth(2).getByRole('button',{name:/Bỏ địa điểm/}).click();
     assert.equal(await chips.count(),3);
     await picker.locator('summary').click();
     await picker.locator('.tm-browse-places').click();
     await picker.locator('button[aria-pressed]').nth(4).click();
     assert.equal(await chips.count(),4);
     await dialog.locator('.tm-comment-field button').click();
     await p.waitForFunction(()=>document.querySelector('.tm-comment-field textarea')?.value==='');
     const reply=dialog.locator('[data-reply-id=reply]');
     await reply.waitFor();
     assert.equal(await reply.locator('.tm-reply-copy p').textContent(),draft);
     await p.waitForLoadState('networkidle');
     assert.equal(submitted.length,1);
     assert.equal(submitted[0].body,draft);
     assert.deepEqual(submitted[0].placeIds,['place-0','place-1','place-3','place-4']);
     assert.deepEqual(await reply.locator('.tm-post-locations a').evaluateAll(nodes=>nodes.map(a=>a.pathname)),
       submitted[0].placeIds.map(id=>'/places/'+id));
     if(variant==='after'&&process.argv.includes('--linked-layout')){
       for(const w of [320,390,768,1440]){
         await simulateViewport(p,w,844,0,0,0,0,844);
         const buttons=reply.locator('.tm-reply-venue button');
         assert.equal(await buttons.count(),4);
         for(const button of await buttons.all()){
           await button.scrollIntoViewIfNeeded();
           assert(await button.evaluate(node=>{
             const box=node.getBoundingClientRect(),link=node.previousElementSibling.getBoundingClientRect();
             return box.width>=44&&box.height>=44&&link.height>=44&&link.left>=0&&link.right<=box.left+1&&
               box.right<=innerWidth+1&&node.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
           }),engine.name()+' '+w+' venue hit target');
         }
         if(w<=390){
           const column=await buttons.evaluateAll(nodes=>nodes.map(n=>Math.round(n.getBoundingClientRect().right)));
           assert.equal(new Set(column).size,1,'Keep all four calendars aligned');
         }
         await shot('linked-layout-'+w);
       }
       console.log('PASS four venue links and calendar targets',engine.name(),theme);
     }
     assert.equal(await chips.count(),0);
   }
   report.extraMediaRequests=media-start;
   await writeFile(out+'/report.json',JSON.stringify(report,null,2));
   console.log(engine.name(),theme,report.matrix.map(r=>r.controls.map(c=>Number(c.ok)).join('')).join(' '));
   assert.deepEqual(errors,[]);
   if(variant==='after'){
     assert(report.matrix.every(row=>row.controls.every(c=>c.ok)));
     assert.equal(report.extraMediaRequests,0);
     for(const row of report.matrix){
       assert(row.padding>=row.controls[1].width,'text under send button');
       if(multiline)assert(row.lastLineGap<16,'last line scrolled out of view');
     }
   }
   return;
 }
 for(const [width,height,scale=1] of [[320,694],[390,720],[390,844],[768,694],[768,720],[820,694],[959,720],[1024,694],[1280,720],[1536,694],[1536,720],[1536,694,1.25],[1536,720,1.5],[1920,1080],[2560,1440]]){
   await p.setViewportSize({width,height});
   await p.evaluate(zoom=>{
     document.documentElement.style.zoom=String(zoom);
     for(const el of document.querySelectorAll('dialog,dialog *'))if(el.scrollTop)el.scrollTop=0;
   },scale);
   await p.waitForTimeout(130);
   const actions=dialog.locator('.tm-post-actions');
   const row=await actions.evaluate(el=>{
    const buttons=[...el.querySelectorAll('button')];
    const hit=buttons.map(b=>{
      const r=b.getBoundingClientRect();
      const valid=[r.top+2,r.bottom-2].every(y=>b.contains(document.elementFromPoint(r.left+r.width/2,y)));
      return {valid,cssHeight:b.offsetHeight};
    });
    return {width:innerWidth,height:innerHeight,zoom:document.documentElement.style.zoom,hit,scrollWidth:el.scrollWidth-el.clientWidth};
   });
   if([320,768,1536].includes(width)&&height===694)await shot('initial-'+width+'-'+scale);
   const heart=actions.locator('.tm-heart');await heart.focus();
   await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');
   row.wrapped=await actions.evaluate(el=>new Set([...el.querySelectorAll('button')].map(b=>Math.round(b.getBoundingClientRect().y))).size>1);
   row.focus=await heart.evaluate(el=>el===document.activeElement);
   report.matrix.push(row);
   if([320,768,1536].includes(width)&&height===694)await shot(width+'-'+scale);
 }
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 const failed=report.matrix.filter(x=>x.wrapped||!x.focus||x.hit.length<5||x.hit.some(y=>!y.valid||y.cssHeight<44)||x.scrollWidth>1);
 console.log(engine.name(),theme,failed.map(x=>x.width+'x'+x.height+'@'+x.zoom));
 if(variant==='after'){assert.deepEqual(errors,[]);assert.equal(failed.length,0)}
}finally{if(tabs)await tabs.close();else await b.close()}
}
try{
 await srv.listen();
 for(const engine of (!nativeMap&&!finger&&process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]))
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
}finally{await srv.close()}
