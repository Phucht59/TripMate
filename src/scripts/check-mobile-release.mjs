// Run only via firebase emulators:exec with a fresh local demo project.
// Credentials stay in memory. Screenshots contain only the synthetic fixture.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { chromium, webkit } from 'playwright-core';
import { createServer } from 'vite';

const baseURL = 'http://127.0.0.1:4173';
const dir = '.local/ux27/' + (process.argv.includes('--before') ? 'before/' : process.argv.includes('--webkit') ? 'webkit/' : 'after/');
assert.equal(process.env.GCLOUD_PROJECT, 'demo-tripmate-foundation');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:19829');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:19830');
assert.equal(process.env.TRIPMATE_RUN_KIND, 'canonical-ephemeral');
Object.assign(process.env, {
  HOST: '127.0.0.1', PORT: '8787', TRIPMATE_UX_TEN: '1', TRIPMATE_PUBLIC_BROWSING: 'true',
  TRIPMATE_AUTH_ORIGINS: baseURL, VITE_API_BASE_URL: '', VITE_FIREBASE_PROJECT_ID: process.env.GCLOUD_PROJECT,
  VITE_FIREBASE_AUTH_EMULATOR_URL: 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST,
});
await mkdir(dir, { recursive: true });
const seed = execFileSync(process.execPath, ['--experimental-strip-types', 'scripts/seed-beta2-demo.mjs'], { encoding: 'utf8' });
const f = JSON.parse(seed.slice(seed.indexOf('{')));
assert.equal(f.accounts.length, 10);
const trip = '/trips/' + f.tripId + '/';
const web = await createServer({ root: 'apps/web', server: { host: '127.0.0.1', port: 4173, strictPort: true, hmr: false } });
const browser = process.argv.includes('--webkit') ? await webkit.launch() : await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];

async function session(actor, width = 390) {
  const p = await browser.newPage({
    baseURL, viewport: { width, height: width === 320 ? 700 : 900 },
    locale: 'vi-VN', reducedMotion: 'reduce', colorScheme: actor === 4 ? 'dark' : 'light',
  });
  p.setDefaultTimeout(15000);
  let navigating = false;
  p.on('pageerror', e => {
    // On hard navigation the Windows WebKit port reports the abandoned
    // long-lived emulator stream as a page error. Count this separately,
    // never ignore an in-page failure or a rejection from another host.
    const path=e.message.split('?')[0];
    if (navigating && process.argv.includes('--webkit') && e.name==='Fetch API cannot load http' &&
        path==='/127.0.0.1:19830/google.firestore.v1.Firestore/Listen/channel') {
      console.warn('WebKit interrupted the emulator listener during hard navigation');
    } else errors.push([e.name,path]);
  });
  // Do not proxy loopback requests (including the Firestore streaming listener)
  // or local object URLs. Reject network traffic outside this fixture.
  await p.route(url=>/^https?:$/.test(url.protocol) && !['127.0.0.1','localhost'].includes(url.hostname),r=>r.abort());
  const l = selector => p.locator(selector);
  const b = name => p.getByRole('button', { name, exact: true }).first();
  const go = async path => {
    navigating=true;
    try {await p.goto(path)} finally {navigating=false}
    await l('.tm-shell').waitFor();
  };
  const shot = async name => {
    await p.screenshot({ path: dir + name + '.png' });
    assert(await l('main').evaluate(el => el.getBoundingClientRect().top < 120), name);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
  };
  // Enter through a protected route so signing in returns to the trip list.
  // The first feed visit must use the controlled photo fixture.
  await p.goto('/trips');
  await l('[name=email]').fill(f.accounts[actor - 1]);
  await l('[name=password]').fill(f.password);
  await b('Đăng nhập').click();
  await p.waitForURL('**/trips');
  await l('.tm-shell').waitFor();
  return { p, go, l, b, shot };
}

