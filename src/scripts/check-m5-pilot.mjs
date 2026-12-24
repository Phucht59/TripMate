// Run inside check-m1.ps1 -Case pilot. All trip data is synthetic.
import assert from 'node:assert/strict';

export async function verifyPilot({p,go,shot,wait,c}){
  const capture=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();
  const headers={authorization:(await capture).headers().authorization};
  const call=async(path,body)=>{
    const res=await p.request.fetch(path,{headers,method:body?'POST':'GET',data:body});
    assert.equal(res.status(),200,path+' '+res.status());
    return res.json();
  };
  const l=s=>p.locator(s);
  const fit=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  const button=name=>p.getByRole('button',{name,exact:true}).first();
  const cases=[
    ['hai-cafe','Hai Café','Hội An','hai cafe courtyard','hoi-an',[15.87662,108.32796]],
    ['cau-dat','Đồi chè Cầu Đất','Đà Lạt','doi tra cau dat','da-lat',[11.88225,108.55748]],
    ['dalat-palace','Dalat Palace Heritage Hotel','Đà Lạt','khach san da lat palace','da-lat',[11.937583,108.440478]],
    ['hoi-an-cho','Chợ Hội An','Hội An','an sang hoi an','hoi-an',[15.8768,108.33136]],
    ['ga-da-lat','Ga Đà Lạt','Đà Lạt','ga xe lua da lat','da-lat',[11.942,108.455]],
    ['hoi-an-chua-cau','Chùa Cầu','Hội An','lai vien kieu','hoi-an',[15.87707,108.32601]],
  ];
  c.entries=[];
  for(const [id,name,destination,alias,nearby,coordinates] of cases){
    const created=await call('/v1/trips',{title:'Thử ghim '+destination,destination,operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),
      startDate:'2026-12-26',endDate:'2026-12-27',timezone:'Asia/Ho_Chi_Minh',savedPlaceIds:[]});
    const path='/v1/trips/'+created.id;
    const widths=[];
    for(const width of [1440,1280,768,390,350]){
      console.log('checking',id,width);
      await p.setViewportSize({width,height:width>1000?900:width===768?1024:800});
      await p.emulateMedia({colorScheme:width===390?'dark':'light',reducedMotion:'reduce'});
      if(id!=='hoi-an-chua-cau'){
        process.env.TRIPMATE_PILOT_PLACES='off';
        try{
          await go('/explore');
          await l('#explore-filters').getByRole('button',{name:'Địa điểm',exact:true}).click();
          await l('.tm-explore-search input').fill(destination);
          await wait(800);
          const original=l('.tm-moment[data-kind=place]');
          assert.equal(await original.count(),1);
          assert.equal(await original.locator('a').first().getAttribute('href'),'/places/'+nearby);
          await shot(id+'-before-'+width);
        }finally{delete process.env.TRIPMATE_PILOT_PLACES;}
      }
      await go('/explore');
      const input=l('.tm-explore-search input');
      await l('#explore-filters').getByRole('button',{name:'Địa điểm',exact:true}).click();
      await input.fill(destination);
      const tiles=l('.tm-moment[data-kind=place]');
      const place=tiles.filter({hasText:name});
      await wait(650);await place.waitFor();
      assert.equal(await tiles.count(),4);
      await fit();await shot(id+'-pair-'+width);
      const interest=({'hoi-an-cho':'Ẩm thực','hai-cafe':'Cà phê & Chill','cau-dat':'Săn mây','dalat-palace':'Lưu trú'})[id];
      if(interest){
        const toggle=l('.tm-filter-toggle');
        if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
        await l('.tm-filter-sheet').getByRole('button',{name:interest,exact:true}).click();
        await wait(450);assert.equal(await tiles.count(),1);await place.waitFor();
        await shot((id==='hoi-an-cho'?'breakfast':id+'-filter')+'-'+width);
        await l('#explore-filters button[aria-pressed=true]').filter({hasText:interest}).click();
        await tiles.filter({hasText:destination==='Hội An'?'Chùa Cầu':'Hồ Xuân Hương'}).waitFor();
      }
      await place.locator('button[aria-label^="Xem trên bản đồ"]').click();
      const selected=l('.tm-place-callout a');
      await selected.waitFor();
      assert.equal(await selected.getAttribute('href'),'/places/'+id);
      assert.equal(await l('.tm-map-pin[aria-pressed=true]').getAttribute('title'),name);
      await fit();await shot(id+'-map-'+width);
      await selected.click();await p.waitForURL('**/places/'+id);
      await l('.tm-place-information').waitFor();
      const facts=await l('.tm-place-information').innerText();
      if(id==='hoi-an-chua-cau'){
        // Both published fields have a source. M6 omits unreported visit
        // length instead of labelling these verified facts as unconfirmed.
        assert.match(facts,/09:00–11:00, 15:00–22:00/);
        assert.match(facts,/Trong vé tham quan Phố cổ Hội An/);
        assert.match(facts,/Nguồn thông tin tham quan · 23\/12\/2026/);
        assert.doesNotMatch(facts,/Thời gian ghé|Chưa xác nhận/);
      }else assert.match(facts,/Chưa xác nhận/);
      assert.equal(await l('.tm-local-places a[href="/places/'+nearby+'"]').getAttribute('href'),'/places/'+nearby);
      await l('.tm-place-summary').waitFor();
      if(id==='hai-cafe'){
        assert.match(await l('.tm-place-information').innerText(),/giá đồ uống/);
        assert.match(await l('.tm-place-summary').innerText(),/98 Nguyễn Thái Học/);
      }
      if(id==='cau-dat')assert.match(await l('.tm-place-summary').innerText(),/tùy thời tiết/);
      if(id==='dalat-palace'){
        assert.match(await l('.tm-place-information').innerText(),/Giờ nhận phòng và giá phòng/);
        assert.match(await l('.tm-place-summary').innerText(),/2 Trần Phú/);
        assert.equal(await l('.tm-city-notes article a,.tm-note-source,.tm-experience-list article a[target=_blank]').getAttribute('href'),'https://www.dalatpalacehotel.com/en/roomssuites/');
      }
      assert.equal(await l('.tm-city-notes article a,.tm-note-source,.tm-experience-list article a[target=_blank]').count(),['hoi-an-chua-cau','ga-da-lat'].includes(id)?2:1);
      const img=l('.tm-place-hero .tm-photo-launch img');
      await img.evaluate(el=>el.decode());
      assert.equal(await img.getAttribute('alt'),name);
      assert.equal(await img.evaluate(el=>el.naturalWidth),1440);
      await fit();await shot(id+'-info-'+width);
      await p.goBack();await selected.waitFor();
      assert.equal(await input.inputValue(),destination);
      assert.equal(await selected.getAttribute('href'),'/places/'+id);
      await button('Ẩn bản đồ').click();
      await input.fill(alias);await wait(800);
      assert.equal(await tiles.count(),1);await place.waitFor();
      widths.push(width);
    }
    await l('.tm-moment[data-kind=place] a').first().click();
    await p.waitForURL('**/places/'+id);
    await l('.tm-place-tasks .tm-primary').click();
    const sheet=l('dialog[open]').last();
    await sheet.locator('select').first().selectOption(created.id);
    await sheet.locator('input[type=date]').fill('2026-12-26');
    await sheet.locator('input[type=time]').fill('10:30');
    await sheet.getByRole('button',{name:'Thêm vào lịch',exact:true}).click();
    await p.waitForURL('**/planner?stop=*');
    const row=l('.tm-plan-row').filter({hasText:name});
    await row.waitFor();
    const read=async()=>{
      const {activities}=await call(path);
      assert.equal(activities.length,1);
      const [stop]=activities;
      assert.equal(stop.placeId,id);
      assert.equal(stop.time,'10:30');
      assert.equal(stop.date,'2026-12-26');
      assert.equal(stop.coordinates,undefined);
      assert.deepEqual((await call('/v1/places/'+stop.placeId)).coordinates,coordinates);
    };
    await read();
    process.env.TRIPMATE_PILOT_PLACES='off';
    try{
      assert.deepEqual((await call('/v1/places?query='+encodeURIComponent(destination))).items.map(x=>x.id),[nearby]);
      assert.deepEqual((await call('/v1/places/'+nearby)).sameArea,[]);
      assert.equal((await call('/v1/places/'+id)).name,name);
      await p.reload();await row.waitFor();await read();await fit();
      await shot(id+'-plan');
    }finally{delete process.env.TRIPMATE_PILOT_PLACES;}
    c.entries.push({id,destination,alias,widths,coordinates,inCity:4,single:1,selectedAfterBack:true,
      date:'2026-12-26',time:'10:30',off:{oldSearch:true,keptPlan:true,keptDetail:true}});
    console.log('verified',id);
  }
}
