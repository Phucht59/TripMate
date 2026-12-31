import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from '../m6-pilot.mjs';
import {newPlan,ownerOf} from './trip-fixture.mjs';

export async function checkRest({p,record,shot,baseURL},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  const fixture=JSON.parse(await readFile(new URL('./fixtures/companion.json',import.meta.url),'utf8'));
  const {start,end,day1:[lake,coffee]}=fixture.trip;
  const scenario=fixture.cases.find(c=>c.id==='rest');
  const owner=await ownerOf(p);
  const {id,trip,add,read}=await newPlan(owner,{title:'Ngày thảnh thơi',startDate:start,endDate:end});
  const endpoint=trip+'/day-preferences';
  const prefs=()=>call(owner,endpoint);
  const button=(node,name)=>node.getByRole('button',{name,exact:true});
  const day=p.locator('.tm-day-start');
  const pick=day.locator('.tm-day-choice .tm-start-saved');
  const action=name=>button(day,name);
  const muted=day.getByText('Đã tắt nhắc riêng cho ngày này.',{exact:true});
  const menu=p.locator('.tm-plan-toolbar .tm-action-menu').filter({has:p.locator('summary[aria-label="Quản lý chuyến đi"]')});
  const checkQuiet=async()=>{
    assert.equal(await day.locator('.tm-day-choice,.tm-schedule-idea').count(),scenario.expect.nudgeCount);
    assert.equal(await day.getByText('Bạn muốn bắt đầu ngày này ở đâu?',{exact:true}).count(),0);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const state=await read();
    assert.equal(state.activities.filter(row=>row.date===end).length,scenario.expect.autoAddedStops);
    assert.equal(state.activities.length,2);
  };
  const update=async control=>{
    const response=p.waitForResponse(r=>r.url()===baseURL+endpoint && r.request().method()==='POST');
    await control.click();
    const result=await response;
    assert.equal(result.status(),200);
    return result.json();
  };
  const inMenu=async name=>{
    await menu.locator('summary').first().click();
    return update(button(menu,name));
  };
  const changeNote=note=>add({title:coffee.title,date:start,time:coffee.time,sharedNote:note},'',coffee.id);
  await p.bringToFront();
  try{
    await add({title:lake.title,date:start,time:lake.time,placeId:'da-lat'},'',lake.id);
    await changeNote('');
    const before=(await read()).trip.revision;
    // Start in January, on a date shared by both device and trip time zones.
    await p.clock.setFixedTime(new Date(start+'T16:05:00+07:00'));
    await p.goto('/trips');
    await p.locator('a[href^="/trips/'+id+'/planner"]').first().waitFor();
    await button(p,'Lịch chuyến đi').click();
    await p.locator('.tm-travel-month .tm-month-days button').nth(Number(end.slice(-2))-1).click();
    await p.locator('.tm-filter-date').waitFor();
    await p.locator('a[href="/trips/'+id+'/planner?day='+end+'"]').first().click();
    await p.locator('.tm-plan-day-list button[aria-current=date]').filter({hasText:'03/01'}).waitFor();
    const scope=day.getByText('Bản đồ đang hiển thị các điểm của cả chuyến.',{exact:true});
    if(width<1024)await button(p,'Xem bản đồ').click();
    await scope.waitFor();
    if(width<1024)await button(p,'Ẩn bản đồ').click();
    await pick.waitFor();
    const first=await pick.getAttribute('aria-label');
    // The map still uses “Điểm tiếp theo”. The day suggestion should be
    // reachable by its visible label, including when using voice control.
    const nextSuggestion=action('Gợi ý khác');
    assert.equal((await nextSuggestion.innerText()).trim(),'Gợi ý khác');
    await nextSuggestion.click();
    assert.notEqual(await pick.getAttribute('aria-label'),first);
    assert.deepEqual((await update(action('Đừng nhắc ngày này'))).muted,[end]);
    await muted.waitFor();
    await checkQuiet();
    assert.deepEqual((await update(action('Đánh dấu ngày nghỉ'))).rest,[end]);
    await action('Đổi').waitFor();
    assert.equal((await read()).trip.revision,before);
    await p.reload();
    await action('Đổi').waitFor();
    await p.locator('.tm-plan-day-list button[aria-current=date]').filter({hasText:'Ngày nghỉ'}).waitFor();
    await checkQuiet();
    await shot(p,'dalat-rest-'+width);
    await record({id:'A25',width,filteredDay:end,scopeVisible:true,alternative:true,restReloaded:true,autoAddedStops:0});
    await changeNote('Mang bình nước');
    await p.reload();
    await action('Đổi').waitFor();
    await checkQuiet();
    assert.equal((await read()).activities.find(row=>row.id===coffee.id).sharedNote,'Mang bình nước');
    assert.deepEqual((await update(action('Đổi'))).rest,[]);
    await muted.waitFor();
    await changeNote('Đã chuẩn bị bình nước');
    await p.reload();
    await muted.waitFor();
    await checkQuiet();
    assert.deepEqual((await prefs()).muted,[end]);
    await action('Xem gợi ý lần này').click();
    await pick.waitFor();
    await p.reload();
    await muted.waitFor();
    await checkQuiet();
    await record({id:'C10',width,unrelatedNoteEdits:2,dismissedAfterReload:true,onceOnly:true});
    assert.deepEqual((await inMenu('Bỏ ẩn gợi ý ngày này')).muted,[]);
    await pick.waitFor();
    assert.equal((await inMenu('Chỉ khi tôi hỏi trong chuyến này')).askOnly,true);
    await action('Xem gợi ý lần này').waitFor();
    await p.reload();
    await action('Xem gợi ý lần này').waitFor();
    await checkQuiet();
    await action('Thêm hoạt động').waitFor();
    await action('Xem gợi ý lần này').click();
    await pick.waitFor();
    assert.equal((await inMenu('Bật lại gợi ý chuyến này')).askOnly,false);
    await action('Đừng nhắc ngày này').waitFor();
    await record({id:'C03',width,askOnlyReloaded:true,manualActions:true,restored:true});
  }finally{await p.clock.setFixedTime(new Date())}
}
