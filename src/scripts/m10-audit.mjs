import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,login,shot,report,stage}){
  const {db}=getFirebaseAdmin();
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);await p.reload();
  const A={tab:p,headers:{authorization:(await watch).headers().authorization},uid:'beta2-demo-owner'};
  const [B,V,C]=await Promise.all([1,2,3].map(async i=>({...await login(i),uid:'beta2-demo-'+['owner','companion','viewer','ux4'][i]})));
  const users=[A,B,C];
  const lines=values=>values.map((minorAmount,i)=>({uid:users[i].uid,minorAmount}));
  const expense=(amount,method,paid,weights,more={})=>({kind:'purchase',operationId:key(),currency:'VND',originalAmount:amount,
    allocation:{paid:lines(paid),method,weights:lines(weights)},category:'Lưu trú',note:'Đối chiếu',...more});
  async function group(title){
    const {id}=await call(A,'/v1/trips',{operationId:key(),title,destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',startDate:null,endDate:null,savedPlaceIds:[]});
    const root=db.doc('beta2Trips/'+id);
    for(const [user,role] of [[B,'COMPANION'],[V,'VIEWER'],[C,'EDITOR']]){
      await root.collection('grants').doc(user.uid).set({state:'ACTIVE',role,expiresAt:null});
    }
    const path='/v1/trips/'+id,ledger=path+'/expenses',api=path+'/finance/expenses';
    const read=(user=A)=>call(user,ledger+'/overview');
    const state=async()=> (await root.collection('financial').doc('current').get()).data();
    const balances=async()=>{const book=(await state()).balances.VND;return users.map(user=>book[user.uid]??0)};
    const submit=async input=>{
      const receipt=await call(A,api,input);assert.deepEqual(await call(A,api,input),receipt);
      const all=(await state()).balances;
      if(input.deposit)assert.deepEqual(all??{},{});
      else{
        const currency=input.currency??'VND';
        assert(all?.[currency]);
        for(const table of Object.values(all))assert.equal(Object.values(table).reduce((s,n)=>s+n,0),0);
      }
      return receipt.id;
    };
    return {id,root,path,ledger,api,read,state,balances,submit};
  }
  const even=await group('Chia đều phần lẻ');
  const split=expense(100000,'equal',[100000],[1,1,1]);
  await even.submit(split);
  const first=await even.balances();
  const portions=first.map((n,i)=>(i?0:100000)-n);
  assert.deepEqual([...portions].sort(),[33333,33333,33334]);
  await p.reload();assert.deepEqual(await even.balances(),first);
  const parts=await group('Hai người ứng');
  const weighted=expense(600000,'parts',[400000,200000],[3,2,1]);
  await parts.submit(weighted);assert.deepEqual(await parts.balances(),[100000,0,-100000]);
  await call(V,parts.ledger+'/overview',undefined,'GET',404);
  await call(C,parts.api,{...weighted,operationId:key()},'POST',403);
  const percent=await group('Tỉ lệ phần trăm');
  await percent.submit(expense(1000000,'percent',[1000000],[6000,4000]));
  assert.deepEqual(await percent.balances(),[400000,-400000,0]);
  await call(A,percent.api,expense(1000000,'percent',[1000000],[6000,3999]),'POST',422);
  assert.equal((await percent.read()).sharedActual.VND,1000000);
  report.sharing={even:portions,weighted:await parts.balances(),percent:await percent.balances(),badSum:422};
  const room=await group('Đặt phòng và hoàn tiền');
  const deposit=await room.submit(expense(500000,'equal',[500000],[1,1,1],{deposit:true}));
  const held=await room.read();assert.deepEqual(held.finance.deposits,{VND:500000});assert.deepEqual(held.sharedActual,{});
  const change=async(kind,sourceId,minorAmount)=>{
    const {version}=await call(A,room.api+'/'+sourceId);
    return room.submit({kind,sourceId,minorAmount,expected:version,note:'Đặt phòng',operationId:key()});
  };
  await change('apply-deposit',deposit,500000);
  const rest=await room.submit(expense(1000000,'equal',[1000000],[1,1,1]));
  assert.deepEqual((await room.read()).sharedActual,{VND:1500000});
  await change('refund',rest,200000);
  const net=await room.read();assert.deepEqual(net.sharedActual,{VND:1300000});assert.deepEqual(net.finance.deposits,{});
  report.room=net.sharedActual;
  const budget=await group('Bốn hạng mục');
  await call(A,budget.path+'/budget',{baseRevision:1,operationId:key(),amount:4000000,currency:'VND'},'PUT');
  const estimates=[1500000,800000,1200000,500000],actual=[1500000,950000,980000,450000];
  for(const [i,category] of ['Lưu trú','Di chuyển','Ăn uống','Vé tham quan'].entries()){
    const {version}=(await budget.read()).finance.categories.shared;
    await call(A,budget.path+'/finance/limits',{operationId:key(),version,visibility:'shared',category,
      limit:{currency:'VND',minorAmount:estimates[i],warnAt:80}},'PUT');
    await budget.submit(expense(actual[i],'equal',[actual[i]],[1,1,1],{category}));
  }
  const foreign=expense(100,'equal',[10000],[1,1,1],{currency:'THB',category:'Khác'});
  await budget.submit(foreign);
  const secret=key();
  const revision=(await call(B,budget.path)).trip.revision;
  await call(B,budget.ledger,{operationId:key(),baseRevision:revision,originalAmount:125000,currency:'VND',category:'Ăn uống',visibility:'private',
    independentPrivate:true,note:secret,splitWith:[]});
  const mine=await budget.read(B),shared=await budget.read();
  assert.equal(mine.privateActual.VND,125000);assert.deepEqual(shared.privateActual,{});
  for(const user of [A,C])assert(!JSON.stringify(await call(user,budget.ledger)).includes(secret));
  assert.deepEqual(shared.sharedActual,{VND:3880000,THB:10000});
  assert.equal(shared.budget.amount-shared.sharedActual.VND,120000);
  const {limits,totals}=shared.finance.categories.shared;
  assert.equal(limits.reduce((sum,line)=>sum+line.limit.minorAmount,0),4000000);
  const travel=totals.find(item=>item.category==='Di chuyển'&&item.currency==='VND').amount-limits.find(item=>item.category==='Di chuyển').limit.minorAmount;
  assert.equal(travel,150000);
  report.budget={original:shared.budget.amount,actual:shared.sharedActual,private:mine.privateActual,over:travel,remaining:120000};
  const twenty=await group('Hai mươi thành viên');
  const added=Array.from({length:17},(_,i)=>'qa-grant-'+i);
  const batch=db.batch();
  for(const uid of added)batch.set(twenty.root.collection('grants').doc(uid),{state:'ACTIVE',role:'COMPANION',expiresAt:null});
  await batch.commit();
  const many=expense(100003,'equal',[100003],[1,1,1]);
  many.allocation.weights.push(...added.map(uid=>({uid,minorAmount:1})));
  await twenty.submit(many);
  const balances=(await twenty.state()).balances.VND;
  assert.equal(Object.keys(balances).length,20);
  const shares=Object.entries(balances).map(([id,value])=>(id===A.uid?100003:0)-value);
  assert.equal(shares.filter(value=>value===5001).length,3);
  assert.equal(shares.filter(value=>value===5000).length,17);
  await twenty.root.collection('grants').doc(added[0]).update({role:'VIEWER'});
  await call(A,twenty.api,{...many,operationId:key()},'POST',422);
  assert.deepEqual((await twenty.state()).balances.VND,balances);report.roster={size:20,rejectedAfterDowngrade:true};
  await p.setViewportSize({width:390,height:844});await p.goto('/trips/'+budget.id+'/expenses');
  await p.getByText(/3[.,]880[.,]000/).first().waitFor();await shot('overview');
  if(stage==='suggest'){
    const url=budget.ledger+'/shared-summary';
    const summary=await call(B,url);
    assert.deepEqual(Object.keys(summary).sort(),['budget','plan','revision','sharedActual']);
    assert.deepEqual(summary.sharedActual,{VND:3880000,THB:10000});
    assert(!JSON.stringify(summary).includes('125000') && !JSON.stringify(summary).includes(secret));
    assert(!JSON.stringify(summary).includes(B.uid));
    await call(V,url,undefined,'GET',404);
    await p.locator('.tm-data-suggest').click();
    const panel=p.locator('.tm-suggestion');
    await panel.getByRole('button',{name:'Xem gợi ý',exact:true}).click();
    const answer=panel.locator('.tm-suggestion-result');
    await answer.getByText(/Di chuyển · vượt/).waitFor();
    const data=await answer.innerText();
    assert.match(data,/150[.,]000/);assert.match(data,/120[.,]000/);assert.match(data,/THB/);assert(!data.includes('125.000'));
    await shot('reasons');await p.keyboard.press('Escape');
    await budget.root.collection('grants').doc(B.uid).update({role:'VIEWER'});
    await call(B,url,undefined,'GET',404);
    report.suggestions={privateRedacted:true,viewer:404,revocation:404,travel:150000,remaining:120000};
  }
  const modal=p.locator('.tm-cost-report');
  const click=name=>modal.getByRole('button',{name,exact:true}).click();
  await p.locator('.tm-report-open').click();await modal.waitFor();
  assert(!(await modal.innerText()).includes(secret));
  assert.match(await modal.innerText(),/950[.,]000/);
  await shot('category');
  for(const name of ['Ngày ghi sổ','Người ứng','Phần của tôi']){
    await click(name);
    assert.match(await modal.innerText(),/THB/);assert(!((await modal.innerText()).includes(secret)));
  }
  await shot('mine');
  await click('Hạng mục');await click('Xem trước tệp CSV');await shot('preview');
  const downloading=p.waitForEvent('download');await click('Tải bản tóm tắt CSV');
  const download=await downloading;const csv=await readFile(await download.path(),'utf8');
  assert(csv.includes('Di chuyển') && csv.includes('950000') && csv.includes('100.00'));
  assert(!csv.includes(secret) && !csv.includes('125000') && !csv.includes('Đối chiếu') && !csv.includes(A.uid));
  await download.delete();await p.locator('.tm-report-open').click();await click('Xem trước tệp CSV');
  let exported=false;p.on('download',()=>{exported=true});
  await p.route('**/expenses/overview',route=>route.fulfill({status:403,json:{code:'role-denied'}}));
  await click('Tải bản tóm tắt CSV');
  await modal.getByRole('alert').waitFor();assert(!exported);
  await p.unroute('**/expenses/overview');await shot('revoked');
  report.csv={privateRedacted:true,denialBlocked:true};
  assert(!report.screens.some(screen=>screen.overflow));
}
