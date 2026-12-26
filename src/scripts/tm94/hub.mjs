import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function run({p,login,f,wait,record,shot}){
 const incoming=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
 await p.goto('/trips');
 const actor={tab:p,headers:{authorization:(await incoming).headers().authorization}};
 const main=(await call(actor,'/v1/trips/'+f.tripId)).trip;
 const date=main.startDate;
 const create=async(title,timezone,startDate)=>(await call(actor,'/v1/trips',{operationId:key(),title,timezone,destination:'Hạ Long',startDate,endDate:startDate,savedPlaceIds:[]})).id;
 const local=await create('Đi trong ngày','Asia/Ho_Chi_Minh',date);
 const away=await create('Cùng ngày ở Tokyo','Asia/Tokyo',date);
 const open=await create('Hẹn sau','Asia/Ho_Chi_Minh',null);
 const start=Date.parse(date+'T00:00:00+07:00'),day=86400000;
 const viewer=await login(2);
 const frame=(tab,instant)=>tab.clock.setFixedTime(new Date(instant));
 const sync=async(tab,instant)=>{
  await frame(tab,instant);await tab.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await wait(200);
 };
 const lookup=(tab,id)=>tab.locator('.tm-trip-hub-card').filter({has:tab.locator('a[href^="/trips/'+id+'/"]')});
 const snapshots=[];
 const state=async(label,expected,remote)=>{
  const groups=await p.locator('.tm-trip-group').evaluateAll(gs=>gs.map(g=>({phase:g.dataset.phase,n:Number(g.querySelector('h2 span')?.textContent),links:[...g.querySelectorAll('.tm-trip-hub-card .tm-primary')].map(a=>a.getAttribute('href').split('/')[2])})));
  const all=groups.flatMap(g=>g.links);assert.equal(new Set(all).size,all.length);
  assert.ok(groups.every(g=>g.links.length===g.n));
  for(const [id,phase] of [[local,expected],[away,remote],[open,'undated']]){
    const card=lookup(p,id);
    assert.equal(await card.count(),1);assert.equal(await card.getAttribute('data-phase'),phase);
    assert.equal(await card.locator('.tm-day-launch').count(),Number(phase==='active'));
  }
  snapshots.push({label,local:expected,tokyo:remote,counts:Object.fromEntries(groups.map(g=>[g.phase,g.n])),unique:all.length});
  await shot(p,label);
 };
 try{
  p.setDefaultTimeout(6200);await p.bringToFront();await p.setViewportSize({width:390,height:844});
  await frame(p,start-700);await p.goto('/trips');await lookup(p,local).waitFor();
  await state('before','upcoming','active');
  await sync(p,start-800);await frame(p,start);await lookup(p,local).locator('.tm-day-launch').waitFor();
  await state('start','active','active');
  await sync(p,start+day-800);await state('edge','active','past');
  await frame(p,start+day);await lookup(p,local).locator('.tm-day-launch').waitFor({state:'detached'});
  await state('end','past','past');
  await frame(viewer.tab,start+1000);await viewer.tab.goto('/trips');await lookup(viewer.tab,f.tripId).waitFor();
  assert.equal(await lookup(viewer.tab,f.tripId).locator('.tm-day-launch').count(),0);
  assert.equal(await lookup(viewer.tab,local).count(),0);
  await record({id:'TM-051',snapshots,viewerToday:false,otherTripHidden:true});
 }catch(e){await shot(p,'failure');throw e}
}
