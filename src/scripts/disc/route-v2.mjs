import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
const key=()=>randomBytes(10).toString('hex');
export async function route({p,report,shot,wait,db,login}){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const reader={tab:p,headers:{authorization:(await auth).headers().authorization}};
  const pref=await call(reader,'/v1/account/discovery');
  assert.equal(pref.personalized,false);
  report.sessions=[];
  for(const [width,place,id,title,destination,time] of [
    [390,'ha-long','tren-vinh','Chèo kayak ở Hạ Long','Hạ Long','09:00'],
    [1440,'hoi-an','buoi-sang','Ăn cao lầu ở Hội An','Hội An','07:30'],
  ]){
    const prefix=width+'-';
    const log={width,place,id,title,time};report.sessions.push(log);
    const trip=await call(reader,'/v1/trips',{operationId:key(),title:'Một ngày ở '+destination,destination,
      timezone:'Asia/Ho_Chi_Minh',startDate:'2030-12-26',endDate:'2030-12-27',savedPlaceIds:[]});
    const path='/v1/trips/'+trip.id;
    await p.setViewportSize({width,height:width===390?844:900});
    await p.goto('/explore');
    const button=name=>p.getByRole('button',{name,exact:true});
    await p.locator('.tm-moment').first().waitFor();
    await shot(prefix+'home');
    await Promise.all([p.waitForResponse(r=>r.url().includes('/v1/discovery?')&&r.url().includes('round=1')),button('Làm mới gợi ý').click()]);
    await p.locator('.tm-moment').first().waitFor();
    const link=p.locator('.tm-moment a[href="/places/'+place+'?note='+id+'"]');
    // The expanded catalog can put the requested idea beyond the second page.
    const more=button('Xem thêm gợi ý');
    for(let page=0;page<20&&!await link.count()&&await more.count();page++){
      const before=await p.locator('.tm-moment').count();
      await more.click();
      await p.waitForFunction(n=>document.querySelectorAll('.tm-moment').length>n||
        ![...document.querySelectorAll('button')].some(b=>b.innerText==='Xem thêm gợi ý'),before);
      await wait(120);
    }
    await link.evaluate(a=>a.scrollIntoView({block:'center',behavior:'instant'}));
    await wait(1100);await shot(prefix+'choice');
    await link.click();
    const note=p.locator('#note-'+id+'[data-match=true]');
    await note.waitFor();await wait(600);await shot(prefix+'open');
    if(width===390){
      await note.locator('.tm-note-photo').click();await p.locator('.tm-full-frame img').waitFor();await shot(prefix+'album');
      await p.keyboard.press('Escape');await p.locator('.tm-full-frame').waitFor({state:'hidden'});await wait(460);
      await shot(prefix+'back');
    }
    await note.getByRole('button',{name:'Giữ riêng',exact:true}).click();
    await p.locator('dialog textarea').fill('Hỏi trước khi chốt lịch');
    await shot(prefix+'keep');
    await button('Lưu riêng').click();
    await p.getByRole('link',{name:'Xem ý tưởng của tôi'}).click();
    await p.locator('.tm-personal-ideas article').first().waitFor();await p.reload();
    const saved=p.locator('.tm-personal-ideas article').filter({hasText:title});
    await saved.waitFor();await shot(prefix+'saved');
    assert.equal((await call(reader,path)).activities.length,0);
    await saved.getByRole('button',{name:'Thêm vào chuyến đi'}).click();
    const form=p.locator('dialog').last();
    await form.locator('select').first().selectOption(trip.id);
    await form.locator('[type=date]').fill('2030-12-26');
    await form.locator('[type=time]').fill(time);
    await shot(prefix+'plan');
    const [write]=await Promise.all([p.waitForResponse(r=>r.url().endsWith(path+'/apply')),form.locator('button[type=submit]').click()]);
    assert.equal(write.status(),200);
    await wait(700);await shot(prefix+'added');
    await p.reload();
    const plan=await call(reader,path);
    assert.equal(plan.activities.length,1);
    const row=plan.activities[0];
    assert.deepEqual(row.editorial,{place,note:id,choice:'general'});
    assert.equal(row.title,title);
    assert.equal(row.placeId,null);assert.equal(row.time,time);
    assert.equal(row.date,'2030-12-26');assert(!JSON.stringify(plan).includes('Hỏi trước khi chốt lịch'));
    log.reloaded=true;log.activities=plan.activities.length;log.privateNoteKeptOut=true;
    if(width===1440)await rollback({db,reader,report,path});
  }
  await coffee({reader,p,report,shot,login,db});
}

