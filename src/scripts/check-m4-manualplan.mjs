import assert from 'node:assert/strict';
export async function verifyManualPlan({p,c,out,login,wait,go,data}){
  const capture=process.argv.includes('--capture');
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.clock.setFixedTime(new Date('2026-12-22T07:40:00+07:00'));
  await go('/trips');
  const headers={authorization:(await watch).headers().authorization};
  const sizes=async(prefix)=>{
    for(const width of [1440,1280,768,390,350]){
      await p.setViewportSize({width,height:width>1000?900:844});await p.emulateMedia({colorScheme:width===390?'dark':'light'});await wait(400);
      await p.screenshot({path:out+prefix+'-'+width+'.png'});
      const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      data.metrics.push({prefix,width,overflow});assert(overflow<2);
    }
  };

  await p.setViewportSize({width:1440,height:900});
  const mutations=[],history=[];
  p.on('request',r=>{
    if(r.url().includes('/v1/footprints'))history.push(true);
    if(new URL(r.url()).pathname.startsWith('/v1/trips') && r.method()==='POST')mutations.push(r.postDataJSON());
  });
  await p.getByText('Cuối tuần đi đâu?',{exact:true}).click();
  const field=name=>p.locator('.tm-weekend [name='+name+']');
  const btn=name=>p.getByRole('button',{name,exact:true}).first();
  const search=async()=>{await btn('Tìm phương án').click();await wait(420)};
  const results=p.locator('#weekend-results');
  await field('origin').selectOption('dinh-doc-lap');
  await field('start').fill('2026-12-26');await field('end').fill('2026-12-28');
  await field('people').fill('5');await field('budget').fill('2.000.000');await field('mode').selectOption('Xe khách');
  await field('taste').selectOption('Thiên nhiên');
  await p.locator('.tm-weekend summary').click();
  await field('fare').fill('2000000');await field('room').fill('1500000');await field('meals').fill('200000');
  await search();
  const lake=results.locator('.tm-week-choice').filter({hasText:'Hồ Xuân Hương'});
  await lake.getByText('Chuyển thành nháp').click();
  const draft=p.locator('.tm-week-draft');
  await draft.waitFor();await wait(440);
  assert.match(await draft.innerText(),/8.000.000/);
  if(capture){await sizes('first');return}
  await sizes('after');
  await p.setViewportSize({width:1440,height:900});
  await btn('Xếp giờ trước khi tạo chuyến').click();
  const form=p.locator('.tm-manual-agenda'),rows=form.locator('fieldset');
  const input=rows.first().locator('input[type=time]'),save=p.locator('.tm-create-submit');
  await form.locator(':scope > label input[type=time]').fill('09:00');
  await input.fill('07:30');
  assert(await save.isDisabled());
  assert.match(await form.innerText(),/trước giờ bạn muốn/);
  await input.fill('10:00');
  const add=async(name,time)=>{
    await form.getByRole('button',{name:'Thêm hoạt động'}).click();
    await rows.last().locator('label>input:not([type])').fill(name);
    await rows.last().locator('input[type=time]').fill(time);
  };
  await add('Cà phê cùng nhóm · chưa chọn quán','10:30');
  const day=rows.last().locator('input[type=number]').first();
  await day.fill('1');
  assert(await save.isDisabled());assert.match(await form.innerText(),/trùng nhau/);
  await day.fill('2');
  await add('Dạo vườn · cần kiểm tra giờ và thời tiết','11:00');
  const extra=form.locator('input[inputmode=numeric]');
  await extra.fill('2200000');assert(await save.isDisabled());assert.match(await form.innerText(),/vượt ngân sách/);
  await extra.scrollIntoViewIfNeeded();await wait(320);await p.screenshot({path:out+'over.png'});
  await extra.fill('400000');assert.match(await form.innerText(),/8.400.000/);
  assert(await save.isEnabled());
  await btn('Bỏ lịch nháp').click();assert.equal(await form.count(),0);
  await btn('Khôi phục lịch nháp').click();assert.equal(await rows.count(),3);
  assert.equal(await extra.inputValue(),'400000');
  await p.setViewportSize({width:350,height:844});await wait(450);
  await rows.nth(1).scrollIntoViewIfNeeded();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.screenshot({path:out+'edit.png'});
  assert.equal(mutations.length,0);
  const pending=p.waitForResponse(r=>r.url().endsWith('/v1/trips') && r.request().method()==='POST');
  await save.click();
  const response=await pending;
  assert.equal(response.status(),200);
  const {id}=await response.json();
  assert.equal(mutations.length,1);
  const body=mutations[0];
  assert.equal(body.agenda.length,3);
  for(const forbidden of ['09:00','400000','2000000','1500000','limit','earliest','extra','budget','people'])assert(!JSON.stringify(body).includes(forbidden));
  const send=data=>p.request.post('/v1/trips',{headers,data});
  const replay=await send(body);assert.equal(replay.status(),200);assert.equal((await replay.json()).id,id);
  const patch=async change=>{
    const altered=structuredClone(body);altered.operationId=crypto.randomUUID().replaceAll('-','').slice(0,20);
    Object.assign(altered.agenda[1],change);
    const r=await send(altered);assert([400,422].includes(r.status()));return r.status();
  };
  const overlap=await patch({day:1}),outside=await patch({day:4}),badTime=await patch({time:'23:45'});
  const read=await (await p.request.get('/v1/trips/'+id,{headers})).json();
  assert.equal(read.trip.revision,1);
  assert.deepEqual(read.activities.map(s=>[s.date,s.time]),[['2026-12-26','10:00'],['2026-12-27','10:30'],['2026-12-28','11:00']]);
  await go('/trips/'+id+'/planner?day=2026-12-27');
  await p.locator('.tm-plan-row').filter({hasText:'Cà phê cùng nhóm'}).waitFor();
  await p.screenshot({path:out+'day2.png'});
  c.manual={days:3,people:5,startsAfter:'09:00',base:8000000,limit:10000000,acceptedEstimate:8400000,
    tooEarly:true,overBudget:true,overlap,outside,badTime,privateFieldsExcluded:true,sameTripOnRetry:true,revision:1,reloaded:true};
}
