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
   const firstPin=p.locator('.tm-plan-node').filter({hasText:'Ăn sáng'}).locator('.tm-first-pin');
   assert.match(await firstPin.getAttribute('aria-label'),/Ăn sáng/);
   assert.equal(await firstPin.innerText(),'Ghim vị trí');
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
  for(const [width,height] of [[320,844],[667,375],[390,844]]){
   await p.setViewportSize({width,height});
   const map=p.locator('.tm-atlas-toggle');
   await map.click();await p.locator('.tm-atlas .tm-toggle-streets').waitFor();
   const dock=await p.evaluate(()=>{
    const nav=document.querySelector('.tm-mobile-bottom nav');
    const add=document.querySelector('.tm-add-day-stop');
    const a=add.getBoundingClientRect(),n=nav.getBoundingClientRect();
    return {separate:n.right<=a.left && a.right<=innerWidth,clear:add.contains(document.elementFromPoint(a.left+a.width/2,a.top+a.height/2)),
     visible:a.top>0 && a.bottom<=innerHeight && a.height>=44 && a.width>=44,
     targets:[...nav.querySelectorAll('a')].every(link=>link.offsetWidth>=44 && link.offsetHeight>=44),
     overflow:document.documentElement.scrollWidth-innerWidth};
   });
   await record({width,height,...dock});
   assert.deepEqual(dock,{separate:true,clear:true,visible:true,targets:true,overflow:0});
   await shot(p,'map-'+width);await map.click();
  }
  const viewMenu=p.locator('.tm-plan-toolbar .tm-action-menu>summary');
  const compact=p.locator('.tm-layout-toggle');
  const scenic=p.locator('.tm-waypoint-photo');
  await scenic.first().waitFor();
  await viewMenu.click();
  await compact.click();
  assert.equal(await scenic.count(),0);
  assert.match(await rows.nth(1).innerText(),/Hồ Xuân Hương/);
  await shot(p,'compact');
  await viewMenu.click();
  await compact.click();
  await scenic.first().waitFor();
  await p.locator('.tm-waypoint-locate').first().click();
  await p.locator('.tm-atlas-toggle[aria-expanded=true]').waitFor();
  await wait(500);
  await shot(p,'focused-stop');
  await p.locator('.tm-atlas-toggle').click();
  await record({compact:true,showPhotos:true,mapFromStop:true});
  const input=p.locator('.tm-activity-note .tm-writing-title input');
  const save=p.locator('.tm-plan-save button[type=submit]');
  await p.locator('.tm-first-pin').click();await input.waitFor();assert.equal(await input.inputValue(),'Ăn sáng');
  assert.ok(await save.isDisabled());
  await input.fill('Ăn sáng ở chợ');assert.ok(await save.isEnabled());
  await input.fill('Ăn sáng');assert.ok(await save.isDisabled());
  assert.ok(await p.locator('form.tm-activity-note .tm-stop-field').first().evaluate(n=>n.open));
  await p.keyboard.press('Escape');await input.waitFor({state:'hidden'});
  const day1=(await read()).activities;
  await pill.nth(1).click();await p.locator('.tm-start-saved').waitFor();await shot(p,'empty');
  const field=p.locator('.tm-agenda-search input');
  const results=p.locator('.tm-agenda-results');
  for(const [width,height] of [[1440,900],[320,700],[390,844]]){
   await p.setViewportSize({width,height});
   await field.fill('zzzzzz');await results.locator('[role=status]').waitFor();
   await field.press('Escape');assert.equal(await field.inputValue(),'');
   await field.fill('ho xuan huong');
   const match=results.getByRole('button').filter({hasText:'Hồ Xuân Hương'}).first();
   await match.waitFor();assert.match(await match.innerText(),/Đã có trong chuyến/);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await shot(p,'search-'+width);
   await field.press('ArrowDown');
   assert.ok(await results.locator('button').first().evaluate(b=>b===document.activeElement));
   await match.click();await input.waitFor();
   assert.equal(await input.inputValue(),'Hồ Xuân Hương');
   assert.match(await p.locator('.tm-activity-note .tm-slot-date').innerText(),/Ngày 2/);
   assert.ok((await p.locator('.tm-activity-note .tm-stop-field').first().innerText()).includes('Hồ Xuân Hương'));
   if(width>=1200)await p.locator('.tm-planner-inspector header button').click();
   else await p.keyboard.press('Escape');
   await input.waitFor({state:'hidden'});await field.waitFor();
   assert.equal(await pill.nth(1).getAttribute('aria-current'),'date');
   assert.deepEqual((await read()).activities,day1);
   await record({width,accentInsensitive:true,repeatedPlace:true,dayKept:true,cancelUnchanged:true});
  }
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
