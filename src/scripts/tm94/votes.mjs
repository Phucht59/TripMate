import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {ownerOf,newPlan,joinPlan,key} from './trip-fixture.mjs';
export async function run({p,login,record,shot,wait}){
 const owner=await ownerOf(p),{path,date,trip,read}=await newPlan(owner),api=trip+'/rounds';
 const other=await joinPlan(owner,login,trip,1,'EDITOR'),leaver=await joinPlan(owner,login,trip,3,'COMPANION');
 const load=(user=owner)=>call(user,api);
 const change=async(action,fields={},status=200)=>call(owner,api,{action,operationId:key(),expected:(await load()).version,...fields},'POST',status);
 const cast=async(actor,index,status)=>{
  const {round}=await load(actor);
  return call(actor,api,{action:'answer',operationId:key(),expected:round.expected,round:round.id,answer:{
    choices:[index],free:[{start:date(1),end:date(2)}],busy:[],maxDays:2,weekend:false,budget:null}},'POST',status);
 };
 const draft=async deadline=>{
  await change('draft',{setup:{kind:'activity',options:['Đi dạo ven hồ','Ngắm bình minh'],days:2,multiple:false,suggestions:false,start:date(1),end:date(2),deadline}});
  await change('open');
 };
 try{
  await p.bringToFront();p.setDefaultTimeout(7500);await p.setViewportSize({width:390,height:844});
  await draft(Date.now()+90000);await cast(owner,0);await cast(other,0);await cast(leaver,0);
  assert.deepEqual((await load()).round.counts,[3,0]);await cast(other,1);assert.deepEqual((await load()).round.counts,[2,1]);
  await call(leaver,trip+'/leave',{operationId:key(),grantVersion:(await read(leaver)).grantVersion});
  await call(leaver,api,undefined,'GET',404);
  const tie=(await load()).round;assert.deepEqual(tie.counts,[1,1]);assert.equal(tie.total,2);
  await change('close');await cast(other,0,409);
  await p.goto(path+'&round=1');const dialog=p.locator('.tm-round-dialog');
  await dialog.getByText('Xem trước khi chốt',{exact:true}).click();
  assert.match(await dialog.innerText(),/Hòa phiếu/);await shot(p,'tie');
  const decision={action:'finalize',expected:(await load()).version,baseRevision:(await read()).trip.revision,start:date(1),reason:''};
  await call(owner,api,{...decision,choice:0,operationId:key()},'POST',422);
  const replies=await Promise.all([0,1].map(choice=>p.request.post(api,{headers:owner.headers,data:{...decision,operationId:key(),choice,reason:'Nhóm thống nhất sau khi trao đổi.'}})));
  const statuses=replies.map(r=>r.status()).sort();assert.deepEqual(statuses,[200,409]);
  assert.equal((await read()).activities.length,1);assert.equal((await call(owner,api+'/history')).items.length,1);
  const deadline=Date.now()+3200;await draft(deadline);await cast(owner,1);
  await wait(Math.max(40,deadline-Date.now()+120));assert.equal((await load()).round.state,'closed');await cast(other,0,409);
  await p.reload();await dialog.getByText('Xem trước khi chốt',{exact:true}).waitFor();await shot(p,'deadline');
  await record({id:'TM-059',before:[3,0],changed:[2,1],afterLeave:tie.counts,leaver:404,lateAfterClose:409,missingReason:422,statuses,activities:1,history:1,deadline:409});
 }catch(e){await shot(p,'failure');throw e}finally{for(const {tab} of [other,leaver])await tab.context().close()}
}
