import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from '../m6-pilot.mjs';
import {key,newPlan,ownerOf} from './trip-fixture.mjs';
import {openPrevious} from './dalat-rollback.mjs';

// 06-Evidence, A31. Lock the unit and endpoints before either run.
// A step is a command activation OR one uninterrupted field entry. A click
// to focus that field counts toward physical clicks but not a second step.
// Count the save confirmation, never count default choices or auto-focus.
// Text is inserted in one operation per field for both clients. Report the
// Unicode length separately: fewer steps can still mean more typing.
// These are scripted paths, not user success, help demand or typing speed.
const protocol=Object.freeze({
  id:'private-expense-v1',start:'first action on loaded empty shared ledger',
  stop:'saved row visible on private ledger',steps:'commands + continuous field entries including re-entry',
  clicks:'pointerdown incl. field focus',reentry:'another edit of a previously edited field',
  characters:'NFC code points, excluding automatic formatting',
  leaves:'navigation away from ledger or popup',help:'explicit help activation',
  automation:'Playwright, one insertText per field, no typing delay, no simulated keyboard',
  excluded:'page load, fixture setup, screenshots, verification reads, automatic scrolling',
  network:'same loopback API, unthrottled',baseline:'ce670ce8',candidate:'companion',
  casesPerVersionPerWidth:1,humanParticipants:0,includeInUserMetrics:false,
});
const button=(root,name)=>root.getByRole('button',{name,exact:true});

async function measure(ctx,width,plan,owner,peer,task,previous){
  const {p,baseURL,record,shot}=ctx;
  const tab=await p.context().newPage();
  const ledger=plan.trip+'/expenses',path=ledger.slice(3);
  const version=previous?protocol.baseline:protocol.candidate;
  const trace=[],edited=new Set(),errors=[];
  const result={id:'A31',scope:'effort',width,version,intentId:key(),automated:true,
    status:'NOT STARTED',commands:0,fieldEntries:0,focusClicks:0,characters:0,
    reentries:0,screenLeaves:0,helpActivations:0,writes:0,trace};
  let started,tracking=false;
  const rows=async(actor,visibility)=>{
    const response=await call(actor,ledger+'?visibility='+visibility);
    assert.equal(response.nextCursor,null);
    return response.items;
  };
  const action=async(target,label,focus=false)=>{
    await target.click();
    trace.push(label);
    if(focus)result.focusClicks++;
    else result.commands++;
  };
  const write=async(target,field,text)=>{
    await target.waitFor();
    if(!await target.evaluate(el=>el===document.activeElement))await action(target,'focus-'+field,true);
    assert.ok(await target.evaluate(el=>el===document.activeElement));
    await tab.keyboard.insertText(text);
    trace.push('enter-'+field);
    result.fieldEntries++;
    result.characters+=Array.from(text.normalize('NFC')).length;
    if(edited.has(field))result.reentries++;
    edited.add(field);
  };
  try{
    tab.setDefaultTimeout(13000);
    await tab.setViewportSize({width,height:width<600?844:900});
    tab.on('pageerror',error=>errors.push(error.name));
    const sharedBefore=await call(peer,ledger+'/shared-summary');
    assert.deepEqual(await rows(owner,'private'),[]);
    assert.deepEqual(await rows(owner,'shared'),[]);
    assert.equal(sharedBefore.sharedActual.VND??0,0);
    if(previous){
      const assets=await openPrevious(tab,path,baseURL);
      assert.ok(assets.count>0);
    }else await tab.goto(path);
    await tab.bringToFront();
    await tab.locator('.tm-ledger[data-shared=true][data-empty=true]').waitFor();
    const opener=button(tab,'Ghi nhanh chi phí').first();
    await opener.waitFor();
    const sheet=tab.locator('.tm-dialog-expense[open]');
    const amount=sheet.getByLabel('Số tiền',{exact:true});
    const phrase=sheet.getByLabel('Ghi nhanh chi riêng',{exact:true});
    const note=sheet.locator('input[name=note]');
    const privacy=sheet.locator('.tm-expense-private input');
    const save=button(sheet,'Lưu khoản chi');
    const posts=[];
    tab.on('request',request=>{
      if(request.url()===baseURL+ledger && request.method()==='POST'){
        posts.push(request);
        result.writes++;
      }
    });
    tab.on('framenavigated',frame=>{
      if(tracking && frame===tab.mainFrame() && new URL(frame.url()).pathname!==path)result.screenLeaves++;
    });
    tab.on('popup',()=>{if(tracking)result.screenLeaves++});
    await tab.evaluate(()=>{
      const tally={clicks:0,helpActivations:0};
      document.addEventListener('pointerdown',event=>{if(event.isTrusted)tally.clicks++},true);
      document.addEventListener('click',event=>{
        if(event.isTrusted && event.target.closest('.tm-help-entry,a[href="/help"]'))tally.helpActivations++;
      },true);
      window.__tmEffort=()=>({...tally});
    });
    result.status='UNFINISHED';
    started=performance.now();
    tracking=true;
    await action(opener,'open');
    await sheet.waitFor();
    assert.equal(await phrase.count(),previous?0:1);
    assert.equal(await privacy.isChecked(),false);
    if(previous){
      // The previous client already focuses amount and offers the right
      // category/currency. Do not make it parse an unsupported abbreviation.
      await write(amount,'amount',String(task.expect.personalVND));
      await action(privacy,'private');
      const options=sheet.locator('details').filter({hasText:'Tùy chọn khoản chi'}).first();
      if(!await options.evaluate(el=>el.open))await action(options.locator('summary'),'options');
      await write(note,'note','cà phê');
    }else{
      await write(phrase,'phrase',task.input.utterance);
      await sheet.locator('.tm-quick-private [role=status]').filter({hasText:/cà phê.*Chỉ mình tôi/iu}).waitFor();
    }
    assert.equal(await amount.inputValue(),'55.000');
    assert.equal(await sheet.locator('.tm-expense-currency').innerText(),'₫');
    assert.equal((await note.inputValue()).toLowerCase(),'cà phê');
    assert.ok(await privacy.isChecked());
    assert.equal(result.writes,0);
    const [response]=await Promise.all([
      tab.waitForResponse(r=>r.url()===baseURL+ledger && r.request().method()==='POST'),
      action(save,'confirm'),
    ]);
    assert.equal(response.status(),200);
    const receipt=await response.json();
    assert.ok(receipt.id);
    await sheet.waitFor({state:'hidden'});
    await tab.locator('.tm-ledger[data-shared=false][data-empty=false]').waitFor();
    const saved=tab.locator('.tm-expense-row[data-expense-id="'+receipt.id+'"]');
    await saved.waitFor();
    result.automationMs=Math.round(performance.now()-started);
    tracking=false;
    Object.assign(result,await tab.evaluate(()=>window.__tmEffort()));
    result.steps=result.commands+result.fieldEntries;
    assert.equal(result.clicks,result.commands+result.focusClicks);
    assert.equal(new URL(tab.url()).pathname,path);
    assert.equal(await button(tab.locator('.tm-ledger-scope'),'Chỉ mình tôi').getAttribute('aria-pressed'),'true');
    assert.equal((await saved.locator('.tm-expense-entry strong').innerText()).toLowerCase(),'cà phê');
    assert.match(await saved.locator('.tm-amount').innerText(),/55\.000\s*(₫|VND)/);
    assert.equal(await tab.locator('.tm-expense-row').count(),1);
    await shot(tab,'dalat-effort-'+version+'-'+width);
    assert.equal(result.writes,1);
    const input=posts[0].postDataJSON();
    assert.equal(input.operationId,receipt.operationId);
    assert.deepEqual(input.splitWith,[]);
    const mine=await rows(owner,'private');
    assert.equal(mine.length,task.expect.uniqueEntries);
    const [entry]=mine;
    assert.equal(entry.id,receipt.id);
    assert.deepEqual(entry.splitWith,[entry.ownerUid]);
    for(const data of [entry,input]){
      assert.equal(data.visibility,'private');
      assert.equal(data.originalAmount,task.expect.personalVND);
      assert.equal(data.currency,task.input.currency);
      assert.equal(data.category,'Ăn uống');
      assert.equal(data.note.toLowerCase(),'cà phê');
    }
    assert.deepEqual((await call(owner,ledger+'/overview')).privateActual,{VND:task.expect.personalVND});
    assert.deepEqual(await rows(owner,'shared'),[]);
    assert.deepEqual(await rows(peer,'private'),[]);
    assert.deepEqual(await rows(peer,'shared'),[]);
    assert.deepEqual(await call(peer,ledger+'/shared-summary'),sharedBefore);
    await call(peer,ledger+'/'+entry.id+'?visibility=private',undefined,'GET',404);
    assert.deepEqual(errors,[]);
    Object.assign(result,{status:'PASS',privateOnly:true,sharedUnchanged:true,peerDenied:true,unique:true});
    return result;
  }finally{
    if(started && tracking){
      result.automationMs=Math.round(performance.now()-started);
      result.steps=result.commands+result.fieldEntries;
      Object.assign(result,await tab.evaluate(()=>window.__tmEffort?.()).catch(()=>null));
    }
    await tab.close();
    await record(result);
  }
}

