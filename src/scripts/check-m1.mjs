// QA only. Run inside the canonical ephemeral Firebase demo with a disposable loopback PFX.
import { mkdir,writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {build,preview} from 'vite';
assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
const audienceCase=process.argv.includes('--audience');
const rotationCase=process.argv.includes('--rotation');
const typingCase=process.argv.includes('--typing');
const sizeCase=process.argv.includes('--size');
const discussionCase=process.argv.includes('--discussion');
const desktopCase=process.argv.includes('--desktop');
const tabsCase=process.argv.includes('--tabs');
const heartsCase=process.argv.includes('--hearts');
const menusCase=process.argv.includes('--menus');
const pinsCase=process.argv.includes('--pins');
const pilotCase=process.argv.includes('--pilot');
const chatMotion=process.argv.includes('--chat-motion');
const sortMotion=process.argv.includes('--sort-motion');
const composeCase=process.argv.includes('--compose');
const searchMotion=process.argv.includes('--search-motion');
const motionCase=process.argv.includes('--motion');
if(process.env.TRIPMATE_NEXT==='disc' && process.env.TRIPMATE_STAGE==='d2-story')process.env.VITE_TRIPMATE_DISC_OPENING='story';
const pixelCase=process.argv.includes('--pixel');
const previewCase=process.argv.includes('--preview') || process.argv.includes('--preview-smoke');
if (!previewCase && !process.argv.includes('--a11y') && !process.argv.includes('--usage') && !process.argv.includes('--handoff') && !process.argv.includes('--phases') && !process.argv.includes('--together') && !process.argv.includes('--offline') && !process.argv.includes('--prep') && !process.argv.includes('--near') && !process.argv.includes('--maplink') && !process.argv.includes('--ideas')) process.env.TRIPMATE_TEAM_IDEAS='off';
if (!previewCase && !process.argv.includes('--a11y') && !process.argv.includes('--usage') && !process.argv.includes('--handoff') && !process.argv.includes('--phases') && !process.argv.includes('--together') && !process.argv.includes('--rounds') && !process.argv.includes('--ideas')) process.env.TRIPMATE_GROUP_ROUNDS='off';
if (!previewCase && !process.argv.includes('--a11y') && !process.argv.includes('--usage') && !process.argv.includes('--handoff') && !process.argv.includes('--phases') && !process.argv.includes('--offline') && !process.argv.includes('--together') && !process.argv.includes('--mine') && !process.argv.includes('--deposit') && !process.argv.includes('--limits') && !process.argv.includes('--fund') && !process.argv.includes('--split') && !process.argv.includes('--finance') && !process.argv.includes('--ideas')) process.env.TRIPMATE_TWO_PARTY_FINANCE='off';
const tabPath=process.argv.includes('--tab-path');
const a11yCase=process.argv.includes('--a11y')||tabPath;
const directoryCase=process.argv.includes('--directory');
const usageCase=process.argv.includes('--usage');
const handoffCase=process.argv.includes('--handoff');
const manualplanCase=process.argv.includes('--manualplan');
const constraintsCase=process.argv.includes('--constraints');
const routecheckCase=process.argv.includes('--routecheck');
const weekendCase=process.argv.includes('--weekend');
const phasesCase=process.argv.includes('--phases');
const offlineCase=process.argv.includes('--offline');
const rankingCase=process.argv.includes('--ranking');
const offersCase=process.argv.includes('--offers');
const questionsCase=process.argv.includes('--questions');
const footprintsCase=process.argv.includes('--footprints');
const recapCase=process.argv.includes('--recap');
const consentCase=process.argv.includes('--consent');
const maplinkCase=process.argv.includes('--maplink');
const remixCase=process.argv.includes('--remix');
const togetherCase=process.argv.includes('--together');
const prepCase=process.argv.includes('--prep');
const mineCase=process.argv.includes('--mine');
const nearCase=process.argv.includes('--near');
const depositCase=process.argv.includes('--deposit');
const limitsCase=process.argv.includes('--limits');
const fundCase=process.argv.includes('--fund');
const splitCase=process.argv.includes('--split');
const ideasCase=process.argv.includes('--ideas');
const roundsCase=process.argv.includes('--rounds');
const financeCase=process.argv.includes('--finance');
const liveCase=process.argv.includes('--live');
const frameCase=process.argv.includes('--frame');
const skipCase=process.argv.includes('--skip');
const townsCase=process.argv.includes('--towns');
const shelfCase=process.argv.includes('--shelf'),observeShelf=process.argv.includes('--observe-shelf');
const starterCase=process.argv.includes('--starter'),observeStarter=process.argv.includes('--observe-starter');
const filmCase=process.argv.includes('--film');
const priorityCase=process.argv.includes('--priority'),oldPriority=process.argv.includes('--old-priority');
const pinCase=process.argv.includes('--pin'),observePin=process.argv.includes('--observe-pin');
const totalsCase=process.argv.includes('--totals'),oldTotals=process.argv.includes('--old-totals');
const readerCase=process.argv.includes('--reader');
const yearCase=process.argv.includes('--year');
const navCase=process.argv.includes('--navigation'),observeNav=process.argv.includes('--observe-nav');
const midnightCase=process.argv.includes('--midnight'),observeMidnight=process.argv.includes('--observe-midnight');
const storageCase=process.argv.includes('--storage');
const exportCase=process.argv.includes('--export');
const ledgerCase=process.argv.includes('--ledger');
const clashCase=process.argv.includes('--clash'),priorClash=process.argv.includes('--prior-clash');
const editCase=process.argv.includes('--edit-post');
const hideCase=process.argv.includes('--hide');
const arrangeCase=process.argv.includes('--arrange');
const calendarCase=process.argv.includes('--calendar');
const lockCase=process.argv.includes('--locks');
const withdrawal=process.argv.includes('--withdrawal');
const albumCase=process.argv.includes('--album');
const membersCase=process.argv.includes('--members');
const accountCase=process.argv.includes('--account');
const profileCase=process.argv.includes('--profile');
const inboxCase=process.argv.includes('--inbox');
const purposeCase=process.argv.includes('--purpose');
const guidesCase=process.argv.includes('--guides');
const saved=process.argv.includes('--saved');
const facts=process.argv.includes('--facts');
const filters=process.argv.includes('--filters');
const community=process.argv.includes('--community');
const access=process.argv.includes('--access');
const faults=process.argv.includes('--faults');
const flow=process.argv.includes('--flow');
const deep=process.argv.includes('--deep');
const shell=process.argv.includes('--shell');
const stories=process.argv.includes('--stories');
const review=process.argv.includes('--review');
const before=process.argv.includes('--before');
const baseURL=previewCase && process.env.TRIPMATE_TM94==='admin'?'https://localhost:4173':'https://127.0.0.1:4173',out='.local/m1/'+(pixelCase?'pixel':audienceCase?'audience':rotationCase?'rotation':typingCase?'typing':sizeCase?'size':discussionCase?'discussion':desktopCase?'desktop':tabsCase?'tabs':heartsCase?'hearts':menusCase?'menus':pinsCase?'pins':pilotCase?'pilot':composeCase?'compose':sortMotion?'sort-motion':chatMotion?'chat-motion':searchMotion?'search-motion':motionCase?'motion':previewCase?'preview':tabPath?'tab-path':a11yCase?'a11y':directoryCase?'directory':usageCase?'usage':handoffCase?'handoff':manualplanCase?'manualplan':constraintsCase?'constraints':routecheckCase?'routecheck':weekendCase?'weekend':phasesCase?'phases':offlineCase?'offline':rankingCase?'ranking':offersCase?'offers':questionsCase?'questions':footprintsCase?'footprints':recapCase?'recap':consentCase?'consent':maplinkCase?'maplink':remixCase?'remix':togetherCase?'together':prepCase?'prep':mineCase?'mine':nearCase?'near':depositCase?'deposit':limitsCase?'limits':fundCase?'fund':splitCase?'split':ideasCase?'ideas':roundsCase?'rounds':financeCase?'finance':liveCase?'live':frameCase?(process.argv.includes('--observe-frame')?'frame-old':'frame'):skipCase?'skip':townsCase?'towns':shelfCase?(observeShelf?'shelf-old':'shelf'):starterCase?(observeStarter?'starter-old':'starter'):filmCase?(before?'film-m0':'film'):priorityCase?(oldPriority?'priority-old':'priority'):pinCase?(observePin?'pin-old':'pin'):totalsCase?(oldTotals?'totals-old':'totals'):readerCase?'reader':yearCase?'year':navCase?(observeNav?'navigation-old':'navigation'):midnightCase?(observeMidnight?'midnight-old':'midnight'):storageCase?'storage':exportCase?'export':ledgerCase?(before?'ledger-m0':'ledger'):clashCase?(priorClash?(before?'clash-m0':'clash-before'):'clash'):editCase?'edit-post':hideCase?'hide':arrangeCase?'arrange':calendarCase?'calendar':lockCase?'locks':withdrawal?'withdrawal':albumCase?'album':membersCase?'members':accountCase?'account':profileCase?'profile':inboxCase?'inbox':purposeCase?'purpose':guidesCase?'guides':saved?'saved':facts?'facts':filters?'filters':community?'community':access?'access':faults?'faults':stories?'stories':shell?'shell':review?'review':deep?'deep':flow?'journey':before?'before':'after')+'/';
const pfx=Buffer.from(process.env.TRIPMATE_REVIEW_PFX,'base64');
delete process.env.TRIPMATE_REVIEW_PFX;
await mkdir(out,{recursive:true});
Object.assign(process.env,{HOST:'127.0.0.1',PORT:'8787',TRIPMATE_UX_TEN:'1',TRIPMATE_STORIES_ENABLED:'true',TRIPMATE_PUBLIC_BROWSING:'true',TRIPMATE_AUTH_ORIGINS:'http://127.0.0.1:4173',VITE_API_BASE_URL:'',VITE_FIREBASE_PROJECT_ID:process.env.GCLOUD_PROJECT,VITE_FIREBASE_AUTH_EMULATOR_URL:'same-origin',VITE_FIRESTORE_EMULATOR_PORT:'19830', VITE_FIREBASE_API_KEY:'local-emulator',VITE_FIREBASE_APP_ID:'demo-local',VITE_FIREBASE_AUTH_DOMAIN:'127.0.0.1'});
const reviewListen=previewCase || pixelCase || tabPath || ledgerCase || audienceCase || typingCase || composeCase || sortMotion || chatMotion;
if(reviewListen)process.env.VITE_FIRESTORE_REVIEW_PROXY='same-origin';
if(previewCase){
  if(process.env.TRIPMATE_NEXT==='solo')process.env.VITE_TRIPMATE_SUGGESTIONS='off';
  for(const name of Object.keys(process.env)){
    if(/^(?:TRIPMATE_(?:AUDIT_|OTP_|AUTH_OTP|MEDIA_)|VITE_.*(?:SECRET|TOKEN|MAPBOX|GOOGLE_MAPS)|RESEND_API_KEY)/.test(name))delete process.env[name];
  }
}
if(phasesCase && !process.argv.includes('--capture'))process.env.VITE_TRIPMATE_LOCAL_OUTLOOK='on';
process.env.TRIPMATE_TODAY_INDEX??='on';
const seed=execFileSync(process.execPath,['--experimental-strip-types','scripts/seed-beta2-demo.mjs'],{encoding:'utf8'});
const f=JSON.parse(seed.slice(seed.indexOf('{')));
const root=before?process.env.TRIPMATE_REVIEW_BASE+'/apps/web':'apps/web';
// Vite leaves old hashes in output directories outside the app root by default.
// Its Windows preview checks filename case using a directory scan on each request.
// Keep this disposable build separate from other review modes and existing data.
const tm94Build=previewCase && !!process.env.TRIPMATE_TM94;
const config={root,mode:'device-review',envDir:false,logLevel:'error',build:tm94Build
  ?{outDir:'../../.local/tm94/web-dist',emptyOutDir:true}
  :{outDir:'../../.local/m1-build',emptyOutDir:true}};
if(previewCase && process.env.TRIPMATE_TM94==='today'){
  // QA build only. Count adds/removals for all Zustand stores, without copying any state.
  config.plugins=[{name:'qa-store-subscriptions',enforce:'pre',transform(code,id){
    if(!id.replaceAll('\\','/').endsWith('/zustand/esm/vanilla.mjs'))return;
    const instrumented=code.replace('listeners.add(listener);',
      'const qa=globalThis.qaStore??={added:0,removed:0};qa.added++;listeners.add(listener);')
      .replace('return () => listeners.delete(listener);','return () => {const ok=listeners.delete(listener);if(ok)qa.removed++;return ok};');
    if(instrumented===code)throw new Error('Subscription probe needs updating');
    return instrumented;
  }}];
}
if(!process.argv.includes('--reuse'))await build(config);
// Match build-cloud-web.mjs for generated, content-addressed static assets only.
if(filmCase || ['timings','startup'].includes(process.env.TRIPMATE_TM94))config.plugins=[{name:'load-film-cache',configurePreviewServer(server){
  server.middlewares.use((req,res,next)=>{
    const immutable=/^\/assets\/[^/]+-[\w-]{8,16}\.(js|css|woff2|ttf|wasm)$/.test(req.url);
    // Match the one-hour Hosting rule on public assets for both comparison builds.
    if(immutable || (['timings','startup'].includes(process.env.TRIPMATE_TM94) && req.url.startsWith('/assets/'))){
      const cache=immutable?'public, max-age=31536000, immutable':'public, max-age=3600';
      const original=res.setHeader.bind(res);
      res.setHeader=(key,value)=>original(key,key.toLowerCase()==='cache-control'?cache:value);
      res.setHeader('Cache-Control',cache);
    }
    next();
  });
}}];
const serverOptions={host:'127.0.0.1',port:4173,strictPort:true,cors:false,
 // Let WebKit manage its own connection during page teardown. Isolate the
 // page at the server rather than intercepting every live request in Playwright.
 ...((typingCase || pixelCase) && {headers:{'Content-Security-Policy':"default-src 'self' blob: data:; connect-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'"}}),
 https:{pfx,passphrase:'',ALPNProtocols:['http/1.1']},proxy:{
 ...(reviewListen && {'^/google[.]firestore[.]v1[.]Firestore/':'http://127.0.0.1:19830'}),
 '^/v1/':{target:'http://127.0.0.1:8787',headers:{origin:'http://127.0.0.1:4173'}},
 '^/(identitytoolkit|securetoken)[.]googleapis[.]com/v1/':'http://127.0.0.1:19829',
 }};
const web=await preview({...config,preview:serverOptions}); if(flow || skipCase)process.env.TRIPMATE_DEMO_VISIT_AT='2026-12-26T07:40:00+07:00';
// Use the real OTP handlers, with outbound delivery replaced by a process-local
// mailbox scoped to the single ephemeral recipient. No code goes to disk.
const mail=new Map();let otpClockOffset=0;
if(accountCase){
  const {createRequire}=await import('node:module');
  const {serve}=createRequire(new URL('../services/api/server.ts',import.meta.url))('@hono/node-server');
  const {createAuthOtpHandler}=await import('../services/api/lib/service.mjs');
  const {getFirebaseAdmin}=await import('../services/api/lib/firebase-admin.mjs');
  const {createAuthority}=await import('../services/api/index.ts');
  const app=createAuthority({otp:createAuthOtpHandler({...getFirebaseAdmin(),emulatorMode:true,now:()=>Date.now()+otpClockOffset,sendMail:async message=>{
    if(message.to!==f.accounts[9])throw Error('Unexpected demo recipient');
    mail.set(message.purpose,message.code);
  }})});
  serve({fetch:app.fetch,hostname:'127.0.0.1',port:8787});
}else if(handoffCase || composeCase || previewCase){
  const {startMediaStore}=await import('./review-media-store.mjs');
  await startMediaStore(pfx,baseURL,composeCase || (previewCase && process.env.TRIPMATE_NEXT==='disc'));
  await import('../services/api/stage-vercel-workers.mjs');
  for(const flag of ['TEAM_IDEAS','GROUP_ROUNDS','TWO_PARTY_FINANCE','GROUP_ALBUM','GUIDE_REMIX'])process.env['TRIPMATE_'+flag]='on';
  const {createRequire}=await import('node:module');
  const {serve}=createRequire(new URL('../services/api/server.ts',import.meta.url))('@hono/node-server');
  const {createAuthority}=await import('../services/api/index.ts');
  if(previewCase)for(const flag of ['MEMBER_PRECONDITIONS','MANUAL_AGENDA','OFFLINE','RANKED_FEED','PLACE_OFFERS','QUESTION_PLACES','PROFILE_MAP'])process.env['TRIPMATE_'+flag]='on';
  if(previewCase && process.env.TRIPMATE_TM94 && process.env.TRIPMATE_TM94_OFFLINE!=='on')process.env.TRIPMATE_OFFLINE='off';
  let isolatedOtp;
  if(previewCase && process.env.TRIPMATE_TM94==='admin'){
    assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
    const {createAuthOtpHandler}=await import('../services/api/lib/service.mjs');
    const {getFirebaseAdmin,usesFirebaseEmulators}=await import('../services/api/lib/firebase-admin.mjs');
    const {trackDeletion}=await import('../services/api/src/admin/privacy.ts');
    assert.ok(usesFirebaseEmulators());
    isolatedOtp=createAuthOtpHandler({...getFirebaseAdmin(),onDeletion:trackDeletion,emulatorMode:true,
      allowedOrigins:['http://127.0.0.1:4173'],now:()=>Date.now()+otpClockOffset,sendMail:async message=>{
        if(message.to!==f.accounts[1] || message.purpose!=='data_deletion')throw Error('Unexpected demo recipient');
        mail.set(message.purpose,message.code);
      }});
  }
  const app=isolatedOtp?createAuthority({otp:isolatedOtp}):previewCase && process.env.TRIPMATE_TM94==='dalat'
    ?createAuthority({visitClock:()=>Date.parse('2026-12-28T16:05:00+07:00')}):previewCase && process.env.TRIPMATE_NEXT==='overnight'?createAuthority({visitClock:()=>Date.parse('2026-12-26T00:15:00+07:00')}):previewCase && !['delay','alternative','journey','solo'].includes(process.env.TRIPMATE_NEXT) &&
    !(process.env.TRIPMATE_NEXT==='disc' && process.env.TRIPMATE_STAGE==='d2-m12')?createAuthority():createAuthority({visitClock:()=>Date.parse('2026-12-26T07:40:00+07:00')});
  const parallel=previewCase && process.env.TRIPMATE_NEXT==='disc' && process.env.TRIPMATE_STAGE==='preview' &&
    process.env.TRIPMATE_DISC_PARALLEL==='on';
  const fetch=parallel?await (await import('./disc/dispatch.mjs')).parallelReads(app.fetch):app.fetch;
  serve({fetch,hostname:'127.0.0.1',port:8787});
}else await import('./serve-beta2-demo-api.mjs');
if (pixelCase || audienceCase || rotationCase || typingCase || sizeCase || discussionCase || desktopCase || tabsCase || heartsCase || menusCase || motionCase || searchMotion || composeCase || sortMotion || chatMotion) {
  try {
    const check = pixelCase ? (await import('./check-m5-pixel.mjs')).checkPixel
      : audienceCase ? (await import('./check-m5-audience.mjs')).checkAudience
      : rotationCase ? (await import('./check-m5-rotation.mjs')).checkRotation
      : typingCase ? (await import('./check-m5-typing.mjs')).checkTyping
      : sizeCase ? (await import('./check-m5-size.mjs')).checkSize
      : discussionCase ? (await import('./check-m5-discussion.mjs')).checkDiscussion
      : desktopCase ? (await import('./check-m5-desktop.mjs')).checkDesktop
      : tabsCase ? (await import('./check-m5-feed-tabs.mjs')).checkFeedTabs
      : heartsCase ? (await import('./check-m5-hearts.mjs')).checkHearts
      : menusCase ? (await import('./check-m5-menus.mjs')).checkMenus
      : chatMotion ? (await import('./check-m5-chat-motion.mjs')).checkChatMotion
      : sortMotion ? (await import('./check-m5-sort-motion.mjs')).checkSort
      : composeCase ? (await import('./check-m5-compose.mjs')).checkCompose
      : searchMotion ? (await import('./check-m5-search-motion.mjs')).checkSearchMotion
      : (await import('./check-m5-motion.mjs')).checkMotion;
    await check({baseURL, out, f});
  } catch (error) {
    console.error(error.message.slice(0,400));
    process.exitCode=1;
  } finally { await web.close(); process.exit(process.exitCode??0); }
}
if(storageCase || shell){
  process.env.TRIPMATE_TEST_WEB_URL=baseURL;
  try{await import(storageCase?'./check-storage-start.mjs':'./check-web-shell.mjs');}
  catch(e){console.error(e.message.slice(0,400));process.exitCode=1;}
  finally{await web.close();process.exit(process.exitCode??0);}
}
const browser=await chromium.launch({channel:'msedge',headless:!process.argv.includes('--preview'),args:[...(offlineCase || previewCase?['--ignore-certificate-errors-spki-list='+process.env.TRIPMATE_REVIEW_SPKI]:[]),'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
const data={version:browser.version(),metrics:[],checks:{},errors:[]},c=data.checks;
const context=await browser.newContext({baseURL,ignoreHTTPSErrors:true,viewport:previewCase?null:{width:1528,height:694},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',colorScheme:'light'});
const p=await context.newPage();
p.setDefaultTimeout(15000);
await p.addInitScript(()=>{window.m0=[]; for(const type of ['layout-shift','largest-contentful-paint','longtask'])new PerformanceObserver(s=>s.getEntries().forEach(e=>window.m0.push([type,Math.round(e.startTime),e.value??Math.round(e.duration),!!e.hadRecentInput,e.sources?.map(s=>[s.node?.className?.toString()?.slice(0,50),s.previousRect.y,s.currentRect.y])]))).observe({type,buffered:true})});
p.on('pageerror',e=>data.errors.push(e.name));
const l=s=>p.locator(s),btn=s=>p.getByRole('button',{name:s,exact:true}).first(),wait=(n=550)=>p.waitForTimeout(n),shot=async s=>{await wait(220);await p.screenshot({path:out+s+'.png'})},go=async path=>{await p.goto(path);await l('.tm-shell').waitFor();await wait(900)};
const cdp=await p.context().newCDPSession(p);await cdp.send('Network.enable');
  const login=async which=>{
    const ctx=await browser.newContext({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',viewport:previewCase?null:{width:390,height:844}});
    const tab=await ctx.newPage();
    tab.setDefaultTimeout(13000);
    const incoming=tab.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
    await tab.goto('/trips');await tab.locator('[name=email]').fill(f.accounts[which]);await tab.locator('[name=password]').fill(f.password);
    await tab.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    return {tab,headers:{authorization:(await incoming).headers().authorization}};
  };
let myTrip;
try{
 await p.goto('/trips');await l('[name=email]').fill(f.accounts[0]);await l('[name=password]').fill(f.password);await btn('Đăng nhập').click();await p.waitForURL('**/trips');await wait(1000);
 if(pinsCase){
   const {verifyPins}=await import('./check-m5-pins.mjs');
   await verifyPins({p,f,c,go,shot,wait});
 }else if(pilotCase){
   const {verifyPilot}=await import('./check-m5-pilot.mjs');
   await verifyPilot({p,go,shot,wait,c});
 }else if(previewCase && process.env.TRIPMATE_TM94){
   const {run}=await import('./tm94/run.mjs');
   await run({p,login,f,cdp,baseURL,wait,browser,mail,advanceOtp:()=>{otpClockOffset+=61000}});
 }else if(previewCase && process.env.TRIPMATE_NEXT){
   const {run}=await import('./check-next.mjs');
   await run({p,login,f,cdp,baseURL,wait});
 }else if(previewCase && process.env.TRIPMATE_M6_QA){
   const {reviewDiscovery}=await import('./check-m6.mjs');
   await reviewDiscovery({p,login,f,cdp,baseURL,wait});
 }else if(previewCase){
   const {openPreview}=await import('./preview-m5.mjs');
   await openPreview({p,login,f,c,smoke:process.argv.includes('--preview-smoke')});
 }else if(tabPath){
   const {checkTabPath}=await import('./check-m5-tab-path.mjs');
   await checkTabPath({p,f,cdp,out,c});
 }else if(a11yCase){
   const {verifyAccessibility}=await import('./check-m5-accessibility.mjs');
   await verifyAccessibility({p,f,c,wait,shot,data});
 }else if(directoryCase){
   const {verifyDirectory}=await import('./check-m5-directory.mjs');
   await verifyDirectory({login,c,out,wait});
 }else if(usageCase){const {verifyUsage}=await import('./check-m5-usage.mjs');await verifyUsage({p,f,c,cdp,login,wait});}else if(handoffCase){const {verifyHandoff}=await import('./check-m5-handoff.mjs');await verifyHandoff({p,c,out,wait,go,data,login,shot});}else if(manualplanCase){const {verifyManualPlan}=await import('./check-m4-manualplan.mjs');await verifyManualPlan({p,c,out,wait,go,data});}else if(constraintsCase){const {verifyConstraints}=await import('./check-m4-constraints.mjs');await verifyConstraints({p,c,out,wait,go,data});}else if(routecheckCase){const {verifyRoute}=await import('./check-m4-route.mjs');await verifyRoute({p,f,c,out,login,wait,shot,go,data});}else if(weekendCase){const {verifyWeekend}=await import('./check-m4-weekend.mjs');await verifyWeekend({p,f,c,out,login,wait,shot,go,data});}else if(phasesCase){const {verifyPhases}=await import('./check-m4-phases.mjs');await verifyPhases({p,f,c,out,login,wait,shot,go,data});}else if(offlineCase){const {verifyOffline}=await import('./check-m4-offline.mjs');await verifyOffline({p,f,c,out,login,wait,shot,go,data});}else if(rankingCase){const {verifyRanking}=await import('./check-m3-ranking.mjs');await verifyRanking({p,c,out,login,wait,shot,go,data});}else if(offersCase){const {verifyOffers}=await import('./check-m3-offers.mjs');await verifyOffers({p,f,c,out,login,wait,shot,go,data});}else if(questionsCase){const {verifyQuestions}=await import('./check-m3-questions.mjs');await verifyQuestions({p,f,c,out,login,wait,shot,go,data});}else if(footprintsCase){const {verifyFootprints}=await import('./check-m3-footprints.mjs');await verifyFootprints({p,f,c,out,login,wait,shot,go,data});}else if(recapCase){const {verifyConsent}=await import('./check-m3-consent.mjs');await verifyConsent({p,c,out,f,baseURL,login,wait,go,data});}else if(consentCase){const {verifyConsent}=await import('./check-m3-consent.mjs');await verifyConsent({p,c,out,f,baseURL,login,wait,shot,go,data});}else if(maplinkCase){const {verifyMapLink}=await import('./check-m3-maplink.mjs');await verifyMapLink({p,c,out,login,wait,shot,go,data});}else if(remixCase){const {verifyRemix}=await import('./check-m3-remix.mjs');await verifyRemix({p,f,c,out,login,wait,shot,go,data});}else if(togetherCase){const {verifyTogether}=await import('./check-m2-together.mjs');await verifyTogether({p,c,login,wait,shot,go,data});}else if(prepCase){const {verifyPrep}=await import('./check-m2-prep.mjs');await verifyPrep({p,f,c,out,login,wait,shot,go,data});}else if(mineCase){const {verifyMine}=await import('./check-m2-mine.mjs');await verifyMine({p,f,c,out,login,wait,shot,go,data});}else if(nearCase){const {verifyNear}=await import('./check-m2-near.mjs');await verifyNear({p,f,c,out,login,wait,shot,go,data});}else if(depositCase){const {verifyDeposit}=await import('./check-m2-deposit.mjs');await verifyDeposit({p,f,c,out,login,wait,shot,go,data});}else if(limitsCase){const {verifyLimits}=await import('./check-m2-limits.mjs');await verifyLimits({p,f,c,out,login,wait,shot,go,data});}else if(fundCase){const {verifyFund}=await import('./check-m2-fund.mjs');await verifyFund({p,f,c,out,login,wait,shot,go,data});}else if(splitCase){
  const {verifySplit}=await import('./check-m2-split.mjs');
  await verifySplit({p,c,login,wait,shot,go,data});
 }else if(ideasCase){
  const {verifyIdeas}=await import('./check-m2-ideas.mjs');
  await verifyIdeas({p,f,c,out,login,wait,shot,go,data});
 }else if(roundsCase){
  const {verifyRounds}=await import('./check-m2-rounds.mjs');
  await verifyRounds({p,f,c,out,login,wait,shot,go,data});
 }else if(financeCase){
  const {verifyFinance}=await import('./check-m2-finance.mjs');
  await verifyFinance({p,f,c,out,login,wait,shot,go,data});
 }else if(liveCase){
  const req=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
  await p.reload();const guideOwner={authorization:(await req).headers().authorization};
  const writer=await login(1),reader=await login(2),tab=reader.tab;
  tab.on('pageerror',e=>data.errors.push(e.name));
  const post='/posts/'+f.photoPostId,guide='/guides/'+f.guideId;
  const checks=[];
  tab.on('request',r=>{
    const url=new URL(r.url());
    if([post,guide].some(path=>url.pathname==='/v1'+path))checks.push(url.pathname+url.search);
  });
  const remove=async(path,headers)=>assert.equal((await p.request.delete('/v1'+path,{headers})).status(),200);
  const snap=async name=>{await tab.waitForTimeout(350);await tab.screenshot({path:out+name+'.png'})};
  await tab.clock.install();
  await tab.goto(post);const image=tab.locator('.tm-detail-photo img').first();
  await image.waitFor();await snap('reading');checks.length=0;
  const draft=tab.getByPlaceholder('Bình luận…');
  await draft.fill('Hẹn cả nhóm ở đâu?');
  await tab.clock.fastForward(91000);await tab.waitForTimeout(800);
  assert.equal(checks.length,1);await image.waitFor();
  assert.equal(await draft.inputValue(),'Hẹn cả nhóm ở đâu?');c.commentPreserved=true;
  const reply=tab.waitForResponse(r=>new URL(r.url()).pathname==='/v1'+post && r.status()===404);
  await remove(post,writer.headers);
  await tab.clock.fastForward(91000);await reply;await image.waitFor({state:'detached'});
  await tab.locator('.tm-dialog-post-detail [role=alert]').first().waitFor();await snap('post-removed');
  assert.equal(checks.length,2);c.postRequests=checks.length;
  await tab.goto(guide);
  const copy=tab.getByRole('button',{name:'Tạo chuyến riêng',exact:true}).first();
  await copy.click();
  const date=tab.locator('dialog input[name=startDate]');await date.fill('2027-03-19');await snap('date');
  const original=(await (await p.request.get('/v1'+guide,{headers:reader.headers})).json()).version;
  checks.length=0;await tab.clock.fastForward(91000);await tab.waitForTimeout(750);
  assert.equal(await date.inputValue(),'2027-03-19');assert.deepEqual(checks,['/v1'+guide+'?version='+original]);
  await tab.context().setOffline(true);await date.waitFor({state:'hidden'});
  await tab.context().setOffline(false);await date.waitFor();assert.equal(await date.inputValue(),'2027-03-19');
  await snap('restored');
  let release;
  const hold=new Promise(resolve=>release=resolve);
  await tab.route('**/v1'+guide+'?version=*',async route=>{await hold;await route.abort()},{times:1});
  const sent=tab.waitForRequest(r=>new URL(r.url()).pathname==='/v1'+guide);
  await tab.clock.fastForward(91000);await sent;await tab.clock.fastForward(11000);
  await date.waitFor({state:'hidden'});release();
  await tab.locator('.tm-guide-story [role=alert]').waitFor();await snap('timeout');
  await tab.locator('.tm-guide-story [role=alert] button').click();
  await date.waitFor();assert.equal(await date.inputValue(),'2027-03-19');c.deadlineRecovered=true;
  const expired=tab.waitForResponse(r=>new URL(r.url()).pathname==='/v1'+guide && r.status()===404);
  await remove(guide,guideOwner);await tab.clock.fastForward(91000);await expired;
  await date.waitFor({state:'detached'});await tab.locator('.tm-guide-story [role=alert]').first().waitFor();
  assert.equal(await copy.count(),0);await snap('guide-removed');
  c.guideRequests=checks.length;const versioned='/v1'+guide+'?version='+original;
  c.guidePinned=checks.every(path=>path===versioned || path===versioned+'&preview=1');assert(c.guidePinned);
  const total=checks.length;await tab.clock.fastForward(180000);await tab.waitForTimeout(600);
  assert.equal(checks.length,total);c.stoppedAfterDenial=true;
  console.log(JSON.stringify(c));
  await tab.context().close();await writer.tab.context().close();
 }else if(frameCase){
  const observe=process.argv.includes('--observe-frame');
  await p.emulateMedia({reducedMotion:'reduce'});
  await go('/community');
  await l('.tm-feed-entry').first().waitFor();
  const sizes=[[320,640],[360,800],[390,844],[430,932],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080],[2560,1080],[844,390],[640,320],[568,260],[1280,800,1.25],[1280,800,1.5],[1280,800,2]];
  const menu=l('.tm-create-popover'),trigger=btn('Tạo');
  const resize=async([w,h,scale=1])=>{
    const width=Math.floor(w/scale),height=Math.floor(h/scale);
    await p.setViewportSize({width,height});
    await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:false});
    await wait(180);
    return {width,height,scale};
  };
  const issues=[];
  for(const size of sizes){
    const dims=await resize(size);
    const {width,height,scale}=dims;
    const top=width>=1024;
    const current=await p.evaluate(()=>scrollY);
    const angle=()=>trigger.locator('svg').evaluate(n=>{
      const matrix=new DOMMatrix(getComputedStyle(n).transform);
      return Math.round(Math.atan2(matrix.b,matrix.a)*180/Math.PI);
    });
    assert.equal(await angle(),0);
    await trigger.focus();await p.keyboard.press('Enter');await menu.waitFor();await wait(140);
    if(!observe)assert.equal(await angle(),45);
    const result=await menu.evaluate(panel=>{
      const rect=panel.getBoundingClientRect(),anchor=[...document.querySelectorAll('button[aria-expanded=true][aria-label="Tạo"]')].find(n=>n.offsetWidth).getBoundingClientRect();
      return {gap:Math.round(anchor.top>innerHeight/2?anchor.top-rect.bottom:rect.top-anchor.bottom),
        top:Math.round(rect.top),bottom:Math.round(rect.bottom),x:Math.round(rect.left),right:Math.round(rect.right),
        rows:panel.querySelectorAll('a').length,smallest:Math.min(...[...panel.querySelectorAll('a')].map(a=>a.offsetHeight)),
        clipped:panel.scrollHeight-panel.clientHeight,inside:panel.contains(document.activeElement),overflow:document.documentElement.scrollWidth-innerWidth,
        internal:panel.scrollWidth-panel.clientWidth,nav:[...document.querySelectorAll('nav[aria-label="Điều hướng chính"]')].filter(n=>n.offsetWidth>0).length};
    });
    assert.equal(await p.evaluate(()=>innerWidth),width);
    const id=width+'-'+height+'-'+scale;
    if(result.gap<4 || result.top<0 || result.bottom>height || result.x<0 || result.right>width || result.rows!==4 || result.smallest<44 ||
        !result.inside || result.overflow || result.internal>1 || result.clipped>1 || result.nav!==1 || await l('.tm-topbar').isVisible()!==top)issues.push(id);
    data.metrics.push({...dims,...result,angle:await angle()});
    await p.keyboard.press('End');assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Viết cẩm nang');
    if([320,360,430,568,844,1024,1920,2560].includes(width) || issues.includes(id)){
      const picture=await cdp.send('Page.captureScreenshot',{format:'png'});
      await writeFile(out+id+'.png',Buffer.from(picture.data,'base64'));
      assert.equal(await p.evaluate(()=>innerWidth),width);
    }
    await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
    assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Tạo');
    assert.equal(await p.evaluate(()=>scrollY),current);
  }
  await resize([390,844]);await trigger.click();await menu.waitFor();
  await p.mouse.click(4,310);await menu.waitFor({state:'hidden'});await wait(150);
    c.outsideFocus=await p.evaluate(()=>document.activeElement.getAttribute('aria-label'));
  if(!c.outsideFocus)console.log('outside landed on',await p.evaluate(()=>[document.activeElement.tagName,document.activeElement.className,document.elementFromPoint(4,310)?.className]));
  await trigger.click();await menu.waitFor();
  const priorTab=p.url();
  await l('.tm-page-tabs button').first().click();await menu.waitFor({state:'hidden'});await wait(150);
  assert.equal(p.url(),priorTab);assert(await trigger.evaluate(n=>document.activeElement===n));
  await l('.tm-page-tabs button').first().click();
  assert(await l('.tm-page-tabs button').first().evaluate(n=>document.activeElement===n));
  await trigger.click();await menu.waitFor();
  await resize([844,390]);await menu.waitFor();await shot('rotated');
  await resize([1280,800]);await menu.waitFor({state:'hidden'});
  c.rotateFocus=await p.evaluate(()=>document.activeElement.getAttribute('aria-label'));
  await l('.tm-topbar nav a[href="/explore"]').click();await l('.tm-explore-search input').waitFor();
  await trigger.click();await menu.waitFor();
  await p.goBack();await p.waitForURL('**/community?feed=for-you');await wait(300);
  c.backClosed=!(await menu.count());c.issues=issues;
  c.backFocus=await trigger.evaluate(el=>el===document.activeElement);
  if(!c.backFocus)console.log('Back focused',await p.evaluate(()=>[document.activeElement.tagName,document.activeElement.className]));
  console.log(JSON.stringify(c));
  if(!observe){
    assert.deepEqual(issues,[]);assert.equal(c.outsideFocus,'Tạo');assert.equal(c.rotateFocus,'Tạo');assert(c.backClosed && c.backFocus);
    c.motion=[];
    for(const [w,h] of [[1440,900],[390,844]])for(const reducedMotion of ['no-preference','reduce']){
      await resize([w,h]);await p.emulateMedia({reducedMotion});await wait(200);
      await trigger.focus();
      await p.keyboard.press('Enter');await menu.waitFor();
      const first=await menu.evaluate(panel=>{
        const icon=[...document.querySelectorAll('button[data-create-trigger] svg')].find(n=>n.getBoundingClientRect().width);
        const css=getComputedStyle(icon),box=getComputedStyle(panel);
        return {iconMs:parseFloat(css.transitionDuration)*1000,easing:css.transitionTimingFunction,
          panel:box.transitionProperty,panelMs:parseFloat(box.transitionDuration)*1000,
          inside:panel.contains(document.activeElement),rows:panel.querySelectorAll('a').length};
      });
      assert.equal(first.rows,4);assert(first.inside);
      if(reducedMotion==='reduce'){assert(first.iconMs<1 && first.panelMs<1);}
      else {assert(first.iconMs>0 && first.iconMs<=240);assert(first.panelMs<=320);}
      await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
      await p.keyboard.press('Enter');await menu.waitFor();await p.keyboard.press('Escape');
      await menu.waitFor({state:'hidden'});await wait(340);
      const end=await trigger.evaluate(n=>({focused:document.activeElement===n,
        closed:n.getAttribute('aria-expanded')==='false',angle:new DOMMatrix(getComputedStyle(n.querySelector('svg')).transform).b,
        running:n.getAnimations({subtree:true}).filter(a=>a.playState==='running').length}));
      c.motion.push({width:w,reducedMotion,...first,...end});
      console.log('motion',JSON.stringify(c.motion.at(-1)));
      assert(end.focused && end.closed && Math.abs(end.angle)<.001 && !end.running);
    }
  }
 }else if(skipCase){
  const owner=await login(6),friend=await login(5),second=await login(6);
  const tab=owner.tab;
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const day='2026-12-26',tomorrow='2026-12-27';
  const call=async(as,url,expected=200,body,method=body?'POST':'GET')=>{
    const r=await as.tab.request.fetch(url,{headers:as.headers,method,data:body});
    assert.equal(r.status(),expected,url+' '+r.status()+' vs '+expected);
    return r.json();
  };
  const {id}=await call(owner,'/v1/trips',200,{operationId:key(),savedPlaceIds:[],startDate:day,endDate:tomorrow,
    timezone:'Asia/Ho_Chi_Minh',title:'Hai ngày ở Đà Lạt',destination:'Đà Lạt'});
  const trip='/v1/trips/'+id,apply=trip+'/apply';
  const invite=await call(owner,trip+'/invites',200,{operationId:key(),role:'COMPANION',handle:'demo-ux6'});
  await call(friend,'/v1/invites/'+invite.id+'/accept',200,{});
  const read=()=>call(owner,trip);
  for(const [stopId,time,title,date] of [['walk','08:00','Đi bộ quanh hồ',day],['food','09:15','Ăn sáng',day],['bus','09:00','Ra bến xe',tomorrow]]){
    await call(owner,apply,200,{action:'save-stop',operationId:key(),baseRevision:(await read()).trip.revision,stopId,privateNote:'',
      fields:{title,time,date,dayIndex:null,placeId:stopId==='walk'?'da-lat':null,sharedNote:''}});
  }
  const base=await read(),rev=base.trip.revision;
  const privateOf=as=>call(as,trip+'/private');
  const skip=(stopId,undoOf)=>({action:'skip-today',baseRevision:rev,operationId:key(),stopId,date:day,undoOf});
  const skipBtn=tab.getByRole('button',{name:'Bỏ qua · Đi bộ quanh hồ',exact:true});
  const undoBtn=tab.getByRole('button',{name:'Hoàn tác bỏ qua · Đi bộ quanh hồ',exact:true});
  const next=title=>tab.locator('#today-stop').filter({hasText:title}).waitFor();
  const snap=async name=>{await tab.waitForTimeout(400);assert.equal(await tab.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);await tab.screenshot({path:out+name+'.png'})};
  for(const actor of [owner,friend,second]){
    actor.tab.on('pageerror',e=>data.errors.push(e.name));
    await actor.tab.clock.setFixedTime(new Date('2026-12-26T07:40:00+07:00'));
    await actor.tab.goto('/today');await actor.tab.locator('#today-stop').filter({hasText:'Đi bộ quanh hồ'}).waitFor();
  }
  await snap('start');
  await call(owner,apply,422,skip('bus'));await call(owner,apply,422,{...skip('bus'),date:tomorrow});
  const beforeMemories=await call(owner,'/v1/memories');
  const writes=[];
  tab.on('request',r=>{if(new URL(r.url()).pathname===apply)writes.push(r.postDataJSON().operationId)});
  await tab.route('**'+apply,async route=>{
    const result=await route.fetch();assert.equal(result.status(),200);await route.abort();
  },{times:1});
  await skipBtn.click();await tab.locator('main [role=alert]').first().waitFor();await snap('lost');
  const receipt=tab.waitForResponse(r=>r.url().includes('/v1/operations/')&&r.status()===200);
  await skipBtn.click();await receipt;await next('Ăn sáng');assert.equal(writes.length,1);
  const first=(await privateOf(owner)).skipped[0];assert.equal(first.operationId,writes[0]);
  assert.deepEqual((await privateOf(friend)).skipped??[],[]);
  const staleVisit={action:'check-in',stopId:'walk',operationId:key(),baseRevision:rev};
  assert.equal((await call(second,apply,409,staleVisit)).code,'skip-changed');
  await tab.reload();await next('Ăn sáng');await undoBtn.waitFor();
  for(const width of [1440,1280,768,390,350]){
    await tab.setViewportSize({width,height:width>1000?900:844});await snap('skip-'+width);
  }
  await tab.getByRole('button',{name:'Bỏ qua · Ăn sáng',exact:true}).click();
  await tab.getByText('Không còn điểm nào trong hôm nay').waitFor();await snap('all');
  assert.deepEqual((await privateOf(owner)).visited,[]);assert.deepEqual(await call(owner,'/v1/memories'),beforeMemories);
  await undoBtn.click();await next('Đi bộ quanh hồ');await snap('undo');
  const requests=[skip('walk'),skip('walk')];
  const results=await Promise.all([owner,second].map((a,i)=>a.tab.request.post(apply,{headers:a.headers,data:requests[i]})));
  assert.deepEqual(results.map(r=>r.status()).sort(),[200,409]);
  const winner=requests[results.findIndex(r=>r.ok())];
  await call(owner,apply,200,winner);
  await call(second,apply,409,skip('walk',first.operationId));
  await call(second,apply,200,skip('walk',winner.operationId));
  await tab.reload();await next('Đi bộ quanh hồ');
  await tab.getByRole('button',{name:'Đã ghé',exact:true}).click();
  await tab.locator('.tm-checkin-receipt').waitFor();
  await call(second,apply,409,skip('walk'));
  assert.deepEqual((await privateOf(owner)).visited,['walk']);
  const receiptButton=tab.locator('.tm-checkin-receipt button');
  await receiptButton.focus();
  const undoMs=await tab.locator('.tm-checkin-receipt').evaluate(n=>parseFloat(getComputedStyle(n).animationDuration)*1000);
  await tab.keyboard.press('Enter');await next('Đi bộ quanh hồ');
  await tab.waitForTimeout(250);
  const undoFocus=await tab.evaluate(()=>document.activeElement===document.querySelector('[aria-labelledby="today-stop"]'));
  c.undoKeyboard={undoMs,undoFocus};
  await snap('undo-keyboard');
  const mine=await privateOf(owner);assert.equal(mine.skipped.length,1);assert.equal(mine.skipped[0].stopId,'food');assert.deepEqual(mine.visited,[]);
  assert.deepEqual(await read(),base);
  const grant=await call(friend,trip);
  await call(owner,trip+'/members/beta2-demo-ux6',200,{role:null,grantVersion:grant.grantVersion},'PUT');
  await call(friend,apply,404,skip('food'));await call(friend,trip+'/private',404);
  c.skip={writesAfterLostResponse:1,race:[200,409],visited:mine.visited,retained:'food',privateOnly:true,revoked:404};
  console.log(c.skip,c.undoKeyboard);
  assert(undoFocus && undoMs===160);
  for(const a of [owner,friend,second])await a.tab.context().close();
 }else if(townsCase){
  const {catalog}=await import('../services/api/src/catalog.ts');
  const names=[...catalog.values()];
  assert.equal(names.length,15);
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/gi,'d').toLowerCase();
  const find=async(query,destination)=>{
    const response=await p.request.get('/v1/places',{params:{query,...(destination && {destination})}});
    assert.equal(response.status(),200);return (await response.json()).items.map(row=>row.id);
  };
  c.catalog=[];
  for(const {id,name,destination,aliases=[]} of names){
    for(const q of [name,fold(name),...aliases])assert.deepEqual(await find(q),[id]);
    const byCity=await find(destination);
    assert(byCity.includes(id));assert.deepEqual(await find(fold(destination)),byCity);
    c.catalog.push({id,name,destination,aliases,byCity});
  }
  await p.setViewportSize({width:390,height:844});await go('/explore');
  const search=l('.tm-explore-search input'),tiles=l('.tm-moment[data-kind=place]'),bar=l('#explore-filters');
  await bar.getByRole('button',{name:'Địa điểm',exact:true}).click();
  const queryIs=(r,q)=>{const url=new URL(r.url());return url.pathname==='/v1/places' && url.searchParams.get('query')===q};
  let release,started;
  const gate=new Promise(ok=>release=ok),ready=new Promise(ok=>started=ok);
  await p.route('**/v1/places?*',async route=>{
    if(!queryIs(route.request(),'Hà Nội'))return route.continue();
    const response=await route.fetch();started();await gate;await route.fulfill({response});
  });
  const aborted=p.waitForEvent('requestfailed',r=>queryIs(r,'Hà Nội'));
  await search.fill('Hà Nội');await ready;
  await search.fill('  Đà    Lạt  ');await tiles.filter({hasText:'Hồ Xuân Hương'}).waitFor();
  release();await aborted;await wait();
  assert.equal(await tiles.count(),4);assert.equal(await tiles.filter({hasText:'Ga Đà Lạt'}).count(),1);
  assert.equal(await tiles.filter({hasText:'Dalat Palace Heritage Hotel'}).count(),1);c.superseded='aborted';
  await shot('latest');
  await search.fill('Măng Đen');await l('.tm-geo-row a[aria-label="Lên lịch ở Măng Đen"]').waitFor();
  assert.equal(await tiles.count(),0);await shot('gazetteer');
  await search.fill('Đèo Sương Trắng QA');const manual=l('.tm-manual-destination a');await manual.waitFor();
  assert.equal(await tiles.count(),0);await shot('outside');await manual.click();
  await l('.tm-manual-hint').waitFor();assert.equal(await l('input[name=destination]').inputValue(),'Đèo Sương Trắng QA');await shot('manual');
  await p.goBack();await search.waitFor();assert.equal(await search.inputValue(),'Đèo Sương Trắng QA');
  // Same names in two areas, no inferred coordinates, prices or hours. In memory only.
  const sample=(original,id,title)=>({...original,id,name:title,aliases:[],coordinates:null,hours:null,admission:null,checkedAt:null,coordinatesSource:undefined,visitorSource:undefined});
  catalog.set('qa-north',sample(catalog.get('hoa-lo'),'qa-north','Sân chung QA'));
  catalog.set('qa-south',sample(catalog.get('da-lat'),'qa-south','Sân chung QA'));
  await search.fill('san chung qa');await tiles.nth(1).waitFor();assert.equal(await tiles.count(),2);
  for(const city of ['Đà Lạt','Hà Nội'])assert.equal(await tiles.filter({hasText:city}).count(),1);
  await shot('same-name');
  await l('.tm-filter-toggle').click();await l('.tm-explore-search select').selectOption('Miền Bắc');await btn('Xem kết quả').click();
  await wait(700);assert.equal(await tiles.count(),1);assert.match(await tiles.first().innerText(),/Hà Nội/);
  assert.equal(await tiles.first().locator('a').first().getAttribute('href'),'/places/qa-north');await shot('north');
  c.homonyms=true;
  catalog.set('qa-island',sample(catalog.get('bai-sao'),'qa-island','Sân chung QA'));
  const region=l('.tm-explore-search select');
  if(!await region.isVisible())await l('.tm-filter-toggle').click();
  await region.selectOption('Miền Nam');await btn('Xem kết quả').click();
  await tiles.filter({hasText:'Phú Quốc'}).waitFor();assert.equal(await tiles.count(),2);
  for(const [city,id] of [['Đà Lạt','qa-south'],['Phú Quốc','qa-island']]){
    const result=tiles.filter({hasText:city});
    assert.equal(await result.count(),1);assert.equal(await result.locator('a').first().getAttribute('href'),'/places/'+id);
  }
  c.room=[];
  for(const width of [390,350,320,430]){
    await p.setViewportSize({width,height:844});await wait(200);
    const layout=await search.evaluate(el=>({width:innerWidth,field:el.clientWidth,excess:el.scrollWidth-el.clientWidth,
      overflow:document.documentElement.scrollWidth-innerWidth,top:document.querySelector('.tm-moment').getBoundingClientRect().top}));
    c.room.push(layout);assert(layout.field>=width-125 && layout.excess<=1 && !layout.overflow && layout.top<510);
    await shot('region-'+width);
  }
  await p.setViewportSize({width:390,height:844});await shot('same-region');
  await tiles.filter({hasText:'Phú Quốc'}).locator('a').first().click();
  await p.waitForURL('**/places/qa-island');
  await p.goBack();await tiles.filter({hasText:'Đà Lạt'}).waitFor();
  assert.equal(await search.inputValue(),'san chung qa');
  assert.equal(await tiles.count(),2);assert.equal(await tiles.filter({hasText:'Hà Nội'}).count(),0);
  c.sameRegion={cities:2,distinctLinks:true,keptFilterAfterBack:true};
  const fixture='Điểm thử phân trang';
  for(let i=0;i<61;i++){
    const id='qa-page-'+String(i).padStart(2,'0');
    catalog.set(id,sample(catalog.get('hoi-an'),id,fixture+' '+i));
  }
  c.pages=[];const seen=new Set();let cursor;
  do{
    const response=await p.request.get('/v1/places',{params:{query:fixture,...(cursor && {cursor})}});
    assert.equal(response.status(),200);
    const {items,nextCursor}=await response.json();c.pages.push(items.length);
    for(const {id} of items){assert(!seen.has(id));seen.add(id)}
    cursor=nextCursor;
  }while(cursor);
  assert.equal(seen.size,61);assert(c.pages.length>1);console.log(c.pages);
 }else if(shelfCase){
  const lib=await context.newPage(),detail=await context.newPage();
  const marker='/v1/saved/place/thien-mu',name='Chùa Thiên Mụ';
  const pathOf=r=>new URL(r.url()).pathname;
  const reads=[],writes=[];
  for(const [label,tab] of [['atlas',p],['detail',detail],['library',lib]]){
    tab.setDefaultTimeout(10000);
    await tab.setViewportSize({width:label==='library'?390:1280,height:label==='library'?844:860});
    tab.on('request',r=>{
      if(pathOf(r).startsWith('/v1/saved'))(r.method()==='GET'?reads:writes).push([label,pathOf(r)]);
    });
    if(tab!==p)tab.on('pageerror',e=>data.errors.push(e.name));
  }
  const tile=l('.tm-moment[data-kind=place]').filter({hasText:name}).first();
  await go('/explore');
  await tile.locator('button[aria-label^="Xem trên bản đồ"]').click();
  const pin=l('.tm-pin-actions .tm-save-action');
  const place=detail.locator('.tm-place-tasks button[data-save-kind=place]');
  const ready=(button,on)=>button.and(button.page().locator('[aria-disabled=false][aria-pressed='+on+']')).waitFor();
  await ready(pin,false);
  await detail.goto('/places/thien-mu');await ready(place,false);
  await lib.goto('/saved');await lib.locator('.tm-library-item').first().waitFor();
  const row=lib.locator('.tm-library-item').filter({hasText:name});
  const search=lib.getByRole('searchbox',{name:'Tìm trong Đã lưu'});
  await search.fill('thien mu');await lib.getByText('Không có mục phù hợp.',{exact:false}).waitFor();
  await wait();reads.length=0;
  const snap=async file=>{await wait(220);await lib.screenshot({path:out+file+'.png'})};
  await pin.click();await ready(pin,true);await wait(800);
  if(observeShelf){
    c.visible=await row.count();c.detail=await place.getAttribute('aria-pressed');
    await snap('library');await detail.screenshot({path:out+'detail.png'});
  }else{
    await ready(place,true);await row.waitFor();await snap('library');
    c.afterPin=reads.slice();assert.deepEqual(c.afterPin.map(x=>x.join(' ')).sort(),['detail '+marker,'library /v1/saved']);
    assert.equal(await search.inputValue(),'thien mu');
    const button=label=>lib.getByRole('button',{name:label,exact:true});
    const move=async label=>{await row.locator('summary').click();await row.getByRole('button',{name:label,exact:true}).click()};
    await move('Chuyển vào Đi cùng bạn bè');await wait(600);
    await move('Bỏ lưu');await ready(place,false);await ready(pin,false);
    const undo=button('Đã bỏ lưu · Hoàn tác');
    await undo.click();await ready(pin,true);await ready(place,true);await row.waitFor();
    await row.locator('summary').click();assert(await row.getByRole('button',{name:'Chuyển vào Đi cùng bạn bè'}).isDisabled());
    await row.getByRole('button',{name:'Bỏ lưu',exact:true}).click();
    await ready(place,false);
    let release;
    const hold=new Promise(resolve=>release=resolve);
    await lib.route('**'+marker,async route=>{await hold;await route.continue()},{times:1});
    const queued=lib.waitForRequest(r=>pathOf(r)===marker && r.method()==='PUT');
    const conflict=lib.waitForResponse(r=>pathOf(r)===marker && r.request().method()==='PUT');
    await undo.click();await queued;
    await place.click();await ready(place,true);await row.waitFor();
    release();assert.equal((await conflict).status(),409);
    await lib.getByText('Mục này đã được lưu vào bộ sưu tập khác.').waitFor();await undo.waitFor({state:'hidden'});await wait(800);await snap('stale');
    await lib.reload();await search.fill('thien mu');await row.locator('summary').click();
    assert(await row.getByRole('button',{name:'Chuyển vào Chưa phân loại'}).isDisabled());
    await row.locator('summary').click();await wait(400);await snap('final');await ready(pin,true);await ready(place,true);
    c.undoAndNewerChoice=true;
  }
  c.writes=writes.length;console.log(JSON.stringify(c));
  await lib.close();await detail.close();
 }else if(starterCase){
  const {tab}=await login(6);
  tab.on('pageerror',e=>data.errors.push(e.name));
  const find=s=>tab.locator(s),snap=async name=>{
    await tab.waitForTimeout(240);
    assert.equal(await tab.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    await tab.screenshot({path:out+name+'.png'});
  };
  const source=name=>tab.getByRole('button',{name,exact:true}).first();
  let release;
  const hold=new Promise(resolve=>release=resolve);
  let phase='error';
  // Exercise the fallback when the account response omits the optional embedded page.
  await tab.route('**/v1/**?feed=for-you',route=>route.continue({url:route.request().url().split('?')[0]}));
  const fail=route=>route.fulfill({status:503,json:{error:{code:'authority-unavailable'}}});
  await tab.route('**/v1/community?mode=for-you',async route=>{
    if(phase==='error'){await hold;return fail(route)}
    if(phase==='empty')return route.fulfill({json:{items:[],nextCursor:null}});
    return route.continue();
  });
  await tab.goto('/',{waitUntil:'domcontentloaded'});
  await tab.waitForURL('**/community');
  await find('.tm-feed > .tm-loading').waitFor();await snap('loading');
  assert.equal(await find('.tm-feed .tm-empty,.tm-postcards,.tm-feed-recovery').count(),0);
  release();
  await find('.tm-feed-recovery').waitFor();await snap('unavailable');
  assert.equal(await find('.tm-feed .tm-empty,.tm-postcards,.tm-feed-entry').count(),0);
  phase='live';
  await find('.tm-feed-recovery button').click();await find('.tm-feed-entry').first().waitFor();
  await find('.tm-daily-question').waitFor();
  c.recovered=true;await snap('for-you');
  await source('Nhóm').click();
  await find('.tm-group-boards .tm-empty a[href="/trips"]').waitFor();await snap('groups');
  await find('.tm-group-boards .tm-empty a').click();await tab.waitForURL('**/trips');await tab.goBack();
  await find('.tm-group-boards').waitFor();
  await source('Đang theo dõi').click();
  const suggestion=find('.tm-discover-authors article').first();
  await suggestion.waitFor();await snap('following');
  assert.equal(await find('.tm-feed-entry').count(),0);
  const who=await suggestion.locator('a').first().getAttribute('href');
  await suggestion.locator('button').click();
  const author=find('.tm-feed-entry a[href="'+who+'"]').first();
  await author.waitFor();await tab.reload();await author.waitFor();c.followSurvivesReload=true;
  await snap('followed');
  phase='empty';
  let placesDown=true;
  await tab.route('**/v1/places',route=>placesDown?fail(route):route.continue());
  await tab.goto('/community');await find('.tm-feed .tm-empty').waitFor();
  await snap('no-posts-error');
  if(!observeStarter){
    await find('.tm-feed .tm-message button').waitFor();
    placesDown=false;
    await find('.tm-feed .tm-message button').click();
    await find('.tm-postcards a.tm-postcard').first().waitFor();await snap('no-posts');
    assert.equal(await find('.tm-feed-entry,.tm-feed .tm-message').count(),0);
    await find('.tm-postcards .tm-postcard').first().click();await tab.waitForURL('**/places/*');
    c.catalogRetry=true;
  }
  await tab.context().close();
 }else if(filmCase){
  const {getFirebaseAdmin}=await import('../services/api/lib/firebase-admin.mjs');
  const {auth,db}=getFirebaseAdmin(),{uid}=await auth.getUserByEmail(f.accounts[0]);
  const meta=(await db.doc('beta2Media/demo-hoi-an-photo').get()).data();
  const photoId='m1-story-photo',operationId=crypto.randomUUID().replaceAll('-','').slice(0,20);
  await db.doc('beta2Media/'+photoId).create({uid,scope:'post',bytes:meta.bytes,sha256:meta.sha256,targetId:operationId});
  const w=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();const headers={authorization:(await w).headers().authorization};
  assert.equal((await p.request.post('/v1/stories',{headers,data:{operationId,photoId,caption:'Hội An buổi tối'}})).status(),200);
  const storageState=await context.storageState({indexedDB:true});
  for(const [width,height] of [[390,844],[1440,900]]){
    const viewport={width,height},dir='.local/m1-video';
    const session=await browser.newContext({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',storageState,viewport,
      recordVideo:{dir,size:viewport},timezoneId:'Asia/Ho_Chi_Minh',colorScheme:'light'});
    const tab=await session.newPage(),recording=tab.video();
    tab.on('pageerror',e=>data.errors.push(e.name));
    tab.setDefaultTimeout(16000);
    await tab.addInitScript(()=>{
      window.qaCLS=[];
      new PerformanceObserver(list=>{
        for(const e of list.getEntries())if(!e.hadRecentInput)window.qaCLS.push({at:Math.round(e.startTime),value:e.value,
          sources:e.sources.map(x=>[x.node?.getAttribute?.('class')?.slice(0,72),Math.round(x.previousRect.y),Math.round(x.currentRect.y)])});
      }).observe({type:'layout-shift',buffered:true});
    });
    const network=await session.newCDPSession(tab);await network.send('Network.enable');
    await network.send('Network.emulateNetworkConditions',{offline:false,latency:110,downloadThroughput:1200000,uploadThroughput:500000});
    for(const path of ['community','explore']){
      for(const pass of ['cold','warm']){
        await network.send('Network.setCacheDisabled',{cacheDisabled:false});
        if(pass==='cold')await network.send('Network.clearBrowserCache');
        const cached=new Set();
        const cache=e=>{if(e.response.fromDiskCache)cached.add(e.response.url)};
        network.on('Network.responseReceived',cache);
        const res=tab.waitForResponse(r=>new URL(r.url()).pathname===(path==='community'?'/v1/stories':'/v1/places')&&r.status()===200);
        await tab.goto('/'+path,{waitUntil:'domcontentloaded'});await res;
        await tab.locator(path==='community'?'.tm-story-chip':'.tm-explore-search input').first().waitFor();
        await tab.waitForLoadState('networkidle');await tab.waitForTimeout(850);
        assert.equal(await tab.locator('[name=email]').count(),0);
        const result=await tab.evaluate(()=>{
          const shifts=window.qaCLS;let score=0,previous=0,start=0,current=0;
          for(const {at,value} of shifts){
            if(at-previous>=1000||at-start>=5000||!current){start=at;current=0}
            previous=at;current+=value;score=Math.max(score,current);
          }
          return {shifts,score,overflow:document.documentElement.scrollWidth-innerWidth,
            fromCache:performance.getEntriesByType('resource').filter(e=>e.transferSize===0 && e.decodedBodySize>0).length};
        });
        await tab.screenshot({path:out+path+'-'+width+'-'+pass+'.png'});
        network.off('Network.responseReceived',cache);
        data.metrics.push({width,path,pass,...result,diskCache:cached.size});
        console.log(width,path,pass,result.score,result.fromCache,cached.size);
        if(pass==='warm')assert(result.fromCache+cached.size>0,'No cached resources during warm visit');
      }
    }
    await session.close();await recording.saveAs(out+'load-'+width+'.webm');await recording.delete();
  }
  if(!before)for(const metric of data.metrics){assert(metric.score<=.1);assert.equal(metric.overflow,0)}
 }else if(priorityCase){
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await go('/trips/'+f.tripId+'/planner');
  const self={authorization:(await watch).headers().authorization};
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const call=async(as,url,expected=200,body)=>{
    const res=await p.request.fetch(url,{headers:as,method:body?'POST':'GET',data:body});
    assert.equal(res.status(),expected,url+' got '+res.status());return res.json();
  };
  const day='2026-12-26',title='Vé vào vườn hoa';
  const {id}=await call(self,'/v1/trips',200,{operationId:key(),title:'Cuối tuần ở Đà Lạt',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',startDate:day,endDate:'2026-12-27',savedPlaceIds:[]});
  const trip='/v1/trips/'+id,path='/trips/'+id+'/planner',read=(as=self)=>call(as,trip);
  const save=(extra={})=>({action:'save-stop',stopId:'ticket',privateNote:'',fields:{time:'08:00',title,date:day,dayIndex:null,placeId:null,sharedNote:'Cổng chính',...extra}});
  const apply=async(edit,as=self,expected=200)=>call(as,trip+'/apply',expected,{operationId:key(),baseRevision:(await read(as)).trip.revision,...edit});
  await apply(save());await apply({action:'set-time-lock',stopId:'ticket',locked:true});
  await apply({...save({title:'Ăn sáng cùng cả nhóm',time:'07:00',sharedNote:''}),stopId:'meal'});
  const actors=[];
  for(const [which,handle,role] of [[1,'demo-companion','EDITOR'],[2,'demo-viewer','VIEWER'],[3,'demo-ux4','COMPANION']]){
    const user=await login(which);
    const invite=await call(self,trip+'/invites',200,{operationId:key(),role,handle});
    await call(user.headers,'/v1/invites/'+invite.id+'/accept',200,{});
    actors.push(user);
  }
  const [editor,viewer,friend]=actors;
  const row=l('.tm-plan-row').filter({hasText:title}),form=l('form.tm-activity-note'),box=form.locator('.tm-priority-choice input');
  const open=async()=>{await row.click();await form.waitFor()};
  await p.setViewportSize({width:1440,height:900});await go(path);await open();
  if(!oldPriority)await box.check();
  for(const [width,height] of [[1440,900],[1280,800],[768,1024],[390,844],[350,680]]){
    await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:width===390?'dark':'light'});await wait(400);
    if(!oldPriority){
      await box.waitFor();assert(await box.isChecked());
      await box.scrollIntoViewIfNeeded();
    }
    const rect=await form.evaluate(n=>({page:document.documentElement.scrollWidth-innerWidth,form:n.scrollWidth-n.clientWidth}));
    data.metrics.push({width,...rect});assert.equal(rect.page,0);assert.equal(rect.form,0);await shot('editor-'+width);
  }
  if(!oldPriority){
    const submit=l('.tm-plan-save button[type=submit]');
    const response=p.waitForResponse(r=>r.url().endsWith(trip+'/apply')&&r.request().method()==='POST');
    await submit.click();const result=await response;assert.equal(result.status(),200);
    const packet=result.request().postDataJSON();
    assert.equal(packet.fields.priority,true);
    await form.waitFor({state:'detached'});await p.reload();
    await row.locator('.tm-stop-priority').waitFor();await shot('saved');
    const before=await read();
    await call(self,trip+'/apply',200,packet);
    assert.deepEqual((await read()).activities,before.activities);
    for(const actor of actors){
      const ticket=(await read(actor.headers)).activities.find(x=>x.id==='ticket');
      assert(ticket.priority&&ticket.timeLocked&&ticket.time==='08:00');
    }
    await apply(save({priority:false}),viewer.headers,403);await apply(save({priority:false}),friend.headers,403);
    await apply(save({time:'08:15',priority:false}),editor.headers,409);
    const copy=await call(self,trip+'/copy',200,{operationId:key()});
    const cloned=await call(self,'/v1/trips/'+copy.id);assert(!cloned.activities.some(a=>a.priority||a.timeLocked));
    await open();await box.uncheck();
    await apply(save({sharedNote:'Gặp ở cổng B'}),editor.headers);
    assert((await read()).activities.find(a=>a.id==='ticket').priority);
    const conflict=p.waitForResponse(r=>r.url().endsWith(trip+'/apply')&&r.request().method()==='POST');
    await submit.click();assert.equal((await conflict).status(),409);
    const rebase=btn('Dùng bản mới làm mốc');await rebase.waitFor();
    await l('.tm-conflict-version').filter({hasText:'Gặp ở cổng B'}).waitFor();await shot('conflict');
    await rebase.click();await box.waitFor();assert(!(await box.isChecked()));
    const next=p.waitForResponse(r=>r.url().endsWith(trip+'/apply')&&r.request().method()==='POST');
    await submit.click();assert.equal((await next).status(),200);await form.waitFor({state:'detached'});
    const ticket=(await read()).activities.find(s=>s.id==='ticket');
    assert(!ticket.priority && ticket.timeLocked && ticket.sharedNote==='Gặp ở cổng B');
    await p.reload();await row.waitFor();assert.equal(await row.locator('.tm-stop-priority').count(),0);
    process.env.TRIPMATE_STOP_PRIORITY='off';
    try{await apply(save({priority:true}),editor.headers,422)}finally{delete process.env.TRIPMATE_STOP_PRIORITY}
    c.priority={accepted:true,receiptReplay:true,legacyPreserved:true,stale:409,latestNotePreserved:true,lockRemained:true,viewer:403,companion:403,changeLockedTime:409,copy:false,removed:true,flagOff:422};
  }
  for(const actor of actors)await actor.tab.context().close();
 }else if(pinCase){
  await p.emulateMedia({reducedMotion:'reduce'});
  const atlas=l('.tm-atlas'),callout=l('.tm-place-callout a'),active=l('.tm-map-pin[aria-pressed=true]'),save=l('.tm-pin-actions .tm-save-action');
  const grid=l('.tm-moment[data-kind=place]'),input=l('.tm-explore-search input');
  const waitForPlace=async()=>{
    await callout.waitFor();await wait(300);
    const label=await callout.locator('strong').innerText();
    assert.equal(await active.getAttribute('title'),label);
    assert.equal(await grid.filter({hasText:label}).first().getAttribute('data-selected'),'true');
    return label;
  };
  const ready=value=>l('.tm-pin-actions .tm-save-action[aria-disabled=false][aria-pressed='+value+']').waitFor();
  c.pin=[];
  for(const [width,height] of [[390,844],[1440,900]]){
    await p.setViewportSize({width,height});await go('/explore');
    const place=grid.last(),mapLink=place.locator('button[aria-label^="Xem trên bản đồ"]');
    await mapLink.waitFor();await mapLink.scrollIntoViewIfNeeded();await wait(500);
    await shot('start-'+width);
    await mapLink.evaluate(n=>n.addEventListener('click',()=>{window.qaAnchor={atClick:scrollY,origin:n.getBoundingClientRect().y}},{once:true,capture:true}));
    const name=(await mapLink.getAttribute('aria-label')).split(' · ').at(-1);
    await mapLink.click();await atlas.waitFor();assert.equal(await waitForPlace(),name);
    const cluster=l('.tm-map-pin[aria-label*="gần nhau"]').first();
    const grouped=await cluster.count();
    if(grouped){await cluster.focus();await p.keyboard.press('Enter');await waitForPlace();}
    const canvas=atlas.locator('canvas[data-level]');
    if(await canvas.getAttribute('data-level')==='0')await btn('Phóng to').click();
    const zoom=Number(await canvas.getAttribute('data-level'));assert(zoom>0);
    await shot('atlas-'+width);
    const chosen=await waitForPlace();
    await btn('Điểm tiếp theo').click();assert.notEqual(await waitForPlace(),chosen);
    await btn('Điểm trước').click();assert.equal(await waitForPlace(),chosen);
    const href=await callout.getAttribute('href'),id=href.split('/').at(-1),path='/v1/saved/place/'+id;
    await l('.tm-pin-actions .tm-save-action[aria-disabled=false]').waitFor();
    const previous=await save.getAttribute('aria-pressed')==='true';
    const mutate=()=>p.waitForResponse(r=>new URL(r.url()).pathname===path && r.request().method()==='PUT');
    const write=mutate();await save.click();assert.equal((await write).status(),200);
    await ready(!previous);await shot('save-'+width);
    await callout.click();await p.waitForURL('**'+href);
    const undo=l('.tm-place-intro button[aria-pressed="'+(!previous)+'"][aria-disabled=false]');
    await undo.waitFor();const restored=mutate();await undo.click();assert.equal((await restored).status(),200);
    await p.goBack();await atlas.waitFor();await ready(previous);
    assert.equal(await waitForPlace(),chosen);
    assert.equal(Number(await canvas.getAttribute('data-level')),zoom);
    await shot('back-'+width);
    await btn('Ẩn bản đồ').click();await atlas.waitFor({state:'hidden'});await wait(550);
    const {atClick:top,origin}=await p.evaluate(()=>window.qaAnchor);
    const returned=await p.evaluate(()=>scrollY),y=await mapLink.evaluate(n=>n.getBoundingClientRect().y);await shot('list-'+width);
    const row=grid.filter({hasText:chosen}).first();
    await row.scrollIntoViewIfNeeded();
    await row.locator('.tm-save-action[aria-pressed="'+previous+'"]').waitFor();
    c.pin.push({width,top,returned,origin,y,delta:returned-top,chosen,grouped,zoom,write:true,undo:true});
    await input.fill('ho xuan huong');await wait(650);
    await btn('Xem bản đồ').click();await atlas.waitFor();assert.equal(await waitForPlace(),'Hồ Xuân Hương');
    await callout.click();await p.waitForURL('**/places/da-lat');
    await p.goBack();await atlas.waitFor();assert.equal(await input.inputValue(),'ho xuan huong');
    assert.equal(await waitForPlace(),'Hồ Xuân Hương');assert.equal(await grid.count(),1);
    await btn('Ẩn bản đồ').click();await input.fill('');await wait(600);
  }
  if(!observePin)assert(c.pin.every(r=>Math.abs(r.delta)<=2 && Math.abs(r.origin-r.y)<=2));
 }else if(totalsCase){
  const {db}=(await import('../services/api/lib/firebase-admin.mjs')).getFirebaseAdmin();
  const id=i=>'qa-wallet-'+String(i).padStart(3,'0'),actor='beta2-demo-ux7';
  const {tab,headers}=await login(6);
  const events=[];let singles=0;
  tab.on('response',r=>{
    const u=new URL(r.url());
    if(u.pathname.endsWith('/expenses/overview'))singles++;
    if(u.pathname==='/v1/trips' && u.searchParams.get('totals')==='shared')events.push(r);
  });
  const write=async(from,to)=>{
    const batch=db.batch();
    for(let i=from;i<to;i++){
      const ref=db.doc('beta2Trips/'+id(i)),trip={id:id(i),title:'Chuyến số '+(i+1),destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-26',endDate:'2026-12-27',revision:1,state:'OPEN'};
      batch.create(db.doc('beta2Accounts/'+actor+'/trips/'+id(i)),{id:id(i)});
      batch.create(ref,{...trip,ownerUid:i===0?'beta2-demo-owner':actor});
      if(i===0){
        batch.create(ref.collection('grants').doc(actor),{state:'ACTIVE',role:'COMPANION'});
        batch.create(ref.collection('projections').doc('current'),{trip,revision:1,activities:[]});
      }
      batch.create(ref.collection('financial').doc('current'),{budget:null,actual:{VND:200000+i},privateActual:{VND:1357911},balances:{other:9000}});
    }
    await batch.commit();
  };
  c.pages=[];let size=0;
  const card=tab.locator('.tm-trip-hub-card'),more=tab.getByRole('button',{name:'Tải thêm',exact:true});
  for(const n of [2,20,100]){
    await write(size,n);size=n;
    await tab.goto('/settings/privacy');await tab.locator('.tm-privacy-actions').waitFor();events.length=0;singles=0;
    await tab.goto('/trips');await card.first().waitFor();
    const lengths=[];
    for(let i=0;i<8;i++){
      const result=await events[i].json();
      assert.equal(result.items.length,Math.min(20,n-20*i));
      lengths.push(result.items.length);
      await tab.waitForFunction(count=>document.querySelectorAll('.tm-trip-hub-card').length===count,Math.min(20*(i+1),n));
      for(const [j,item] of result.items.entries()){
        assert.equal(item.id,id(i*20+j));
        assert.deepEqual(item.finances,{budget:null,sharedActual:{VND:200000+i*20+j}});
      }
      if(!result.nextCursor)break;
      const pending=tab.waitForResponse(r=>r.url().includes('/v1/trips?') && r.url().includes('cursor='));
      await more.click();await pending;
    }
    await wait(450);
    assert.equal(await more.count(),0);assert.equal(await card.count(),n);
    assert.equal(singles,0);assert.equal(events.length,lengths.length);
    c.pages.push({n,lengths,requests:events.length,singles,privateFields:0});
    if(!oldTotals)assert.equal(events.length,Math.ceil(n/20));
  }
  const ref=db.doc('beta2Trips/'+id(0));
  const first=async()=>{
    const pending=tab.waitForResponse(r=>r.url().includes('/v1/trips?totals=shared'));
    await tab.reload();const row=(await (await pending).json()).items[0];await card.first().waitFor();return row;
  };
  const target=card.filter({has:tab.getByRole('heading',{name:'Chuyến số 1',exact:true})});
  await ref.collection('financial').doc('current').update({actual:{VND:375000}});
  assert.deepEqual((await first()).finances,{budget:null,sharedActual:{VND:375000}});
  await target.locator('.tm-hub-wallet').waitFor();await target.screenshot({path:out+'updated.png'});
  const grant=ref.collection('grants').doc(actor);
  await grant.update({role:'VIEWER'});
  const viewer=await first();assert.equal(viewer.role,'VIEWER');assert(!('finances' in viewer));
  assert.equal(await target.locator('.tm-hub-wallet').count(),0);
  await target.screenshot({path:out+'viewer.png'});
  await grant.update({state:'REVOKED'});
  assert.deepEqual(await first(),{id:id(0),available:false});
  assert.equal(await target.count(),0);
  assert.equal((await tab.request.get('/v1/trips/'+id(0)+'/expenses/overview',{headers})).status(),404);
  c.permissions={companion:375000,viewerTotals:false,revoked:false,overview:404};
  await tab.context().close();
 }else if(readerCase){
  const {db}=(await import('../services/api/lib/firebase-admin.mjs')).getFirebaseAdmin();
  c.rooms=[];c.notices=[];
  const names=['Hội An cuối tuần','An Phạm'];
  const links=l('.tm-thread-link');
  for(const [width,height] of [[768,1024],[390,844],[350,680],[320,640]]){
    await p.setViewportSize({width,height});await go('/inbox');
    for(const [index,name] of names.entries()){
      const open=links.filter({hasText:name}).first();await open.waitFor();
      await open.focus();await p.keyboard.press('Enter');
      const heading=l('.tm-inbox-conversation-heading h1');
      await heading.filter({hasText:name}).waitFor();await wait(350);
      assert.equal(await p.getByRole('heading',{level:1}).count(),1);
      const info=await heading.evaluate(n=>({visible:n.getBoundingClientRect().top>=0 && n.getBoundingClientRect().bottom<=innerHeight,
        pageOverflow:document.documentElement.scrollWidth-innerWidth,clipped:n.scrollWidth-n.clientWidth}));
      c.rooms.push({width,name,...info});
      await shot('room-'+width+'-'+index);
      await p.getByRole('link',{name:'Về hộp thư'}).click();await p.waitForURL('**/inbox');
    }
  }
  const base=db.collection('beta2Accounts/beta2-demo-owner/notifications');
  const batch=db.batch();
  for(let i=0;i<6;i++)batch.set(base.doc('qa-voice-'+i),{type:'comment',targetId:'qa-removed',actor:'beta2-demo-ux4',read:false,createdAt:Date.now()+i});
  await batch.commit();
  for(const [lang,width] of [['vi',390],['en',768]]){
    await p.setViewportSize({width,height:844});
    await p.evaluate(value=>localStorage.setItem('tripmate.language',value),lang);
    await go('/notifications');
    const actions=l('.tm-mark-read');await actions.first().waitFor();
    const labels=await actions.evaluateAll(items=>items.map(n=>n.getAttribute('aria-label')));
    assert(labels.length>=5&&new Set(labels).size===labels.length);
    const prefix=lang==='vi'?'Đánh dấu đã đọc':'Mark as read';
    assert(labels.every(label=>label.startsWith(prefix+' · ')));
    const tree=await l('.tm-notice-items').ariaSnapshot();
    assert(labels.every(label=>tree.includes(label)));
    const target=actions.first();await target.focus();await shot('before-'+lang);
    const put=p.waitForResponse(r=>r.url().includes('/read') && r.request().method()==='PUT');
    await p.keyboard.press('Enter');assert.equal((await put).status(),200);
    await p.waitForFunction(n=>document.querySelectorAll('.tm-mark-read').length===n-1,labels.length);
    await wait(400);
    const focus=await p.evaluate(()=>({tag:document.activeElement.tagName,row:!!document.activeElement.closest('.tm-notice-row'),action:!!document.activeElement.closest('.tm-mark-read')}));
    const success=lang==='vi'?'Đã đánh dấu thông báo là đã đọc.':'Notification marked as read.';
    const region=l('.tm-notice-list [role=status]').filter({hasText:success});
    assert((await region.ariaSnapshot()).includes(success));
    await shot('after-'+lang);
    assert.equal(focus.tag,'ARTICLE');await p.keyboard.press('Enter');await wait(450);
    assert.equal(await actions.count(),labels.length-1);
    c.notices.push({lang,announcedText:success,repeatEnterNoChange:true,buttons:labels.length,unique:new Set(labels).size,first:labels[0],focus});
  }
  assert(c.rooms.every(r=>r.visible&&!r.pageOverflow&&!r.clipped));
  assert(c.notices.every(r=>r.focus.row&&!r.focus.action));
 }else if(yearCase){
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await go('/trips');
  const headers={authorization:(await watch).headers().authorization};
  for(const id of ['son-tra','thien-mu']){
    const r=await p.request.put('/v1/saved/place/'+id,{headers,data:{enabled:true}});assert.equal(r.status(),200);
  }
  const add=(start,offset)=>new Date(Date.parse(start)+offset*86400000).toISOString().slice(0,10);
  const start='2028-01-01',moved='2028-02-29';
  c.limits=[];
  for(const [span,width,height] of [[364,1440,900],[365,768,1024],[366,390,844]]){
    await p.setViewportSize({width,height});
    const end=add(start,span-1),last=add(moved,span-1),title='Ngày cuối '+span;
    await go('/trips/new');await l('[name=destination]').fill('Đà Lạt');await l('.tm-voyage-settings summary').click();await l('[name=title]').fill(title);
    await l('input[name=startDate]').fill(start);await l('input[name=endDate]').fill(end);
    await l('.tm-create-submit').click();await p.waitForURL('**/planner');
    const plan=new URL(p.url()).pathname,trip=plan.replace('/planner',''),id=trip.split('/').pop();
    const read=async()=>{
      const r=await p.request.get('/v1'+trip,{headers});assert.equal(r.status(),200);return r.json();
    };
    const post=()=>p.waitForResponse(r=>r.url().endsWith('/v1'+trip+'/apply') && r.request().method()==='POST');
    assert.equal((await read()).trip.endDate,end);
    const editor=l('form.tm-activity-note');
    await l('.tm-add-day-stop:visible').first().click();await editor.locator('.tm-writing-title input').fill(title);
    await editor.locator('.tm-slot-date').click();
    const day=editor.locator('input[type=date]');
    await day.fill(add(end,1));
    assert(await l('.tm-plan-save button[type=submit]').isDisabled());
    await day.fill(end);await editor.locator('input[type=time]').fill('08:00');
    await editor.locator('[aria-label="Xếp vào ngày"] button[aria-pressed=true]').filter({hasText:'Ngày '+span}).waitFor();
    await shot('day-'+span);
    const saved=post();await l('.tm-plan-save button[type=submit]').click();assert.equal((await saved).status(),200);
    await editor.waitFor({state:'detached'});
    assert.deepEqual((await read()).activities.map(x=>x.date),[end]);
    await go('/saved');await btn('Chọn nhiều').click();
    for(const text of ['Bán đảo Sơn Trà','Chùa Thiên Mụ'])await l('.tm-saved-check').filter({hasText:text}).click();
    await l('.tm-selection-bar button.tm-primary').click();await l('.tm-route-target select').selectOption(id);
    const merge=l('.tm-route-merge');
    await merge.locator('select').first().waitFor();assert.equal(await merge.locator('select').count(),2);
    const route=merge.locator('select[aria-label*="Sơn Trà"]');
    assert.equal(await route.locator('option').count(),span+1);
    await route.selectOption(String(span));
    await merge.locator('select[aria-label*="Thiên Mụ"]').selectOption('2');
    const submit=merge.locator('button.tm-primary');await submit.scrollIntoViewIfNeeded();await shot('merge-'+span);
    const applied=post();await submit.click();assert.equal((await applied).status(),200);
    await p.waitForURL('**/planner?*');
    const check=async(first,final)=>{
      const {trip,activities}=await read();
      assert.equal(trip.startDate,first);assert.equal(trip.endDate,final);assert.equal(activities.length,3);
      assert.equal(activities.filter(x=>x.date===final).length,2);
      assert.equal(activities.find(x=>x.placeId==='thien-mu').date,add(first,1));
    };
    await check(start,end);
    await go(plan+'?dates=1');
    await l('input[name=start]').fill(moved);await l('input[name=end]').fill(add(moved,366));
    assert(await btn('Áp dụng').isDisabled());await l('input[name=end]').fill(last);
    await shot('shift-'+span);const shifted=post();await btn('Áp dụng').click();assert.equal((await shifted).status(),200);
    await check(moved,last);
    await go(plan+'?day='+last);await p.reload();
    await l('.tm-plan-step').filter({hasText:'Bán đảo Sơn Trà'}).waitFor();
    await l('.tm-plan-step').filter({hasText:title}).waitFor();await shot('reload-'+span);
    await check(moved,last);
    c.limits.push({span,width,start,end,moved,last,activities:3,confirmedOnFinalDay:2,beyondEndDisabled:true,day367Disabled:true});
  }
 }else if(navCase){
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.addInitScript(()=>{
    document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.fontSize=localStorage.getItem('qa-scale')+'%'},{once:true});
  });
  c.items=[];
  for(const lang of ['vi','en']){
    const labels=lang==='vi'?['Cộng đồng','Khám phá','Tạo','Chuyến đi','Hồ sơ']:['Community','Explore','Create','Trips','Profile'];
    await p.evaluate(value=>localStorage.setItem('tripmate.language',value),lang);
    for(const width of [320,390]){
      await p.setViewportSize({width,height:width===320?640:844});
      for(const scale of [100,150,200]){
        await p.evaluate(value=>localStorage.setItem('qa-scale',value),String(scale));
        if(scale===100)await go('/community');
        await p.evaluate(value=>document.documentElement.style.fontSize=value+'%',scale);
        await l('.tm-post-heading').first().waitFor();
        await wait(350);
        const tag=[lang,width,scale].join('-');
        const dock=l('.tm-mobile-bottom nav .tm-nav-link');
        const names=await dock.evaluateAll(links=>links.map(a=>a.getAttribute('aria-label')));
        assert.deepEqual(names,labels);
        const rects=await p.evaluate(()=>{
          const nodes=s=>Array.from(document.querySelectorAll(s)).filter(n=>n.offsetWidth).map(n=>{
            const r=n.getBoundingClientRect();
            return {name:n.getAttribute('aria-label')??n.textContent.trim(),x:r.x,y:r.y,w:r.width,h:r.height,overflow:n.scrollWidth-n.clientWidth};
          });
          return [nodes('.tm-mobile-utility a,.tm-mobile-utility button'),nodes('.tm-mobile-bottom nav .tm-nav-link'),nodes('.tm-page-tabs button')];
        });
        const issues=[];
        for(const row of rects){
          row.forEach(({name,x,y,w,h,overflow},i)=>{
            if(x<-.5||x+w>width+.5||w<43.5||h<43.5||overflow>1)issues.push({name,x,y,w,h,overflow});
            for(const r of row.slice(i+1))if(Math.min(r.x+r.w,x+w)-Math.max(x,r.x)>.5&&Math.min(r.y+r.h,y+h)-Math.max(y,r.y)>.5)issues.push([name,r.name]);
          });
        }
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        if(scale>=150||issues.length||overflow)await shot(tag);
        if(scale===200){
          const card=l('.tm-daily-question');
          await card.evaluate(n=>n.scrollIntoView({block:'center'}));
          const excess=await card.evaluate(n=>n.scrollWidth-n.clientWidth);
          if(excess>1)issues.push({name:'daily-question',overflow:excess});
          await shot('question-'+tag);
          await p.evaluate(()=>window.scrollTo(0,0));
        }
        for(const selector of ['.tm-mobile-utility a:visible,.tm-mobile-utility button:visible','.tm-mobile-bottom nav .tm-nav-link:visible','.tm-page-tabs button:visible']){
          const nodes=l(selector);
          for(const el of await nodes.all()){
            await el.focus();
            assert(await el.evaluate(e=>document.activeElement===e && !e.matches(':disabled') && e.tabIndex>=0));
          }
        }
        await dock.first().focus();
        for(let i=1;i<5;i++){
          await p.keyboard.press('Tab');
          assert(await dock.nth(i).evaluate(n=>document.activeElement===n));
        }
        const excess=!overflow?[]:await p.evaluate(()=>[...document.querySelectorAll('body *')].flatMap(n=>{
          const r=n.getBoundingClientRect();
          if(!r.width || r.right<=innerWidth+.5 || r.left>=innerWidth)return [];
          return [[n.parentElement.className?.toString().slice(0,38),n.className?.toString().slice(0,38),n.tagName,Math.round(r.x),Math.round(r.right)]];
        }).slice(0,18));
        c.items.push({tag,names,regions:rects.map(row=>row.length),issues,overflow,excess});
      }
      await l('.tm-mobile-bottom nav .tm-nav-link').nth(1).click();
      await btn(lang==='vi'?'Xem bản đồ':'View map').click();
      const next=l('.tm-map-pin[aria-pressed=false]').first();await next.waitFor();
      await next.focus();const chosen=await next.getAttribute('title');
      await p.keyboard.press('Enter');
      await l('.tm-map-pin[aria-pressed=true][title="'+chosen+'"]').waitFor();
      await shot('map-'+lang+'-'+width);
      (c.pins??=[]).push({lang,width,chosen});
    }
  }
  if(!observeNav)assert.ok(c.items.every(i=>!i.issues.length && !i.overflow));
 }else if(midnightCase){
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const beforeMidnight='2026-12-22',afterMidnight='2026-12-23',zone='Asia/Tokyo';
  const {tab:hub,headers}=await login(6),ctx=hub.context();
  const call=async(url,body)=>{
    const res=await hub.request.fetch(url,{headers,method:body?'POST':'GET',data:body});
    assert.equal(res.status(),200,url+' returned '+res.status());return res.json();
  };
  const trips=[];
  for(const [title,startDate,endDate,days] of [
    ['Một ngày ở Tokyo',beforeMidnight,beforeMidnight,[beforeMidnight]],
    ['Hai ngày với bạn',beforeMidnight,afterMidnight,[beforeMidnight,afterMidnight]],
    ['Chuyến chưa chốt ngày về','2026-12-21',null,['2026-12-21',beforeMidnight,afterMidnight]],
    ['Hẹn ngày mai',afterMidnight,null,[afterMidnight]]
  ]){
    const {id}=await call('/v1/trips',{title,startDate,endDate,timezone:zone,destination:'Tokyo',operationId:key(),savedPlaceIds:[]});
    const path='/v1/trips/'+id;
    for(const [index,date] of days.entries()){
      await call(path+'/apply',{action:'save-stop',operationId:key(),baseRevision:index+1,stopId:'stop-'+index,privateNote:'',
        fields:{title:'Đi bộ sáng '+date.slice(-2),date,time:'07:00',placeId:null,dayIndex:null,sharedNote:''}});
    }
    const detail=await call(path),row=(await call('/v1/trips?preferred='+id)).items.find(r=>r.id===id);
    assert.equal(detail.trip.endDate,days.length>1?days.at(-1):endDate);
    assert.deepEqual(detail.trip,row.trip);
    if(!endDate && days.length>1)assert(detail.trip.automaticEnd);
    assert.equal(detail.activities.length,days.length);
    trips.push({id,title,days});
  }
  const [today,planner,detail]=await Promise.all([ctx.newPage(),ctx.newPage(),ctx.newPage()]);
  const card=(tab,i)=>tab.locator('.tm-trip-hub-card').filter({hasText:trips[i].title});
  await ctx.clock.install({time:new Date('2026-12-22T23:59:20+09:00')});
  const goPlan=(tab,i,day)=>tab.goto('/trips/'+trips[i].id+'/planner?day='+day);
  await Promise.all([hub.goto('/trips'),today.goto('/trips'),goPlan(planner,0,beforeMidnight),goPlan(detail,2,beforeMidnight)]);
  await card(today,2).locator('.tm-day-launch').click();
  const phases=()=>Promise.all(trips.map((_,i)=>card(hub,i).getAttribute('data-phase')));
  const stage=planner.locator('.tm-trip-title p');
  await today.locator('#today-stop').filter({hasText:'Đi bộ sáng 22'}).waitFor();
  await detail.locator('.tm-plan-step').filter({hasText:'Đi bộ sáng 22'}).waitFor();
  assert.match(await stage.textContent(),/Đang đi/);
  assert.deepEqual(await phases(),['active','active','active','upcoming']);
  await hub.screenshot({path:out+'before.png'});
  await ctx.clock.fastForward(45_000);
  await today.locator('.tm-local-time').filter({hasText:'00:00'}).waitFor();
  await today.locator('#today-stop').filter({hasText:'Đi bộ sáng 23'}).waitFor();
  await wait(500);
  const after=await phases(),caption=await stage.textContent();
  const day=await card(hub,2).locator('.tm-hub-day').textContent();
  c.rollover={zone,after,caption,day,client:await hub.evaluate(()=>Intl.DateTimeFormat().resolvedOptions().timeZone)};
  for(const [name,tab] of Object.entries({hub,planner,today}))await tab.screenshot({path:out+name+'.png'});
  if(!observeMidnight){
    assert.deepEqual(after,['past','active','active','active']);
    assert.match(caption,/Đã qua/);assert.match(day,/3/);
    for(const [i,trip] of trips.entries()){
      for(const date of trip.days){
        await goPlan(detail,i,date);
        const step=detail.locator('.tm-plan-step').filter({hasText:'Đi bộ sáng '+date.slice(-2)});
        await step.waitFor();await detail.reload();await step.waitFor();
      }
    }
    await hub.reload();assert.deepEqual(await phases(),after);
    await today.reload();await today.locator('#today-stop').filter({hasText:'Đi bộ sáng 23'}).waitFor();
    await today.screenshot({path:out+'reload.png'});
    c.reload={allDates:7,today:'Đi bộ sáng 23',phases:after};
  }
  await ctx.close();
 }else if(exportCase){
  const {db}=(await import('../services/api/lib/firebase-admin.mjs')).getFirebaseAdmin();
  const {exportGroups}=await import('../packages/api-contract/social.ts');
  const roles=['OWNER','EDITOR','COMPANION'];
  const users=await Promise.all([4,5,6].map(async n=>{
    const loginData=await login(n-1);
    return {...loginData,uid:'beta2-demo-ux'+n,n,handle:'demo-ux'+n};
  }));
  const count=66,key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const code=i=>'qa-export-'+String(i).padStart(3,'0');
  const label=({n},i)=>'Ghi chú cá nhân '+n+' mã '+code(i);
  for(let start=0;start<count;start+=10){
    const batch=db.batch();
    for(let i=start;i<Math.min(count,start+10);i++){
      const id=code(i),trip=db.doc('beta2Trips/'+id);
      const owner=users[i%3];
      batch.create(trip,{title:'Nội dung chung '+id,destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',startDate:null,endDate:null,state:'OPEN',revision:1,ownerUid:owner.uid,
          source:{title:'Withdrawn source',author:'old-handle',version:1,guideId:'unavailable'},grantVersion:5});
      batch.create(trip.collection('plans').doc('current'),{revision:1,priorOrder:{actor:users[(i+1)%3].uid},activities:[
          {id:'pin',title:'Hồ',placeId:null,date:null,time:null,sharedNote:'Chung '+id,photoSuggestionId:'private-link'},
        ]});
      for(const [j,user] of users.entries()){
        const role=roles[(3+j-i%3)%3];
        batch.create(db.doc('beta2Accounts/'+user.uid+'/trips/'+id),{id});
        if(role!=='OWNER')batch.create(trip.collection('grants').doc(user.uid),{state:i<3?'REVOKED':'ACTIVE',role});
        batch.create(trip.collection('private').doc(user.uid),{
          ownerUid:user.uid,stopNotes:{pin:label(user,i)},visited:i%2?['pin']:[],
          reminders:[{id:key(),text:'Nhắc · '+label(user,i),done:i%2===0}],
        });
      }
    }
    await batch.commit();
  }
  c.exports=[];
  for(const [j,user] of users.entries()){
    const {tab,headers}=user;
    const revoked=(j+1)%3;
    assert.equal((await tab.request.get('/v1/trips/'+code(revoked),{headers})).status(),404);
    const downloads=[],reads={};
    tab.on('download',d=>downloads.push(d));
    tab.on('response',r=>{
      const u=new URL(r.url());
      if(u.pathname!=='/v1/account/export'||r.status()!==200)return;
      const g=u.searchParams.get('group');reads[g]=(reads[g]??0)+1;
    });
    await tab.goto('/settings/privacy');
    const save=tab.getByRole('button',{name:'Xuất dữ liệu cá nhân',exact:true});
    await save.waitFor();
    if(j===0){
      await tab.route(/\/v1\/account\/export\?group=privateTrips&cursor=/,r=>r.abort('internetdisconnected'),{times:1});
      await save.click();await tab.locator('.tm-privacy-actions [role=alert]').waitFor();
      assert.equal(downloads.length,0);await tab.screenshot({path:out+'interrupted.png'});
      for(const k of Object.keys(reads))delete reads[k];
    }
    const pending=tab.waitForEvent('download',{timeout:40000});
    await save.click();const download=await pending;
    const chunks=[];for await(const part of await download.createReadStream())chunks.push(part);
    const bytes=Buffer.concat(chunks).toString('utf8'),result=JSON.parse(bytes);
    await download.delete();assert.equal(downloads.length,1);assert.deepEqual(Object.keys(result),exportGroups);
    assert.equal(result.profile.length,1);assert.equal(result.profile[0].handle,user.handle);
    const owned=result.trips.filter(row=>row.id.startsWith('qa-export-'));
    const privateRows=result.privateTrips.filter(row=>row.id.startsWith('qa-export-'));
    assert.equal(owned.length,22);assert.equal(privateRows.length,44);
    assert.equal(reads.privateTrips,4);assert.equal(reads.trips,2);
    for(const other of users.filter(x=>x!==user)){
      assert(!bytes.includes('Ghi chú cá nhân '+other.n+' mã'));
      assert(!bytes.includes(other.uid));
    }
    const all=[...owned,...privateRows];
    assert.equal(new Set(all.map(row=>row.id)).size,count);
    for(let i=0;i<count;i++){
      const entry=all.find(row=>row.id===code(i));
      assert.equal(entry.private.reminders.length,1);
      assert.equal(entry.private.reminders[0].text,'Nhắc · '+label(user,i));
      assert.equal(entry.private.stopNotes.pin,label(user,i));
      assert.deepEqual(entry.private.visited,i%2?['pin']:[]);
      if(i%3===j){
        assert.equal(entry.trip.ownerUid,user.uid);
        assert.equal(entry.plan.activities[0].sharedNote,'Chung '+code(i));
        assert(!entry.trip.source && !entry.plan.priorOrder && !entry.plan.activities[0].photoSuggestionId);
      }
      else {assert.deepEqual(Object.keys(entry).sort(),['id','private']);assert(!bytes.includes('Nội dung chung '+code(i)))}
    }
    assert(!bytes.includes('grantVersion')&&!bytes.includes('REVOKED'));
    c.exports.push({account:j+1,downloads:1,groups:exportGroups.length,owned:owned.length,editor:22,companion:22,privateRows:privateRows.length,unique:all.length,privatePages:reads.privateTrips,ownedPages:reads.trips,otherNotes:0,otherProfiles:0,otherGrants:0,revokedTripStatus:404});
    if(j<2){
      const en=j===1, lang=en?'en':'vi', article=en?'#english':'#tieng-viet';
      if(en){await tab.evaluate(()=>localStorage.setItem('tripmate.language','en'));await tab.reload()}
      const policy=tab.getByRole('link',{name:en?'Privacy policy':'Chính sách quyền riêng tư',exact:true});
      await policy.waitFor();await policy.scrollIntoViewIfNeeded();await wait(400);
      await tab.locator('.tm-privacy-actions').screenshot({path:out+'actions-'+lang+'.png'});
      await policy.click();
      await tab.waitForURL('**/privacy'+article);
      const content=await tab.locator(article).innerText();
      for(const term of ['Supabase','Firebase','Resend','Google Maps','JSON','Vercel','Photon','Valhalla'])assert(content.includes(term));
      await tab.locator(article+' a[href="/settings/privacy"]').click();
      const help=tab.getByRole('link',{name:en?'Data deletion instructions':'Hướng dẫn xóa dữ liệu',exact:true});
      await help.click();await tab.waitForURL('**/data-deletion'+article);
      const form=tab.locator(article+' form'),requests=[];
      await tab.route('**/auth/otp/*data-deletion',route=>{
        const req=route.request(),url=new URL(req.url());
        requests.push({local:url.origin===new URL(baseURL).origin,path:url.pathname,locale:req.postDataJSON().locale});
        return route.fulfill({json:{status:requests.length===1?'sent':'requested',receiptId:'demo-only'}});
      });
      await form.locator('[name=email]').fill('demo@example.invalid');
      await form.locator('button[type=submit]').click();
      await form.locator('[name=code]').fill('111111');
      await form.locator('button[type=submit]').click();
      await form.getByText(/demo-only/).waitFor();
      assert.deepEqual(requests,['request','confirm'].map(action=>({local:true,path:'/v1/auth/otp/'+action+'-data-deletion',locale:lang})));
      await tab.locator(article+' .action').click();await policy.waitFor();
      assert.equal(await tab.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
      (c.policy??=[]).push({lang,links:2,returned:true,simulated:requests});
    }
    await tab.context().close();
  }
  c.partialDownloads=0;
 }else if(ledgerCase){
  const {db}=(await import('../services/api/lib/firebase-admin.mjs')).getFirebaseAdmin();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await go('/trips/'+f.tripId+'/expenses');
  const owner={tab:p,headers:{authorization:(await watch).headers().authorization}};
  const [friend,viewer,other]=await Promise.all([login(1),login(2),login(3)]);
  const call=async({tab,headers},url,expected=200,body,method=body?'POST':'GET')=>{
    const res=await tab.request.fetch(url,{headers,method,data:body});
    assert.equal(res.status(),expected,method+' '+url+' got '+res.status()+' expected '+expected);
    return res.json();
  };
  const lead='beta2-demo-owner',member='beta2-demo-companion';
  const matrix=[];
  let trip,overview,ledger,root,due;
  for(const history of [19,20,21])for(const order of ['before','after','both']){
    const {id}=await call(owner,'/v1/trips',200,{operationId:key(),title:'Cuối tuần ở Đà Lạt',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',startDate:null,endDate:null,savedPlaceIds:[]});
    trip='/v1/trips/'+id;ledger=trip+'/expenses';overview=ledger+'/overview';
    root=db.doc('beta2Trips/'+id);
    const batch=db.batch(),grants=root.collection('grants');
    for(let i=0;i<history;i++){
      const prefix=order==='before'||(order==='both'&&i%2===0)?'000':'zzz';
      batch.create(grants.doc(prefix+'-past-'+i),{state:'REVOKED',role:'COMPANION'});
    }
    for(const [uid,role] of [[member,'COMPANION'],['beta2-demo-viewer','VIEWER']]){
      batch.create(grants.doc(uid),{state:'ACTIVE',role});
      batch.create(db.doc('beta2Accounts/'+uid+'/trips/'+id),{id});
    }
    batch.create(grants.doc('expired'),{state:'ACTIVE',role:'EDITOR',expiresAt:new Date(0)});
    await batch.commit();
    const fresh=await call(friend,overview);
    assert.deepEqual(fresh.members.map(x=>x.uid),[lead,member]);assert.equal(fresh.canManage,false);
    await call(viewer,overview,404);
    const meal={operationId:key(),baseRevision:1,originalAmount:200000,currency:'VND',category:'Ăn uống',visibility:'shared',note:'Bữa sáng bên hồ',splitWith:[]};
    const result=await call(friend,ledger,200,meal);
    assert.deepEqual(await call(friend,ledger,200,meal),result);
    const rows=(await call(owner,ledger)).items;assert.equal(rows.length,1);
    assert.deepEqual(rows[0].splitWith,[lead,member]);assert.equal(rows[0].payerUid,member);
    const total=await call(owner,overview);
    due={from:lead,to:member,currency:'VND',minorAmount:100000};
    assert.deepEqual(total.split,[due]);assert.deepEqual(total.sharedActual,{VND:200000});
    matrix.push({history,order,members:fresh.members.length,written:rows.length,share:total.split[0].minorAmount});
  }
  c.matrix=matrix;
  const path=ledger.slice(3),balance=l('#trip-transfers');
  await p.setViewportSize({width:1440,height:900});await go(path);
  await balance.locator('.tm-balance').waitFor();await shot('shared');
  const layouts=async()=>{
    for(const [width,height] of [[1440,900],[1280,800],[768,1024],[390,844],[350,680]]){
      await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:width===390?'dark':'light'});
      await p.evaluate(()=>scrollTo(0,0));await wait(250);await shot('meal-'+width);
      const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      data.metrics.push({width,height,overflow});
      if(!before)assert.equal(overflow,0);
    }
    await p.setViewportSize({width:1440,height:900});await p.emulateMedia({colorScheme:'light'});
  };
  await layouts();
  if(!before){
    const share=l('.tm-expense-share').first();
    assert.match(await share.innerText(),/100[.,]000/);
    await l('#trip-transfers summary').first().click();
    await shot('formula');await l('#trip-transfers summary').first().click();
  }
  const priv={operationId:key(),baseRevision:2,independentPrivate:true,originalAmount:125000,currency:'VND',category:'Ăn uống',visibility:'private',note:'Cà phê riêng',splitWith:[]};
  for(const originalAmount of [null,0,-1,'125.000',12.5])await call(friend,ledger,422,{...priv,operationId:key(),originalAmount});
  assert.equal((await call(friend,ledger+'?visibility=private')).items.length,0);
  await call(friend,ledger,200,priv);await call(friend,ledger,200,priv);
  const mine=await call(friend,overview),theirs=await call(owner,overview);
  assert.deepEqual(mine.privateActual,{VND:125000});assert.deepEqual(mine.sharedActual,{VND:200000});assert.deepEqual(mine.actual,{VND:325000});
  assert.deepEqual(theirs.privateActual,{});assert.deepEqual(theirs.actual,{VND:200000});
  assert.equal((await call(owner,ledger+'?visibility=private')).items.length,0);
  await friend.tab.goto(path);await friend.tab.getByRole('button',{name:'Chỉ mình tôi',exact:true}).click();
  await friend.tab.locator('.tm-expense-row').filter({hasText:'Cà phê riêng'}).first().waitFor();
  await friend.tab.screenshot({path:out+'personal.png'});
  const grant=async()=> (await call(owner,trip+'/members')).items.find(m=>m.uid===member);
  const change=async role=>call(owner,trip+'/members/'+member,200,{role,grantVersion:(await grant()).grantVersion},'PUT');
  await change('VIEWER');await call(friend,overview,404);await call(friend,ledger,403,priv);
  assert.deepEqual((await call(owner,overview)).split,[due]);
  await call(friend,trip+'/leave',200,{grantVersion:(await grant()).grantVersion,operationId:key()});
  await call(friend,trip,404);await call(friend,overview,404);
  const former=await call(owner,overview);assert.deepEqual(former.split,[due]);assert.equal(former.former[0].uid,member);
  await go(path);await balance.getByText(/Khoản của thành viên cũ/).waitFor();
  await balance.scrollIntoViewIfNeeded();await shot('former');
  const join=async(actor,handle,role)=>{
    const invite=await call(owner,trip+'/invites',200,{role,handle,operationId:key()});
    await call(actor,'/v1/invites/'+invite.id+'/accept',200,{});
  };
  await join(other,'demo-ux4','COMPANION');
  const newView=await call(other,overview);assert.deepEqual(newView.split,[]);assert.equal(newView.former,undefined);
  assert.equal(newView.privateActual.VND,undefined);
  await call(other,trip+'/settlements',403,{operationId:key(),...due});
  await join(friend,'demo-companion','COMPANION');
  const rejoined=await call(friend,overview);assert.deepEqual(rejoined.split,[due]);assert.equal(rejoined.former,undefined);
  assert.deepEqual(rejoined.privateActual,{VND:125000});
  await go(path);await friend.tab.goto(path);
  const people=[owner,friend],endpoint=trip+'/settlements',queued=[];
  const both=Promise.withResolvers();
  for(const {tab} of people){
    await tab.getByRole('button',{name:'Đánh dấu đã tất toán',exact:true}).click();
    await tab.route('**'+endpoint,async r=>{
      queued.push(r.request().postDataJSON());if(queued.length===2)both.resolve();
      await Promise.race([both.promise,wait(8000)]);await r.continue();
    });
  }
  await shot('confirmation');
  const results=await Promise.all(people.map(async who=>{
    const r=who.tab.waitForResponse(r=>r.url().endsWith(endpoint));
    await who.tab.getByRole('button',{name:'Xác nhận đã chuyển'}).click();
    const response=await r;return {who,code:response.status(),body:response.request().postDataJSON()};
  }));
  assert.deepEqual(results.map(r=>r.code).sort(),[200,409]);
  const loser=results.find(r=>r.code===409).who.tab,winner=results.find(r=>r.code===200);
  await loser.locator('.tm-confirm-balance [role=alert]').waitFor();await loser.screenshot({path:out+'stale.png'});
  await loser.getByText('Cập nhật số dư',{exact:true}).click();
  await call(winner.who,endpoint,200,winner.body);
  const final=await call(owner,overview);
  assert.deepEqual(final.split,[]);assert.deepEqual(final.sharedActual,{VND:200000});
  const settled=await root.collection('settlements').get();assert.equal(settled.size,1);
  assert.equal(settled.docs[0].get('minorAmount'),100000);
  await go(path);await balance.locator('.tm-balance-empty').waitFor();await shot('complete');
  const more=friend.tab;
  for(let i=0;i<20;i++)await call(friend,ledger,200,{...priv,originalAmount:1000,operationId:key(),note:'Nước uống '+(i+1),category:'Khác'});
  await more.reload();
  await more.getByRole('button',{name:'Chỉ mình tôi',exact:true}).click();
  const title=more.locator('.tm-spend-card[data-shared=false] strong');
  await more.locator('.tm-expense-row').first().waitFor();
  await more.locator('.tm-spend-card small').first().waitFor();await wait();
  const partial=await title.innerText();
  await more.screenshot({path:out+'partial.png'});
  const expected=(await call(friend,overview)).privateActual;
  assert.deepEqual(expected,{VND:145000});assert.deepEqual((await call(owner,overview)).privateActual,{});
  if(!before)assert.match(partial,/145[.,]000/);
  await more.locator('.tm-expense-filters').getByText('Khác',{exact:true}).click();
  await more.getByText(/Tạm tính các khoản đã tải/).first().waitFor();
  await more.getByRole('button',{name:'Tải thêm',exact:true}).first().click();
  await more.getByText(/Tạm tính các khoản đã tải/).first().waitFor({state:'hidden'});
  await wait();assert.match(await title.innerText(),/20[.,]000/);
  await more.locator('.tm-expense-filters').getByText('Tất cả',{exact:true}).click();
  assert.match(await title.innerText(),/145[.,]000/);
  c.privatePages={rows:21,first:partial,server:145000,filtered:20000};
  c.checks={private:125000,shared:200000,invalidAmount:5,ownerPrivateRows:0,duplicatedWrites:0,viewerOverview:404,afterLeave:404,retained:100000,newcomerDebt:0,unrelatedSettlement:403,rejoined:100000,concurrent:[200,409],entries:settled.size,remaining:final.split.length};
  for(const {tab} of [friend,viewer,other])await tab.context().close();
 }else if(clashCase){
  const {db}=(await import('../services/api/lib/firebase-admin.mjs')).getFirebaseAdmin();
  const uid=(await db.doc('beta2Trips/'+f.tripId).get()).get('ownerUid');
  const batch=db.batch(),makeId=i=>'0000-date-'+String(i).padStart(3,'0');
  for(let i=0;i<43;i++){
    const id=makeId(i);
    const date=i===1?'2028-01-15':i===21?'2028-02-29':i===41?'2028-04-20':i===0?'2028-02-27':null;
    const title=i===1?'Đảo mùa xuân':i===21?'Đường hoa Đà Lạt':i===41?'Biển tháng tư':i===0?'Mất quyền cũ':'Chưa hẹn ngày '+i;
    batch.create(db.doc('beta2Trips/'+id),{title,destination:'Đà Lạt',startDate:date,endDate:i===21?null:date,
      revision:1,timezone:'Asia/Ho_Chi_Minh',state:'OPEN',ownerUid:i===0?'removed-fixture':uid});
    batch.create(db.doc('beta2Accounts/'+uid+'/trips/'+id),{});
    if(i===21)batch.create(db.doc('beta2Trips/'+id+'/plans/current'),{revision:1,activities:[{date:'2028-03-02'}]});
  }
  await batch.commit();
  await p.clock.setFixedTime(new Date('2026-12-21T12:00:00+07:00'));
  let reads=0,fail=false,hold;
  const match=l('.tm-date-clash'),start=l('input[name=startDate]'),end=l('input[name=endDate]');
  const check=async(i)=>{
    await match.locator('a[href="/trips/'+makeId(i)+'/planner"]').waitFor();
    assert(!(await l('body').innerText()).includes('Mất quyền cũ'));
  };
  await p.route(/\/v1\/trips(\?|$)/,async r=>{
    if(r.request().method()!=='GET')return r.continue();
    reads++;
    if(new URL(r.request().url()).searchParams.has('cursor')){
      if(fail){fail=false;return r.abort()}
      if(hold){hold.started.resolve();await hold.gate.promise}
    }
    return r.continue();
  });
  const manual=async()=>{await go('/trips/new');await l('[name=destination]').fill('Đà Lạt');reads=0};
  await p.setViewportSize({width:1440,height:900});
  await manual();
  await start.fill('2028-04-20');await btn('Trong ngày').click();
  const views=async()=>{
    for(const [width,height] of [[1440,900],[1280,800],[768,1024],[390,844],[350,680]]){
      await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:width===390?'dark':'light'});
      await p.evaluate(()=>scrollTo(0,0));await wait(400);await shot('dates-'+width);
      const layout=await p.evaluate(()=>{
        const measure=selector=>Math.round(document.querySelector(selector).getBoundingClientRect().bottom);
        return {action:measure('.tm-create-submit'),dates:measure('.tm-travel-dates'),overlap:measure('.tm-date-clash'),overflow:document.documentElement.scrollWidth-innerWidth};
      });
      data.metrics.push({width,height,...layout});
      if(!priorClash){
        assert.equal(layout.overflow,0);assert(layout.action<=height && layout.overlap<layout.action-52);
        assert(await p.evaluate(()=>{
          const target=document.querySelector('.tm-create-submit'),box=target.getBoundingClientRect();
          return target.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
        }));
      }
    }
    await p.setViewportSize({width:1440,height:900});await p.emulateMedia({colorScheme:'light'});
  };
  if(priorClash){
    await check(41);await shot('unbounded');
    c.unbounded=reads;assert.equal(reads,3);await views();
  }else{
    await btn('Kiểm tra thêm').waitFor();await wait();
    assert.equal(reads,2);await shot('bounded');
    await p.setViewportSize({width:350,height:680});
    await l('.tm-date-continue').evaluate(el=>el.scrollIntoView({block:'center'}));await shot('continue-small');
    await btn('Kiểm tra thêm').click();await check(41);assert.equal(reads,3);await views();
    await manual();await start.fill('2028-01-15');await check(1);await wait(350);assert.equal(reads,1);
    await start.fill('2028-03-02');await check(21);assert.equal(reads,2);
    await start.fill('2028-03-03');await btn('Kiểm tra thêm').waitFor();assert.equal(await match.count(),0);
    await start.fill('2028-02-27');await btn('3 ngày 2 đêm').click();await check(21);
    assert.equal(await end.inputValue(),'2028-02-29');const overlap=await match.innerText();assert.match(overlap,/29/);
    await shot('manual');
    await l('.tm-travel-date-title input').check();assert.equal(await match.count(),0);
    await l('.tm-travel-date-title input').uncheck();await check(21);
    await manual();fail=true;await start.fill('2028-02-29');
    const retry=btn('Chưa kiểm tra được lịch trùng. Thử lại');await retry.waitFor();await shot('retry');
    await retry.click();await check(21);
    await manual();hold={started:Promise.withResolvers(),gate:Promise.withResolvers()};
    await start.fill('2028-02-29');await Promise.race([hold.started.promise,wait(12500).then(()=>{throw Error('No pending second page')})]);await start.fill('2028-01-15');await check(1);
    hold.gate.resolve();await wait(850);hold=undefined;await check(1);assert.equal(reads,2);
    await p.setViewportSize({width:390,height:844});await go('/trips/new?from=saved');
    await start.fill('2028-02-27');await btn('3 ngày 2 đêm').click();await check(21);
    assert.equal(await match.innerText(),overlap);await match.scrollIntoViewIfNeeded();await shot('saved');
    await p.emulateMedia({colorScheme:'dark'});await go('/guides/'+f.guideId);
    await btn('Tạo chuyến riêng').click();await start.fill('2028-02-27');await check(21);
    assert.equal(await match.innerText(),overlap);await shot('guide');
    await p.keyboard.press('Escape');await manual();
    await start.fill('2028-01-01');
    for(const day of ['2028-12-29','2028-12-30','2028-12-31','2029-01-01']){
      await end.fill(day);assert.equal(await l('.tm-create-submit').isDisabled(),day==='2029-01-01');
    }
    await end.fill('2028-01-01');await btn('Cuối tuần tới').click();
    assert.equal(await start.inputValue(),'2027-01-02');assert.equal(await end.inputValue(),'2027-01-03');
    await btn('Cuối tuần này').click();
    assert.equal(await start.inputValue(),'2026-12-26');assert.equal(await end.inputValue(),'2026-12-27');
    let submitted=0;
    p.on('request',r=>{if(r.method()==='POST' && new URL(r.url()).pathname==='/v1/trips')submitted++});
    await l('.tm-create-submit').dblclick();await p.waitForURL('**/planner');
    await p.reload();await l('.tm-add-day-stop:visible').first().waitFor();
    assert.equal(submitted,1);
    const path=new URL(p.url()).pathname.replace('/planner','');
    const visit=p.waitForRequest(r=>new URL(r.url()).pathname==='/v1'+path && !!r.headers().authorization);
    await p.reload();const headers={authorization:(await visit).headers().authorization};
    const detail=await (await p.request.get('/v1'+path,{headers})).json();
    assert.deepEqual([detail.role,detail.trip.startDate,detail.trip.endDate,detail.trip.timezone],['OWNER','2026-12-26','2026-12-27','Asia/Ho_Chi_Minh']);
    const team=await (await p.request.get('/v1'+path+'/members',{headers})).json();
    assert.deepEqual(team.items.map(row=>row.role),['OWNER']);
    await go('/today');await l('.tm-today-header summary').first().click();
    await l('.tm-today-option').filter({hasText:/^Đà LạtTrưởng chuyến/}).first().click();
    await l('.tm-photo-eyebrow').filter({hasText:'Còn 5 ngày nữa'}).first().waitFor();
    await p.reload();await l('.tm-photo-eyebrow').filter({hasText:'Còn 5 ngày nữa'}).first().waitFor();
    await shot('countdown');
    c.dates={members:['OWNER'],countdownAfterReload:5,automatic:[1,2],more:3,revokedExcluded:true,retry:true,staleResponseIgnored:true,flexibleEnd:'2028-03-02',sameOverlap:overlap,flows:['manual','saved','guide'],daysAllowed:[364,365,366],blocked:367,weekend:['2026-12-26','2026-12-27'],submissions:submitted};
  }
 }else if(editCase){
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await go('/trips/'+f.tripId+'/planner');
  const reader={authorization:(await watch).headers().authorization};
  const {tab:a,headers:owner}=await login(1),{tab:b}=await login(1);
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const route='/posts/'+f.photoPostId,url='/v1'+route,media=url+'/media/demo-hoi-an-photo';
  const snap=async(page,name)=>{await wait(250);await page.screenshot({path:out+name+'.png'})};
  const call=async(headers,path,expected=200,body,method=body?'PATCH':'GET')=>{
    const r=await p.request.fetch(path,{headers,method,data:body});
    assert.equal(r.status(),expected,method+' '+path+' got '+r.status());
    if(path===media)return;
    return r.json();
  };
  const start=async page=>{
    await page.locator('.tm-post-content .tm-post-menu summary').click();
    await page.getByText('Chỉnh sửa bài viết',{exact:true}).first().click();
    await page.locator('.tm-edit-post textarea').waitFor();
  };
  const save=async(page,code=200)=>{
    const pending=page.waitForResponse(r=>r.request().method()==='PATCH' && r.url().endsWith(url));
    await page.locator('.tm-edit-post .tm-primary').click();
    assert.equal((await pending).status(),code);
  };
  await call(reader,media);await call(reader,url+'/comments');
  const seen=(await call(reader,url)).body;
  await go(route);await l('.tm-detail-photo img').first().waitFor();
  await shot('before-access');
  await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  await l('.tm-post-content').waitFor({state:'detached'});
  await call(reader,url,404,{operationId:key(),baseRevision:0,body:'Ô tô',visibility:'private'});
  await a.setViewportSize({width:1440,height:900});await b.emulateMedia({colorScheme:'dark'});
  await Promise.all([a.goto(route),b.goto(route)]);
  await Promise.all([start(a),start(b)]);
  const first='Đi bộ ven sông Hoài trước khi phố lên đèn.',second='Buổi chiều bên sông, nhớ mang áo mưa.';
  const formA=a.locator('.tm-edit-post'),formB=b.locator('.tm-edit-post');
  assert.equal(await formA.locator('textarea').inputValue(),seen);
  await formA.locator('textarea').fill(first);await formA.locator('select').selectOption('private');
  await formB.locator('textarea').fill(second);
  await b.context().setOffline(true);
  await formB.waitFor({state:'detached'});
  await b.context().setOffline(false);await start(b);
  assert.equal(await formB.locator('textarea').inputValue(),second);
  await snap(b,'resumed');
  for(const width of [1440,1280,768,390,350]){
    await a.setViewportSize({width,height:width===350?680:844});await snap(a,'privacy-'+width);
    assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  const writes=[];
  await a.route('**'+url,async r=>{
    if(r.request().method()!=='PATCH')return r.continue();
    writes.push(r.request().postDataJSON());
    const result=await r.fetch();assert.equal(result.status(),200);
    if(writes.length===1)await r.abort();else await r.fulfill({response:result});
  });
  await formA.locator('.tm-primary').click();await formA.getByRole('alert').waitFor();
  await save(a);assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);
  await a.unroute('**'+url);await a.getByText(first,{exact:false}).first().waitFor();
  await a.reload();await a.getByText('Đã chỉnh sửa').first().waitFor();
  await snap(a,'private');
  const updated=await call(owner,url);assert.equal(updated.revision,1);
  assert.equal(updated.visibility,'private');assert.equal(updated.body,first);
  const denied=p.waitForResponse(r=>new URL(r.url()).pathname===url && r.status()===404);
  await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  await denied;await l('.tm-dialog-post-detail [role=alert]').first().waitFor();
  assert.equal(await l('.tm-dialog-post-detail img').count(),0);assert(!(await l('body').innerText()).includes(seen));
  await shot('after-access');
  await call(reader,url,404);await call(reader,url+'/comments',404);await call(reader,media,404);
  await call({},media,404);await call({},url,404);
  assert.equal((await call(reader,'/v1/saved/post/'+f.photoPostId)).available,false);
  assert(!(await call(reader,'/v1/community?handle=demo-companion')).items.some(row=>row.id===f.photoPostId));
  await save(b,409);await formB.getByText('Xem bản hiện tại').click();
  await formB.getByText(first).waitFor();await snap(b,'compare');
  await formB.getByText('Tiếp tục với bản nháp của tôi').click();
  assert.equal(await formB.locator('select').inputValue(),'private');
  assert.equal(await formB.locator('textarea').inputValue(),second);
  await save(b);await b.getByText('Đã chỉnh sửa').first().waitFor();
  const last=await call(owner,url);assert.equal(last.revision,2);assert.equal(last.body,second);
  assert.equal(last.visibility,'private');
  await start(b);await formB.locator('select').selectOption('public');
  assert(await formB.locator('.tm-primary').isDisabled());await formB.locator('input[type=checkbox]').check();
  await save(b,409);await formB.getByRole('alert').waitFor();await snap(b,'replies');
  await call(reader,media,404);assert.equal((await call(owner,url)).revision,2);
  await b.keyboard.press('Escape');await formB.waitFor({state:'detached'});
  const separate=await call(owner,'/v1/community',200,{operationId:key(),kind:'status',visibility:'private',body:'Hẹn đi bộ.',mediaIds:[],placeIds:[],guideId:null},'POST');
  const path='/v1/posts/'+separate.id;
  await call(reader,path,404);
  await b.goto('/posts/'+separate.id);await start(b);await formB.locator('select').selectOption('public');
  await formB.locator('input[type=checkbox]').check();await snap(b,'confirm');
  await formB.locator('.tm-primary').click();await formB.waitFor({state:'detached'});
  assert.equal((await call(reader,path)).visibility,'public');
  c.edits={twoAuthorSessions:true,readerResumed:404,remainingImages:0,reconnectedText:true,unauthorized:404,lostReplyRetries:writes.length,revisionAfterRetry:1,stale:409,keptLatestAudience:true,finalRevision:2,readerAfterNarrowing:{post:404,comments:404,media:404,bookmark:false,profile:false},guestMedia:404,widenWithReplies:409,widenWithoutReplies:200};
  await a.context().close();await b.context().close();
 }else if(hideCase){
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await go('/trips/'+f.tripId+'/planner');
  const self={authorization:(await watch).headers().authorization};
  const {tab,headers}=await login(1);
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const call=async(as,url,expected=200,body,method=body?'POST':'GET')=>{
    const resp=await p.request.fetch(url,{headers:as,method,data:body});
    assert.equal(resp.status(),expected,method+' '+url+' '+resp.status());
    return resp.json();
  };
  const {id}=await call(headers,'/v1/community',200,{operationId:key(),body:'Đi bộ quanh hồ trước khi ăn sáng.',kind:'status',visibility:'public',mediaIds:[],placeIds:['da-lat'],guideId:null});
  const url='/v1/posts/'+id,hidden='/v1/account/hidden-posts';
  const sel='.tm-post[data-feed-id="'+id+'"]',card=l(sel),menu=()=>card.getByLabel('Tùy chọn bài viết',{exact:true}).click();
  const sibling=await context.newPage();sibling.setDefaultTimeout(12000);
  await p.setViewportSize({width:1440,height:900});
  await go('/community');await sibling.goto('/community');await sibling.locator(sel).waitFor();
  await menu();await card.getByText('Báo cáo bài viết').click();
  const dialog=p.getByRole('dialog'),send=btn('Gửi báo cáo'),reason='Kiểm thử nội dung trên dữ liệu giả lập.';
  await dialog.locator('textarea').fill('Ngắn');assert(await send.isDisabled());
  await dialog.locator('textarea').fill(reason);
  for(const width of [1440,1280,768,390,350]){
    await p.setViewportSize({width,height:width===350?680:844});
    await p.emulateMedia({colorScheme:width===390?'dark':'light'});await shot('report-'+width);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  const attempts=[];
  await p.route('**/v1/account/reports',async r=>{
    attempts.push(r.request().postDataJSON());
    const response=await r.fetch();assert.equal(response.status(),200);
    if(attempts.length===1)await r.abort();else await r.fulfill({response});
  });
  await send.click();await dialog.getByRole('alert').first().waitFor();
  assert.equal(await dialog.locator('textarea').inputValue(),reason);
  await send.click();await dialog.getByText('Đã gửi báo cáo.').waitFor();
  assert.equal(attempts.length,2);assert.deepEqual(attempts[0],attempts[1]);
  assert.deepEqual(attempts[0],{reason,operationId:attempts[0].operationId,type:'post',targetId:id});
  await dialog.getByText('Đóng',{exact:true}).last().click();
  const hide=async()=>{await menu();await card.getByText('Ẩn khỏi bảng tin của tôi').click();await l('.tm-hidden-feed').waitFor();await sibling.locator(sel).waitFor({state:'detached'})};
  await hide();await shot('undo');await l('.tm-hidden-feed button').click();
  await sibling.locator(sel).waitFor();await card.waitFor();
  assert.equal((await call(self,hidden)).items.length,0);
  const bookmark='/v1/saved/post/'+id;
  await call(self,bookmark,200,{enabled:true},'PUT');
  await hide();const first=(await call(self,hidden)).items[0];assert.equal(first.id,id);
  await go('/community');await l('.tm-post').first().waitFor();assert.equal(await card.count(),0);
  assert.equal((await call(self,bookmark)).available,true);
  assert((await call(self,'/v1/community?handle=demo-companion')).items.some(post=>post.id===id));
  assert((await call(self,'/v1/community?placeId=da-lat')).items.some(post=>post.id===id));
  await call(self,url);await call(headers,url+'/hidden',403,{operationId:key(),hidden:true},'PUT');
  await call(self,url,404,undefined,'DELETE');
  await go('/settings/privacy#hidden-posts');const list=l('#hidden-posts');
  await list.locator('a').waitFor();assert.equal(await list.locator('a').getAttribute('href'),'/posts/'+id);
  await shot('settings');await list.getByText('Hiện lại').click();await sibling.locator(sel).waitFor();
  await call(self,url+'/hidden',200,{operationId:key(),hidden:true},'PUT');
  await call(self,url+'/hidden',409,{operationId:key(),hidden:false,previous:first.version},'PUT');
  await call(headers,url,200,undefined,'DELETE');await p.reload();
  await list.getByText('Bỏ khỏi danh sách').waitFor();assert.equal(await list.locator('a').count(),0);
  assert.equal((await call(self,hidden)).items[0].handle,undefined);
  assert.equal((await call(self,bookmark)).available,false);
  await shot('removed');await list.getByText('Bỏ khỏi danh sách').click();
  await list.getByText('Chưa ẩn bài nào.').waitFor();assert.equal((await call(self,hidden)).items.length,0);
  const {db}=(await import('../services/api/lib/firebase-admin.mjs')).getFirebaseAdmin();
  const reports=await db.collection('beta2Reports').where('targetId','==',id).get();
  assert.equal(reports.size,1);assert.equal(reports.docs[0].get('status'),'requested');
  c.hidden={reportRequests:attempts.length,reportRecords:reports.size,sameReceipt:true,widths:[1440,1280,768,390,350],twoTabs:true,undo:true,reload:true,permalink:200,placeAndProfile:true,bookmarkAvailable:[true,false],hideOwn:403,deleteOther:404,staleUndo:409,authorRemoved:true,removedLink:false,removedHandle:false,remaining:0};
  await tab.context().close();await sibling.close();
 }else if(arrangeCase){
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await go('/trips/'+f.tripId+'/planner');
  const self={authorization:(await watch).headers().authorization};
  const {tab,headers}=await login(1);
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const call=async(as,url,expected=200,body)=>{
    const result=await p.request.fetch(url,{headers:as,method:body?'POST':'GET',data:body});
    assert.equal(result.status(),expected,url+' got '+result.status()+' expected '+expected);
    return result.json();
  };
  const date='2026-12-26',endDate='2026-12-27';
  const {id}=await call(self,'/v1/trips',200,{operationId:key(),savedPlaceIds:[],startDate:date,endDate,
    timezone:'Asia/Ho_Chi_Minh',title:'Hai ngày ở Đà Lạt',destination:'Đà Lạt'});
  const path='/trips/'+id+'/planner',trip='/v1/trips/'+id;
  const read=(as=self)=>call(as,trip);
  const apply=async(edit,as=self)=>call(as,trip+'/apply',200,{operationId:key(),baseRevision:(await read(as)).trip.revision,...edit});
  const invite=await call(self,trip+'/invites',200,{operationId:key(),role:'EDITOR',handle:'demo-companion'});
  await call(headers,'/v1/invites/'+invite.id+'/accept',200,{});
  const save=(stopId,title,time,extra={})=>({action:'save-stop',stopId,privateNote:'Chỉ dành cho tôi',
    fields:{title,time,date,dayIndex:null,placeId:null,sharedNote:'',...extra}});
  const morning='Đi bộ quanh hồ',food='Bữa sáng cùng nhóm',ticket='Vé vào vườn hoa',cafe='Hẹn cà phê';
  await apply(save('walk',morning,'07:30'));
  await apply(save('breakfast',food,'09:00'));
  await apply(save('ticket',ticket,'11:00',{sharedNote:'Cổng chính'}));
  await apply(save('coffee',cafe,null));
  await apply(save('early','Đưa bạn ra bến xe','08:00',{date:endDate}));
  await apply({action:'set-time-lock',stopId:'ticket',locked:true});
  const before=await read();
  await p.setViewportSize({width:1440,height:900});await go(path);
  const modal=l('.tm-day-order'),rows=modal.locator('li');
  const menu=async(name)=>{
    await p.getByLabel('Quản lý chuyến đi',{exact:true}).first().click();
    await btn(name).click();await modal.waitFor();await wait(330);
  };
  const drag=async(from,to)=>{
    const a=await rows.nth(from).locator('.tm-grip').boundingBox();
    const b=await rows.nth(to).boundingBox();
    await p.mouse.move(a.x+20,a.y+20);await p.mouse.down();
    await p.mouse.move(b.x+30,b.y+b.height/2,{steps:12});await p.mouse.up();await wait(200);
  };
  await menu('Đổi thứ tự');await drag(0,3);
  assert.ok((await rows.first().innerText()).includes(morning));
  assert.match(await modal.innerText(),/Mở khóa giờ/);
  await drag(1,0);
  assert.ok((await rows.first().innerText()).includes(food));
  assert.deepEqual(await read(),before);await shot('drag');
  await apply(save('coffee',cafe,'13:30'),headers);
  const reply=p.waitForResponse(r=>r.url().endsWith('/apply') && r.request().method()==='POST');
  await btn('Áp dụng').click();assert.equal((await reply).status(),409);
  await modal.getByText(/Lịch trình đã thay đổi/).waitFor();await shot('stale');
  await btn('Hủy').click();await modal.waitFor({state:'detached'});
  assert.equal((await read()).activities[3].time,'13:30');
  await menu('Đổi thứ tự');
  const down=btn('Đưa xuống · '+morning);
  await down.focus();await p.keyboard.press('Enter');
  assert.ok((await rows.first().innerText()).includes(food));await shot('keys');
  await btn('Áp dụng').click();await modal.waitFor({state:'detached'});
  await go(path);
  const reordered=await read(headers);
  assert.deepEqual(reordered.activities.map(s=>s.id),['breakfast','walk','ticket','coffee','early']);
  assert.deepEqual(reordered.activities.slice(0,4).map(s=>s.time),['07:30','09:00','11:00','13:30']);
  await btn('Hoàn tác sắp xếp').click();await wait(800);
  assert.equal((await read()).activities[0].id,'walk');
  await p.setViewportSize({width:390,height:844});await p.emulateMedia({colorScheme:'dark'});
  await menu('Đổi thứ tự');await drag(1,0);
  assert.ok((await rows.first().innerText()).includes(food));await shot('narrow');
  await p.keyboard.press('Escape');await modal.waitFor({state:'detached'});
  const original=await read();
  await menu('Sao chép ngày');
  await modal.locator('input').fill('1');assert.ok(await modal.locator('footer .tm-primary').isDisabled());
  await modal.locator('input').fill('2');
  await modal.getByText(/Trùng giờ.*30 phút/).first().waitFor();await shot('copy');
  assert.deepEqual(await read(),original);
  const req=p.waitForRequest(r=>r.url().endsWith('/apply') && r.method()==='POST');
  await modal.locator('footer .tm-primary').click();
  const copied=(await req).postDataJSON();assert.equal(copied.action,'copy-day');
  await modal.waitFor({state:'detached'});
  await call(self,trip+'/apply',200,copied);
  const after=await read(headers);
  assert.equal(after.activities.length,9);assert.equal(after.trip.revision,original.trip.revision+1);
  assert.deepEqual(after.activities.slice(0,5),original.activities);
  assert.ok(after.activities.slice(5).every(s=>s.date===endDate && !s.sharedNote && !s.timeLocked && !s.previousSlot));
  await go(path+'?day='+endDate);
  assert.equal(await l('.tm-plan-step').count(),5);await shot('after');
  c.days={drag:'locked crossing stopped, unlocked moved',stale:409,kept:'13:30',keyboard:true,undo:true,cancel:true,
    copied:4,existing:1,overlapMinutes:30,receiptReplay:200,revisionDelta:1};
  await tab.context().close();
 }
 else if(calendarCase){
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await go('/trips/'+f.tripId+'/planner');
  const self={authorization:(await watch).headers().authorization};
  const {tab,headers}=await login(1);
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const call=async(as,url,expected=200,body)=>{
    const result=await p.request.fetch(url,{headers:as,method:body?'POST':'GET',data:body});
    assert.equal(result.status(),expected,url+' got '+result.status()+' expected '+expected);
    return result.json();
  };
  const date='2026-03-08',zone='America/New_York';
  const {id}=await call(self,'/v1/trips',200,{operationId:key(),savedPlaceIds:[],startDate:date,endDate:'2026-03-09',
    timezone:'Asia/Ho_Chi_Minh',title:'Gặp nhau ở New York',destination:'New York'});
  const path='/trips/'+id+'/planner',trip='/v1/trips/'+id;
  const read=(as=self)=>call(as,trip);
  const apply=(baseRevision,edit,expected=200,as=self)=>call(as,trip+'/apply',expected,{operationId:key(),baseRevision,...edit});
  const invite=await call(self,trip+'/invites',200,{operationId:key(),role:'EDITOR',handle:'demo-companion'});
  await call(headers,'/v1/invites/'+invite.id+'/accept',200,{});
  const save=(time,extra={})=>({action:'save-stop',stopId:'airport',privateNote:'',
    fields:{title:'Đón nhóm ở sân bay',time,date,dayIndex:null,placeId:null,sharedNote:'',...extra}});
  await apply((await read()).trip.revision,save('02:30'));
  const travel=await read();
  await p.setViewportSize({width:1440,height:900});
  await go(path+'?dates=1');
  const dialog=l('dialog[open]').last();
  await dialog.locator('select').first().selectOption(zone);
  await dialog.locator('.tm-clock-notice[role=alert]').waitFor();
  assert.ok(await btn('Áp dụng').isDisabled());
  await shot('gap');
  const change={action:'dates',startDate:date,endDate:'2026-03-09',timezone:zone};
  assert.equal((await apply(travel.trip.revision,change,422)).code,'clock-gap');
  assert.deepEqual(await read(),travel);
  await p.keyboard.press('Escape');
  const row=l('.tm-plan-step .tm-plan-row').first();
  const time=l('form.tm-activity-note input[type=time]').first(),submit=l('.tm-plan-save button[type=submit]');
  await row.click();await time.fill('03:30');await submit.click();await time.waitFor({state:'detached'});
  await go(path+'?dates=1');await dialog.locator('select').first().selectOption(zone);
  await btn('Áp dụng').click();await dialog.waitFor({state:'hidden'});
  await go(path);
  const corrected=await read(headers);
  assert.equal(corrected.trip.timezone,zone);assert.equal(corrected.activities[0].time,'03:30');
  await row.click();await time.fill('02:15');assert.ok(await submit.isDisabled());
  await l('form.tm-activity-note .tm-clock-notice').waitFor();await shot('editor');
  await time.fill('03:30');
  await l('form.tm-activity-note .tm-stop-field summary').last().click();
  const note='Tập trung tại cửa ra số hai';
  await l('form.tm-activity-note textarea').fill(note);
  await tab.goto(path);
  await tab.locator('.tm-plan-step .tm-plan-row').first().click();
  await tab.locator('form.tm-activity-note input[type=time]').first().fill('04:15');
  await tab.locator('.tm-plan-save button[type=submit]').click();
  await tab.locator('form.tm-activity-note').waitFor({state:'detached'});
  const reply=p.waitForResponse(r=>r.url().endsWith('/apply') && r.request().method()==='POST');
  await submit.click();assert.equal((await reply).status(),409);
  const modal=l('.tm-dialog-conflict');await modal.waitFor();await modal.getByText('04:15',{exact:true}).first().waitFor();
  await shot('conflict');await btn('Dùng bản mới làm mốc').click();
  assert.equal(await time.inputValue(),'04:15');
  assert.equal(await l('form.tm-activity-note textarea').inputValue(),note);
  assert.equal((await read()).activities[0].sharedNote,'');
  await submit.click();await time.waitFor({state:'detached'});
  const merged=await read(headers);assert.equal(merged.activities[0].time,'04:15');assert.equal(merged.activities[0].sharedNote,note);
  c.calendar={rejectedGap:422,unchanged:true,zone,corrected:'03:30',concurrent:409,kept:['04:15','sharedNote']};
  const move={...change,startDate:'2026-11-01',endDate:'2026-11-02'};
  await apply(merged.trip.revision,move);
  await p.setViewportSize({width:390,height:844});
  await go(path);await row.click();await time.fill('01:30');
  await l('form.tm-activity-note .tm-clock-notice[role=status]').waitFor();
  assert.ok(await submit.isEnabled());await shot('repeat');
  await submit.click();await time.waitFor({state:'detached'});
  await go(path);await l('.tm-plan-step .tm-clock-notice').waitFor();
  const repeated=(await read()).activities[0];
  assert.equal(repeated.date,move.startDate);assert.equal(repeated.time,'01:30');
  assert.match(await l('.tm-slot-change span').innerText(),/^04:15 → 01:30$/);
  await shot('repeat-after');
  await apply((await read()).trip.revision,{...save('23:45',{date:move.startDate,title:'Về khách sạn'}),stopId:'late'});
  const late=await apply((await read()).trip.revision,{...save('00:00',{date:move.endDate,title:'Nhận phòng'}),stopId:'early'});
  assert.equal(late.maxOverlapMinutes,45);
  await go(path+'?day='+move.endDate);await l('.tm-plan-timeline p.tm-overlap').waitFor();
  assert.match(await l('.tm-plan-timeline p.tm-overlap').innerText(),/45 phút/);await shot('midnight');
  const rev=(await read()).trip.revision;
  const reminder=text=>({action:'reminder',change:{kind:'add',text}});
  await apply(rev,reminder('Chỉ chủ chuyến thấy'));
  await apply(rev,reminder('Kiểm tra vé của tôi'));
  await apply(rev,reminder('Chỉ bạn đồng hành thấy'),200,headers);
  await apply(rev,{action:'suggest',location:'Gặp nhau tại sảnh'},200,headers);
  const ballot=as=>call(as,trip+'/suggestions?status=pending');
  const suggestionId=(await ballot(self)).items[0].id;
  await apply(rev,{action:'vote',suggestionId,support:true});
  const personal=as=>call(as,trip+'/private');
  const ownerBefore=await personal(self),editorBefore=await personal(headers),votesBefore=await ballot(self);
  assert.equal(ownerBefore.reminders.length,2);assert.equal(editorBefore.reminders.length,1);
  assert.equal(votesBefore.items[0].votes,1);
  await p.setViewportSize({width:390,height:844});
  await go(path+'?dates=1');assert.ok(await btn('Áp dụng').isDisabled());
  await dialog.locator('input[name=end]').fill(move.startDate);
  const preview=dialog.locator('.tm-calendar-impact');
  await preview.getByText('Việc riêng bạn cần xem lại · 2').waitFor();
  assert.match(await preview.innerText(),/1 đề xuất chờ duyệt/);
  assert.ok((await preview.innerText()).includes('01/11/2026 – 02/11/2026 → 01/11/2026'));
  assert.doesNotMatch(await dialog.innerText(),/Chỉ chủ|Kiểm tra vé của tôi|Chỉ bạn/);
  await tab.goto(path+'?dates=1');await tab.locator('dialog[open] input[name=end]').fill(move.startDate);
  await tab.locator('.tm-calendar-impact').getByText('Việc riêng bạn cần xem lại · 1').waitFor();
  assert.doesNotMatch(await tab.locator('dialog[open]').innerText(),/Chỉ chủ|Kiểm tra vé của tôi|Chỉ bạn/);
  await tab.screenshot({path:out+'impact-editor.png'});
  assert.equal((await read()).trip.revision,rev);
  assert.ok(await btn('Áp dụng').isDisabled());
  await dialog.locator('select').last().selectOption('ideas');await shot('shrink');
  await btn('Áp dụng').click();await dialog.waitFor({state:'hidden'});
  const final=await read(headers);
  assert.equal(final.activities.length,3);
  const idea=final.activities.find(s=>s.id==='early');
  assert.ok(!idea.time && !idea.date && !idea.dayIndex && idea.previousSlot.date===move.endDate);
  assert.ok(final.activities.find(s=>s.id==='airport').sharedNote===note);
  assert.equal(final.role,'EDITOR');assert.equal(final.trip.revision,rev+1);
  assert.deepEqual(await personal(self),ownerBefore);assert.deepEqual(await personal(headers),editorBefore);
  assert.deepEqual(await ballot(self),votesBefore);
  c.calendar.impact={unchangedPrivateCounts:[2,1],preservedVotes:1,revisionDelta:1};
  c.calendar.repeated='01:30';c.calendar.overnight=late.maxOverlapMinutes;c.calendar.shortened={ideas:1,activities:3};
  await tab.context().close();
 }
 else if(lockCase){
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await go('/trips/'+f.tripId+'/planner');
  const self={authorization:(await watch).headers().authorization};
  const {tab,headers}=await login(1);
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const call=async(as,url,expected=200,body,method=body?'POST':'GET')=>{
    const result=await p.request.fetch(url,{headers:as,method,data:body});
    assert.equal(result.status(),expected,method+' '+url+' got '+result.status()+' expected '+expected);
    return result.json();
  };
  const date='2026-12-26',endDate='2026-12-27';
  const {id}=await call(self,'/v1/trips',200,{operationId:key(),savedPlaceIds:[],startDate:date,endDate,
    timezone:'Asia/Ho_Chi_Minh',title:'Đà Lạt cuối tuần',destination:'Đà Lạt'});
  const path='/trips/'+id+'/planner',trip='/v1/trips/'+id;
  const read=(as=self)=>call(as,trip);
  const apply=(baseRevision,edit,expected=200,as=self)=>call(as,trip+'/apply',expected,{operationId:key(),baseRevision,...edit});
  const invite=await call(self,trip+'/invites',200,{operationId:key(),role:'EDITOR',handle:'demo-companion'});
  await call(headers,'/v1/invites/'+invite.id+'/accept',200,{});
  const save=(stopId,title,time,fields={})=>({action:'save-stop',stopId,privateNote:'',
    fields:{title,time,date,dayIndex:null,placeId:null,sharedNote:'',...fields}});
  const ticket=save('ticket','Vé đạp vịt ở hồ Xuân Hương','08:00',{location:'Bến thuyền',coordinates:[11.941,108.442]});
  const meal='Ăn sáng cùng nhóm bên kia hồ';
  const food=save('food',meal,'08:15');
  await apply((await read()).trip.revision,ticket);
  await apply((await read()).trip.revision,food);
  const before=await read(headers);
  let roads=0;
  const mock=async r=>{
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
    roads++;
    return r.fulfill({headers:{'access-control-allow-origin':'*'},json:{code:'Ok',routes:[{duration:900,distance:2700,
      geometry:{coordinates:[[108.442,11.941],[108.449,11.942]]}}],waypoints:[{distance:0},{distance:0}]}});
  };
  for(const page of [p,tab])await page.route('https://valhalla1.openstreetmap.de/**',mock);
  await p.setViewportSize({width:1440,height:900});
  await go(path);
  const lock=l('.tm-appointment').first();
  const active=l('.tm-appointment[aria-pressed=true]');
  await lock.click();await active.waitFor();await wait(450);
  const locked=await read(headers);
  assert.equal(locked.activities[0].timeLocked,true);
  assert.equal(locked.trip.revision,before.trip.revision+1);
  const stale=await apply(before.trip.revision,{...ticket,fields:{...ticket.fields,time:'07:00'}},409,headers);
  assert.equal(stale.code,'conflict');
  const denied=await apply(locked.trip.revision,{...ticket,fields:{...ticket.fields,time:'07:00'}},409,headers);
  assert.equal(denied.code,'stop-time-locked');
  await tab.goto(path);await tab.locator('.tm-appointment[aria-pressed=true]').waitFor();
  const dates={action:'dates',startDate:endDate,endDate};
  for(const edit of [dates,{...dates,startDate:date,timezone:'Asia/Tokyo'},{...dates,startDate:null,endDate:null}])
    assert.equal((await apply(locked.trip.revision,edit,409)).code,'stop-time-locked');
  await go(path+'?dates=1');await l('input[name=start]').fill(endDate);
  await l('.tm-locked-notice').waitFor();assert.equal(await btn('Áp dụng').isDisabled(),true);
  await shot('calendar');await p.keyboard.press('Escape');
  await l('.tm-plan-step .tm-plan-row').first().click();
  const editor=l('form.tm-activity-note');
  await editor.locator('.tm-locked-notice').waitFor();
  assert.ok(await editor.locator('.tm-slot-date').isDisabled() && await editor.locator('input[type=time]').isDisabled());
  await editor.locator('.tm-visit-fields summary').click();
  assert.equal(await editor.locator('.tm-visit-fields input[type=number]').isDisabled(),true);
  await editor.locator('.tm-stop-field summary').last().click();
  await editor.locator('textarea').fill('Gặp nhau tại quầy vé');
  await l('.tm-plan-save button[type=submit]').click();await editor.waitFor({state:'detached'});
  await go(path);await active.waitFor();
  assert.equal((await read()).activities[0].sharedNote,'Gặp nhau tại quầy vé');
  c.locks={stale:stale.code,edit:denied.code,changedDates:409,timeZone:409,reloaded:true};
  await l('.tm-road-info summary').click();
  const repair=l('.tm-road-info .tm-repair-pin');
  assert.ok((await repair.innerText()).includes(meal));
  await shot('missing-leg');await repair.click();
  await editor.getByPlaceholder('Tên hoặc địa chỉ').waitFor();
  assert.equal(await editor.locator('.tm-writing-title input').inputValue(),meal);
  await btn('Đóng chi tiết').click();
  await editor.waitFor({state:'detached'});
  const optimize=btn('Tối ưu tuyến');
  await optimize.click();await btn('Sửa ghim').waitFor();
  assert.equal(roads,0);assert.ok((await l('.tm-pin-fixes').innerText()).includes(meal));
  await shot('missing');
  await btn('Sửa ghim').click();
  const address=editor.getByPlaceholder('Tên hoặc địa chỉ');
  await address.waitFor();assert.equal(await editor.locator('.tm-writing-title input').inputValue(),meal);
  await address.fill('11.942, 108.449');await editor.locator('.tm-pin-confirmed').waitFor();await shot('repair');
  await l('.tm-plan-save button[type=submit]').click();await editor.waitFor({state:'detached'});
  await go(path);const prior=await read();
  assert.deepEqual(prior.activities[1].coordinates,[11.942,108.449]);
  for(const width of [1440,1280,768,390,350]){
    await p.setViewportSize({width,height:width>=1200?900:844});
    await p.emulateMedia({colorScheme:width===390?'dark':'light'});
    await active.scrollIntoViewIfNeeded();await wait(450);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await shot('locked-'+width);
  }
  if(process.env.TRIPMATE_REVIEW_BASE && !process.argv.includes('--reuse')){
    const oldConfig={...config,root:process.env.TRIPMATE_REVIEW_BASE+'/apps/web',build:{outDir:'../../.local/m1-locks-baseline'}};
    await build(oldConfig);
    const previous=await preview({...oldConfig,preview:{...serverOptions,port:4174}});
    try{
      const old=await browser.newPage({baseURL:'https://127.0.0.1:4174',ignoreHTTPSErrors:true,locale:'vi-VN'});
      await old.route('https://valhalla1.openstreetmap.de/**',mock);
      await old.goto('/trips');await old.locator('[name=email]').fill(f.accounts[0]);await old.locator('[name=password]').fill(f.password);
      await old.getByRole('button',{name:'Đăng nhập',exact:true}).click();await old.waitForURL('**/trips');
      await old.goto(path);await old.locator('.tm-plan-step').first().waitFor();
      for(const width of [1440,1280,768,390,350]){
        await old.setViewportSize({width,height:width>=1200?900:844});
        await old.emulateMedia({colorScheme:width===390?'dark':'light'});
        await old.locator('.tm-plan-step').first().scrollIntoViewIfNeeded();
        await wait(620);await old.screenshot({path:out+'before-'+width+'.png'});
      }
      await old.close();c.baselineWidths=[1440,1280,768,390,350];
    }finally{await previous.close()}
  }
  await p.setViewportSize({width:390,height:844});
  await optimize.click();await btn('Áp dụng lịch').waitFor();
  await l('.tm-locks summary').click();
  const box=l('.tm-locks input').first();
  assert.ok(await box.isChecked() && await box.isDisabled());
  await l('.tm-locks summary').click();
  assert.ok((await l('.tm-optimize').innerText()).includes('09:15'));
  assert.deepEqual(await read(),prior);await shot('preview');
  await btn('Áp dụng lịch').click();
  const undo=btn('Hoàn tác sắp xếp');await undo.waitFor();
  await go(path);await undo.waitFor();await shot('applied');
  const revised=await read();
  assert.equal(revised.trip.revision,prior.trip.revision+1);
  assert.deepEqual(revised.activities.map(s=>s.time),['08:00','09:15']);
  assert.equal((await read(headers)).undoOrderFrom,undefined);
  await apply(revised.trip.revision,{action:'undo-order'},409,headers);
  await undo.click();await undo.waitFor({state:'detached'});await wait(500);
  const undone=await read();
  assert.equal(undone.trip.revision,revised.trip.revision+1);
  assert.deepEqual(undone.activities.map(({previousSlot,...s})=>s),prior.activities);
  await optimize.click();await btn('Áp dụng lịch').click();await undo.waitFor();
  const redo=await read(headers);
  const later={...food,fields:{...food.fields,coordinates:[11.942,108.449],location:'11.942, 108.449',time:'09:45'}};
  await apply(redo.trip.revision,later,200,headers);
  await apply(redo.trip.revision,{action:'undo-order'},409);
  await go(path);assert.equal(await undo.count(),0);
  assert.equal((await read()).activities[1].time,'09:45');
  await active.click();await active.waitFor({state:'detached'});await wait(450);
  assert.ok(!(await read(headers)).activities[0].timeLocked);
  c.route={mockSeconds:900,missingCalls:0,roads,original:'08:15',applied:'09:15',reloaded:true,undo:'08:15',staleUndo:409,kept:'09:45',unlocked:true};
  await tab.context().close();
 }
 else if(withdrawal){
  const watch=p.waitForRequest(r=>r.url().includes('/v1/guides/') && !!r.headers().authorization);
  const guide='/v1/guides/'+f.guideId,trip='/v1/trips/'+f.tripId,route='/guides/'+f.guideId;
  await go(route);
  const self={authorization:(await watch).headers().authorization};
  const {tab,headers}=await login(1);
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const call=async(as,url,expected=200,body,method=body?'POST':'GET')=>{
    const result=await p.request.fetch(url,{headers:as,method,data:body});
    assert.equal(result.status(),expected,method+' '+url+' got '+result.status()+' expected '+expected);
    return result.json();
  };
  const original=await call(headers,guide);
  const copy={operationId:key(),guideId:f.guideId,version:original.version,startDate:null};
  const copied=await call(headers,'/v1/trips/copy',200,copy);
  const notices=async()=> (await call(self,'/v1/notifications?mode=all')).items.filter(row=>row.type==='guide');
  const first=(await notices()).find(row=>row.href?.startsWith(route));
  assert.ok(first);
  const secondCopy={...copy,operationId:key()};
  const two=await Promise.all([1,2].map(()=>call(headers,'/v1/trips/copy',200,secondCopy)));
  assert.equal(two[0].id,two[1].id);
  assert.notEqual(two[0].id,copied.id);
  const second=(await notices()).find(row=>row.id===first.id);
  assert.ok(second);assert.notEqual(first.version,second.version);
  await call(self,'/v1/notifications/'+first.id+'/read?version='+first.version,409,undefined,'PUT');
  c.copyNotice={initialHref:first.href,secondLabel:second.label,seedTrips:1,additionalTrips:2,copiers:1,staleRead:409};
  const personal='/v1/trips/'+copied.id;
  const plan=await call(headers,personal);
  const post=(await call(headers,'/v1/community?handle=demo-owner')).items.find(item=>item.trip?.id===f.guideId);
  assert.ok(post && plan.trip.source);assert.equal(original.version,1);
  const {getFirebaseAdmin}=await import('../services/api/lib/firebase-admin.mjs');
  const legacy=getFirebaseAdmin().db.doc('beta2Accounts/beta2-demo-owner/notifications/legacy-copy');
  await legacy.set({type:'guide',targetId:f.guideId,count:4,read:false,createdAt:Date.now()});
  assert.equal((await notices()).find(r=>r.id===legacy.id)?.href,route+'?version=1');
  const postUrl='/v1/posts/'+post.id;
  const revoke=async()=>call(self,guide,200,undefined,'DELETE');
  const baseRevision=(await call(self,trip)).trip.revision;
  const publish=async summary=>{
    const body={operationId:key(),baseRevision,visibility:'public',summary,tips:original.tips};
    const created=await call(self,trip+'/share/guide',200,body);
    assert.equal(created.id,f.guideId);
  };
  await tab.goto(route+'?version=1');await tab.getByText(original.summary,{exact:false}).first().waitFor();
  const messages='/v1/inbox/'+f.threadId+'/messages';
  const sendEdition=(version,expected=200)=>call(self,messages,expected,{text:'Tham khảo bản '+version,operationId:key(),messageId:key(),attachment:{id:f.guideId,type:'guide',version}});
  const links=async()=> (await call(headers,messages)).items.filter(row=>row.text.startsWith('Tham khảo bản')).map(row=>row.attachment);
  await p.setViewportSize({width:1280,height:900});
  await l('.tm-send-discovery').first().click();
  const sheet=l('.tm-discovery-share');
  await sheet.locator('.tm-discovery-recipient').filter({hasText:'Hội An cuối tuần'}).first().click();
  await sheet.locator('textarea').fill('Tham khảo bản 1');
  await shot('send');
  const sent=p.waitForRequest(r=>r.url().endsWith(messages)&&r.method()==='POST');
  await sheet.locator('button[type=submit]').click();
  assert.equal((await sent).postDataJSON().attachment.version,1);
  await p.waitForURL('**/inbox/'+f.threadId);await l('.tm-chat-list').waitFor();
  assert.equal((await links())[0].version,1);
  const copyButton=tab.getByRole('button',{name:'Tạo chuyến riêng',exact:true});
  await copyButton.first().click();
  await tab.locator('dialog[open] input[name=startDate]').waitFor();
  await revoke();
  const [deniedCopy]=await Promise.all([
    tab.waitForResponse(r=>r.url().endsWith('/v1/trips/copy')),
    tab.locator('dialog[open] .tm-primary').click(),
  ]);
  assert.equal(deniedCopy.status(),404);
  await tab.locator('dialog[open]').waitFor({state:'detached'});
  await tab.locator('.tm-guide-story [role=alert]').first().waitFor();
  assert.equal(await tab.getByText(original.summary,{exact:false}).count(),0);
  c.copyOpenWhenWithdrawn={status:404,detailCleared:true,dialogClosed:true};
  await call(headers,guide+'?version=1',404);
  const nextText='Kinh nghiệm mới cho chuyến đi lần tới. Chỉ mang theo những vật dụng thực sự cần thiết.';
  process.env.TRIPMATE_GUIDE_REPUBLICATION='off';
  try{
    await call(self,trip+'/share/guide',409,{operationId:key(),baseRevision,visibility:'public',summary:nextText,tips:original.tips});
    await call(headers,guide+'?version=1',404);
    c.rollback={republish:409,old:404};
  }finally{delete process.env.TRIPMATE_GUIDE_REPUBLICATION}
  await publish(nextText);
  const newVersion=await call(headers,guide);assert.equal(newVersion.version,2);
  assert.equal(newVersion.summary,nextText);
  const oldNotice=(await notices()).find(row=>row.id===first.id);
  c.copyNotice.afterRepublish=oldNotice?.href;
  assert.equal(oldNotice?.href,null);
  assert.equal(first.href,route+'?version=1');
  assert.match(second.label,/^3 lượt/);
  assert.equal((await notices()).find(r=>r.id===legacy.id)?.href,null);
  const edition=version=>call(headers,'/v1/trips/copy',200,{...copy,version,operationId:key()});
  await edition(2);
  const pinned=(await notices()).find(r=>r.href===route+'?version=2');
  assert.match(pinned.label,/^1 lượt/);
  assert.notEqual(first.id,pinned.id);
  const prior=await p.request.get(guide+'?version=1',{headers});
  const after=await call(headers,personal);
  const attachment=(await call(headers,postUrl)).trip;
  c.afterNewEdition={old:prior.status(),restoredCredit:!!after.trip.source,restoredPost:!!attachment,current:newVersion.version};
  assert.equal(prior.status(),404);
  assert.ok(!after.trip.source && !attachment);
  assert.deepEqual(after.activities,plan.activities);
  await call(headers,'/v1/trips/copy',404,{...copy,operationId:key()});
  assert.deepEqual(await call(headers,'/v1/trips/copy',200,copy),copied);
  await call({},guide+'?version=1',404);
  await tab.reload();await tab.getByText('Tạo chuyến riêng',{exact:true}).first().waitFor({state:'hidden'});
  await wait(1200);assert.ok(!(await tab.locator('body').innerText()).includes(original.summary));
  await tab.screenshot({path:out+'old.png'});
  await tab.goto(route+'?version=2');await tab.getByText(nextText,{exact:false}).first().waitFor();
  await tab.screenshot({path:out+'new.png'});
  assert.deepEqual(await links(),[{available:false}]);
  await sendEdition(1,404);
  await sendEdition(2);
  await publish('Phiên bản ba đã cập nhật thông tin cuối tuần.');await call(headers,guide+'?version=2');
  assert.equal((await call(headers,guide)).version,3);
  await call(headers,guide+'?version=1',404);
  await sendEdition(3);
  await edition(3);
  const cards=await notices();
  assert.equal(cards.find(row=>row.id===pinned.id)?.href,route+'?version=2');
  assert.match(cards.find(row=>row.href===route+'?version=3').label,/^1 lượt/);
  assert.equal(cards.filter(row=>row.href?.startsWith(route)).length,2);
  await go('/notifications?mode=all&type=guide');
  const oldCopy=l('.tm-notice-row a[href="'+route+'?version=2"]');
  await oldCopy.waitFor();
  assert.match(await oldCopy.innerText(),/1 lượt tạo chuyến.*Bản 2/);
  assert.ok((await oldCopy.innerText()).includes(newVersion.title));
  await shot('notice-pinned');
  await oldCopy.click();await p.waitForURL('**/guides/'+f.guideId+'?version=2');
  await p.getByText(nextText,{exact:false}).first().waitFor();
  const mixed=await links();
  assert.deepEqual(mixed.map(item=>item.version??null),[3,2,null]);
  assert.equal(mixed[1].href,route+'?version=2');
  await tab.goto('/inbox/'+f.threadId);
  await tab.locator('.tm-chat-list a[href="'+route+'?version=2"]').first().waitFor();await wait(850);
  await tab.screenshot({path:out+'editions.png'});
  await revoke();await publish('Hành trình mới sau khi gỡ bản trước.');
  assert.ok((await links()).every(item=>!item.available));
  process.env.TRIPMATE_GUIDE_CHAT='off';
  try{await sendEdition(4,409)}finally{delete process.env.TRIPMATE_GUIDE_CHAT}
  c.chat={sentVersion:1,afterEdits:[3,2,null],afterWithdrawal:0,disabled:409};
  for(const n of [1,2,3])await call(headers,guide+'?version='+n,404);
  assert.equal((await call(headers,guide)).version,4);
  process.env.TRIPMATE_COPY_NOTICES='off';
  try{await edition(4)}finally{delete process.env.TRIPMATE_COPY_NOTICES}
  assert.equal((await notices()).filter(row=>row.href?.startsWith(route)).length,0);
  await p.setViewportSize({width:390,height:844});
  await go('/notifications?mode=all&type=guide');
  await l('.tm-notice-row').first().waitFor();
  assert.equal(await l('.tm-notice-row a[href^="'+route+'"]').count(),0);
  await shot('notice-retired');
  c.copyNotice.editions=[2,3];c.copyNotice.afterSecondWithdrawal=0;
  c.copyNotice.legacySuppressed=true;c.copyNotice.disabledKeepsCopy=true;
  c.history={previousUnwithdrawn:200,closed:[1,2,3],current:4,independentPlanKept:true,receiptReplay:200,newCopyOfOld:404};
 }
 else if(albumCase){
  // Keep all storage calls in memory. The browser PUT never leaves interception,
  // and API reads still validate the uploaded WebP against the reservation.
  const {generateKeyPairSync}=await import('node:crypto');
  const {privateKey}=generateKeyPairSync('ed25519');
  process.env.TRIPMATE_MEDIA_SIGNING_KEY=privateKey.export({type:'pkcs8',format:'der'}).toString('base64');
  const bytes=new Map(),origin='https://tripmate-demo-media.invalid',localFetch=globalThis.fetch;
  let uploads=0,deletes=0;
  globalThis.fetch=(input,opts)=>{
    const url=new URL(input instanceof Request?input.url:input);
    if(url.origin!==origin)return localFetch(input,opts);
    const id=opts.headers['x-tm-id'];
    if(!/^[a-f0-9]{32}$/.test(id))return localFetch(input,opts);
    if(opts.method==='POST')return Promise.resolve(Response.json({url:origin+'/?token=demo'}));
    if(opts.method==='DELETE'){bytes.delete(id);deletes++;return Promise.resolve(new Response(null,{status:200}))}
    const image=bytes.get(id);
    return Promise.resolve(image?new Response(image,{headers:{'content-length':String(image.length),'content-type':'image/webp'}}):new Response(null,{status:404}));
  };
  const path='/trips/'+f.tripId,trip='/v1'+path,memories='/v1/memories';
  const watching=p.waitForRequest(r=>r.url().includes(trip)&&!!r.headers().authorization);
  await go(path+'/memories');
  const owner={authorization:(await watching).headers().authorization};
  const {tab,headers}=await login(1);
  await tab.context().route(origin+'/**',route=>{
    const req=route.request(),id=new URL(req.url()).pathname.split('/').pop().split('.')[0];
    if(req.method()!=='PUT'||!/^[a-f0-9]{32}$/.test(id))return route.abort();
    uploads++;bytes.set(id,req.postDataBuffer());
    if(uploads===1)return route.abort('failed');
    return route.fulfill({status:200,headers:{'access-control-allow-origin':baseURL}});
  });
  const call=async(url,code=200,body,method=body?'POST':'GET',as=headers)=>{
    const res=await p.request.fetch(url,{headers:as,method,data:body});
    assert.equal(res.status(),code,method+' '+url+' had '+res.status());
    return res;
  };
  const mine=async url=>(await call(url)).json();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const plan=await mine(trip),stop=plan.activities.find(row=>row.placeId==='da-lat');
  assert.ok(stop);assert.ok(plan.activities.length>1);
  assert.equal((await mine(memories)).items.length,0);
  await tab.goto(path+'/memories');
  const button=(page,name)=>page.getByRole('button',{name,exact:true}).first();
  await button(tab,'Bản đồ dấu chân').click();
  await tab.getByText('Đánh dấu Đã ghé trong Hôm nay',{exact:false}).first().waitFor();
  assert.equal(await tab.locator('.tm-footprint-map').count(),0);
  const checkin={action:'check-in',baseRevision:plan.trip.revision,operationId:key(),stopId:stop.id,confirmedEarly:true};
  await call(trip+'/apply',200,checkin);await call(trip+'/apply',200,checkin);
  const entries=(await mine(memories)).items;
  assert.equal(entries.length,1);assert.equal(entries[0].role,'COMPANION');
  const entry=memories+'/'+entries[0].id;
  const edit=page=>button(page,'Thêm ảnh hoặc ghi chú').click();
  const save=page=>button(page,'Lưu kỷ niệm').click();
  const note='Hẹn quay lại hồ vào sáng sớm.';
  await tab.reload();await edit(tab);
  await tab.getByLabel('Ghi chú riêng').fill(note);
  await tab.locator('dialog[open] input[type=file]').setInputFiles(['apps/web/public/assets/catalog/da-lat.webp','apps/web/public/assets/catalog/hoi-an-evening.webp']);
  await save(tab);
  await tab.locator('dialog[open] [role=alert]').waitFor();
  await tab.getByText('Tải chưa xong',{exact:true}).waitFor();
  await tab.screenshot({path:out+'interrupted.png'});
  assert.equal((await mine(entry)).mediaIds.length,0);assert.equal(uploads,1);
  await save(tab);await tab.locator('.tm-memory-open img').nth(1).waitFor();
  assert.equal(uploads,2);assert.equal(bytes.size,2);
  const live=await mine(entry),[first,second]=live.mediaIds;
  assert.equal(live.note,note);assert.equal(live.mediaIds.length,2);
  const photo=entry+'/media/'+first;
  await call(photo);await call(photo,404,undefined,'GET',owner);
  assert.ok(!(await (await call(memories,200,undefined,'GET',owner)).text()).includes(note));
  await call(entry,422,{baseRevision:live.revision,mediaIds:[second],note,detach:[second]},'PUT');
  await tab.reload();await tab.locator('.tm-memory-open img').nth(1).waitFor();
  await tab.screenshot({path:out+'private.png'});
  const mirror=await tab.context().newPage();mirror.setDefaultTimeout(13000);
  await mirror.setViewportSize({width:1280,height:900});
  await mirror.goto(path+'/memories');await edit(mirror);
  const draft='Cất riêng ghi chú ở tab thứ hai.';
  await mirror.getByLabel('Ghi chú riêng').fill(draft);
  await edit(tab);
  await button(tab,'Gỡ ảnh 1').click();await button(tab,'Hoàn tác 1').click();
  assert.equal((await mine(entry)).mediaIds.length,2);
  await button(tab,'Gỡ ảnh 1').click();await tab.screenshot({path:out+'remove.png'});
  await button(tab,'Lưu và gỡ 1 ảnh').click();
  await button(mirror,'Xem bản mới').waitFor();
  await mirror.screenshot({path:out+'conflict.png'});
  assert.equal(await mirror.locator('.tm-memory-saved img').count(),0);
  assert.equal(await mirror.getByLabel('Ghi chú riêng').inputValue(),draft);
  await call(photo,404);await call(entry+'/media/'+second);
  await call(entry,409,{baseRevision:live.revision,mediaIds:live.mediaIds,note:draft},'PUT');
  await button(mirror,'Xem bản mới').click();await button(mirror,'Giữ nháp của tôi').click();
  await save(mirror);
  await mirror.locator('.tm-memory-card .tm-journal-note').filter({hasText:draft}).waitFor();
  const latest=await mine(entry);
  assert.equal(latest.note,draft);assert.deepEqual(latest.mediaIds,[second]);
  assert.equal(deletes,1);assert.equal(bytes.size,1);
  await call(entry,422,{baseRevision:latest.revision,note:draft,mediaIds:live.mediaIds},'PUT');
  c.album={planned:plan.activities.length,visits:1,uploadAttempts:uploads,photos:2,ownerPrivatePhoto:404,staleEdit:409,reuseRemoved:422,removed:deletes,remaining:bytes.size,draftKept:true};
  process.env.TRIPMATE_ALBUM_DETACH='off';process.env.TRIPMATE_ALBUM_SIGNALS='off';
  try{
    const old=(await mine(memories)).items[0];
    assert.equal(old.canDetach,undefined);assert.equal(old.role,undefined);
    await call(entry,409,{baseRevision:latest.revision,note:draft,mediaIds:[],detach:[second]},'PUT');
    await call(entry+'/media/'+second);c.disable={missingActions:true,detach:409,existingPhoto:200};
  }finally{delete process.env.TRIPMATE_ALBUM_DETACH;delete process.env.TRIPMATE_ALBUM_SIGNALS}
  const map=await tab.context().newPage();map.setDefaultTimeout(13000);
  await map.goto('/profile?tab=map');
  await map.locator('.tm-footprint-map').waitFor();
  assert.equal(await map.locator('.tm-footprint-heading select option').count(),1);
  await wait(500);await map.screenshot({path:out+'map.png'});
  const capture=async(page,prior=false)=>{
    await page.goto('/profile?tab=memories');
    await page.locator('.tm-trip-album img').first().waitFor();
    await page.locator('.tm-trip-album img').first().evaluate(img=>img.decode());
    for(const width of [1280,1440,768,390,350]){
      await page.setViewportSize({width,height:width>390?900:780});
      await page.emulateMedia({colorScheme:width===390?'dark':'light'});await wait(650);
      if(!prior)assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.screenshot({path:out+(prior?'before-'+width:width===1280?'summary':'album-'+width)+'.png'});
    }
  };
  await capture(mirror);
  if(process.env.TRIPMATE_REVIEW_BASE){
    const oldConfig={...config,root:process.env.TRIPMATE_REVIEW_BASE+'/apps/web',build:{outDir:'../../.local/m1-album-baseline'}};
    await build(oldConfig);
    const previous=await preview({...oldConfig,preview:{...serverOptions,port:4174}});
    try{
      const old=await browser.newPage({baseURL:'https://127.0.0.1:4174',ignoreHTTPSErrors:true,locale:'vi-VN'});
      await old.goto('/trips');await old.locator('[name=email]').fill(f.accounts[1]);await old.locator('[name=password]').fill(f.password);
      await button(old,'Đăng nhập').click();await old.waitForURL('**/trips');await wait(900);
      await capture(old,true);await old.close();
      c.baselineWidths=[1280,1440,768,390,350];
    }finally{await previous.close()}
  }
  await tab.goto(path+'/memories');await tab.locator('.tm-memory-open img').first().click();
  await tab.locator('.tm-memory-view img').waitFor();
  await call(trip+'/members/beta2-demo-companion',200,{role:null,grantVersion:plan.grantVersion},'PUT',owner);
  await tab.locator('.tm-memory-view').waitFor({state:'detached'});
  await map.locator('.tm-footprint-map').waitFor({state:'detached'});
  await mirror.locator('.tm-trip-album').waitFor({state:'detached'});
  await wait(700);
  assert.equal((await mine(memories)).items.length,0);await call(entry,404);await call(entry+'/media/'+second,404);
  for(const page of [tab,map,mirror]){
    assert.equal(await page.locator('.tm-memory-view,.tm-footprint-map,.tm-trip-album,.tm-memory-card').count(),0);
    assert.ok(!(await page.locator('body').innerText()).includes(draft));
  }
  await map.screenshot({path:out+'revoked.png'});
  c.revoke={openPhotoClosed:true,profileCards:0,mapPins:0,notes:0,media:404,entry:404};
 }
 else if(membersCase){
  const {getFirebaseAdmin}=await import('../services/api/lib/firebase-admin.mjs');
  const {db}=getFirebaseAdmin();
  const root=db.doc('beta2Trips/'+f.tripId),uid='beta2-demo-companion';
  const account='demo-companion',path='/trips/'+f.tripId,trip='/v1'+path;
  const watch=p.waitForRequest(r=>r.url().includes(trip) && !!r.headers().authorization);
  await p.setViewportSize({width:1440,height:900});
  await go(path+'/members');
  const owner={tab:p,headers:{authorization:(await watch).headers().authorization}};
  const [friend,viewer,other]=await Promise.all([login(1),login(2),login(3)]);
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const call=async({tab,headers},url,expected=200,body,method=body?'POST':'GET')=>{
    const res=await tab.request.fetch(url,{headers,method,data:body});
    assert.equal(res.status(),expected,method+' '+url+' got '+res.status()+' expected '+expected);
    return res.json();
  };
  const grant=async()=> (await call(owner,trip+'/members')).items.find(m=>m.uid===uid);
  const audit=async action=>(await root.collection('audit').where('action','==',action).get()).size;
  const money=async()=>Promise.all(['expenses','expensePrivate/'+uid+'/items'].map(async path=>
    (await root.collection(path).get()).docs.map(doc=>[doc.id,doc.updateTime.toMillis(),doc.get('originalAmount')])));
  const original=await money(),old=await grant();
  assert.ok(original[0].some(row=>row[2]===3200000) && original[1].some(row=>row[2]===120000));
  assert.ok(old.grantVersion);
  const before=await call(friend,trip);
  assert.equal(before.grantVersion,old.grantVersion);
  assert.ok((await call(friend,trip+'/members')).items.every(m=>!m.grantVersion));
  await call(viewer,trip+'/members',404);
  await call(owner,trip+'/leave',403,{grantVersion:old.grantVersion,operationId:key()});
  await call(friend,trip+'/leave',422,{uid,grantVersion:old.grantVersion,operationId:key()});
  const leave=async({tab,headers},screen)=>{
    await tab.goto(path+(screen==='viewer'?'/planner':'/members'));
    const click=name=>tab.getByRole('button',{name,exact:true}).click();
    await click('Rời chuyến đi');await wait(320);
    await tab.screenshot({path:out+screen+'.png'});
    await tab.keyboard.press('Escape');
    await click('Rời chuyến đi');
    const outgoing=tab.waitForRequest(r=>r.url().endsWith(trip+'/leave'));
    await click('Xác nhận rời chuyến');await tab.waitForURL('**/trips');
    await call({tab,headers},trip,404);
    return (await outgoing).postDataJSON();
  };
  await btn('Quản lý Minh Trần').click();
  await btn('Thu hồi').click();
  const intent=await leave(friend,'companion');
  assert.equal(await audit('left'),1);
  assert.deepEqual(await money(),original);
  const invite=async(role,handle=account,expected=200)=>(await call(owner,trip+'/invites',expected,{role,handle,operationId:key()})).id;
  const link=id=>'/v1/invites/'+id;
  const accept=(who,id,code=200)=>call(who,link(id)+'/accept',code,{});
  const start=Date.now(),expiring=await invite('VIEWER');
  const exp=(await db.doc('beta2Invites/'+expiring).get()).get('expiresAt');
  assert.ok(exp>=start+48*3600000 && exp<=Date.now()+48*3600000);
  await invite('EDITOR',account,409);
  await call(other,link(expiring),404);await accept(other,expiring,404);
  await db.doc('beta2Invites/'+expiring).update({expiresAt:Date.now()-1});
  await accept(friend,expiring,410);
  const denied=await invite('EDITOR');
  await call(friend,link(denied)+'/decline',200,{});await accept(friend,denied,404);
  const cancelled=await invite('VIEWER');
  await call(owner,link(cancelled)+'/cancel',200,{});await accept(friend,cancelled,404);
  const again=await invite('COMPANION'),prior=await audit('accepted');
  const answers=await Promise.all([accept(friend,again),accept(friend,again)]);
  assert.deepEqual(answers.map(r=>r.id),[f.tripId,f.tripId]);
  assert.equal(await audit('accepted'),prior+1);
  const fresh=await grant();
  await call(owner,trip+'/members/'+uid,409,{role:'EDITOR'},'PUT');
  await call(owner,trip+'/members/'+uid,409,{role:null},'PUT');
  await call(owner,trip+'/transfer',409,{uid,operationId:key(),baseRevision:before.trip.revision});
  assert.notEqual(fresh.grantVersion,old.grantVersion);
  await call(friend,trip+'/leave',200,intent);
  await call(friend,trip+'/leave',409,{...intent,operationId:key()});
  await call(owner,trip+'/members/'+uid,409,{role:'EDITOR',grantVersion:old.grantVersion},'PUT');
  await call(owner,trip+'/transfer',409,{uid,operationId:key(),baseRevision:before.trip.revision,grantVersion:old.grantVersion});
  await btn('Xác nhận thu hồi').click();
  await btn('Kiểm tra lại').waitFor();await shot('stale');
  await btn('Kiểm tra lại').click();await wait(800);
  assert.deepEqual(await grant(),fresh);assert.equal(await audit('left'),1);
  c.regained={priorLeaveRetry:200,staleLeave:409,staleRole:409,staleTransfer:409,staleRevoke:409,sameRole:true};
  c.invites={hours:48,expired:410,duplicate:409,other:404,declined:404,cancelled:404,accepts:2,newGrants:1};
  await viewer.tab.setViewportSize({width:350,height:710});
  await leave(viewer,'viewer');
  const join=await invite('EDITOR','demo-viewer');
  await accept(viewer,join);assert.equal((await call(viewer,trip)).role,'EDITOR');
  await viewer.tab.goto(path+'/members');await viewer.tab.locator('.tm-leave-trip').waitFor();
  await call(owner,trip+'/members/beta2-demo-viewer',200,{role:null,grantVersion:(await call(viewer,trip)).grantVersion},'PUT');
  await viewer.tab.locator('.tm-member-list').waitFor({state:'detached'});
  await viewer.tab.screenshot({path:out+'revoked.png'});
  await accept(viewer,join,404);
  await accept(viewer,await invite('VIEWER','demo-viewer'));
  assert.equal((await call(viewer,trip)).role,'VIEWER');
  await go(path+'/members');await btn('Mời bạn đồng hành').click();
  const recipient=l('.tm-invite-recipient input');
  await recipient.fill('https://example.invalid/u/demo-ux4');
  await l('#invite-lookup [role=alert]').waitFor();
  assert.ok(await btn('Gửi lời mời').isDisabled());
  await recipient.fill('https://heytripmate.me/u/demo-ux4');
  await l('#invite-person').waitFor();await shot('invite-link');
  const submitted=p.waitForResponse(r=>r.url().endsWith(trip+'/invites') && r.request().method()==='POST');
  await btn('Gửi lời mời').click();
  const pending=(await (await submitted).json()).id;
  await call(other,link(pending));c.invites.profileLink=true;
  await go(path+'/members');await btn('Quản lý Minh Trần').click();
  const select=l('.tm-member-actions select');
  const changed=p.waitForResponse(r=>r.url().endsWith('/members/'+uid)&&r.request().method()==='PUT');
  await select.selectOption('EDITOR');assert.equal((await changed).status(),200);
  await wait(700);assert.equal((await grant()).role,'EDITOR');
  await btn('Chuyển quyền chủ chuyến').click();await shot('transfer');
  await btn('Xác nhận chuyển quyền').click();await l('.tm-trip-workspace[data-role="EDITOR"]').waitFor();
  await accept(other,pending,404);
  assert.equal((await call(friend,trip)).role,'OWNER');
  assert.equal((await call(owner,trip)).role,'EDITOR');
  assert.deepEqual(await money(),original);
  assert.equal(await audit('left'),2);assert.equal(await audit('transferred'),1);
  c.permissions={sessions:4,leave:['COMPANION','VIEWER'],editorRemovedLive:true,allRolesAccepted:true,ownerLeave:403,formerOwner:'EDITOR',pendingAfterTransfer:404,expenseDocumentsUnchanged:true};
  const joined='/v1/trips/'+f.privateTripId;
  const room=(await call(owner,'/v1/inbox')).items.find(item=>item.kind==='trip' && item.tripId===f.privateTripId);
  const group='/v1/inbox/'+room.id,roomPath='/inbox/'+room.id;
  const exit=group+'/leave';
  const oldChat=(await call(friend,group)).grantVersion;
  assert.ok(oldChat);
  await call(owner,exit,403,{operationId:key(),grantVersion:oldChat});
  await call(other,exit,404,{operationId:key(),grantVersion:oldChat});
  await call(friend,joined,404);
  const invitation=await call(owner,joined+'/invites',200,{operationId:key(),handle:account,role:'COMPANION'});
  await accept(friend,invitation.id);
  const separate=await call(friend,joined);
  await call(friend,joined+'/leave',200,{operationId:key(),grantVersion:separate.grantVersion});
  await call(friend,joined,404);await call(friend,group);
  const restored=await call(owner,joined+'/invites',200,{operationId:key(),handle:account,role:'COMPANION'});
  await accept(friend,restored.id);
  const postBody='Cùng nhau đi bộ bên sông khi trời mát.';
  const post=await call(owner,'/v1/community',200,{operationId:key(),kind:'status',visibility:'private',groupId:room.id,body:postBody,placeIds:[],mediaIds:[],guideId:null});
  const mirror=await friend.tab.context().newPage();mirror.setDefaultTimeout(14000);
  await mirror.goto('/community?groupId='+room.id);
  const text=mirror.getByText(postBody,{exact:false}).first();await text.waitFor();
  await friend.tab.goto(roomPath);
  await friend.tab.locator('.tm-chat-list').waitFor();
  const chatClick=name=>friend.tab.getByRole('button',{name,exact:true}).click();
  await chatClick('Thông tin hội thoại');
  await friend.tab.bringToFront();
  await chatClick('Rời nhóm chat');
  await friend.tab.getByRole('button',{name:'Xác nhận rời nhóm',exact:true}).waitFor();
  await friend.tab.waitForTimeout(700);
  await friend.tab.screenshot({path:out+'chat.png'});
  await friend.tab.route('**'+exit,route=>route.abort('internetdisconnected'),{times:1});
  await chatClick('Xác nhận rời nhóm');
  const retryLeave=friend.tab.getByRole('button',{name:'Xác nhận rời nhóm',exact:true});
  await retryLeave.waitFor();await wait(450);
  await call(friend,group);
  await friend.tab.screenshot({path:out+'chat-retry.png'});
  const leaveChat=friend.tab.waitForRequest(r=>r.url().endsWith(exit));
  await chatClick('Xác nhận rời nhóm');
  const leftChat=(await leaveChat).postDataJSON();
  await friend.tab.waitForURL('**/inbox');
  await text.waitFor({state:'hidden'});await wait(650);
  assert.equal(await text.isVisible(),false);
  await mirror.screenshot({path:out+'posts-closed.png'});
  await call(friend,group,404);await call(friend,group+'/messages',404);await call(friend,'/v1/posts/'+post.id,404);
  assert.equal((await call(friend,joined)).role,'COMPANION');
  assert.ok(!(await call(friend,'/v1/inbox')).items.some(row=>row.id===room.id));
  assert.equal((await db.doc('beta2Accounts/'+uid+'/threads/'+room.id).get()).exists,false);
  assert.equal((await db.collection('beta2Accounts/'+uid+'/notifications').where('targetId','==',room.id).get()).empty,true);
  await call(owner,'/v1/posts/'+post.id);
  await call(owner,group+'/members/'+account,409,{enabled:true},'PUT');
  await call(owner,group+'/members/'+account,200,{enabled:true,grantVersion:(await call(owner,group)).grantVersion},'PUT');
  await call(owner,group+'/members/'+account,409,{enabled:false},'PUT');
  c.unversioned={role:409,revoke:409,transfer:409,chatAdd:409,chatRemove:409};
  await call(friend,exit,200,leftChat);
  await call(friend,exit,409,{...leftChat,operationId:key()});
  await call(owner,group+'/members/'+account,409,{enabled:false,grantVersion:leftChat.grantVersion},'PUT');
  await call(friend,group);await call(friend,'/v1/posts/'+post.id);
  process.env.TRIPMATE_SELF_LEAVE='off';
  try{
    const disabled=await call(friend,joined);
    assert.equal(disabled.grantVersion,undefined);
    assert.equal((await call(friend,group)).grantVersion,undefined);
    await call(friend,exit,200,leftChat);await call(friend,exit,404,{...leftChat,operationId:key()});
    await call(friend,joined+'/leave',404,{operationId:key(),grantVersion:separate.grantVersion});
    c.rollback={missingActions:true,receiptRetained:true,newLeavesDenied:true};
  }finally{delete process.env.TRIPMATE_SELF_LEAVE}
  const management=async()=> (await call(owner,joined+'/members')).items.find(m=>m.uid===uid);
  const both=await management();
  assert(both.chatVersion && both.grantVersion);
  assert(!(await call(friend,joined+'/members')).items.some(m=>'chatVersion' in m));
  const revoke={role:null,grantVersion:both.grantVersion,removeFromChat:true};
  await call(owner,joined+'/members/'+uid,409,revoke,'PUT');
  await call(owner,joined+'/members/'+uid,409,{...revoke,chatVersion:leftChat.grantVersion},'PUT');
  assert.equal((await call(friend,joined)).role,'COMPANION');
  await call(friend,group);
  await go('/trips/'+f.privateTripId+'/members');
  await btn('Quản lý Minh Trần').click();await btn('Thu hồi').click();
  const bothRoles=p.getByRole('checkbox',{name:/Gỡ khỏi nhóm chat/});
  assert.equal(await bothRoles.isChecked(),false);await bothRoles.check();
  await shot('both');
  const reply=p.waitForResponse(r=>r.url().endsWith(joined+'/members/'+uid)&&r.request().method()==='PUT');
  await btn('Xác nhận thu hồi').click();assert.equal((await reply).status(),200);
  await call(friend,group,404);await call(friend,joined,404);
  c.combined={noChatVersion:409,oldChatVersion:409,defaultChecked:false,confirmed:200,chat:404,trip:404};
  c.chat={retryAfterDisconnect:true,leaveTripChatKept:true,leaveChatTripKept:true,groupPostsClosedInOtherTab:true,formerChat:404,formerMessages:404,formerGroupPost:404,authorPost:200,pointerCleared:true,noticeCleared:true,replayedLeave:200,staleLeave:409,staleRemove:409,readmitted:200};
 }
 else if(accountCase){
  const {getFirebaseAdmin}=await import('../services/api/lib/firebase-admin.mjs');
  const {db}=getFirebaseAdmin();
  const email=f.accounts[9],key='beta2-demo-ux10';
  const logout=async()=>{await go('/settings');await btn('Đăng xuất').click();await l('.tm-settings-grid a[href="/auth"]').waitFor()};
  const fresh='T'+crypto.randomUUID().replaceAll('-','').slice(0,18);
  const otp=p.locator('input[autocomplete=one-time-code]').first();
  const step=async (selector,info)=>{
    await selector.waitFor();
    const code=mail.get(info);assert.ok(typeof code==='string' && code.length===6,'Demo delivery not captured for '+info);
    await selector.fill(code);
    mail.delete(info);
  };
  const cleanShot=async name=>{await wait(200);await p.screenshot({path:out+name+'.png',mask:[l('input[autocomplete=one-time-code],input[type=email],input[name=password]'),l('code'),l('.tm-privacy-receipt input:visible'),l('.tm-otp'),l('dialog form>p')],maskColor:'#85858b'})};
  await logout();await p.setViewportSize({width:390,height:844});await p.goto('/auth/reset');
  await l('input[type=email]').fill(email);await btn('Gửi mã').click();await otp.waitFor();await cleanShot('reset');
  await step(otp,'password_reset');await l('[name=password]').fill(fresh);await btn('Cập nhật mật khẩu').click();
  await p.getByText('Bạn có thể đăng nhập bằng mật khẩu mới.').waitFor();await shot('reset-done');
  await p.goto('/auth');await l('[name=email]').fill(email);await l('[name=password]').fill(fresh);
  const req=p.waitForRequest(r=>r.url().includes('/v1/account') && !!r.headers().authorization);
  await btn('Đăng nhập').click();const headers={authorization:(await req).headers().authorization};
  const own=await (await p.request.get('/v1/account',{headers})).json();assert.equal(own.profile.handle,'demo-ux10');
  await go('/settings');await btn('Theo hệ thống').click();
  for(const colorScheme of ['dark','light']){
    await p.emulateMedia({colorScheme});
    await l('html[data-theme='+colorScheme+']').waitFor({state:'attached'});
    assert.equal(await btn('Theo hệ thống').getAttribute('aria-pressed'),'true');
  }
  await btn('Tối').click();await l('.tm-settings-grid select').selectOption('en');
  await l('html[lang=en]').waitFor({state:'attached'});await p.reload();await l('html[lang=en][data-theme=dark]').waitFor({state:'attached'});
  await l('.tm-settings-grid select').waitFor();await shot('dark');await l('.tm-settings-grid select').selectOption('vi');
  await btn('Sáng').click();await shot('light');
  const block=await p.request.put('/v1/profiles/demo-ux4/block',{headers,data:{enabled:true}});assert.equal(block.status(),200);
  await go('/settings/privacy#blocks');await btn('Bỏ chặn').click();await p.getByRole('button',{name:'Bỏ chặn',exact:true}).last().click();
  await p.getByText('Bạn chưa chặn ai.').waitFor();
  const expiry='**/v1/account/export?group=profile';
  let denied=0;
  await p.route(expiry,route=>{denied++;return route.fulfill({status:401,json:{code:'sign-in-required',requestId:crypto.randomUUID()}})},{times:2});
  await btn('Xuất dữ liệu cá nhân').click();
  await l('.tm-privacy-actions [role=alert] a[href="/auth"]').waitFor();
  assert.equal(denied,2);await cleanShot('expired');
  const downloads=[];p.on('download',d=>downloads.push(d));
  await p.route('**/v1/account/export?group=comments',route=>route.abort('internetdisconnected'),{times:1});
  const exportButton=btn('Xuất dữ liệu cá nhân');
  await exportButton.click();await l('.tm-privacy-actions [role=alert]').waitFor();
  await l('.tm-privacy-actions [role=alert] button').waitFor();assert.equal(downloads.length,0);await cleanShot('interrupted');
  const expected=p.waitForEvent('download');await l('.tm-privacy-actions [role=alert] button').click();
  const file=await expected,stream=await file.createReadStream();const chunks=[];
  for await (const chunk of stream)chunks.push(chunk);
  const bytes=Buffer.concat(chunks).toString('utf8');
  const result=JSON.parse(bytes);assert.equal(downloads.length,1);assert.equal(result.profile[0].handle,'demo-ux10');
  assert.ok(!bytes.includes('beta2-demo-owner')&&!bytes.includes('demo-companion'));
  assert.equal(result.privateTrips.length,0);assert.equal(result.messages.length,0);
  const {exportGroups}=await import('../packages/api-contract/social.ts');assert.deepEqual(Object.keys(result),exportGroups);
  await file.delete();
  await btn('Yêu cầu xóa tài khoản (OTP)').click();await btn('Gửi mã').click();
  await otp.waitFor();const correct=mail.get('data_deletion');
  assert.ok(correct);await otp.fill(correct==='111111'?'222222':'111111');await btn('Xác nhận yêu cầu xóa').click();
  await l('dialog [role=alert]').waitFor();await cleanShot('rejected');
  const deletion=db.doc('accountDeletionRequests/'+key);
  assert.equal((await deletion.get()).exists,false);
  await step(otp,'data_deletion');await btn('Xác nhận yêu cầu xóa').click();
  const receipt=l('.tm-privacy-actions code');
  await receipt.waitFor();await l('.tm-deletion-steps li[aria-current=step]').waitFor();
  const value=await receipt.textContent();assert.ok(value && value.length===36);
  const current=await deletion.get();assert.ok(current.get('receiptId')===value);assert.equal(current.get('status'),'requested');
  assert.equal(await btn('Yêu cầu xóa tài khoản (OTP)').count(),0);
  await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new Error('deliberately disabled')}}})});
  await btn('Sao chép mã').click();await p.getByText('Chọn mã phía trên để sao chép thủ công.').waitFor();
  await cleanShot('requested');await p.reload();await btn('Xác minh lại để lấy mã theo dõi').waitFor();
  assert.equal(await receipt.count(),0);await cleanShot('recover');
  // Advance only the in-memory OTP test clock beyond the resend cooldown.
  otpClockOffset=61000;
  await btn('Xác minh lại để lấy mã theo dõi').click();await btn('Gửi mã').click();
  await step(otp,'data_deletion');await btn('Lấy mã theo dõi').click();await receipt.waitFor();
  assert.ok((await receipt.textContent())===value);
  assert.ok((await deletion.get()).get('requestedAt').isEqual(current.get('requestedAt')));
  await logout();await go('/settings/privacy');
  assert.equal(await receipt.count(),0);await l('.tm-privacy-receipt summary').click();await l('.tm-privacy-receipt input').fill(value);
  await btn('Kiểm tra yêu cầu').click();await l('.tm-privacy-receipt [role=status]').waitFor();
  assert.equal(await l('.tm-privacy-receipt [role=status]').innerText(),'Đã gửi yêu cầu');await cleanShot('tracking');
  const gate=Promise.withResolvers(),lookupStarted=Promise.withResolvers();
  await p.route('**/v1/account/deletion-status',async route=>{
    lookupStarted.resolve();await gate.promise;await route.continue();
  },{times:1});
  const lookup=p.waitForResponse(r=>r.url().endsWith('/v1/account/deletion-status') && r.request().method()==='POST');
  await btn('Kiểm tra yêu cầu').click();
  await Promise.race([lookupStarted.promise,wait(3500).then(()=>{throw Error('receipt check never started')})]);
  try{await l('.tm-privacy-receipt input').fill('')}finally{gate.resolve()}
  await lookup;await wait(350);
  assert.equal(await l('.tm-privacy-receipt [role=status]').count(),0);
  assert.equal(mail.size,0);
  const {checkOperator}=await import('./check-m5-deletion.mjs');
  await checkOperator({p,c,value,headers,btn,cleanShot});
  c.account={sameReceiptAfterVerification:true,staleLookupHidden:true,systemTheme:true,simulated401:denied,manualCopy:true,passwordReset:true,languageThemeReload:true,unblock:true,exportGroups:Object.keys(result).length,partialFiles:0,invalidCodeWrites:0,status:'requested',checkedSignedOut:true};
 }
 else if(profileCase){
  const {getFirebaseAdmin}=await import('../services/api/lib/firebase-admin.mjs');
  const {db}=getFirebaseAdmin();
  const handle='demo-companion',profile='/u/'+handle,photo='/v1/posts/'+f.photoPostId;
  const media=photo+'/media/demo-hoi-an-photo',tile='.tm-profile-story[data-feed-id="'+f.photoPostId+'"]';
  const waitForPhoto=async page=>{await page.locator(tile+' img').first().waitFor();await wait(400)};
  const author=await login(1),stranger=await login(3);
  const privateText='Cất riêng nhật ký buổi chiều bên sông.';
  const create=await author.tab.request.post('/v1/community',{headers:author.headers,data:{kind:'status',visibility:'private',body:privateText,operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),placeIds:[],mediaIds:[],guideId:null}});
  assert.equal(create.status(),200);
  const privateId=(await create.json()).id;
  await db.doc('beta2Posts/'+f.photoPostId).update({visibility:'followers'});
  await author.tab.goto('/profile?tab=private');await author.tab.getByText(privateText,{exact:false}).first().waitFor();
  await author.tab.screenshot({path:out+'self.png'});
  const inspect=async (page,headers,allowed)=>{
    const feed=await (await page.request.get('/v1/community?handle='+handle,{headers})).json();
    assert.ok(!feed.items.some(row=>row.id===privateId));
    assert.equal(feed.items.some(row=>row.id===f.photoPostId),allowed);
    assert.equal((await page.request.get(media,{headers})).status(),allowed?200:404);
    assert.equal((await page.request.get('/v1/posts/'+privateId,{headers})).status(),404);
    assert.equal(await page.locator(tile).count(),Number(allowed));
    assert.equal(await page.getByText(privateText,{exact:false}).count(),0);
    assert.equal(await page.locator('.tm-profile-tabs button').count(),2);
    assert.equal(await page.locator('.tm-profile-grid [data-feed-id]').count(),feed.items.length);
    const number=await page.locator('.tm-profile-tabs button').first().locator('small').allTextContents();
    assert.equal(Number(number[0]??0),feed.items.length);
    return feed.items.length;
  };
  await stranger.tab.goto(profile+'?tab=private');await stranger.tab.locator('.tm-profile-tabs').waitFor();await wait();
  const publicCount=await inspect(stranger.tab,stranger.headers,false);await stranger.tab.screenshot({path:out+'stranger.png'});
  const auth=p.waitForRequest(r=>r.url().includes('/v1/profiles/'+handle) && !!r.headers().authorization);
  await p.setViewportSize({width:1440,height:900});await go(profile);
  const self={authorization:(await auth).headers().authorization};
  await btn('Theo dõi').click();await waitForPhoto(p);
  const count=await inspect(p,self,true);assert.equal(count,publicCount+1);await shot('follower');
  for(const width of [1280,768,390,350]){
    await p.setViewportSize({width,height:width>=1024?900:844});await wait(240);
    await shot('profile-'+width);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  await p.setViewportSize({width:1440,height:900});
  const mirror=await context.newPage();mirror.setDefaultTimeout(10000);await mirror.setViewportSize({width:390,height:844});
  await mirror.goto(profile);await waitForPhoto(mirror);await mirror.screenshot({path:out+'mirror.png'});
  // Hold the second tab's replacement page to detect stale content before
  // the server has answered. Always release the request, even on failure.
  const gate=Promise.withResolvers(),requestStarted=Promise.withResolvers();
  await mirror.route('**/v1/community?handle='+handle,async route=>{
    requestStarted.resolve();await gate.promise;await route.continue();
  },{times:1});
  await btn('Bỏ theo dõi').click();
  try{
    await Promise.race([requestStarted.promise,wait(4500).then(()=>{throw Error('no profile revalidation')})]);
    await mirror.locator(tile).waitFor({state:'detached',timeout:2000});
    assert.equal(await mirror.locator('.tm-profile-tabs button:first-child small').count(),0);
    await mirror.screenshot({path:out+'pending.png'});
  }finally{gate.resolve()}
  await btn('Theo dõi').waitFor();await wait();
  await inspect(p,self,false);await shot('unfollow');
  await mirror.screenshot({path:out+'mirror-after.png'});
  assert.equal(await mirror.locator(tile).count(),0,'stale photo in second tab after unfollow');
  await inspect(mirror,self,false);
  await btn('Theo dõi').click();await waitForPhoto(p);await waitForPhoto(mirror);
  await mirror.locator(tile).click();
  const viewer=mirror.locator('.tm-dialog-post-detail');
  await viewer.locator('img').first().waitFor();
  await mirror.screenshot({path:out+'open.png'});
  const denied=mirror.waitForResponse(r=>new URL(r.url()).pathname===photo && r.status()===404);
  await btn('Bỏ theo dõi').click();await denied;
  await viewer.locator('[role=alert]').waitFor();assert.equal(await viewer.locator('img').count(),0);
  await mirror.screenshot({path:out+'revoked.png'});
  await mirror.keyboard.press('Escape');await viewer.waitFor({state:'hidden'});await inspect(mirror,self,false);
  await btn('Theo dõi').click();await waitForPhoto(p);await waitForPhoto(mirror);
  // Load several pages in a separate session before the author relationship
  // changes. A partial page must never be announced as a definitive total.
  const bulk=db.batch(),stamp=Date.now();
  for(let i=0;i<43;i++){
    bulk.create(db.doc('beta2Posts/qa-visible-'+i),{uid:'beta2-demo-companion',createdAt:stamp-86400000-i,
      body:'Ngày bên sông '+(i+1),kind:'status',visibility:i%3===0?'followers':'public',placeIds:[],mediaIds:[],guideId:null,withdrawn:false});
  }
  await bulk.commit();
  const dense=await login(0),grid=dense.tab.locator('.tm-profile-grid [data-feed-id]');
  const total=dense.tab.locator('.tm-profile-tabs button:first-child small');
  const loadAll=async (expected,withPhoto)=>{
    await dense.tab.goto(profile);await grid.first().waitFor();
    const sizes=[await grid.count()];
    const more=dense.tab.getByRole('button',{name:'Tải thêm',exact:true});
    while(await more.count()){
      assert.equal(await total.count(),0);
      assert(sizes.length<10);
      const next=dense.tab.waitForResponse(r=>r.url().includes('/v1/community?') && r.url().includes('cursor='));
      await more.click();assert.equal((await next).status(),200);
      await dense.tab.waitForFunction(n=>document.querySelectorAll('.tm-profile-grid [data-feed-id]').length>n,sizes.at(-1));
      await wait(240);
      sizes.push(await grid.count());
    }
    assert(sizes.length>=2);assert.equal(sizes.at(-1),expected);
    assert.equal(Number(await total.innerText()),expected);
    const ids=await grid.evaluateAll(nodes=>nodes.map(n=>n.dataset.feedId));
    assert.equal(new Set(ids).size,ids.length);
    assert(!ids.includes(privateId));assert.equal(ids.includes(f.photoPostId),withPhoto);
    assert.equal((await dense.tab.request.get(media,{headers:dense.headers})).status(),withPhoto?200:404);
    return sizes;
  };
  const following=await loadAll(count+43,true);
  await btn('Bỏ theo dõi').click();await btn('Theo dõi').waitFor();
  const unfollowed=await loadAll(publicCount+28,false);
  await dense.tab.evaluate(()=>window.scrollTo(0,0));await wait(300);
  await dense.tab.screenshot({path:out+'pages-after.png'});
  await dense.tab.close();c.pages={following,unfollowed,duplicates:0,hiddenPhoto:404,privateHidden:true};
  await btn('Theo dõi').click();await btn('Bỏ theo dõi').waitFor();
  await l('.tm-profile-connect summary[aria-label="Tùy chọn hồ sơ"]').click();await p.getByText('Chặn',{exact:true}).last().click();
  await p.getByRole('button',{name:'Chặn',exact:true}).last().click();await p.waitForURL('**/community');
  await mirror.getByText('Hồ sơ này hiện không khả dụng.').waitFor();
  await mirror.screenshot({path:out+'blocked.png'});
  assert.equal(await mirror.locator('.tm-profile-story,.tm-profile-tabs').count(),0);
  assert.equal((await p.request.get(media,{headers:self})).status(),404);
  assert.equal((await p.request.get('/v1/profiles/'+handle,{headers:self})).status(),404);
  assert.equal((await author.tab.request.get('/v1/profiles/demo-owner',{headers:author.headers})).status(),404);
  await mirror.close();await stranger.tab.close();await author.tab.close();
  c.profile={publicCount,followerCount:count,privateDenied:404,staleTilesWhilePending:0,openPostRevoked:404,media:[404,200,404],blockedBoth:404};
 }
 else if(inboxCase){
  const {getFirebaseAdmin}=await import('../services/api/lib/firebase-admin.mjs');
  const {db}=getFirebaseAdmin();
  const other=await browser.newPage({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN'});
  const login=other.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await other.goto('/trips');await other.locator('[name=email]').fill(f.accounts[3]);await other.locator('[name=password]').fill(f.password);
  await other.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const headers={authorization:(await login).headers().authorization};
  const start=await other.request.post('/v1/inbox',{headers,data:{handle:'demo-owner'}});
  assert.equal(start.status(),200);const {id}=await start.json();
  const url='/v1/inbox/'+id,room='/inbox/'+id;
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const send=(text,packet={messageId:key(),operationId:key(),text,attachment:null})=>other.request.post(url+'/messages',{headers,data:packet});
  const first='Mình đi dạo ven hồ sáng mai nhé?',second='Mình sẽ đến lúc 8 giờ nhé.';
  assert.equal((await send(first)).status(),200);assert.equal((await send(second)).status(),403);
  const base=db.collection('beta2Accounts/beta2-demo-owner/notifications');
  const [notice]=(await base.where('targetId','==',id).get()).docs;
  const read=async()=> (await notice.ref.get()).get('read');
  const batch=db.batch();
  for(let i=0;i<21;i++)batch.set(base.doc('qa-notice-'+i),{type:'comment',targetId:'qa-removed',actor:'beta2-demo-ux4',read:false,createdAt:Date.now()+i});
  await batch.commit();
  const watch=p.waitForRequest(r=>r.url().includes('/v1/inbox?') && !!r.headers().authorization);
  await p.setViewportSize({width:390,height:844});await go('/inbox');
  const self={authorization:(await watch).headers().authorization};
  const notices=await (await p.request.get('/v1/notifications?mode=unread',{headers:self})).json();
  assert.equal(notices.items.length,20);assert.ok(!notices.items.some(item=>item.id===notice.id));
  await btn('Tin nhắn chờ').click();
  const link=l('.tm-thread-link[href="'+room+'"]');
  await link.waitFor();assert.equal(await link.getAttribute('data-unread'),'true');
  await l('.tm-inbox-list input').fill('mai');await shot('waiting');
  await link.click();await p.getByText(first,{exact:true}).last().waitFor();await shot('request');
  assert.equal(await read(),false);
  const decline=(by,declined)=>p.request.put(url+'/request',{headers:by,data:{declined}});
  assert.equal((await decline(headers,true)).status(),403);
  await btn('Từ chối').click();await btn('Đưa về tin chờ').waitFor();await shot('declined');
  assert.equal((await decline(self,true)).status(),200);
  assert.equal((await p.request.post(url+'/accept',{headers:self})).status(),409);
  const sender=await (await other.request.get(url,{headers})).json();
  assert.equal(sender.pending,true);assert.equal(sender.requestState,undefined);
  assert.equal((await send(second)).status(),403);
  await p.reload();await btn('Đưa về tin chờ').click();await btn('Chấp nhận').click();
  await l('textarea[placeholder="Nhắn tin…"]').waitFor();
  assert.equal((await decline(self,true)).status(),409);
  assert.equal((await send('Mình sẽ mang theo nước.')).status(),200);
  await p.reload();
  const mark=l('.tm-thread-read');await l('.tm-chat-list').waitFor();await l('textarea[placeholder="Nhắn tin…"]').waitFor();
  await mark.waitFor();
  const prefetched=await (await p.request.get('/v1/inbox?box=main&openThread='+id+'&unread=1',{headers:self})).json();
  assert.equal(prefetched.opening.threadId,id);assert.equal(await read(),false);
  const stale=p.waitForResponse(r=>r.url().includes('/read?version=') && r.request().method()==='PUT');
  await p.route('**/read?version=*',async route=>{
    assert.equal((await send(second)).status(),200);
    await route.continue();
  },{times:1});
  await mark.click();assert.equal((await stale).status(),409);await l('.tm-chat-list').getByText(second).waitFor();
  await mark.waitFor();assert.equal(await read(),false);await shot('newer');
  const tab=await p.context().newPage();tab.setDefaultTimeout(12000);await tab.setViewportSize({width:1440,height:900});
  await tab.goto(room);await tab.locator('.tm-thread-read').waitFor();
  const composerBottom={};
  for (const width of [1440,1280,768,390,350]) {
    const height=width>=1024?900:844;
    await tab.setViewportSize({width,height});await wait(260);
    const bottom=await tab.locator('.tm-chat-composer').evaluate(el=>Math.ceil(el.getBoundingClientRect().bottom));
    composerBottom[width]=bottom;
    await tab.screenshot({path:out+(width===1440?'desktop':'chat-'+width)+'.png'});
    assert.ok(bottom<=height && bottom>height-100,'composer at '+bottom+' for '+width);
  }
  await tab.setViewportSize({width:1440,height:900});assert.equal(await read(),false);
  await tab.locator('.tm-thread-read').click();await tab.locator('.tm-thread-read').waitFor({state:'hidden'});
  await mark.waitFor({state:'hidden'});assert.equal(await read(),true);
  await tab.close();await p.bringToFront();await p.reload();await l('.tm-chat-list').getByText(second).waitFor();
  assert.equal(await mark.count(),0);
  const reply='Hẹn gặp ở hồ!', attempts=[];
  await p.route('**'+url+'/messages',async route=>{
    if(route.request().method()!=='POST')return route.continue();
    attempts.push(route.request().postDataJSON().messageId);
    if(attempts.length===1)return route.abort('internetdisconnected');
    await route.continue();
  });
  await l('textarea[placeholder="Nhắn tin…"]').fill(reply);await btn('Gửi').click();
  await l('.tm-send-failure button').first().waitFor();await shot('offline');
  await l('.tm-send-failure button').first().click();await l('.tm-chat-list').getByText(reply).waitFor();
  assert.equal(attempts.length,2);assert.equal(attempts[0],attempts[1]);
  const messages=await (await other.request.get(url+'/messages',{headers})).json();
  assert.deepEqual(messages.items.map(item=>item.text),[reply,second,'Mình sẽ mang theo nước.',first]);
  await shot('sent');
  await btn('Thông tin hội thoại').click();await p.getByText('Báo cáo tài khoản',{exact:true}).click();
  await l('.tm-direct-safety textarea').fill('Kiểm thử lý do báo cáo bằng dữ liệu giả lập.');await shot('report');
  const reported=p.waitForResponse(r=>r.url().endsWith('/v1/account/reports') && r.request().method()==='POST');
  await btn('Gửi báo cáo').click();const report=await reported;assert.equal(report.status(),200);
  const body=report.request().postDataJSON();assert.equal(body.type,'profile');assert.equal(body.targetId,'demo-ux4');
  assert.deepEqual(Object.keys(body).sort(),['operationId','reason','targetId','type']);
  await p.getByText('Đã gửi báo cáo.').waitFor();await btn('Chặn').click();
  await p.getByRole('button',{name:'Chặn',exact:true}).last().click();
  await p.waitForURL('**/inbox');await wait();assert.equal(await link.count(),0);
  assert.equal((await other.request.get(url+'/messages',{headers})).status(),404);
  assert.equal((await p.request.get(url+'?unread=1',{headers:self})).status(),404);
  const all=await (await p.request.get('/v1/notifications?mode=all',{headers:self})).json();
  const redacted=all.items.find(item=>item.id===notice.id);
  assert.ok(redacted);assert.equal(redacted.href,null);
  await go('/notifications?mode=all&type=message');await p.getByText('Nội dung này hiện không khả dụng.').first().waitFor();await shot('unavailable');
  await other.close();
  await l('select.tm-notice-filters').selectOption('comment');await wait(200);
  await l('select.tm-notice-filters').selectOption('all');
  await l('select.tm-notice-filters').selectOption('schedule');await wait(250);
  assert.equal(new URL(p.url()).searchParams.get('type'),'schedule');
  await shot('filter');
  const group=prefetched.items.find(item=>item.kind==='trip' && item.tripId===f.privateTripId);
  assert.ok(group);const groupId=group.id,groupUrl='/v1/inbox/'+groupId,tripUrl='/v1/trips/'+group.tripId;
  const friend=await browser.newPage({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',viewport:{width:390,height:844}});
  friend.setDefaultTimeout(12000);
  const incoming=friend.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await friend.goto('/trips');await friend.locator('[name=email]').fill(f.accounts[1]);await friend.locator('[name=password]').fill(f.password);
  await friend.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const friendHeaders={authorization:(await incoming).headers().authorization};
  const asFriend=path=>friend.request.get(path,{headers:friendHeaders});
  assert.equal((await asFriend(tripUrl)).status(),404);
  const info=await (await asFriend(groupUrl)).json();
  assert.equal(info.members.length,3);assert.equal(info.tripId,undefined);
  const privatePost=await p.request.post('/v1/community',{headers:self,data:{operationId:key(),kind:'status',visibility:'private',groupId,body:'Mọi người tập trung ở đầu cầu nhé.',placeIds:[],mediaIds:[],guideId:null}});
  assert.equal(privatePost.status(),200);
  const postUrl='/v1/posts/'+(await privatePost.json()).id;
  assert.equal((await asFriend(postUrl)).status(),200);
  await friend.goto('/inbox/'+groupId);const chat=friend.locator('.tm-chat-list');
  await chat.getByText('Nội dung này hiện không khả dụng.',{exact:false}).first().waitFor();
  assert.equal(await chat.locator('a[href*="'+group.tripId+'"]').count(),0);
  assert.ok(!(await friend.locator('body').innerText()).includes('Hội An cuối tuần'));
  await friend.screenshot({path:out+'group-hidden.png'});
  const invite=await p.request.post(tripUrl+'/invites',{headers:self,data:{operationId:key(),handle:'demo-companion',role:'COMPANION'}});
  assert.equal(invite.status(),200);
  assert.equal((await friend.request.post('/v1/invites/'+(await invite.json()).id+'/accept',{headers:friendHeaders,data:{}})).status(),200);
  await friend.reload();await chat.locator('a[href*="'+group.tripId+'"]').first().waitFor();
  await friend.screenshot({path:out+'group-allowed.png'});
  const remove=await p.request.put(groupUrl+'/members/demo-companion',{headers:self,data:{enabled:false,grantVersion:(await (await p.request.get(groupUrl,{headers:self})).json()).grantVersion}});
  assert.equal(remove.status(),200);
  await chat.waitFor({state:'hidden',timeout:13000});
  await friend.screenshot({path:out+'group-revoked.png'});
  assert.equal((await asFriend(postUrl)).status(),404);
  assert.equal((await asFriend(groupUrl+'/messages')).status(),404);
  assert.equal((await asFriend(tripUrl)).status(),200);
  await friend.close();
  c.group={chatMembers:3,initialTrip:404,initialGroupPost:200,afterInvite:200,removedChat:404,removedGroupPost:404,keptTrip:200};
  c.inbox={profileReport:report.status(),filter:'schedule',composerBottom,request:200,repeatBeforeAccept:403,declineBySender:403,staleAccept:409,staleDecline:409,restored:true,blocked:404,redacted:true,newerOtherNotifications:21,prefetchRead:false,stale:409,tabs:2,acknowledged:true,attempts:attempts.length,delivered:1};
 }
 else if(purposeCase){
  await p.setViewportSize({width:390,height:844});await go('/community?create=post');
  const type=l('.tm-post-purpose select'),writer=l('[aria-labelledby=tm-post-composer-body]');
  const send=async purpose=>{
    await btn('Xem trước').click();await l('.tm-draft-preview').waitFor();await shot('preview-'+purpose);
    const posted=p.waitForResponse(r=>r.url().endsWith('/v1/community') && r.request().method()==='POST');
    await btn('Đăng bài').click();const response=await posted;
    assert.equal(response.status(),200);const req=response.request().postDataJSON();assert.equal(req.purpose,purpose);
    const {id}=await response.json();await p.waitForURL('**/posts/'+id);return {id,req,headers:{authorization:response.request().headers().authorization}};
  };
  await type.selectOption('question');await writer.fill('Sáng sớm ở Đà Lạt, nên bắt đầu đi bộ ở đâu?');
  await btn('Lưu nháp').click();await writer.waitFor({state:'hidden'});await p.reload();await btn('Viết tiếp bản nháp').click();
  assert.equal(await type.inputValue(),'question');const question=await send('question');
  assert.equal(question.req.visibility,'followers');assert.deepEqual(question.req.placeIds,[]);
  const other=await browser.newPage({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',viewport:{width:390,height:844}});
  const login=other.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await other.goto('/trips');await other.locator('[name=email]').fill(f.accounts[1]);await other.locator('[name=password]').fill(f.password);
  await other.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const headers={authorization:(await login).headers().authorization};
  await other.goto('/community');
  const suggest=other.locator('.tm-post-intent a[href="/posts/'+question.id+'"]');
  await suggest.waitFor({timeout:8000});await suggest.scrollIntoViewIfNeeded();await wait();await other.screenshot({path:out+'feed.png'});
  await suggest.click();const picker=other.locator('.tm-discussion-picker[open]');
  await picker.waitFor({timeout:5000});await picker.locator('input[type=search]').first().fill('hồ xuân hương');
  const place=picker.locator('[data-meeting-venue]').filter({hasText:'Hồ Xuân Hương'});
  await place.waitFor({timeout:6000});
  assert.ok(await place.evaluate(node=>node.getBoundingClientRect().top<document.querySelector('.tm-comment-custom').getBoundingClientRect().top));
  await other.screenshot({path:out+'suggest.png'});await place.click();
  const submitted=other.waitForResponse(r=>r.url().endsWith('/v1/posts/'+question.id+'/comments') && r.request().method()==='POST');
  await other.getByRole('button',{name:'Gửi bình luận'}).click();assert.equal((await submitted).status(),200);
  await p.reload();await l('.tm-reply button[title="Thêm vào chuyến đi"]').first().waitFor();await shot('received');
  await go('/community?create=post');await type.selectOption('review');await writer.fill('Đường ven hồ hợp với một buổi đi bộ thong thả.');
  await l('.tm-audience-picker summary').click();await btn('Chỉ mình tôi').click();
  assert.equal(await btn('Đăng bài').isDisabled(),true);await shot('missing');
  await l('.tm-location-field input').fill('Hồ Xuân Hương');await l('.tm-place-match').filter({hasText:'Hồ Xuân Hương'}).first().click();
  const review=await send('review');assert.equal(review.req.visibility,'private');assert.deepEqual(review.req.placeIds,['da-lat']);
  const invalid={...review.req,placeIds:[],operationId:crypto.randomUUID().replaceAll('-','').slice(0,20)};
  const rejected=await p.request.post('/v1/community',{headers:review.headers,data:invalid});assert.ok([400,422].includes(rejected.status()));
  const denied=await other.request.get('/v1/posts/'+review.id,{headers});assert.equal(denied.status(),404);
  await p.setViewportSize({width:1440,height:900});await go('/community');
  const reading=l('.tm-feed-entry').filter({hasText:'Đường ven hồ hợp với một buổi'});
  await reading.first().waitFor();await reading.first().scrollIntoViewIfNeeded();await shot('review');
  await reading.locator('.tm-post-intent a').first().click();await p.waitForURL('**/places/da-lat');
  await btn('Thêm vào chuyến đi').click();await l('.tm-schedule-sheet').waitFor();await shot('schedule');
  c.purpose={question:'followers',pin:'da-lat',comment:200,review:'private',invalid:rejected.status(),denied:denied.status()};
  await other.close();
 }else if(guidesCase){
  await p.setViewportSize({width:390,height:844});await go('/guides/new');
  const list=l('.tm-guide-checklist'),rows=l('.tm-guide-row input[type=text]'),scope=l('select[name=visibility]');
  const heading='Sáng bên hồ, qua phố rồi ghé quán';
  await l('input[name=title]').fill(heading);await l('input[name=destination]').fill('Đà Lạt');
  assert.equal(await scope.inputValue(),'members');
  await rows.first().fill('hồ xuân hương');
  await l('.tm-stop-matches button').filter({hasText:'Hồ Xuân Hương'}).first().click();
  await l('.tm-guide-row input[type=time]').first().fill('07:30');
  const add=async text=>{await btn('Thêm điểm dừng').click();await rows.last().fill(text)};
  await add('HO XUAN HUONG');await add('Xuan Huong Lake');
  await list.scrollIntoViewIfNeeded();await wait();assert.match(await list.innerText(),/1\/3/);await shot('distinct');
  await p.reload();await list.waitFor();await wait(900);assert.equal(await l('input[name=title]').inputValue(),heading);
  assert.equal(await scope.inputValue(),'members');assert.equal(await rows.count(),3);assert.match(await list.innerText(),/1\/3/);
  await rows.nth(1).fill('Ăn sáng ở khu Hòa Bình');await rows.nth(2).fill('Cà phê Tùng');
  await l('summary').filter({hasText:'Thêm giới thiệu'}).click();await l('[name=travelMonth]').fill('2026-12');
  await l('[name=summary]').fill('Một buổi sáng thong thả, bắt đầu từ ven hồ.');
  await l('[name=tips]').fill('Hẹn nhau tại một điểm cụ thể trước khi đi bộ.');
  assert.equal(await list.locator('[data-met=true]').count(),4);
  await btn('Xuất bản cẩm nang').scrollIntoViewIfNeeded();await shot('eligible');
  await btn('Xem trước').click();await l('dialog[open]').waitFor();await shot('preview');
  await btn('Tiếp tục viết').click();
  const created=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/guides' && r.request().method()==='POST');
  await btn('Xuất bản cẩm nang').click();const response=await created;assert.equal(response.status(),200);
  const {id}=await response.json();await p.waitForURL('**/guides/'+id);
  await l('.tm-guide-published').waitFor();
  const read=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/guides/'+id && r.ok());
  await p.reload();const value=await (await read).json();
  assert.equal(value.tier,'explore');assert.equal(value.visibility,'members');assert.equal(value.version,1);
  assert.equal(value.itinerary[0].stops[0].time,'07:30');assert.equal(value.travelMonth,'2026-12');
  assert.ok(value.criteria.every(item=>item.met));assert.equal(value.costRange,undefined);
  await l('.tm-guide-published').waitFor();await l('.tm-guide-published').scrollIntoViewIfNeeded();await shot('published');
  const guest=await browser.newContext({baseURL,ignoreHTTPSErrors:true});
  const denied=await guest.request.get('/v1/guides/'+id);assert.equal(denied.status(),404);
  const directory=await guest.request.get('/v1/guides?query='+encodeURIComponent(heading));
  assert.equal(directory.status(),200);assert.equal((await directory.json()).items.length,0);await guest.close();
  await p.setViewportSize({width:1440,height:900});await go('/explore');
  await l('.tm-explore-search input').fill(heading);await l('.tm-moment a[href="/guides/'+id+'"]').waitFor();await shot('found');assert.equal(await l('.tm-manual-destination a').count(),0);
  c.guide={distinctBefore:1,after:3,version:value.version,scope:value.visibility,tier:value.tier,guest:denied.status(),guestResults:0};
 }else if(saved){
  const path='/v1/trips/'+f.tripId;
  const second=await browser.newPage({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN'});
  const authenticated=second.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await second.goto('/trips');await second.locator('[name=email]').fill(f.accounts[0]);await second.locator('[name=password]').fill(f.password);
  await second.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const headers={authorization:(await authenticated).headers().authorization};
  const trip=async()=>{const r=await second.request.get(path,{headers});assert.equal(r.status(),200);return r.json()};
  const save=async(id,enabled)=>{const r=await second.request.put('/v1/saved/place/'+id,{headers,data:{enabled}});assert.equal(r.status(),200)};
  const start=await trip();
  for(const id of ['son-tra','thien-mu','dinh-doc-lap'])await save(id,true);
  await p.setViewportSize({width:390,height:844});await go('/saved');await btn('Chọn nhiều').click();
  for(const title of ['Hồ Xuân Hương','Bán đảo Sơn Trà','Chùa Thiên Mụ','Dinh Độc Lập'])
    await l('.tm-saved-check').filter({hasText:title}).click();
  assert.equal(await l('.tm-saved-check input:checked').count(),4);await shot('chosen');
  const next=l('.tm-selection-bar button.tm-primary');await next.click();
  const city=l('[name=destination]');
  await p.waitForFunction(()=>document.querySelector('[name=destination]')?.value.includes('Đà Lạt'));
  assert.equal(await city.inputValue(),'Đà Lạt – Đà Nẵng – Huế – TP. Hồ Chí Minh');await shot('new');
  await l('.tm-writing-header button').first().click();await next.waitFor();await l('.tm-saved-check').first().waitFor();assert.equal(await l('.tm-saved-check input:checked').count(),4);
  await next.click();await l('.tm-route-target select').selectOption(f.tripId);
  const merge=l('.tm-route-merge');await merge.waitFor();assert.match(await merge.locator('.tm-merge-existing').innerText(),/Hồ Xuân Hương/);
  await merge.locator('select').first().waitFor();
  assert.equal(await merge.locator('select').count(),3);
  const day=merge.locator('select[aria-label*="Sơn Trà"]');await day.selectOption('2');
  assert.deepEqual((await merge.locator('.tm-merge-existing small').allInnerTexts()).map(v=>v.slice(-5)),['07:30','08:30','18:30']);
  assert.deepEqual((await merge.locator('.tm-merge-day p:not([data-new])').allInnerTexts()).map(v=>v.slice(0,5)),['08:30','17:00','18:30']);
  const submit=merge.locator('button.tm-primary');await submit.scrollIntoViewIfNeeded();await shot('preview');
  // Break only this write so the second session can still change the selection.
  let dropped;
  await p.route('**'+path+'/apply',route=>{
    dropped=route.request().postDataJSON();return route.abort('internetdisconnected');
  },{times:1});
  await submit.click();
  await merge.locator('[role=alert]').waitFor();
  assert(dropped?.operationId);
  assert.equal(await day.inputValue(),'2');assert.equal(await merge.locator('select').count(),3);
  assert.equal((await trip()).trip.revision,start.trip.revision);
  await shot('disconnected');
  await save('dinh-doc-lap',false);
  const apply=()=>p.waitForResponse(r=>r.url().endsWith(path+'/apply') && r.request().method()==='POST');
  const refused=apply();await submit.click();assert.equal((await refused).status(),403);
  assert.equal((await refused).request().postDataJSON().operationId,dropped.operationId);
  const skip=btn('Bỏ các điểm không còn trong Đã lưu');await skip.waitFor();
  assert.equal((await trip()).activities.length,start.activities.length);
  await skip.scrollIntoViewIfNeeded();await shot('removed');await skip.click();
  assert.equal(await day.inputValue(),'2');assert.equal(await merge.locator('select').count(),2);
  const sent=apply();await submit.click();const ok=await sent;assert.equal(ok.status(),200);
  const body=ok.request().postDataJSON();assert.deepEqual(body.placeIds,['son-tra','thien-mu']);assert.deepEqual(body.days,[2,null]);
  await p.waitForURL('**/planner?day=*');await wait();await p.reload();await wait(1200);
  await p.getByText('Bán đảo Sơn Trà',{exact:true}).first().waitFor();await shot('day');
  const replay=await second.request.post(path+'/apply',{headers,data:body});assert.equal(replay.status(),200);
  await go('/saved');await l('summary[aria-label="Thao tác với Bán đảo Sơn Trà"]').click();
  await l('.tm-saved-item-menu[open]').getByRole('button',{name:'Bỏ lưu',exact:true}).click();await wait();await p.reload();await wait(1200);
  assert.equal(await l('.tm-saved-image-card').filter({hasText:'Bán đảo Sơn Trà'}).count(),0);
  const final=await trip();assert.equal(final.activities.length,start.activities.length+2);
  for(const id of ['son-tra','thien-mu'])assert.equal(final.activities.filter(a=>a.placeId===id).length,1);
  assert.equal(final.activities.filter(a=>a.placeId==='da-lat').length,start.activities.filter(a=>a.placeId==='da-lat').length);
  assert.equal(final.activities.find(a=>a.placeId==='thien-mu').date,null);
  assert.equal(final.activities.find(a=>a.placeId==='son-tra').date,new Date(Date.parse(start.trip.startDate)+86400000).toISOString().slice(0,10));
  c.merge={disconnected:true,sameOperation:true,chosen:4,existing:1,removedElsewhere:1,stale:403,confirmed:200,replay:200,added:2,afterUnsave:2};
  await second.close();
 }else if(facts){
  const info=l('.tm-place-information'),notes=l('.tm-city-notes');
  const checkFit=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  const positions=()=>p.evaluate(()=>['.tm-place-intro h1','.tm-place-intro .tm-primary','.tm-place-information','.tm-place-content .tm-page-tabs'].map(s=>Math.round(document.querySelector(s).getBoundingClientRect().top+scrollY)));
  let release;
  const gate=new Promise(r=>{release=r});
  const hold=async route=>{await gate;await route.continue()};
  await p.route('**/v1/guides?placeId=da-lat*',hold);
  await p.route('**/v1/places/da-lat/reviews*',hold);
  await p.setViewportSize({width:1440,height:900});await go('/places/da-lat');
  await info.waitFor();await p.evaluate(()=>document.fonts.ready);
  assert.match(await info.innerText(),/Chưa xác nhận/);
  assert.match(await info.locator('dd a').innerText(),/11.9418694, 108.4466611/);
  assert.deepEqual((await l('.tm-local-places a').evaluateAll(links=>links.map(a=>a.getAttribute('href')))).sort(),['/places/cau-dat','/places/dalat-palace','/places/ga-da-lat']);
  c.pending=await positions();await shot('waiting');
  release();await l('.tm-place-insight').waitFor();await wait();
  c.ready=await positions();assert.deepEqual(c.ready,c.pending);await shot('ready');
  await notes.locator('summary').click();await notes.scrollIntoViewIfNeeded();await checkFit();
  assert.deepEqual(await notes.locator('article strong').allTextContents(),['Bên hồ','Ăn sáng','Cà phê','Săn mây','Chỗ ở']);
  assert.equal(await notes.locator('a').count(),5);
  assert.match(await notes.innerText(),/bánh căn/);await shot('dalat');
  await p.setViewportSize({width:390,height:844});await go('/places/hoi-an');await info.waitFor();
  assert.match(await info.innerText(),/80.000 ₫ hoặc 120.000 ₫/);assert.match(await info.innerText(),/Chưa xác nhận/);
  await checkFit();await shot('hoi-an');
  await notes.locator('summary').click();await notes.scrollIntoViewIfNeeded();await wait();await checkFit();await shot('walking');
  await p.setViewportSize({width:350,height:740});await go('/places/dinh-doc-lap');await info.waitFor();
  assert.match(await info.innerText(),/40.000 ₫.*80.000 ₫/);
  await info.scrollIntoViewIfNeeded();await checkFit();await shot('tickets');
  await go('/places/dai-noi');await l('.tm-local-places a').click();
  await p.waitForURL('**/places/thien-mu');await info.waitFor();await checkFit();await shot('nearby');
  assert.equal(await l('.tm-local-places').count(),0);
  await btn('Quay lại · Đại Nội Huế').click();await p.waitForURL('**/places/dai-noi');await info.waitFor();
  await go('/explore');await l('.tm-explore-search input').fill('phong dien');
  const routes=l('.tm-geo-row a[href*="/trips/new"]');
  await routes.first().waitFor();await checkFit();await shot('two-towns');
  const choices=await routes.evaluateAll(nodes=>nodes.map(a=>new URL(a.href).searchParams.get('destination')));
  for(const city of ['Huế','Cần Thơ'])assert.ok(choices.includes('Phong Điền, '+city));
  await p.getByRole('link',{name:'Lên lịch ở Phong Điền, Cần Thơ',exact:true}).click();
  const city=l('input[name=destination]');await city.waitFor();assert.equal(await city.inputValue(),'Phong Điền, Cần Thơ');
  await checkFit();await shot('town-selected');
  c.towns=choices;
  c.descriptions={};
  for(const [id,keyword] of Object.entries({'son-tra':'bán đảo','ha-long':'kayak','dai-noi':'triều Nguyễn','thien-mu':'sông Hương',
    'hoi-an-cho':'quầy bánh','ga-da-lat':'Trại Mát','dalat-palace':'Trần Phú','cau-dat':'bình minh','hai-cafe':'Nguyễn Thái Học','hoi-an-chua-cau':'Trần Phú','bai-sao':'An Thới','dinh-doc-lap':'Khánh tiết','hoa-lo':'Phụ Khánh','da-lat':'ven hồ','hoi-an':'phố cổ'})) {
    await go('/places/'+id);await info.waitFor();
    const summary=await l('.tm-place-summary').innerText();
    assert(summary.includes(keyword),id);
    await notes.locator('summary').click();await notes.locator('article').first().waitFor();
    const refs=await notes.locator('article a').evaluateAll(nodes=>nodes.map(a=>a.href));
    assert.equal(refs.length,id==='da-lat'?5:id==='hoi-an'?4:['hoi-an-chua-cau','ga-da-lat'].includes(id)?2:1);
    if(id==='hoi-an-chua-cau'||id==='ga-da-lat'){
      assert.match(await notes.innerText(),/Chụp ảnh/);
      if(id==='hoi-an-chua-cau'){
        assert.match(await info.innerText(),/09:00–11:00, 15:00–22:00/);
        assert.match(await info.innerText(),/Trong vé tham quan Phố cổ Hội An/);
        assert.doesNotMatch(await info.innerText(),/80.000|120.000/);
        await info.scrollIntoViewIfNeeded();await wait();await shot('bridge-hours');
      }
      await notes.scrollIntoViewIfNeeded();await wait();await shot('photo-'+id);
    }
    assert(refs.every(url=>url.startsWith('https://')));
    if(id==='da-lat'||id==='hoi-an')assert.match(await notes.innerText(),/Chỗ ở/);
    if(id==='da-lat'||id==='bai-sao'||id==='thien-mu')assert.match(await info.innerText(),/Chưa xác nhận/);
    await checkFit();c.descriptions[id]={links:refs.length,overflow:0};
    if(id==='da-lat'||id==='thien-mu'||id==='hoi-an'){await notes.scrollIntoViewIfNeeded();await wait(350);await shot('source-'+id);}
  }
  c.places='Ho Xuan Huong, Hoi An, Dinh Doc Lap, Dai Noi to Thien Mu and back';
 }else if(filters){
  const {getFirebaseAdmin}=await import('../services/api/lib/firebase-admin.mjs');
  // Isolated fixture with an explicit range. Other guides keep an unknown budget.
  await getFirebaseAdmin().db.doc('beta2Guides/'+f.guideId).update({costRange:{min:2000000,max:5000000,currency:'VND'}});
  const catalogs=[];
  p.on('request',req=>{const u=new URL(req.url());if(u.pathname==='/v1/places')catalogs.push(u.search);});
  await p.setViewportSize({width:390,height:844});await go('/explore');
  const query=l('.tm-explore-search input'),toggle=l('.tm-filter-toggle'),bar=l('#explore-filters');
  const select=name=>bar.getByRole('button',{name,exact:true}).click();
  const places=l('.tm-moment[data-kind=place]'),guides=l('.tm-moment[data-kind=guide]'),posts=l('.tm-moment[data-kind=post]');
  const initial=catalogs.length;
  await query.fill('xuan huong lake');await wait(850);await places.first().waitFor();
  assert.equal(await places.count(),1);assert.match(await places.first().innerText(),/Hồ Xuân Hương/);
  assert.ok(await posts.count()>0);assert.ok(await guides.count()>0);
  await query.fill('  ĐÀ    LẠT  ');await wait(900);await places.first().waitFor();
  await toggle.click();await l('.tm-explore-search select').selectOption('Đà Lạt');
  await select('Đi tự túc');await select('Bài viết');await wait(800);
  assert.ok(await posts.count()>0);assert.equal(await places.count(),0);assert.equal(await guides.count(),0);
  assert.equal(await bar.locator('button[aria-pressed=true]').count(),2);
  await shot('combined');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await select('Tất cả');await wait(600);assert.equal(await places.count(),0);
  await btn('Bỏ lọc · Đi tự túc').click();await places.first().waitFor();assert.equal(await places.count(),4);
  await select('Cẩm nang');await guides.first().waitFor();const budget=l('.tm-guide-budget select');
  await budget.selectOption('2000000');await wait();assert.equal(await guides.count(),0);
  await shot('under');await budget.selectOption('5000000');await wait();assert.equal(await guides.count(),1);
  const price=guides.locator('p span[title]');
  assert.match(await price.innerText(),/₫\/chuyến/);
  assert.ok(await price.evaluate(el=>el.getBoundingClientRect().bottom<innerHeight-72));
  c.openCatalogRequests=catalogs.slice(initial).filter(search=>!search).length;
  assert.equal(c.openCatalogRequests,0);
  await shot('within');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await guides.first().locator('a[href^="/guides/"]').click();await p.waitForURL('**/guides/*');await wait(700);await p.goBack();
  await budget.waitFor();assert.equal(await budget.inputValue(),'5000000');
  await btn('Xóa mọi bộ lọc').click();await places.first().waitFor();
  assert.equal((await query.inputValue()).trim(),'ĐÀ    LẠT');assert.equal(await bar.locator('[aria-pressed=true]').first().innerText(),'Tất cả');
  await query.fill('Hà Nội');await wait(260);await query.fill('dalat');await wait(1000);
  assert.equal(await places.count(),4);
  for(const name of ['Hồ Xuân Hương','Ga Đà Lạt','Dalat Palace Heritage Hotel','Đồi chè Cầu Đất'])assert.equal(await places.filter({hasText:name}).count(),1);
  await p.setViewportSize({width:1440,height:900});await toggle.click();await shot('desktop');
  c.filters='content + interest + destination, 2/5 million, Back, reset, last query';
 }else if(community){
  await p.clock.setFixedTime(new Date('2026-12-21T12:00:00+07:00'));
  await p.setViewportSize({width:390,height:844});
  await go('/');await p.waitForURL('**/community');
  await l('.tm-page-tabs button').filter({hasText:'Đang theo dõi'}).first().click();
  await l('.tm-discover-authors').waitFor();await wait();await shot('following');
  await l('.tm-page-tabs button').filter({hasText:'Nhóm'}).first().click();await l('.tm-group-boards').first().waitFor();
  await wait();await shot('groups');c.tabs=true;
  const menu=l('.tm-create-popover');
  await go('/community');
  for(const [label,target] of [['Viết bài','.tm-composer-form'],['Bài viết gắn địa điểm','.tm-composer-form'],
      ['Viết cẩm nang','select[name=visibility]'],['Tạo chuyến đi','[name=destination]']]){
    await btn('Tạo').focus();await p.keyboard.press('Enter');await menu.waitFor();
    await p.keyboard.press('End');assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Viết cẩm nang');
    await menu.getByRole('link',{name:label,exact:true}).click();await l(target).first().waitFor();
    assert.equal(await menu.count(),0);
    if(label==='Tạo chuyến đi')break;
    await p.goBack();await menu.waitFor({state:'hidden'});await wait();
  }
  c.menu=true;console.log('tabs + menu');
  await l('[name=destination]').fill('Hội An');await btn('Cuối tuần này').click();
  await l('.tm-create-submit').click();await p.waitForURL('**/planner');
  const id=new URL(p.url()).pathname.split('/')[2];
  await p.setViewportSize({width:1280,height:900});await go('/explore');
  await l('#explore-filters button').filter({hasText:'Bài viết'}).click();
  await l('.tm-moment[data-feed-id="'+f.photoPostId+'"] a').first().click();
  await p.waitForURL(url=>url.pathname==='/places/hoi-an' && url.searchParams.get('post')===f.photoPostId);
  await p.getByRole('link',{name:'Thảo luận',exact:true}).first().click();
  await p.waitForURL(url=>url.pathname==='/posts/'+f.photoPostId);
  const add=l('.tm-reply button[title="Thêm vào chuyến đi"]').first();
  await add.waitFor();
  const sheet=l('.tm-schedule-sheet');
  await add.click();await sheet.waitFor();await p.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
  await add.waitFor();await shot('comment');await add.click();
  await sheet.locator('select').first().selectOption(id);
  const date=sheet.locator('input[type=date]');await date.fill('2026-12-28');await btn('Bỏ ngày và giờ').click();
  assert.equal(await date.inputValue(),'');assert.match(await sheet.innerText(),/không kèm bình luận hay tên người viết/);
  await shot('idea');
  const write=p.waitForRequest(r=>r.url().endsWith('/v1/trips/'+id+'/apply'));
  await btn('Lưu vào ý tưởng').click();const body=(await write).postDataJSON();
  assert.equal(body.placeOrigin.postId,f.photoPostId);assert.ok(body.placeOrigin.commentId);
  assert.doesNotMatch(JSON.stringify(body),/demo-viewer|An Phạm|chạng vạng/);
  await p.waitForURL('**/planner?ideas=1*');await p.reload();
  const ideas=l('.tm-plan-ideas .tm-plan-row').filter({hasText:'Phố cổ Hội An'});
  await ideas.first().waitFor();assert.equal(await ideas.count(),1);await shot('confirmed');c.idea='one after reload';
  await p.setViewportSize({width:350,height:820});await go('/community?create=post');
  const text=l('[aria-labelledby=tm-post-composer-body]');
  const draft='Ghi chú dạo hồ lúc sáng sớm, chỉ lưu cho mình.';
  await text.fill(draft);await l('.tm-audience-picker summary').click();await btn('Chỉ mình tôi').click();
  await btn('Lưu nháp').click();await text.waitFor({state:'hidden'});await p.reload();await btn('Viết tiếp bản nháp').click();
  assert.equal(await text.inputValue(),draft);await shot('draft');
  await btn('Xem trước').click();const preview=l('.tm-draft-preview');
  assert.match(await preview.innerText(),/Chỉ mình tôi/);await shot('preview');
  await btn('Chỉnh sửa').click();await text.fill(draft+' Đi bộ.');
  await btn('Xem trước').click();assert.match(await preview.innerText(),/Đi bộ/);
  let writes=0,prior,firstId;
  await p.route('**/v1/community',async route=>{
    if(route.request().method()!=='POST')return route.continue();
    const req=route.request().postDataJSON();writes++;
    const response=await route.fetch();
    if(writes===1){prior=req.operationId;firstId=(await response.json()).id;return route.abort()}
    c.replayed=prior===req.operationId && (await response.json()).id===firstId;
    await route.fulfill({response});
  });
  await btn('Đăng bài').click();await l('.tm-dialog-composer [role=alert]').first().waitFor();
  await shot('uncertain');await p.reload();await text.waitFor();assert.equal(await text.inputValue(),draft+' Đi bộ.');
  await btn('Thử lại').click();await p.waitForURL('**/posts/*');
  assert.equal(writes,2);assert.equal(c.replayed,true);assert.equal(new URL(p.url()).pathname,'/posts/'+firstId);
  const other=await browser.newPage({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN'});
  const request=other.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await other.goto('/trips');await other.locator('[name=email]').fill(f.accounts[1]);await other.locator('[name=password]').fill(f.password);
  await other.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const denied=await other.request.get('/v1/posts/'+firstId,{headers:{authorization:(await request).headers().authorization}});
  assert.ok([403,404].includes(denied.status()));c.privateDenied=denied.status();
  await go('/community');await btn('Chia sẻ ảnh').click();
  const files=l('.tm-composer-form input[type=file]').first();
  await files.setInputFiles(['apps/web/public/assets/catalog/da-lat.webp','apps/web/public/assets/catalog/hoi-an-evening.webp']);
  await text.fill('Hai lần dừng chân trong chuyến đi.');
  await btn('Xem trước').click();await preview.waitFor();await wait();
  const pictures=preview.locator('figure img');assert.equal(await pictures.count(),2);
  assert.ok(await pictures.evaluateAll(images=>images.every(i=>i.naturalWidth>0 && i.getBoundingClientRect().height>50)));
  await shot('photos');await p.keyboard.press('Escape');await text.waitFor();assert.equal(await text.inputValue(),'Hai lần dừng chân trong chuyến đi.');
  c.photoPreview=2;
  await l('.tm-photo-descriptions summary').click();
  const descriptions=l('.tm-photo-descriptions textarea');
  await descriptions.first().fill('Mặt hồ buổi sáng');await descriptions.nth(1).fill('Đèn phố cổ');
  await l('.tm-photo-descriptions summary').click();
  await files.setInputFiles({name:'bad.webp',mimeType:'image/webp',buffer:Buffer.from('invalid')});
  const failure=l('.tm-photo-errors');
  await failure.waitFor();
  assert.match(await failure.innerText(),/ảnh 3/);assert(await btn('Đăng bài').isDisabled());
  assert(await btn('Lưu nháp').isDisabled());assert(await btn('Xem trước').isDisabled());
  await failure.getByRole('button',{name:'Thử lại'}).click();
  await failure.waitFor();await wait(300);
  assert.match(await failure.innerText(),/ảnh 3/);
  await failure.scrollIntoViewIfNeeded();
  const revealed=await btn('Bỏ ảnh 3').evaluate(button=>{
    const view=button.closest('.tm-post-stage').getBoundingClientRect(),box=button.getBoundingClientRect();
    return box.left>=view.left && box.right<=view.right;
  });
  assert(revealed,'failed photo must be removable without horizontal scrolling');
  await shot('photo-error');
  await btn('Bỏ ảnh 3').click();await failure.waitFor({state:'hidden'});
  await btn('Lưu nháp').click();await text.waitFor({state:'hidden'});
  const restored=await context.newPage();restored.setDefaultTimeout(13000);
  await restored.goto('/community');
  await restored.getByRole('button',{name:'Viết tiếp bản nháp',exact:true}).first().click();
  assert.equal(await restored.locator('[aria-labelledby=tm-post-composer-body]').inputValue(),'Hai lần dừng chân trong chuyến đi.');
  await restored.getByRole('button',{name:'Xem trước',exact:true}).click();
  const savedImages=restored.locator('.tm-draft-preview figure img');
  await savedImages.nth(1).waitFor();
  await restored.waitForFunction(()=>[...document.querySelectorAll('.tm-draft-preview figure img')].filter(img=>img.naturalWidth>0).length===2);
  assert.deepEqual(await savedImages.evaluateAll(images=>images.map(img=>img.alt)),['Mặt hồ buổi sáng','Đèn phố cổ']);
  await restored.screenshot({path:out+'restored-photos.png'});await restored.close();
  c.photoDraft={bad:3,revealed,blocked:true,retry:true,removedOnlyFailed:true,restored:2,descriptions:2};

  const original=await other.request.get('/v1/trips/'+id,{headers:{authorization:(await request).headers().authorization}});
  assert.ok([403,404].includes(original.status()));
  const replyId=crypto.randomUUID().replaceAll('-','').slice(0,20);
  const headers={authorization:(await request).headers().authorization};
  const readers=await Promise.all([0,0,2].map(login));
  const path='/v1/posts/'+f.photoPostId;
  const react=async(actor,enabled,status=200)=>{
    const res=await actor.tab.request.put(path+'/heart',{headers:actor.headers,data:{enabled}});
    assert.equal(res.status(),status);return res.json();
  };
  const readHearts=async(actor,total,enabled)=>{
    const res=await actor.tab.request.get(path,{headers:actor.headers});
    assert.equal(res.status(),200);
    const row=await res.json();assert.equal(row.heartCount,total);assert.equal(row.hearted,enabled);
  };
  await readHearts(readers[0],0,false);
  await Promise.all(readers.map(actor=>react(actor,true)));
  await readHearts(readers[0],2,true);await readHearts(readers[2],2,true);
  await Promise.all(readers.slice(0,2).map(actor=>react(actor,false)));
  await readHearts(readers[1],1,false);await readHearts(readers[2],1,true);
  await react(readers[2],false);await readHearts(readers[0],0,false);
  const reply=await other.request.post('/v1/posts/'+f.photoPostId+'/comments',{headers,data:{
    operationId:replyId,placeIds:[],placeNames:['Cổng phía đông'],body:'Gặp nhau trước khi đi dạo nhé.'
  }});
  assert.equal(reply.status(),200);
  await go('/posts/'+f.photoPostId);
  const manual=l('.tm-reply-meeting button[title="Thêm vào chuyến đi"]').first();
  await manual.click();await sheet.locator('select').first().selectOption(id);
  assert.match(await sheet.innerText(),/Chưa có tọa độ để chỉ đường/);await shot('manual');
  const media='/v1/posts/'+f.photoPostId+'/media/demo-hoi-an-photo';
  assert.equal((await other.request.get(media,{headers})).status(),200);
  const withdrawn=await other.request.delete('/v1/posts/'+f.photoPostId,{headers});
  assert.equal(withdrawn.status(),200);
  const retired=await other.request.get(media,{headers});assert.equal(retired.status(),404);c.withdrawnPhoto=404;
  await react(readers[0],true,404);c.reactions={sessions:3,accounts:2,counts:[0,2,1,0],withdrawn:404};
  await Promise.all(readers.map(actor=>actor.tab.context().close()));
  const deniedWrite=p.waitForResponse(r=>r.url().endsWith('/v1/trips/'+id+'/apply'));
  await btn('Lưu vào ý tưởng').click();const verdict=await deniedWrite;assert.equal(verdict.status(),404);
  assert.equal((await verdict.json()).code,'post-unavailable');
  await sheet.waitFor({state:'hidden'});await l('.tm-dialog-post-detail [role=alert]').first().waitFor();
  assert.doesNotMatch(await l('.tm-dialog-post-detail').innerText(),/Cổng phía đông/);await shot('removed');
  await go('/trips/'+id+'/planner?ideas=1');await ideas.first().waitFor();
  assert.doesNotMatch(await l('main').innerText(),/Cổng phía đông/);c.withdrawnWhileAdding=404;await other.close();
 }else if(access){
  const trip='Từ Đà Lạt đến Vịnh Hạ Long',other='Hội An cuối tuần';
  await p.setViewportSize({width:390,height:844});
  const choose=async title=>{
    await l('.tm-today-header summary').first().click();
    const options=l('.tm-today-option').filter({hasText:title});
    if(title===trip){assert.equal(await options.count(),2);await shot('chooser')}
    await options.filter({hasText:title===trip?'Bạn đồng hành':'Trưởng chuyến'}).click();
    await wait();await p.reload();await l('.tm-today-header summary').filter({hasText:title}).waitFor();
  };
  await go('/community');await btn('Tạo tin').click();
  await l('.tm-story-audience').waitFor();await shot('story-scope');
  await go('/guides/new');const scope=l('select[name=visibility]');await scope.waitFor();
  assert.equal(await scope.locator('option[value=members]').innerText(),'Thành viên TripMate');
  await scope.scrollIntoViewIfNeeded();await shot('guide-scope');
  await go('/today');await choose(other);await go('/settings');await btn('Đăng xuất').click();
  await p.goto('/today');await l('[name=email]').fill(f.accounts[1]);await l('[name=password]').fill(f.password);
  await btn('Đăng nhập').click();await p.waitForURL('**/today');await l('.tm-today-header summary').first().waitFor();
  assert.ok(!(await l('main').innerText()).includes(other));c.accountChanged=true;
  const checkPlan=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips/'+f.tripId && r.ok());
  await choose(trip);await checkPlan;await wait(500);assert.match(await l('main').innerText(),/Tản bộ quanh hồ Xuân Hương/);await shot('before');console.log('companion selected');
  const owner=await browser.newPage({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN'});
  const authRead=owner.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await owner.goto('/trips');await owner.locator('[name=email]').fill(f.accounts[0]);await owner.locator('[name=password]').fill(f.password);
  await owner.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const headers={authorization:(await authRead).headers().authorization};
  await p.context().setOffline(true);await l('.tm-offline').waitFor();await shot('offline');
  assert.ok(!(await l('main').innerText()).includes(trip));
  const {getFirebaseAdmin}=await import('../services/api/lib/firebase-admin.mjs');
  const {uid}=await getFirebaseAdmin().auth.getUserByEmail(f.accounts[1]);
  const roster=await (await owner.request.get('/v1/trips/'+f.tripId+'/members',{headers})).json();
  const result=await owner.request.put('/v1/trips/'+f.tripId+'/members/'+uid,{headers,data:{role:null,grantVersion:roster.items.find(row=>row.uid===uid).grantVersion}});
  assert.equal(result.status(),200);c.revoked=result.status();
  const fresh=p.waitForResponse(r=>r.url().includes('/v1/trips?preferred=') && r.ok());
  await p.context().setOffline(false);const visible=(await (await fresh).json()).items;
  assert.ok(!visible.some(row=>row.id===f.tripId && row.available));
  assert.ok(visible.some(row=>row.id!==f.tripId && row.available && row.trip.title===trip));await wait(1400);
  await l('.tm-offline').waitFor({state:'hidden'});await shot('reconnected');
  assert.doesNotMatch(await l('main').innerText(),/Tản bộ quanh hồ Xuân Hương/);
  const planCalls=[];p.on('request',req=>{if(req.url().includes(f.tripId))planCalls.push(true)});
  await p.reload();await l('.tm-today-layout').waitFor();await wait();
  assert.equal(planCalls.length,0);assert.doesNotMatch(await l('main').innerText(),/Tản bộ quanh hồ Xuân Hương/);
  assert.match(await l('main').innerText(),/Chọn ngày đi/);c.independentCopy=true;
  c.clearedAfterReload=true;await shot('reload');
  const copy=visible.find(row=>row.id!==f.tripId && row.available && row.trip.title===trip);
  const path='/trips/'+copy.id+'/planner';
  await go(path);
  const credit=l('main a[href^="/guides/'+f.guideId+'?version="]');
  await credit.first().waitFor();await shot('credit');
  const withdrawn=await owner.request.delete('/v1/guides/'+f.guideId,{headers});
  assert.equal(withdrawn.status(),200);
  await p.reload();await l('.tm-plan-layout').waitFor();await wait(800);
  assert.equal(await credit.count(),0);
  assert.match(await l('main').innerText(),/Hồ Xuân Hương/);
  await shot('withdrawn');c.withdrawn='credit removed on refresh, own plan retained';
  await owner.close();
 }else if(faults){
  await p.setViewportSize({width:350,height:816});
  const unavailable=route=>route.fulfill({status:503,contentType:'application/json',body:'{"code":"authority-unavailable"}'});
  const guidePath='**/v1/guides*',placePhoto=/\/assets\/catalog\/da-lat(?:-thumb)?\.webp$/,baseMap='**/assets/catalog/vn-map.json';
  const failedFiles=new Set();
  await p.route(placePhoto,route=>{failedFiles.add(new URL(route.request().url()).pathname.split('/').pop());return unavailable(route)});
  for(const route of [guidePath,baseMap])await p.route(route,unavailable);
  await go('/explore');
  const query=l('.tm-explore-search input');
  await query.fill('dalat');await wait(850);
  const lake=l('.tm-moment[data-kind=place]').filter({hasText:'Hồ Xuân Hương'});
  await lake.locator('[data-text=true]').waitFor();
  c.failedImages=[...failedFiles].sort();assert.deepEqual(c.failedImages,['da-lat-thumb.webp','da-lat.webp']);
  await l('main [role=alert]').first().waitFor();
  await shot('partial');assert.equal(await l('.tm-moment[data-kind=guide]').count(),0);
  c.partial='title present with image and guides unavailable';
  await btn('Xem bản đồ').click();await l('.tm-atlas [role=alert]').waitFor();
  await lake.waitFor();assert.equal(await query.inputValue(),'dalat');await shot('no-map');
  await p.unroute(baseMap);await btn('Tải lại bản đồ').click();await l('.tm-atlas[data-ready=true]').waitFor();
  await btn('Ẩn bản đồ').click();assert.equal(await query.inputValue(),'dalat');c.map='failed, recovered';
  await p.unroute(guidePath);await p.unroute(placePhoto);
  await p.reload();await query.waitFor();await query.fill('dalat');await wait(950);
  await lake.locator('img').waitFor();await l('.tm-moment[data-kind=guide]').first().waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);await shot('restored');
  await p.setViewportSize({width:1440,height:900});
  const tip=l('.tm-moment[data-kind=post] a').filter({hasText:'Đà Lạt sáng sớm'}).first();
  await tip.click();await p.waitForURL('**/places/da-lat?post=*');
  const chip=l('.tm-story-place a[href="/places/da-lat"]').first();await chip.waitFor();await shot('tip');
  await chip.click();await p.waitForURL('**/places/da-lat');await wait(700);
  await p.goBack();await chip.waitFor();await p.goBack();await query.waitFor();assert.equal(await query.inputValue(),'dalat');
  await tip.waitFor();c.back='place to post to query';
 }else if(stories){
  const {getFirebaseAdmin}=await import('../services/api/lib/firebase-admin.mjs');
  const {auth,db}=getFirebaseAdmin();
  const {uid}=await auth.getUserByEmail(f.accounts[0]);
  const metadata=(await db.doc('beta2Media/demo-hoi-an-photo').get()).data();
  const operationId=crypto.randomUUID().replaceAll('-','').slice(0,20);
  const photoId='m1-story-photo';
  await db.doc('beta2Media/'+photoId).create({uid,scope:'post',bytes:metadata.bytes,sha256:metadata.sha256,targetId:operationId});
  const authRead=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();const headers={authorization:(await authRead).headers().authorization};
  const post=await p.request.post('/v1/stories',{headers,data:{operationId,photoId,caption:'Phố cổ Hội An lúc lên đèn'}});
  assert.equal(post.status(),200);
  const {id}=await post.json();
  const document=db.doc('beta2Stories/'+id);const story=(await document.get()).data();
  assert.equal(story.expiresAt-story.createdAt,86400000);
  await p.route('**/v1/stories*',async route=>{await wait(2000);await route.continue()});
  for(const width of [1440,390]){
    await p.setViewportSize({width,height:width>1000?900:844});
    await go('/community');await l('.tm-feed-entry').first().waitFor();
    const top=()=>l('.tm-feed-entry').first().evaluate(el=>el.getBoundingClientRect().top);
    const y=await top();await shot('waiting-'+width);
    await l('.tm-story-chip').first().waitFor();await wait(700);await shot('loaded-'+width);
    const shifted=await top()-y;
    const cls=await p.evaluate(()=>window.m0.filter(e=>e[0]==='layout-shift'&&!e[3]).reduce((a,e)=>a+e[2],0));
    console.log('story',width,shifted,cls);c[width]={shifted,cls,shifts:await p.evaluate(()=>window.m0.filter(e=>e[0]==='layout-shift'&&!e[3]))};
  }
  for(const entry of Object.values(c)){assert.equal(entry.shifted,0);assert.ok(entry.cls<=0.1)}
  await p.unroute('**/v1/stories*');
  // Shorten just the already verified 24-hour emulator fixture. Both clients
  // keep their original browser sessions, one holds a paused viewer open.
  const other=await browser.newPage({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',viewport:{width:390,height:844}});
  const logged=other.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await other.goto('/trips');await other.locator('[name=email]').fill(f.accounts[1]);await other.locator('[name=password]').fill(f.password);
  await other.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const viewerHeaders={authorization:(await logged).headers().authorization};
  const photoPath='/v1/stories/'+id+'/photo';
  const portraitHeaders={...viewerHeaders,accept:'image/webp;variant=story-portrait'};
  assert.equal((await other.request.get(photoPath,{headers:portraitHeaders})).status(),200);
  // Two distinct demo assets. A key press while a slide still owns focus
  // must leave the keyboard inside the viewer after the content changes.
  const dayId='m2-hoi-an-day',dayOp=crypto.randomUUID().replaceAll('-','').slice(0,20);
  const dayPhoto=await (await import('node:fs/promises')).readFile(new URL('../apps/web/public/assets/catalog/hoi-an.webp',import.meta.url));
  const {createHash}=await import('node:crypto');
  await db.doc('beta2Media/'+dayId).create({uid,scope:'post',bytes:dayPhoto.length,
    sha256:createHash('sha256').update(dayPhoto).digest('hex'),targetId:dayOp});
  const day=await p.request.post('/v1/stories',{headers,data:{operationId:dayOp,photoId:dayId,caption:'Dưới hàng đèn lồng xanh ở Hội An'}});
  assert.equal(day.status(),200);
  const storyDay=(await day.json()).id;
  await other.goto('/community');
  const chips=other.locator('.tm-story-chip'),dialog=other.locator('.tm-story-viewer');
  await chips.first().waitFor();
  assert.equal(await chips.count(),1);
  const first=chips.first();
  const slide=dialog.locator('.tm-story-frame');
  const image=slide.locator('img');
  const toggle=dialog.getByRole('button',{name:/^(Tạm dừng|Tiếp tục)$/});
  const step=async (key,label)=>{
    await other.keyboard.press(key);
    await slide.getByText(label,{exact:true}).waitFor();
    await other.waitForTimeout(320);
    return dialog.evaluate(n=>({focus:n.contains(document.activeElement),play:n.querySelector('.tm-story-meter span').style.getPropertyValue('--play'),
      ms:parseFloat(getComputedStyle(n.querySelector('.tm-story-frame img')).animationDuration)*1000}));
  };
  const earlierStory='Phố cổ Hội An lúc lên đèn',laterStory='Dưới hàng đèn lồng xanh ở Hội An';
  const slides=[];
  for(const reduce of [false,true]){
    await other.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'});
    await first.focus();await other.keyboard.press('Enter');
    await slide.getByText(earlierStory,{exact:true}).waitFor();
    if(!reduce)await toggle.click();
    await dialog.locator('.tm-story-next').focus();
    const forward=await step('Enter',laterStory);
    const backward=await step('ArrowLeft',earlierStory);
    const response=dialog.locator('input');
    await response.fill('Mình gặp ở đâu?');
    await other.keyboard.press('ArrowRight');
    assert(await slide.getByText(earlierStory,{exact:true}).isVisible());
    await response.blur();
    const box=await image.boundingBox();
    const swipe=async dist=>{
      const x=box.x+box.width*.55,y=box.y+box.height*.5;
      await other.mouse.move(x,y);await other.mouse.down();
      await other.mouse.move(x+dist,y,{steps:8});await other.mouse.up();
    };
    await swipe(-20);await other.waitForTimeout(270);
    assert(await slide.getByText(earlierStory,{exact:true}).isVisible());
    await swipe(-100);await slide.getByText(laterStory,{exact:true}).waitFor();
    await swipe(100);await slide.getByText(earlierStory,{exact:true}).waitFor();
    await other.waitForTimeout(330);
    const draft=await response.inputValue();
    await other.screenshot({path:out+(reduce?'reduced':'return')+'.png'});
    await other.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
    const restored=await first.evaluate(n=>document.activeElement===n);
    slides.push({reduce,forward,backward,restored,draft:draft==='Mình gặp ở đâu?'});
  }
  c.slides=slides;
  await p.reload();
  const ownChip=p.locator('[data-story-id="'+id+'"]');
  await ownChip.click();
  await p.locator('.tm-story-next').click();
  const own=p.locator('.tm-story-viewer');
  await own.getByText(laterStory,{exact:true}).waitFor();
  await own.getByRole('button',{name:'Tùy chọn tin'}).click();
  await own.getByRole('button',{name:'Xóa tin',exact:true}).click();
  const del='/v1/stories/'+storyDay;
  let attempts=0;
  await p.route('**'+del,route=>{
    if(route.request().method()==='DELETE' && ++attempts===1)
      return route.fulfill({status:503,json:{code:'authority-unavailable'}});
    return route.continue();
  });
  const retry=own.getByRole('button',{name:'Xác nhận xóa tin'});
  const verify=()=>p.waitForResponse(r=>new URL(r.url()).pathname===del+'/photo' && !!r.request().headers().accept?.includes('story-portrait'));
  const saved=verify();
  await retry.click();await own.getByRole('alert').waitFor();
  assert.equal((await saved).status(),200);
  assert(await own.getByText(greenLanterns,{exact:true}).isVisible());
  const withdrawn=verify();
  const cleanup=p.waitForResponse(r=>new URL(r.url()).pathname===del && r.request().method()==='DELETE');
  await retry.click();
  const cleanupStatus=(await cleanup).status(),reread=(await withdrawn).status();
  await p.getByText('Tin không còn hiển thị. Chưa xác nhận xóa tệp ảnh.',{exact:true}).waitFor({timeout:5000});
  assert.equal(await own.count(),0);assert.equal(await ownChip.count(),1);
  assert.equal(await p.locator('[data-story-id="'+storyDay+'"]').count(),0);
  await wait(300);await shot('withdrawn');
  const outsider=(await other.request.get(del+'/photo',{headers:viewerHeaders})).status();
  const slot=(await db.doc('beta2Media/'+dayId).get()).data();
  c.withdraw={attempts,firstRead:200,cleanupStatus,reread,other:outsider,retiring:slot.retiring,removed:!!slot.removedAt};
  assert.deepEqual(c.withdraw,{attempts:2,firstRead:200,cleanupStatus:503,reread:404,other:404,retiring:true,removed:false});
  await p.keyboard.press('Escape');
  await other.emulateMedia({reducedMotion:'no-preference'});
  await other.clock.setFixedTime(new Date(Date.now()-36*3600_000));
  const deadline=Date.now()+12000;
  await document.update({expiresAt:deadline});
  await Promise.all([p.reload(),other.goto('/community')]);
  await p.locator('.tm-story-chip').first().waitFor();
  await other.locator('.tm-story-chip').first().click({timeout:7000});
  const paused=other.locator('.tm-story-viewer');
  await paused.getByRole('button',{name:'Tạm dừng'}).click({timeout:5000});
  await paused.getByText('Phố cổ Hội An lúc lên đèn',{exact:true}).waitFor({timeout:5000});
  await other.screenshot({path:out+'paused.png'});
  assert.ok(await other.evaluate(()=>Date.now())<deadline-35*3600_000);
  await wait(Math.max(0,deadline-Date.now())+500);
  assert.equal(await paused.count(),0);
  assert.equal(await other.locator('.tm-story-chip').count(),0);
  assert.equal(await l('.tm-story-chip').count(),0);
  await other.screenshot({path:out+'after-expiry.png'});
  const portrait=(await other.request.get(photoPath,{headers:portraitHeaders})).status();
  assert.equal(portrait,404);
  assert.equal((await other.request.get(photoPath,{headers:viewerHeaders})).status(),404);
  const reply=await other.request.post('/v1/stories/'+id+'/reply',{headers:viewerHeaders,
    data:{operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),messageId:'expired-reply',text:'Lúc nào mình đi?'}});
  assert.ok([404,410].includes(reply.status()));
  c.pause={skewHours:-36,ttl:story.expiresAt-story.createdAt,thumbnailBefore:200,thumbnailAfter:portrait,reply:reply.status(),visibleAfter:0};
  await other.close();
  const after=await p.request.get('/v1/stories',{headers});assert.equal(after.status(),200);
  assert.ok(!(await after.json()).items.some(s=>s.id===id));
  const expired=await p.request.get('/v1/stories/'+id+'/photo',{headers});
  assert.equal(expired.status(),404);c.expired=expired.status();
  await p.reload();await wait(1300);assert.equal(await l('.tm-story-chip').count(),0);
  for(const slide of slides){
    assert(slide.restored && slide.draft);
    for(const step of [slide.forward,slide.backward]){
      assert(step.focus && step.play==='paused');
      assert(slide.reduce?step.ms<1:step.ms>=240 && step.ms<=320);
    }
  }
 }else if(review){
  await p.setViewportSize({width:1440,height:900});
  await go('/saved');await l('.tm-saved-collection-card').first().click();await wait(700);
  await p.getByRole('button',{name:/^Đổi tên bộ sưu tập/}).first().click();
  await l('dialog input').first().fill('Hội An cùng bạn bè · QA 26');
  await btn('Đổi tên bộ sưu tập').click();await p.getByText('Hội An cùng bạn bè · QA 26',{exact:true}).first().waitFor();
  await p.reload();await p.getByText('Hội An cùng bạn bè · QA 26',{exact:true}).first().waitFor();
  const item=l('.tm-library-item').first();await item.waitFor();const size=await l('.tm-library-item').count();
  await item.locator('summary').first().click();await item.getByRole('button',{name:'Bỏ lưu'}).click();
  await btn('Đã bỏ lưu · Hoàn tác').click();await wait(1000);await p.reload();await item.waitFor();
  assert.equal(await l('.tm-library-item').count(),size);await shot('saved');c.saved='rename + undo';console.log('library ok');
  const path='/trips/'+f.tripId+'/planner';await go(path);await btn('Xuất bản cẩm nang').click();
  const dialog=l('dialog[open]').last();
  await dialog.getByText('Chọn hoạt động để chia sẻ',{exact:false}).first().click();
  const picks=dialog.locator('details input[type=checkbox]');
  assert.ok(await picks.count()>=3);
  await picks.first().uncheck();
  const include=dialog.getByRole('checkbox',{name:/Thêm khoảng tổng/});
  assert.equal(await include.isChecked(),false);
  await dialog.locator('textarea[name=summary]').fill('Kinh nghiệm từ chuyến đi thử');
  await dialog.locator('textarea[name=tips]').fill('Chọn giờ vắng người');
  await btn('Xem trước').click();await wait(900);await shot('preview-private');
  assert.doesNotMatch(await dialog.innerText(),/Tản bộ quanh hồ Xuân Hương/);
  await btn('Sửa nội dung').click();await include.check();await btn('Xem trước').click();
  await wait(900);await shot('preview-cost');assert.doesNotMatch(await dialog.innerText(),/Tản bộ quanh hồ Xuân Hương/);
  const publication=p.waitForRequest(r=>r.method()==='POST' && r.url().endsWith('/share/guide'));
  await btn('Đăng cho thành viên').click();const input=(await publication).postDataJSON();
  c.publication={mask:input.selection,band:input.confirmCost};assert.ok(input.confirmCost);
  await p.waitForURL('**/guides/*');await wait(1200);await shot('published');
  assert.doesNotMatch(await l('main').innerText(),/Tản bộ quanh hồ Xuân Hương/);console.log('guide ok');
  await go(path);
  await p.getByLabel('Quản lý chuyến đi',{exact:true}).first().click();
  await p.getByRole('button',{name:/^Sửa ngày đi/}).click();
  const start=await dialog.locator('input[name=start]').inputValue();
  await dialog.locator('input[name=end]').fill(start);
  assert.equal(await btn('Áp dụng').isDisabled(),true);
  await dialog.locator('select').last().selectOption('ideas');await shot('shorten');
  await btn('Áp dụng').click();await dialog.waitFor({state:'hidden'});await go(path);
  await l('.tm-plan-ideas-trigger').first().click();await wait(500);
  assert.match(await l('.tm-plan-ideas').first().innerText(),/Ngắm Vịnh Hạ Long/);c.calendar='overflow moved to ideas';await shot('shortened');
  console.log('calendar ok');
 }else if(deep){
  const read = p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();const authorized=await read;
  const headers={authorization:authorized.headers().authorization};
  for(let i=0;i<46;i++){
    const response=await p.request.post('/v1/community',{headers,data:{
      operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),kind:'status',visibility:'public',
      body:'Bài kiểm thử '+i+' · Đà Lạt, chuyến đi cuối tuần và những con dốc quanh Hồ Xuân Hương',
      placeIds:['da-lat'],mediaIds:[],guideId:null}});
    assert.equal(response.status(),200);
  }
  console.log('46 synthetic posts');
  for(const width of [1440,390]){
    await p.setViewportSize({width,height:width>1000?900:844});await go('/explore');
    await l('#explore-filters button').filter({hasText:'Bài viết'}).click();
    const more=btn('Tìm thêm bài viết');
    for(let i=0;i<2;i++){await more.click();await wait(850)}
    const rows=l('.tm-moment[data-kind=post]');
    assert.ok(await rows.count()>40);
    const row=rows.nth(41);
    await row.scrollIntoViewIfNeeded();await wait(900);
    const measure=()=>row.evaluate(el=>[el.dataset.feedId,Math.round(el.getBoundingClientRect().y)]);
    const initial=await measure();await shot('before-'+width);
    await row.locator('a').first().click();
    await p.waitForURL(url=>url.searchParams.get('post')===initial[0]);
    await l('.tm-place-story').waitFor();await wait(800);await p.goBack();
    await p.waitForURL('**/explore');await wait(1700);await shot('back-'+width);
    const after=await measure();c['back-'+width]={same:initial[0]===after[0],delta:after[1]-initial[1]};
    assert.equal(initial[0],after[0]);assert.ok(Math.abs(after[1]-initial[1])<8,'scroll delta '+(after[1]-initial[1]));
    console.log('back',width,c['back-'+width]);
  }
 }else if(flow){
  const film=process.argv.includes('--record-journey');
  const pauseForReview=async(ms=950)=>{if(film)await wait(ms);};
  const startClip=async name=>{
    if(!film)return;
    assert.equal(new URL(p.url()).origin,baseURL);
    assert.equal(await p.locator('input[type=password]').count(),0);
    const size=p.viewportSize();
    await p.screencast.start({path:out+name+'.webm',size,quality:90});
    await p.screencast.showActions({duration:480,style:{
      title:'display:none!important',
      point:'width:16px;height:16px;border-radius:50%;background:#b53110aa;border:2px solid white;box-shadow:0 0 0 1px #512016',
    }});
    (c.clips??=[]).push({name,...size});
    await pauseForReview(1250);
  };
  const endClip=async()=>{
    if(!film)return;
    await pauseForReview(1500);
    await p.screencast.hideActions();
    await p.screencast.stop();
  };
  await p.setViewportSize({width:1440,height:900});
  await p.clock.setFixedTime(new Date('2026-12-21T12:00:00+07:00'));
  await go('/trips/new');await l('[name=destination]').fill('Đà Lạt');await btn('Cuối tuần này').click();
  c.dates=await l('.tm-travel-dates').innerText();await l('.tm-create-submit').click();await p.waitForURL('**/planner');
  myTrip=new URL(p.url()).pathname;await go(myTrip);
  const id=myTrip.split('/')[2], form='.tm-activity-note ';
  console.log('create',c.dates);
  await l('.tm-add-day-stop:visible').first().click();await l(form+'.tm-writing-title input').fill('Ăn sáng');
  await l(form+'input[type=time]').fill('08:15');await btn('Thêm vào lịch').click();await l(form.trim()).waitFor({state:'hidden'});
  await go('/explore');
  const saveButtons=l('.tm-moment-actions .tm-save-action');
  for(const kind of ['place','guide','post']){
    const card=l('.tm-moment[data-kind='+kind+']').first();
    const button=card.locator('button.tm-save-action').first();
    await button.scrollIntoViewIfNeeded();await card.locator('button.tm-save-action[aria-disabled=false]').first().waitFor();
    const prior=await button.getAttribute('aria-pressed');
    await button.click();
    await card.locator('button.tm-save-action[aria-pressed="'+(prior==='false')+'"][aria-disabled=false]').waitFor();
    await button.click();await card.locator('button.tm-save-action[aria-pressed="'+prior+'"][aria-disabled=false]').waitFor();
    c['save-'+kind]='toggled twice';
  }
  assert.ok(await saveButtons.count());
  const photo=l('.tm-moment[data-kind=post] a').first();
  const target=await photo.getAttribute('href');
  assert.match(target,/^\/(places\/[^?]+|explore\/read)\?post=/);
  await photo.click();await p.waitForURL('**'+target);await l('.tm-place-story').waitFor();await wait(800);await shot('post');await p.goBack();
  await p.waitForURL('**/explore');await wait(800);
  const lake=l('.tm-moment[data-kind=place]').filter({hasText:'Hồ Xuân Hương'}).first();
  for(const q of ['da lat','Đà Lạt','dalat']){
    await l('.tm-explore-search input').fill(q);await wait(600);await lake.waitFor();
    c[q]=await l('.tm-moment[data-kind=place]').count();assert.equal(c[q],4);
    for(const name of ['Ga Đà Lạt','Dalat Palace Heritage Hotel','Đồi chè Cầu Đất']) assert.equal(await l('.tm-moment[data-kind=place]').filter({hasText:name}).count(),1);
  }
  console.log('search ok');await shot('lake-search');
  await l('.tm-filter-toggle').click();await l('#explore-filters button').filter({hasText:'Ẩm thực'}).click();
  await p.getByText('Chưa tìm thấy địa điểm phù hợp.',{exact:true}).waitFor();await shot('empty');
  await btn('Bỏ lọc · Ẩm thực').click();await lake.waitFor();
  await btn('Xem bản đồ').click();await l('.tm-atlas').first().waitFor();await shot('map');await btn('Ẩn bản đồ').click();
  const tip=l('.tm-moment[data-kind=post] a').filter({hasText:'Đà Lạt sáng sớm'}).first();
  assert.match(await tip.locator('..').innerText(),/An Phạm/);
  if(film){await tip.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await wait(500);}
  await startClip('01-idea');
  await tip.click();await p.waitForURL('**/places/da-lat?post=*');
  await l('.tm-place-story').getByText(/Đà Lạt sáng sớm/).first().waitFor();
  assert.match(await l('.tm-place-story').innerText(),/An Phạm/);
  const placeChip=l('.tm-story-place a[href="/places/da-lat"]').first();
  await placeChip.waitFor();await wait();await shot('tip');await pauseForReview();
  await placeChip.click();await p.waitForURL('**/places/da-lat');await btn('Thêm vào chuyến đi').waitFor();
  assert.match(await l('main').innerText(),/Hồ Xuân Hương/);c.fromPost='An Phạm → Hồ Xuân Hương';await wait();await shot('place');await pauseForReview();
  await btn('Thêm vào chuyến đi').click();const dialog=l('dialog[open]').last();
  await dialog.locator('select').first().selectOption(id);
  await dialog.locator('input[type=date]').fill('2026-12-28');await shot('outside');await pauseForReview();
  assert.match(await dialog.innerText(),/Chọn ngày trong chuyến đi/);
  await dialog.locator('input[type=date]').fill('2026-12-26');await dialog.locator('input[type=time]').fill('08:00');
  await btn('Vẫn lưu lịch trùng').waitFor();await shot('add-clash');await pauseForReview();
  await dialog.locator('input[type=time]').fill('');await dialog.locator('input[type=date]').fill('');
  await pauseForReview(850);await btn('Lưu vào ý tưởng').click();await p.waitForURL('**/planner?ideas=1*');await wait(800);await shot('ideas');
  console.log('ideas saved');await endClip();await startClip('02-schedule');
  const idea=l('.tm-plan-ideas .tm-plan-row').filter({hasText:'Hồ Xuân Hương'}).first();await idea.click();
  await l(form+'.tm-slot-date').click();await l(form+'input[type=date]').fill('2026-12-26');await l(form+'.tm-slot-date').click();
  await l(form+'input[type=time]').fill('08:00');
  const warning=l(form+'.tm-overlap');c.overlap=await warning.innerText();
  assert.match(c.overlap,/45 phút/);
  await shot('draft');await pauseForReview();await btn('Vẫn lưu lịch trùng').click();await l(form.trim()).waitFor({state:'hidden'});
  await go(myTrip);await l('.tm-overlap').filter({hasText:'45 phút'}).first().waitFor();await shot('clash-reload');await pauseForReview();
  await l('.tm-plan-node').filter({hasText:'Ăn sáng'}).first().getByText('Ăn sáng',{exact:true}).first().click();
  c.breakfast=await warning.innerText();
  assert.match(c.breakfast,/45 phút/);assert.match(c.breakfast,/09:00/);assert.match(c.breakfast,/09:15/);await shot('breakfast-options');await pauseForReview();
  await warning.locator('button').filter({hasText:'09:15'}).click();await pauseForReview();await btn('Lưu thay đổi').click();
  await l(form.trim()).waitFor({state:'hidden'});await go(myTrip);c.edited=await l('.tm-plan-node').allInnerTexts();
  assert.match(c.edited.join(' '),/09:15/);assert.equal(await l('.tm-overlap').count(),0);await shot('edited');console.log('schedule ok');await endClip();
  await go('/today');await l('.tm-today-header summary').first().click();await l('.tm-today-option').filter({hasText:/^Đà LạtTrưởng chuyến/}).first().click();await wait(800);
  await p.reload();await wait(1200);c.future=await l('.tm-today-header').innerText();assert.match(c.future,/Đà Lạt/);
  await p.clock.setFixedTime(new Date('2026-12-26T07:40:00+07:00'));
  await go('/today');await wait(700);c.today=await l('main').innerText();assert.match(c.today,/Đà Lạt/);assert.match(c.today,/Hồ Xuân Hương/);
  for(const width of [1440,1280,768,390,350]){await p.setViewportSize({width,height:width>1000?900:844});await wait();await shot('today-'+width);}
  await startClip('03-today');
  await l('.tm-today-history summary').click();await pauseForReview(2150);assert.match(await l('.tm-today-history').innerText(),/08:15.*09:15/);
  await l('.tm-today-history summary').click();
  const directions=await p.getByRole('link',{name:'Chỉ đường',exact:true}).getAttribute('href');
  assert.ok(directions.includes('11.9418694') && directions.includes('108.4466611'));
  c.directions='Hồ Xuân Hương';await btn('Đã ghé').click();await btn('Hoàn tác').waitFor();
  await shot('checked-in');await pauseForReview();
  await btn('Hoàn tác').click();await wait(600);await p.reload();await wait(1300);
  assert.match(await l('#today-stop').innerText(),/Hồ Xuân Hương/);c.undo=true;await endClip();
  console.log('today ok');
  await go(myTrip.replace('/planner','/expenses'));await btn('Ghi nhanh chi phí').click();
  const field=l('[name=vnd-display]');c.money={};
  for(const v of ['','-1','0','12,5','125.000']){
    await field.fill(v);c.money[v]=await field.evaluate(i=>[i.value,i.validity.valid,i.validationMessage,i.form.elements.amount.value]);
    assert.equal(c.money[v][1],v==='125.000');if(v!=='125.000')assert.match(c.money[v][2],/Nhập số nguyên/);
  }
  const priv=l('.tm-expense-private input');if(!await priv.isVisible())await l('.tm-expense-sheet details summary').first().click();await priv.check();
  await btn('Lưu khoản chi').click();await wait(800);await go(myTrip.replace('/planner','/expenses'));await btn('Chỉ mình tôi').click();
  await wait();c.private=await l('.tm-expense-row').allInnerTexts();assert.match(c.private.join(' '),/125[.,]000/);await shot('private');
  console.log('expenses ok');
  const second=await browser.newPage({baseURL,ignoreHTTPSErrors:true,viewport:{width:390,height:844},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
  second.setDefaultTimeout(12000);
  await second.goto('/today');await second.locator('[name=email]').fill(f.accounts[1]);await second.locator('[name=password]').fill(f.password);
  await second.getByRole('button',{name:'Đăng nhập',exact:true}).click();await second.waitForURL('**/today');await second.waitForSelector('.tm-today-header');
  const response=second.waitForResponse(r=>r.url().endsWith('/v1/trips/'+id));
  await second.goto(myTrip);assert.ok([403,404].includes((await response).status()));await second.waitForTimeout(1800);
  assert.doesNotMatch(await second.locator('main').innerText(),/Ăn sáng|125[.,]000/);
  c.separateBrowser='second account did not see this plan';await second.close();
 }else for(const width of [1440,1280,768,390,350]){
  await p.setViewportSize({width,height:width>=1000?900:844});
  for(const pass of (width===1440 || width===390 ? ['cold','warm'] : ['cold'])) for(const path of ['explore','community']){
   const cold=pass==='cold';
   await cdp.send('Network.setCacheDisabled',{cacheDisabled:cold});
   if(!cold && path==='community')await p.route('**/v1/stories*',async r=>{await wait(1300);await r.continue()});
   await go('/'+path);await wait(1200);if(cold)await shot(path+'-'+width);
   await p.unroute('**/v1/stories*');
   const metric=await p.evaluate(()=>({shifts:window.m0.filter(e=>e[0]==='layout-shift'&&!e[3]),cls:window.m0.filter(e=>e[0]==='layout-shift'&&!e[3]).reduce((a,e)=>a+e[2],0),
     overflow:document.documentElement.scrollWidth-innerWidth,images:[...document.images].filter(x=>x.naturalWidth>0).length}));
   data.metrics.push({width,path,pass,...metric});console.log(width,path,pass,metric.cls,metric.overflow);
   if(cold && (width===1440 || width===390)){
    await btn('Tạo').click();await shot('menu-'+path+'-'+width);await p.keyboard.press('Escape');await wait(300);
    if(!before)assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Tạo');
   }
  }
 }
 if(!pinsCase && !pilotCase && !previewCase && !a11yCase && !directoryCase && !usageCase && !handoffCase && !manualplanCase && !constraintsCase && !routecheckCase && !weekendCase && !phasesCase && !offlineCase && !rankingCase && !offersCase && !questionsCase && !footprintsCase && !recapCase && !consentCase && !maplinkCase && !remixCase && !togetherCase && !prepCase && !mineCase && !nearCase && !depositCase && !limitsCase && !fundCase && !splitCase && !ideasCase && !roundsCase && !financeCase && !liveCase && !frameCase && !skipCase && !townsCase && !shelfCase && !starterCase && !filmCase && !priorityCase && !pinCase && !totalsCase && !readerCase && !yearCase && !navCase && !midnightCase && !exportCase && !ledgerCase && !clashCase && !editCase && !hideCase && !arrangeCase && !calendarCase && !lockCase && !withdrawal && !albumCase && !membersCase && !accountCase && !profileCase && !inboxCase && !purposeCase && !guidesCase && !saved && !facts && !filters && !community && !access && !faults && !before && !flow && !deep && !review && !stories){
  for(const item of data.metrics){assert.equal(item.overflow,0);assert.ok(item.cls<=0.1)}
  await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  for(const width of [390,1440]){
   await p.setViewportSize({width,height:width>1000?900:844});
   await go('/explore');await wait(1000);await shot('dark-'+width);
  }
 }
} catch(error){
 const summary=accountCase?String(error.stack).split('\n').filter(line=>line.includes('check-m1.mjs:') || line.includes('check-m5-deletion.mjs:')).join(' ').slice(0,240):error.message.slice(0,350);
 data.errors.push(summary);console.error(summary);
 if(!accountCase && !previewCase)await shot('failure');
}
finally{await writeFile(out+'result.json',JSON.stringify(data,null,2));await browser.close();await web.close();process.exit(data.errors.length?1:0)}
