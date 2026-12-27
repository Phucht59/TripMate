import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {catalog} from '../../services/api/src/catalog.ts';
import {ownerOf,newPlan} from './trip-fixture.mjs';
export async function run({p,shot,wait,record}){
 const owner=await ownerOf(p);
 const {add,path,read,date}=await newPlan(owner);
 const garden=[...catalog.values()].find(x=>x.name==='Vườn hoa thành phố Đà Lạt');
 await call(owner,'/v1/saved/place/'+garden.id,{enabled:true},'PUT');
 await add({time:'07:30',title:'Ăn sáng',location:'Gần chợ',sharedNote:'Ngày một'},'Chỉ ngày một','breakfast');
 await add({time:'09:30',title:'Hồ Xuân Hương',placeId:'da-lat'},'','lake');
 const before=process.env.TRIPMATE_TM94_BEFORE==='on';
 p.setDefaultTimeout(6800);
 const pill=p.locator('.tm-plan-day-list button'),rows=p.locator('.tm-plan-row');
 const drawer=p.locator('.tm-plan-drawer');
 try{
  for(const [width,height] of [[1528,643],[390,844]]){
   await p.setViewportSize({width,height});
   await p.goto(path);await rows.nth(1).waitFor();await wait(540);
   await shot(p,(before?'before-':'after-')+width);
   await record({id:'TM-052',width,expanded:await drawer.evaluate(n=>n.open),firstY:(await rows.first().boundingBox()).y,overflow:await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});
   if(before)continue;
   const focus=p.locator('.tm-itinerary-primary');
   const y=(await focus.boundingBox()).y;
   assert.ok(y+52<height);
   assert.match((await focus.innerText()).replace(/\s+/g,' '),/Khoảng 2 giờ hoạt động/);
   assert.doesNotMatch(await focus.innerText(),/Ăn sáng/);
   assert.match(await focus.locator('.tm-first-pin').getAttribute('aria-label'),/Ăn sáng/);
   const first=await rows.first().innerText();
   assert.match(first,/07:30/);assert.match(first,/Ăn sáng/);
   assert.equal(await drawer.evaluate(n=>n.open),false);
   await drawer.locator('summary').focus();await p.keyboard.press('Enter');await p.keyboard.press('Tab');
   assert.equal(await p.evaluate(()=>!!document.activeElement.closest('.tm-plan-kit')),true);
   await shot(p,'tools-'+width);
   await p.keyboard.press('Shift+Tab');await p.keyboard.press('Space');await wait(120);
   assert.equal(await drawer.evaluate(n=>n.open),false);
   await record({id:'TM-052',width,y,pin:'Ăn sáng',tab:true});
  }
  if(before)return;
  const input=p.locator('.tm-activity-note .tm-writing-title input');
  const save=p.locator('.tm-plan-save button[type=submit]');
  await p.locator('.tm-first-pin').click();await input.waitFor();assert.equal(await input.inputValue(),'Ăn sáng');
  assert.ok(await p.locator('form.tm-activity-note .tm-stop-field').first().evaluate(n=>n.open));
  await p.keyboard.press('Escape');await input.waitFor({state:'hidden'});
  const day1=(await read()).activities;
  await pill.nth(1).click();await p.locator('.tm-start-saved').waitFor();await shot(p,'empty');
  await p.locator('.tm-start-saved').click();await input.waitFor();assert.equal(await input.inputValue(),garden.name);
  const notes=p.locator('form.tm-activity-note .tm-stop-field').last();
  await notes.locator('summary').click();assert.equal(await notes.locator('textarea').inputValue(),'');
  await notes.locator('textarea').fill('Ngày hai');await notes.getByRole('button',{name:'Chỉ mình tôi'}).click();
  assert.equal(await notes.locator('textarea').inputValue(),'');await notes.locator('textarea').fill('Chỉ ngày hai');
  await p.locator('.tm-priority-choice input').check();await save.click();
  await input.waitFor({state:'hidden'});await rows.filter({hasText:garden.name}).first().waitFor();
  await shot(p,'added');const after=(await read()).activities;
  assert.deepEqual(after.filter(s=>s.date===date(1)),day1);
  const added=after.filter(s=>s.date===date(2));assert.equal(added.length,1);
  assert.equal(added[0].placeId,garden.id);assert.equal(added[0].time,null);assert.equal(added[0].sharedNote,'Ngày hai');
  assert.equal(added[0].priority,true);
  await pill.first().click();await rows.nth(1).waitFor();await shot(p,'returned');
  assert.equal(await rows.count(),2);
  await rows.first().click();await notes.locator('summary').click();await notes.getByRole('button',{name:'Chỉ mình tôi'}).click();
  assert.equal(await notes.locator('textarea').inputValue(),'Chỉ ngày một');
  await record({id:'TM-053',savedSameCity:true,dayOneUnchanged:true,dayTwo:1,notesIsolated:true,untimed:true,priority:true});
 }catch(e){await shot(p,'failure');throw e}
}
