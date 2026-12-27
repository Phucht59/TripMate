import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
const tier=process.argv[2];
assert(['stg','prod'].includes(tier));
const origin=tier==='stg'?'https://tripmate-stg-518b6.web.app':'https://heytripmate.me';
const api=tier==='stg'?'https://tripmate-stg-api-518b6.vercel.app':'https://api.heytripmate.me';
const engines = [[chromium,'msedge'],[chromium,'chrome'],[webkit],[firefox]];
for (const [engine,channel] of process.argv.includes('--edge') ? engines.slice(0,1) : engines) {
  const browser=await engine.launch(channel?{channel}:{});
  try {
    const context=await browser.newContext({baseURL:origin,locale:'vi-VN'});
    const p=await context.newPage();
    const errors=[];
    async function checkSizes(route) {
      for (const [width,height] of [[320,740],[390,844],[768,1024],[1440,900]]) {
        await p.setViewportSize({width,height});
        await p.emulateMedia({colorScheme:width>=768?'dark':'light', reducedMotion:width===390?'reduce':'no-preference'});
        await p.evaluate(async()=>{
          await document.fonts.ready;
          await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        });
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflows at '+width);
        if (route==='community') {
          const hearts=p.locator('.tm-post-actions button[aria-label^="Đăng nhập để thích"]');
          assert.ok(await hearts.evaluateAll(nodes=>nodes.every(el=>{
            if (!el.textContent.trim() || !el.offsetWidth) return true;
            return el.offsetWidth>=44 && parseFloat(getComputedStyle(el).columnGap)>=4;
          })), 'Guest like count crowds the icon at '+width);
        }
      }
    }
    p.on('pageerror',e=>errors.push(e.name));
    p.on('response',r=>{if(r.status()>=500)errors.push(new URL(r.url()).hostname+' '+r.status())});
    p.on('console',m=>{if(/violates|blocked by|content security policy/i.test(m.text())) errors.push('CSP')});
    p.on('request',r=>{if(r.url().includes('/v1/')&&!r.url().startsWith(api+'/v1/')) errors.push('unexpected API target')});
    const r=await p.goto('/');
    assert.equal(r.status(),200);
    assert(r.headers()['content-security-policy']?.includes(api));
    await p.getByLabel('Email',{exact:true}).waitFor({timeout:15000});
    await checkSizes('auth');
    await p.waitForURL(origin+'/auth');
    const start=performance.now();
    await p.locator('.tm-guest-entry').click();
    await p.waitForURL(origin+'/community');
    await p.locator('.tm-feed .tm-empty,.tm-feed-entry,.tm-feed .tm-inspiration a[href^="/places/"]').first().waitFor();
    console.log('Guest click to first result or empty state (ms)',Math.round(performance.now()-start));
    await checkSizes('community');
    await p.goto('/trips');
    await p.waitForURL(origin+'/auth');
    await p.goto('/onboarding');
    await p.waitForURL(origin+'/auth');
    assert.equal(await p.locator('input[name=handle]').count(),0);
    const feed=process.argv.includes('--discovery')?'/v1/discovery?':'/v1/places';
    const places=p.waitForResponse(r=>r.url().startsWith(api+feed)&&r.request().method()==='GET',{timeout:15000});
    await p.goto('/explore');
    assert.equal((await places).status(),200);
    const place=p.locator('.tm-moments a[href^="/places/"]').first();
    await place.waitFor({timeout:15000});
    await checkSizes('explore');
    const placePath=await place.getAttribute('href');
    await place.click({timeout:10000});
    await p.waitForURL(origin+placePath,{timeout:15000});
    await p.locator('.tm-place-intro').waitFor({timeout:15000});
    await checkSizes('place detail');
    console.log(channel||engine.name(), 'login first, guest community, protected trips, retired onboarding, catalog, CSP, layout',errors);
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
}
