import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {catalog,discoverable} from '../../services/api/src/catalog.ts';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function run({p,record,shot,wait}){
 const incoming=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
 await p.goto('/trips');
 const actor={tab:p,headers:{authorization:(await incoming).headers().authorization}};
 const entries=[...catalog.values()].filter(x=>discoverable(x)&&x.id.startsWith('vn-')).slice(0,21);
 const next=p.locator('.tm-selection-bar .tm-primary');
 const boxes=p.locator('.tm-saved-check input');
 const btn=name=>p.getByRole('button',{name,exact:true}).first();
 const selected=()=>p.locator('.tm-selection-bar [role=status]').innerText();
 const chosen=p.locator('.tm-picked-order');
 const order=()=>chosen.locator('label span').allTextContents();
 const count=async()=> (await call(actor,'/v1/trips')).items.length;
 const before=await count();
 try{
  p.setDefaultTimeout(9500);
  for(const {id} of entries)await call(actor,'/v1/saved/place/'+id,{enabled:true},'PUT');
  const invalid={operationId:key(),title:'Thử giới hạn',destination:'Nhiều nơi',timezone:'Asia/Ho_Chi_Minh',startDate:null,endDate:null,savedPlaceIds:entries.map(x=>x.id)};
  await call(actor,'/v1/trips',invalid,'POST',422);assert.equal(await count(),before);
  await p.setViewportSize({width:390,height:844});await p.goto('/saved');await btn('Chọn điểm dừng').click();await boxes.first().waitFor();
  assert.ok(await next.isDisabled());assert.match(await selected(),/ 0\/20/);await shot(p,'zero');
  for(let n=0;n<4 && await boxes.count()<21;n++){
   await p.locator('.tm-saved-catalog .tm-result-next button').last().click();await wait(520);
  }
  assert.ok(await boxes.count()>=21);
  const labels=await boxes.evaluateAll(xs=>xs.map(x=>x.getAttribute('aria-label')));
  const toggle=async i=>{
   const checkbox=p.getByRole('checkbox',{name:labels[i],exact:true});
   assert.equal(await checkbox.count(),1);
   await checkbox.evaluate(e=>e.closest('label').click());
  };
  await toggle(1);assert.match(await selected(),/ 1\/20/);assert.ok(await next.isEnabled());
  await next.click();await chosen.waitFor();
  assert.deepEqual(await order(),[labels[1]]);await shot(p,'one');
  await p.locator('.tm-writing-header button').first().click();await next.waitFor();
  assert.match(await selected(),/ 1\/20/);
  await btn('Bỏ chọn').click();assert.ok(await next.isDisabled());
  const orderPicked=[2,0,1,...Array.from({length:17},(_,i)=>i+3)];
  await boxes.nth(20).waitFor();
  const restored=await boxes.evaluateAll(xs=>xs.map(x=>x.getAttribute('aria-label')));
  await record({id:'selection-order',initial:labels,restored});
  for(const i of orderPicked)await toggle(i);
  assert.match(await selected(),/ 20\/20/);assert.ok(await p.getByRole('checkbox',{name:labels[20],exact:true}).isDisabled());
  await toggle(20);assert.match(await selected(),/ 20\/20/);
  await boxes.nth(20).evaluate(e=>e.closest('label').scrollIntoView({block:'center',behavior:'instant'}));await shot(p,'limit');
  const search=p.getByRole('searchbox',{name:'Tìm trong Đã lưu'});await search.fill(labels[1]);await wait(440);
  assert.match(await selected(),/ 20\/20/);assert.ok(await boxes.count()<20);await shot(p,'filtered');
  await search.fill('');await boxes.nth(20).waitFor();await toggle(1);await toggle(20);
  const expected=orderPicked.filter(i=>i!==1).concat(20).map(i=>labels[i]);
  await next.click();await chosen.waitFor();await chosen.locator('summary').click();
  await record({id:'before-move',expected,actual:await order()});
  assert.deepEqual(await order(),expected);
  await chosen.locator('select').first().selectOption({label:'20'});expected.push(expected.shift());
  assert.deepEqual(await order(),expected);await shot(p,'ordered');
  assert.equal(await count(),before);
  await record({id:'TM-046',limit:20,zeroDisabled:true,oneRetained:true,twentyFirstDisabled:true,serverReject:422,filterKept:true,order:true,reordered:true,cancelNoWrite:true});
 }catch(e){await shot(p,'failure');throw e}
}
