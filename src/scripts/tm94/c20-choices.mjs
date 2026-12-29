// Regression for the paths observed in synthetic sessions. No human session is created.
import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';

export async function choicesCheck(env,fixture){
  assert.equal(process.argv[2],'--preview-smoke');
  assert.equal(env.baseURL,'https://127.0.0.1:4173');
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  const expected=['da-lat','vn-ca-phe-tung'];
  for(const [i,width] of [[4,390],[5,1440]]){
    const actor=await env.login(i),page=actor.tab;
    const get=path=>call(actor,path);
    const saved=async()=>(await get('/v1/saved?kind=place')).items.filter(x=>x.available).map(x=>x.id).sort();
    const btn=name=>page.getByRole('button',{name,exact:true});
    const shot=name=>env.shot(page,'choices-'+name+'-'+width);
    const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const usable=async loc=>assert(await loc.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.top>=0 && r.bottom<=innerHeight && r.height>=44 && el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }),await loc.innerText());
    let stage='initial',creates=0;
    const writes=[];
    page.on('request',r=>{
      const url=new URL(r.url());
      if(url.pathname==='/v1/trips' && r.method()==='POST')creates++;
      if(url.pathname==='/v1/saved-ideas' && r.method()==='POST')writes.push(r.postDataJSON());
    });
    page.setDefaultTimeout(10000);
    try{
      await page.setViewportSize({width,height:width===390?844:920});
      await page.clock.setFixedTime(new Date(fixture.asOf));
      assert.deepEqual(await saved(),[]);
      assert.deepEqual((await get('/v1/trips')).items,[]);
      await page.goto('/community');
      await page.locator('a[href="/explore"]:visible').first().click();
      stage='venue';
      await btn('Lưu ý tưởng · Uống cà phê ở Đà Lạt').first().click();
      const sheet=page.locator('dialog.tm-venue-save');
      const choose=name=>sheet.getByRole('radio',{name,exact:true}).check();
      const pin=sheet.locator('button[data-save-kind=place]');
      await choose('Cả hai quán');
      assert.equal(await pin.count(),0);
      await choose('Uống cà phê ở Đà Lạt');
      assert.equal(await pin.count(),0);
      await choose('Cà phê Tùng');
      const mark=btn('Lưu địa điểm · Cà phê Tùng');
      await mark.waitFor();
      if(width===390){
        await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
        await page.setViewportSize({width:320,height:650});
        await fits();
        await shot('dense');
        await page.setViewportSize({width,height:844});
        await page.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
      }
      await fits();
      await shot('pin');
      await mark.click();
      await sheet.locator('[aria-pressed=true][aria-disabled=false]').waitFor();
      assert.deepEqual(await saved(),[expected[1]]);
      assert.equal(writes.length,0);
      assert.equal((await get('/v1/saved-ideas')).items.length,0);
      await page.keyboard.press('Escape');
      await sheet.waitFor({state:'hidden'});
      stage='lake';
      await page.locator('.tm-explore-search input[type=search]').first().fill('da lat');
      const lake=page.locator('[data-result="place-da-lat"]');
      await lake.locator('[data-save-kind="place"][aria-disabled=false][aria-pressed=false]').click();
      await lake.locator('[data-save-kind="place"][aria-disabled=false][aria-pressed=true]').waitFor();
      assert.deepEqual(await saved(),expected);
      stage='select';
      await page.goto('/saved');
      await btn('Chọn điểm dừng').click();
      for(const name of ['Hồ Xuân Hương','Cà phê Tùng']){
        const box=page.getByRole('checkbox',{name,exact:true});
        await page.locator('.tm-saved-check').filter({has:box}).click();
        assert(await box.isChecked());
      }
      await page.locator('.tm-selection-bar .tm-primary').click();
      stage='dates';
      await page.locator('.tm-chosen-names').waitFor();
      assert.equal(await page.locator('.tm-chosen-names').innerText(),'Hồ Xuân Hương → Cà phê Tùng');
      await btn('Cuối tuần này').click();
      assert.equal(await btn('Đặt giờ').count(),0);
      await btn('Trong ngày').click();
      await btn('Đặt giờ').waitFor();
      const date=fixture.trip.start;
      assert.deepEqual(await page.locator('.tm-date-pair input').evaluateAll(items=>items.map(i=>i.value)),[date,date]);
      const submit=page.locator('.tm-create-submit');
      await fits();
      await shot('dates');
      if(width===1440){
        await usable(btn('Đặt giờ'));
        await usable(submit);
      }
      stage='clock';
      await btn('Đặt giờ').press('Enter');
      const hours=page.locator('.tm-saved-hours');
      assert(await hours.evaluate(e=>document.activeElement===e));
      await usable(hours);
      await page.keyboard.press('Tab');
      assert(await hours.locator('input').evaluate(e=>document.activeElement===e));
      const shown=page.locator('.tm-saved-time');
      assert.deepEqual(await shown.allTextContents(),['08:00 – 09:00','09:15 – 10:15']);
      await btn('Giữ làm ý tưởng').click();
      assert.equal(await shown.count(),0);
      await btn('Đặt giờ').click();
      assert.deepEqual(await shown.allTextContents(),['08:00 – 09:00','09:15 – 10:15']);
      await fits();
      await usable(hours);
      if(width===390){
        await page.setViewportSize({width:320,height:650});
        await btn('Giữ làm ý tưởng').click();
        await btn('Đặt giờ').click();
        await fits();
        await usable(hours);
        await shot('compact-clock');
        await page.setViewportSize({width,height:844});
      }
      await shot('clock');
      assert.equal(creates,0);
      stage='create';
      const created=page.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips' && r.request().method()==='POST');
      await submit.click();
      const {id}=await (await created).json();
      await page.waitForURL(url=>url.pathname==='/trips/'+id+'/planner');
      const rows=page.locator('.tm-plan-line .tm-plan-row');
      await rows.nth(1).waitFor();
      await page.reload();
      await rows.nth(1).waitFor();
      const times=await rows.locator('time.tm-tabular-nums').allTextContents();
      assert.deepEqual(times,['08:00','09:15']);
      const activities=(await get('/v1/trips/'+id)).activities;
      assert.deepEqual(activities.map(r=>r.placeId),expected);
      assert(activities.every(r=>r.date===date && r.visit?.minutes===60));
      assert.equal(creates,1);
      assert.equal(writes.length,0);
      await shot('reopened');
      stage='note';
      await page.goto('/explore');
      await btn('Lưu ý tưởng · Uống cà phê ở Đà Lạt').first().click();
      await choose('Cà phê Tùng');
      await sheet.locator('textarea').fill('Ghi chú cá nhân');
      await btn('Lưu ý tưởng riêng').click();
      await sheet.locator('.tm-keep-confirmation').waitFor();
      assert.equal(writes.length,1);
      assert.deepEqual(await saved(),expected);
      assert.equal((await get('/v1/saved-ideas')).items.length,1);
      assert(!JSON.stringify(await get('/v1/trips/'+id)).includes('Ghi chú cá nhân'));
      await env.record({scope:'C20 choices regression',synthetic:true,width,times,confirmed:2,trips:1,reopened:true,privateNoteSeparate:true});
    }catch(e){
      await shot('failed-'+stage);
      console.error('C20 choices',stage,width,e.message.slice(0,320));
      throw e;
    }finally{await page.context().close()}
  }
}
