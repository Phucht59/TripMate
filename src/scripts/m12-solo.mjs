import assert from 'node:assert/strict';
import {call} from './m6-pilot.mjs';

const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({login,shot,report}){
  const actor=await login(8),tab=actor.tab;
  tab.on('pageerror',e=>report.errors.push(e.name));
  await tab.setViewportSize({width:350,height:740});
  const button=name=>tab.getByRole('button',{name,exact:true});
  await tab.goto('/places/hoa-lo');
  const posts=await call(actor,'/v1/community?placeId=hoa-lo&mode=discovery');
  assert.equal(posts.items.length,0);
  assert.equal(await tab.locator('.tm-data-suggest').count(),0);
  await tab.locator('.tm-photo-launch').click();await tab.locator('.tm-full-frame').waitFor();
  assert.equal(await tab.locator('.tm-album-strip button').count(),0);
  assert.equal(await tab.locator('.tm-album-footer strong').count(),0);
  assert.match(await tab.locator('.tm-album-footer').innerText(),/CC BY-SA/);
  assert.equal(await tab.locator('.tm-full-frame img').getAttribute('alt'),'Di tích Nhà tù Hỏa Lò');
  await shot('single',tab);await tab.keyboard.press('Escape');
  const date='2026-12-26',placeId='hoa-lo',stopId=key();
  const {id}=await call(actor,'/v1/trips',{operationId:key(),title:'Một sáng ở Hà Nội',destination:'Hà Nội',
    startDate:date,endDate:date,timezone:'Asia/Ho_Chi_Minh',savedPlaceIds:[]});
  const path='/v1/trips/'+id,read=()=>call(actor,path);
  const apply=async data=>call(actor,path+'/apply',{operationId:key(),baseRevision:(await read()).trip.revision,...data});
  await apply({action:'save-stop',stopId,privateNote:'',fields:{title:'Di tích Nhà tù Hỏa Lò',placeId,date,time:'08:00',
    dayIndex:null,sharedNote:'',visit:{minutes:60}}});
  const submit=async(control,api)=>{
    const response=tab.waitForResponse(r=>r.url().endsWith(path+api)&&r.request().method()==='POST');
    await control.click();assert.equal((await response).status(),200);
  };
  await tab.clock.setFixedTime(new Date(date+'T07:40:00+07:00'));
  await tab.goto('/today');await tab.locator('#today-stop').filter({hasText:'Hỏa Lò'}).waitFor();
  assert.equal(await tab.locator('.tm-data-suggest').count(),0);
  await submit(tab.locator('.tm-arrival'),'/apply');
  await button('Đã xong').waitFor();await shot('arrived',tab);
  await button('Ghi chi phí').click();
  await tab.locator('[name=vnd-display]').fill('35.000');
  await tab.locator('.tm-expense-private input').check();
  await submit(button('Lưu khoản chi'),'/expenses');
  await tab.reload();
  await submit(button('Đã xong'),'/apply');
  await button('Hoàn tác').waitFor();await shot('finished',tab);
  const visits=(await call(actor,'/v1/memories')).items.filter(m=>m.tripId===id);
  assert.equal(visits.length,1);assert.equal(visits[0].stopId,stopId);
  const totals=await call(actor,path+'/expenses/overview');
  assert.equal(totals.privateActual.VND,35000);assert.deepEqual(totals.sharedActual,{});
  await apply({action:'state',state:'CLOSED'});
  await tab.goto('/trips/'+id+'/memories');await button('Tổng kết').click();
  const page=tab.locator('.tm-recap'),moment='Một buổi sáng đi bộ ở Hà Nội.';
  await page.locator('[name=moment]').fill(moment);
  await submit(button('Lưu nháp riêng'),'/recap');
  await page.locator('.tm-recap-poster').waitFor();
  await tab.reload();await button('Tổng kết').click();
  await page.locator('.tm-recap-poster').waitFor();await shot('private',tab);
  const {draft}=await call(actor,path+'/recap');
  assert.equal(draft.moment,moment);assert.deepEqual(draft.photos,[]);
  assert(!draft.costRange);assert.equal((await call(actor,path+'/recaps')).items.length,0);
  assert(report.screens.every(s=>!s.overflow));
  report.solo={communityPosts:0,suggestionsDisabled:true,singlePhoto:true,visits:1,sharedExpenses:0,recapPhotos:0,sharedRecaps:0};
}
