import assert from 'node:assert/strict';
export async function verifyPhases({c,out,login,wait,data}){
  const capture=process.argv.includes('--capture');
  const {tab,headers}=await login(9);
  tab.on('pageerror',error=>data.errors.push(error.name));
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const post=async(endpoint,fields)=>{
    const response=await tab.request.post(endpoint,{headers,data:{operationId:key(),...fields}});
    assert.equal(response.status(),200,endpoint+' '+response.status());
    return response.json();
  };
  const run=async(name,time,screen=false)=>{
    await tab.clock.setFixedTime(new Date(time+':00+07:00'));
    await tab.setViewportSize({width:1440,height:900});
    await tab.goto('/today');
    await tab.locator(name==='empty'?'.tm-first-journey':'[data-today-backdrop]').waitFor();
    await wait(550);
    if(!capture)await tab.locator('[data-phase="'+name+'"]').first().waitFor();
    for(const width of screen?[1440,1280,768,390,350]:[1440,390]){
      await tab.setViewportSize({width,height:width>1000?900:844});await tab.emulateMedia({colorScheme:width===390?'dark':'light'});await wait(280);
      await tab.screenshot({path:out+(capture?'first':'after')+'-'+name+'-'+width+'.png'});
      const overflow=await tab.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      data.metrics.push({name,width,overflow});assert(overflow<2);
    }
    if(!capture){
      const focus=tab.locator('.tm-day-focus');
      if(name==='planning'){
        await focus.getByText('Ngày rảnh và bình chọn').click();
        await tab.getByRole('dialog').waitFor();
        await tab.goBack();await tab.locator('[data-phase=planning]').waitFor();
      }
      if(name==='week')assert(await focus.getByText('Chưa có dự báo thời tiết.',{exact:false}).isVisible());
      if(name==='tomorrow'){
        await focus.getByText('Hành lý và đặt chỗ',{exact:false}).click();
        await tab.locator('.tm-prep-dialog').waitFor();
        await tab.keyboard.press('Escape');
      }
      if(name==='returned'){
        await focus.getByText('Biến thành cẩm nang').click();
        await tab.getByRole('dialog').waitFor();
        await tab.keyboard.press('Escape');
      }
    }
    c[name]=time;
  };
  await run('empty','2026-12-04T12:00');
  const destination='Đà Lạt',timezone='Asia/Ho_Chi_Minh';
  await post('/v1/trips',{title:'Cuối tuần cùng nhóm',destination,timezone,startDate:null,endDate:null,savedPlaceIds:[]});
  await run('planning','2026-12-04T12:00');
  const trip=await post('/v1/trips',{title:'Một vòng Đà Lạt cùng hội bạn thân',destination,timezone,startDate:'2026-12-26',endDate:'2026-12-27',savedPlaceIds:[]});
  const path='/v1/trips/'+trip.id;
  await post(path+'/apply',{action:'save-stop',stopId:'lake',baseRevision:1,fields:{title:'Đạp xe quanh hồ Xuân Hương',date:'2026-12-26',time:'08:00',dayIndex:null,placeId:'da-lat',sharedNote:''},privateNote:''});
  await run('upcoming','2026-12-17T11:00');
  await run('week','2026-12-25T07:59');
  await run('tomorrow','2026-12-25T08:00',true);
  await run('active','2026-12-26T07:40',true);
  if(!capture)await activeChecks(tab,path,out);
  await tab.locator('.tm-today-header summary').first().click();
  await tab.locator('.tm-today-option').filter({hasText:'Một vòng Đà Lạt'}).first().click();
  await run('returned','2026-12-28T19:00');
  await run('later','2027-01-28T11:00');
}

async function activeChecks(tab,path,out){
  const focus=tab.locator('.tm-day-focus');
  await focus.getByText('Mấy giờ nên đi?').click();
  await focus.locator('input').fill('15');
  await focus.getByText('Nên đi lúc 07:45').waitFor();
  await focus.getByText('Nếu trời mưa').click();
  await focus.getByText('Chưa có dự báo thời tiết cho điểm này.').waitFor();
  await focus.scrollIntoViewIfNeeded();
  await tab.screenshot({path:out+'manual-travel.png'});
  assert((await focus.getByText('Xem Ý tưởng').getAttribute('href')).endsWith('/planner?ideas=1'));
  assert((await focus.getByText('Bình chọn nhóm').getAttribute('href')).endsWith('/planner?round=1'));
  await focus.locator('input').fill('721');await focus.getByText('Nhập từ 0 đến 720 phút',{exact:false}).waitFor();
  await tab.reload();await tab.getByText('0/1 điểm đã ghé').waitFor();
  assert.equal(await tab.locator('.tm-day-focus input').inputValue(),'');
  assert.equal(await tab.locator('#today-stop').textContent(),'Đạp xe quanh hồ Xuân Hương');
}
