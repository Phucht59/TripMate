import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';

const key=()=>randomBytes(10).toString('hex');

export async function review({p,shot,report,wait,stage,login}){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const reader={tab:p,headers:{authorization:(await auth).headers().authorization}};
  const date='2030-12-26';
  const trip=await call(reader,'/v1/trips',{operationId:key(),title:'Một ngày bên vịnh',destination:'Hạ Long',
    timezone:'Asia/Ho_Chi_Minh',startDate:date,endDate:'2030-12-27',savedPlaceIds:[]});
  const path='/v1/trips/'+trip.id;
  for(const [time,title] of [['08:00','Ăn sáng ở Bãi Cháy'],['11:30','Hẹn cả nhóm tại bến tàu']]){
    await call(reader,path+'/apply',{action:'save-stop',operationId:key(),baseRevision:(await call(reader,path)).trip.revision,
      stopId:key(),fields:{title,placeId:null,date,time,dayIndex:null,sharedNote:''},privateNote:''});
  }
  await call(reader,'/v1/saved-ideas',{operationId:key(),sources:[{place:'ha-long',note:'tren-vinh',choice:'general'}],personalNote:'Hỏi trước về áo phao'});
  report.layout=[];
  p.setDefaultTimeout(12000);
  for(const width of [390,1440,320,768]){
    const colorScheme=width===320||width===768?'dark':'light';
    await p.setViewportSize({width,height:width===320?700:width===390?844:width===768?1024:900});
    await p.emulateMedia({colorScheme,reducedMotion:'reduce'});
    const take=async id=>{await wait(400);await shot(id+'-'+width)};
    for(const [id,url,selector] of [
      ['discover','/explore','.tm-moment'],['place','/places/ha-long?note=tren-vinh','#note-tren-vinh[data-match=true]'],
      ['trips','/trips','.tm-trip-hub-card'],['plan','/trips/'+trip.id+'/planner','.tm-plan-row'],
      ['cost','/trips/'+trip.id+'/expenses','.tm-trip-content'],['today','/today','.tm-today-content'],
      ['community','/community','.tm-screen'],['saved','/saved?ideas=1','.tm-personal-ideas article']
    ]){
      await p.goto(url);await p.locator(selector).first().waitFor();await take(id);
      if(stage==='d2-design-after' && id==='cost'){
        assert.equal(await p.locator('.tm-spend-card strong').innerText(),'Chưa có khoản chi');
        await p.locator('.tm-first-expense').getByRole('button',{name:'Ghi nhanh chi phí'}).waitFor();
      }
      if(stage==='d2-design-after' && id==='plan'){
        const buttons=await p.locator('.tm-plan-kit>button').evaluateAll(nodes=>nodes.map(el=>{
          const {left,right,height,width}=el.getBoundingClientRect();
          return {left,right,height,width,label:el.innerText};
        }));
        (report.tools??=[]).push({width,buttons});
      }
      if(id==='discover'){
        report.layout.push(await p.evaluate(()=>{
          const rect=el=>el.getBoundingClientRect();
          const grid=document.querySelector('.tm-moments');
          const bottom=document.querySelector('.tm-mobile-bottom').getBoundingClientRect().top||innerHeight;
          return {width:innerWidth,y:Math.round(rect(grid).top),cards:[...grid.children].filter(el=>rect(el).bottom<=bottom).length,
            minAction:Math.min(...[...grid.querySelectorAll('button.tm-disc-options,button.tm-save-action')].map(b=>Math.min(rect(b).width,rect(b).height)))};
        }));
      }
    }
    await p.locator('.tm-personal-ideas article').filter({hasText:'Chèo kayak'}).getByRole('button',{name:'Thêm vào chuyến đi'}).click();
    const sheet=p.locator('.tm-schedule-sheet');
    await sheet.locator('select').first().selectOption(trip.id);
    await sheet.locator('[type=date]').fill(date);
    await take('schedule');
    if(stage==='d2-design-after'){
      assert.equal(await sheet.locator('[type=time]').inputValue(),'');
      const picks=sheet.locator('.tm-time-picks button');
      assert.deepEqual(await picks.allTextContents(),['09:15','13:30','18:00']);
      await picks.first().click();
      assert.equal(await sheet.locator('[type=time]').inputValue(),'09:15');
      assert.equal(await sheet.locator('.tm-overlap').count(),0);
    }
    await sheet.locator('[type=time]').fill('08:30');
    await sheet.locator('.tm-overlap').waitFor();await take('overlap');
    await p.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
  }
  console.log(report.layout);
  assert.equal((await call(reader,path)).activities.length,2);
  if(stage==='d2-design-after'){
    await p.setViewportSize({width:390,height:844});
    await p.goto('/explore');
    const search=p.locator('.tm-explore-search input');
    await search.fill('kayak');
    const keep=p.locator('.tm-moment[data-note=true] button.tm-save-action').first();
    await keep.click();
    await p.locator('dialog textarea').waitFor();
    assert.equal(await p.locator('dialog[open]').count(),1);
    await shot('quick-keep');
    await p.keyboard.press('Escape');
    await p.locator('dialog[open]').waitFor({state:'hidden'});
    assert(await keep.evaluate(b=>document.activeElement===b));
    report.quickSave=true;
    await privateEdits({reader,p,path,shot,report,login});
    assert(report.layout.every(r=>r.y<(r.width===1440?225:200)));
    assert(report.screens.every(s=>s.overflow<=1),JSON.stringify(report.screens.filter(s=>s.overflow>1)));
    assert(report.layout.every(s=>s.minAction>=44));
    for(const {width,buttons} of report.tools){
      assert.equal(buttons.length,4,JSON.stringify({width,buttons}));
      assert(buttons.every(b=>b.left>=0 && b.right<=width && b.height>=44 && b.width>=44),JSON.stringify({width,buttons}));
    }
  }
}

