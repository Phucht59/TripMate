import assert from 'node:assert/strict';

// Call after openDalat(env, fixture, width). read() is the authenticated
// emulator API reader for that trip. No route stubs or synthetic form results.
// 'flexible' and 'locked' can also run individually against fresh plans.
export async function checkDalatDelay({p,baseURL,record,shot}, {trip,read}, fixture, phase='both'){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.match(trip,/^\/v1\/trips\/[a-zA-Z0-9_-]+$/);
  assert(['both','flexible','locked'].includes(phase));
  const id=trip.split('/').at(-1);
  const {day1,start,end}=fixture.trip;
  const scenario=key=>fixture.cases.find(item=>item.id===key);
  const delay=scenario('delay'),locked=scenario('locked');
  const path='/trips/'+id+'/planner?day='+start;
  const baseline=await read();
  assert(['OWNER','EDITOR'].includes(baseline.role));
  assert.equal(baseline.trip.id,id);
  assert.equal(baseline.trip.timezone,fixture.timezone);
  assert.equal(baseline.trip.startDate,start);
  assert.equal(baseline.trip.endDate,end);
  assert.equal(baseline.activities.filter(a=>a.date===start).length,day1.length);
  const stops=day1.map(wanted=>{
    const matches=baseline.activities.filter(a=>a.date===start && a.title===wanted.title);
    assert.equal(matches.length,1,'Missing or duplicate '+wanted.title);
    const [stop]=matches;
    assert.equal(stop.time,wanted.time);
    assert.equal(stop.visit?.minutes??60,wanted.durationMin);
    return stop;
  });
  const [lake,coffee]=stops;
  assert(!lake.timeLocked && (!coffee.timeLocked || phase==='locked'));
  assert.notEqual(lake.id,coffee.id);
  const before=stops.map(s=>s.time);
  assert.deepEqual(before,delay.expect.afterCancel);
  const width=await p.evaluate(()=>innerWidth);
  const tag='dalat-delay-'+width;
  const rows=tab=>tab.locator('.tm-itinerary-stops .tm-plan-line .tm-plan-row');
  const form=p.locator('.tm-delay-day');
  const primary=form.locator('button.tm-primary');
  const totals=async()=>{
    const data=await p.evaluate(()=>window.__tripmateIntentTotals?.delay);
    assert.ok(data,'Missing isolated Companion delay counters');
    assert.ok(Object.values(data).every(value=>value===null || Number.isFinite(value)));
    return data;
  };
  const mirror=await p.context().newPage();
  mirror.setDefaultTimeout(11000);
  const writes=[];
  const isApply=req=>req.method()==='POST' && /^\/v1\/trips\/[^/]+\/apply$/.test(new URL(req.url()).pathname);
  const capture=req=>{if(isApply(req))writes.push(req)};
  const coffeeLock=(tab,fixed=false)=>tab.locator('.tm-plan-line button.tm-appointment[aria-pressed="'+fixed+'"]')
    .and(tab.getByRole('button',{name:coffee.title+' · '+coffee.time}));
  async function checkScreen(tab,times,fixed=false){
    await rows(tab).nth(1).waitFor();
    await rows(tab).nth(1).locator('time.tm-tabular-nums').filter({hasText:times[1]}).waitFor();
    assert.deepEqual(await rows(tab).locator('.tm-stop-description strong').allTextContents(),stops.map(s=>s.title));
    assert.deepEqual(await rows(tab).locator('time.tm-tabular-nums').allTextContents(),times);
    if(fixed){
      await coffeeLock(tab,true).waitFor();
    }
    assert.equal(await tab.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
  async function saved(revision,times,fixed=false){
    const data=await read();
    assert.equal(data.trip.id,id);
    assert.equal(data.trip.revision,revision);
    const project=activities=>activities.map(({previousSlot,...stop})=>stop);
    const expected=baseline.activities.map(stop=>{
      const i=stops.findIndex(s=>s.id===stop.id);
      if(i<0)return stop;
      return {...stop,time:times[i],...(fixed && stop.id===coffee.id?{timeLocked:true}:{})};
    });
    assert.deepEqual(project(data.activities),project(expected));
    return data;
  }
  async function verifyMirror(times,fixed=false){
    // Persistence in a fresh document, independent of live synchronization.
    await mirror.bringToFront();
    await mirror.goto(path);
    await checkScreen(mirror,times,fixed);
    await p.bringToFront();
  }
  async function tools(){
    if(!await p.locator('.tm-start-delay').isVisible())await p.locator('.tm-arrange-toggle').click();
    await p.locator('.tm-start-delay').waitFor();
  }
  async function open(input){
    await tools();
    await p.locator('.tm-start-delay').click();
    await form.locator('[name=delayFrom]').selectOption(lake.id);
    await form.locator('input[name=lateMinutes]').fill(String(input.delayMin));
    await form.locator('input[name=delayTravel]').fill(String(input.transferMin));
  }
  const strategies=[
    {value:'absorb',name:'Tận dụng giờ trống',times:delay.expect.useSlack},
    {value:'shift',name:'Dời cả phần sau',times:delay.expect.shiftAll},
  ];
  async function choose({name}){
    const button=form.getByRole('button',{name,exact:true});
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'),'true');
  }
  async function preview(strategy){
    await choose(strategy);
    const lines=form.locator('.tm-delay-preview li');
    await lines.nth(1).waitFor();
    assert.equal(await lines.count(),stops.length);
    for(const [i,stop] of stops.entries()){
      const line=lines.nth(i);
      assert.equal(await line.getAttribute('data-moved'),'true');
      const text=(await line.innerText()).replace(/\s+/g,' ');
      assert.ok(text.includes(stop.title) && text.includes(stop.time+' → '+strategy.times[i]),text);
    }
    assert.match(await primary.innerText(),/Xác nhận.*2/);
    assert.ok(await primary.isEnabled());
  }
  async function cancel(data,count,explicit=false){
    if(explicit)await form.getByRole('button',{name:'Giữ lịch cũ',exact:true}).click();
    else await p.keyboard.press('Escape');
    await form.waitFor({state:'hidden'});
    const fixed=!!data.activities.find(a=>a.id===coffee.id)?.timeLocked;
    await checkScreen(p,before,fixed);
    await verifyMirror(before,fixed);
    const current=await saved(data.trip.revision,before,fixed);
    assert.deepEqual(current.activities,data.activities);
    assert.equal(writes.length,count,'Preview or dismissal sent a schedule mutation');
  }
  async function confirm(button,action,revision){
    const count=writes.length;
    const [response]=await Promise.all([p.waitForResponse(res=>isApply(res.request())),button.click()]);
    assert.equal(response.status(),200);
    assert.equal(writes.length,count+1);
    assert.equal(new URL(response.url()).pathname,trip+'/apply');
    const input=response.request().postDataJSON();
    assert.equal(input.action,action);
    assert.equal(input.baseRevision,revision);
    const receipt=await response.json();
    assert.equal(receipt.status,'confirmed');
    assert.equal(receipt.revision,revision+1);
    assert.equal(receipt.operationId,input.operationId);
    return input;
  }
  p.context().on('request',capture);
  try{
    await mirror.setViewportSize(await p.evaluate(()=>({width:innerWidth,height:innerHeight})));
    await p.bringToFront();
    await p.goto(path);
    await checkScreen(p,before,!!coffee.timeLocked);
    await verifyMirror(before,!!coffee.timeLocked);
    const initial=baseline.trip.revision;
    let revision=initial;
    if(phase!=='locked'){
      const untouched=await totals();
      assert.equal(untouched.started,0);
      await open(delay.input);
      // A deliberate full reentry after leaving a required field. Ordinary
      // keystrokes and switches between preview strategies must count once.
      const minutes=form.locator('input[name=lateMinutes]');
      await minutes.focus();
      await minutes.blur();
      await minutes.fill('');
      await minutes.fill(String(delay.input.delayMin));
      for(const strategy of strategies){
        await preview(strategy);
        await shot(p,tag+'-preview-'+strategy.value);
        await saved(initial,before);
      }
      const inspected=await totals();
      assert.deepEqual([inspected.started,inspected.unfinished,inspected.reentered,inspected.completed],[1,1,1,0]);
      await cancel(baseline,0,true);
      const cancelled=await totals();
      assert.deepEqual([cancelled.started,cancelled.cancelled,cancelled.abandoned,cancelled.cancellationRate],[1,1,0,1]);
      await record({id:'C17',scope:'delay-cancel',width,before:untouched,preview:inspected,cancelled});
      for(const strategy of strategies){
        const count=writes.length;
        const beforeSave=await totals();
        await open(delay.input);
        await preview(strategy);
        await saved(revision,before);
        assert.equal(writes.length,count);
        const input=await confirm(primary,'delay-day',revision);
        assert.deepEqual(input.intent,{first:lake.id,minutes:delay.input.delayMin,travel:[delay.input.transferMin],strategy:strategy.value});
        assert.deepEqual(input.expected,stops.map((s,i)=>({id:s.id,time:strategy.times[i]})));
        await form.waitFor({state:'hidden'});
        const result=await saved(++revision,strategy.times);
        await checkScreen(p,strategy.times);
        const committed=await totals();
        assert.equal(committed.started,beforeSave.started+1);
        assert.equal(committed.completed,beforeSave.completed+1);
        assert.equal(committed.lowEffort,beforeSave.lowEffort+1);
        assert.equal(committed.undone,beforeSave.undone);
        await verifyMirror(strategy.times);
        await shot(p,tag+'-saved-'+strategy.value);
        await confirm(p.locator('.tm-undo-order'),'undo-order',revision);
        await saved(++revision,before);
        await checkScreen(p,before);
        const undone=await totals();
        assert.equal(undone.started,committed.started);
        assert.equal(undone.completed,beforeSave.completed);
        assert.equal(undone.undone,beforeSave.undone+1);
        assert.equal(undone.lowEffort,beforeSave.lowEffort);
        assert.equal(undone.lowEffortRate,0);
        await record({id:'C17',scope:'delay-undo',width,mode:strategy.value,before:beforeSave,committed,undone});
        await verifyMirror(before);
        assert.equal(writes.length,count+2);
        await record({id:'A29',scope:'delay-and-undo',width,mode:strategy.value,
          delayMin:input.intent.minutes,transferMin:input.intent.travel[0],
          saved:stops.map(s=>result.activities.find(a=>a.id===s.id).time),
          revision:result.trip.revision,restoredRevision:revision,writeCount:writes.length-count,secondTabReopened:true});
      }
    }
    if(phase!=='flexible'){
      if(!coffee.timeLocked){
        await tools();
        const lock=await confirm(coffeeLock(p),'set-time-lock',revision);
        assert.equal(lock.stopId,coffee.id);
        assert.equal(lock.locked,true);
        revision++;
      }
      const state=await saved(revision,before,true);
      await checkScreen(p,before,true);
      await verifyMirror(before,true);
      const count=writes.length;
      assert.equal(coffee.time,locked.expect.lockedTime);
      const beforeLocked=await totals();
      await open(locked.input);
      const reports=[];
      for(const strategy of strategies){
        await choose(strategy);
        const message=form.getByRole('alert').filter({hasText:coffee.title});
        await message.waitFor();
        assert.match(await message.innerText(),/cố định|khóa|hẹn/i);
        assert.ok(await primary.isDisabled());
        assert.equal(await form.locator('.tm-delay-preview [data-moved=true]').count(),0);
        const explanation=(await form.innerText()).replace(/\s+/g,' ');
        reports.push({mode:strategy.value,shortage:/thiếu\s+35\s*phút/i.test(explanation),
          maximum:/(?:tối đa|còn|rút xuống|rút ngắn .*?còn)\s+25\s*phút/i.test(explanation)});
        await shot(p,tag+'-locked-'+strategy.value);
        await saved(revision,before,true);
        assert.equal(writes.length-count,locked.expect.writesBeforeChoice);
      }
      await cancel(state,count);
      const dismissed=await totals();
      assert.equal(dismissed.started,beforeLocked.started+1);
      assert.equal(dismissed.abandoned,beforeLocked.abandoned+1);
      assert.equal(dismissed.cancelled,beforeLocked.cancelled);
      assert.equal(dismissed.completed,beforeLocked.completed);
      await record({id:'C17',scope:'delay-dismiss',width,before:beforeLocked,dismissed});
      await record({id:'A29',scope:'locked',width,reports,revision,lockedTime:coffee.time,
        writeCount:writes.length-count,secondTabReopened:true});
      assert.ok(reports.every(r=>r.shortage && r.maximum),'Explain the 35-minute shortfall and the 25-minute maximum in both modes');
    }
    return {revision,writeCount:writes.length};
  }catch(error){
    await shot(p,tag+'-failure').catch(()=>{});
    throw error;
  }finally{
    p.context().off('request',capture);
    await mirror.close();
    await p.bringToFront();
  }
}
