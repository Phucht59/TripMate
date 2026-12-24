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
  if(!capture)await activeChecks(tab,path,out,c,headers);
  await tab.locator('.tm-today-header summary').first().click();
  await tab.locator('.tm-today-option').filter({hasText:'Một vòng Đà Lạt'}).first().click();
  await run('returned','2026-12-28T19:00');
  await run('later','2027-01-28T11:00');
}

async function activeChecks(tab,path,out,c,headers){
  const focus=tab.locator('.tm-day-focus');
  const loaded=tab.locator('.tm-last-plan time');
  assert.match(await loaded.innerText(),/26\/12.*07:40/);
  const updated=tab.waitForResponse(res=>res.url().endsWith(path)&&res.request().method()==='GET');
  await tab.getByRole('button',{name:'Tải lại lịch',exact:true}).click();
  assert.equal((await updated).status(),200);
  await focus.getByText('Mấy giờ nên đi?').click();
  await focus.getByRole('textbox',{name:'Di chuyển và dự phòng (phút)'}).fill('15');
  await focus.getByText('Nên đi lúc 07:45').waitFor();
  await focus.getByText('Nếu trời mưa').click();
  await focus.getByText('Chưa có dự báo thời tiết cho điểm này.').waitFor();
  await focus.scrollIntoViewIfNeeded();
  await tab.screenshot({path:out+'manual-travel.png'});
  assert((await focus.getByText('Xem Ý tưởng').getAttribute('href')).endsWith('/planner?ideas=1'));
  assert((await focus.getByText('Bình chọn nhóm').getAttribute('href')).endsWith('/planner?round=1'));
  const read=async()=>{const response=await tab.request.get(path,{headers});assert.equal(response.status(),200);return (await response.json()).trip.revision};
  const baseline=await read();
  const seen=[];
  const now=Date.parse('2026-12-26T07:40:00+07:00');
  const sample={placeId:'da-lat',date:'2026-12-26',issuedAt:now-60000,expiresAt:now+300000,rainPercent:63};
  await tab.route('**/assets/catalog/outlook.json',route=>{
    const req=route.request();
    seen.push(req.method()==='GET' && !req.headers().authorization && !req.headers().referer && !req.headers().cookie && !req.postData());
    if(seen.length===1)return route.fulfill({status:503,json:{}});
    if(seen.length===2)return route.fulfill({json:[{...sample,expiresAt:now-1},{...sample,placeId:'hoi-an'},{...sample,date:'2026-12-27'},{...sample,rainPercent:130}]});
    if(seen.length===3)return route.fulfill({json:[sample]});
    return route.abort('internetdisconnected');
  });
  const check=focus.getByRole('button',{name:'Kiểm tra bản tin mô phỏng'});
  const alert=focus.getByText('Chưa tải được bản tin.',{exact:false});
  await check.click();await alert.waitFor();
  assert(await focus.getByText('Xem Ý tưởng').isVisible());
  await tab.screenshot({path:out+'outlook-down.png'});
  await focus.getByRole('button',{name:'Thử lại'}).click();
  await focus.getByText('Chưa có dự báo thời tiết cho điểm này.').waitFor();
  await check.click();await focus.getByText('Bản tin mô phỏng · Khả năng mưa 63%').waitFor();
  await check.click();await alert.waitFor();
  assert.equal(await focus.getByText(/63%/).count(),0);
  assert.deepEqual(seen,[true,true,true,true]);
  assert.equal(await read(),baseline);
  const travel=focus.getByRole('textbox',{name:'Di chuyển và dự phòng (phút)'});
  if(!await travel.isVisible())await focus.getByText('Mấy giờ nên đi?').click();
  assert.equal(await travel.inputValue(),'15');
  c.outlook={localFixture:true,unavailable:503,rejected:['expired','different place','different day','invalid percentage'],manualMinutes:15,noIdentity:true,disconnectedClears:true,revisionUnchanged:true};
  await focus.getByRole('textbox',{name:'Di chuyển và dự phòng (phút)'}).fill('721');await focus.getByText('Nhập từ 0 đến 720 phút',{exact:false}).waitFor();
  await tab.reload();await tab.getByText('0/1 điểm đã ghé').waitFor();
  await focus.getByText('Mấy giờ nên đi?').click();
  assert.equal(await travel.inputValue(),'');
  assert.equal(await tab.locator('#today-stop').textContent(),'Đạp xe quanh hồ Xuân Hương');
}
