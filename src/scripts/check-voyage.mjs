import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright-core';
import { createServer } from 'vite';

process.env.VITE_FIREBASE_PROJECT_ID = '';
process.env.VITE_API_BASE_URL = '';
const server = await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4192,strictPort:true,hmr:false}});
async function check(engine, theme) {
  const browser = await engine.launch(engine === chromium ? {channel:'msedge'} : {});
  try {
    const page = await browser.newPage({baseURL:'http://127.0.0.1:4192', colorScheme:theme,
      viewport:{width:390,height:844}, reducedMotion:theme === 'dark' ? 'reduce' : 'no-preference'});
    const errors = [], writes = [];
    let trip;
    const recipient = {handle:'mai',displayName:'Mai Trần'};
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(9000);
    await page.route('**/v1/**', async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname.slice(3);
      let json = {items:[],nextCursor:null};
      if (request.method()==='POST') {
        writes.push(path);
        const input=request.postDataJSON();
        if(path==='/trips') {
          assert.equal(input.inviteAfter,undefined);
          trip = {...input,id:'demo',state:'OPEN',revision:1};
        }
        json={id:'demo'};
      } else if(path==='/trips') {
        if (!new URL(request.url()).searchParams.has('cursor')) {
          json.nextCursor='next';
          json.items=[{available:true,id:'viewer',role:'VIEWER',trip:{title:'Restricted',state:'OPEN',startDate:'2028-02-29',endDate:'2028-03-01'}}];
        } else json.items=[{available:true,id:'prior',role:'OWNER',trip:{title:'Huế',state:'OPEN',startDate:'2028-02-29',endDate:'2028-03-01'}}];
      } else if(path==='/account') json={profile:{handle:'linh',displayName:'Linh',tastes:[]}};
      else if(path==='/trips/demo') json={trip,role:'OWNER',activities:[]};
      else if(path==='/inbox') json={items:[recipient]};
      else if(path==='/profiles/mai') json={...recipient,tastes:[],following:false};
      await route.fulfill({json});
    });
    await page.goto('/trips/new');
    await page.evaluate(async()=>{
      const {useSession}=await import('/src/lib/session.ts');
      useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1});
    });
    const field = name => page.locator('[name="'+name+'"]');
    const btn = name => page.getByRole('button',{name,exact:true});
    const fit = async selector => {
      for (const width of [320,390,768,1440]) {
        await page.setViewportSize({width,height:800});
        const overflow=await page.locator(selector).evaluate(el=>Math.max(
          document.documentElement.scrollWidth-innerWidth,el.scrollWidth-el.clientWidth));
        assert.ok(overflow<=1,selector+' at '+width+': '+overflow);
      }
      await page.setViewportSize({width:390,height:844});
    };
    await field('destination').fill('Đà Lạt');
    await fit('.tm-departure');
    await field('startDate').fill('2028-01-01');
    for (const end of ['2028-12-29','2028-12-30','2028-12-31']) {
      await field('endDate').fill(end);
      assert.equal(await page.locator('.tm-create-submit').isEnabled(), true);
    }
    await field('endDate').fill('2029-01-01');
    assert.equal(await page.locator('.tm-create-submit').isDisabled(), true);
    await field('endDate').fill('2028-01-01');
    await field('startDate').fill('2028-02-27');
    await btn('3 ngày 2 đêm').click();
    assert.equal(await field('endDate').inputValue(),'2028-02-29');
    await field('startDate').fill('2028-02-28');
    assert.equal(await field('endDate').inputValue(),'2028-03-01');
    await field('startDate').press('Enter');
    await fit('.tm-calendar .tm-dialog-body');
    const day = value => page.locator('[data-day="'+value+'"]');
    await day('2028-02-29').click();
    await btn('Tháng sau').click();
    await day('2028-03-03').click();
    await btn('Áp dụng · 4 ngày · 3 đêm').click();
    assert.equal(await field('startDate').inputValue(),'2028-02-29');
    assert.equal(await field('endDate').inputValue(),'2028-03-03');
    await page.locator('.tm-date-clash a[href="/trips/prior/planner"]').waitFor();
    await field('endDate').press('Enter');
    await day('2028-03-06').click();
    await btn('Đóng').click();
    assert.equal(await field('endDate').inputValue(),'2028-03-03');
    await page.getByLabel('Chưa chốt ngày').check();
    assert.equal(await page.locator('.tm-date-clash').count(),0);
    await page.getByRole('switch').check();
    await btn('Tạo chuyến và chọn bạn').click();
    await page.locator('.tm-invite-form').waitFor();
    assert.equal(trip.startDate,null);
    assert.equal(trip.endDate,null);
    await btn('Mai Trần @mai').click();
    await page.locator('.tm-invite-match strong').waitFor();
    await btn('Chỉ xem').click();
    await fit('.tm-invite-form');
    assert.deepEqual(writes,['/trips']);
    await btn('Gửi lời mời').click();
    await page.locator('.tm-invite-result').waitFor();
    assert.deepEqual(writes,['/trips','/trips/demo/invites']);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),theme);
  } finally {await browser.close();}
}
try {
  await server.listen();
  for (const engine of process.argv.includes('--all') ? [chromium,webkit,firefox] : [chromium])
    for (const theme of ['light','dark']) await check(engine,theme);
} finally {await server.close();}
