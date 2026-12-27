import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from '../m6-pilot.mjs';
import {key,ownerOf,newPlan,joinPlan} from './trip-fixture.mjs';
export async function run({p,record,shot,login}){
 const owner=await ownerOf(p),{trip,read}=await newPlan(owner);
 const friend=await joinPlan(owner,login,trip,1,'COMPANION');
 const ledger=trip+'/expenses',path=ledger.slice(3);
 const list=async(who,scope='private')=>(await call(who,ledger+'?visibility='+scope)).items;
 const overview=actor=>call(actor,ledger+'/overview');
 const rev=async()=>(await read()).trip.revision;
 const add=async(originalAmount,category,options={})=>call(owner,ledger,{operationId:key(),visibility:'shared',currency:'VND',baseRevision:await rev(),originalAmount,category,note:'',splitWith:[],...options});
 const filter=name=>p.locator('.tm-expense-filters').getByRole('button',{name,exact:true});
 const scope=name=>p.locator('.tm-ledger-scope').getByRole('button',{name,exact:true});
 const btn=(name,where=p)=>where.getByRole('button',{name,exact:true}).first();
 const sheet=p.locator('.tm-dialog-expense'),money=sheet.getByLabel('Số tiền',{exact:true});
 const save=()=>btn('Lưu khoản chi',sheet).click();
 const start=async()=>{
  await btn('Ghi nhanh chi phí').click();await sheet.waitFor();
  assert.ok(await sheet.locator('.tm-expense-private input').isChecked());
  assert.equal(await btn('Ăn uống',sheet).getAttribute('aria-pressed'),'true');
 };
 try{
  await call(owner,trip+'/budget',{operationId:key(),baseRevision:await rev(),amount:600000,currency:'VND'},'PUT');
  const source=await add(120001,'Ăn uống');
  await add(35000,'Di chuyển');
  const extra=await add(54000,'Khác');
  await add(43000,'Khác',{expenseId:extra.id,expectedVersion:1});
  assert.equal((await overview(owner)).sharedActual.VND,198001);
  await call(owner,ledger+'/'+extra.id,{operationId:key(),baseRevision:await rev(),expectedVersion:2,visibility:'shared'},'DELETE');
  const before=await overview(friend);
  const notices=async()=> (await call(friend,'/v1/notifications?mode=all')).items.map(x=>[x.type,x.label,x.href]);
  const priorNotices=await notices();
  assert.equal(before.sharedActual.VND,155001);
  await p.bringToFront();p.setDefaultTimeout(8800);await p.setViewportSize({width:390,height:844});
  await p.goto(path);await scope('Chỉ mình tôi').click();await filter('Ăn uống').click();await start();
  await money.pressSequentially('125000');assert.equal(await money.inputValue(),'125.000');
  await shot(p,'amount');await p.keyboard.press('Escape');assert.equal((await list(owner)).length,0);
  await start();await money.fill('');await money.focus();await p.keyboard.insertText('125.000');
  assert.equal(await money.inputValue(),'125.000');
  const writes=[];let checks=0;
  await p.route('**'+ledger,async route=>{
    if(route.request().method()!=='POST')return route.continue();
    writes.push(route.request().postDataJSON());if(writes.length===1){const response=await route.fetch();assert.equal(response.status(),200);return route.abort('connectionreset')}
    return route.continue();
  });
  await p.route('**/v1/operations/*',async route=>{checks++;if(checks===1)return route.abort('internetdisconnected');return route.continue()});
  await save();await btn('Kiểm tra & thử lại',sheet).waitFor();await shot(p,'lost');
  await btn('Kiểm tra & thử lại',sheet).click();await sheet.waitFor({state:'hidden'});
  assert.equal(writes.length,1);assert.equal(checks,2);
  assert.equal(writes[0].visibility,'private');assert.equal(writes[0].originalAmount,125000);
  await call(owner,ledger,writes[0]);assert.equal((await list(owner)).length,1);
  await filter('Ăn uống').click();await start();await sheet.locator('summary').first().click();
  await sheet.locator('input[name=currency]').fill('USD');await money.fill('13.49');await shot(p,'usd');await save();
  await sheet.waitFor({state:'hidden'});
  const mine=await overview(owner),theirs=await overview(friend),privateRows=await list(owner);
  assert.equal(privateRows.length,2);assert.deepEqual(mine.privateActual,{USD:1349,VND:125000});
  assert.deepEqual(theirs,before);assert.deepEqual(await list(friend),[]);
  assert.equal((await list(friend,'shared')).length,2);
  await call(friend,ledger+'/'+privateRows[0].id+'?visibility=private',undefined,'GET',404);
  const safe=x=>assert.doesNotMatch(JSON.stringify(x),/125[.]?000|13[.,]49|1349|USD/);
  assert.deepEqual(await notices(),priorNotices);
  const summary=await call(friend,ledger+'/shared-summary');assert.deepEqual(summary.sharedActual,{VND:155001});assert.deepEqual(summary.plan,before.finance.categories.shared);
  await record({id:'TM-065',typed:'125.000',pasted:'125.000',dismissed:0,usdMinor:1349,lostWriteAttempts:1,checks,scope:'private',rows:2});
  await scope('Chi phí chung').click();await filter('Ăn uống').click();
  await p.locator('.tm-expense-row[data-expense-id="'+source.id+'"]').waitFor();
  await btn('Ghi nhanh chi phí').click();await money.fill('10001');
  await sheet.locator('summary').first().click();
  await btn('Chọn người',sheet).click();
  const members=sheet.locator('fieldset input[type=checkbox]');
  assert.equal(await members.count(),2);
  await members.first().check();await members.first().uncheck();
  assert.ok(await btn('Chọn người để chia',sheet).isDisabled());
  await btn('Cả nhóm',sheet).click();
  assert.match(await sheet.locator('.tm-save-count').innerText(),/Chia 2 người/);
  await p.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
  await btn('Ghi nhanh chi phí').click();
  assert.ok(!await money.inputValue());
  await p.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
  assert.deepEqual(await overview(friend),before);
  await record({twoPeople:true,emptyDisabled:true,cancelledWithoutSaving:true});
  await p.locator('.tm-report-open').click();
  const report=p.locator('.tm-cost-report');
  await report.waitFor();await shot(p,'filtered');
  for(const name of ['Ngày ghi sổ','Người ứng','Hạng mục']){
   await btn(name,report).click();assert.match(await report.innerText(),/120.001/);assert.doesNotMatch(await report.innerText(),/Di chuyển|35.000|155.001/);
  }
  await btn('Xem trước tệp CSV',report).click();await shot(p,'csv');
  const download=p.waitForEvent('download');await btn('Tải bản tóm tắt CSV',report).click();
  const file=await download,csv=await readFile(await file.path(),'utf8');await file.delete();safe(csv);
  assert.equal(csv.split('\r\n').length,2);assert.match(csv,/"Ăn uống","VND","120001"/);
  await friend.tab.goto(path);await friend.tab.locator('.tm-report-open').click();
  const view=await friend.tab.locator('.tm-cost-report').innerText();
  safe(view);assert.match(view,/35.000/);assert.match(view,/120.001/);
  await record({id:'TM-064',otherOverviewIdentical:true,otherPrivateRows:0,otherDirect:404,absentFrom:['budget','shared summary','report','CSV','notifications','balances']});
  await record({id:'TM-063',editedTotal:198001,cancelledTotal:155001,filteredVnd:120001,csvRows:1,unchangedShared:true});
 }catch(error){await shot(p,'failure');throw error}finally{await friend.tab.context().close()}
}
