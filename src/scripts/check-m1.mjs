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
const baseURL='https://127.0.0.1:4173',out='.local/m1/'+(guidesCase?'guides':saved?'saved':facts?'facts':filters?'filters':community?'community':access?'access':faults?'faults':stories?'stories':shell?'shell':review?'review':deep?'deep':flow?'journey':before?'before':'after')+'/';
const pfx=Buffer.from(process.env.TRIPMATE_REVIEW_PFX,'base64');
delete process.env.TRIPMATE_REVIEW_PFX;
await mkdir(out,{recursive:true});
Object.assign(process.env,{HOST:'127.0.0.1',PORT:'8787',TRIPMATE_UX_TEN:'1',TRIPMATE_STORIES_ENABLED:'true',TRIPMATE_PUBLIC_BROWSING:'true',TRIPMATE_AUTH_ORIGINS:'http://127.0.0.1:4173',VITE_API_BASE_URL:'',VITE_FIREBASE_PROJECT_ID:process.env.GCLOUD_PROJECT,VITE_FIREBASE_AUTH_EMULATOR_URL:'same-origin', VITE_FIREBASE_API_KEY:'local-emulator',VITE_FIREBASE_APP_ID:'demo-local',VITE_FIREBASE_AUTH_DOMAIN:'127.0.0.1'});
const seed=execFileSync(process.execPath,['--experimental-strip-types','scripts/seed-beta2-demo.mjs'],{encoding:'utf8'});
const f=JSON.parse(seed.slice(seed.indexOf('{')));
const root=before?process.env.TRIPMATE_REVIEW_BASE+'/apps/web':'apps/web';
const config={root,mode:'device-review',envDir:false,logLevel:'error',build:{outDir:'../../.local/m1-build'}};
if(!process.argv.includes('--reuse'))await build(config);
const web=await preview({...config,preview:{host:'127.0.0.1',port:4173,strictPort:true,cors:false,
 https:{pfx,passphrase:'',ALPNProtocols:['http/1.1']},proxy:{
 '^/v1/':{target:'http://127.0.0.1:8787',headers:{origin:'http://127.0.0.1:4173'}},
 '^/(identitytoolkit|securetoken)[.]googleapis[.]com/v1/':'http://127.0.0.1:19829',
 }}}); if(flow)process.env.TRIPMATE_DEMO_VISIT_AT='2026-12-26T07:40:00+07:00';
