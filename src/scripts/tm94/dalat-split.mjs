import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {joinPlan,key,newPlan,ownerOf} from './trip-fixture.mjs';

// A33. Only the isolated tm94 runner may create this separate ledger.
export async function checkDalatSplit({p,baseURL,login,shot,record},fixture,width=1440){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  const split=fixture.cases.find(c=>c.id==='rounding');
  const unpaid=fixture.cases.find(c=>c.id==='missing-prepay');
  assert.ok(split && unpaid);
  const label=n=>new Intl.NumberFormat('vi-VN').format(n);
  const total=split.input.amountVND;
  const owner=await ownerOf(p);
  const {trip}=await newPlan(owner,{title:'Ba người ở Đà Lạt',
    startDate:fixture.trip.start,endDate:fixture.trip.end});
  const guests=[];
  const ledger=trip+'/expenses',api=trip+'/finance/expenses';
  const overview=()=>call(owner,ledger+'/overview');
  const rows=async()=>(await call(owner,ledger+'?visibility=shared')).items;
  const dialog=p.locator('.tm-split-dialog');
  const button=name=>dialog.getByRole('button',{name,exact:true});
  const field=name=>dialog.locator('input[name="'+name+'"],select[name="'+name+'"]');
  const preview=()=>button('Xem trước phần chia').click();
  const opening=()=>p.getByRole('button',{name:'Chia nâng cao hoặc nhiều người trả',exact:true}).click();
  const alert=dialog.getByRole('alert');
  const shares=async()=>{
    const values=await dialog.locator('.tm-split-lines > div b').allInnerTexts();
    assert.equal(values.length,4,'One payer and three shares expected');
    return values.slice(1).map(label=>Number(label.replace(/\D/g,''))).sort((a,b)=>a-b);
  };
  const commit=async name=>{
    const [r]=await Promise.all([
      p.waitForResponse(res=>res.url()===baseURL+api && res.request().method()==='POST'),
      button(name).click(),
    ]);
    assert.equal(r.status(),200);
    await dialog.waitFor({state:'hidden'});
    const body=r.request().postDataJSON(),receipt=await r.json();
    assert.equal(receipt.operationId,body.operationId);
    assert.deepEqual(await call(owner,api,body),receipt);
    return {body,id:receipt.id};
  };
  const totals=async (deposit,spent=total)=>{
    const data=await overview();
    assert.equal(data.finance.deposits.VND??0,deposit);
    assert.equal(data.finance.fund.spent,0);
    assert.deepEqual(data.sharedActual,{VND:spent});
    assert.equal(data.finance.categories.shared.totals.reduce((sum,line)=>sum+line.amount,0),spent);
    assert.deepEqual(data.privateActual,{});
    return data.split;
  };
  try{
    guests.push(await joinPlan(owner,login,trip,1,'COMPANION'));
    guests.push(await joinPlan(owner,login,trip,2,'EDITOR'));
    const members=(await overview()).members.map(m=>m.uid);
    assert.equal(members.length,split.input.equalShares);
    await p.bringToFront();
    await p.setViewportSize({width,height:width===390?844:900});
    await p.goto(ledger.slice(3));
    await opening();
    await field('note').fill('Ăn sáng bên hồ');
    await field('total').fill(label(unpaid.input.amountVND));
    const paid=field('pay-'+members[0]);
    for(const value of ['',String(unpaid.input.prepaidVND)]){
      await paid.fill(value);
      await preview();
      assert.notEqual(await paid.getAttribute('aria-invalid'),'true');
      assert.ok((await alert.innerText()).includes('Tiền ứng còn thiếu '+label(unpaid.expect.missingVND)));
      assert.equal(await button('Ghi vào sổ chung').count(),0);
      assert.deepEqual(await rows(),[]);
    }
    await shot(p,'dalat-split-missing-'+width);
    for(const invalid of ['-1','0x0','12.34']){
      await paid.fill(invalid);
      await preview();
      assert.match(await alert.innerText(),/Kiểm tra tiền ứng/);
      assert.equal(await paid.getAttribute('aria-invalid'),'true');
      assert.equal(await button('Ghi vào sổ chung').count(),0);
    }
    await field('total').fill('0');
    await paid.fill('0');
    await preview();
    await dialog.getByText('Số tiền không hợp lệ.',{exact:true}).waitFor();
    assert.equal(await button('Ghi vào sổ chung').count(),0);
    await field('total').fill(label(total));
    await paid.fill(label(total));
    await field('pay-'+members[1]).fill('0');
    await field('method').selectOption('percent');
    for(const [i,part] of ['50','50','0'].entries())await field('share-'+members[i]).fill(part);
    await preview();
    assert.match(await alert.innerText(),/Nhập phần lớn hơn 0/);
    assert.equal(await button('Ghi vào sổ chung').count(),0);
    for(const [i,part] of ['25','25','40'].entries())await field('share-'+members[i]).fill(part);
    await preview();
    assert.match(await alert.innerText(),/90%.*100%.*Còn thiếu 10%/);
    await field('share-'+members[2]).fill('50');
    await preview();
    await button('Ghi vào sổ chung').waitFor();
    const percentages=await shares();
    assert.deepEqual(percentages,[25000,25000,50000]);
    await button('Quay lại').click();
    assert.deepEqual(await rows(),[]);
    await field('method').selectOption('equal');
    await preview();
    await button('Ghi vào sổ chung').waitFor();
    const amounts=await shares();
    assert.deepEqual(amounts,split.expect.sortedShares);
    assert.equal(amounts.reduce((a,b)=>a+b,0),split.expect.sumVND);
    await shot(p,'dalat-split-thirds-'+width);
    const purchase=await commit('Ghi vào sổ chung');
    assert.equal(purchase.body.allocation.paid.length,1);
    assert.equal(purchase.body.allocation.paid[0].minorAmount,total);
    const saved=await call(owner,api+'/'+purchase.id);
    assert.deepEqual(saved.shares.map(x=>x.minorAmount).sort((a,b)=>a-b),amounts);
    const initial=await totals(0);
    assert.equal((await rows()).length,1);

    await opening();
    await field('note').fill('Cọc thuê xe đạp');
    await field('deposit').check();
    await field('total').fill('50.000');
    await field('pay-'+members[0]).fill('50.000');
    await preview();
    const deposit=await commit('Ghi khoản cọc');
    assert.equal(deposit.body.deposit,true);
    assert.deepEqual(await totals(50000),initial);
    const held=p.locator('.tm-expense-row[data-expense-id="'+deposit.id+'"]');
    await held.locator('.tm-allocation-detail').click();
    await field('disposition').selectOption('release');
    await field('note').fill('Hoàn một phần cọc xe');
    await field('total').fill('30.000');
    await button('Xem trước xử lý cọc').click();
    await button('Xác nhận đã nhận lại cọc').waitFor();
    await shot(p,'dalat-split-release-'+width);
    const release=await commit('Xác nhận đã nhận lại cọc');
    assert.equal(release.body.sourceId,deposit.id);
    assert.equal(release.body.kind,'refund');
    await call(owner,api,{...release.body,operationId:key()},'POST',409);
    assert.deepEqual(await totals(20000),initial);
    assert.equal((await call(owner,api+'/'+deposit.id)).amount,20000);

    // Turning the rest of the deposit into a purchase must charge it once.
    await held.locator('.tm-allocation-detail').click();
    await field('disposition').selectOption('apply');
    await field('note').fill('Trừ cọc vào tiền xe');
    await field('total').fill('20.000');
    await button('Xem trước xử lý cọc').click();
    const applied=await commit('Xác nhận chi từ cọc');
    assert.equal(applied.body.kind,'apply-deposit');
    assert.equal(applied.body.sourceId,deposit.id);
    assert.equal((await call(owner,api+'/'+deposit.id)).amount,0);
    await totals(0,total+20000);
    const charged=p.locator('.tm-expense-row[data-expense-id="'+applied.id+'"]');
    await charged.locator('.tm-allocation-detail').click();
    await field('note').fill('Hoàn tiền thuê xe');
    await field('total').fill('20.000');
    await button('Xem trước khoản hoàn').click();
    const refund=await commit('Xác nhận ghi hoàn');
    assert.equal(refund.body.sourceId,applied.id);
    assert.equal(refund.body.kind,'refund');
    assert.deepEqual(await totals(0),initial);
    const entries=await rows();
    assert.equal(entries.length,5);
    assert.equal(entries.find(e=>e.id===deposit.id)?.deposit,'held');
    assert.equal(entries.find(e=>e.id===release.id)?.deposit,'returned');
    assert.equal(entries.find(e=>e.id===applied.id)?.deposit,'applied');
    assert.equal(entries.find(e=>e.id===refund.id)?.refundOf,applied.id);
    assert.equal((await call(owner,api+'/'+deposit.id)).amount,0);
    assert.equal((await call(owner,api+'/'+applied.id)).amount,0);
    await record({id:'A33',width,amounts,percentages,unpaid:unpaid.expect.missingVND,
      malformedRejected:3,heldAffectsBalances:false,secondRefund:409,rows:entries.length,
      returned:release.body.minorAmount,charged:applied.body.minorAmount,refunded:refund.body.minorAmount});
  }catch(error){
    await shot(p,'dalat-split-failure-'+width).catch(()=>{});
    throw error;
  }finally{
    await Promise.all(guests.map(actor=>actor.tab.context().close()));
    await p.bringToFront();
  }
}
