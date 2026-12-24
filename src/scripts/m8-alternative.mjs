import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,shot,login,report}){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const owner={tab:p,headers:{authorization:(await auth).headers().authorization}},companion=await login(1),editor=await login(3);
  const date='2026-12-26';
  const {id}=await call(owner,'/v1/trips',{operationId:key(),title:'[QA] Trời mưa',destination:'Đà Lạt',
    timezone:'Asia/Ho_Chi_Minh',startDate:date,endDate:date,savedPlaceIds:[]});
  const grants=getFirebaseAdmin().db.collection('beta2Trips/'+id+'/grants');
  for(const [uid,role] of [['companion','COMPANION'],['ux4','EDITOR']])
    await grants.doc('beta2-demo-'+uid).set({role,state:'ACTIVE',expiresAt:null});
  const path='/v1/trips/'+id,url=path+'/apply',read=()=>call(owner,path);
  const times=['06:00','08:00','09:15',null,null],ids=times.map(key);
  for(const [i,title] of ['Bình minh','Đi bộ ven hồ','Ăn sáng','Bảo tàng','Xưởng gốm'].entries()){
    await call(owner,url,{action:'save-stop',operationId:key(),stopId:ids[i],baseRevision:i+1,fields:{
      title,location:title,placeId:null,time:times[i],date:times[i]?date:null,dayIndex:null,sharedNote:'',
      visit:{minutes:i===4?90:60}},privateNote:'qa-private-'+i});
  }
  const change=(actor,data,status=200)=>call(actor,url,{...data,operationId:key()},'POST',status);
  const link={action:'alternative',mode:'link',stopId:ids[1],ideaId:ids[3],baseRevision:6};
  await change(companion,link,403);
  await change(editor,{...link,stopId:ids[0]},422);
  await change(owner,{...link,mode:'activate'},409);
  await change(owner,{...link,ideaId:ids[4]},422);
  await p.clock.setFixedTime(new Date('2026-12-26T07:40:00+07:00'));
  await p.setViewportSize({width:390,height:844});await p.goto('/trips/'+id+'/planner?day='+date);
  const open=p.locator('.tm-start-alternative'),form=p.locator('.tm-alternative');
  const btn=name=>form.getByRole('button',{name,exact:true});
  const select=async()=>{await open.click();await form.locator('[name=activeStop]').selectOption(ids[1])};
  const submit=async(button,status=200)=>{
    const response=p.waitForResponse(r=>r.url().endsWith(url)&&r.request().method()==='POST');
    await button.click();const res=await response;assert.equal(res.status(),status);
    if(status===200)await form.waitFor({state:'hidden'});
    return res.request().postDataJSON();
  };
  await select();const idea=form.locator('[name=alternativeStop]');
  await idea.selectOption(ids[4]);await form.getByText(/trùng giờ/).waitFor();await shot('overlap');
  await idea.selectOption(ids[3]);await shot('link');await submit(btn('Lưu dự phòng'));
  const before=await read();
  assert.equal(before.activities.filter(row=>row.date).length,3);
  assert.equal(before.activities.find(row=>row.id===ids[1]).alternativeId,ids[3]);
  const lock=(baseRevision,locked)=>change(editor,{action:'set-time-lock',baseRevision,locked,stopId:ids[1]});
  await open.click();await btn('Xem trước khi đổi').click();await lock(7,true);
  await submit(btn('Đổi lịch cho nhóm'),409);await btn('Xem lại lịch mới').click();await form.getByText(/Giữ nguyên vé/).waitFor();await shot('locked');
  await change(owner,{...link,mode:'activate',baseRevision:8},409);
  await lock(8,false);await p.reload();await open.click();
  await btn('Xem trước khi đổi').click();await shot('preview');
  const apply=await submit(btn('Đổi lịch cho nhóm'));await call(owner,url,apply);
  const after=await read(),at=(plan,id)=>plan.activities.find(row=>row.id===id);
  assert.equal(after.trip.revision,10);
  assert.equal(at(after,ids[1]).date,null);assert.equal(at(after,ids[3]).time,'08:00');
  assert.equal(at(after,ids[3]).alternativeId,ids[1]);
  assert.equal(at(after,ids[3]).previousSlot.time,null);
  assert.equal(after.activities.filter(row=>row.date).length,3);
  assert.equal((await call(owner,path+'/private')).stopNotes[ids[1]],'qa-private-1');
  const undo={action:'undo-order',baseRevision:10};
  await change(editor,undo,409);const button=p.locator('.tm-undo-order');await button.waitFor();await shot('changed');await submit(button);
  const restored=await read();
  const slots=plan=>plan.activities.map(({id,date,dayIndex,time,alternativeId})=>({id,date,dayIndex,time,alternativeId}));
  assert.deepEqual(slots(restored),slots(before));await change(owner,undo,409);
  await change(owner,{...link,mode:'unlink',ideaId:null,baseRevision:11});
  assert(!at(await read(),ids[1]).alternativeId);
  assert(report.screens.every(row=>!row.overflow));
  report.swap={locked:true,conflict:true,undo:true,active:3,ideas:2,privateNotesRetained:true};
}