await import('./serve-beta2-demo-api.mjs');
if(shell){
  process.env.TRIPMATE_TEST_WEB_URL=baseURL;
  try{await import('./check-web-shell.mjs');}
  catch(e){console.error(e.message.slice(0,400));process.exitCode=1;}
  finally{await web.close();process.exit(process.exitCode??0);}
}
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
const data={version:browser.version(),metrics:[],checks:{},errors:[]},c=data.checks;
const p=await browser.newPage({baseURL,ignoreHTTPSErrors:true,viewport:{width:1528,height:694},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',colorScheme:'light'});
p.setDefaultTimeout(15000);
await p.addInitScript(()=>{window.m0=[]; for(const type of ['layout-shift','largest-contentful-paint','longtask'])new PerformanceObserver(s=>s.getEntries().forEach(e=>window.m0.push([type,Math.round(e.startTime),e.value??Math.round(e.duration),!!e.hadRecentInput,e.sources?.map(s=>[s.node?.className?.toString()?.slice(0,50),s.previousRect.y,s.currentRect.y])]))).observe({type,buffered:true})});
p.on('pageerror',e=>data.errors.push(e.name));
const l=s=>p.locator(s),btn=s=>p.getByRole('button',{name:s,exact:true}).first(),wait=(n=550)=>p.waitForTimeout(n),shot=async s=>{await wait(220);await p.screenshot({path:out+s+'.png'})},go=async path=>{await p.goto(path);await l('.tm-shell').waitFor();await wait(900)};
const cdp=await p.context().newCDPSession(p);await cdp.send('Network.enable');
let myTrip;
try{
 await p.goto('/trips');await l('[name=email]').fill(f.accounts[0]);await l('[name=password]').fill(f.password);await btn('Đăng nhập').click();await p.waitForURL('**/trips');await wait(1000);
 if(guidesCase){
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
  await save('dinh-doc-lap',false);
  const apply=()=>p.waitForResponse(r=>r.url().endsWith(path+'/apply') && r.request().method()==='POST');
  const refused=apply();await submit.click();assert.equal((await refused).status(),403);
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
  c.merge={chosen:4,existing:1,removedElsewhere:1,stale:403,confirmed:200,replay:200,added:2,afterUnsave:2};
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
  assert.equal(await l('.tm-local-places').count(),0);
  c.pending=await positions();await shot('waiting');
  release();await l('.tm-place-insight').waitFor();await wait();
  c.ready=await positions();assert.deepEqual(c.ready,c.pending);await shot('ready');
  await notes.locator('summary').click();await notes.scrollIntoViewIfNeeded();await checkFit();
  assert.equal(await notes.locator('a').count(),3);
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
  await btn('Bỏ lọc · Đi tự túc').click();await places.first().waitFor();assert.equal(await places.count(),1);
  await select('Cẩm nang');await guides.first().waitFor();const budget=l('.tm-guide-budget select');
  await budget.selectOption('2000000');await wait();assert.equal(await guides.count(),0);
  await shot('under');await budget.selectOption('5000000');await wait();assert.equal(await guides.count(),1);
  const price=guides.locator('p span[title]');
  assert.match(await price.innerText(),/₫\/chuyến/);
  assert.ok(await price.evaluate(el=>el.getBoundingClientRect().bottom<innerHeight-72));
  c.openCatalogRequests=catalogs.slice(initial).filter(search=>!search).length;
  assert.equal(c.openCatalogRequests,0);
  await shot('within');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await guides.first().locator('a').click();await p.waitForURL('**/guides/*');await wait(700);await p.goBack();
  await budget.waitFor();assert.equal(await budget.inputValue(),'5000000');
  await btn('Xóa mọi bộ lọc').click();await places.first().waitFor();
  assert.equal((await query.inputValue()).trim(),'ĐÀ    LẠT');assert.equal(await bar.locator('[aria-pressed=true]').first().innerText(),'Tất cả');
  await query.fill('Hà Nội');await wait(260);await query.fill('dalat');await wait(1000);
  assert.equal(await places.count(),1);assert.match(await places.first().innerText(),/Hồ Xuân Hương/);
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
      ['Viết cẩm nang','select[name=visibility]'],['Tạo chuyến đi mới','[name=destination]']]){
    await btn('Tạo').focus();await p.keyboard.press('Enter');await menu.waitFor();
    await p.keyboard.press('End');assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Viết cẩm nang');
    await menu.getByRole('link',{name:label,exact:true}).click();await l(target).first().waitFor();
    assert.equal(await menu.count(),0);
    if(label==='Tạo chuyến đi mới')break;
    await p.goBack();await menu.waitFor({state:'hidden'});await wait();
  }
  c.menu=true;console.log('tabs + menu');
  await l('[name=destination]').fill('Hội An');await btn('Cuối tuần tới').click();
  await l('.tm-create-submit').click();await p.waitForURL('**/planner');
  const id=new URL(p.url()).pathname.split('/')[2];
  await p.setViewportSize({width:1280,height:900});await go('/explore');
  await l('.tm-moment[data-kind=post] a').first().click();await p.waitForURL('**/posts/*');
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
  const original=await other.request.get('/v1/trips/'+id,{headers:{authorization:(await request).headers().authorization}});
  assert.ok([403,404].includes(original.status()));
  const replyId=crypto.randomUUID().replaceAll('-','').slice(0,20);
  const headers={authorization:(await request).headers().authorization};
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
  await go('/community');await btn('Tạo Story').click();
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
  const result=await owner.request.put('/v1/trips/'+f.tripId+'/members/'+uid,{headers,data:{role:null}});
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
  const guidePath='**/v1/guides*',placePhoto='**/assets/catalog/da-lat.webp',baseMap='**/assets/catalog/vn-map.json';
  for(const route of [guidePath,placePhoto,baseMap])await p.route(route,unavailable);
  await go('/explore');
  const query=l('.tm-explore-search input');
  await query.fill('dalat');await wait(850);
  const lake=l('.tm-moment[data-kind=place]').filter({hasText:'Hồ Xuân Hương'});
  await lake.locator('[data-text=true]').waitFor();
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
  await tip.click();const chip=l('dialog[open] a[href="/places/da-lat"]').first();await chip.waitFor();await shot('tip');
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
    await row.locator('a').click();await p.waitForURL('**/posts/*');await wait(800);await p.goBack();
    await p.waitForURL('**/explore');await wait(1700);await shot('back-'+width);
    const after=await measure();c['back-'+width]={same:initial[0]===after[0],delta:after[1]-initial[1]};
    assert.equal(initial[0],after[0]);assert.ok(Math.abs(after[1]-initial[1])<8,'scroll delta '+(after[1]-initial[1]));
    console.log('back',width,c['back-'+width]);
  }
 }else if(flow){
  await p.setViewportSize({width:1440,height:900});
  await p.clock.setFixedTime(new Date('2026-12-21T12:00:00+07:00'));
  await go('/trips/new');await l('[name=destination]').fill('Đà Lạt');await btn('Cuối tuần tới').click();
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
  await photo.click();await p.waitForURL('**/posts/*');await wait(800);await shot('post');await p.goBack();
  await p.waitForURL('**/explore');await wait(800);
  const lake=l('.tm-moment[data-kind=place]').filter({hasText:'Hồ Xuân Hương'}).first();
  for(const q of ['da lat','Đà Lạt','dalat']){
    await l('.tm-explore-search input').fill(q);await wait(600);await lake.waitFor();
    c[q]=await l('.tm-moment[data-kind=place]').count();assert.equal(c[q],1);
  }
  console.log('search ok');await shot('lake-search');
  await l('.tm-filter-toggle').click();await l('#explore-filters button').filter({hasText:'Ẩm thực'}).click();
  await p.getByText('Chưa tìm thấy địa điểm phù hợp.',{exact:true}).waitFor();await shot('empty');
  await btn('Bỏ lọc · Ẩm thực').click();await lake.waitFor();
  await btn('Xem bản đồ').click();await l('.tm-atlas').first().waitFor();await shot('map');await btn('Ẩn bản đồ').click();
  const tip=l('.tm-moment[data-kind=post] a').filter({hasText:'Đà Lạt sáng sớm'}).first();
  assert.match(await tip.innerText(),/An Phạm/);await tip.click();await p.waitForURL('**/posts/*');
  const placeChip=l('dialog[open] a[href="/places/da-lat"]').first();
  await placeChip.waitFor();await wait();await shot('tip');
  await placeChip.click();await p.waitForURL('**/places/da-lat');await btn('Thêm vào chuyến đi').waitFor();
  assert.match(await l('main').innerText(),/Hồ Xuân Hương/);c.fromPost='An Phạm → Hồ Xuân Hương';await wait();await shot('place');
  await btn('Thêm vào chuyến đi').click();const dialog=l('dialog[open]').last();
  await dialog.locator('select').first().selectOption(id);
  await dialog.locator('input[type=date]').fill('2026-12-28');await shot('outside');
  assert.match(await dialog.innerText(),/Chọn ngày trong chuyến đi/);
  await dialog.locator('input[type=date]').fill('2026-12-26');await dialog.locator('input[type=time]').fill('08:00');
  await btn('Vẫn lưu lịch trùng').waitFor();await shot('add-clash');
  await dialog.locator('input[type=time]').fill('');await dialog.locator('input[type=date]').fill('');
  await btn('Lưu vào ý tưởng').click();await p.waitForURL('**/planner?ideas=1*');await wait(800);await shot('ideas');
  console.log('ideas saved');
  const idea=l('.tm-plan-ideas .tm-plan-row').filter({hasText:'Hồ Xuân Hương'}).first();await idea.click();
  await l(form+'.tm-slot-date').click();await l(form+'input[type=date]').fill('2026-12-26');await l(form+'.tm-slot-date').click();
  await l(form+'input[type=time]').fill('08:00');
  const warning=l(form+'.tm-overlap');c.overlap=await warning.innerText();
  assert.match(c.overlap,/45 phút/);
  await shot('draft');await btn('Vẫn lưu lịch trùng').click();await l(form.trim()).waitFor({state:'hidden'});
  await go(myTrip);await l('.tm-overlap').filter({hasText:'45 phút'}).first().waitFor();await shot('clash-reload');
  await l('.tm-plan-node').filter({hasText:'Ăn sáng'}).first().getByText('Ăn sáng',{exact:true}).first().click();
  c.breakfast=await warning.innerText();
  assert.match(c.breakfast,/45 phút/);assert.match(c.breakfast,/09:00/);assert.match(c.breakfast,/09:15/);await shot('breakfast-options');
  await warning.locator('button').filter({hasText:'09:15'}).click();await btn('Lưu thay đổi').click();
  await l(form.trim()).waitFor({state:'hidden'});await go(myTrip);c.edited=await l('.tm-plan-node').allInnerTexts();
  assert.match(c.edited.join(' '),/09:15/);assert.equal(await l('.tm-overlap').count(),0);await shot('edited');console.log('schedule ok');
  await go('/today');await l('.tm-today-header summary').first().click();await l('.tm-today-option').filter({hasText:/^Đà LạtTrưởng chuyến/}).first().click();await wait(800);
  await p.reload();await wait(1200);c.future=await l('.tm-today-header').innerText();assert.match(c.future,/Đà Lạt/);
  await p.clock.setFixedTime(new Date('2026-12-26T07:40:00+07:00'));
  await go('/today');await wait(700);c.today=await l('main').innerText();assert.match(c.today,/Đà Lạt/);assert.match(c.today,/Hồ Xuân Hương/);
  for(const width of [1440,1280,768,390,350]){await p.setViewportSize({width,height:width>1000?900:844});await wait();await shot('today-'+width);}
  await l('.tm-today-history summary').click();assert.match(await l('.tm-today-history').innerText(),/08:15.*09:15/);
  await l('.tm-today-history summary').click();
  const directions=await p.getByRole('link',{name:'Chỉ đường',exact:true}).getAttribute('href');
  assert.ok(directions.includes('11.9418694') && directions.includes('108.4466611'));
  c.directions='Hồ Xuân Hương';await btn('Đã ghé').click();await btn('Hoàn tác').waitFor();
  await shot('checked-in');
  await btn('Hoàn tác').click();await wait(600);await p.reload();await wait(1300);
  assert.match(await l('#today-stop').innerText(),/Hồ Xuân Hương/);c.undo=true;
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
 if(!guidesCase && !saved && !facts && !filters && !community && !access && !faults && !before && !flow && !deep && !review && !stories){
  for(const item of data.metrics){assert.equal(item.overflow,0);assert.ok(item.cls<=0.1)}
  await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  for(const width of [390,1440]){
   await p.setViewportSize({width,height:width>1000?900:844});
   await go('/explore');await wait(1000);await shot('dark-'+width);
  }
 }
} catch(error){data.errors.push(error.message.slice(0,300));console.error(error.message.slice(0,350));await shot('failure');}
finally{await writeFile(out+'result.json',JSON.stringify(data,null,2));await browser.close();await web.close();process.exit(data.errors.length?1:0)}
