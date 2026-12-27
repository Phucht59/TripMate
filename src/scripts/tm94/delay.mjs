import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {ownerOf,newPlan,joinPlan} from './trip-fixture.mjs';
export async function run({p,record,shot,login}){
 const owner=await ownerOf(p),{path,trip,add,read}=await newPlan(owner);
 const actors=[owner];
 const notices=async()=>Promise.all(actors.map(async actor=>(await call(actor,'/v1/notifications?mode=all')).items.filter(n=>n.type==='schedule').length));
 try{
  for(const [i,role] of [[1,'EDITOR'],[2,'VIEWER'],[3,'COMPANION']])actors.push(await joinPlan(owner,login,trip,i,role));
  await add({title:'Ăn sáng',time:'07:30'},'','start');
  await add({title:'Vé tàu',time:'10:00',visit:{minutes:60,windows:[{open:'10:00',close:'11:00'}]}},'','ticket');
  await add({title:'Dạo đêm',time:'23:00',visit:{minutes:30}},'','night');
  const baseline=await read(),prior=await notices();
  await p.bringToFront();await p.setViewportSize({width:390,height:844});p.setDefaultTimeout(8000);await p.goto(path);
  await p.locator('.tm-arrange-toggle').click();await p.locator('.tm-start-delay').click();const form=p.locator('.tm-delay-day');
  const anchor=form.locator('[name=delayFrom]'),confirm=form.locator('.tm-primary');
  assert.equal(await form.locator('[name=lateMinutes]').inputValue(),'45');
  await form.locator('input[name=delayTravel]').fill('10');
  await anchor.selectOption('night');assert.ok(await confirm.isDisabled());
  assert.match(await form.locator('[role=alert]').innerText(),/trong ngày/);await shot(p,'night');
  await anchor.selectOption('ticket');assert.ok(await confirm.isDisabled());assert.match(await form.locator('[role=alert]').innerText(),/cố định/);
  await shot(p,'ticket');await anchor.selectOption('start');
  const preview=form.locator('.tm-delay-preview');assert.match(await preview.innerText(),/07:30 → 08:15/);
  assert.equal(await preview.locator('[data-moved=true]').count(),1);await shot(p,'preview');
  assert.deepEqual((await read()).activities,baseline.activities);assert.deepEqual(await notices(),prior);
  const req=p.waitForRequest(r=>r.method()==='POST'&&r.url().endsWith(trip+'/apply'));
  await confirm.click();const request=(await req).postDataJSON();await form.waitFor({state:'hidden'});
  const confirmed=await read();assert.equal(confirmed.trip.revision,baseline.trip.revision+1);
  assert.deepEqual(confirmed.activities.map(x=>x.time),['08:15','10:00','23:00']);
  await call(owner,trip+'/apply',request);assert.equal((await read()).trip.revision,confirmed.trip.revision);
  const delta=(await notices()).map((n,i)=>n-prior[i]);assert.deepEqual(delta,[0,1,0,1]);
  await shot(p,'confirmed');
  await record({id:'TM-056',delay:45,ticketProtected:true,overnightBlocked:true,previewWrites:0,replayRevisions:1,notificationDelta:delta,roles:['actor','editor','viewer','companion']});
 }catch(e){await shot(p,'failure');throw e}finally{for(const {tab} of actors.slice(1))await tab.context().close()}
}
