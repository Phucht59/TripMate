import assert from 'node:assert/strict';
import {newPlan,key} from './trip-fixture.mjs';

const origin='https://127.0.0.1:4173';
const ny='America/New_York',day='2026-11-01',time='01:30';
const first=Date.parse(day+'T05:30Z'),second=Date.parse(day+'T06:30Z');

async function today(p,title,instant){
  await p.clock.setFixedTime(new Date(instant));
  await p.goto('/today');
  const picker=p.locator('.tm-today-header summary').first();
  await picker.waitFor();
  if(!(await picker.innerText()).includes(title)){
    await picker.click();
    await p.locator('.tm-today-option').filter({hasText:title}).click();
    await picker.filter({hasText:title}).waitFor();
  }
}

export async function checkClock({p:primary,record,shot,login,baseURL},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  assert.equal(baseURL,origin);
  assert.equal(new URL(primary.url()).origin,origin);
  const owner=await login(5),p=owner.tab;
  const errors=[];
  p.on('pageerror',err=>errors.push(err.name));
  try{
    assert.equal(new URL(p.url()).origin,origin);
    await p.bringToFront();
    await p.setViewportSize({width,height:width===390?844:900});
    const suffix=key().slice(-6);
    const title='Đổi giờ ở New York '+suffix;
    const plan=await newPlan(owner,{title,destination:'New York',timezone:ny,startDate:day,endDate:'2026-11-02'});
    const tokyo='Giao thừa Tokyo '+suffix;
    const night=await newPlan(owner,{title:tokyo,destination:'Tokyo',timezone:'Asia/Tokyo',startDate:'2026-12-31',endDate:'2027-01-01'});
    await night.add({title:'Ngắm pháo hoa',date:'2026-12-31',time:'23:45',visit:{minutes:30}});
    await night.add({title:'Gặp nhau ở ga',date:'2027-01-01',time:'00:30'});
    const fields={title:'Chuyến tàu thứ hai',date:day,time};
    const revision=(await plan.read()).trip.revision;
    assert.equal((await plan.add(fields,'',key(),422)).code,'clock-choice');
    assert.equal((await plan.add({...fields,occurrence:second+1},'',key(),422)).code,'clock-choice');
    assert.equal((await plan.add({...fields,time:'02:30',occurrence:second},'',key(),422)).code,'clock-choice');
    assert.equal((await plan.read()).trip.revision,revision);

    await p.goto('/trips/'+plan.id+'/planner?day='+day);
    await p.locator('.tm-add-day-stop:visible').first().click();
    const editor=p.locator('.tm-activity-note:visible'),save=p.locator('.tm-plan-save button[type=submit]:visible');
    await editor.locator('.tm-writing-title input').fill(fields.title);
    const input=editor.locator('.tm-slot-time input');
    await input.fill(time);
    const choice=editor.locator('.tm-clock-choice'),options=choice.getByRole('radio');
    await choice.waitFor();
    assert.match(await choice.innerText(),/America\/New_York/);
    assert.deepEqual(await options.evaluateAll(inputs=>inputs.map(i=>Number(i.value))),[first,second]);
    assert.equal(await choice.locator(':checked').count(),0);
    assert.equal(await save.isDisabled(),true);
    await options.first().check();
    assert.equal(await save.isEnabled(),true);
    await input.fill('01:31');
    assert.equal(await choice.locator(':checked').count(),0);
    assert.equal(await save.isDisabled(),true);
    await input.fill(time);
    await options.nth(1).check();
    assert.equal(await save.isEnabled(),true);
    await choice.scrollIntoViewIfNeeded();
    assert.ok(await choice.evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1));
    await shot(p,'dalat-clock-choice-'+width);
    const response=p.waitForResponse(r=>r.request().method()==='POST' && new URL(r.url()).pathname===plan.trip+'/apply');
    await save.click();
    assert.equal((await response).status(),200);
    await editor.waitFor({state:'hidden'});
    const saved=(await plan.read()).activities;
    assert.equal(saved.length,1);
    assert.equal(saved[0].occurrence,second);
    assert.equal(saved[0].date,day);
    // A pre-Companion client has no occurrence field when editing text.
    const changed={...fields,title:'Chuyến tàu về ga'};
    await plan.add(changed,'',saved[0].id);
    assert.equal((await plan.read()).activities[0].occurrence,second);
    await p.reload();
    await p.locator('.tm-plan-step .tm-clock-notice').filter({hasText:'UTC-05:00'}).waitFor();
    await shot(p,'dalat-clock-saved-'+width);
    await plan.add({title:'Chuyến tàu sớm',date:day,time,occurrence:first,visit:{minutes:10}});

    await today(p,title,'2026-11-01T05:45Z');
    const hero=p.locator('#today-stop');
    await hero.filter({hasText:changed.title}).waitFor();
    await p.locator('.tm-next-description').filter({hasText:'UTC-05:00'}).waitFor();
    await p.locator('.tm-local-time[title="America/New_York"]').filter({hasText:'01:45'}).waitFor();
    assert.equal(await p.locator('.tm-overdue-prompt:visible').count(),0);
    await shot(p,'dalat-clock-fold-'+width);

    await today(p,tokyo,'2026-12-31T14:55Z');
    await hero.filter({hasText:'Ngắm pháo hoa'}).waitFor();
    const clock=p.locator('.tm-local-time[title="Asia/Tokyo"]');
    await clock.filter({hasText:'23:55'}).waitFor();
    const tick=async instant=>{
      await p.clock.setFixedTime(new Date(instant));
      await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    };
    await tick('2026-12-31T15:05Z');
    await clock.filter({hasText:'00:05'}).waitFor();
    await p.locator('.tm-live-duration').filter({hasText:'Từ hôm qua'}).waitFor();
    assert.equal(await hero.innerText(),'Ngắm pháo hoa');
    await shot(p,'dalat-clock-new-year-'+width);
    await tick('2026-12-31T15:15Z');
    await hero.filter({hasText:'Gặp nhau ở ga'}).waitFor();
    assert.deepEqual(errors,[]);
    await record({id:'C12',width,selectedOffset:'UTC-05:00',deviceZone:await p.evaluate(()=>Intl.DateTimeFormat().resolvedOptions().timeZone),
      tripZones:[ny,'Asia/Tokyo'],legacyEdit:true,invalidChoicesRejected:3,overnightAtNewYear:true});
  }catch(error){
    await shot(p,'dalat-clock-failure-'+width);
    throw error;
  }finally{
    await p.context().close();
    await primary.bringToFront();
  }
}
