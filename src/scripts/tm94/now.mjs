import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {ownerOf,newPlan,joinPlan,key} from './trip-fixture.mjs';

const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const title='Hai ngày cùng bạn';
async function checkAutomaticTrip(p,owner,shot,record){
  const draft='Chuyến chưa ấn định ngày';
  await newPlan(owner,{title:draft,startDate:null,endDate:null});
  p.setDefaultTimeout(9000);
  await p.setViewportSize({width:390,height:844});
  await p.goto('/today');
  const picker=p.locator('.tm-today-header summary').first();
  const reset=p.getByRole('button',{name:'Tự chọn chuyến đi',exact:true});
  const automatic=p.locator('.tm-today-choice').filter({hasText:'Ưu tiên chuyến đang diễn ra.'});
  const capture=async name=>{
    const menu=p.locator('.tm-today-header details[open] .tm-action-menu-panel');
    await menu.evaluate(el=>Promise.allSettled(el.getAnimations().map(motion=>motion.finished)));
    assert.equal(await menu.locator('button[aria-pressed=true] svg').count(),1);
    await shot(p,name);
  };
  await picker.click();
  await p.locator('.tm-today-option').filter({hasText:draft}).click();
  await picker.filter({hasText:draft}).waitFor();
  await p.reload();await picker.filter({hasText:draft}).click();
  await reset.waitFor();
  await capture('trip-picker');
  await picker.focus();await p.keyboard.press('Home');
  assert.ok(await reset.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Enter');
  await picker.filter({hasNotText:draft}).click();
  await automatic.waitFor();
  assert.equal(await reset.count(),0);
  await p.reload();await picker.click();await automatic.waitFor();
  await capture('automatic-trip');
  // Directly launching Today from the trip list uses a history override.
  await p.goto('/trips');
  await p.locator('.tm-day-launch').first().click();
  await picker.click();await reset.click();
  await picker.click();await automatic.waitFor();
  await p.reload();await picker.click();await automatic.waitFor();
  await record({manualTripPersisted:true,automaticTripRestored:true,automaticAfterDirectLink:true});
}

async function openToday(tab){
  tab.setDefaultTimeout(9000);
  await tab.bringToFront();
  await tab.clock.setFixedTime(new Date(today+'T19:00:00+07:00'));
  await tab.goto('/today');
  const picker=tab.locator('.tm-today-header summary').first();
  await picker.waitFor();
  if(!(await picker.innerText()).includes(title)){
    await picker.click();await tab.locator('.tm-today-option').filter({hasText:title}).click();
  }
  await tab.locator('.tm-today-timeline').filter({hasText:'Ăn sáng ở chợ'}).waitFor();
  await tab.locator('.tm-day-count').waitFor();
}

export async function run({p,login,record,shot,wait}){
 const owner=await ownerOf(p);
 const {id,date,trip,apply,add,read}=await newPlan(owner,{title,startDate:today,endDate:new Date(Date.parse(today)+86400000).toISOString().slice(0,10)});
 const member=await joinPlan(owner,login,trip,1,'COMPANION');
 const button=name=>p.getByRole('button',{name,exact:true});
 const privateOf=actor=>call(actor,trip+'/private');
 const count=async actor=>(await call(actor,'/v1/memories')).items.filter(m=>m.tripId===id).length;
 const changed=async()=>(await call(member,'/v1/notifications?mode=all')).items.filter(n=>n.type==='schedule' && n.href?.includes('/'+id+'/'));
 const first={title:'Ăn sáng ở chợ',time:'08:00',date:today};
 let tab=p;
 try{
  await add(first,'Nháp cá nhân','meal');await add({title:'Đi dạo bên hồ',date:today,time:'09:15',placeId:'da-lat'},'','lake');
  await add({title:'Tàu sáng mai',date:date(1),time:'07:00'},'','train');
  await apply({action:'check-in',stopId:'lake'});
  const plan=await read();
  const original=await privateOf(member);
  const prior=await changed();
  await checkAutomaticTrip(p,owner,shot,record);
  await p.addInitScript(()=>{
    window.geoCalls=0;
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
      getCurrentPosition(_ok,denied){window.geoCalls++;denied?.({code:1})},
      watchPosition(){window.geoCalls++;return 0}
    }});
  });
  await p.setViewportSize({width:1440,height:900});await openToday(p);
  await p.locator('.tm-overdue-prompt').waitFor();
  assert.equal(await p.locator('#today-stop').textContent(),first.title);
  assert.match(await p.locator('.tm-day-count').innerText(),/1\/2/);
  assert.match(await p.locator('.tm-review-next').innerText(),/Ngày mai.*07:00.*Tàu sáng mai/s);
  assert.equal(await p.locator('.tm-review-next').getAttribute('href'),'/trips/'+id+'/planner?stop=train');
  assert.equal(await p.locator('.tm-skip-today').count(),1);
  await shot(p,'evening-1440');await p.setViewportSize({width:390,height:844});await wait(220);
  const help=p.locator('#tm-today-visit-help');
  await help.waitFor({state:'visible'});
  assert.equal(await button('Đang ở đây').getAttribute('aria-describedby'),'tm-today-visit-help');
  assert.match(await help.innerText(),/Đang ở đây.*chỉ hiện hôm nay, riêng bạn/);
  assert.match(await help.innerText(),/Đã ghé.*kỷ niệm riêng/);
  assert.deepEqual((await privateOf(owner)).visited,['lake']);assert.ok(!(await privateOf(owner)).skipped?.length);
  await shot(p,'evening-390');
  await record({id:'TM-070',clock:'19:00',overdue:'08:00',visited:'09:15',tomorrow:'07:00',automaticWrites:0});
  await button('Đang ở đây').click();await button('Bỏ dấu ở đây').waitFor();
  assert.equal((await privateOf(owner)).arrival.stopId,'meal');assert.deepEqual(await privateOf(member),original);
  assert.equal(await count(owner),1);await shot(p,'arrived');
  await button('Bỏ dấu ở đây').click();await button('Đang ở đây').waitFor();assert.equal((await privateOf(owner)).arrival,undefined);
  await button('Đã ghé').click();
  await button('Chỉ đánh dấu trong phiên này').click();
  assert.equal(await count(owner),1);
  await p.locator('.tm-checkin-receipt button').click();
  for(let attempt=0;attempt<2;attempt++){
    await button('Đã ghé').click();await button('Lưu kỷ niệm riêng').click();await p.locator('.tm-checkin-receipt').waitFor();
    assert.equal(await count(owner),2);assert.equal(await count(member),0);
    assert.deepEqual(await privateOf(member),original);
    await shot(p,'completed');
    await p.locator('.tm-checkin-receipt button').click();
    await p.locator('.tm-overdue-prompt').waitFor();
    assert.equal(await count(owner),1);assert.deepEqual((await privateOf(owner)).visited,['lake']);
    assert.deepEqual(await privateOf(member),original);
  }
  assert.equal(await p.evaluate(()=>window.geoCalls),0);
  await record({id:'TM-071',privacyVisibleBefore:true,arrivalPrivate:true,arrivalUndone:true,completionMemoryCounts:[1,2,1,2,1],otherCount:0,locationCalls:0});
  await button('Bỏ qua · '+first.title).click();
  await button('Hoàn tác bỏ qua · '+first.title).waitFor();
  assert.equal((await privateOf(owner)).skipped[0].stopId,'meal');assert.deepEqual(await privateOf(member),original);
  assert.equal((await read(member)).trip.revision,plan.trip.revision);assert.deepEqual(await changed(),prior);
  await shot(p,'skipped');
  const stamp=p.locator('.tm-last-plan time');
  const before=await stamp.getAttribute('datetime');
  await p.clock.setFixedTime(new Date(today+'T19:07:00+07:00'));
  await p.route('**'+trip,r=>r.fulfill({status:503,json:{code:'authority-unavailable',requestId:key()}}),{times:1});
  await button('Tải lại lịch').click();const copy=p.locator('.tm-last-schedule');await copy.waitFor();
  assert.equal(await stamp.getAttribute('datetime'),before);assert.equal(await copy.locator('li').count(),2);
  assert.match(await copy.innerText(),/Ăn sáng ở chợ/);assert.doesNotMatch(await copy.innerText(),/Nháp cá nhân/);
  assert.equal(await copy.locator('a,button').count(),0);await shot(p,'last');
  await p.locator('.tm-today-content .tm-message button').first().click();
  await button('Hoàn tác bỏ qua · '+first.title).waitFor();
  assert.notEqual(await stamp.getAttribute('datetime'),before);
  await p.route('**'+trip,r=>r.fulfill({status:403,json:{code:'role-denied',requestId:key()}}),{times:1});
  await button('Tải lại lịch').click();await p.locator('.tm-today-content .tm-message').first().waitFor();
  assert.equal(await copy.count(),0);assert.equal(await p.locator('#today-stop').count(),0);
  await record({id:'TM-072',privateSkip:true,otherUnchanged:true,notices:0,unavailable:503,cacheReadOnly:true,retainedAt:'19:00',retryAt:'19:07',denied:403,deniedRetained:false});
  await add({...first,time:'08:15'},'Nháp cá nhân','meal');
  const move={action:'save-stop',stopId:'meal',operationId:key(),baseRevision:(await read()).trip.revision,privateNote:'Nháp cá nhân',
    fields:{...first,time:'09:15',dayIndex:null,placeId:null,sharedNote:''}};
  await apply(move);await apply(move);
  assert.equal((await read()).trip.revision,move.baseRevision+1);
  assert.equal((await changed()).length,1);
  tab=member.tab;await tab.setViewportSize({width:390,height:844});await openToday(tab);
  await tab.locator('.tm-today-history summary').click();
  const history=tab.locator('.tm-today-change');
  assert.equal(await history.count(),1);
  assert.match(await history.innerText(),/08:15 → 09:15/);
  assert.match(await history.ariaSnapshot(),/Giờ cũ 08:15.*Giờ mới 09:15/);
  await history.scrollIntoViewIfNeeded();await shot(tab,'history');
  await tab.goto('/notifications');
  const notice=tab.locator('.tm-notice-row').filter({hasText:first.title});await notice.first().waitFor();
  assert.equal(await notice.count(),1);await shot(tab,'notice');await notice.locator('a').click();
  await tab.waitForURL('**/planner?stop=meal');
  const linked=tab.locator('.tm-plan-row[aria-current=location]');await linked.waitFor();
  const detail=await linked.innerText();
  assert.match(detail,/Ăn sáng ở chợ/);
  assert.match(detail,/Giờ cũ 08:15\. Giờ mới 09:15\./);
  assert.match(detail,/Trước đó 08:15/);
  await shot(tab,'linked');
  await record({id:'TM-075',from:'08:15',to:'09:15',replayed:true,revisions:1,history:1,accessible:true,notice:1,linked:true});
 }catch(e){await shot(tab,'failure');throw e}finally{await member.tab.context().close()}
}
