import assert from 'node:assert/strict';
import {newPlan,ownerOf} from './trip-fixture.mjs';

export async function run({p,wait,record,shot}){
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  const errors=[];
  p.on('pageerror',e=>errors.push(e.name));
  p.setDefaultTimeout(8500);
  const owner=await ownerOf(p);
  const civil=n=>new Date(Date.now()+7*3600000+n*86400000).toISOString().slice(0,10);
  const today=civil(0),tomorrow=civil(1);
  const {id,add}=await newPlan(owner,{title:'Dạo bước bên hồ',startDate:today,endDate:civil(2)});
  await add({title:'Cà phê gần hồ',time:'12:30',placeId:'da-lat',date:today});
  await add({title:'Ngắm sương sớm',time:'06:30',date:tomorrow});
  await p.clock.setFixedTime(new Date(today+'T12:00:00+07:00'));
  const card=p.locator('.tm-trip-hub-card').filter({hasText:'Dạo bước bên hồ'});
  const button=name=>p.getByRole('button',{name,exact:true});
  const overflow=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const capture=async name=>{await wait(300);await overflow();await shot(p,name)};
  try{
    await p.goto('/trips');await card.waitFor();
    for(const width of [1440,1024,390,320]){
      await p.setViewportSize({width,height:width>400?860:844});
      await p.emulateMedia({colorScheme:[1024,390].includes(width)?'dark':'light'});
      await capture('trips-'+width);
      assert.equal(await p.locator('.tm-trips-links a[href="/today"]').count(),1);
      assert.equal(await p.locator('.tm-trips-links a[href="/saved"]').count(),1);
      await button('Tìm chuyến đi').click();
      const input=p.locator('.tm-trip-query input');
      await input.fill('dao buoc Da Lat');await card.waitFor();
      assert.equal(await p.locator('.tm-trip-hub-card').count(),1);
      await input.fill('xx-no-match-xx');
      await p.locator('.tm-empty-search').waitFor();
      await button('Xóa tìm kiếm').click();
      await input.press('Escape');await input.waitFor({state:'hidden'});
      await button('Lịch chuyến đi').click();
      const calendar=p.locator('.tm-travel-month');
      await button('Tháng sau').click();await button('Tháng trước').click();
      await calendar.locator('button[aria-current=date]').click();
      await p.locator('.tm-filter-date').waitFor();
      assert.equal(await p.locator('.tm-travel-month').count(),0);
      assert.equal(await p.locator('.tm-trips-links a[href="/today"]').isVisible(),width<1024);
      await capture('calendar-'+width);
      assert.equal(await card.locator('.tm-primary').getAttribute('href'),'/trips/'+id+'/planner?day='+today);
      assert.equal(await p.locator('.tm-trip-group[data-phase=undated]').count(),0);
      await button('Bỏ lọc').click();await button('Lịch chuyến đi').click();
      await record({width,search:true,calendar:true});
    }
    await card.locator('.tm-day-launch').click();
    const heading=p.locator('#today-stop'),rail=p.locator('.tm-agenda-dates'),agenda=p.locator('.tm-today-agenda');
    await p.locator('.tm-wait-time').waitFor();
    assert.equal(await heading.innerText(),'Cà phê gần hồ');
    assert.match(await p.locator('.tm-wait-time').innerText(),/30/);
    for(const width of [320,390,1024,1440]){
      await p.setViewportSize({width,height:width>400?860:844});
      await p.emulateMedia({colorScheme:[1024,390].includes(width)?'dark':'light'});
      await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
      await capture('today-'+width);
      await rail.locator('button').nth(1).click();
      await agenda.getByText('Ngắm sương sớm',{exact:true}).waitFor();
      assert.equal(await agenda.locator('.tm-focus-stop').count(),0);
      assert.equal(await agenda.locator('.tm-section-line a').getAttribute('href'),'/trips/'+id+'/planner?day='+tomorrow);
      assert.equal(await heading.innerText(),'Cà phê gần hồ');
      await p.locator('.tm-live-label').waitFor();
      assert.match(await agenda.locator('h2').first().innerText(),/Xem trước ngày/);
      if(width<1024){
        const y=async selector=>(await p.locator(selector).first().boundingBox()).y;
        assert.ok(await y('.tm-today-agenda')<await y('.tm-today-shortcuts'));
      }
      await capture('preview-'+width);
      await rail.locator('button').last().click();
      await agenda.getByText('Chưa có điểm dừng trong ngày này.').waitFor();
      await rail.locator('button').first().click();
      await agenda.getByText('Cà phê gần hồ',{exact:true}).waitFor();
      await record({width,preview:true,keptCurrentStop:true});
    }
    assert.deepEqual(errors,[]);
  }catch(error){await shot(p,'failure').catch(()=>{});throw error}
}
