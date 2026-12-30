import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {newPlan,key} from './trip-fixture.mjs';

const local='https://127.0.0.1:4173';
const button=(parent,name)=>parent.getByRole('button',{name,exact:true});
const tomorrow=(delta)=>new Date(Date.now()+7*3600000+delta*86400000).toISOString().slice(0,10);
const titles=['Giày đi bộ','Đèn pin','Áo mưa'];
const bulletinPath='/assets/catalog/outlook.json';

async function checkSize(node){
  assert.ok(await node.evaluate(element=>{
    const box=element.getBoundingClientRect();
    return box.left>=-1 && box.right<=innerWidth+1 && element.scrollWidth<=element.clientWidth+1;
  }),'Content extends outside viewport');
}

async function weather({actor,record,shot},width){
  const p=actor.tab;
  const day=tomorrow(0);
  const trip=await newPlan(actor,{title:'Hồ Xuân Hương hôm nay',startDate:day,endDate:day});
  await trip.add({title:'Dạo hồ',placeId:'da-lat',date:day,time:'10:00'});
  const initial=await trip.read();
  const writes=[],anonymous=[];
  const watch=req=>{
    if(req.method()==='POST' && new URL(req.url()).pathname.startsWith(trip.trip+'/'))writes.push(new URL(req.url()).pathname);
  };
  const issuedAt=Date.now()-120000;
  const sample={placeId:'da-lat',date:day,issuedAt,expiresAt:issuedAt+3600000,rainPercent:61};
  const fixtures=[
    [{...sample,expiresAt:issuedAt+60000,rainPercent:97},{...sample,placeId:'hoi-an'},{...sample,date:tomorrow(1)}],
    [sample,{...sample,rainPercent:4}],
    [sample],
    null,
  ];
  const fake=async route=>{
    const req=route.request(),headers=await req.allHeaders();
    anonymous.push(req.url()===local+bulletinPath && req.method()==='GET' && !headers.authorization && !headers.cookie && !headers.referer);
    const data=fixtures.shift();
    if(!data)return route.fulfill({status:503,json:{}});
    return route.fulfill({json:data});
  };
  p.on('request',watch);
  await p.route('**'+bulletinPath,fake);
  try{
    await p.goto('/today');
    await p.locator('#today-stop').filter({hasText:'Dạo hồ'}).waitFor();
    const rain=p.locator('.tm-day-focus details').filter({hasText:'Nếu trời mưa'});
    await rain.locator('summary').click();
    await rain.getByText(/Đây là tình huống giả định/).waitFor();
    assert.equal(anonymous.length,0);
    assert.doesNotMatch(await rain.innerText(),/\d+%/);
    const check=button(rain,'Kiểm tra bản tin mô phỏng');
    await check.click();
    await rain.getByText(/Bản tin mẫu TripMate đã hết hạn/).waitFor();
    assert.equal(await rain.locator('time').getAttribute('datetime'),new Date(issuedAt).toISOString());
    assert.doesNotMatch(await rain.innerText(),/\d+%/);
    await checkSize(rain);
    await shot(p,'dalat-weather-expired-'+width);
    await check.click();
    await rain.getByText(/Các bản tin mẫu TripMate trùng thời điểm/).waitFor();
    assert.doesNotMatch(await rain.innerText(),/\d+%/);
    await check.click();
    await rain.getByText(/Bản tin mô phỏng · Khả năng mưa 61%/).waitFor();
    assert.match(await rain.innerText(),/Asia\/Ho_Chi_Minh.*chưa xác minh thời tiết thực tế/);
    await shot(p,'dalat-weather-sample-'+width);
    await check.click();
    await rain.getByText(/Chưa tải được bản tin/).waitFor();
    assert.doesNotMatch(await rain.innerText(),/\d+%/);
    assert.deepEqual(anonymous,[true,true,true,true]);
    assert.deepEqual(writes,[]);
    assert.deepEqual(await trip.read(),initial);
    await record({id:'C15-weather',width,simulated:true,expiredSuppressed:true,conflictSuppressed:true,
      failedSuppressed:true,anonymousReads:anonymous.length,calendarWrites:writes.length});
  }finally{
    p.off('request',watch);
    await p.unroute('**'+bulletinPath,fake);
  }
}

