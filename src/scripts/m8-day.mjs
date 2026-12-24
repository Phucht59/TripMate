import assert from 'node:assert/strict';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,shot,report,stage}){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const owner={tab:p,headers:{authorization:(await auth).headers().authorization}};
  const date='2026-12-26';
  const {id}=await call(owner,'/v1/trips',{operationId:key(),title:'[QA] Tám điểm Đà Lạt',destination:'Đà Lạt',
    timezone:'Asia/Ho_Chi_Minh',startDate:date,endDate:'2026-12-27',savedPlaceIds:[]});
  const url='/v1/trips/'+id;
  for(const [i,title] of ['Dạo hồ','Ăn sáng','Ghé vườn','Cà phê','Chụp ảnh','Mua quà','Ăn trưa','Về nghỉ'].entries()){
    const time=String(8+Math.floor(i/2)).padStart(2,'0')+':'+(i%2?'30':'00');
    await call(owner,url+'/apply',{action:'save-stop',operationId:key(),stopId:key(),baseRevision:i+1,fields:{
      title,location:title,placeId:null,time,date,dayIndex:null,sharedNote:'',visit:{minutes:30},
      ...(i!==1 && {coordinates:[11.94+i/1000,108.44+i/1000]})},privateNote:''});
  }
  await p.clock.setFixedTime(new Date('2026-12-26T07:40:00+07:00'));
  await p.setViewportSize({width:390,height:844});await p.goto('/trips/'+id+'/planner');
  const panel=p.locator('.tm-day-review');
  await panel.locator('summary').click();await shot('day');
  report.warning=await panel.getAttribute('data-warning');
  assert.equal(await p.locator('.tm-overlap').count(),0);
  if(stage==='before')return;
  assert.equal(report.warning,'true');
  assert.match(await panel.innerText(),/8 điểm/);
  const breakfast=panel.getByRole('button').filter({hasText:'Ăn sáng'}).first();
  await breakfast.waitFor();await shot('missing');
  await breakfast.click();
  await p.locator('input[value="Ăn sáng"]').first().waitFor();
  await p.locator('.tm-activity-note details[open] .tm-choose-pin').waitFor();
  await shot('edit');
  assert(report.screens.every(s=>s.overflow===0));
}