async function coffee({reader,p,report,shot,login,db}){
  const trip=await call(reader,'/v1/trips',{operationId:key(),title:'Hai góc cà phê',destination:'Đà Lạt',
    timezone:'Asia/Ho_Chi_Minh',startDate:'2030-12-26',endDate:'2030-12-27',savedPlaceIds:[]});
  const path='/v1/trips/'+trip.id;
  const saved='/v1/saved-ideas';
  const note=p.locator('#note-ca-phe');
  const options=[['tung','Cà phê Tùng','08:00'],['la-viet','Là Việt','14:00']];
  const ideas=async()=> (await call(reader,saved)).items.filter(i=>i.source?.note==='ca-phe');
  await p.setViewportSize({width:390,height:844});
  for(const id of ['tung','la-viet','both']){
    await p.goto('/places/da-lat?note=ca-phe');
    await note.locator('input[value="'+id+'"]').check();
    await note.getByRole('button',{name:id==='both'?'Giữ riêng cả hai':'Giữ riêng',exact:true}).click();
    const dialog=p.locator('dialog[open]').last();
    const expected=options.filter(([choice])=>id==='both'||id===choice).map(([,name])=>name);
    for(const name of expected)assert((await dialog.innerText()).includes(name));
    await shot('coffee-'+id);
    const [response]=await Promise.all([p.waitForResponse(r=>r.url().endsWith(saved)&&r.request().method()==='POST'),
      dialog.getByRole('button',{name:'Lưu riêng',exact:true}).click()]);
    assert.equal(response.status(),200);
    const payload=response.request().postDataJSON();
    await call(reader,saved,payload);
    assert.equal((await ideas()).length,id==='tung'?1:2);
    if(id==='both')await p.getByRole('link',{name:'Xem ý tưởng của tôi'}).click();
  }
  const second=await p.context().newPage();
  try{
    await second.goto('/saved?ideas=1');await second.locator('.tm-personal-ideas article').first().waitFor();
    await p.bringToFront();
    for(const [choice,title,time] of options){
      // A successful add opens the trip. Return to the private shortlist
      // before choosing a different idea.
      await p.goto('/saved?ideas=1');
      const item=p.locator('.tm-personal-ideas article').filter({hasText:title}).first();
      await item.getByRole('button',{name:'Thêm vào chuyến đi'}).click();
      const form=p.locator('dialog').last();
      await form.locator('select').first().selectOption(trip.id);
      await form.locator('[type=date]').fill('2030-12-26');
      await form.locator('[type=time]').fill(time);
      const [write]=await Promise.all([p.waitForResponse(r=>r.url().endsWith(path+'/apply')),form.locator('button[type=submit]').click()]);
      assert.equal(write.status(),200);
      await call(reader,path+'/apply',write.request().postDataJSON());
      await p.waitForURL('**/trips/'+trip.id+'**');
      await p.getByText(title,{exact:true}).filter({visible:true}).first().waitFor();
      await shot('calendar-'+choice);
      assert((await call(reader,path)).activities.some(a=>a.title===title && a.time===time && a.editorial?.choice===choice && !a.placeId));
    }
    await p.reload();
    const plan=await call(reader,path);assert.equal(plan.activities.length,2);
    const rows=await ideas();assert.equal(rows.length,2);
    const entry=rows[0];
    await call(reader,saved+'/'+entry.id,{version:entry.version},'DELETE');
    await call(reader,saved,{operationId:key(),sources:[entry.source],personalNote:'Lần sau thử loại khác'});
    await call({tab:second,headers:reader.headers},saved+'/'+entry.id,{version:entry.version},'DELETE',409);
    assert((await ideas()).some(i=>i.personalNote==='Lần sau thử loại khác'));
    const remove={action:'remove-stop',stopId:plan.activities[0].id,operationId:key(),baseRevision:plan.trip.revision};
    await call(reader,path+'/apply',remove);await call(reader,path+'/apply',remove);
    assert.equal((await call(reader,path)).activities.length,1);
    assert.equal((await ideas()).length,2);
    const viewer=await login(2),uid='beta2-demo-viewer';
    await db.doc('beta2Trips/'+trip.id+'/grants/'+uid).set({state:'ACTIVE',role:'VIEWER',expiresAt:null});
    await db.doc('beta2Accounts/'+uid+'/trips/'+trip.id).set({id:trip.id});
    const remaining=await call(reader,path);
    const denied={...remove,operationId:key(),baseRevision:remaining.trip.revision,stopId:remaining.activities[0].id};
    await call(viewer,path+'/apply',denied,'POST',403);
    assert.equal((await call(reader,path)).activities.length,1);
    assert.equal((await call(viewer,saved)).items.length,0);
    report.coffee={viewer:403,choices:options,combined:2,afterReplay:2,staleDelete:409,afterUndo:1,privateIdeas:2};
  }finally{await second.close()}
}

