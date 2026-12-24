import assert from 'node:assert/strict';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,shot,login,report}){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const owner={tab:p,headers:{authorization:(await auth).headers().authorization}},second=await login(0);
  const date='2026-12-26';
  const {id}=await call(owner,'/v1/trips',{operationId:key(),title:'[QA] Trễ 45 phút',destination:'Đà Lạt',
    timezone:'Asia/Ho_Chi_Minh',startDate:date,endDate:'2026-12-27',savedPlaceIds:[]});
  const path='/v1/trips/'+id,url=path+'/apply',read=()=>call(owner,path);
  const times=['06:00','08:00','09:15','11:00'],ids=times.map(key);
  for(const [i,title] of ['Đón bình minh','Đi bộ','Ăn sáng','Vé vào cửa'].entries()){
    await call(owner,url,{action:'save-stop',operationId:key(),stopId:ids[i],baseRevision:i+1,fields:{
      title,location:title,placeId:null,time:times[i],date,dayIndex:null,sharedNote:'',
      visit:{minutes:60,...(i===3 && {windows:[{open:'11:00',close:'12:00'}]})}},privateNote:''});
  }
  const lock=(i,baseRevision,locked)=>call(second,url,{action:'set-time-lock',baseRevision,operationId:key(),stopId:ids[i],locked});
  await lock(3,5,true);
  await p.clock.setFixedTime(new Date('2026-12-26T07:40:00+07:00'));
  await p.setViewportSize({width:390,height:844});await p.goto('/trips/'+id+'/planner?day='+date);
  const form=p.locator('.tm-delay-day'),open=p.locator('.tm-start-delay');
  await open.click();
  const first=form.locator('[name=delayFrom]'),travel=form.locator('[name=delayTravel]'),minutes=form.locator('[name=lateMinutes]');
  const submit=form.locator('.tm-primary');
  assert.equal(await first.inputValue(),ids[1]);assert(await submit.isDisabled());
  if(process.env.TRIPMATE_STAGE==='adjust'){
    let revision=6;
    await p.setViewportSize({width:320,height:780});
    for(const kind of ['shorten','later','skip','swap']){
      if(revision!==6){await p.reload();await open.click()}
      await travel.fill(kind==='swap'?'0':'15');
      await form.locator('.tm-delay-options summary').click();
      await form.locator('[name=delayKind]').selectOption(kind);
      const target=form.locator('[name=delayTarget]');
      await target.selectOption(ids[3]);await form.getByText(/Không thay đổi điểm ưu tiên/).waitFor();
      assert(await submit.isDisabled());
      await target.selectOption(ids[kind==='later'||kind==='skip'?2:1]);
      await form.locator('.tm-delay-preview').waitFor();
      await submit.scrollIntoViewIfNeeded();await shot(kind);
      const sending=p.waitForResponse(r=>r.url().endsWith(url)&&r.request().method()==='POST');
      await submit.click();const result=await sending;assert.equal(result.status(),200);
      const input=result.request().postDataJSON();await call(owner,url,input);
      const state=await read();assert.equal(state.trip.revision,++revision);
      const item=i=>state.activities.find(row=>row.id===ids[i]);
      assert.equal(item(0).time,'06:00');assert.equal(item(3).time,'11:00');
      if(kind==='shorten'){assert.equal(item(1).visit.minutes,30);assert.equal(item(2).time,'09:30')}
      if(kind==='later'||kind==='skip'){assert.equal(item(2).time,null);assert.equal(item(2).date,kind==='later'?'2026-12-27':null)}
      if(kind==='swap'){assert.equal(item(2).time,'08:45');assert.equal(item(1).time,'09:45')}
      const undo=p.locator('.tm-undo-order');await undo.waitFor();
      const undoing=p.waitForResponse(r=>r.url().endsWith(url)&&r.request().method()==='POST');
      await undo.click();assert.equal((await undoing).status(),200);
      const restored=await read();assert.equal(restored.trip.revision,++revision);
      for(const [i,time] of times.entries()){
        const row=restored.activities.find(stop=>stop.id===ids[i]);
        assert.equal(row.time,time);assert.equal(row.date,date);assert.equal(row.visit.minutes,60);
      }
    }
    report.adjustments={revision,undo:4,locked:true,keptPrevious:true};
    assert(report.screens.every(s=>s.overflow===0));
    return;
  }
  await travel.fill('15');
  assert.match(await form.innerText(),/giờ cố định/);await shot('locked');
  await travel.fill('0');
  assert.match(await form.innerText(),/09:45/);
  await form.getByRole('button',{name:'Dời cả phần sau'}).click();
  assert.match(await form.innerText(),/10:00/);await shot('shift');
  await form.getByRole('button',{name:'Tận dụng giờ trống'}).click();
  await lock(2,6,true);
  const commit=async(code)=>{
    const pending=p.waitForResponse(r=>r.url().endsWith(url)&&r.request().method()==='POST');
    await submit.click();const response=await pending;assert.equal(response.status(),code);return response.request().postDataJSON();
  };
  const stale=await commit(409);
  const refresh=form.getByRole('button',{name:'Tính lại theo lịch mới'});
  await refresh.waitFor();assert.equal(await minutes.inputValue(),'45');await shot('conflict');
  await refresh.click();assert(await submit.isDisabled());
  await call(owner,url,{...stale,operationId:key(),baseRevision:7},'POST',409);
  await lock(2,7,false);
  await p.reload();await open.click();await travel.fill('0');
  const applied=await commit(200);await form.waitFor({state:'hidden'});
  await call(owner,url,applied);
  const changed=await read();assert.equal(changed.trip.revision,9);
  const values=plan=>ids.map(id=>plan.activities.find(row=>row.id===id).time);
  assert.deepEqual(values(changed),['06:00','08:45','09:45','11:00']);
  const undo=p.locator('.tm-undo-order');await undo.waitFor();await shot('changed');
  const undone=p.waitForResponse(r=>r.url().endsWith(url)&&r.request().method()==='POST');
  await undo.click();assert.equal((await undone).status(),200);
  const restored=await read();assert.deepEqual(values(restored),times);
  await call(owner,url,{...applied,baseRevision:10,operationId:key(),expected:applied.expected.map((v,i)=>i===1?{...v,time:'09:00'}:v)},'POST',409);
  await call(owner,url,{...applied,baseRevision:10,operationId:key(),intent:{...applied.intent,first:ids[0]}},'POST',422);
  const replay={...applied,baseRevision:10,operationId:key()};
  await call(owner,url,replay);
  await lock(1,11,true);
  await call(owner,url,{action:'undo-order',operationId:key(),baseRevision:11},'POST',409);
  assert.deepEqual(values(await read()),values(changed));
  await p.setViewportSize({width:320,height:760});
  await p.goto('/today');await p.locator('.tm-today-header summary').first().click();
  await p.locator('.tm-today-option').filter({hasText:'Trễ 45 phút'}).first().click();
  await p.locator('.tm-today-timeline time').filter({hasText:'08:45'}).waitFor();
  const today=p.locator('.tm-today-delay');await today.scrollIntoViewIfNeeded();await shot('today');
  await today.click();await form.waitFor();await shot('from-today');
  assert.equal(await first.inputValue(),ids[1]);
  report.delay={today:true,times,preview:values(changed),reverted:values(restored),lateUndo:409,concurrent:409,past:422,expectedMismatch:409};
  assert(report.screens.every(s=>s.overflow===0));
}
