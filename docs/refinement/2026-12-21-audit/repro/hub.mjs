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
 const sign=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:f.accounts[0],password:f.password,returnSecureToken:true})});
 const {idToken}=await sign.json();assert.ok(idToken);
 async function call(path,body){
    const r=await fetch('http://127.0.0.1:8787/v1/trips'+path,{method:body?'POST':'GET',headers:{'content-type':'application/json',authorization:'Bearer '+idToken},body:body&&JSON.stringify(body)});
    assert.ok(r.ok,'status '+r.status);return r.json();
 }
 for(let i=1;i<=24;i++){
    const day='2027-05-'+String(i).padStart(2,'0');
    await call('',{operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),title:'Chuyến '+i,destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',startDate:day,endDate:day,savedPlaceIds:[]});
 }
 const first=await call(''),second=await call('?cursor='+encodeURIComponent(first.nextCursor));
 const target=items=>items.find(x=>x.trip?.startDate?.startsWith('2027-05-'))?.trip.startDate;
 console.log('PAGES',first.items.length,second.items.length);
 const {p,l,go,b}=await session(1);
 await l('.tm-trip-preview').first().waitFor();await p.waitForTimeout(800);
 let counts=[];
 p.on('response',r=>{const url=new URL(r.url()); if(r.request().method()==='GET'&&url.pathname.includes('/v1/trips'))counts.push({path:url.pathname,status:r.status()})});
 const log=async screen=>{
    await p.waitForTimeout(1400);
    const finance=counts.filter(x=>x.path.endsWith('/expenses/overview'));
    console.log('HUB',screen, JSON.stringify({cards:await l('.tm-trip-preview').count(),pages:counts.filter(x=>x.path.endsWith('/v1/trips')).length,finance:finance.length,unique:new Set(finance.map(x=>x.path)).size,failed:counts.filter(x=>x.status>=400).length,errors:errors.length}));
 };
 await go('/trips');await l('.tm-trip-preview').first().waitFor();await log('start');
 for(const card of await l('.tm-trip-preview').all()){await card.scrollIntoViewIfNeeded();await p.waitForTimeout(110)}
 await log('scroll');
 counts=[];await go('/today');await l('#today-stop').waitFor();await log('today');
 for(const [i,page] of [first,second].entries()){
    const date=target(page.items);assert.ok(date);
    await go('/trips/new');await l('.tm-city-ideas button').first().waitFor();
    await b('Trong ngày').click();
    const start=l('[name=startDate]'),end=l('[name=endDate]');
    await end.fill(date);await start.fill(date);await end.fill(date);
    await p.waitForTimeout(1500);
    console.log('CLASH',JSON.stringify({page:i+1,date,start:await start.inputValue(),end:await end.inputValue(),alert:await l('.tm-date-clash').count()}));
 }
 await p.context().close();code=0
}catch(e){console.error(e)}finally{await browser.close();await web.close();process.exit(code)}
