// Run only via firebase emulators:exec with a fresh local demo project.
// Credentials stay in memory. Screenshots contain only the synthetic fixture.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { chromium, devices, webkit } from 'playwright-core';
import { createServer } from 'vite';

const baseURL = 'http://127.0.0.1:4173';
const phone = process.argv.includes('--phone');
const dir = (phone ? '.local/ux29/' : '.local/ux28/') + (process.argv.includes('--before') ? 'before/' : process.argv.includes('--webkit') ? 'webkit/' : 'after/');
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

const before = process.argv.includes('--before');
async function session(actor, width = 390, touch = false) {
  const p = await browser.newPage({
    baseURL,
    ...(touch ? {...devices[process.argv.includes('--webkit') ? 'iPhone 13' : 'Pixel 7'], deviceScaleFactor:1}
      : {viewport:{width, height:width===320 ? 700 : 900}}),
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
    await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
    await p.screenshot({path:dir+name+'.png'});
    console.log(name);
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
 const {p,l,go,b,shot}=await session(1);
 const routes={trips:'/trips',create:'/trips/new',today:'/today',community:'/community',explore:'/explore',saved:'/saved',profile:'/profile',planner:trip+'planner',members:trip+'members',expenses:trip+'expenses',memories:trip+'memories',inbox:'/inbox',notifications:'/notifications'};
 const widths=[390,320,768,1440];

 for(const [name,path] of Object.entries(routes)){
   await p.setViewportSize({width:390,height:844});
   await go(path);
   const ready = {trips:'.tm-trip-preview',create:'[name=destination]',today:'.tm-next-stop h2',
     planner:'.tm-add-day-stop',members:'.tm-invite-queue',expenses:'.tm-expense-row',
     memories:'.tm-memory-card',profile:'.tm-profile-story',inbox:'.tm-thread-link',notifications:'.tm-notice-row'};
   if(ready[name]) await l(ready[name]).first().waitFor();
   await p.waitForTimeout(1000);
   for(const width of widths){
     if(width!==390&&['inbox','notifications'].includes(name))continue;
     await p.setViewportSize({width,height:width===320?700:width===768?1024:width===1440?900:844});
     await shot(name+'-'+width);
   }
   if(name==='members'){
     await p.setViewportSize({width:390,height:844});
     await b('Mời bạn đồng hành').click();
     await shot('invite-390');
     await p.keyboard.press('Escape');
   }
 }
 assert.deepEqual(errors,[]);
 await p.context().close();
}
async function details(){
 const {p,l,go,b,shot}=await session(1);

 await p.setViewportSize({width:390,height:844});
 await go('/trips/new');
 await l('[name=destination]').fill('Hội An');
 await b('Cuối tuần tới').click();
 await p.waitForTimeout(500);
 await shot('dated-390');
 await l('.tm-date-field').first().click();
 await l('.tm-calendar').waitFor();
 await shot('calendar-390');
 await p.keyboard.press('Escape');
 await go(trip+'expenses');
 await l('.tm-expense-row').first().waitFor();
 await l('.tm-balance').first().evaluate(el=>el.scrollIntoView({block:'center'}));
 await shot('balance-390');
 await b('Ghi nhanh chi phí').click();
 await l('.tm-dialog-expense').waitFor();
 await shot('expense-form-390');
 await p.keyboard.press('Escape');
 await go(trip+'memories');
 await l('.tm-memory-card').first().waitFor();
 await l('.tm-memory-card').first().evaluate(el=>el.scrollIntoView({block:'start'}));
 await shot('journal-390');
 await go('/profile');
 await l('.tm-profile-story').first().waitFor();
 await p.waitForTimeout(600);
 await p.evaluate(()=>window.scrollTo(0,220));
 await shot('grid-390');
 let pinned = true;
 await p.route('**/v1/trips/'+f.tripId,async r=>{
  const data=await (await r.fetch()).json();
  data.activities=[{...data.activities[0],id:'sample-pin',date:data.trip.startDate,placeId:null,title:'Đi bộ ven hồ',location:'Cổng phía đông',coordinates:pinned ? [11.942,108.443] : undefined,time:'22:30'}];
  await r.fulfill({json:data});
 });
 await go('/today');
 await l('.tm-next-description h2').getByText('Đi bộ ven hồ').or(p.getByText('Đi bộ ven hồ',{exact:true})).first().waitFor();
 await p.waitForTimeout(500);
 await shot('pinned-390');
 if(!before){
   const href = await l('.tm-next-stop a[href*="maps"]').getAttribute('href');
   assert.equal(new URL(href).searchParams.get('destination'),'11.942,108.443');
   pinned = false;
   await go('/today');
   const search = await l('.tm-next-stop a[href*="maps/search"]').getAttribute('href');
   assert.equal(new URL(search).searchParams.get('query'),'Cổng phía đông');
   assert.equal(await l('.tm-next-stop a[href*="maps/dir"]').count(),0);
   console.log('PASS directions with coordinates, search without');
 }
 assert.deepEqual(errors,[]);
 await p.context().close();
}
async function darkMode() {
  const {p,l,go,shot} = await session(1,320);
  await p.evaluate(()=>localStorage.setItem('tripmate.language','en'));
  await p.emulateMedia({colorScheme:'dark',reducedMotion:'no-preference'});
  for (const [name,path,ready] of [
    ['trips','/trips','.tm-hub-tools'],
    ['expenses',trip+'expenses','.tm-balance-jump'],
    ['today','/today','.tm-focus-stop'],
    ['create','/trips/new','.tm-city-ideas'],
    ['members',trip+'members','.tm-invite-queue'],
  ]) {
    await go(path);
    await l(ready).first().waitFor();
    assert.equal(await l('html').getAttribute('lang'),'en');
    await shot('en-'+name+'-320');
  }
  console.log('PASS English, dark preference, narrow layout');
  await p.context().close();
  assert.deepEqual(errors,[]);
}

async function business() {
  const {p,l,go,b,shot} = await session(1);
  const writes = [];
  p.on('request', r => {
    if (r.method() === 'POST' && new URL(r.url()).pathname.startsWith('/v1/')) {
      const payload = r.postDataJSON();
      if (payload?.action === 'check-in') writes.push(payload);
    }
  });
  const targets = async selector => {
    const short = await l(selector).evaluateAll(nodes => nodes.filter(n => {
      const {width,height} = n.getBoundingClientRect();
      return width && height && Math.min(width,height) < 43.9;
    }).map(n => n.className));
    assert.deepEqual(short, [], selector);
  };
  await l('.tm-hub-tools').first().waitFor();
  await targets('.tm-hub-tools a,.tm-hub-wallet');
  await l('.tm-hub-tools a[href="'+trip+'members"]').click();
  const input = l('.tm-invite-form input');
  const submit = l('.tm-invite-form button[type=submit]');
  await input.fill('https://example.org/u/demo-ux4');
  assert(await submit.isDisabled());
  assert((await l('.tm-invite-match [role=alert]').innerText()).includes('heytripmate.me'));
  await input.fill('@demo-companion');
  await l('.tm-invite-match [role=alert]').waitFor();
  assert(await submit.isDisabled());
  await input.fill('https://heytripmate.me/u/demo-ux4/');
  assert.equal(await input.inputValue(),'demo-ux4');
  await l('.tm-invite-match strong').waitFor();
  await b('Chỉnh sửa').click();
  assert(await submit.isEnabled());
  await targets('.tm-invite-roles button');
  await shot('recipient-390');
  const note = l('.tm-invite-form textarea');
  const initial = await note.boundingBox();
  await note.fill('Hẹn ở bến xe nhé.');
  await b('Chỉ xem').click();
  assert.equal(await note.inputValue(),'Hẹn ở bến xe nhé.');
  assert((await note.boundingBox()).height>initial.height);
  await shot('letter-390');
  await l('.tm-invite-recipient button').click();
  assert(await submit.isDisabled());
  assert.equal(await input.inputValue(),'');
  await p.keyboard.press('Escape');
  console.log('PASS trip-specific invitation, invalid origin, member, profile URL, role');
  await go('/trips');
  await l('.tm-hub-tools:has(a[href="'+trip+'members"]) .tm-day-launch').click();
  const alternate = l('li:has(.tm-focus-stop)').first();
  const title = await alternate.locator('a').innerText();
  const id = new URL(await alternate.locator('a').getAttribute('href'),baseURL).searchParams.get('stop');
  await targets('.tm-focus-stop');
  await alternate.locator('button').press('Enter');
  await l('.tm-resume-today').waitFor();
  assert.equal(await l('#today-stop').innerText(),title);
  assert(await l('[data-today-backdrop]').evaluate(el=>document.activeElement===el));
  assert.equal(writes.length,0);
  assert.equal(await l('.tm-next-description').evaluate(el=>getComputedStyle(el).animationName),'none');
  await shot('manual-390');
  await l('.tm-next-stop button.tm-primary').click();
  await l('.tm-checkin-receipt strong').waitFor();
  assert((await l('.tm-checkin-receipt strong').innerText()).includes(title));
  assert.deepEqual(writes.map(r=>r.stopId),[id]);
  await b('Hoàn tác').click();
  await l('.tm-checkin-receipt').waitFor({state:'detached'});
  await l('.tm-focus-stop').first().waitFor();
  assert.equal(writes.length,2);
  assert.equal(await l('li[data-stop=visited]').count(),1);
  console.log('PASS keyboard focus, preview without writes, explicit stop, undo');

  await go(trip+'expenses');
  await l('.tm-balance-jump').press('Enter');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'trip-transfers');
  await b('Chỉ mình tôi').click();
  await l('.tm-spend-card[data-shared=false]').waitFor();
  assert.equal(await l('.tm-balance-jump,#trip-transfers,#trip-budget').count(),0);
  await go(trip+'memories');
  await l('.tm-journal-toggle').waitFor();
  assert.equal(await l('.tm-journal-pick').count(),0);
  await l('.tm-journal-toggle').click();
  const pick = l('.tm-journal-pick').first();
  await pick.waitFor();
  const guide = l('.tm-journal-selection > button');
  assert(await guide.isHidden());
  await pick.locator('input').check();
  await pick.locator('button').press('Enter');
  assert(await l('.tm-journal-selection').evaluate(el=>document.activeElement===el));
  assert(await guide.isEnabled());
  await shot('selection-390');
  await pick.locator('input').uncheck();
  assert(await guide.isHidden());
  console.log('PASS private scope, transfer focus, journal select/remove');

  await go('/trips/new');
  await p.setViewportSize({width:320,height:700});
  await l('.tm-city-ideas button').first().waitFor();
  await targets('.tm-city-ideas button,.tm-date-quick button,.tm-create-submit');
  assert(await l('.tm-create-footer').evaluate(el=>{
    const rect = el.getBoundingClientRect();
    return rect.bottom <= innerHeight && document.elementFromPoint(rect.x + 8,rect.y + 6)===el;
  }));
  await l('.tm-city-ideas button').first().click();
  await l('.tm-travel-date-title input').check();
  assert.equal(await l('[name=startDate]').count(),0);
  await l('.tm-travel-date-title input').uncheck();
  await b('Trong ngày').click();
  const date = await l('[name=startDate]').inputValue();
  assert(date);
  assert.equal(await l('[name=endDate]').inputValue(),date);
  await l('.tm-invite-after input').check();
  await l('.tm-create-submit').click();
  await p.waitForURL('**/members');
  await input.waitFor();
  assert.equal(await input.inputValue(),'');
  assert(await submit.isDisabled());
  await l('.tm-invite-people button').first().waitFor();
  await shot('new-invite-320');
  await input.fill('Minh');
  assert.equal(await l('.tm-invite-people button').count(),1);
  await l('.tm-invite-people button').first().click();
  assert.equal(await input.inputValue(),'demo-companion');
  await l('.tm-invite-match strong').waitFor();
  assert(await submit.isEnabled());
  console.log('PASS one-day creation, invite after creation, filter contacts');
  await p.keyboard.press('Escape');

  // Simulate a truncated first page without altering the authoritative overview.
  await p.route(url=>url.pathname==='/v1/trips/'+f.tripId+'/expenses' && url.searchParams.get('visibility')==='shared',async route=>{
    const data=await (await route.fetch()).json();
    assert(data.items.length>1);
    await route.fulfill({json:{...data,items:data.items.slice(0,1),nextCursor:'fixture-page'}});
  });
  await go(trip+'expenses');
  await l('.tm-balance-jump').waitFor();
  await l('.tm-spend-card small').waitFor();
  assert.equal(await l('.tm-expense-row').count(),1);
  assert.equal((await l('.tm-spend-card strong').innerText()).replace(/\D/g,''),'4220000');
  await shot('partial-320');
  console.log('PASS shared total despite a partial first page');
  assert.deepEqual(errors,[]);
  await p.context().close();
}

// Run with --phone on a fresh fixture. Preserve the device viewport after each
// narrow or wide check so subsequent screenshots are comparable.
async function touchAudit() {
  const {p,l,go,b,shot} = await session(1,390,true);
  const viewport = p.viewportSize();
  const routes = {
    trips:'/trips', create:'/trips/new', members:trip+'members', today:'/today',
    discover:'/explore', place:'/places/hoi-an', saved:'/saved', collection:'/saved/'+f.collectionId,
    guide:'/guides/'+f.guideId, makeGuide:'/guides/new', community:'/community',
    profile:'/profile', person:'/u/demo-companion', planner:trip+'planner',
    expenses:trip+'expenses', memories:trip+'memories', inbox:'/inbox', chat:'/inbox/'+f.threadId,
    settings:'/settings', privacy:'/settings/privacy', notifications:'/notifications',
    publish:'/create', fromSaved:'/trips/new?from=saved',
  };
  const ready = {
    trips:'.tm-trip-preview', create:'.tm-voyage', members:'.tm-member-list',
    today:'.tm-focus-stop', saved:'.tm-saved-collection-card', collection:'.tm-saved-collection-card[aria-current=page]',
    discover:'.tm-place-card', guide:'.tm-guide-story,main h1', profile:'.tm-profile-story',
    planner:'.tm-add-day-stop', expenses:'.tm-expense-row', memories:'.tm-memory-card',
    inbox:'.tm-thread-link', chat:'.tm-chat-bubble', notifications:'.tm-notice-row',
  };
  async function capture(name) {
    if (ready[name]) await l(ready[name]).first().waitFor();
    await p.waitForTimeout(700);
    await shot(name);
    const heights = await l([
      '.tm-trip-preview[data-featured=true]', '.tm-host-invitations', '.tm-invite-form',
      '.tm-on-route', 'nav.tm-saved-grid', '.tm-memory-card', '.tm-notice-row[data-kind=invite]',
    ].join(',')).evaluateAll(nodes => nodes.filter(n=>n.offsetHeight).slice(0,4)
      .map(n=>[n.classList[0],Math.round(n.getBoundingClientRect().height)]));
    if (heights.length) console.log(name, JSON.stringify(heights));
  }
  for (const [name,path] of Object.entries(routes)) {
    await go(path);
    await capture(name);
    if (name==='trips') {
      await l('.tm-trip-preview[data-featured=true] .tm-hub-wallet .tm-amount, .tm-trip-preview[data-featured=true] .tm-hub-wallet strong').first().waitFor();
      assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource')
        .filter(item=>new URL(item.name).pathname.endsWith('/expenses/overview')).length),0);
    }
    if (name==='chat') {
      await l('.tm-inbox-conversation-heading h1').waitFor();
      assert.equal(await p.getByRole('heading',{level:1}).count(),1);
      assert(await l('.tm-group-posts-link').evaluate(el=>el.getBoundingClientRect().height>=44));
    }
    if (name==='notifications') {
      const buttons = l('.tm-mark-read');
      const labels = await buttons.evaluateAll(nodes=>nodes.map(el=>el.getAttribute('aria-label')));
      assert(labels.length>1 && labels.every(label=>label?.length>18) && new Set(labels).size===labels.length);
      await buttons.first().focus();
      await p.keyboard.press('Enter');
      await p.waitForFunction(()=>document.activeElement?.closest('.tm-notice-row') && !document.activeElement.closest('.tm-mark-read'));
      console.log('PASS named controls, focus after marking read, mobile room heading and batched totals');
    }
    if (name==='members') {
      await b('Mời bạn đồng hành').tap();
      await l('.tm-invite-form input').fill('demo-ux4');
      await l('.tm-invite-match strong').waitFor();
      await b('Chỉnh sửa').tap();
      await capture('recipient');
      for (const width of [320,390,768,1440]) {
        await p.setViewportSize({width,height:width===320?700:900});
        await shot('recipient-'+width);
        assert(await l('.tm-invite-form').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        assert(await l('.tm-invite-roles button').evaluateAll(nodes=>nodes.length===3 &&
          nodes.every(n=>n.getBoundingClientRect().height>=44)));
      }
      await p.setViewportSize(viewport);
      await p.keyboard.press('Escape');
    }
    if (name==='saved') {
      const groups = l('.tm-saved-collection-card');
      for (const width of [320,390,768,1440]) {
        await p.setViewportSize({width,height:width===320?700:900});
        await shot('collections-'+width);
        assert(await groups.evaluateAll(nodes=>nodes.length>0 && nodes.every(card=>{
          const rect=card.getBoundingClientRect();
          const thumb=card.querySelector('img,svg').getBoundingClientRect();
          const label=card.querySelector('strong').getBoundingClientRect();
          return rect.height>=44 && label.left>=thumb.right && label.right<=rect.right+1 && label.bottom<=rect.bottom+1;
        })));
      }
      await p.setViewportSize(viewport);
      await groups.first().tap();
      await l('.tm-saved-collection-card[aria-current=page]').waitFor();
      await b('Chọn nhiều').tap();
      await capture('select');
      await b('Hủy').tap();
    }
    if (name==='community') {
      await go('/posts/'+f.photoPostId);
      await capture('post');
    }
    const secondary = {
      guide:['Tạo chuyến riêng','fromGuide'], discover:['Xem bản đồ','map'],
      expenses:['Ghi nhanh chi phí','entry'], planner:['Thêm hoạt động','newstop'],
    }[name];
    if (secondary) {
      await b(secondary[0]).tap();
      await capture(secondary[1]);
      if (name!=='discover') await p.keyboard.press('Escape');
    }
  }
  assert.deepEqual(errors,[]);
  await p.context().close();
}

let status = 1;
try {
  await web.listen();
  await import('./serve-beta2-demo-api.mjs');
  if(phone) await touchAudit();
  else if(!process.argv.includes('--flows-only')){
    if(!process.argv.includes('--webkit')) await check();
    await details();
    if(!before) await darkMode();
  }
  if(!before) await business();
  status = 0;
} catch (error) {
  console.error(error,errors);
  for(const ctx of browser.contexts())for(const page of ctx.pages())await page.screenshot({path:dir+'failed.png'});
} finally {
  await browser.close();
  await web.close();
  // The demo API owns the Node server for the lifetime of this process.
  process.exit(status);
}
