import assert from 'node:assert/strict';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({login,shot,report,stage}){
  const actor=await login(9),tab=actor.tab;
  tab.setDefaultTimeout(9500);
  await tab.setViewportSize({width:390,height:844});
  const date='2026-12-26',startDate='2026-12-25',timezone='Asia/Ho_Chi_Minh';
  const addTrip=title=>call(actor,'/v1/trips',{operationId:key(),title,destination:'Đà Lạt',
    timezone,startDate,endDate:date,savedPlaceIds:[]});
  const title='Chuyến xe đêm';
  const {id}=await addTrip(title),path='/v1/trips/'+id,url=path+'/apply';
  const ids=[key(),key(),key(),key()];
  const save=(i,time,baseRevision)=>call(actor,url,{action:'save-stop',operationId:key(),stopId:ids[i],baseRevision,fields:{
    title:['Xe đến Đà Lạt','Đi bộ ven hồ','Ăn sáng','Ghé bảo tàng'][i],location:'Đà Lạt',placeId:null,time,date:i===0?startDate:i===3?null:date,
    dayIndex:null,sharedNote:'',visit:{minutes:60}},privateNote:''});
  await save(0,'23:30',1);await save(1,'08:00',2);await save(2,'08:15',3);await save(3,null,4);
  await call(actor,url,{action:'alternative',mode:'link',stopId:ids[1],ideaId:ids[3],baseRevision:5,operationId:key()},'POST',422);
  const clock=async time=>{
    await tab.clock.setFixedTime(new Date(date+'T'+time+':00+07:00'));
    await tab.goto('/today');await tab.locator('#today-stop').waitFor();
  };
  const hero=async text=>tab.locator('#today-stop').filter({hasText:text}).waitFor();
  await tab.clock.setFixedTime(new Date('2026-12-24T12:00:00+07:00'));
  await tab.goto('/today');
  await tab.locator('.tm-need-pin').waitFor();await shot('preparing',tab);
  await tab.locator('.tm-need-pin').click();await tab.waitForURL('**/planner?stop='+ids[0]);
  await clock('00:15');await hero('Xe đến Đà Lạt');await tab.locator('.tm-live-duration').filter({hasText:'Từ hôm qua'}).waitFor();
  assert.match(await tab.locator('.tm-live-duration').innerText(),/08:00/);await shot('night',tab);
  if(stage==='arrival'){
    const other=await login(9),outside=await login(8);
    const current=()=>call(actor,path+'/private');
    const count=async()=>(await call(actor,'/v1/memories')).items.filter(m=>m.tripId===id).length;
    const arrive=tab.locator('.tm-arrival'),finish=tab.getByRole('button',{name:'Đã xong',exact:true});
    const click=async control=>{
      const posted=tab.waitForResponse(r=>r.url().endsWith(url)&&r.request().method()==='POST');
      await control.click();const response=await posted;assert.equal(response.status(),200);
      return response.request().postDataJSON();
    };
    const first=await click(arrive);await finish.waitFor();
    await call(other,url,first);
    assert.equal((await current()).arrival.stopId,ids[0]);assert.equal(await count(),0);
    await call(outside,path+'/private',undefined,'GET',404);
    assert(!JSON.stringify(await call(actor,path)).includes(first.operationId));
    await call(actor,url,{...first,operationId:key(),stopId:ids[3]},'POST',422);
    await call(actor,url,{...first,operationId:key(),action:'skip-today'},'POST',409);
    await tab.reload();await finish.waitFor();await shot('arrived',tab);
    await click(arrive);await finish.waitFor({state:'hidden'});
    assert(!(await current()).arrival);
    const second=await click(arrive);await finish.waitFor();
    await call(other,url,{...first,operationId:key(),undoOf:first.operationId},'POST',409);
    await call(other,url,{action:'check-in',baseRevision:5,operationId:key(),arrivalId:first.operationId,stopId:ids[0]},'POST',409);
    assert.equal((await current()).arrival.operationId,second.operationId);
    const completed=await click(finish);
    await call(other,url,completed);await hero('Đi bộ ven hồ');
    assert.equal(await count(),1);assert(!(await current()).arrival);
    assert.equal((await call(actor,path)).trip.revision,5);
    await shot('done',tab);report.arrival={overnight:true,private:true,stale:409,undo:true,visits:1,revision:5};
    return;
  }
  const skip=tab.locator('.tm-skip-today').first();await skip.click();await hero('Đi bộ ven hồ');
  assert.equal((await call(actor,path+'/private')).skipped[0].stopId,ids[0]);
  await skip.click();await hero('Xe đến Đà Lạt');
  await clock('00:30');await hero('Đi bộ ven hồ');assert.equal(await tab.locator('.tm-today-timeline li').count(),2);
  await tab.locator('.tm-today-timeline time').filter({hasText:'08:15'}).waitFor();await shot('before',tab);
  await save(2,'09:15',5);
  await call(actor,url,{action:'alternative',mode:'link',stopId:ids[1],ideaId:ids[3],baseRevision:6,operationId:key()});
  await addTrip('Lịch song song');
  await clock('07:40');const menu=tab.locator('.tm-today-header summary').first();await menu.click();
  await tab.locator('.tm-today-option').filter({hasText:title}).first().click();
  await hero('Đi bộ ven hồ');await tab.reload();await hero('Đi bộ ven hồ');
  await tab.locator('.tm-today-timeline time').filter({hasText:'09:15'}).waitFor();
  assert(!(await tab.locator('.tm-today-timeline').innerText()).includes('08:15'));
  await menu.click();await tab.locator('.tm-today-choice').filter({hasText:'bạn đã chọn'}).waitFor();await shot('choice',tab);await menu.click();
  await tab.getByText('Nếu trời mưa',{exact:true}).click();const link=tab.locator('.tm-rain-preview');
  await link.scrollIntoViewIfNeeded();await shot('rain',tab);await link.click();
  await tab.getByRole('button',{name:'Xem trước khi đổi'}).waitFor();
  assert.equal(await tab.locator('[name=activeStop]').inputValue(),ids[1]);
  assert.equal(await tab.locator('[name=alternativeStop]').inputValue(),ids[3]);
  await shot('open',tab);
  if(stage==='location'){
    await tab.addInitScript(()=>{
      window.fixtureCalls=0;
      Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
        getCurrentPosition(ok,deny){window.fixtureCalls++;deny({code:1})},
      }});
    });
    let sent=false;
    const origin='Quay-kiem-thu-4391';
    tab.on('request',r=>{if(r.url().includes(origin)||r.postData()?.includes(origin))sent=true});
    await clock('07:40');await hero('Đi bộ ven hồ');
    const panel=tab.locator('.tm-when');
    await panel.locator('summary').click();
    const locate=panel.getByRole('button',{name:'Dùng vị trí hiện tại'});
    await locate.waitFor();assert.equal(await tab.evaluate(()=>window.fixtureCalls),0);
    await locate.click();await panel.getByText(/Không lấy được vị trí/).waitFor();
    assert.equal(await tab.evaluate(()=>window.fixtureCalls),1);
    await panel.locator('[name=manualOrigin]').fill(origin);
    const directions=panel.getByRole('link',{name:'Mở chỉ đường'});
    const target=new URL(await directions.getAttribute('href'));
    assert.equal(target.searchParams.get('origin'),origin);
    assert.equal(target.searchParams.get('destination'),'Đà Lạt');
    await panel.scrollIntoViewIfNeeded();await shot('manual',tab);
    await panel.locator('summary').click();await panel.locator('[name=manualOrigin]').waitFor({state:'detached'});
    await panel.locator('summary').click();assert.equal(await panel.locator('[name=manualOrigin]').inputValue(),'');
    assert.equal(sent,false);report.geolocation={calls:1,denied:true,manualOrigin:true,transmitted:false};
  }
  await clock('08:30');await hero('Đi bộ ven hồ');await tab.locator('.tm-live-duration').filter({hasText:'09:15'}).waitFor();
  await shot('active',tab);
  await clock('09:00');await hero('Ăn sáng');
  assert(report.screens.every(s=>s.overflow===0));
  report.overnight={zone:timezone,until:'00:30',next:'08:00',moved:'09:15',privateSkip:true,rainLink:true};
}