async function check(){
 const {p,l,go,shot,b}=await session(1);
 const before=process.argv.includes('--before');
 const state=async name=>{
   await p.evaluate(async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))});
   await shot(name);
   const nav=await l('.tm-mobile-bottom nav > *').evaluateAll(items=>items.map(el=>{
     const r=el.getBoundingClientRect();return Math.round(r.x+r.width/2)
   }));
   console.log(name,nav.join(' '));
   if(!before&&nav[0]){
     const step=(nav.at(-1)-nav[0])/4;
     assert(nav.every((v,i)=>Math.abs(v-nav[0]-step*i)<2));
     assert(Math.abs(nav[2]-p.viewportSize().width/2)<2);
   }
 };
 const list=items=>({items,nextCursor:null});
 const post={id:'layout-example',kind:'photo',body:'Một buổi chiều dạo phố cổ. Nhớ ghé bờ sông trước lúc đèn lồng sáng nhé!',location:'Hội An',visibility:'public',mediaIds:['view'],placeIds:[],author:{handle:'mai-an',displayName:'Mai An'},heartCount:21,hearted:false,createdAt:Date.now()-600000,photoSize:{width:1200,height:900}};
 const comments=list([{id:'test-reply',author:{handle:'thanh-lam',displayName:'Thanh Lam'},body:'Hẹn cả nhóm ở đây nhé!',createdAt:Date.now()-200000,placeIds:[],placeNames:['Chùa Cầu, Hội An']}]);
 const bytes=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 let releasePhoto;
 const gate=new Promise(resolve=>releasePhoto=resolve);
 await p.route('**/v1/capabilities',r=>r.fulfill({json:{stories:true,media:true,publicBrowsing:true}}));
 await p.route('**/v1/stories*',r=>r.fulfill({json:list([])}));
 const second={...post,id:'second',photoSize:undefined,mediaIds:['two','three','four'],body:'Chuyến đi cuối tuần'};
 await p.route('**/v1/community*',r=>r.fulfill({json:list([post,second])}));
 await p.route('**/v1/saved/post/*',r=>r.fulfill({json:null}));
 await p.route('**/v1/profiles/mai-an',r=>r.fulfill({json:{...post.author,following:false,tastes:[]}}));
 await p.route('**/v1/posts/second/media/**',r=>r.fulfill({body:bytes,contentType:'image/webp'}));
 await p.route('**/v1/posts/second',r=>r.fulfill({json:second}));
 await p.route(/\/v1\/posts\/layout-example(\/|$)/,async r=>{
   if(r.request().url().includes('/media/')){
     await gate;
     return r.fulfill({body:bytes,contentType:'image/webp'});
   }
   return r.fulfill({json:r.request().url().includes('comments')?comments:post});
 });
 p.on('response',r=>{if(r.status()>=400)console.log('http',r.status(),new URL(r.url()).pathname.split('/').slice(0,3).join('/'))});
 await go('/community?feed=for-you');
 const one=l('[data-feed-id=layout-example]');
 await one.locator('.tm-photo-story [role=status]').first().waitFor();
 await state('loading');
 releasePhoto();
 await one.locator('.tm-photo-story img').first().waitFor();
 for (const w of [320,768,1440,390]){
   await p.setViewportSize({width:w,height:w===390?760:850});
   await state('feed-'+w);
 }
 const album=l('[data-feed-id=second] .tm-photo-story');
 await album.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await album.evaluate(el=>el.scrollTo({left:el.clientWidth,behavior:'instant'}));
 if(!before)await l('[data-feed-id=second] .tm-album-progress i:nth-child(2)[data-active=true]').waitFor();
 await album.locator('img').nth(1).waitFor();
 await state('album');
 if(!before){
   const save=l('[data-feed-id=second] .tm-save-action');
   assert(await save.evaluate(el=>el.getBoundingClientRect().left>innerWidth*.75));
 }
 await one.locator('.tm-photo-story a').first().click();
 await l('.tm-detail-photo img').first().waitFor();
 await state('viewer');
 await l('.tm-thread-pull').press('Enter');
 await l('.tm-reply').first().waitFor();
 await state('discussion');
 if(!before)assert(await l('.tm-thread-collapse').evaluate(el=>el===document.activeElement));
 await p.keyboard.press('Escape');
 await go(trip+'members');
 await b('Mời bạn đồng hành').click();
 await p.route('**/v1/profiles/qa-example',r=>r.fulfill({json:{handle:'qa-example',groupId:'sample',displayName:'Test',following:false,tastes:[]}}));
 await l('.tm-invite-form input').fill('qa-example');
 await l('.tm-invite-match [role=alert]').waitFor();
 assert(await l('.tm-invite-form [type=submit]').isDisabled());
 await state('restricted');
 await l('.tm-invite-form input').fill('demo-ux4');
 await b('Chỉnh sửa').click();
 await l('.tm-invite-match strong').waitFor();
 await state('invite');
 await p.keyboard.press('Escape');
 await go(trip+'planner');
 await l('.tm-plan-row').first().waitFor();
 await state('plan');

 await pinRace({p,l,b,go,shot},'pin');
 if(!before)for(const action of ['edit','add'])await pinRace({p,l,b,go,shot},action);
 assert.deepEqual(errors,[]);
}
// Hold the post-optimization GET until the user has already dropped a new pin.
// Only the race is simulated. Exercise the real optimizer, modal and editor.
async function pinRace({p,l,b,go,shot},action) {
  let release,revision,submitted;
  const gate=new Promise(resolve=>release=resolve);
  const path='**/v1/trips/'+f.tripId;
  const points=[[21.0241,105.8576],[21.0245,105.8413],[21.0287,105.8522]];
  const leg=(a,b)=>Math.abs(a-b)===1 && a===0?3000:360;
  await p.route('https://tile.openstreetmap.org/**',r=>r.fulfill({contentType:'image/webp',body:Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA','base64')}));
  await p.route('https://valhalla1.openstreetmap.de/**',r=>{
    const input=JSON.parse(new URL(r.request().url()).searchParams.get('json'));
    const i=pos=>points.findIndex(([lat])=>lat===pos.lat);
    if(input.sources)return r.fulfill({json:{sources_to_targets:input.sources.map(a=>input.targets.map(b=>({time:leg(i(a),i(b))})))}});
    const [a,z]=input.locations;
    return r.fulfill({json:{code:'Ok',routes:[{distance:5400,duration:leg(i(a),i(z)),geometry:{coordinates:input.locations.map(pos=>[pos.lon,pos.lat])}}],waypoints:[{distance:0},{distance:0}]}});
  });
  await p.route(path,async r=>{
    const data=await (await r.fetch()).json();
    revision??=data.trip.revision;
    const day=data.trip.startDate;
    data.activities=points.map((coordinates,i)=>({id:'stop-'+i,title:['Nhà hát Lớn','Ga Hà Nội','Hồ Hoàn Kiếm'][i],placeId:null,coordinates,location:'Hà Nội',date:day,time:['08:00','11:00','15:00'][i],dayIndex:null,sharedNote:''}));
    if(submitted){
      await gate;
      data.trip.revision=revision+1;
      data.activities[0].title='Refreshed plan';
    }
    return r.fulfill({json:data});
  });
  await p.route(path+'/apply',r=>{
    const input=r.request().postDataJSON();
    if(input.action==='reorder-day')submitted=input;
    return r.fulfill({json:{operationId:input.operationId,status:'confirmed',revision:revision+1}});
  });
  await go(trip+'planner');
  await l('.tm-sort-day').waitFor();
  if(action==='pin')await shot('mixed-plan');
  await l('.tm-sort-day').click();
  await b('Áp dụng lịch').click({timeout:25000});
  if(action!=='pin'){
    await l(action==='edit'?'.tm-plan-step .tm-plan-row':'.tm-add-day-stop').first().click();
    await l('.tm-opening-stop').waitFor();
    release();
    const input=l('.tm-activity-note input').first();
    await input.waitFor();
    assert.equal(await input.inputValue(),action==='edit'?'Refreshed plan':'');
    console.log('PASS queued',action);
    return;
  }
  await l('.tm-pick-stop').click();
  await l('.tm-pin-search input').fill('21.0272, 105.8523');
  await l('.tm-pin-search button').click();
  await l('.tm-drop-pin').waitFor();
  assert(submitted);
  if(!process.argv.includes('--before'))assert(await b('Dùng vị trí này').isDisabled());
  release();
  await p.getByText('Refreshed plan',{exact:true}).first().waitFor({state:'attached'});
  const exists=await l('.tm-drop-pin').isVisible();
  console.log('Pin survived updated revision',exists);
  if(!process.argv.includes('--before')){
    assert(exists);
    await b('Dùng vị trí này').click();
    await l('.tm-activity-note').waitFor();
    await shot('pin-after-refresh');
  }
}

let status = 1;
try {
  await web.listen();
  await import('./serve-beta2-demo-api.mjs');
  await check();
  status = 0;
} catch (error) {
  console.error(error,errors);
  for(const ctx of browser.contexts())for(const page of ctx.pages())console.log('cards',await page.locator('[data-feed-id]').evaluateAll(nodes=>nodes.map(e=>[e.dataset.feedId,e.querySelectorAll('img').length])));
  for(const ctx of browser.contexts())for(const page of ctx.pages())await page.screenshot({path:dir+'failed.png'});
} finally {
  await browser.close();
  await web.close();
  // The demo API owns the Node server for the lifetime of this process.
  process.exit(status);
}
