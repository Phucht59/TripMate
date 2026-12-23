import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifyTogether({p,c,login,wait,shot,go,data}){
  const {db}=getFirebaseAdmin();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();
  const A={tab:p,headers:{authorization:(await watch).headers().authorization},uid:'beta2-demo-owner'};
  const [B,V,C,D,A2]=await Promise.all([1,2,3,4,0].map(async i=>({...await login(i),uid:'beta2-demo-'+['owner','companion','viewer','ux4','ux5'][i]})));
  const people=[A,B,C,D];
  const run=async({tab,headers},url,body)=>tab.request.fetch(url,{headers,method:body?'POST':'GET',data:body});
  const call=async(user,url,body,expected=200)=>{
    const res=await run(user,url,body);
    assert.equal(res.status(),expected,(body?.action??'read')+' '+url+' got '+res.status()+' expected '+expected);
    return res.json();
  };
  const {id}=await call(A,'/v1/trips',{operationId:key(),title:'Bốn người đi Đà Lạt',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',
    startDate:'2026-12-24',endDate:'2026-12-25',savedPlaceIds:[]});
  const trip='/v1/trips/'+id,path='/trips/'+id+'/planner',apply=trip+'/apply',rounds=trip+'/rounds';
  const ledger=trip+'/expenses',overview=ledger+'/overview',reconcile=trip+'/finance/reconcile';
  const root=db.doc('beta2Trips/'+id);
  const batch=db.batch();
  for(const [user,role] of [[B,'EDITOR'],[V,'VIEWER'],[C,'COMPANION'],[D,'COMPANION']]){
    batch.create(root.collection('grants').doc(user.uid),{state:'ACTIVE',role,expiresAt:null});
    batch.create(db.doc('beta2Accounts/'+user.uid+'/trips/'+id),{id});
  }
  await batch.commit();
  const {id:postId}=await call(B,'/v1/community',{operationId:key(),kind:'status',visibility:'public',
    body:'Đạp xe bên hồ lúc sáng sớm.',placeIds:['da-lat'],mediaIds:[],guideId:null});
  const offer=text=>({action:'suggest',operationId:key(),baseRevision:1,placeOrigin:{postId},placeId:'da-lat',note:{text}});
  const [l,r]=await Promise.all([call(C,apply,offer('Thuê xe đạp')),call(D,apply,offer('Đón bình minh'))]);
  const suggestionId=l.proposalId;assert(suggestionId);assert.equal(suggestionId,r.proposalId);
  await call(B,apply,{action:'accept-suggestion',operationId:key(),suggestionId,day:1,time:'08:00',baseRevision:1});
  const tasks=trip+'/team-tasks',prep=trip+'/preparation';
  const member=(await call(A,tasks)).members.find(item=>item.name==='Minh Trần');
  await call(A,tasks,{action:'assign',member:member.id,suggestionId,title:'Thuê bốn xe đạp',daysBefore:1,baseRevision:2,expected:'initial',operationId:key()});
  const booking={kind:'booking',title:'Phòng gần hồ',code:'QA-PRIVATE',contact:'QA-CONTACT',note:'QA-NOTE',
    daysBefore:2,cancellation:'2026-12-21',zone:'Asia/Ho_Chi_Minh'};
  await call(A,prep,{action:'save',value:booking,operationId:key(),version:'initial',baseRevision:2});
  assert.deepEqual((await call(B,prep+'?details=yes')).items,[]);
  const vote=async(action,payload={})=>call(A,rounds,{action,...payload,expected:(await call(A,rounds)).version,operationId:key()});
  await vote('draft',{setup:{kind:'destination',options:['Đà Lạt','Măng Đen'],start:'2026-12-24',end:'2026-12-29',
    days:2,deadline:Date.now()+300000,multiple:false,suggestions:false}});
  await vote('open');
  for(const user of people){
    const {round}=await call(user,rounds);
    await call(user,rounds,{action:'answer',operationId:key(),expected:'initial',round:round.id,answer:{
      choices:[0],free:[{start:'2026-12-26',end:'2026-12-27'}],busy:[],weekend:true,maxDays:2,budget:user===C?{low:123456,high:876543}:null}});
  }
  await vote('close');
  assert.doesNotMatch(JSON.stringify(await call(A,rounds)),/876543/);
  await p.setViewportSize({width:1440,height:900});await go(path+'?round=1');
  const dialog=p.locator('.tm-round-dialog');
  const btn=name=>dialog.getByRole('button',{name,exact:true}).first();
  await btn('Xem trước khi chốt').click();
  await dialog.locator('.tm-task-change').getByText(/23.12.2026 → 25.12.2026/).waitFor();
  if(process.argv.includes('--capture')){
    for(const [width,height] of [[1440,900],[1280,800],[768,1024],[390,844],[350,680]]){
      await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:width===390?'dark':'light'});
      await btn('Chốt và cập nhật lịch chung').scrollIntoViewIfNeeded();await wait(250);await shot('first-'+width);
    }
    c.before={taskDeadline:true,privateDeadline:!!await dialog.locator('.tm-prep-impact').count()};
    return;
  }
  await dialog.locator('.tm-prep-impact').getByText(/22.12.2026 → 24.12.2026/).waitFor();
  assert.match(await dialog.innerText(),/21.12.2026/);
  assert.doesNotMatch(await dialog.innerText(),/QA-PRIVATE|QA-CONTACT|QA-NOTE/);
  const sizes=[[1440,900],[1280,800],[768,1024],[390,844],[350,680]];
  for(const [width,height] of sizes){
    await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:width===390?'dark':'light'});
    await btn('Chốt và cập nhật lịch chung').scrollIntoViewIfNeeded();await wait(250);
    await shot('confirm-'+width);
    const overflow=await dialog.evaluate(el=>el.scrollWidth-el.clientWidth);
    data.metrics.push({width,height,overflow});assert.equal(overflow,0);
  }
  const saving=p.waitForResponse(res=>res.url().endsWith(rounds)&&res.request().method()==='POST');
  await btn('Chốt và cập nhật lịch chung').click();
  const response=await saving;assert.equal(response.status(),200);
  const confirmed=response.request().postDataJSON();await call(A,rounds,confirmed);
  await call(A2,rounds,{...confirmed,operationId:key()},409);
  assert.equal((await call(A,rounds+'/history')).items.length,1);
  const changed=await call(B,trip);
  assert.equal(changed.activities.length,1);assert.equal(changed.activities[0].date,'2026-12-26');
  assert.equal(changed.activities[0].previousSlot.date,'2026-12-24');
  assert.doesNotMatch(JSON.stringify(changed),/QA-PRIVATE|QA-CONTACT|QA-NOTE|Phòng gần hồ/);
  const task=(await call(B,tasks)).items[0];assert.equal(task.due,'2026-12-25');
  await call(B,tasks,{action:'done',done:true,expected:task.version,suggestionId,operationId:key()});
  assert((await call(A,tasks)).items[0].done);
  c.group={contributions:2,activities:1,ballots:4,results:1,duplicate:409,from:'2026-12-24',to:'2026-12-26',taskDue:task.due,privateDeadlineMoved:true,cancellationFixed:true};
  await p.clock.setFixedTime(new Date('2026-12-26T07:40:00+07:00'));
  await p.setViewportSize({width:390,height:844});await go('/today');
  await p.locator('.tm-today-header summary').first().click();
  await p.locator('.tm-today-option').filter({hasText:'Bốn người đi Đà Lạt'}).first().click();
  const next=p.locator('#today-stop').filter({hasText:'Hồ Xuân Hương'});
  await next.waitFor();await p.reload();await next.waitFor();await wait(400);await shot('today');
  c.today={reloaded:true,stop:await next.innerText()};
  const paid=[2000000,1200000,500000,300000];
  for(const [i,user] of people.entries())await call(user,ledger,{operationId:key(),baseRevision:i+3,
    originalAmount:paid[i],currency:'VND',category:'Ăn uống',visibility:'shared',note:'Bữa sáng bên hồ',splitWith:[]});
  const read=async user=>call(user,overview);
  await call(V,overview,undefined,404);
  const totals=async()=>{const book=(await root.collection('financial').doc('current').get()).data();return people.map(user=>book.balances.VND[user.uid]??0);};
  const initial=await totals();
  assert.deepEqual(initial,[1000000,200000,-500000,-700000]);
  for(const payer of [D,C,C]){
    const item=(await read(payer)).split.find(row=>row.from===payer.uid);
    assert(item);
    const receiver=people.find(user=>user.uid===item.to);
    const {proposalVersion,...payment}=item;
    const offer={...payment,operationId:key(),version:proposalVersion,action:'propose'};
    await call(payer,reconcile,offer);await call(payer,reconcile,offer);
    const pending=(await read(receiver)).finance.pending[0];
    const ok={action:'confirm',operationId:key(),id:pending.id,version:pending.version};
    await call(receiver,reconcile,ok);await call(receiver,reconcile,ok);
  }
  const final=await totals();
  assert.deepEqual(final,[0,0,0,0]);
  assert.equal((await root.collection('settlements').get()).size,3);
  assert.deepEqual((await read(A)).split,[]);
  assert.equal((await call(A,rounds+'/history')).items.length,1);
  assert.equal((await call(A,prep+'?details=yes')).items[0].code,'QA-PRIVATE');
  await p.setViewportSize({width:1440,height:900});await go(ledger.slice(3));
  await p.locator('#trip-transfers').waitFor();await wait(400);await shot('settled');
  c.balance={initial,final,settlements:3,receiptReplays:6,viewer:404};

  // A new open poll and a private booking coexist with an active plan.
  // Moving calendar dates must not reinterpret a vote or a fixed cancellation.
  const deadline=Date.now()+300000;
  await vote('draft',{setup:{kind:'destination',options:['Đà Lạt','Măng Đen'],start:'2026-12-24',end:'2026-12-31',
    days:2,deadline,multiple:false,suggestions:false}});
  await vote('open');
  const open=(await call(C,rounds)).round;
  const answer={choices:[1],free:[{start:'2026-12-26',end:'2026-12-27'}],busy:[],weekend:true,maxDays:2,budget:null};
  await call(C,rounds,{action:'answer',operationId:key(),expected:'initial',round:open.id,answer});
  const before=(await call(C,rounds)).round;
  await go(path+'?dates=1');
  const change=p.getByRole('dialog');
  await change.locator('[name=end]').fill('2026-12-29');
  await change.locator('[name=start]').fill('2026-12-28');
  await change.locator('select').first().selectOption('Asia/Tokyo');
  await change.locator('.tm-prep-impact').getByText(/24.12.2026 → 26.12.2026/).first().waitFor();
  await change.locator('.tm-prep-impact').getByText(/21.12.2026 · Asia\/Ho_Chi_Minh/).first().waitFor();
  const preview=await change.innerText();
  assert.match(preview,/phiếu ủng hộ giữ nguyên/);
  assert.doesNotMatch(preview,/QA-PRIVATE|QA-CONTACT|QA-NOTE/);
  await shot('zone-poll');
  await p.keyboard.press('Escape');
  const baseRevision=(await call(A,trip)).trip.revision;
  const move={action:'dates',operationId:key(),baseRevision,startDate:'2026-12-28',endDate:'2026-12-29',timezone:'Asia/Tokyo'};
  await call(A,apply,move);await call(A,apply,move);await call(A2,apply,{...move,operationId:key()},409);
  assert.deepEqual((await call(C,rounds)).round,before);
  assert.equal(before.state,'open');assert.equal(before.setup.deadline,deadline);
  const moved=await call(B,trip);assert.equal(moved.trip.timezone,'Asia/Tokyo');
  assert.equal(moved.trip.revision,baseRevision+1);
  assert.equal((await call(A,prep+'?details=yes')).items[0].cancellation,booking.cancellation);
  assert.deepEqual((await call(B,prep+'?details=yes')).items,[]);
  assert.deepEqual(await totals(),final);
  c.zone={openRoundUnchanged:true,oneRevision:true,stale:409,bookingPrivate:true,balanceUnchanged:true};

}
