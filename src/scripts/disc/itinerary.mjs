import assert from 'node:assert/strict';
import {installMeter} from '../m6-meter.mjs';
import {call} from '../m6-pilot.mjs';

export async function itineraryTest({db,reader,p,report,shot,wait}){
  const first='hoi-an-chua-cau',last='hai-cafe',third='hoi-an-cho';
  const path=id=>'/v1/saved/place/'+id;
  const save=(id,enabled)=>call(reader,path(id),{enabled},'PUT');
  for(const id of [first,last,third,'hoi-an'])await save(id,false);
  const requests=[];
  p.on('request',request=>{
    const url=new URL(request.url());
    if(url.pathname.startsWith('/v1/'))requests.push({path:url.pathname,method:request.method()});
  });
  const writes=()=>requests.filter(r=>r.path.startsWith('/v1/trips') && r.method!=='GET');
  const card=id=>p.locator('[data-result="place-'+id+'"]');
  const action=id=>card(id).locator('[data-save-kind="place"]');
  const prompt=p.locator('.tm-saved-plan');
  const toggle=async(id,yes)=>{
    await action(id).scrollIntoViewIfNeeded();
    await card(id).locator('[data-save-kind="place"][aria-disabled="false"][aria-pressed="'+!yes+'"]').waitFor();
    await action(id).click();
    await card(id).locator('[data-save-kind="place"][aria-pressed="'+yes+'"][aria-disabled="false"]').waitFor();
  };
  await p.setViewportSize({width:390,height:844});
  await p.goto('/explore');
  await p.locator('.tm-explore-search input[type=search]').first().fill('Hội An');
  await card(first).waitFor({timeout:12000});
  await toggle(first,true);
  assert.equal(await prompt.count(),0);
  await toggle(last,true);
  await wait(450);
  assert.equal(await prompt.count(),1,'offer a preview after the second confirmed save');
  assert.equal(writes().length,0);
  assert.equal(requests.filter(r=>r.path==='/v1/saved').length,0);
  await prompt.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await wait(300);await shot('prompt');
  const preview=prompt.getByRole('button',{name:'Xếp thử',exact:true});
  await preview.press('Enter');
  const route=p.locator('.tm-route-draft');
  const verify=async()=>{
    await route.locator('.tm-route-line').nth(1).waitFor();
    assert.deepEqual((await route.locator('.tm-route-line strong').allTextContents()).sort(),['Chùa Cầu','Hai Café'].sort());
    assert(!/hoi-an|hai-cafe|Hội An/.test(await p.evaluate(()=>JSON.stringify(history.state))));
    assert.equal(writes().length,0);
  };
  await verify();
  await wait(400);await shot('draft');
  await p.getByRole('button',{name:'Quay lại Khám phá'}).click();
  await card(first).waitFor();
  await toggle(last,false);
  assert.equal(await prompt.count(),0);
  await toggle(last,true);
  await prompt.getByRole('button',{name:/Bỏ qua/}).click();
  assert.equal(await prompt.count(),0);
  await toggle(third,true);
  assert.equal(await prompt.count(),0);
  assert.equal(writes().length,0);
  report.preview={noWrites:true,keyboard:true,noLibraryRead:true,skip:true};
  p.setDefaultTimeout(8500);
  const library=async()=>{
    await p.goto('/saved');
    await p.getByRole('button',{name:'Chọn nhiều',exact:true}).click();
    const invitation=prompt.filter({hasText:'Hội An'});
    await invitation.waitFor();
    return invitation;
  };
  const rows=route.locator('.tm-route-line');
  await p.goto('/places/'+last);
  await p.locator('.tm-place-tasks [data-save-kind="place"][aria-pressed="true"][aria-disabled="false"]').waitFor();
  const related=p.getByRole('button',{name:'Trải nghiệm liên quan',exact:true});
  await related.click();
  const item=p.locator('.tm-place-links article').filter({has:p.locator('a[href="/places/'+first+'"]')});
  const mark=pressed=>item.locator('[data-save-kind="place"][aria-disabled="false"][aria-pressed="'+pressed+'"]');
  await mark(true).click();await mark(false).click();await mark(true).waitFor();
  await prompt.waitFor();
  await preview.click();
  await rows.filter({hasText:'Hai Café'}).waitFor();
  await rows.filter({hasText:'Chùa Cầu'}).waitFor();
  await p.getByRole('button',{name:'Quay lại địa điểm'}).click();
  await item.waitFor();
  assert.equal(await related.getAttribute('aria-expanded'),'true');
  report.preview.related=true;
  report.viewports=[];
  const meter=installMeter();
  const sample=async run=>{
    const start=requests.length;
    const db=meter.start();
    try{await run();await wait(450)}finally{meter.end()}
    const calls=requests.slice(start);
    return {db,calls:calls.length,saved:calls.filter(r=>r.path==='/v1/saved').length,places:calls.filter(r=>r.path==='/v1/places').length};
  };
  await library();
  for(const name of ['Hai Café','Chùa Cầu','Chợ Hội An'])await p.getByRole('checkbox',{name,exact:true}).check();
  report.manual=await sample(async()=>{
    await p.locator('.tm-selection-bar .tm-primary').click();
    await p.locator('button.tm-create-submit:enabled').waitFor();
  });
  for(const width of [320,360,768,1280,1440,1528,390]){
    const dark=[360,1280].includes(width),larger=[320,768].includes(width);
    await p.emulateMedia({colorScheme:dark?'dark':'light',reducedMotion:'reduce'});
    await p.setViewportSize({width,height:width===1528?647:800});
    const invitation=await library();
    if(larger)await p.addStyleTag({content:'html{font-size:125%!important}'});
    assert.match(await invitation.innerText(),/3 điểm đã lưu ở Hội An/);
    await invitation.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await wait(300);await shot('library-'+width);
    const covered=await p.locator('.tm-saved-check:has(img)').evaluateAll(tiles=>tiles.filter(tile=>
      tile.querySelector('.tm-saved-tick').getBoundingClientRect().bottom>
        tile.querySelector('[data-photo-caption]').getBoundingClientRect().top).length);
    assert.equal(covered,0,'captions overlap selection controls at '+width);
    const clipped=await p.locator('.tm-saved-check [data-photo-caption] strong').evaluateAll(names=>names.filter(el=>
      el.getBoundingClientRect().height<parseFloat(getComputedStyle(el).fontSize)).length);
    assert.equal(clipped,0,'caption text clipped at '+width);
    const button=invitation.getByRole('button',{name:'Xếp thử'});
    const cost=await sample(async()=>{
      if(width===768)await button.press('Enter');else await button.click();
      await rows.nth(2).waitFor();
    });
    assert.equal(cost.saved,1);
    assert.equal(cost.db.writes,0);
    await route.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await wait(300);await shot('day-'+width);
    assert.equal(writes().length,0);
    report.viewports.push({width,dark,larger,covered,clipped,cost});
    if(width===768){
      await p.getByRole('button',{name:'Quay lại Đã lưu'}).click();
      await p.locator('.tm-saved-plan').filter({hasText:'Hội An'}).waitFor();
      report.preview.libraryBack=true;
    }
  }
  meter.close();
  const cafe=rows.filter({hasText:'Hai Café'}).locator('select');
  await cafe.selectOption('0');
  const submit=p.locator('button.tm-create-submit');
  const other=await p.context().newPage();
  try{
    await other.goto('/places/'+third);
    const saveOther=pressed=>other.locator('.tm-place-tasks [data-save-kind="place"][aria-disabled="false"][aria-pressed="'+pressed+'"]');
    await saveOther(true).click({timeout:12000});await saveOther(false).waitFor({timeout:12000});
    await p.bringToFront();
    await wait(800);
    assert(await submit.isDisabled(),'draft must recheck a removal from another tab');
    await p.getByText(/Không còn trong Đã lưu/).first().waitFor();
    await p.getByText(/Không còn trong Đã lưu/).first().scrollIntoViewIfNeeded();
    await shot('removed');
    await p.getByRole('button',{name:'Bỏ các điểm không còn trong Đã lưu'}).click();
    assert.equal(await cafe.inputValue(),'0');
    assert.equal(await rows.count(),2);
  }finally{await other.close()}
  assert.equal(writes().length,0);
  report.preview.crossTab=true;
  const response=()=>p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/trips' && r.request().method()==='POST');
  const [created]=await Promise.all([response(),submit.click()]);
  assert.equal(created.status(),200);
  const input=created.request().postDataJSON();
  const {id,initial}=await created.json();
  assert.equal(writes().length,1);
  const stops=plan=>plan.activities.map(r=>[r.placeId,r.dayIndex,r.date]).sort();
  const expected=[[last,null,null],[first,1,null]].sort();
  assert.deepEqual(stops(initial),expected);
  const replay=await call(reader,'/v1/trips',input);
  assert.equal(replay.id,id);assert(!replay.initial);
  assert.deepEqual(stops(await call(reader,'/v1/trips/'+id)),expected);
  report.confirm={writes:1,scheduled:1,idea:1,retry:true};
  await p.waitForURL('**/trips/'+id+'/planner**');
  await (await library()).getByRole('button',{name:'Xếp thử'}).click();
  await rows.nth(1).waitFor();
  const target=p.locator('.tm-route-target select');
  await target.selectOption(id);
  await p.locator('.tm-merge-existing').nth(1).waitFor();
  assert.equal(await p.locator('.tm-merge-existing').count(),2);
  assert.equal(await p.locator('.tm-route-merge .tm-primary').count(),0);
  assert.equal(await p.locator('.tm-merge-existing input:checked').count(),0);
  assert.equal(writes().length,1);
  report.confirm.duplicates=2;
  await target.selectOption('');
  await rows.nth(1).waitFor();
  await save(first,false);
  const [stale]=await Promise.all([response(),submit.click()]);
  assert.equal(stale.status(),403);
  await p.getByText(/Không còn trong Đã lưu/).first().waitFor();
  assert(await submit.isDisabled());
  const key=stale.request().postDataJSON().operationId;
  const receipts=await db.collectionGroup('operations').where('operationId','==',key).get();
  assert(receipts.empty);
  assert.equal(writes().length,2);
  report.stale={status:403,receipts:receipts.size};
  await p.reload();
  await p.getByText('Phương án đã hết phiên.',{exact:true}).waitFor();
  assert.equal(await rows.count(),0);
  assert.equal(writes().length,2);
  report.preview.expired=true;
  assert(report.screens.every(x=>x.overflow===0));
}
