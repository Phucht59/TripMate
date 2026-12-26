import assert from 'node:assert/strict';
import {ownerOf,newPlan} from './trip-fixture.mjs';

export async function run({p,record,shot,wait}){
 const owner=await ownerOf(p),title='Đi bộ đầu ngày';
 const {date,add,read}=await newPlan(owner,{title,timezone:'Asia/Tokyo'});
 const start=date(1),previous=date(0),time=new Date(start+'T00:05:00+09:00');
 await add({time:'00:10',title:'Hẹn ở Hồ Xuân Hương',placeId:'da-lat',date:start});
 const original=await read();
 const observed={external:0,posts:0},headers=[];
 const location='Cổng thử nghiệm 4681';
 p.on('request',request=>{
  const url=new URL(request.url());
  if(url.pathname.endsWith('/apply')&&request.method()==='POST')observed.posts++;
  if(url.hostname==='www.google.com' || (url.searchParams.has('origin') || (request.postData()??'').includes(location)))observed.external++;
 });
 await p.addInitScript(()=>{
  window.geoCalls=0;
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition(_ok,fail){window.geoCalls++;queueMicrotask(()=>fail({code:1}))}
  }});
 });
 await p.clock.setFixedTime(time);
 await p.setViewportSize({width:390,height:844});p.setDefaultTimeout(8500);
 const focus=p.locator('.tm-day-focus');
 const departure=focus.locator('.tm-when');
 const rain=focus.locator('details').filter({hasText:'Nếu trời mưa'});
 const open=async()=>{
  await p.goto('/today');
  const trigger=p.locator('.tm-today-header summary').first();await trigger.waitFor();
  if(!(await trigger.innerText()).includes(title)){
    await trigger.click();await p.locator('.tm-today-option').filter({hasText:title}).click();
  }
  await p.locator('#today-stop').filter({hasText:'Hẹn ở Hồ Xuân Hương'}).waitFor();
  assert.match(await p.locator('.tm-local-time').innerText(),/00:05/);
 };
 const btn=name=>focus.getByRole('button',{name,exact:true});
 try{
  await open();await departure.locator('summary').click();
  const minutes=departure.locator('input[inputmode=numeric]');
  await minutes.fill('721');assert.match(await departure.innerText(),/720/);
  await minutes.fill('20');assert.ok((await departure.innerText()).includes('23:50 · '+previous.split('-').reverse().join('/')));
  assert.equal(await p.evaluate(()=>window.geoCalls),0);await btn('Dùng vị trí hiện tại').click();
  await departure.getByText(/Không lấy được vị trí/).waitFor();
  assert.equal(await p.evaluate(()=>window.geoCalls),1);
  assert.match(await departure.innerText(),/Chỉ gửi điểm đi và điểm đến cho Google Maps khi bạn mở chỉ đường/);
  await departure.locator('[name=manualOrigin]').fill(location);await wait(180);
  const map=departure.getByRole('link',{name:'Mở chỉ đường'});await map.waitFor();
  assert.equal(new URL(await map.getAttribute('href')).searchParams.get('origin'),location);
  assert.equal(await map.getAttribute('rel'),'noreferrer');assert.equal(observed.external,0);
  await departure.scrollIntoViewIfNeeded();await shot(p,'manual');
  await btn('Xóa điểm đi').click();assert.equal(await map.count(),0);
  await departure.locator('summary').click();assert.deepEqual((await read()).activities,original.activities);
  await record({id:'TM-073',zone:'Asia/Tokyo',minutes:20,arrival:'00:10',leave:'23:50',priorDay:true,denied:1,external:0,calendarWrites:0});
  const sample={placeId:'da-lat',date:start,issuedAt:+time-60000,expiresAt:+time+300000,rainPercent:61};
  await p.route('**/assets/catalog/outlook.json',r=>{
   const req=r.request(),h=req.headers();headers.push(!h.authorization&&!h.cookie&&!h.referer&&!req.postData()&&!new URL(req.url()).search);
   if(headers.length===1)return r.fulfill({status:503,json:{}});
   if(headers.length===2)return r.fulfill({json:[{...sample,expiresAt:+time-1},{...sample,placeId:'ha-long'},{...sample,date:previous}]});
   if(headers.length===3)return r.fulfill({json:[sample]});
   return r.abort('internetdisconnected');
  });
  await rain.locator('summary').click();await rain.locator('.tm-indoor').waitFor();await rain.scrollIntoViewIfNeeded();
  assert.match(await rain.innerText(),/Cà phê/);assert.match(await rain.innerText(),/Chưa có dự báo/);await shot(p,'shelter');
  const check=btn('Kiểm tra bản tin mô phỏng'),down=rain.getByText(/Chưa tải được bản tin/);
  await check.click();await down.waitFor();assert.ok(await rain.locator('.tm-indoor').isVisible());
  await btn('Thử lại').click();await rain.getByText(/Chưa có dự báo/).waitFor();assert.equal(await rain.locator('time').count(),0);
  await check.click();await rain.locator('time').waitFor();assert.match(await rain.innerText(),/61%.*Cập nhật lúc.*00:04/);
  assert.equal(await rain.locator('time').getAttribute('datetime'),new Date(sample.issuedAt).toISOString());await shot(p,'source');
  await check.click();await down.waitFor();assert.doesNotMatch(await rain.innerText(),/61%/);assert.deepEqual(headers,[true,true,true,true]);
  await rain.getByRole('link',{name:'Bình chọn nhóm'}).click();await p.locator('.tm-round-dialog').waitFor();
  await p.keyboard.press('Escape');await open();await rain.locator('summary').click();
  await rain.getByRole('link',{name:'Xem Ý tưởng'}).click();await p.waitForURL('**/planner?ideas=1');
  assert.deepEqual(await read(),original);assert.deepEqual(observed,{external:0,posts:0});
  await record({id:'TM-074',withoutForecast:true,indoorLink:true,staleRejected:true,wrongDayRejected:true,wrongPlaceRejected:true,issuedInTripZone:'00:04',source:'local mock',anonymousReads:4,links:['ideas','round'],calendarWrites:0});
 }catch(e){await shot(p,'failure');throw e}
}
