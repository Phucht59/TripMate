// Run only via firebase emulators:exec with a fresh local demo project.
// Credentials stay in memory. Screenshots contain only the synthetic fixture.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { chromium, devices, webkit } from 'playwright-core';
import { createServer } from 'vite';

const baseURL = 'http://127.0.0.1:4173';
const phone = process.argv.includes('--phone');
const dir = (phone ? '.local/audit21/phone/' : '.local/audit21/wide/') + (process.argv.includes('--before') ? 'before/' : process.argv.includes('--webkit') ? 'webkit/' : 'after/');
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

async function matrix(){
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
 const folder='.local/audit21/matrix';
 await mkdir(folder,{recursive:true});
 const fs=await import('node:fs/promises');
 const checks=[];
 const sizes=[[320,700],[390,844],[768,1024],[1440,900]];
 const {p,go,b,l}=await session(1);
 const results={checks,errors};
 async function log(){await fs.writeFile(folder+'/ui.json',JSON.stringify(results,null,2))}
 for(const [name,path] of Object.entries({...routes,post:'/posts/'+f.photoPostId})){
   await p.setViewportSize({width:390,height:844});await go(path);
   if(ready[name])await l(ready[name]).first().waitFor();
   await p.waitForTimeout(700);await p.evaluate(()=>document.fonts.ready);
   for(const [width,height] of sizes){
    await p.setViewportSize({width,height});
    await p.waitForTimeout(190);
    const sample=await p.evaluate(()=>{
     const all=s=>[...document.querySelectorAll(s)];
     const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible';
     const controls=all('button,a[href],input:not([type=hidden]),select,textarea,[role=button]').filter(visible);
     const nameOf=e=>(e.getAttribute('aria-label')||e.title||e.getAttribute('aria-labelledby')||e.innerText||e.labels?.[0]?.innerText||e.querySelector('img[alt]')?.alt||'').trim().replace(/\s+/g,' ').slice(0,45);
     const small=[],unnamed=[],occluded=[];
     for(const e of controls){
       const r=e.getBoundingClientRect(),id=[e.tagName,e.classList[0],nameOf(e),Math.round(r.width),Math.round(r.height)];
       if(!id[2])unnamed.push(id);
       if(Math.min(r.width,r.height)<23.8&&!e.closest('label')&&!e.disabled)small.push(id);
       if(r.y>70&&r.bottom<innerHeight-100&&r.x>0&&r.right<innerWidth&&r.height>10&&r.width>10&&!e.disabled&&getComputedStyle(e).pointerEvents!=='none'){
        const x=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        if(x&&!e.contains(x)&&!x.contains(e)&&!x.closest('label'))occluded.push([...id,x.tagName,x.classList[0]]);
       }
     }
     return {overflow:document.documentElement.scrollWidth-innerWidth,h1:all('h1').filter(visible).length,main:all('main').filter(visible).length,controls:controls.length,unnamed:unnamed.slice(0,5),small:small.slice(0,5),occluded:occluded.slice(0,4),broken:all('img').filter(e=>visible(e)&&e.complete&&!e.naturalWidth).length};
    });
    checks.push({name,width,...sample});
    if(width===320||width===1440||sample.overflow>0)await p.screenshot({path:folder+'/'+name+'-'+width+'.png'});
   }
   await log();console.log('GRID',name);
 }
 await p.setViewportSize({width:390,height:844});
 await go('/trips/new');await l('.tm-city-ideas button').first().waitFor();
 await b('Trong ngày').click();
 const day=await l('[name=startDate]').inputValue();
 results.dateControl={day,clash:await l('.tm-date-clash').count()};
 await p.waitForTimeout(1400);results.dateControl.clash=await l('.tm-date-clash').count();
 await p.screenshot({path:folder+'/blank-date.png'});
 await p.locator('button').getByText('Từ Đã lưu',{exact:true}).or(b('Từ Đã lưu')).first().click();
 await p.waitForTimeout(1200);
 results.fromSaved={day:await l('[name=startDate]').inputValue().catch(()=>null),clash:await l('.tm-date-clash').count()};
 await p.screenshot({path:folder+'/saved-date.png',fullPage:true});
 await log();
 await p.context().close();
 console.log('MATRIX',checks.length,JSON.stringify(results.dateControl),JSON.stringify(results.fromSaved));
}
let status=1;
try{await web.listen();await import('../../scripts/serve-beta2-demo-api.mjs');await matrix();status=0}
catch(e){console.error(e)}
finally{await browser.close();await web.close();process.exit(status)}
