import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {key,ownerOf} from './trip-fixture.mjs';

// A22. Run from scripts/tm94/dalat.mjs. All successful writes use the real UI.
// A single independent request checks that the server also requires repeatOf.
export async function checkUndated({p,record,shot,login,baseURL},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  const owner=await ownerOf(p);
  const placeId='da-lat',title='Hồ Xuân Hương';
  const fit=async()=>{
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  };
  async function submit(path,button){
    const [response]=await Promise.all([
      p.waitForResponse(r=>r.request().method()==='POST' && r.url()===baseURL+path),
      button.click(),
    ]);
    assert.equal(response.status(),200);
    return {input:response.request().postDataJSON(),receipt:await response.json()};
  }
  await p.goto('/trips/new');
  await p.locator('input[name=destination]').fill('Đà Lạt');
  await p.locator('.tm-travel-date-title input[type=checkbox]').check();
  await p.locator('.tm-invite-after input').uncheck();
  assert.equal(await p.locator('.tm-date-pair input').count(),0);
  const created=await submit('/v1/trips',p.locator('.tm-create-submit'));
  assert.deepEqual([created.input.startDate,created.input.endDate],[null,null]);
  const {id}=created.receipt;
  const trip='/v1/trips/'+id,apply=trip+'/apply',planner='/trips/'+id+'/planner';
  const read=()=>call(owner,trip);
  await p.waitForURL(url=>url.pathname===planner);
  const empty=await read();
  assert.deepEqual(empty.activities,[]);
  assert.deepEqual([empty.trip.startDate,empty.trip.endDate],[null,null]);
  const revision=empty.trip.revision;
  const writes=[];
  const watch=req=>{
    if(req.method()==='POST' && req.url()===baseURL+apply)writes.push(req.postDataJSON().action);
  };
  const modal=p.getByRole('dialog',{name:'Thêm vào chuyến đi'});
  const day=modal.locator('.tm-calendar-pair input[type=number]');
  const time=modal.locator('.tm-calendar-pair input[type=time]');
  const save=modal.locator('button[type=submit]');
  const existing=modal.locator('.tm-existing-visits');
  const repeat=existing.locator('input[name=repeatVisit]');
  const selectedIdea=p.locator('.tm-plan-ideas .tm-plan-row[aria-current=location]');
  async function open(){
    await p.goto('/places/'+placeId);
    await p.locator('.tm-place-tasks .tm-primary').click();
    await modal.locator('select').first().selectOption(id);
    await modal.locator('.tm-trip-context').filter({hasText:'Chưa chốt ngày'}).waitFor();
    await modal.getByText('Nhóm sẽ thấy ý tưởng này. Chưa đặt ngày giờ.',{exact:true}).waitFor();
    assert.equal(await day.inputValue(),'');
    assert.equal(await time.inputValue(),'');
    assert.ok(await time.isDisabled());
    assert.equal(await modal.locator('input[type=date],.tm-time-picks').count(),0);
    assert.equal(await save.innerText(),'Lưu vào ý tưởng');
  }
  async function already(ideaId){
    await open();
    await existing.getByText('Đã có trong chuyến',{exact:true}).waitFor();
    const link=existing.getByRole('link');
    assert.equal(await link.count(),1);
    assert.equal(await link.getAttribute('href'),planner+'?stop='+ideaId);
    assert.match(await link.innerText(),/Hồ Xuân Hương\s*·\s*Đã trong Ý tưởng/);
    assert.ok(await save.isDisabled());
    assert.equal(await repeat.isChecked(),false);
    await fit();
    return link;
  }
  const slot=row=>[row.placeId,row.date,row.dayIndex??null,row.time];
  const idea=[placeId,null,null,null],visit=[placeId,null,2,null];
  p.on('request',watch);
  try{
    await open();
    const first=await submit(apply,save);
    assert.equal(first.input.action,'save-stop');
    assert.equal(first.input.baseRevision,revision);
    assert.equal(first.input.repeatOf,undefined);
    assert.deepEqual(slot(first.input.fields),idea);
    const ideaId=first.input.stopId;
    assert.ok(ideaId);
    await p.waitForURL(url=>url.pathname===planner && url.searchParams.get('ideas')==='1');
    await selectedIdea.filter({hasText:title}).waitFor();
    assert.equal(await selectedIdea.locator('time').count(),0);
    const one=await read();
    assert.equal(one.trip.revision,revision+1);
    assert.deepEqual(one.activities.map(slot),[idea]);
    assert.equal(one.activities[0].id,ideaId);
    const link=await already(ideaId);
    await shot(p,'dalat-undated-existing-'+width);
    await link.click();
    await p.waitForURL(url=>url.pathname===planner && url.searchParams.get('stop')===ideaId);
    await selectedIdea.filter({hasText:title}).waitFor();
    assert.deepEqual(writes,['save-stop'],'Opening an existing visit must not save another one');
    assert.equal((await read()).trip.revision,revision+1);
    // Use the current revision and a fresh id so the missing consent is the
    // only reason for rejecting this otherwise valid duplicate.
    await call(owner,apply,{...first.input,baseRevision:revision+1,operationId:key(),stopId:key()},'POST',409);
    const unchanged=await read();
    assert.equal(unchanged.trip.revision,revision+1);
    assert.deepEqual(unchanged.activities,one.activities);
    await already(ideaId);
    await day.fill('2');
    assert.equal(await save.innerText(),'Thêm vào lịch');
    assert.ok(await save.isDisabled());
    await repeat.check();
    assert.ok(await save.isEnabled());
    assert.equal(await time.inputValue(),'');
    await fit();
    await shot(p,'dalat-undated-repeat-'+width);
    const second=await submit(apply,save);
    assert.equal(second.input.action,'save-stop');
    assert.equal(second.input.repeatOf,ideaId);
    assert.equal(second.input.baseRevision,revision+1);
    assert.notEqual(second.input.stopId,ideaId);
    assert.deepEqual(slot(second.input.fields),visit);
    await p.waitForURL(url=>url.pathname===planner && url.searchParams.get('stop')===second.input.stopId);
    const selected=p.locator('.tm-plan-line .tm-plan-row[aria-current=location]').filter({hasText:title});
    await selected.waitFor();
    assert.match(await selected.locator('.tm-linked-day').innerText(),/Ngày 2/);
    assert.equal(await selected.locator('time').count(),0);
    await fit();
    await shot(p,'dalat-undated-saved-'+width);
    const final=await read();
    assert.deepEqual([final.trip.startDate,final.trip.endDate],[null,null]);
    assert.equal(final.trip.revision,revision+2);
    assert.equal(final.activities.length,2);
    assert.deepEqual(final.activities.find(row=>row.id===ideaId),one.activities[0]);
    assert.deepEqual(slot(final.activities.find(row=>row.id===second.input.stopId)),visit);
    assert.deepEqual(writes,['save-stop','save-stop']);
    await record({id:'A22',width,undated:true,viewOnlyWrites:0,implicitDuplicate:409,
      firstIdeaUnchanged:true,explicitRepeatDay:2,chosenTimes:final.activities.map(row=>row.time),
      planWrites:writes.length});
  }finally{p.off('request',watch)}
}
