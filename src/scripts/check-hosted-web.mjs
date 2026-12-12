import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
const tier=process.argv[2];
assert(['stg','prod'].includes(tier));
const origin=tier==='stg'?'https://tripmate-stg-518b6.web.app':'https://heytripmate.me';
const api=tier==='stg'?'https://tripmate-stg-api-518b6.vercel.app':'https://api.heytripmate.me';
for (const [engine,channel] of [[chromium,'msedge'],[chromium,'chrome'],[webkit],[firefox]]) {
  const browser=await engine.launch(channel?{channel}:{});
  try {
    const context=await browser.newContext({baseURL:origin,locale:'vi-VN'});
    const p=await context.newPage();
    const errors=[];
    p.on('pageerror',e=>errors.push(e.name));
    p.on('console',m=>{if(/violates|blocked by|content security policy/i.test(m.text())) errors.push('CSP')});
    p.on('request',r=>{if(r.url().includes('/v1/')&&!r.url().startsWith(api+'/v1/')) errors.push('unexpected API target')});
    const r=await p.goto('/');
    assert.equal(r.status(),200);
    assert(r.headers()['content-security-policy']?.includes(api));
    for (const [width,height,theme] of [[320,740,'light'],[1440,900,'dark']]) {
      await p.setViewportSize({width,height});
      await p.emulateMedia({colorScheme:theme});
      await p.getByLabel('Email',{exact:true}).waitFor({timeout:15000});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await p.waitForURL(origin+'/auth');
    await p.locator('.tm-guest-entry').click();
    await p.waitForURL(origin+'/community');
    await p.locator('.tm-feed .tm-empty,.tm-feed-entry').first().waitFor();
    await p.goto('/trips');
    await p.waitForURL(origin+'/auth');
    await p.goto('/onboarding');
    await p.waitForURL(origin+'/auth');
    assert.equal(await p.locator('input[name=handle]').count(),0);
    const places=p.waitForResponse(r=>r.url().startsWith(api+'/v1/places')&&r.request().method()==='GET',{timeout:15000});
    await p.goto('/explore');
    assert.equal((await places).status(),200);
    await p.locator('.tm-place-card').first().waitFor({timeout:15000});
    console.log(channel||engine.name(), 'login first, guest community, protected trips, retired onboarding, catalog, CSP, layout',errors);
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
}
