import assert from 'node:assert/strict';
import {newPlan,ownerOf} from './trip-fixture.mjs';

export async function run({p,shot,record}){
 const owner=await ownerOf(p);
 const errors=[];
 p.on('pageerror',error=>errors.push(error.message));
 p.setDefaultTimeout(14500);
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(Date.now());
 const tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10);
 const following=new Date(Date.parse(tomorrow)+86400000).toISOString().slice(0,10);
 const snapshot=async name=>{
  await p.waitForTimeout(220);
  await shot(p,name);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflows');
 };
 const openToday=async title=>{
  await p.goto('/today');
  const picker=p.locator('.tm-today-header summary').first();
  await picker.waitFor();
  if(!(await picker.innerText()).includes(title)){
   await picker.click();
   await p.locator('.tm-today-option').filter({hasText:title}).click();
  }
  await picker.filter({hasText:title}).waitFor();
 };
 try{
  for(const width of [390,1440]){
   await p.setViewportSize({width,height:width===390?844:900});
   await p.emulateMedia({colorScheme:width===390?'light':'dark'});
   // The browser clock is simulated. The server independently rejects edits
   // to elapsed visits. Keep this proposal in its future at any run time.
   await p.clock.setFixedTime(new Date(tomorrow+'T08:00:00+07:00'));
   const title='Vé chiều Đà Lạt '+width;
   const plan=await newPlan(owner,{title,startDate:tomorrow,endDate:following});
   await plan.add({date:tomorrow,title:'Cà phê',time:'09:00',visit:{minutes:60}},'','coffee');
   await plan.add({date:tomorrow,title:'Hiệu sách',time:'10:00',visit:{minutes:45}},'','bookshop');
   await plan.add({date:tomorrow,title:'Vé tàu',time:'11:15',visit:{minutes:30,windows:[{open:'11:15',close:'11:45'}]}},'','train');
   await plan.add({date:following,title:'Đi dạo',time:'09:00',visit:{minutes:120}},'','walk');
   await plan.add({date:following,title:'Gặp bạn',time:'13:00',visit:{minutes:90}},'','friends');
   const original=await plan.read();
   await p.goto('/trips/'+plan.id+'/planner?day='+following);
   const advisor=p.locator('.tm-plan-timeline .tm-smart-day');
   await advisor.locator('summary').click();
   assert.equal(await advisor.locator('.tm-smart-pause').count(),0);
   await advisor.locator('input').fill('15');
   const lunch=advisor.locator('.tm-smart-pause').filter({hasText:'Ăn trưa'});
   await lunch.waitFor();
   assert.match(await lunch.innerText(),/12:00–12:45/);
   await snapshot('break-'+width);
   await lunch.locator('button').click();
   const draft=p.locator('.tm-activity-note');
   assert.equal(await draft.locator('.tm-writing-title input').inputValue(),'Ăn trưa');
   assert.equal(await draft.locator('.tm-slot-time input').inputValue(),'12:00');
   assert.deepEqual((await plan.read()).activities,original.activities);
   await openToday(title);
   const travel=p.locator('.tm-when');
   await travel.locator('summary').click();
   await travel.locator('input').first().fill('105');
   await travel.locator('.tm-smart-departure').filter({hasText:'45 phút'}).waitFor();
   await snapshot('departure-'+width);
   await travel.locator('.tm-smart-departure a').click();
   const form=p.locator('.tm-delay-day');
   assert.equal(await form.locator('[name=delayFrom]').inputValue(),'coffee');
   assert.equal(await form.locator('[name=lateMinutes]').inputValue(),'45');
   await form.locator('[name=delayTravel]').fill('5');
   await form.locator('.tm-smart-delay .tm-inline-action').click();
   await form.locator('.tm-smart-choice').first().waitFor();
   await snapshot('delay-'+width);
   await form.locator('.tm-smart-choice').filter({hasText:'Rút còn'}).first().click();
   const preview=form.locator('.tm-delay-preview');
   await preview.waitFor();
   assert.match(await preview.innerText(),/09:45/);
   assert.match(await preview.innerText(),/11:15/);
   assert.deepEqual((await plan.read()).activities,original.activities);
   const confirmed=p.waitForResponse(r=>r.url().endsWith(plan.trip+'/apply')&&r.request().method()==='POST');
   await form.locator('button.tm-primary').click();
   const result=await confirmed;
   assert.equal(result.status(),200,'Delay confirmation '+(result.ok()?'ok':(await result.json()).code));
   await form.waitFor({state:'hidden'});
   const changed=await plan.read();
   assert.equal(changed.trip.revision,original.trip.revision+1);
   assert.equal(changed.activities.find(s=>s.id==='train').time,'11:15');
   assert.equal(changed.activities.find(s=>s.id==='coffee').visit.minutes,30);
   const diaryTitle='Ghé hồ '+width;
   const diary=await newPlan(owner,{title:diaryTitle,startDate:today,endDate:tomorrow});
   await diary.add({date:today,title:'Hồ Xuân Hương',time:'09:00',placeId:'da-lat'},'Ghi chú không chia sẻ','lake');
   await diary.apply({action:'check-in',stopId:'lake'});
   await p.clock.setFixedTime(new Date(today+'T20:00:00+07:00'));
   await openToday(diaryTitle);
   const journal=p.locator('.tm-day-journal');
   await journal.locator('summary').click();
   const input=journal.locator('textarea');
   const text=await input.inputValue();
   assert.match(text,/Hồ Xuân Hương/);
   assert.doesNotMatch(text,/Ghi chú không chia sẻ/);
   await input.fill(text+'\nChiều bên hồ.');
   await snapshot('journal-'+width);
   await journal.getByRole('button',{name:/Mở bưu thiếp/}).click();
   await p.locator('.tm-card-room').waitFor();
   await snapshot('postcard-'+width);
   await p.keyboard.press('Escape');
   await p.locator('.tm-card-room').waitFor({state:'hidden'});
   await journal.getByRole('button',{name:'Soạn bản nháp nhật ký'}).click();
   assert.match(await p.locator('.tm-primary-caption textarea').inputValue(),/Chiều bên hồ/);
   await record({width,previewOnly:true,missingTransfersBlocked:true,delay:45,protectedTicket:true,privateNoteExcluded:true,postcardOpened:true,editedDraft:true});
  }
  assert.deepEqual(errors,[]);
 }catch(error){await shot(p,'failure');throw error}
}