async function privateEdits({reader,p,path,shot,report,login}){
  const list='/v1/saved-ideas';
  const original=(await call(reader,list)).items.find(i=>i.source?.note==='tren-vinh');
  const note=list+'/'+original.id;
  const edit=p.getByRole('button',{name:'Sửa ghi chú riêng',exact:true}).first();
  const submit=p.getByRole('button',{name:'Lưu thay đổi',exact:true});
  const modal=p.locator('.tm-keep-sheet');
  const change=(version,personalNote)=>({operationId:key(),version,personalNote});
  const first='Mang túi chống nước';
  await call(reader,note,{...change(original.version,first),source:original.source},'PUT',422);
  await call(reader,note,change(original.version,'x'.repeat(501)),'PUT',422);
  await p.goto('/saved?ideas=1');
  await edit.click();
  await modal.locator('textarea').fill(first);
  const [write]=await Promise.all([p.waitForResponse(r=>r.url().endsWith(note)&&r.request().method()==='PUT'),submit.click()]);
  assert.equal(write.status(),200);
  await p.getByText(first,{exact:true}).waitFor();
  const saved=write.request().postDataJSON();
  await call(reader,note,saved,'PUT');
  await call(reader,note,{...saved,personalNote:'Khác'},'PUT',409);
  await call(reader,note,change(original.version,'Cũ'),'PUT',409);
  await call(reader,note,{version:original.version},'DELETE',409);
  const current=(await call(reader,list)).items.find(i=>i.id===original.id);
  assert.deepEqual(current.source,original.source);
  assert.equal(current.personalNote,first);
  assert.equal(current.version,saved.operationId);
  await edit.click();
  await modal.locator('textarea').fill('Bản nháp khác');
  const other=change(current.version,'Nhớ mang đồ khô');
  await call(reader,note,other,'PUT');
  await submit.click();
  await modal.locator('[role=alert]').waitFor();
  assert.equal(await modal.locator('textarea').inputValue(),'Bản nháp khác');
  await shot('note-conflict');
  await modal.getByRole('button',{name:'Tải lại'}).click();
  await p.getByText(other.personalNote,{exact:true}).waitFor();
  await call(reader,note,saved,'PUT',409);
  assert.equal((await call(reader,path)).activities.length,2);
  assert(!JSON.stringify(await call(reader,path)).includes(other.personalNote));
  await call(reader,list,{operationId:key(),sources:[{place:'hoi-an',note:'buoi-sang',choice:'general'}],personalNote:'Bữa sáng trước khi về'});
  await p.reload();
  const box=p.getByRole('searchbox',{name:'Tìm trong ý tưởng riêng'});
  await box.fill('do kho');
  const entries=p.locator('.tm-personal-ideas article');
  await p.getByText(other.personalNote,{exact:true}).waitFor();
  assert.equal(await entries.count(),1);
  await shot('private-search');
  await box.clear();assert.equal(await entries.count(),2);
  const otherReader=await login(2);
  await call(otherReader,note,change(other.operationId,'Dữ liệu thử'),'PUT',404);
  assert(!(await call(otherReader,list)).items.some(i=>i.id===original.id));
  const candidates=[change(other.operationId,'Áo mưa'),change(other.operationId,'Bình nước')];
  const responses=await Promise.all(candidates.map(data=>reader.tab.request.fetch(note,{
    headers:reader.headers,method:'PUT',data
  })));
  const statuses=responses.map(r=>r.status());
  assert.deepEqual([...statuses].sort(),[200,409]);
  const accepted=candidates[statuses.indexOf(200)];
  const latest=(await call(reader,list)).items.find(i=>i.id===original.id);
  assert.equal(latest.personalNote,accepted.personalNote);
  assert.equal(latest.version,accepted.operationId);
  await call(reader,note,{version:accepted.operationId},'DELETE');
  await call(reader,note,other,'PUT',404);
  assert(!(await call(reader,list)).items.some(i=>i.id===original.id));
  report.privateEdit={updated:true,invalidSource:422,overLimit:422,concurrent:statuses,replay:true,staleEdit:409,staleRemove:409,otherAccount:404,
    afterRemove:404,search:true,draftKept:true,sharedScheduleUntouched:true};
}
