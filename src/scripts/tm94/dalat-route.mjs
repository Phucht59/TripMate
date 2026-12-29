import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {call} from '../m6-pilot.mjs';
import {newPlan,ownerOf} from './trip-fixture.mjs';

// Real planner, trip API and emulator writes. Only the routing service is
// replaced. Never send the synthetic locations to an external routing service.
export async function checkRoute({p,record,shot,baseURL},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert.equal(new URL(p.url()).origin,baseURL);
  const fixture=JSON.parse(await readFile(new URL('./fixtures/companion.json',import.meta.url),'utf8'));
  const {start,end,day1:[lake,coffee],routeSnapshot:sample}=fixture.trip;
  assert.equal(sample.isLive,false);
  const ticket=fixture.cases.find(item=>item.id==='locked').expect;
  const stops=[lake,coffee,{id:'garden',time:'10:30',title:'Vườn hoa'},
    {id:'station',time:'11:45',title:'Ga Đà Lạt'},{id:'inn',time:'13:00',title:'Về khách sạn'}];
  const coords=[[11.94,108.441],[11.941,108.44],[11.942,108.443],[11.943,108.445],[11.944,108.447]];
  const modeInfo={
    auto:{label:'Ô tô',meters:sample.meters,minutes:sample.estimatedMin,offsets:sample.offsetMeters},
    pedestrian:{label:'Đi bộ',meters:920,minutes:13,offsets:[34,7]},
    motorcycle:{label:'Xe máy',meters:1280,minutes:4,offsets:[96,100]},
  };
  const calls=[],writes=[];
  let source='modes';
  const endpoint='https://valhalla1.openstreetmap.de/**';
  const index=point=>coords.findIndex(([lat,lon])=>Math.abs(point.lat-lat)<1e-6 && Math.abs(point.lon-lon)<1e-6);
  // 0-2-1-3-4 would be quicker but crosses the locked second stop.
  // The best feasible order is 0-1-3-2-4. Keep matrix and road costs identical.
  const cost=(a,b)=>a===b?0:['02','21'].includes(''+a+b)?30:['13','32','24'].includes(''+a+b)?120:300;
  const mock=async r=>{
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
    const body=JSON.parse(new URL(r.request().url()).searchParams.get('json'));
    const mode=modeInfo[body.costing];
    if(body.sources){
      calls.push({source,kind:'matrix',size:body.sources.length});
      if(source==='matrixDown')return r.fulfill({status:503,headers,body:''});
      return r.fulfill({headers,json:{sources_to_targets:body.sources.map(a=>body.targets.map(b=>({time:cost(index(a),index(b))})))}});
    }
    const edge=body.locations.map(index);
    calls.push({source,kind:'road',mode:body.costing,edge});
    const duration=source==='invalid'?-1:source==='many' || source==='matrixDown'?cost(...edge):mode.minutes*60;
    return r.fulfill({headers,json:{code:'Ok',routes:[{duration,distance:mode.meters,
      geometry:{coordinates:body.locations.map(point=>[point.lon,point.lat])}}],
      waypoints:mode.offsets.map(distance=>({distance}))}});
  };
  const watch=req=>{
    if(req.method()==='POST' && /^\/v1\/trips\/[^/]+\/apply$/.test(new URL(req.url()).pathname))
      writes.push(req.postDataJSON().action);
  };
  const button=(node,name)=>node.getByRole('button',{name,exact:true});
  const dialog=p.locator('.tm-optimize');
  const accept=button(dialog,'Áp dụng lịch');
  const noApply=async()=>assert.equal(await accept.count(),0);
  const open=async()=>{
    await p.locator('.tm-itinerary-tools').waitFor();
    if(!await p.locator('.tm-itinerary-actions').isVisible())await p.locator('.tm-arrange-toggle').click();
    await button(p,'Tối ưu tuyến').click();
    await dialog.waitFor();
  };
  const close=async()=>{
    await button(dialog.locator('.tm-dialog-footer'),'Đóng').click();
    await dialog.waitFor({state:'hidden'});
  };
  const capture=async name=>{
    const overflow=await p.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,
      ...Array.from(document.querySelectorAll('.tm-optimize,.tm-road-info>div,.tm-activity-note'),el=>el.scrollWidth-el.clientWidth)));
    await shot(p,'dalat-route-'+name+'-'+width);
    if(width===390 && name==='unavailable'){
      const box=await dialog.boundingBox();
      assert(box && Math.abs(box.x)<1 && Math.abs(box.width-width)<1,'Sheet must cover the mobile viewport width');
    }
    assert(overflow<=1,'horizontal overflow in '+name+' ('+overflow+' px)');
  };
  await p.bringToFront();
  const owner=await ownerOf(p);
  const make=async(title,count,missing=-1,locks=[])=>{
    const visit=await newPlan(owner,{title,startDate:start,endDate:end});
    for(let i=0;i<count;i++){
      const {time,title,id}=stops[i];
      await visit.add({title,time,date:start,visit:{minutes:60},
        ...(i===missing?{}:{location:title,coordinates:coords[i]})},i===missing?'Gặp ở lối vào':'',id);
    }
    for(const stopId of locks)await visit.apply({action:'set-time-lock',stopId,locked:true});
    return {...visit,path:visit.trip.slice(3)+'/planner?day='+start};
  };
  const snapshot=async visit=>{
    const {trip,activities}=await visit.read();
    return {revision:trip.revision,activities};
  };
  const checks={
    async A26(){
      source='modes';
      const visit=await make('Phương tiện đến quán',2);
      const before=await snapshot(visit),initial=writes.length;
      await p.goto(visit.path);
      if(width<1024)await button(p,'Xem bản đồ').click();
      const info=p.locator('.tm-road-info');
      const summary=info.locator('summary');
      const modes=['auto','pedestrian','motorcycle','auto'];
      for(const [i,mode] of modes.entries()){
        const {label,meters,minutes,offsets}=modeInfo[mode];
        await summary.waitFor();
        if(!await info.evaluate(el=>el.open))await summary.click();
        if(i){
          const [reply]=await Promise.all([
            p.waitForResponse(r=>r.url()===baseURL+visit.trip+'/apply' && r.request().method()==='POST'),
            button(info,label).click(),
          ]);
          assert.equal(reply.status(),200);
          assert.deepEqual(reply.request().postDataJSON().arrival,{from:lake.id,mode});
        }
        const leg=info.locator('article[data-mode="'+mode+'"]');
        await leg.waitFor({state:'attached'});
        if(!await info.evaluate(el=>el.open))await summary.click();
        const offsetText='Điểm đi '+offsets[0]+' m · Điểm đến '+offsets[1]+' m';
        await leg.locator('small').filter({hasText:offsetText}).waitFor({timeout:20000});
        const advice=leg.locator('small strong');
        if(mode==='auto')assert.equal(await advice.innerText(),'Kiểm tra lại ghim ở điểm đi.');
        if(mode==='motorcycle')assert.equal(await advice.innerText(),'Kiểm tra lại ghim ở điểm đến.');
        if(mode==='pedestrian')assert.equal(await advice.count(),0);
        assert.equal(await button(leg,label).getAttribute('aria-pressed'),'true');
        const distance=meters>=1000?(meters/1000).toLocaleString('vi-VN',{maximumFractionDigits:1})+' km':meters+' m';
        const estimate=distance+' · ≈ '+minutes+' phút';
        assert((await leg.innerText()).includes(estimate));
        assert((await summary.innerText()).includes(estimate));
        await p.locator('.tm-plan-step .tm-transfer').filter({hasText:label+' · '+estimate}).waitFor({state:'attached'});
        assert((await info.innerText()).includes('Thời gian ước tính chưa gồm dừng nghỉ và giao thông hiện tại.'));
        await p.locator('.tm-atlas .tm-road-credit a').filter({hasText:'Valhalla'}).waitFor({state:'attached'});
        const route=calls.find(c=>c.source===source && c.mode===mode);
        assert.deepEqual(route?.edge,[0,1]);
        const saved=await snapshot(visit);
        assert.equal(saved.revision,before.revision+i);
        if(i)assert.deepEqual(saved.activities.find(a=>a.id===coffee.id).arrival,{from:lake.id,mode});
        assert.deepEqual(saved.activities.map(({arrival,...rest})=>rest),before.activities.map(({arrival,...rest})=>rest));
        if(i===0 || i===2)await capture(mode);
      }
      assert.deepEqual(writes.slice(initial),['set-transport','set-transport','set-transport']);
      await record({id:'A26',width,source:'fixture',live:false,modes,offsets:sample.offsetMeters,disclaimer:true});
    },
    async A27(){
      source='missing';
      const visit=await make('Sửa ghim giữa hai điểm',3,1);
      const before=await snapshot(visit),initial=writes.length;
      const notes=async()=> (await call(owner,visit.trip+'/private')).stopNotes;
      const savedNotes=await notes();
      assert.equal(savedNotes[coffee.id],'Gặp ở lối vào');
      await p.goto(visit.path);
      await open();
      const missing=dialog.locator('.tm-pin-fixes');
      await missing.waitFor();
      assert.equal(await missing.locator('small').innerText(),stops.slice(0,3).map(s=>s.title).join(' → '));
      await noApply();
      await capture('missing');
      await button(missing,'Sửa ghim').click();
      const form=p.locator('.tm-activity-note');
      await form.waitFor();
      assert.equal(await form.locator('.tm-writing-title input').inputValue(),coffee.title);
      await form.getByPlaceholder('Tên hoặc địa chỉ').fill(coords[1].join(', '));
      await form.locator('.tm-pin-confirmed').waitFor();
      await capture('cancel-pin');
      if(width>=1200)await button(p,'Đóng chi tiết').click();
      else await p.keyboard.press('Escape');
      await form.waitFor({state:'detached'});
      await p.reload();
      await open();
      await missing.waitFor();
      await close();
      assert.deepEqual(await snapshot(visit),before);
      assert.deepEqual(await notes(),savedNotes);
      assert.equal(writes.length,initial);
      assert(!calls.some(c=>c.source==='missing' && c.edge?.join()==='0,2'),'route bridged missing stop');
      await record({id:'A27',width,missing:coffee.id,neighbours:[lake.id,stops[2].id],cancelReload:true,notesIntact:true,writes:0});
    },
    async A28(){
      source='invalid';
      const pair=await make('Hai giờ hẹn cố định',2,-1,[lake.id,coffee.id]);
      const initial=writes.length,before=await snapshot(pair);
      await p.goto(pair.path);
      await open();
      const fault=dialog.locator('.tm-route-estimate');
      await fault.waitFor({timeout:22000});
      assert((await fault.innerText()).includes(lake.title+' → '+coffee.title));
      assert(calls.some(c=>c.source==='invalid' && c.edge?.join()==='0,1'));
      await noApply();
      await capture('unavailable');
      const minutes=fault.locator('input');
      assert.equal(await minutes.inputValue(),'');
      assert.equal(await minutes.getAttribute('placeholder'),'—');
      await minutes.fill('1441');
      assert(await button(dialog,'Xem trước').isDisabled());
      assert.equal(await minutes.getAttribute('aria-invalid'),'true');
      await minutes.clear();
      assert(await button(dialog,'Thử lại').isVisible());
      // An explicitly entered 16 min exceeds the 15 min available before the fixed ticket.
      await fault.locator('input').fill('16');
      assert.equal(await button(dialog,'Thử lại').count(),0);
      assert(await minutes.evaluate(input=>getComputedStyle(input).outlineStyle==='none' &&
        getComputedStyle(input.parentElement).outlineStyle==='solid'));
      await capture('manual-preview');
      if(width===390)await button(dialog,'Xem trước').click();
      else await minutes.press('Enter');
      await dialog.locator('.tm-order-gain[data-conflict=true]').filter({hasText:coffee.title}).waitFor();
      await noApply();
      await close();
      assert.deepEqual(await snapshot(pair),before);
      source='pair';
      await p.reload();
      await open();
      const unchanged=dialog.locator('.tm-order-gain');
      await unchanged.filter({hasText:'Giữ lịch hiện tại'}).waitFor();
      assert((await unchanged.innerText()).includes('Không thể đảo hai điểm vì cả hai giờ hẹn đã khóa.'));
      assert((await unchanged.innerText()).includes('Di chuyển · ≈ '+sample.estimatedMin+' phút'));
      await noApply();
      assert.equal(await dialog.locator('.tm-locks input:checked:disabled').count(),2);
      await capture('fixed-pair');
      await close();
      assert.deepEqual(await snapshot(pair),before);
      source='many';
      const many=await make('Giờ hẹn giữ nguyên',5,-1,[coffee.id]);
      const original=await snapshot(many);
      await p.goto(many.path);
      await open();
      const rows=dialog.locator('ol li');
      // The emulator may use a frozen date. Allow for the routing client's request budget.
      await rows.nth(4).waitFor({timeout:65000});
      assert(calls.some(c=>c.source==='many' && c.kind==='matrix' && c.size===5));
      assert.deepEqual(await rows.locator('div:first-of-type strong').allTextContents(),[0,1,3,2,4].map(i=>stops[i].title));
      assert((await rows.nth(1).innerText()).includes(ticket.lockedTime+'–10:15'));
      assert.equal(await dialog.locator('.tm-locks input:checked:disabled').count(),1);
      await accept.waitFor();
      await capture('ticket');
      await close();
      assert.deepEqual(await snapshot(many),original);
      source='matrixDown';
      await p.reload();
      await open();
      await dialog.locator('.tm-route-manual').filter({hasText:'Chưa so sánh được tuyến khác'}).waitFor({timeout:32000});
      assert(calls.some(c=>c.source==='matrixDown' && c.kind==='matrix'));
      await noApply();
      await capture('matrix-down');
      await close();
      assert.deepEqual(await snapshot(many),original);
      assert.equal(writes.length-initial,ticket.writesBeforeChoice);
      await record({id:'A28',width,source:'fixture',live:false,invalidRoadRejected:true,manualConflictBlocked:true,
        twoFixed:true,multiStopCount:5,lockedTime:ticket.lockedTime,matrixUnavailable:true,writes:0});
    },
  };
  const failures=[];
  await p.route(endpoint,mock);
  p.on('request',watch);
  try{
    for(const [id,run] of Object.entries(checks)){
      try{await run()}
      catch(error){
        await record({id,width,status:'FAIL',error:error.name,
          location:error.stack?.split('\n').find(line=>line.includes('dalat-route.mjs:'))?.trim()});
        await shot(p,'dalat-route-failure-'+id+'-'+width).catch(()=>{});
        failures.push(error);
      }
    }
  }finally{
    p.off('request',watch);
    // Discard the page's route queue before releasing its external-service stub.
    try{await p.goto('/trips')}finally{await p.unroute(endpoint,mock)}
  }
  if(failures.length)throw failures[0];
}
