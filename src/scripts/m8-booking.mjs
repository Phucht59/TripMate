import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../services/api/lib/firebase-admin.mjs';
import {call} from './m6-pilot.mjs';
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function check({p,shot,login,report,stage}){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const owner={tab:p,headers:{authorization:(await auth).headers().authorization}},guest=await login(1);
  const dates=['2026-12-26','2026-12-27'];
  const {id}=await call(owner,'/v1/trips',{operationId:key(),title:'[QA] Hai ngày ở Đà Lạt',destination:'Đà Lạt',
    timezone:'Asia/Ho_Chi_Minh',startDate:dates[0],endDate:dates[1],savedPlaceIds:[]});
  const root=getFirebaseAdmin().db.doc('beta2Trips/'+id);
  await root.collection('grants').doc('beta2-demo-companion').set({state:'ACTIVE',role:'COMPANION',expiresAt:null});
  const path='/v1/trips/'+id,url=path+'/preparation',details=url+'?details=yes',read=()=>call(owner,details);
  const ids=dates.map(key);
  for(const [i,title] of ['Nhận phòng','Trả phòng'].entries()){
    await call(owner,path+'/apply',{action:'save-stop',operationId:key(),stopId:ids[i],baseRevision:i+1,fields:{
      title,location:title,placeId:null,time:i?'10:00':'14:00',date:dates[i],dayIndex:null,sharedNote:'',visit:{minutes:30}},privateNote:''});
  }
  await p.setViewportSize({width:320,height:750});await p.goto('/trips/'+id+'/planner');
  const dialog=p.locator('.tm-prep-dialog'),button=(name,loc=dialog)=>loc.getByRole('button',{name,exact:true}).first();
  await button('Hành lý và đặt chỗ',p).click();await button('Thêm mục riêng').click();
  const field=name=>dialog.locator('[name="'+name+'"]');
  const fill=(name,value)=>field(name).fill(value);
  const title='Một đêm ở Đà Lạt';
  await fill('title',title);await dialog.locator('.tm-booking-enable').click();
  await field('bookingState').selectOption('confirmed');
  await fill('bookingStart',dates[0]+'T14:00');await fill('bookingEnd',dates[1]+'T10:00');
  await dialog.locator('.tm-booking-stops summary').click();
  for(const id of ids)await dialog.locator('input[value="'+id+'"]').check();
  await shot('links');
  await dialog.locator('.tm-booking-money summary').click();
  await fill('total','600000');await fill('deposit','200000');
  await button('Thêm đợt thanh toán').click();await fill('due-0',dates[0]);await fill('sum-0','400001');
  await button('Lưu riêng').click();await dialog.getByRole('alert').waitFor();
  assert.equal((await read()).items.length,0);await fill('sum-0','400000');await shot('payment');
  const secret=key();await fill('code',secret);await fill('contact',secret);await fill('bookingManager',secret);
  const submit=async(name='Lưu riêng')=>{
    const response=p.waitForResponse(r=>r.url().endsWith(url)&&r.request().method()==='POST');
    await button(name).click();const res=await response;assert.equal(res.status(),200);
    await button('Thêm mục riêng').waitFor();return res.request().postDataJSON();
  };
  const req=await submit();await call(owner,url,req);
  const book=await read();assert.equal(book.items.length,1);
  const item=book.items[0],reservation=item.reservation;
  assert.deepEqual(reservation.stopIds.sort(),[...ids].sort());
  assert.equal(reservation.amounts.installments[0].amount,400000);
  assert.equal(reservation.manager,secret);assert.equal(item.done,true);
  assert.equal((await call(guest,details)).items.length,0);
  for(const v of [await call(owner,url),await call(guest,path),await call(owner,path)]){
    assert(!JSON.stringify(v).includes(secret));assert(!JSON.stringify(v).includes('installments'));
  }
  await button(title).waitFor();assert(!(await dialog.innerText()).includes(secret));await shot('saved');
  const invalid=(changes,status=422)=>call(owner,url,{...req,id:item.id,version:book.version,operationId:key(),
    value:{...req.value,reservation:{...reservation,...changes}}},'POST',status);
  await invalid({stopIds:[key()]},409);await invalid({stopIds:[ids[0],ids[0]]});
  await invalid({end:reservation.start});await invalid({state:'refunded'});
  await invalid({amounts:{...reservation.amounts,refunded:200001},state:'partialRefund'});
  await invalid({amounts:{...reservation.amounts,total:600000.01}});
  await invalid({start:'2026-03-08T02:30',zone:'America/New_York'});
  await invalid({url:'https://example.invalid/'});
  assert.deepEqual((await read()).version,book.version);
  if(['convert','duplicate','manual'].includes(stage)){
    const ledger=path+'/expenses';
    const purchase={operationId:key(),baseRevision:3,booking:{id:item.id,version:book.version},
      visibility:'private',independentPrivate:true,category:'Lưu trú',note:'',originalAmount:600000,currency:'VND',splitWith:[]};
    await call(guest,ledger,purchase,'POST',409);
    await call(owner,ledger,{...purchase,originalAmount:599999},'POST',409);
    await call(owner,ledger,{...purchase,visibility:'shared'},'POST',422);
    await call(owner,ledger,{...purchase,note:secret},'POST',422);
    const {booking,...amount}=purchase;
    if(stage==='manual'){
      await call(owner,ledger,{...amount,operationId:key()});
      const res=await call(owner,ledger,purchase,'POST',409);
      assert.equal(res.code,'possible-booking-payment');
      assert(!(await read()).items[0].recordedExpense);
      await button('Ghi vào chi phí riêng').click();
      await field('paidOnce').check();await button('Xác nhận ghi riêng').click();
      await field('separatePayment').waitFor();await shot('booking-warning');
      await button('Xác nhận ghi riêng').click();
      assert.deepEqual((await call(owner,ledger+'/overview')).privateActual,{VND:600000});
      await field('separatePayment').check();await button('Xác nhận ghi riêng').click();
      await dialog.getByText(/Đã chuyển dự toán/).waitFor();
      assert.deepEqual((await call(owner,ledger+'/overview')).privateActual,{VND:1200000});
      report.reverse=true;return;
    }
    await button('Ghi vào chi phí riêng').click();
    const confirm=button('Xác nhận ghi riêng');
    await confirm.click();assert.deepEqual((await call(owner,ledger+'/overview')).actual,{});
    await field('paidOnce').check();await shot('confirm');
    const posting=p.waitForResponse(res=>res.url().endsWith(ledger) && res.request().method()==='POST');
    await confirm.click();const result=await posting;assert.equal(result.status(),200);
    const req=result.request().postDataJSON(),receipt=await result.json();
    assert.deepEqual(await call(owner,ledger,req),receipt);
    const changed=await read();
    assert.equal(changed.items[0].recordedExpense,receipt.id);
    await call(owner,ledger,{...purchase,booking:{id:item.id,version:changed.version}},'POST',409);
    await dialog.getByText(/Đã chuyển dự toán/).waitFor();await shot('private');
    const lines=await call(owner,ledger+'?visibility=private');
    assert.equal(lines.items.length,1);assert(!JSON.stringify(lines).includes(secret));
    assert.equal((await call(guest,ledger+'?visibility=private')).items.length,0);
    assert.deepEqual((await call(guest,ledger+'/overview')).actual,{});
    assert.deepEqual((await call(owner,ledger+'/overview')).privateActual,{VND:600000});
    await call(owner,url,{operationId:key(),action:'remove',baseRevision:3,id:item.id,version:changed.version});
    assert.deepEqual((await call(owner,ledger+'/overview')).privateActual,{VND:600000});
    if(stage==='duplicate'){
      const candidate={...amount,operationId:key()};
      assert.equal((await call(owner,ledger,candidate,'POST',409)).code,'possible-booking-payment');
      await call(owner,ledger,{...purchase,operationId:key(),separatePayment:true},'POST',409);
      await call(owner,ledger,{...candidate,visibility:'shared',independentPrivate:undefined,separatePayment:true},'POST',422);
      const {offlineGrant}=await call(owner,path);
      assert(offlineGrant);
      await call(owner,ledger,{...candidate,offlineGrant},'POST',409);
      await p.goto('/trips/'+id+'/expenses');
      await button('Ghi nhanh chi phí',p).click();
      const form=p.locator('.tm-dialog-expense');
      await form.getByLabel('Số tiền',{exact:true}).fill('600000');
      await form.locator('.tm-expense-private input').check();
      await button('Lưu khoản chi',form).click();
      const warning=form.locator('[name=separatePayment]');
      await warning.waitFor();await warning.scrollIntoViewIfNeeded();await shot('quick-warning');
      await button('Lưu khoản chi',form).click();
      assert.deepEqual((await call(owner,ledger+'/overview')).privateActual,{VND:600000});
      await warning.check();
      const sent=p.waitForResponse(r=>r.url().endsWith(ledger)&&r.request().method()==='POST');
      await button('Lưu khoản chi',form).click();const result=await sent;assert.equal(result.status(),200);
      const {separatePayment,...retry}=result.request().postDataJSON();
      assert(separatePayment);
      assert.deepEqual(await call(owner,ledger,retry),await result.json());
      assert.deepEqual((await call(owner,ledger+'/overview')).privateActual,{VND:1200000});
      report.guard={afterRemoval:true,offline:409,manual:409,sharedOption:422,unrelatedAccepted:true,replayedOnce:true};
    }
    report.conversion={submitted:600000,replay:true,duplicate:409,noSharedData:true,retainedAfterRemoval:true};
    return;
  }
  await p.keyboard.press('Escape');
  const timing=url+'?details=timing';
  const mine=await call(owner,timing);
  assert(!JSON.stringify(mine).includes(secret));
  assert.equal(mine.items[0].estimate.total,600000);
  assert.equal((await call(guest,timing)).items.length,0);
  const planner='/trips/'+id+'/planner';
  for(const [index,date] of dates.entries()){
    await p.goto(planner+'?day='+date);
    await p.locator('.tm-day-review>summary').click();
    const card=p.locator('.tm-booking-day');
    await card.locator('summary').click();
    await card.getByText(/Mỗi dự toán/).waitFor();
    assert(!(await card.innerText()).includes(secret));
    const text=await card.innerText();
    if(index){assert.match(text,/Đã tính ở ngày đầu/);assert.doesNotMatch(text,/600[., ]?000/)}
    else assert.match(text,/600[., ]?000/);
    await card.scrollIntoViewIfNeeded();await shot('day-'+index);
  }
  await p.goto(planner+'?dates=1');
  const calendar=p.getByRole('dialog');
  await calendar.locator('[name=end]').fill('2026-12-29');await calendar.locator('[name=start]').fill('2026-12-28');
  await calendar.getByText(/Giờ đặt và lịch thanh toán giữ nguyên/).waitFor();
  assert.match(await calendar.innerText(),/26.12.2026 14:00/);assert(!(await calendar.innerText()).includes(secret));await shot('dates');
  assert(await calendar.locator('[name=end]').evaluate(el=>el.clientWidth>=145 && el.scrollWidth<=el.clientWidth));
  await p.goto(planner);await button('Hành lý và đặt chỗ',p).click();
  await button(title).click();await field('bookingState').selectOption('partialRefund');
  await dialog.locator('.tm-booking-money summary').click();await fill('refunded','100000');await submit();
  await invalid({state:'cancelled'},409);
  assert.equal((await read()).items[0].reservation.amounts.refunded,100000);
  assert.deepEqual((await call(owner,path+'/expenses/overview')).actual,{});
  const photo=url+'/'+item.id+'/confirmation';
  const add=async()=>{
    await dialog.locator('.tm-confirmation-open').click();
    await dialog.locator('input[type=file]').setInputFiles('apps/web/public/assets/catalog/bai-sao.webp');
  };
  await p.route('**/v1/media/upload-intent',route=>route.fulfill({status:503,json:{code:'media-unavailable'}}));
  await add();await button('Lưu ảnh riêng').click();
  await dialog.getByText(/Thông tin đặt chỗ vẫn được giữ/).waitFor();
  assert.equal((await read()).items[0].confirmationId,undefined);await shot('unavailable');
  assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth && [...el.querySelectorAll('.tm-booking-photo>*')].every(child=>child.getBoundingClientRect().right<=el.getBoundingClientRect().right)));
  await p.unroute('**/v1/media/upload-intent');
  const attach=await submit('Lưu ảnh riêng');await call(owner,url,attach);
  const mediaId=(await read()).items[0].confirmationId;
  assert(mediaId && mediaId===attach.mediaId);
  assert(!JSON.stringify(await call(owner,url)).includes(mediaId));
  await call(guest,photo,undefined,'GET',404);
  await call(owner,'/v1/media/'+mediaId,undefined,'DELETE',409);
  const response=p.waitForResponse(r=>r.url().endsWith(photo));
  await dialog.locator('.tm-confirmation-open').click();
  assert.match((await response).headers()['cache-control'],/no-store/);
  await dialog.locator('img').waitFor();await shot('photo');
  assert(await dialog.locator('img').evaluate(img=>img.src.startsWith('blob:') && img.naturalWidth>0));
  await button('Gỡ ảnh').click();await submit('Xác nhận gỡ ảnh');
  await call(owner,photo,undefined,'GET',404);assert.equal((await read()).items[0].confirmationId,null);
  report.photo={private:true,unavailableKeptDescription:true,detached:true};
  assert(report.screens.every(row=>!row.overflow));report.reservation={days:2,links:2,partialRefund:true,ledgerUnchanged:true,private:true};
}
