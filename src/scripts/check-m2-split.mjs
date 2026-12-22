import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';

export async function verifySplit({p,c,login,wait,shot,go,data}){
  const {db}=getFirebaseAdmin();
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const button=(tab,name)=>tab.getByRole('button',{name,exact:true}).first();
  const watch=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.reload();
  const A={tab:p,headers:{authorization:(await watch).headers().authorization},uid:'beta2-demo-owner'};
  const [B,V,C,A2]=await Promise.all([1,2,3,0].map(async i=>({...await login(i),uid:'beta2-demo-'+['owner','companion','viewer','ux4'][i]})));
  const run=async({tab,headers},url,body,method=body?'POST':'GET')=>tab.request.fetch(url,{headers,method,data:body});
  const call=async(user,url,body,expected=200,method)=>{
    const r=await run(user,url,body,method);assert.equal(r.status(),expected,url+' got '+r.status()+' expected '+expected);return r.json();
  };
  const {id}=await call(A,'/v1/trips',{title:'Ba người đi Đà Lạt',destination:'Đà Lạt',operationId:key(),startDate:'2026-12-26',endDate:'2026-12-27',timezone:'Asia/Ho_Chi_Minh',savedPlaceIds:[]});
  const path='/trips/'+id+'/expenses',trip='/v1/trips/'+id,ledger=trip+'/expenses',api=trip+'/finance/expenses';
  const root=db.doc('beta2Trips/'+id);
  const grant=(user,role)=>root.collection('grants').doc(user.uid).set({state:'ACTIVE',role,expiresAt:null});
  await Promise.all([grant(B,'COMPANION'),grant(C,'EDITOR'),grant(V,'VIEWER')]);
  const current=async()=> (await root.collection('financial').doc('current').get()).data();
  const stop={action:'save-stop',operationId:key(),baseRevision:1,stopId:'qa-meal',privateNote:'',
    fields:{time:'08:00',title:'Ăn sáng bên hồ',date:'2026-12-26',dayIndex:null,placeId:null,sharedNote:''}};
  await call(A,trip+'/apply',stop);
  await p.setViewportSize({width:1440,height:900});await go(path);
  const dialog=p.locator('.tm-split-dialog');
  const click=name=>button(dialog,name).click();
  const field=name=>dialog.locator('[name='+name+']');
  const open=()=>button(p,'Chia nâng cao hoặc nhiều người trả').click();
  const submit=async name=>{
    const post=p.waitForResponse(r=>r.url().endsWith(api) && r.request().method()==='POST');
    await click(name);
    const res=await post;assert.equal(res.status(),200);await dialog.waitFor({state:'hidden'});
    return {input:res.request().postDataJSON(),receipt:await res.json()};
  };
  await open();await field('note').fill('Bữa sáng bên hồ');
  await field('activity').selectOption('qa-meal');await field('category').selectOption('Ăn uống');
  await field('pay-'+A.uid).fill('60.000');await field('pay-'+B.uid).fill('40.000');
  for(const invalid of ['-1','0','100,00','12.34','100.000x','1000000001']){
    await field('total').fill(invalid);await dialog.getByText('Số tiền không hợp lệ.',{exact:true}).waitFor();
  }
  await field('total').fill('100.000');
  await field('method').selectOption('percent');
  for(const [who,value] of [[A,'25'],[B,'25'],[C,'40']])await field('share-'+who.uid).fill(value);
  await click('Xem trước phần chia');await dialog.getByRole('alert').waitFor();
  await field('method').selectOption('equal');
  await click('Xem trước phần chia');
  await button(dialog,'Ghi vào sổ chung').waitFor();
  for(const [width,height] of [[1440,900],[1280,800],[768,1024],[390,844],[350,680]]){
    await p.setViewportSize({width,height});await p.emulateMedia({colorScheme:width===390?'dark':'light'});await wait(220);
    await shot('split-'+width);
    const overflow=await dialog.evaluate(el=>el.scrollWidth-el.clientWidth);
    data.metrics.push({width,height,overflow});assert.equal(overflow,0);
  }
  const {input,receipt}=await submit('Ghi vào sổ chung');
  const sourceId=receipt.id;
  assert.deepEqual(await call(A,api,input),receipt);
  await call(B,api,input,403);await call(C,api,input,403);await call(V,api,input,403);
  await call(A,api,{...input,operationId:key(),originalAmount:100001},422);
  await call(A,api,{...input,operationId:key(),activityId:'missing'},409);
  const saved=await current();
  assert.equal(saved.actual.VND,100000);
  assert.deepEqual(saved.balances.VND,{[A.uid]:26667,[B.uid]:6666,[C.uid]:-33333});
  const rows=async()=> (await call(B,ledger)).items;
  const original=(await rows())[0];
  assert.equal(original.activityId,'qa-meal');assert.equal(original.allocation.paid.length,2);
  await call(A,ledger+'/'+sourceId,{visibility:'shared',baseRevision:2,operationId:key()},409,'DELETE');
  await call(A,ledger,{expenseId:sourceId,visibility:'shared',baseRevision:2,operationId:key(),originalAmount:10,currency:'VND',category:'Khác',note:'',splitWith:[]},409);
  c.purchase={amount:100000,paid:[60000,40000],shares:[33333,33334,33333],badInputs:6,badPercentage:true,legacyChange:409,replay:200};
  const remaining=api+'/'+sourceId;
  await call(B,remaining,undefined,404);
  const postRefund=(prior,minorAmount)=>({kind:'refund',minorAmount,sourceId,note:'Điều chỉnh bữa sáng',expected:prior.version,operationId:key()});
  const initial=await call(A,remaining);
  await call(A,api,postRefund(initial,100001),409);
  await call(A,api,postRefund(initial,0),422);
  await go(path);
  await p.locator('.tm-allocation-detail').first().click();
  await field('note').fill('Hoàn phần đồ uống');await field('total').fill('25.000');
  await click('Xem trước khoản hoàn');await dialog.getByText('Hoàn cho người ứng',{exact:true}).waitFor();assert.match(await dialog.innerText(),/15[.]000/);await shot('refund');await submit('Xác nhận ghi hoàn');
  const partial=await call(A,remaining);
  assert.equal(partial.amount,75000);assert.equal((await current()).actual.VND,75000);
  await call(A,api,postRefund(initial,1),409);
  const transfers=[postRefund(partial,75000),postRefund(partial,75000)];
  const race=await Promise.all([run(A,api,transfers[0]),run(A2,api,transfers[1])]);
  const statuses=race.map(res=>res.status());
  assert.deepEqual([...statuses].sort(),[200,409]);
  await call(A2,api,transfers[statuses.indexOf(200)]);
  const atZero=await current();
  assert.deepEqual(atZero.balances.VND,{});assert.deepEqual(atZero.actual,{});
  assert.deepEqual((await rows()).find(row=>row.id===sourceId),original);
  assert.equal((await rows()).filter(row=>row.refundOf===sourceId).length,2);
  c.refund={partial:25000,remaining:75000,race:statuses,full:0,overRefund:409,immutable:true};
  const amounts=(a,b)=>[{uid:A.uid,minorAmount:a},{uid:B.uid,minorAmount:b}];
  const usd={...input,operationId:key(),currency:'USD',originalAmount:10.01,allocation:{paid:amounts(700,301),weights:amounts(2500,7500),method:'percent'}};
  await call(A,api,usd);
  await call(A,api,{...usd,operationId:key(),originalAmount:10.011},422);
  const exact={...input,operationId:key(),allocation:{paid:amounts(40000,60000),weights:amounts(50000,50000),method:'exact'}};
  await call(A,api,exact);
  const parts={...input,operationId:key(),allocation:{paid:amounts(40000,60000),weights:amounts(1,3),method:'parts'}};
  await call(A,api,parts);
  const final=await current();
  assert.deepEqual(final.actual,{USD:1001,VND:200000});
  assert.deepEqual(final.balances.USD,{[A.uid]:450,[B.uid]:-450});
  assert.deepEqual(final.balances.VND,{[A.uid]:5000,[B.uid]:-5000});
  await go(path);await p.locator('.tm-allocation-detail').first().waitFor();await shot('journal');
  c.final={actual:final.actual,methods:['equal','parts','percent','exact'],foreignDigits:422};
}
