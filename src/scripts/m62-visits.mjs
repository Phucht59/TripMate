import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from './m6-pilot.mjs';
const key=()=>randomBytes(10).toString('hex');
export async function check({p,login,wait,shot,report,stage}){
  report.checks=[];
  const mark=s=>{console.log(s);report.checks.push(s)};
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const me={tab:p,headers:{authorization:(await auth).headers().authorization}},other=await login(1);
  await p.setViewportSize({width:390,height:844});
  const create=(title,destination,startDate,endDate)=>call(me,'/v1/trips',{operationId:key(),title,destination,timezone:'Asia/Ho_Chi_Minh',startDate,endDate,savedPlaceIds:[]});
  const past=await create('[QA] Phố cổ','Hội An','2020-01-01','2020-01-02');
  const trip=await create('[QA] Hai ngày bên hồ','Đà Lạt','2030-12-26','2030-12-27');
  const route='/v1/trips/'+trip.id,apply=route+'/apply';
  const button=name=>p.getByRole('button',{name,exact:true}).first();
  await p.goto('/places/da-lat?note=ca-phe');
  const note=p.locator('#note-ca-phe');
  if(stage==='pair'){
    await note.locator('input[value=both]').check();await shot('both');
    await note.getByRole('link',{name:'Tạo chuyến với cả hai quán'}).click();
    const first=p.locator('.tm-first-place');
    await first.waitFor();assert.match(await first.innerText(),/Cà phê Tùng[\s\S]*Là Việt/);
    assert.equal(await p.locator('input[name=destination]').inputValue(),'Đà Lạt');
    await button('Bỏ cả hai').click();await button('Hoàn tác').click();
    await first.waitFor();
    const idea=p.getByRole('checkbox',{name:'Giữ trong Ý tưởng để xếp lịch sau'});
    assert(await idea.isChecked());
    const target=await idea.evaluate(input=>{
      const row=input.labels[0].getBoundingClientRect(),box=input.getBoundingClientRect();
      return {left:box.x-row.x,width:box.width,height:row.height};
    });
    assert(target.left<10 && target.width>=20 && target.height>=44,JSON.stringify(target));
    await shot('confirm');
    const sent=p.waitForResponse(r=>r.url().endsWith('/v1/trips') && r.request().method()==='POST');
    await p.locator('.tm-create-submit').click();
    const response=await sent;assert.equal(response.status(),200);
    const command=response.request().postDataJSON(),result=await response.json();
    await p.waitForURL('**/planner?ideas=1');await p.reload();
    await p.locator('.tm-plan-ideas .tm-plan-row').nth(1).waitFor();await shot('restored');
    const rows=(await call(me,'/v1/trips/'+result.id)).activities;
    assert.deepEqual(rows.map(a=>a.title),['Cà phê Tùng','Là Việt']);
    assert.deepEqual(rows.map(a=>a.editorial.choice),['tung','la-viet']);
    assert(rows.every(a=>!a.placeId && !a.coordinates && !a.date && !a.dayIndex && !a.time));
    assert.equal((await call(me,'/v1/trips',command)).id,result.id);
    for(const secondEditorial of [{...command.secondEditorial,title:'Tên khác'},{source:command.firstEditorial,title:command.firstLocation}]){
      await call(me,'/v1/trips',{...command,operationId:key(),secondEditorial},'POST',422);
    }
    process.env.TRIPMATE_VISITOR_NOTES='off';
    try{
      await call(me,'/v1/trips',{...command,operationId:key()},'POST',422);
      assert((await call(me,'/v1/trips/'+result.id)).activities.every(a=>!a.editorial));
    }finally{delete process.env.TRIPMATE_VISITOR_NOTES}
    mark('two distinct cafe ideas, one trip, no invented pins, one receipt, stale and forged source rejected');
    await p.clock.setFixedTime(new Date('2026-12-25T07:40:00+07:00'));
    const date='2026-12-26';
    const demo=await create('[QA] Lịch đi bộ','Đà Lạt',date,'2026-12-27');
    const dayPath='/v1/trips/'+demo.id;
    for(const [title,time] of [['Đi bộ','08:00'],['Ăn sáng','09:15']]){
      const before=await call(me,dayPath);
      await call(me,dayPath+'/apply',{action:'save-stop',baseRevision:before.trip.revision,operationId:key(),stopId:key(),privateNote:'',
        fields:{title,location:title,placeId:null,date,dayIndex:null,time,visit:{minutes:60},sharedNote:''}});
    }
    await call(me,'/v1/saved/place/ga-da-lat',{enabled:true},'PUT');
    await p.goto('/saved');
    await p.locator('.tm-library-item').filter({has:p.locator('a[href="/places/ga-da-lat"]')}).locator('.tm-plan-saved').click();
    const sheet=p.locator('dialog[open]').last();
    await sheet.locator('select').first().selectOption(demo.id);
    await sheet.locator('[type=date]').fill(date);
    await sheet.locator('[type=time]').fill('08:00');
    const block=sheet.locator('.tm-overlap');
    await block.waitFor();
    assert.match(await block.innerText(),/Trùng giờ · 60 phút/);
    const options=await block.getByRole('button').allInnerTexts();
    assert.deepEqual(options.map(s=>s.slice(0,5)),['10:15','10:30']);
    await shot('clash');
    await block.getByRole('button',{name:/10:30/}).click();
    assert.equal(await sheet.locator('[type=time]').inputValue(),'10:30');
    assert.equal(await block.count(),0);
    const saved=p.waitForResponse(r=>r.url().endsWith(dayPath+'/apply')&&r.request().method()==='POST');
    await sheet.getByRole('button',{name:'Thêm vào lịch',exact:true}).click();
    assert.equal((await saved).status(),200);
    await p.waitForURL('**/planner?stop=*');await p.reload();
    assert.equal((await call(me,dayPath)).activities.find(a=>a.placeId==='ga-da-lat').time,'10:30');
    mark('saved 08:00 overlaps by 60 min, skips short gap, offers 10:15 or 10:30, latter persisted');
    assert(report.screens.every(s=>!s.overflow));return;
  }
  await note.locator('input[value=tung]').check();await shot('options');
  await note.getByRole('button',{name:'Giữ riêng',exact:true}).click();
  const privateText='[QA] Lời nhắc chỉ mình tôi thấy';
  await p.locator('dialog textarea').fill(privateText);
  await button('Lưu riêng').click();await p.getByRole('link',{name:'Xem ý tưởng của tôi'}).click();
  await p.reload();
  const item=p.locator('.tm-personal-ideas article').filter({hasText:'Cà phê Tùng'});
  await item.waitFor();assert((await item.innerText()).includes(privateText));
  assert.deepEqual((await call(other,'/v1/saved-ideas')).items,[]);
  const personalExport='/v1/account/export?group=ideas';
  assert.deepEqual((await call(other,personalExport)).items,[]);
  const exported=(await call(me,personalExport)).items;
  assert.deepEqual(exported,[{id:(await call(me,'/v1/saved-ideas')).items[0].id,personalNote:privateText}]);
  const source=(await call(me,'/v1/saved-ideas')).items[0].source;
  assert.deepEqual(source,{place:'da-lat',note:'ca-phe',choice:'tung'});
  mark('one private idea survives reload and is scoped to its owner');
  await item.getByRole('button',{name:'Thêm vào chuyến đi'}).click();
  const picker=p.locator('.tm-schedule-sheet select').first();
  await picker.waitFor();await picker.locator('option[value="'+trip.id+'"]').waitFor({state:'attached'});
  assert.equal(await picker.locator('option[value="'+past.id+'"]').count(),0);
  await button('Xem chuyến đã kết thúc').click();
  assert.equal(await picker.locator('option[value="'+past.id+'"]').count(),1);
  await picker.selectOption(trip.id);await shot('destination');await button('Lưu vào ý tưởng').click();
  await p.waitForURL('**/planner?ideas=1*');
  await p.reload();await p.locator('.tm-plan-ideas .tm-plan-row').filter({hasText:'Cà phê Tùng'}).waitFor();
  const plan=await call(me,route),stop=plan.activities[0];
  assert.deepEqual(stop.editorial,source);assert(!stop.placeId && !stop.coordinates && !stop.time);
  assert(!JSON.stringify(plan).includes(privateText));
  mark('past trips expandable, editorial reference preserved without private note or pin');
  if(stage==='pin'){
    const row=p.locator('.tm-plan-ideas .tm-plan-row').filter({hasText:'Cà phê Tùng'});
    await row.click();
    const sourceLink=p.getByRole('link',{name:/Xem gợi ý gốc.*Tùng/});
    await sourceLink.waitFor();
    const address=p.getByPlaceholder('Tên hoặc địa chỉ');
    if(!await address.isVisible())await p.locator('.tm-stop-field summary').filter({hasText:'Địa điểm'}).click();
    await address.fill('11.942, 108.449');
    await p.locator('.tm-pin-confirmed').waitFor();await shot('pin');
    const req=p.waitForResponse(r=>r.url().endsWith(apply)&&r.request().method()==='POST');
    await p.locator('.tm-plan-save button[type=submit]').click();
    assert.equal((await req).status(),200);await p.reload();
    const pinned=(await call(me,route)).activities.find(a=>a.id===stop.id);
    assert.deepEqual(pinned.coordinates,[11.942,108.449]);assert.deepEqual(pinned.editorial,source);
    assert.equal(pinned.title,'Cà phê Tùng');assert.equal(pinned.placeId,null);
    assert(!JSON.stringify(pinned).includes(privateText));
    await row.click();await sourceLink.click();
    await p.waitForURL('**/places/da-lat?note=ca-phe');
    await p.locator('#note-ca-phe[data-match=true]').waitFor();await shot('back-to-note');
    mark('manual test pin kept cafe name, original source and private note isolation');
    return;
  }
  const another={action:'save-stop',editorial:source,operationId:key(),stopId:key(),baseRevision:plan.trip.revision,
    fields:{title:stop.title,location:stop.title,placeId:null,date:null,dayIndex:null,time:null,sharedNote:''},privateNote:''};
  await call(me,apply,another,'POST',409);
  await call(me,apply,{...another,repeatOf:'unknown'},'POST',409);
  mark('same editorial choice requires confirmation separately from the parent place');
  const first={action:'save-stop',operationId:key(),stopId:key(),baseRevision:plan.trip.revision,fields:{title:'Hồ Xuân Hương',placeId:'da-lat',time:'08:00',date:'2030-12-26',dayIndex:null,sharedNote:''},privateNote:''};
  const receipt=await call(me,apply,first);
  assert.equal((await call(me,apply,first)).operationId,receipt.operationId);
  const duplicate={...first,stopId:key(),operationId:key(),baseRevision:receipt.revision};
  await call(me,apply,duplicate,'POST',409);
  await call(me,apply,{...duplicate,repeatOf:'not-this-visit'},'POST',409);
  await p.goto('/places/da-lat');await p.locator('.tm-place-tasks .tm-primary').click();
  await picker.selectOption(trip.id);
  await p.locator('.tm-existing-visits').getByText(/08:00/).waitFor();
  const save=p.locator('dialog button[type=submit]');
  assert(await save.isDisabled());await shot('repeat');
  await p.locator('input[name=repeatVisit]').check();await save.click();
  await p.waitForURL('**/planner?ideas=1*');
  const next=await call(me,route);
  assert.equal(next.activities.filter(a=>a.placeId==='da-lat').length,2);
  mark('receipt replay once, missing or wrong repeat denied, second visit by explicit consent');
  const race=async()=>p.request.post(apply,{headers:me.headers,data:{...duplicate,operationId:key(),stopId:key(),repeatOf:first.stopId,baseRevision:next.trip.revision}});
  assert.deepEqual((await Promise.all([race(),race()])).map(r=>r.status()).sort(),[200,409]);
  assert.equal((await call(me,route)).activities.length,4);
  mark('one application for a simultaneous pair at one revision');
  const both={operationId:key(),sources:[source,{...source,choice:'la-viet'}],personalNote:''};
  await call(me,'/v1/saved-ideas',both);await call(me,'/v1/saved-ideas',both);
  await call(me,'/v1/saved-ideas',{...both,personalNote:'other'},'POST',409);
  const list=await call(me,'/v1/saved-ideas');
  assert.equal(list.items.length,2);
  process.env.TRIPMATE_VISITOR_NOTES='off';
  try{
    const removed=await call(me,'/v1/saved-ideas');
    assert(removed.items.some(row=>row.personalNote===privateText));
    assert(!(await call(me,route)).activities.some(row=>row.editorial));
    assert(removed.items.every(row=>!row.source && !row.title));
    await call(me,'/v1/saved-ideas',{...both,operationId:key()},'POST',404);
  }finally{delete process.env.TRIPMATE_VISITOR_NOTES}
  mark('two independent ideas, replay, changed payload, removed source, retained own note');
  await wait(140);
}
