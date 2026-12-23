import assert from 'node:assert/strict';
export async function verifyWeekend({p,c,out,login,wait,go,data}){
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
  if(capture){await go('/trips/new');await sizes('first');return;}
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
  const top=results.locator('.tm-week-choice').first();
  await field('origin').selectOption('dinh-doc-lap');
  await field('start').fill('2026-12-26');await field('end').fill('2026-12-27');
  await field('budget').fill('1.000.000');await field('mode').selectOption('Xe khách');
  await field('radius').fill('20');await field('taste').selectOption('Thiên nhiên');
  await search();await results.getByText('Chưa có phương án phù hợp.').waitFor();
  await p.screenshot({path:out+'empty.png'});
  await btn('Bỏ lọc sở thích').click();
  await top.getByText('Dinh Độc Lập',{exact:true}).waitFor();
  assert.match(await top.innerText(),/80.000.*160.000/);
  assert.match(await top.innerText(),/Chưa thể kết luận đủ ngân sách/);
  assert.equal(await top.locator('a').first().getAttribute('href'),'https://dinhdoclap.gov.vn/gio-tham-quan/');
  assert.equal(history.length,0);
  await p.locator('.tm-weekend summary').click();
  await field('fare').fill('100000');await field('room').fill('500000');await field('meals').fill('200000');
  await search();
  assert.match(await top.innerText(),/1.480.000.*1.560.000/);
  await field('basis').selectOption('total');await search();
  await results.getByText('Vượt mức ngay',{exact:false}).waitFor();assert.equal(await top.count(),0);
  await field('basis').selectOption('each');await search();await p.locator('.tm-weekend summary').click();
  await p.evaluate(()=>scrollTo(0,0));await sizes('after');await results.scrollIntoViewIfNeeded();
  await p.screenshot({path:out+'result-350.png'});
  await results.getByText('Bỏ giới hạn khoảng cách',{exact:false}).click();
  await field('taste').selectOption('Thiên nhiên');
  await search();await wait(500);
  const lake=results.locator('.tm-week-choice').filter({hasText:'Hồ Xuân Hương'});await lake.waitFor();
  assert.match(await lake.innerText(),/Chưa xác nhận giá vé/);
  await p.locator('.tm-week-history input').check();
  await p.waitForResponse(r=>r.url().includes('/v1/footprints/visits')).catch(()=>{if(history.length<2)throw Error('Missing own map')});
  await wait(450);assert(history.length>=2);
  assert.match(await results.innerText(),/Đã lưu/);
  await lake.scrollIntoViewIfNeeded();await p.screenshot({path:out+'lake.png'});
  await lake.getByText('Chuyển thành nháp').click();
  await p.locator('.tm-week-draft').waitFor();
  assert.equal(await p.locator('[name=destination]').inputValue(),'Đà Lạt');
  assert.equal(await p.locator('[name=startDate]').inputValue(),'2026-12-26');
  assert.equal(await p.locator('[name=endDate]').inputValue(),'2026-12-27');
  assert(!p.url().includes('2026-12'));assert.equal(mutations.length,0);
  await p.screenshot({path:out+'draft.png'});
  await btn('Quay lại gợi ý').click();await lake.waitFor();
  assert.equal(await field('fare').inputValue(),'100000');
  assert(!(await p.locator('.tm-week-history input').isChecked()));
  await lake.getByText('Chuyển thành nháp').click();
  const save=p.waitForResponse(r=>r.url().endsWith('/v1/trips')&&r.request().method()==='POST');
  await btn('Tạo chuyến đi').click();const response=await save;
  assert.equal(response.status(),200);
  const {id}=await response.json();
  const reload=await p.request.get('/v1/trips/'+id,{headers});assert.equal(reload.status(),200);
  const read=await reload.json();assert.equal(read.activities[0].placeId,'da-lat');assert.equal(read.activities[0].date,'2026-12-26');
  assert(!JSON.stringify(mutations).includes('100000'));assert.equal(mutations.length,1);
  c.weekend={people:2,groupCap:2000000,days:2,nights:1,admission:[80000,160000],includingEstimates:[1480000,1560000],
    noMatch:true,manualRelax:true,optIn:true,privateEstimates:true,keptDates:true,tripCreatedOnce:true,readBack:true};
}
