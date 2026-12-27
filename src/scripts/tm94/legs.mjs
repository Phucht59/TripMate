import assert from 'node:assert/strict';
import {ownerOf,newPlan} from './trip-fixture.mjs';
export async function run({p,record,shot}){
 const owner=await ownerOf(p),{path,read,add,apply}=await newPlan(owner);
 const names=['Ăn sáng','Hoa cẩm tú cầu','Vé tàu','Dạo quanh hồ','Về khách sạn'];
 const times=['07:30','09:00','10:30','12:30','15:00'];
 const fields=i=>({time:times[i],title:names[i],location:names[i],
  ...(i && {coordinates:[11.94+i*.001,108.44]}),priority:i===3,
  ...(i===2 && {visit:{minutes:60,windows:[{open:'10:30',close:'11:30'}]}})});
 for(let i=0;i<names.length;i++)await add(fields(i),'','place'+i);
 await apply({action:'set-time-lock',stopId:'place1',locked:true});
 await apply({action:'set-transport',stopId:'place2',arrival:{from:'place1',mode:'pedestrian'}});
 const modes=[];
 await p.route('https://valhalla1.openstreetmap.de/**',async r=>{
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
  const json=JSON.parse(new URL(r.request().url()).searchParams.get('json'));
  modes.push(json.costing);
  if(json.sources)return r.fulfill({headers,json:{sources_to_targets:json.sources.map(()=>json.targets.map(()=>({time:300}))) }});
  return r.fulfill({headers,json:{code:'Ok',routes:[{duration:300,distance:1200,geometry:{coordinates:json.locations.map(point=>[point.lon,point.lat])}}],waypoints:[{distance:0},{distance:0}]}});
 });
 p.setDefaultTimeout(12000);await p.setViewportSize({width:390,height:844});
 const dialog=p.locator('.tm-optimize');
 const open=async()=>{await p.locator('.tm-itinerary-tools').waitFor();if(!await p.locator('.tm-itinerary-actions').isVisible())await p.locator('.tm-arrange-toggle').click();await p.getByRole('button',{name:'Tối ưu tuyến',exact:true}).click();await dialog.waitFor()};
 const close=async()=>{await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})};
 try{
  await p.goto(path);const initial=await read();await open();
  const missing=dialog.locator('.tm-pin-fixes');
  assert.match(await missing.innerText(),/Ăn sáng → Hoa cẩm tú cầu/);await shot(p,'missing');
  await close();assert.deepEqual((await read()).activities,initial.activities);
  await open();await missing.locator('button').click();
  const form=p.locator('.tm-activity-note');await form.waitFor();
  assert.equal(await form.locator('.tm-writing-title input').inputValue(),names[0]);
  await form.getByPlaceholder('Tên hoặc địa chỉ').fill('11.94, 108.44');
  await form.locator('.tm-pin-confirmed').waitFor();await shot(p,'repair');
  await p.locator('.tm-plan-save button[type=submit]').click();await form.waitFor({state:'hidden'});
  await p.locator('.tm-first-pin').waitFor({state:'detached'});
  const repaired=await read();assert.deepEqual(repaired.activities[0].coordinates,[11.94,108.44]);
  assert.deepEqual(repaired.activities.map(row=>[row.id,row.time]),initial.activities.map(row=>[row.id,row.time]));
  await open();const rows=dialog.locator('ol li');await rows.nth(4).waitFor();await shot(p,'preview');
  assert.deepEqual(await rows.locator('div:first-of-type strong').allTextContents(),names);
  assert.match(await rows.nth(1).innerText(),/09:00/);assert.match(await rows.nth(1).innerText(),/Đã cố định giờ/);
  assert.match(await rows.nth(2).innerText(),/10:30–11:30/);assert.match(await rows.nth(2).innerText(),/Đi bộ/);
  assert.match(await rows.nth(3).innerText(),/Giữ vị trí ưu tiên/);assert.match(await rows.last().innerText(),/Giữ điểm cuối/);
  assert.equal(await rows.filter({hasText:'Tạm tính 60 phút'}).count(),4);
  assert.equal(await rows.filter({hasText:'Chưa rõ giờ mở cửa'}).count(),4);
  await rows.last().scrollIntoViewIfNeeded();await shot(p,'assumptions');await close();
  assert.deepEqual((await read()).activities,repaired.activities);
  await record({id:'TM-054',missingLeg:names.slice(0,2),cancelled:true,repairChangedOnlyPinAndLabel:true,count:5,previewNoWrite:true});
  await add({...fields(2),visit:{minutes:60,windows:[{open:'09:15',close:'10:15'}]}},'','place2');
  const impossible=await read();await p.reload();await open();
  await dialog.locator('[data-conflict=true]').waitFor();assert.match(await dialog.innerText(),/Vé tàu/);
  assert.equal(await dialog.getByRole('button',{name:'Áp dụng lịch'}).count(),0);await shot(p,'conflict');await close();
  assert.deepEqual((await read()).activities,impossible.activities);
  await record({id:'TM-055',modes:[...new Set(modes)],fixedHour:'09:00',ticket:'10:30',assumptions:4,unknown:4,firstLastAndPriority:true,conflictBlocked:true});
 }catch(e){await shot(p,'failure');throw e}
}