export async function checkEffort(ctx,width){
  const {p,baseURL,login,record}=ctx;
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  assert.equal(process.env.VITE_TRIPMATE_COMPANION,'on');
  const fixture=JSON.parse(await readFile(new URL('./fixtures/companion.json',import.meta.url),'utf8'));
  const task=fixture.cases.find(item=>item.id==='private-expense');
  assert.ok(task);
  await record({id:'A31',scope:'effort-protocol',width,protocol});
  const owner=await ownerOf(p),peer=await login(1);
  try{
    const runs=[],failures=[];
    const plans=[];
    for(const _version of [protocol.baseline,protocol.candidate]){
      const plan=await newPlan(owner,{title:'Cà phê sáng tại Đà Lạt'});
      const invite=await call(owner,plan.trip+'/invites',{operationId:key(),role:'COMPANION',handle:'demo-companion'});
      await call(peer,'/v1/invites/'+invite.id+'/accept',{});
      plans.push(plan);
    }
    assert.notEqual(plans[0].id,plans[1].id);
    for(const [index,plan] of plans.entries()){
      try{runs.push(await measure(ctx,width,plan,owner,peer,task,index===0))}
      catch(error){failures.push(error)}
    }
    if(failures.length)throw failures[0];
    const [before,after]=runs;
    const reduction=(from,to)=>Math.round(1000*(from-to)/from)/10;
    await record({id:'A31',scope:'effort-comparison',width,automated:true,humanParticipants:0,
      pairedRuns:1,steps:[before.steps,after.steps],clicks:[before.clicks,after.clicks],
      characters:[before.characters,after.characters],stepReductionPct:reduction(before.steps,after.steps),
      clickReductionPct:reduction(before.clicks,after.clicks),verifiedBoth:true});
  }finally{
    await peer.tab.context().close();
    await p.bringToFront();
  }
}
