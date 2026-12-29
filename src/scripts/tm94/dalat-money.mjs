import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {joinPlan} from './trip-fixture.mjs';

// A31 + C06. Copy alongside trip-fixture.mjs. Run after the itinerary checks,
// on a fresh synthetic trip. The first member joins only here if necessary.
// await checkDalatMoney(ctx, {trip, owner, friend},fixture)   // friend and fixture are optional
const button=(parent,name)=>parent.getByRole('button',{name,exact:true});
const scope=(tab,name)=>button(tab.locator('.tm-ledger-scope'),name);
const ledgerCard=(tab,shared,empty)=>tab.locator(
  '.tm-ledger[data-shared="'+shared+'"][data-empty="'+empty+'"]');
const vnd=/55\.000\s*(?:₫|VND)/;
const local='https://127.0.0.1:4173';

export async function checkDalatMoney({p,baseURL,login,shot,record},{trip,owner,friend},fixture){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,local);
  assert.match(trip,/^\/v1\/trips\/[A-Za-z0-9_-]{1,128}$/);
  assert.equal(owner.tab,p);
  assert.equal(new URL(p.url()).origin,local);
  const viewport=p.viewportSize()??await p.evaluate(()=>({width:innerWidth,height:innerHeight}));
  const ledger=trip+'/expenses',path=ledger.slice(3),width=viewport.width;
  const totals=async()=>{
    const data=await p.evaluate(()=>window.__tripmateIntentTotals?.expense);
    assert.ok(data,'Missing isolated Companion expense counters');
    assert.ok(Object.values(data).every(value=>value===null || Number.isFinite(value)));
    return data;
  };
  const overview=who=>call(who,ledger+'/overview');
  const shared=who=>call(who,ledger+'/shared-summary');
  async function rows(actor,visibility){
    const result=await call(actor,ledger+'?visibility='+visibility);
    assert.equal(result.nextCursor,null,'Expected a fresh test ledger');
    return result.items;
  }
  const scenario=fixture?.cases.find(c=>c.id==='private-expense');
  if(fixture)assert.ok(scenario);
  const note='cà phê',expected=scenario?.expect.personalVND??55000;
  const repeats=scenario?.input.repeatSameOperation??3;
  assert.equal(repeats,3);
  const sheet=p.locator('.tm-dialog-expense');
  const amount=sheet.getByLabel('Số tiền',{exact:true});
  const privacy=sheet.locator('.tm-expense-private input');
  const retry=button(sheet,'Kiểm tra & thử lại');
  const open=async()=>{
    await button(p,'Ghi nhanh chi phí').first().click();
    await sheet.waitFor();
  };
  const preview=async()=>{
    assert.equal(await amount.inputValue(),'55.000');
    assert.equal(await amount.evaluate(el=>el.checkValidity()),true);
    assert.equal(await sheet.locator('input[type=hidden][name=amount]').inputValue(),'55000');
    assert.equal(await sheet.locator('.tm-expense-currency').innerText(),'₫');
    assert.ok(await privacy.isChecked(),'A private expense must never switch ledgers');
    assert.ok(await amount.isEditable());
  };
  const savedRow=async(tab,id)=>{
    await ledgerCard(tab,false,false).waitFor();
    assert.equal(await scope(tab,'Chỉ mình tôi').getAttribute('aria-pressed'),'true');
    const row=tab.locator('.tm-expense-row[data-expense-id="'+id+'"]');
    await row.waitFor();
    assert.equal(await tab.locator('.tm-expense-row').count(),1);
    assert.match(await row.locator('.tm-amount').innerText(),vnd);
    assert.equal((await row.locator('.tm-expense-entry strong').innerText()).toLowerCase(),note);
    assert.match(await ledgerCard(tab,false,false).locator(':scope > strong').innerText(),vnd);
  };
  async function emptyShared(tab){
    await scope(tab,'Chi phí chung').click();
    await ledgerCard(tab,true,true).waitFor();
    assert.equal(await tab.locator('.tm-expense-row').count(),0);
    assert.doesNotMatch(await tab.locator('.tm-expense-list').innerText(),/55\.000|cà phê/iu);
  }
  let committed,body,another,routeError;
  let writes=0,checks=0;
  const postMatch='**'+ledger,receiptMatch='**/v1/operations/*';
  const dropResponse=async route=>{
    const req=route.request();
    if(req.method()!=='POST')return route.fallback();
    try{
      assert.equal(new URL(req.url()).origin,local);
      assert.equal(++writes,1,'The UI sent a second financial command');
      body=req.postDataJSON();
      assert.equal(body.visibility,'private');
      assert.equal(body.originalAmount,expected);
      assert.equal(body.currency,'VND');
      assert.equal(body.note.toLowerCase(),note);
      assert.deepEqual(body.splitWith,[]);
      assert.ok(body.operationId);
      const response=await route.fetch({maxRetries:0,maxRedirects:0});
      assert.equal(response.status(),200);
      committed=await response.json();
      assert.equal(committed.operationId,body.operationId);
      assert.ok(committed.id);
    }catch(error){routeError??=error}
    // The real API committed first. Only the browser loses this response.
    return route.abort('connectionreset');
  };
  const dropChecks=async route=>{
    const req=route.request();
    if(!committed || req.method()!=='GET')return route.fallback();
    try{
      assert.equal(req.url(),local+'/v1/operations/'+committed.operationId);
      // One automatic check and the first two explicit retries are offline.
      if(++checks<=3)return route.abort('internetdisconnected');
      const receipt=await route.fetch({maxRetries:0,maxRedirects:0});
      assert.equal(receipt.status(),200);
      const result=await receipt.json();
      assert.equal(result.status,'confirmed');
      assert.equal(result.operationId,committed.operationId);
      return route.fulfill({response:receipt});
    }catch(error){routeError??=error;return route.abort('failed')}
  };
  const uncertain=async n=>{
    await retry.waitFor();
    if(routeError)throw routeError;
    assert.equal(checks,n);
    assert.equal(writes,1);
    await sheet.getByRole('status').filter({hasText:'Chưa xác nhận khoản chi'}).waitFor();
    assert.ok(await amount.isDisabled());
    assert.ok(await privacy.isDisabled() && await privacy.isChecked());
    assert.equal(await amount.inputValue(),'55.000');
  };
  const other=friend??await joinPlan(owner,login,trip,1,'COMPANION');
  try{
    assert.notEqual(other.tab.context(),p.context());
    assert.equal(new URL(other.tab.url()).origin,local);
    const othersBefore=await overview(other),commonBefore=await shared(other);
    assert.deepEqual(await rows(owner,'private'),[]);
    assert.deepEqual(await rows(owner,'shared'),[]);
    assert.deepEqual(await rows(other,'private'),[]);
    assert.equal(commonBefore.sharedActual.VND??0,0);
    await p.bringToFront();
    await p.goto(path);
    await p.route(postMatch,dropResponse);
    await p.route(receiptMatch,dropChecks);

    // Direct amount entry is independently usable, editable and cancellable.
    await scope(p,'Chỉ mình tôi').click();
    await ledgerCard(p,false,true).waitFor();
    const before=await totals();
    assert.equal(before.started,0);
    await open();
    assert.deepEqual(await totals(),before,'Opening an empty form is not a task');
    await amount.pressSequentially('55');
    assert.equal(await amount.inputValue(),'55');
    await amount.pressSequentially('k');
    await amount.blur();
    await preview();
    await shot(p,'dalat-money-keyboard-'+width);
    await p.keyboard.press('Escape');
    await sheet.waitFor({state:'hidden'});
    assert.equal(writes,0);
    const abandoned=await totals();
    assert.deepEqual([abandoned.started,abandoned.abandoned,abandoned.completed,abandoned.cancelled],[1,1,0,0]);

    // Start from the shared view to force a visible private-scope decision.
    await emptyShared(p);
    await open();
    const phrase=sheet.getByLabel('Ghi nhanh chi riêng',{exact:true});
    await phrase.fill(scenario?.input.utterance??'55k cà phê riêng mình');
    await phrase.blur();
    await preview();
    const options=sheet.locator('details').filter({hasText:'Tùy chọn khoản chi'}).first();
    if(!await options.evaluate(el=>el.open))await options.locator('summary').click();
    const memo=sheet.locator('input[name=note]');
    assert.equal((await memo.inputValue()).toLowerCase(),note);
    assert.ok(await memo.isEditable());
    await options.locator('summary').click();
    assert.equal(writes,0);
    assert.deepEqual(await rows(owner,'private'),[]);
    const visibleAmount=await amount.evaluate(input=>{
      const symbol=input.parentElement.querySelector('.tm-expense-currency').getBoundingClientRect();
      return {overflow:input.scrollWidth-input.clientWidth,gap:symbol.left-input.getBoundingClientRect().right};
    });
    await shot(p,'dalat-money-preview-'+width);
    assert(visibleAmount.overflow<=1 && visibleAmount.gap>=0,JSON.stringify(visibleAmount));
    const previewCounts=await totals();
    assert.deepEqual([previewCounts.started,previewCounts.unfinished,previewCounts.completed],[2,1,0]);

    await button(sheet,'Lưu khoản chi').dblclick();
    await uncertain(1);
    const waiting=await totals();
    assert.deepEqual([waiting.started,waiting.pending,waiting.completed,waiting.retried],[2,1,0,0]);
    await shot(p,'dalat-money-unconfirmed-'+width);
    const retries=[];
    for(let attempt=1;attempt<=repeats;attempt++){
      await Promise.all([
        p.waitForRequest(request=>request.url()===local+'/v1/operations/'+committed.operationId),
        retry.click(),
      ]);
      if(attempt<repeats){
        await uncertain(attempt+1);
        const retryCounts=await totals();
        assert.deepEqual([retryCounts.started,retryCounts.pending,retryCounts.completed,retryCounts.retried],[2,1,0,1]);
        retries.push(retryCounts);
      }
    }
    await sheet.waitFor({state:'hidden'});
    if(routeError)throw routeError;
    assert.equal(writes,1);
    assert.equal(checks,4);
    await savedRow(p,committed.id);
    const confirmed=await totals();
    assert.deepEqual([confirmed.started,confirmed.abandoned,confirmed.pending,confirmed.completed],[2,1,0,1]);
    assert.deepEqual([confirmed.retried,confirmed.recovered,confirmed.reentered,confirmed.lowEffortRate],[1,1,0,0.5]);
    await shot(p,'dalat-money-confirmed-'+width);

    // Exercise API idempotence independently of the UI's read-only retries.
    const beforeReplay=await overview(owner);
    assert.deepEqual(beforeReplay.privateActual,{VND:expected});
    for(let i=0;i<repeats;i++)assert.deepEqual(await call(owner,ledger,body),committed);
    const mismatch=await call(owner,ledger,{...body,originalAmount:expected+1},'POST',409);
    assert.equal(mismatch.code,'changed-intent');
    assert.deepEqual(await overview(owner),beforeReplay);
    const [entry,...rest]=await rows(owner,'private');
    assert.ok(entry && !rest.length);
    assert.equal(entry.id,committed.id);
    assert.equal(entry.originalAmount,expected);
    assert.equal(entry.currency,'VND');
    assert.equal(entry.visibility,'private');
    assert.deepEqual(entry.splitWith,[entry.ownerUid]);
    assert.equal(entry.version,1);
    assert.deepEqual(await rows(owner,'shared'),[]);
    assert.deepEqual(await rows(other,'shared'),[]);
    assert.deepEqual(await rows(other,'private'),[]);
    assert.deepEqual(await overview(other),othersBefore);
    assert.deepEqual(await shared(other),commonBefore);
    await call(other,ledger+'/'+entry.id+'?visibility=private',undefined,'GET',404);
    await call(other,'/v1/operations/'+body.operationId,undefined,'GET',404);
    assert.deepEqual(await totals(),confirmed,'Receipt and idempotence checks must not issue new intents');
    await record({id:'C17',scope:'expense',width,before,abandoned,preview:previewCounts,waiting,retries,confirmed});

    another=await p.context().newPage();
    await another.setViewportSize(viewport);
    await another.goto(path);
    await emptyShared(another);
    await scope(another,'Chỉ mình tôi').click();
    await savedRow(another,entry.id);
    await shot(another,'dalat-money-new-tab-'+width);
    await other.tab.setViewportSize(viewport);
    await other.tab.bringToFront();
    await other.tab.goto(path);
    await emptyShared(other.tab);
    await scope(other.tab,'Chỉ mình tôi').click();
    await ledgerCard(other.tab,false,true).waitFor();
    assert.equal(await other.tab.locator('.tm-expense-row').count(),0);
    assert.doesNotMatch(await other.tab.locator('.tm-expense-list').innerText(),/55\.000|cà phê/iu);
    await shot(other.tab,'dalat-money-other-'+width);
    if(routeError)throw routeError;
    assert.equal(writes,1);
    await record({id:'A31/C06',width,writes,checks,manualRetries:checks-1,serverReplays:repeats,
      changedIntent:mismatch.code,privateEntries:1,sharedEntries:0,otherEntries:0,
      otherDirect:404,otherReceipt:404,reopened:true,confirmedOnce:true});
  }catch(error){
    await shot(p,'dalat-money-failure-'+width).catch(()=>{});
    throw routeError??error;
  }finally{
    await p.unroute(postMatch,dropResponse);
    await p.unroute(receiptMatch,dropChecks);
    await another?.close();
    if(!friend)await other.tab.context().close();
    await p.bringToFront();
  }
}
