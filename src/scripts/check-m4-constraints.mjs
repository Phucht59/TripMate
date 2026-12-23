import assert from 'node:assert/strict';
export async function verifyConstraints({p,c,out,go,data,wait}){
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();
  const headers={authorization:(await watch).headers().authorization};
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const call=async(url,body,status=200)=>{
    const res=await p.request.fetch(url,{headers,method:body?'POST':'GET',data:body});
    assert.equal(res.status(),status,url+' '+res.status());return res.json();
  };
  const date='2026-12-26',endDate='2026-12-27';
  const {id}=await call('/v1/trips',{operationId:key(),savedPlaceIds:[],startDate:date,endDate,timezone:'Asia/Ho_Chi_Minh',title:'Cuối tuần cùng cả nhà',destination:'Đà Lạt'});
  const path='/trips/'+id+'/planner?day='+date,trip='/v1/trips/'+id;
  const read=()=>call(trip);
  const apply=async(fields,status)=>call(trip+'/apply',{operationId:key(),baseRevision:(await read()).trip.revision,...fields},status);
  const names=['Tàu đi Trại Mát','Tham quan vườn dâu','Dã ngoại buổi trưa','Dạo quanh hồ','Nhận phòng','Chợ đêm'];
  const ids=['train','berry','lunch','lake','hotel','market'];
  const times=['08:00','09:30','11:30','13:00','15:00','18:00'];
  for(const [i,stopId] of ids.entries())await apply({action:'save-stop',stopId,privateNote:'',fields:{
    title:names[i],time:times[i],date,dayIndex:null,placeId:null,location:names[i],sharedNote:'',
    visit:{minutes:[60,110,80,100,40,140][i],...(i===1 && {windows:[]}),...(i===4 && {windows:[{open:'16:00',close:'22:00'}]})}
  }});
  const start=await read();
  const row=p.locator('.tm-plan-step .tm-plan-row');
  const editor=p.locator('form.tm-activity-note');
  const review=p.locator('.tm-day-review');
  await go(path);await row.first().waitFor();
  const capture=process.argv.includes('--capture');
  for(const width of [1440,1280,768,390,350]){
    await p.setViewportSize({width,height:width>=1200?900:844});await p.emulateMedia({colorScheme:width===390?'dark':'light'});await wait(440);
    await p.screenshot({path:out+(capture?'first':'after')+'-'+width+'.png'});
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    data.metrics.push({width,overflow});assert(overflow<2);
  }
  if(capture)return;
  await review.locator('summary').click();
  const copy=await review.innerText();
  assert.match(copy,/2 hoạt động ngoài/);
  assert.match(copy,/5 chặng chưa tính/);
  assert.doesNotMatch(copy,/Dự tính từ 10 giờ/);
  assert.match(copy,/Đóng cả ngày/);
  assert.match(copy,/Ngoài khung giờ đã nhập/);
  await p.screenshot({path:out+'detail.png'});
  await review.getByRole('button',{name:/Nhận phòng/}).click();
  await editor.waitFor();
  assert.equal(await editor.locator('.tm-writing-title input').inputValue(),names[4]);
  await editor.locator('.tm-slot-date').click();
  await editor.locator('.tm-slot-editor button').filter({hasText:'Ngày 2'}).last().click();
  await editor.getByText('Ngày đã đổi.',{exact:false}).waitFor();
  await p.screenshot({path:out+'date.png'});
  assert.deepEqual(await read(),start);
  c.summary={closed:1,outside:1,unestimated:5,busy:false,dateRecheck:true};
  await p.setViewportSize({width:1440,height:900});
  await go(path);
  if(await editor.count())throw Error('dirty draft retained in this session');
  await row.first().click();
  await editor.locator('.tm-visit-fields summary').click();
  const builder=editor.locator('.tm-window-builder');
  await builder.locator('select').selectOption('departure');
  await builder.locator('input[type=time]').fill('09:00');
  const use=builder.getByRole('button');
  await builder.locator('input[inputmode=numeric]').fill('61');
  assert(await use.isDisabled());
  await builder.locator('input[inputmode=numeric]').fill('30');
  await use.scrollIntoViewIfNeeded();await wait(400);
  assert.match(await builder.innerText(),/08:30–09:30/);
  await p.screenshot({path:out+'window.png'});
  await use.click();
  assert.equal(await editor.locator('.tm-slot-time input').inputValue(),'08:30');
  assert.deepEqual(await read(),start);
  await p.locator('.tm-plan-save button[type=submit]').click();
  await editor.waitFor({state:'detached'});
  await go(path);await row.first().waitFor();
  const saved=await read();
  assert.equal(saved.trip.revision,start.trip.revision+1);
  assert.equal(saved.activities[0].time,'08:30');
  assert.deepEqual(saved.activities[0].visit,{minutes:60,windows:[{open:'08:30',close:'09:30'}]});
  assert.match(await row.first().innerText(),/08:30–09:30/);
  await p.screenshot({path:out+'saved.png'});
  await apply({action:'save-stop',stopId:'market',privateNote:'',fields:{
    title:names[5],time:times[5],date,dayIndex:null,placeId:null,location:names[5],sharedNote:'',visit:{minutes:210}
  }});
  await go(path);await review.locator('summary').click();
  assert.match(await review.innerText(),/Dự tính từ 10 giờ/);
  c.denseAt600=true;
  c.departure={minutesEarly:30,reloaded:true,writes:1};
}