async function rollback({db,reader,report,path}){
  const {serve}=await import('../../services/api/src/disc/feed.ts');
  const {enabled,isolated}=await import('../../services/api/src/disc/outbox.ts');
  const {resolveEditorial}=await import('../../services/api/src/place-detail.ts');
  assert(isolated());
  const uid='beta2-demo-owner';
  const snapshot=async()=>{
    const account=db.doc('beta2Accounts/'+uid);
    const count=async collection=>(await account.collection(collection).limit(100).select().get()).size;
    const trip=await call(reader,path);
    return {receipts:await count('receipts'),ideas:await count('ideas'),revision:trip.trip.revision,
      activities:trip.activities.map(a=>[a.id,a.time,a.title]),kept:(await call(reader,'/v1/saved-ideas')).items.map(a=>[a.id,a.version])};
  };
  const baseline=await snapshot();
  assert.equal(baseline.ideas,2);assert(baseline.receipts>=2);
  const sample={place:'hoi-an',note:'buoi-sang',choice:'general'};
  const original=resolveEditorial(sample);
  const flags=['TRIPMATE_DISC_EDITION','TRIPMATE_DISC_RERANK','TRIPMATE_DISC'];
  const records=[];
  for(const flag of flags){
    const old=process.env[flag];
    try{
      process.env[flag]='off';
      if(flag==='TRIPMATE_DISC')assert(!enabled());
      else{
        const {items}=await serve(db,uid,{session:'roll-'+flag.replaceAll('_','-')});
        if(flag===flags[0]){
          assert.ok(items.length>=9 && items.length<=20);
          assert.ok(!items.some(item=>item.kind==='place'&&item.value.match?.revision));
        }else assert.equal(items.length,20);
      }
      assert(resolveEditorial(sample));
      assert.deepEqual(await snapshot(),baseline);
      records.push({flag,unchanged:true});
    }finally{if(old===undefined)delete process.env[flag];else process.env[flag]=old}
  }
  assert.deepEqual(resolveEditorial(sample),original);
  assert.deepEqual(await snapshot(),baseline);
  report.rollback={records,restored:true,activities:baseline.activities.length,receipts:baseline.receipts,ideas:baseline.ideas};
}
