// A local UI regression test. No production credentials, network calls or persistent writes.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
const server = await createServer({ root:'apps/web', cacheDir:'node_modules/.vite-trip-hub',
  server:{host:'127.0.0.1',port:4396,strictPort:true,hmr:false} });
await server.listen();
const browser = await chromium.launch({channel:'msedge'});
try {
  for (const size of [2, 20, 100]) {
    const page = await browser.newPage({baseURL:'http://127.0.0.1:4396',viewport:{width:320,height:700},reducedMotion:'reduce'});
    const errors = [];
    let requests = 0, overviews = 0;
    page.on('pageerror',e=>errors.push(e.name));
    await page.route('**/*',async route=>{
      const u = new URL(route.request().url());
      if (u.hostname !== '127.0.0.1') return route.abort();
      if (!u.pathname.startsWith('/v1/')) return route.continue();
      let json = {items:[],nextCursor:null};
      if (u.pathname === '/v1/trips') {
        requests++;
        assert.equal(u.searchParams.get('totals'),'shared');
        const start = Number(u.searchParams.get('cursor') ?? 0);
        json.items = Array.from({length:Math.min(20,size-start)},(_,i)=>{
          const id = String(start+i);
          return { id, available:true, role:'OWNER',
            trip:{id,title:'Huế '+id,destination:'Huế',state:'OPEN',startDate:null,endDate:null,revision:1,timezone:'Asia/Ho_Chi_Minh'},
            finances:{budget:null,sharedActual:{VND:100000+i}} };
        });
        if (start+20<size) json.nextCursor = String(start+20);
      }
      if (u.pathname.endsWith('/expenses/overview')) overviews++;
      if (u.pathname==='/v1/account') json={profile:{handle:'linh',displayName:'Linh',tastes:[]}};
      return route.fulfill({json});
    });
    await page.goto('/trips');
    await page.evaluate(async()=>{
      const {useSession}=await import('/src/lib/session.ts');
      useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
    });
    const cards = page.locator('.tm-trip-preview');
    await cards.first().waitFor();
    for (let n=20;n<size;n+=20) {
      await page.getByRole('button',{name:'Tải thêm',exact:true}).click();
      await cards.nth(n).waitFor();
    }
    await cards.last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    assert.equal(await cards.count(),size);
    assert.equal(await page.locator('.tm-hub-wallet strong').count(),size);
    assert.equal(requests,Math.ceil(size/20));
    assert.equal(overviews,0);
    if (size===2) {
      for (const language of ['vi','en']) {
        await page.evaluate(async lang => (await import('/src/lib/language.ts')).useLanguage.getState().select(lang),language);
        for (const width of [320,390]) for (const zoom of [100,150,200]) {
          await page.setViewportSize({width,height:740});
          await page.evaluate(zoom=>document.documentElement.style.fontSize=zoom+'%',zoom);
          await page.evaluate(()=>document.fonts.ready);
          const result=await page.evaluate(()=>{
            const nodes=[...document.querySelectorAll('.tm-mobile-bottom .tm-nav-label')];
            const brand=document.querySelector('.tm-mobile-utility > a').getBoundingClientRect();
            return {count:nodes.length,hit:brand.width>=44&&brand.height>=44,
              safe:nodes.every(node=>{
                const box=node.closest('.tm-nav-link').getBoundingClientRect();
                const range=document.createRange();
                range.selectNodeContents(node);
                return box.width>=44 && box.height>=44 && [...range.getClientRects()].every(rect=>
                  rect.left>=box.left-1 && rect.right<=box.right+1 && rect.bottom<=box.bottom+1);
              })};
          });
          assert.deepEqual(result,{count:5,hit:true,safe:true},JSON.stringify({language,width,zoom,result}));
        }
      }
      console.log('PASS 12 dock layouts and logo targets');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS', {size,requests,overviews});
    await page.context().close();
  }
} finally {
  await browser.close();
  await server.close();
}
