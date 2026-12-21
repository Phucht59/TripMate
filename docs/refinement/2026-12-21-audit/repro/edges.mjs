// Run only via firebase emulators:exec with a fresh local demo project.
// Credentials stay in memory. Screenshots contain only the synthetic fixture.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { chromium, devices, webkit } from 'playwright-core';
import { createServer } from 'vite';

const baseURL = 'http://127.0.0.1:4173';
const phone = process.argv.includes('--phone');
const dir = (phone ? '.local/audit21/phone/' : '.local/audit21/edges/') + (process.argv.includes('--before') ? 'before/' : process.argv.includes('--webkit') ? 'webkit/' : 'after/');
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

let code=1;
try{
 await web.listen();await import('../../scripts/serve-beta2-demo-api.mjs');
 const {p,l,go,b,shot}=await session(1);
 const meta=async name=>{
  await p.waitForTimeout(1800);
  const value=await p.evaluate(()=>[...document.images].filter(el=>el.getBoundingClientRect().width>0).map(el=>({ok:el.complete&&el.naturalWidth>0,src:!!el.getAttribute('src'),y:Math.round(el.getBoundingClientRect().top),loading:el.loading})));
  console.log('IMAGES',name,JSON.stringify({missing:value.filter(x=>!x.ok),ok:value.filter(x=>x.ok).length}));
 };
 for(const name of ['community','saved']){
  await go('/'+name);
  await l(name==='saved'?'.tm-saved-collection-card':'.tm-feed-entry').first().waitFor();
  await meta(name);
  await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await meta(name+'-scroll');
 }
 await go(trip+'planner?dates=1');
 const start=l('dialog [name=start]'),end=l('dialog [name=end]');
 const day=await start.inputValue();
 const yesterday=new Date(Date.parse(day)-86400000).toISOString().slice(0,10);
 await start.fill(yesterday);await end.fill('');await shot('edit');
 const done=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/apply'));
 await b('Áp dụng').click();
 const result=await done;await l('dialog [name=start]').waitFor({state:'detached'});
 await p.waitForTimeout(1000);await shot('planner');
 const req=p.waitForResponse(r=>r.url().endsWith('/v1/trips/'+f.tripId));
 await go('/trips');
 await l('.tm-trip-preview').first().waitFor();
 await p.waitForTimeout(650);await shot('list');
 await go(trip+'planner?day='+day);
 const plan=await (await req).json();
 console.log('DATES',JSON.stringify({http:result.status(),start:plan.trip.startDate,end:plan.trip.endDate,day,todayCount:plan.activities.filter(x=>x.date===day).length}));
 await p.waitForTimeout(1000);await shot('same-day');
 await go('/today');await l('#today-stop').waitFor();await p.waitForTimeout(600);await shot('today');
 console.log('TODAY',JSON.stringify({active:await l('.tm-on-route').count(),focus:await l('.tm-focus-stop').count(),errors:errors.length}));
 await p.context().close();code=0
}catch(e){console.error(e)}finally{await browser.close();await web.close();process.exit(code)}