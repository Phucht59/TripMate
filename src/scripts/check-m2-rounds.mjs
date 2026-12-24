import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifyRounds({p,f,c,out,login,wait,shot,go,data}){
  const {db}=getFirebaseAdmin();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const button=(tab,name)=>tab.getByRole('button',{name,exact:true}).first();
  await p.setViewportSize({width:1440,height:900});
  await go('/trips/new');await button(p,'Để nhóm chọn nơi và ngày sau').click();
  const watch=p.waitForRequest(r=>r.url().endsWith('/v1/trips') && r.method()==='POST');
  await p.locator('.tm-create-submit').click();await p.waitForURL('**/planner?round=1');
  await p.locator('.tm-round-dialog').getByRole('button',{name:'Tạo vòng mới'}).waitFor();
  await shot('from-create');await p.keyboard.press('Escape');
  const A={tab:p,headers:{authorization:(await watch).headers().authorization},uid:'beta2-demo-owner'};
  const path=new URL(p.url()).pathname,id=path.split('/')[2],trip='/v1/trips/'+id,api=trip+'/rounds';
  const [A2,B,V,C,D,E,F,G]=await Promise.all([0,1,2,3,4,5,6,7].map(async i=>({...await login(i),uid:'beta2-demo-'+(['owner','companion','viewer'][i]??'ux'+(i+1))})));
  const run=async({tab,headers},url,body)=>tab.request.fetch(url,{headers,method:body?'POST':'GET',data:body});
  const call=async(user,url=api,body,expected=200)=>{
    const res=await run(user,url,body);
    assert.equal(res.status(),expected,(body?.action??'read')+' '+url+' got '+res.status()+' expected '+expected);
    return res.json();
  };
  const root=db.doc('beta2Trips/'+id),grants=root.collection('grants');
  const add=async(user,role='COMPANION')=>{
    await grants.doc(user.uid).set({role,state:'ACTIVE',expiresAt:null});
    await db.doc('beta2Accounts/'+user.uid+'/trips/'+id).set({id});
  };
  await Promise.all([add(B,'EDITOR'),add(V,'VIEWER'),...[C,D,E,F].map(user=>add(user))]);
  const before=await call(A,trip);
  assert.equal(before.trip.startDate,null);assert.equal(before.trip.destination,'Chưa chốt điểm đến');
  const stop={action:'save-stop',operationId:key(),baseRevision:1,stopId:'qa-first',privateNote:'',
    fields:{time:'08:00',title:'Đi dạo bên hồ',date:null,dayIndex:1,placeId:null,sharedNote:''}};
  await call(A,trip+'/apply',stop);
  await call(V,api,undefined,404);
  c.created={date:null,users:6,viewer:404};
  await go(path);
  const dialog=p.locator('.tm-round-dialog');
  const click=name=>button(dialog,name).click();
  const open=async()=>{await button(p,'Bình chọn nhóm').click();await dialog.waitFor();};
  const field=name=>dialog.locator('[name='+name+']');
  await open();await button(dialog,'Tạo vòng mới').waitFor();await shot('empty');await click('Tạo vòng mới');
  await field('options').fill('Đà Lạt\nMăng Đen');
  const start='2026-12-25',end='2026-12-30',sat='2026-12-26',sun='2026-12-27';
  await field('start').fill(start);await field('end').fill(end);
  await field('multiple').check();await field('suggestions').check();
  await button(dialog,'Lưu nháp bình chọn').scrollIntoViewIfNeeded();await shot('draft');await click('Lưu nháp bình chọn');
  await button(dialog,'Mở bình chọn').waitFor();
  assert.equal((await call(B)).round,null);
  await click('Mở bình chọn');await button(dialog,'Bỏ phiếu và chọn ngày rảnh').waitFor();
  const read=async user=>(await call(user)).round;
  const update=async(user,action,extra={},status=200)=>call(user,api,{action,operationId:key(),expected:(await call(user)).version,...extra},status);
  const initial=await read(B);
  assert.equal(initial.total,6);
  await update(B,'close',{},403);
  await update(B,'suggest',{option:'Phan Thiết'});
  await dialog.getByText('Phan Thiết',{exact:true}).waitFor();
  await click('Bỏ phiếu và chọn ngày rảnh');
  await field('choice').nth(0).check();
  await click('+ Thêm khoảng rảnh');await field('freeStart').fill(start);await field('freeEnd').fill(end);
  await click('+ Thêm ngày bận');await field('busyStart').fill(start);await field('busyEnd').fill(start);
  await field('weekend').check();
  await dialog.getByText('Ghi khoảng chi riêng bằng VND',{exact:true}).click();
  await field('low').fill('876543');await field('high').fill('2345678');
  await shot('mine');await click('Gửi phiếu');await button(dialog,'Đổi phiếu').waitFor();
  const mine=await read(A);
  assert.equal(mine.mine.budget.high,2345678);
  assert.equal(mine.dates[0].start,sat);
  const answer=(choices,free)=>({choices,free,busy:[],maxDays:2,weekend:true,budget:null});
  const cast=(prior,answer)=>({action:'answer',operationId:key(),expected:prior.expected,round:prior.id,answer});
  const v1=cast(mine,{...mine.mine,choices:[1]});
  const v2=cast(mine,{...mine.mine,choices:[0,1]});
  const race=await Promise.all([run(A,api,v1),run(A2,api,v2)]);
  const statuses=race.map(res=>res.status()).sort();assert.deepEqual(statuses,[200,409]);
  await call(A,api,cast(await read(A),mine.mine));
  const weekend=[{start:sat,end:sun}];
  for(const [who,choice,available] of [[B,[0],weekend],[C,[1],weekend],[D,[1],[{start:'2026-12-28',end:'2026-12-30'}]],[E,[2],[]]]){
    const prior=await read(who);
    assert.equal(prior.mine,null);
    assert(!JSON.stringify(prior).includes('2345678'));
    await call(who,api,cast(prior,answer(choice,available)));
  }
  await add(G);
  await call(G,api,cast(await read(G),answer([1],weekend)),403);
  const counted=await read(A);
  assert.deepEqual(counted.counts,[2,2,1]);
  assert.equal(counted.missing.length,1);assert.equal(counted.total,6);
  assert.equal(counted.dates[0].available,3);
  c.ballots={race:statuses,missing:1,counts:counted.counts,top:counted.dates[0],lateMember:403,otherBudgetsReturned:false};
  await dialog.getByText('5/6 người đã trả lời',{exact:true}).waitFor();
  for(const [width,height] of [[1440,900],[1280,800],[768,1024],[390,844],[350,680]]){
    await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:width===390?'dark':'light'});
    await wait(250);await shot('vote-'+width);
    const overflow=await dialog.evaluate(el=>el.scrollWidth-el.clientWidth);
    const contrast=await button(dialog,'Đổi phiếu').evaluate(el=>{
      const style=getComputedStyle(el);
      const lum=rgb=>{
        const [r,g,b,a]=rgb.match(/[0-9.]+/g).map(Number);
        if(a===0)return NaN;
        const [red,green,blue]=[r,g,b].map(i=>i/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
        return .2126*red+.7152*green+.0722*blue;
      };
      const fg=lum(style.color),bg=lum(style.backgroundColor);
      return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
    });
    data.metrics.push({width,height,overflow,contrast});assert.equal(overflow,0);assert(contrast>=4.5);
  }
  await click('Đóng nhận phiếu');await click('Xem trước khi chốt');
  await field('choice').selectOption('0');
  const reason='Cuối tuần có ba bạn đi được. Cả nhóm đã thống nhất chọn Đà Lạt.';
  await field('reason').fill(reason);await button(dialog,'Chốt và cập nhật lịch chung').scrollIntoViewIfNeeded();await shot('preview');
  const decision={action:'finalize',expected:(await call(A)).version,choice:0,start:sat,reason,baseRevision:2,operationId:key()};
  await call(A,api,{...decision,reason:''},422);
  await call(A,api,{...decision,choice:2},422);
  await call(B,api,decision,403);
  await call(B,api,cast(await read(B),answer([0],weekend)),409);
  await call(A2,api,{...decision,baseRevision:1},409);
  let second;
  await p.route('**'+api,async route=>{
    if(route.request().method()!=='POST')return route.continue();
    const response=await route.fetch();
    second=(await run(A2,api,{...decision,choice:1,operationId:key()})).status();
    await route.fulfill({response});
  });
  const submitted=p.waitForResponse(r=>r.url().endsWith(api) && r.request().method()==='POST');
  await click('Chốt và cập nhật lịch chung');assert.equal((await submitted).status(),200);
  await p.unroute('**'+api);
  await go(path);
  await call(B,api,cast(await read(B),answer([1],weekend)),409);
  const after=await call(A,trip);
  assert.equal(after.trip.revision,3);assert.equal(after.trip.startDate,sat);assert.equal(after.trip.endDate,sun);
  assert.equal(after.trip.destination,'Đà Lạt');assert.equal(after.activities[0].date,sat);
  assert.equal(second,409);
  assert.equal((await call(B,api+'/history')).items.length,1);
  assert.equal((await read(A)).result.reason,reason);
  assert((await call(B,'/v1/notifications')).items.some(item=>item.href===path+'?round=1'));
  await open();await dialog.getByText(reason,{exact:true}).waitFor();await shot('final');
  c.final={revision:3,day:sat,destination:after.trip.destination,lateDuplicate:second,history:1,notification:true};
  await p.keyboard.press('Escape');
  const settings={...initial.setup,deadline:Date.now()+120000,kind:'activity',multiple:false,suggestions:false,
    options:['Đi thuyền','Đạp xe']};
  const again=async(setup=settings)=>{
    await update(A,'draft',{setup});
    await update(A,'open');
  };
  await again();
  await update(B,'suggest',{option:'Đi dạo'},403);
  const ballot=await read(B);
  await call(A,api,cast(mine,mine.mine),409);
  await call(B,api,cast(ballot,answer([0,1],weekend)),422);
  await call(B,api,cast(ballot,answer([0],weekend)));
  const stale=await read(B);
  await grants.doc(B.uid).update({state:'REVOKED'});
  await call(B,api,undefined,404);
  await call(B,api,cast(stale,answer([1],weekend)),404);
  assert.deepEqual((await read(A)).counts,[0,0]);
  await add(B,'EDITOR');
  await call(B,api,cast(stale,answer([1],weekend)),403);
  await update(A,'cancel');
  await again({...settings,deadline:Date.now()+3000});
  const newBallot=await read(B);
  assert.equal(newBallot.eligible,true);
  assert.equal(newBallot.mine,null);
  await call(B,api,cast(newBallot,answer([0],weekend)));
  await wait(Math.max(50,newBallot.setup.deadline-Date.now()+80));
  assert.equal((await read(A)).state,'closed');
  await call(B,api,cast(await read(B),answer([1],weekend)),409);
  const final={...decision,reason:'Giữ lịch cuối tuần cho những bạn đã xác nhận.',operationId:key(),baseRevision:3,expected:(await call(A)).version};
  const final2={...final,operationId:key()};
  const replies=await Promise.all([run(A,api,final),run(A2,api,final2)]);
  const pair=replies.map(r=>r.status());
  assert.deepEqual([...pair].sort(),[200,409]);
  await call(A,api,pair[0]===200?final:final2);
  const plan=await call(A,trip);
  assert.equal(plan.trip.revision,4);
  assert.equal(plan.activities.filter(activity=>activity.title==='Đi thuyền' && !activity.date).length,1);
  const log=await call(A,api+'/history');
  assert.deepEqual(log.items.map(row=>row.state),['final','cancelled','final']);
  assert(!JSON.stringify(log).includes('2345678'));
  c.reopen={expired:'closed',lateVote:409,rejoin:403,finalRace:pair,replay:200,revision:4,newIdeas:1,history:3};
  process.env.TRIPMATE_GROUP_ROUNDS='off';
  try {
    await call(A,api,undefined,404);
    assert.equal((await call(A,trip)).groupRounds,undefined);
  } finally {process.env.TRIPMATE_GROUP_ROUNDS='on';}
  c.disabled=true;
  const lock=async locked=>call(A,trip+'/apply',{action:'set-time-lock',stopId:'qa-first',locked,
    operationId:key(),baseRevision:(await call(A,trip)).trip.revision});
  await lock(true);
  await again({...settings,deadline:Date.now()+300000});
  const midweek=answer([1],[{start:'2026-12-28',end:'2026-12-29'}]);
  for(const [index,actor] of [A,B,C,D,E,F].entries()){
    const vote={...midweek,affordability:[index<3?'fits':'high','fits'],possible:weekend,budget:index===1?{low:1,high:6543219}:null};
    await call(actor,api,cast(await read(actor),vote));
  }
  assert.equal((await read(A)).priceFit,undefined);
  await update(A,'close');
  const tally=await read(A);
  assert.deepEqual(tally.priceFit,['mixed',null]);
  assert(!JSON.stringify(tally).includes('6543219'));
  assert.equal(tally.dates.find(d=>d.start===sat).possible,6);
  assert.equal(tally.dates.find(d=>d.start===sat).available,0);
  await grants.doc(G.uid).update({state:'REVOKED'});
  assert.equal((await read(A)).priceFit,undefined);
  c.voluntary={coarse:true,hiddenUntilClose:true,hiddenAfterDeparture:true,possible:6};
  await add(G);
  const locked={...decision,reason:'Đi ngày thường theo khoảng rảnh đã gửi. Các bạn còn lại vẫn có thể tham gia.',operationId:key(),choice:1,start:'2026-12-28',expected:(await call(A)).version,baseRevision:5};
  assert.equal((await call(A,api,locked,409)).code,'stop-time-locked');
  assert.equal((await call(A,trip)).activities[0].date,sat);
  assert.equal((await read(A)).state,'closed');
  await lock(false);
  await call(A,api,locked,409);
  await call(A,api,{...locked,baseRevision:6,operationId:key()});
  assert.equal((await call(A,trip)).activities[0].date,'2026-12-28');
  c.lock={before:sat,denied:409,stale:409,after:'2026-12-28'};
  const handoff=async(from,to)=>{
    const req={operationId:key(),baseRevision:(await call(from,trip)).trip.revision,uid:to.uid,grantVersion:(await call(to,trip)).grantVersion};
    await call(from,trip+'/transfer',req);await call(from,trip+'/transfer',req);
  };
  const hidden='QA-DRAFT-OWNER';
  await update(A,'draft',{setup:{...settings,deadline:Date.now()+300000,options:[hidden,'Đi xem phim']}});
  await go('/trips/'+id+'/members');
  await button(p,'Quản lý Minh Trần').click();
  await button(p,'Chuyển quyền chủ chuyến').click();
  await p.getByText(/Bản nháp bình chọn sẽ được cất riêng/).waitFor();
  await shot('handoff-warning');
  await p.keyboard.press('Escape');
  await handoff(A,B);
  const leaked=JSON.stringify(await call(B)).includes(hidden);
  assert.equal(leaked,false,'private draft visible to next owner');
  assert.equal(await read(B),null);
  assert.equal(JSON.stringify(await call(B,api+'/history')).includes(hidden),false);
  await update(B,'draft',{setup:{...settings,deadline:Date.now()+300000}});
  await update(B,'open');
  await call(C,api,cast(await read(C),midweek));
  const old=await read(C);
  await handoff(B,A);
  assert.equal(await read(A),null);
  const events=(await call(A,api+'/history')).items;
  assert.equal(events.length,5);
  assert.equal(events[0].state,'cancelled');
  assert.equal(events[0].cause,'transfer');
  assert.equal(JSON.stringify(events).includes(hidden),false);
  await again({...settings,deadline:Date.now()+300000});
  await call(C,api,cast(old,midweek),409);
  assert.equal((await read(C)).mine,null);
  assert.deepEqual((await read(C)).counts,[0,0]);
  await p.setViewportSize({width:390,height:844});await go(path);await open();
  await click('Các vòng đã kết thúc');
  await dialog.getByText('Đã hủy khi chuyển chủ chuyến',{exact:true}).waitFor();await shot('handoff-history');
  await update(A,'cancel');
  await update(A,'draft',{setup:{...settings,deadline:Date.now()+300000,options:[hidden,'Dạo chợ']}});
  process.env.TRIPMATE_GROUP_ROUNDS='off';
  try{await handoff(A,C);}finally{process.env.TRIPMATE_GROUP_ROUNDS='on';}
  assert.equal(await read(C),null);
  assert.equal(JSON.stringify(await call(C,api+'/history')).includes(hidden),false);
  c.handoff={disabledDuringTransfer:true,draftPrivate:!leaked,transferReplayed:true,oneCancellation:true,oldVoteRejected:409,priorResults:3};

  const voters=[A,B,C,D,E];
  const nextTrip=await call(A,'/v1/trips',{operationId:key(),title:'Năm người đi đâu?',destination:'Chưa chốt điểm đến',
    startDate:null,endDate:null,timezone:'Asia/Ho_Chi_Minh',savedPlaceIds:[]});
  const nextPath='/v1/trips/'+nextTrip.id,voting=nextPath+'/rounds';
  for(const member of voters.slice(1)){
    await db.doc('beta2Trips/'+nextTrip.id+'/grants/'+member.uid).set({role:'COMPANION',state:'ACTIVE',expiresAt:null});
    await db.doc('beta2Accounts/'+member.uid+'/trips/'+nextTrip.id).set({id:nextTrip.id});
  }
  const sources=[['post',f.photoPostId,/Hội An/],['guide',f.guideId,/Hạ Long/],['place','hoa-lo',/Hỏa Lò/]];
  for(const [kind,id] of sources){
    const saved=await p.request.put('/v1/saved/'+kind+'/'+id,{headers:A.headers,data:{enabled:true}});
    assert.equal(saved.status(),200);
  }
  await go('/trips/'+nextTrip.id+'/planner?round=1');
  await click('Tạo vòng mới');
  const picker=dialog.locator('.tm-round-places');
  await picker.locator('summary').click();
  for(const [kind,id,name] of sources){
    await picker.locator('select').first().selectOption(kind);
    await picker.locator('select').nth(1).selectOption(id);
    const option=picker.getByRole('button',{name});await option.click();
    assert(await option.isDisabled());
  }
  await shot('places');
  const options=(await field('options').inputValue()).split('\n');
  assert.equal(options.length,3);
  for(const [i,[,,name]] of sources.entries())assert.match(options[i],name);
  assert.doesNotMatch(options.join(' '),/sông Hoài|demo-|@|[0-9]/i);
  await p.keyboard.press('Escape');
  const change=async(action,extra={})=>call(A,voting,{action,expected:(await call(A,voting)).version,operationId:key(),...extra});
  const deadline=Date.now()+6500;
  await change('draft',{setup:{...initial.setup,deadline,options,multiple:false}});
  await change('open');
  for(const [i,user] of voters.entries()){
    const {round}=await call(user,voting);
    assert.equal(round.total,5);
    assert.deepEqual(round.setup.options,options);
    await call(user,voting,cast(round,answer([i%3],weekend)));
  }
  await wait(Math.max(50,deadline-Date.now()+100));
  const result=await call(A,voting);
  assert.equal(result.round.state,'closed');
  assert.deepEqual(result.round.counts,[2,2,1]);
  assert.equal(result.round.missing.length,0);
  assert(!result.round.fit);
  await call(B,voting,cast((await call(B,voting)).round,answer([2],weekend)),409);
  const choose={action:'finalize',expected:result.version,choice:0,start:sat,baseRevision:1,operationId:key(),reason:''};
  await call(A,voting,choose,422);
  choose.reason='Cả nhóm chọn một trong hai nơi đồng hạng sau khi trao đổi.';
  const raceFive=await Promise.all([run(A,voting,choose),run(A2,voting,{...choose,operationId:key(),choice:1})]);
  const codes=raceFive.map(r=>r.status());assert.deepEqual([...codes].sort(),[200,409]);
  const finalTrip=(await call(B,nextPath)).trip;
  assert.equal(finalTrip.destination,options[codes.indexOf(200)]);
  assert.equal(finalTrip.revision,2);
  assert.equal((await call(B,voting+'/history')).items.length,1);
  c.five={voters:5,options:options.length,counts:result.round.counts,expired:true,late:409,reasonRequired:422,race:codes,history:1};
}