export async function checkToday({p:primary,record,shot,login,baseURL},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,local);
  assert.equal(new URL(primary.url()).origin,local);
  // Isolate the automatic pick from other probes' active trips and saved choices.
  const actor=await login(width===390?7:6);
  const p=actor.tab;
  const errors=[];
  p.on('pageerror',e=>errors.push(e.name));
  try{
    assert.equal(new URL(p.url()).origin,local);
    await p.bringToFront();
    await p.setViewportSize({width,height:width===390?844:900});
    const old='Một tuần ở Hội An';
    const upcoming='Đi bộ ở Đà Lạt';
    await newPlan(actor,{title:old,destination:'Hội An',startDate:tomorrow(-12),endDate:tomorrow(-6)});
    const plan=await newPlan(actor,{title:upcoming,startDate:tomorrow(5),endDate:tomorrow(9)});
    const initial=await plan.read();
    const api=plan.trip+'/preparation';
    const detail=()=>call(actor,api+'?details=yes');
    const picker=p.locator('.tm-today-header summary').first();
    const pin=picker.locator('[data-today-pin]');
    await p.goto('/today');
    await picker.filter({hasText:upcoming}).waitFor();
    await picker.click();
    await p.locator('.tm-today-option').filter({hasText:old}).click();
    await picker.filter({hasText:old}).waitFor();
    await pin.waitFor();
    await p.reload();
    await picker.filter({hasText:old}).waitFor();
    await pin.waitFor();
    assert.match(await picker.getAttribute('aria-label'),/Đã ghim/);
    await checkSize(picker);
    const shortcut=p.locator('.tm-today-next-trip').filter({hasText:upcoming});
    await shortcut.waitFor();
    await checkSize(shortcut);
    const nextPath='/trips/'+plan.id+'/planner?day='+tomorrow(5);
    assert.equal(await shortcut.getAttribute('href'),nextPath);
    await shot(p,'dalat-today-pinned-'+width);
    await shortcut.click();
    await p.waitForURL(url=>url.pathname+url.search===nextPath);
    await p.locator('.tm-trip-header').filter({hasText:upcoming}).waitFor();
    await p.locator('.tm-trip-header').getByRole('button',{name:'Về Hôm nay',exact:true}).click();
    await picker.filter({hasText:old}).waitFor();
    await pin.waitFor();
    await record({id:'today-next',width,originalPinKept:true,upcomingPlanner:true});
    await picker.click();
    await button(p,'Tự chọn chuyến đi').click();
    await picker.filter({hasText:upcoming}).waitFor();
    assert.equal(await pin.count(),0);
    await p.getByText('Còn 5 ngày nữa',{exact:true}).waitFor();
    assert.equal(await shortcut.count(),0);
    const prep=p.locator('.tm-day-focus .tm-prep-open');
    await prep.click();
    const dialog=p.locator('.tm-prep-dialog');
    const suggest=button(dialog,'Gợi ý hành lý');
    const openSuggestions=async()=>{
      await suggest.click();
      await dialog.locator('select[name=style]').selectOption('hike');
      await dialog.locator('select[name=weather]').selectOption('rain');
      await dialog.getByText(/Mưa là giả định bạn chọn/).waitFor();
    };
    await openSuggestions();
    const checks=dialog.locator('input[name=pack]');
    for(const check of await checks.all()){
      if(!titles.includes(await check.inputValue()))await check.uncheck();
    }
    assert.equal(await dialog.locator('input[name=pack]:checked').count(),3);
    assert.deepEqual((await detail()).items,[]);
    await checkSize(dialog);
    await shot(p,'dalat-pack-hike-rain-'+width);
    const [result]=await Promise.all([
      p.waitForResponse(r=>new URL(r.url()).pathname===api && r.request().method()==='POST'),
      button(dialog,'Thêm món đã chọn').click(),
    ]);
    assert.equal(result.status(),200);
    const body=result.request().postDataJSON();
    assert.deepEqual(body.titles,[...titles]);
    assert.equal(body.weather,undefined);
    assert.equal(body.style,undefined);
    await dialog.getByText('Đã lưu riêng.',{exact:true}).waitFor();
    const book=await detail();
    assert.deepEqual(book.items.map(row=>row.title).sort(),[...titles].sort());
    assert.ok(book.items.every(item=>item.kind==='pack' && item.daysBefore===1 && !item.done));
    await call(actor,api,body);
    await call(actor,api,{...body,version:book.version,operationId:key()});
    assert.equal((await detail()).items.length,3);
    assert.deepEqual(await plan.read(),initial);
    await p.reload();
    await picker.filter({hasText:upcoming}).waitFor();
    assert.equal(await pin.count(),0);
    await prep.click();
    await openSuggestions();
    for(const title of titles)assert.equal(await checks.evaluateAll((inputs,label)=>inputs.filter(i=>i.value===label).length,title),0);
    await dialog.getByText(/Đã có trong hành lý · 3/).waitFor();
    await shot(p,'dalat-pack-no-duplicates-'+width);
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    // Bringing departure forward moves only relative reminders.
    await plan.apply({action:'dates',startDate:tomorrow(1),endDate:tomorrow(5)});
    await p.reload();
    await prep.filter({hasText:'Cần xem 3'}).waitFor();
    await shot(p,'dalat-pack-due-'+width);
    assert.equal((await detail()).items.length,3);
    assert.deepEqual(errors,[]);
    await record({id:'A37',width,pinAfterReload:true,automaticDays:5,packed:3,duplicates:0,dueTomorrow:3,assumptionStored:false});
    await weather({actor,record,shot},width);
    assert.deepEqual(errors,[]);
  }catch(error){
    await shot(p,'dalat-today-failure-'+width);
    throw error;
  }finally{
    await p.context().close();
    await primary.bringToFront();
  }
}
