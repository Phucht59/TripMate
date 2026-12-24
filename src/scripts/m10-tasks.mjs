import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,login,shot,report}){
  const {db}=getFirebaseAdmin();
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);await p.reload();
  const A={tab:p,headers:{authorization:(await watch).headers().authorization},uid:'beta2-demo-owner'};
  const [B,V,C]=await Promise.all([1,2,3].map(async i=>({...await login(i),uid:'beta2-demo-'+['owner','companion','viewer','ux4'][i]})));
  const {id}=await call(A,'/v1/trips',{operationId:key(),title:'Chuẩn bị ở Đà Lạt',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',
    startDate:'2026-01-12',endDate:'2026-01-13',savedPlaceIds:[]});
  const root=db.doc('beta2Trips/'+id);
  for(const [user,role] of [[B,'COMPANION'],[V,'VIEWER'],[C,'EDITOR']]){
    await root.collection('grants').doc(user.uid).set({state:'ACTIVE',role,expiresAt:null});
  }
  const path='/v1/trips/'+id,apply=path+'/apply',tasks=path+'/team-tasks';
  const make=async (location,time,baseRevision)=>{
    const {proposalId:suggestionId}=await call(B,apply,{action:'suggest',operationId:key(),location,baseRevision});
    await call(A,apply,{action:'accept-suggestion',suggestionId,time,day:1,operationId:key(),baseRevision});
    return suggestionId;
  };
  const first=await make('Bến xe liên tỉnh','08:00',1);
  const next=await make('Nhận phòng','11:30',2);
  const roster=(await call(A,tasks)).members;
  const identify=async user=>{
    const {displayName}=(await db.doc('beta2Accounts/'+user.uid).get()).data();
    return roster.find(person=>person.name===displayName).id;
  };
  const lead=await identify(B),backup=await identify(A);
  assert.notEqual(lead,backup);
  const read=async(suggestionId,who=A)=>(await call(who,tasks+'?suggestionId='+suggestionId)).items[0];
  const assign=(suggestionId,title,options={})=>({operationId:key(),action:'assign',expected:'initial',
    baseRevision:3,suggestionId,member:lead,title,daysBefore:1,...options});
  const post=(who,input,status=200)=>call(who,tasks,input,'POST',status);
  await post(A,assign(first,'Mua vé xe',{backup:lead}),422);
  await post(A,assign(first,'Mua vé xe',{backup}));
  await post(A,assign(next,'Báo giờ nhận phòng',{dependsOn:first,backup}));
  const one=await read(first),two=await read(next);
  assert(two.dependency && !two.dependency.done);
  const prep=path+'/preparation',timing=prep+'?details=timing';
  const secret=key(),zone='Asia/Ho_Chi_Minh';
  await call(A,prep,{operationId:key(),version:(await call(A,timing)).version,baseRevision:3,action:'save',
    value:{title:'Vé cá nhân',kind:'booking',daysBefore:1,cancellation:null,zone:null,code:secret,contact:secret,note:secret,
      reservation:{kind:'transport',state:'confirmed',start:'2026-01-12T08:00',manager:secret,zone,stopIds:[one.stopId]}}});
  assert(!JSON.stringify(await call(A,timing)).includes(secret));
  assert.deepEqual((await call(B,timing)).items,[]);
  assert(!JSON.stringify(await call(B,tasks)).includes(secret));
  const act=(task,action,more={})=>({suggestionId:task.id,operationId:key(),action,expected:task.version,...more});
  await post(A,assign(first,'Vòng lặp',{expected:one.version,dependsOn:next}),409);
  await post(B,act(two,'done',{done:true}),409);
  await post(A,act(one,'take'),409);
  await post(C,act(one,'offer'),403);
  await post(B,act(one,'offer'));
  const offered=await read(first);
  assert(offered.canTake && !offered.mine);
  await post(C,act(offered,'take'),403);
  await post(V,act(offered,'take'),404);
  await p.setViewportSize({width:390,height:844});const link='/trips/'+id+'/planner?tasks=1';
  const reminders=async user=>(await call(user,'/v1/notifications?mode=unread')).items.filter(item=>item.href===link);
  assert.equal((await reminders(A)).length,1);
  assert.equal((await reminders(B)).length,2);
  assert.equal((await reminders(C)).length,0);
  assert.equal((await reminders(V)).length,0);
  await p.goto('/notifications?type=schedule');
  const option=p.getByRole('checkbox',{name:'Hiện nhắc việc nhóm trên thiết bị này'});
  const handoff=p.getByRole('link',{name:/Đề nghị bàn giao · Mua vé xe/});
  await handoff.waitFor();assert.equal(await handoff.count(),1);
  await option.uncheck();assert.equal(await handoff.count(),0);
  await p.reload();await option.waitFor();assert(!await option.isChecked());
  await option.check();await handoff.waitFor();await shot('notice');
  await handoff.click();await p.waitForURL('**'+link);
  report.reminders={offer:1,lead:2,other:0,viewer:0,localMute:true};
  await p.getByRole('button',{name:/^Mua vé xe /}).click();
  const modal=p.locator('.tm-team-assignment');
  const take=modal.getByRole('button',{name:'Nhận bàn giao',exact:true});
  await take.waitFor();await shot('offer');
  const linked=modal.locator('.tm-booking-day');
  await linked.locator('summary').click();
  await linked.getByText(/12\/01\/2026 08:00/).first().waitFor();
  assert(!(await modal.innerText()).includes(secret));
  const blocks=await linked.locator(':scope>div').last().evaluate(el=>[...el.querySelectorAll('b,small')].map(n=>n.getBoundingClientRect()));
  assert.equal(blocks.length,3);
  assert(blocks[1].top>=blocks[0].bottom && blocks[2].top>=blocks[1].bottom);
  await shot('personal');
  await linked.locator('summary').click();
  const posting=p.waitForResponse(r=>r.url().endsWith(tasks) && r.request().method()==='POST');
  await take.click();assert.equal((await posting).status(),200);await take.waitFor({state:'hidden'});
  const taken=await read(first);
  assert(taken.mine);
  assert.deepEqual((await call(B,timing)).items,[]);
  assert.equal((await call(A,timing)).items.length,1);
  report.privateBooking={onTask:true,otherBefore:0,otherAfter:0,secretVisible:false};
  await post(B,act(offered,'withdraw'),409);
  await post(B,act(taken,'done',{done:true}),403);
  const complete=act(taken,'done',{done:true});
  await post(A,complete);await post(A,complete);
  assert((await read(next)).dependency.done);
  await post(B,act(two,'done',{done:true}));
  await post(A,act(await read(first),'done',{done:false}),409);
  await post(B,act(await read(next),'done',{done:false}));
  await root.collection('grants').doc(B.uid).update({role:'VIEWER'});
  const abandoned=await read(next);
  assert(!abandoned.assignee && abandoned.canTake);
  await post(B,act(abandoned,'done',{done:true}),404);
  await post(A,act(abandoned,'take'));
  assert((await read(next)).mine);
  report.results={cycle:409,earlyFinish:409,reopenParent:409,takeover:true,stale:409,viewer:404};
  assert(!report.screens.some(screen=>screen.overflow));
}
