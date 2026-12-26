import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function run({p,login,f,wait,record,shot}){
 const incoming=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
 await p.goto('/trips');
 const owner={tab:p,headers:{authorization:(await incoming).headers().authorization}};
 const viewer=await login(2);
 const trip=async(title,destination,offset)=>{
  const startDate=offset==null?null:new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
  return (await call(owner,'/v1/trips',{operationId:key(),title,destination,timezone:'Asia/Ho_Chi_Minh',startDate,endDate:startDate,savedPlaceIds:[]})).id;
 };
 const same=await trip('Chuyến ra vịnh','Hạ Long',12),different=await trip('Cuối tuần ở Huế','Huế',6),
 unknown=await trip('Khi nào rảnh','Hạ Long',null),old=await trip('Chuyến tháng trước','Hạ Long',-25);
 const read=id=>call(owner,'/v1/trips/'+id);
 const id='vn-bao-tang-quang-ninh',name='Bảo tàng Quảng Ninh';
 const sheet=tab=>tab.locator('.tm-add-to-trip[open]');
 const open=async tab=>{
  tab.setDefaultTimeout(9000);await tab.bringToFront();await tab.goto('/explore');
  await tab.locator('.tm-moment').first().waitFor();
  await tab.locator('.tm-explore-search input').first().fill('ha long');
  await tab.locator('[data-result="place-'+id+'"] .tm-location-link').click();
  await tab.locator('.tm-place-callout a[href="/places/'+id+'"]').waitFor();
  await tab.locator('.tm-add-pin').click();await sheet(tab).waitFor();await wait(600);
 };
 const select=sheet(p).locator('select').first(), submit=sheet(p).locator('button[type=submit]');
 const option=id=>select.locator('option[value="'+id+'"]');
 try{
  await p.setViewportSize({width:390,height:844});
  await open(p);
  assert.ok(await submit.isDisabled());
  const order=await select.locator('option').evaluateAll(els=>els.map(e=>e.value));
  assert.ok(order.includes(same) && order.includes(different) && order.indexOf(same)<order.indexOf(different));
  assert.ok(order.includes(unknown));assert.ok(!order.includes(old));
  await sheet(p).getByRole('button',{name:'Xem chuyến đã kết thúc'}).click();
  assert.equal(await option(old).count(),1);
  await select.selectOption(old);await sheet(p).locator('.tm-trip-context').getByText(/Đã kết thúc/).waitFor();
  await shot(p,'ended');
  await select.selectOption(unknown);await sheet(p).locator('input[type=number]').waitFor();
  await select.selectOption(different);await sheet(p).getByText(/Khác khu vực chuyến đi/).waitFor();await shot(p,'far');
  await select.selectOption(same);assert.equal(await sheet(p).getByText(/Khác khu vực chuyến đi/).count(),0);
  await sheet(p).locator('button[type=submit]:enabled').waitFor();await shot(p,'near');
  const write=p.waitForRequest(r=>new URL(r.url()).pathname==='/v1/trips/'+same+'/apply'&&r.method()==='POST');
  await submit.click();const command=(await write).postDataJSON();
  await p.waitForURL('**/planner?ideas=1*');
  assert.equal(command.fields.placeId,id);
  const replay=await call(owner,'/v1/trips/'+same+'/apply',command);
  assert.equal(replay.operationId,command.operationId);
  const after=await read(same);
  assert.deepEqual(after.activities.map(s=>s.placeId),[id]);
  await open(p);await select.selectOption(same);
  await sheet(p).locator('input[name=repeatVisit]').waitFor();
  assert.ok(await submit.isDisabled());await shot(p,'again');
  await p.keyboard.press('Escape');
  for(const entry of [unknown,different,old])assert.equal((await read(entry)).activities.length,0);
  await record({id:'TM-039',ordered:true,farWarning:true,undated:true,endedOptIn:true,replayed:after.activities.length,secondRequiresConsent:true});
  const main='/v1/trips/'+f.tripId;
  const original=await call(viewer,main);assert.equal(original.role,'VIEWER');
  await open(viewer.tab);
  assert.equal(await sheet(viewer.tab).locator('option[value="'+f.tripId+'"]').count(),0);
  await shot(viewer.tab,'viewer');
  const denied=await viewer.tab.request.post(main+'/apply',{headers:viewer.headers,data:{...command,operationId:key(),stopId:key(),baseRevision:original.trip.revision,fields:{...command.fields,title:name}}});
  assert.equal(denied.status(),403);
  assert.equal((await read(f.tripId)).trip.revision,original.trip.revision);
  await record({id:'TM-039',viewerListed:false,write:denied.status(),revisionUnchanged:true});
 }catch(e){await shot(p,'failure');throw e}
}
