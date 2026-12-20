import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

// Use a disposable profile only. Playwright normally keeps every page focused,
// so a real background-tab transition requires a context without its overrides.
export async function nativeTabs(){
  const root=resolve(tmpdir());
  const dir=await mkdtemp(join(root,'tripmate-tabs-'));
  const proc=spawn(join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'),[
    '--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking',
    '--disable-sync','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'
  ],{windowsHide:true,stdio:'ignore'});
  const ended=once(proc,'exit');
  let browser;
  async function close(){
    try{
      if(browser?.isConnected()){
        const session=await browser.newBrowserCDPSession();
        await session.send('Browser.close').catch(()=>{});
      }
    }finally{
      if(proc.exitCode===null&&proc.signalCode===null){
        if(!browser)proc.kill();
        await Promise.race([ended,delay(4000,null,{ref:false})]);
        if(proc.exitCode===null&&proc.signalCode===null)proc.kill();
      }
      await ended;
      assert.equal(dirname(resolve(dir)),root);
      await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:250});
    }
  }
  try{
    let endpoint;
    // The Edge launcher can exit before its isolated child writes the port.
    for(let i=0;i<100&&!endpoint;i++){
      const lines=await readFile(join(dir,'DevToolsActivePort'),'utf8').catch(()=>'');
      const [port,path]=lines.trim().split(/\r?\n/);
      if(/^\d+$/.test(port)&&/^\/devtools\/browser\/[a-f0-9-]+$/.test(path))endpoint='ws://127.0.0.1:'+port+path;
      else await delay(100);
    }
    assert(endpoint,'No isolated Edge profile');
    browser=await chromium.connectOverCDP(endpoint,{noDefaults:true});
    const context=browser.contexts()[0];
    const page=context.pages()[0]??await context.newPage();
    return {context,page,close};
  }catch(error){await close();throw error}
}

// A second, independently authorized browser changes the itinerary while
// the picker is in the background. Only delay delivery of the real response.
export async function verifyStop({a,b,id,trip,day,prior,hold}){
  await a.call(trip+'/members/'+b.uid,{role:'EDITOR'},'PUT');
  const history=process.argv.includes('--native-history');
  const p=b.page;
  await p.bringToFront();
  const writes=[];
  let lists=0;
  p.on('request',r=>{
    const path=new URL(r.url()).pathname;
    if(path==='/v1/trips'&&r.method()==='GET')lists++;
    if(path.endsWith('/apply'))writes.push(r.method());
  });
  const other=await prepareTabs(p,history);
  await p.goto('http://127.0.0.1:4389/places/hoi-an');
  await p.getByRole('button',{name:'Thêm vào chuyến đi',exact:true}).click();
  const sheet=p.locator('dialog[open]').last();
  const choice=sheet.locator('select');
  const time=sheet.locator('input[type=time]');
  const date=sheet.locator('input[type=date]');
  await choice.selectOption(id);
  await date.fill(day(1));
  await time.fill('18:30');
  assert.equal(lists,1);
  assert.equal(await p.evaluate(()=>document.visibilityState),'visible');
  await p.evaluate(()=>{
    window.transitions=[];
    window.pageEvents=[];
    for(const name of ['pagehide','pageshow'])window.addEventListener(name,e=>{
      window.pageEvents.push([e.type,e.isTrusted,e.persisted,!!document.querySelector('dialog input[type=time]')]);
    });
    document.addEventListener('visibilitychange',e=>{
      window.transitions.push([document.visibilityState,e.isTrusted]);
    });
  });
  for(const revoke of [false,true]){
    if(history)await p.goto('http://localhost:4389/away');
    else{
      await other.bringToFront();
      assert.deepEqual(await p.evaluate(()=>[document.visibilityState,window.transitions]),['hidden',[['hidden',true]]]);
    }
    const exposed=()=>p.evaluate(()=>document.body.textContent.includes('Hội An cùng nhau')||
      !!document.querySelector('dialog input[type=time]'));
    if(!history)assert.equal(await exposed(),prior);
    if(revoke){
      await a.call(trip+'/members/'+b.uid,{role:null},'PUT');
      await b.call(trip,undefined,'GET',404);
    }else{
      const baseRevision=(await a.call(trip)).trip.revision;
      await a.call(trip+'/expenses',{operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),
        baseRevision,originalAmount:49000,currency:'VND',category:'Ăn uống',
        visibility:'private',note:'private-meal',splitWith:[]});
    }
    const gate={path:'/v1/trips',arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
    if(!prior)hold(gate);
    try{
      if(history){
        await p.goBack({waitUntil:'commit'});
        await p.waitForURL('**/places/hoi-an',{waitUntil:'commit'});
        const info=await p.evaluate(()=>({
          events:window.pageEvents?.splice(0),
          reasons:performance.getEntriesByType('navigation')[0]?.notRestoredReasons?.reasons?.map(r=>r.reason),
        }));
        console.log('native history',JSON.stringify(info));
        assert.deepEqual(info.events,[['pagehide',true,true,prior],['pageshow',true,true,prior]]);
      }else await p.bringToFront();
      if(!prior)await Promise.race([gate.arrived.promise,delay(8000,null,{ref:false}).then(()=>{throw Error('No trip recheck')})]);
      await p.waitForTimeout(450);
      const events=await p.evaluate(()=>window.transitions.splice(0));
      assert.deepEqual(events,[['hidden',true],['visible',true]]);
      console.log('native tab',revoke?'removed':'updated',{prior,lists,exposed:await exposed()});
      assert.equal(await exposed(),prior);
      if(revoke)await p.screenshot({path:'.local/launch/v4-native-'+(history?'history-':'stop-')+(prior?'before':'after')+'.png'});
    }finally{gate.resume.resolve()}
    assert.deepEqual(writes,[]);
    if(prior||!revoke){
      assert.equal(await choice.inputValue(),id);
      assert.equal(await date.inputValue(),day(1));
      assert.equal(await time.inputValue(),'18:30');
      if(!prior)await sheet.getByText(/Lịch trình đã thay đổi/).waitFor();
    }else{
      await sheet.locator('a.tm-primary[href="/trips/new"]').waitFor();
      assert.equal(await sheet.locator('[role=alert]').count(),0);
      assert.equal(await choice.count(),0);
      assert.equal(await sheet.locator('button[type=submit]').count(),0);
      assert.equal(await exposed(),false);
    }
  }
  assert.equal(lists,prior?1:3);
  assert.deepEqual(writes,[]);
  assert.equal((await a.call(trip)).activities.length,0);
  console.log('PASS',history?'native history':'native tab switch','expense and access removal',prior?'baseline':'rechecked');
}

async function prepareTabs(p,history){
  // Open both tabs before loading the place. Calling window.open inside
  // the test page itself can suppress its first visibilitychange in Edge.
  await p.goto('about:blank');
  await p.setContent('<a href="about:blank" target="_blank">Open</a>');
  const [other]=await Promise.all([p.waitForEvent('popup'),p.locator('a').click()]);
  await p.bringToFront();
  if(history)await p.route('http://localhost:4389/away',r=>r.fulfill({contentType:'text/html',body:'<title>Away</title>'}));
  return other;
}

export async function verifyFeed({a,b,prior,hold,key,profileTab,exploreTab}){
  const p=b.page;
  const history=process.argv.includes('--native-history');
  const other=await prepareTabs(p,history);
  await b.call('profiles/'+a.handle+'/follow',{enabled:true},'PUT');
  const explore=exploreTab==='explore',place=exploreTab==='place';
  const post=i=>a.call('community',{operationId:key(),body:'Điểm hẹn riêng '+i,kind:'status',
    visibility:'followers',placeIds:place?['hoi-an']:[],guideId:null,mediaIds:[]});
  for(let i=0;i<12;i++)await post(i);
  let reads=0;
  p.on('request',r=>{if(new URL(r.url()).pathname==='/v1/community')reads++});
  await p.goto('http://127.0.0.1:4389'+(explore?'/explore':place?'/places/hoi-an':profileTab?'/u/'+a.handle:'/community?feed=following'));
  const search=p.locator('.tm-explore-search input');
  if(explore){
    await p.locator('.tm-explore-filters').getByRole('button',{name:'Bài viết',exact:true}).click();
    await search.fill('Điểm hẹn');
  }
  const rows=p.locator(exploreTab?'article[data-feed-id]':profileTab?'.tm-profile-grid [data-feed-id]':'.tm-feed [data-feed-id]').filter({hasText:'Điểm hẹn riêng'});
  await rows.nth(11).waitFor();
  await p.waitForLoadState('networkidle');
  const anchor=await rows.nth(profileTab?1:5).evaluate(row=>{
    scrollBy(0,row.getBoundingClientRect().top-95);
    return row.dataset.feedId;
  });
  const top=()=>p.locator('[data-feed-id="'+anchor+'"]').evaluate(row=>row.getBoundingClientRect().top);
  await p.waitForTimeout(300);
  const start=await top();
  assert(Math.abs(start-95)<1,'Anchor '+start);
  await p.evaluate(()=>{
    window.moves=[];
    for(const name of ['visibilitychange','pagehide','pageshow']){
      const target=name==='visibilitychange'?document:window;
      target.addEventListener(name,e=>window.moves.push([e.type,e.isTrusted,e.persisted??document.visibilityState,
        document.body.textContent.includes('Điểm hẹn riêng')]));
    }
  });
  for(const block of [false,true]){
    if(history)await p.goto('http://localhost:4389/away');
    else await other.bringToFront();
    if(block){
      await a.call('profiles/'+b.handle+'/block',{enabled:true},'PUT');
      await b.call('posts/'+anchor,undefined,'GET',404);
    }else await post(12);
    const gate={path:'/v1/community',arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
    if(!prior)hold(gate);
    try{
      if(history)await p.goBack({waitUntil:'commit'});
      else await p.bringToFront();
      if(!prior)await Promise.race([gate.arrived.promise,delay(8000,null,{ref:false}).then(()=>{throw Error('No feed recheck')})]);
      await p.waitForTimeout(350);
      const events=await p.evaluate(()=>window.moves.splice(0));
      console.log('native tab feed',JSON.stringify({history,block,reads,events,rows:await rows.count()}));
      assert.deepEqual(events.map(e=>e.slice(0,3)),history?
        [['pagehide',true,true],['visibilitychange',true,'hidden'],['visibilitychange',true,'visible'],['pageshow',true,true]]:
        [['visibilitychange',true,'hidden'],['visibilitychange',true,'visible']]);
      if(block)await p.screenshot({path:'.local/launch/v4-'+(exploreTab||(profileTab?'profile':'feed'))+'-'+(history?'history':'tab')+'-'+(prior?'before':'after')+'.png'});
      assert.equal(await rows.count(),prior?12:0);
      assert(events.every(e=>e[3]===prior));
    }finally{gate.resume.resolve()}
    if(!block){
      if(!prior)await rows.nth(12).waitFor();
      await p.waitForTimeout(350);
      console.log('native tab drift',Math.abs(await top()-start));
      assert(Math.abs(await top()-start)<1);
    }else if(!prior){
      if(explore)await p.getByText(/Chưa tìm thấy bài viết phù hợp/).waitFor();
      else if(place)await p.waitForLoadState('networkidle');
      else if(profileTab)await p.locator('.tm-profile-content [role=alert]').waitFor();
      else await p.getByText(/Chưa có bài viết từ người bạn theo dõi/).waitFor();
      assert.equal(await rows.count(),0);
    }
  }
  assert.equal(reads,prior?1:3);
  if(explore)assert.equal(await search.inputValue(),'Điểm hẹn');
  if(place&&!prior){
    await p.getByRole('button',{name:'Đánh giá',exact:true}).click();
    const form=p.locator('.tm-review-editor');
    const field=form.locator('textarea');
    await field.fill('Nháp ở phố cổ');
    await form.locator('input[value="4"]').check({force:true});
    const submit=form.locator('.tm-primary');
    assert(await submit.isEnabled());
    if(history)await p.goto('http://localhost:4389/away');
    else await other.bringToFront();
    await b.call('places/hoi-an/review',{stars:3,text:'Đã đăng ở máy khác',baseUpdatedAt:null},'PUT');
    const gate={path:'/v1/places/hoi-an/reviews',arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
    hold(gate);
    try{
      if(history)await p.goBack({waitUntil:'commit'});
      else await p.bringToFront();
      await Promise.race([gate.arrived.promise,delay(8000,null,{ref:false}).then(()=>{throw Error('No review recheck')})]);
      assert(await submit.isDisabled());
      assert.equal(await field.inputValue(),'Nháp ở phố cổ');
    }finally{gate.resume.resolve()}
    await form.locator('.tm-review-conflict').getByText('Đã đăng ở máy khác').waitFor();
    assert(await submit.isDisabled());
    assert.equal(await field.inputValue(),'Nháp ở phố cổ');
    assert.equal(await form.locator('input:checked').inputValue(),'4');
    await form.getByRole('button',{name:'Sửa tiếp bản nháp'}).click();
    assert(await submit.isEnabled());
    assert.equal((await b.call('places/hoi-an/reviews')).ownReview.text,'Đã đăng ở máy khác');
    console.log('PASS review draft, conflict and explicit recovery without resubmit');
  }
  if(profileTab&&!prior){
    await p.goto('http://127.0.0.1:4389/u/'+b.handle);
    await p.getByRole('button',{name:'Chỉnh sửa hồ sơ',exact:true}).click();
    const bio=p.locator('dialog textarea[name=bio]');
    await bio.fill('Đang viết về chuyến đi');
    await p.waitForLoadState('networkidle');
    await bio.evaluate(el=>{window.initialEditor=el});
    if(history){
      await p.goto('http://localhost:4389/away');
      await p.goBack({waitUntil:'commit'});
    }else{
      await other.bringToFront();
      assert.equal(await p.evaluate(()=>document.hidden),true);
      await p.bringToFront();
    }
    await p.waitForLoadState('networkidle');
    assert(await bio.evaluate(el=>el===window.initialEditor));
    assert.equal(await bio.inputValue(),'Đang viết về chuyến đi');
    console.log('PASS owner bio draft retained');
  }
  console.log('PASS native feed and block',prior?'baseline':'rechecked');
}

export async function verifyBoard({a,b,id,hold}){
  const p=b.page;
  const other=await prepareTabs(p,false);
  const chat='inbox/'+(await a.call('inbox',{tripId:id})).id;
  await a.call(chat+'/members/'+b.handle,{enabled:true},'PUT');
  const path='/v1/'+chat;
  const writes=[];
  let reads=0;
  p.on('request',req=>{
    if(new URL(req.url()).pathname===path)reads++;
    if(req.method()==='POST'&&new URL(req.url()).pathname==='/v1/community')writes.push(req.method());
  });
  await p.goto('http://127.0.0.1:4389/community?groupId='+chat.slice(6));
  await p.getByRole('button',{name:'Chia sẻ với nhóm'}).click();
  const dialog=p.locator('.tm-dialog-composer');
  const draft=dialog.locator('textarea').first();
  await draft.fill('Đường đến bến thuyền');
  await dialog.getByRole('button',{name:'Ảnh',exact:true}).click();
  const picker=await dialog.locator('input[type=file]').first().elementHandle();
  const submit=dialog.locator('[type=submit]');
  await p.waitForLoadState('networkidle');
  for(const revoke of [false,true]){
    await other.bringToFront();
    if(revoke)await a.call(chat+'/members/'+b.handle,{enabled:false},'PUT');
    const gate={path:'/v1/community',arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
    if(!revoke)hold(gate);
    try{
      await p.bringToFront();
      if(revoke){
        await p.getByText('Nhóm này không còn khả dụng.').waitFor();
        assert.equal(await dialog.count(),0);
        break;
      }
      await Promise.race([gate.arrived.promise,delay(8000,null,{ref:false}).then(()=>{throw Error('No board recheck')})]);
      console.log('native tab picker',await picker.evaluate(el=>el.isConnected),reads);
      assert(await picker.evaluate(el=>el.isConnected));
      await picker.setInputFiles('apps/web/public/assets/catalog/hoi-an.webp');
      await dialog.locator('figure img').first().waitFor();
      assert.equal(await draft.inputValue(),'Đường đến bến thuyền');
      assert(await submit.isDisabled());
      assert(!await dialog.innerText().then(s=>s.includes('Hội An cùng nhau')));
    }finally{gate.resume.resolve()}
    await dialog.locator('[type=submit]:enabled').waitFor();
    await dialog.getByText('Nhóm Hội An cùng nhau',{exact:true}).first().waitFor();
    assert.equal(reads,2);
  }
  assert.deepEqual(writes,[]);
  console.log('PASS board draft, one thread request per visit and revoked membership');
}

export async function verifySaved({a,b,prior,hold,key}){
  const p=b.page;
  const history=process.argv.includes('--native-history');
  const other=await prepareTabs(p,history);
  await b.call('profiles/'+a.handle+'/follow',{enabled:true},'PUT');
  for(let i=0;i<22;i++){
    const {id}=await a.call('community',{operationId:key(),body:'Điểm hẹn riêng '+i,kind:'status',
      visibility:'followers',placeIds:[],guideId:null,mediaIds:[]});
    await b.call('saved/post/'+id,{enabled:true},'PUT');
  }
  const reads=[];
  p.on('request',req=>{
    const url=new URL(req.url());
    if(url.pathname==='/v1/saved')reads.push(url.searchParams.has('cursor')?'more':url.searchParams.get('restore')||'first');
  });
  await p.goto('http://127.0.0.1:4389/saved');
  const cards=p.locator('.tm-library-item a.tm-saved-image-card');
  const query=p.locator('.tm-library-tools input');
  await cards.nth(19).waitFor();
  const chip=p.locator('.tm-library-tools').getByRole('button',{name:'Bài viết',exact:true});
  await chip.click();
  await query.fill('Điểm hẹn');
  await p.getByRole('button',{name:'Tải thêm',exact:true}).click();
  await cards.nth(21).waitFor();
  await p.waitForLoadState('networkidle');
  await p.evaluate(()=>{window.scrollTo(0,document.body.scrollHeight);window.moves=[];
    for(const name of ['visibilitychange','pagehide','pageshow']){
      const target=name==='visibilitychange'?document:window;
      target.addEventListener(name,e=>window.moves.push([e.type,e.isTrusted,e.persisted??document.visibilityState,
        document.body.textContent.includes('Điểm hẹn riêng')]));
    }
  });
  const start=await p.evaluate(()=>scrollY);
  assert(start>400);
  for(const block of [false,true]){
    if(history)await p.goto('http://localhost:4389/away');
    else await other.bringToFront();
    if(block){
      await a.call('profiles/'+b.handle+'/block',{enabled:true},'PUT');
      const list=await b.call('saved?restore=1');
      assert.equal(list.items.length,22);
      assert(list.items.every(item=>!item.available&&!item.title));
    }
    const gate={path:'/v1/saved',arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
    if(!prior)hold(gate);
    try{
      if(history)await p.goBack({waitUntil:'commit'});
      else await p.bringToFront();
      if(!prior)await Promise.race([gate.arrived.promise,delay(8000,null,{ref:false}).then(()=>{throw Error('No saved recheck')})]);
      await p.waitForTimeout(350);
      const events=await p.evaluate(()=>window.moves.splice(0));
      console.log('native tab saved',JSON.stringify({history,block,reads,events,rows:await cards.count()}));
      assert.deepEqual(events.map(e=>e.slice(0,3)),history?
        [['pagehide',true,true],['visibilitychange',true,'hidden'],['visibilitychange',true,'visible'],['pageshow',true,true]]:
        [['visibilitychange',true,'hidden'],['visibilitychange',true,'visible']]);
      if(block)await p.screenshot({path:'.local/launch/v4-saved-'+(history?'history':'tab')+'-'+(prior?'before':'after')+'.png'});
      assert.equal(await cards.count(),prior?22:0);
      assert(events.every(e=>e[3]===prior));
    }finally{gate.resume.resolve()}
    if(!block){
      await cards.nth(21).waitFor();
      await p.waitForTimeout(350);
      const drift=Math.abs(await p.evaluate(()=>scrollY)-start);
      console.log('native tab saved drift',drift);
      assert(drift<1);
    }else if(!prior){
      await p.getByText(/Không có mục phù hợp/).waitFor();
      assert.equal(await cards.count(),0);
    }
    assert.equal(await query.inputValue(),'Điểm hẹn');
    assert.equal(await chip.getAttribute('aria-pressed'),'true');
  }
  assert.deepEqual(reads,prior?['first','more']:['first','more','1','1']);
  console.log('PASS saved access and filter',prior?'baseline':'rechecked');
}

export async function verifyGuide({a,b,prior,hold,key,day,shareTab,tripId}){
  const p=b.page;
  const history=process.argv.includes('--native-history');
  const other=await prepareTabs(p,history);
  const title='Đêm phố Hội';
  const publish=guideId=>a.call('guides',{operationId:key(),guideId,title:guideId?'Bình minh phố Hội':title,
    destination:'Hội An',summary:'Dạo phố ven sông',tips:'Đi bộ trước bữa tối',
    itinerary:[{label:'Ngày một',placeIds:['hoi-an']}],visibility:'members'});
  const {id}=await publish();
  const path='guides/'+id;
  const versions=[];
  let copies=0;
  p.on('request',req=>{
    const url=new URL(req.url());
    if(url.pathname==='/v1/'+path)versions.push(url.searchParams.get('version'));
    if(url.pathname==='/v1/trips/copy')copies++;
  });
  if(shareTab){
    const team='inbox/'+(await a.call('inbox',{tripId})).id;
    await a.call(team+'/members/'+b.handle,{enabled:true},'PUT');
    await p.goto('http://127.0.0.1:4389/'+path);
    await p.locator('.tm-send-discovery').click();
    const dialog=p.locator('.tm-discovery-share');
    const note=dialog.locator('textarea');
    const group=dialog.locator('.tm-discovery-recipient').filter({hasText:'Hội An cùng nhau'});
    let sent=0;
    p.on('request',req=>{if(req.method()==='POST'&&req.url().endsWith('/messages'))sent++});
    await group.click();
    await note.fill('Cả nhóm xem thử nhé');
    await p.waitForLoadState('networkidle');
    for(const removed of [false,true]){
      await other.bringToFront();
      if(removed)await a.call(team+'/members/'+b.handle,{enabled:false},'PUT');
      const gate={path:'/v1/inbox',arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
      if(!prior)hold(gate);
      try{
        await p.bringToFront();
        if(!prior)await Promise.race([gate.arrived.promise,delay(8000,null,{ref:false}).then(()=>{throw Error('No recipient recheck')})]);
        await p.waitForTimeout(350);
        assert.equal(await group.count(),prior?1:0);
        assert.equal(await dialog.locator('[type=submit]:enabled').count(),prior?1:0);
        if(removed)await p.screenshot({path:'.local/launch/v4-share-tab-'+(prior?'before':'after')+'.png'});
      }finally{gate.resume.resolve()}
      await p.waitForLoadState('networkidle');
      await note.waitFor();
      assert.equal(await note.inputValue(),'Cả nhóm xem thử nhé');
      if(!removed||prior){
        assert.equal(await group.getAttribute('aria-pressed'),'true');
        assert(await dialog.locator('[type=submit]').isEnabled());
      }else{
        assert.equal(await group.count(),0);
        assert.equal(await dialog.locator('[type=submit]:enabled').count(),0);
      }
      console.log('native tab share',JSON.stringify({removed,prior,sent,versions}));
    }
    assert.equal(sent,0);
    console.log('PASS sharing draft after membership change',prior?'baseline':'rechecked');
    return;
  }
  await p.goto('http://127.0.0.1:4389/'+path);
  await p.getByRole('button',{name:'Tạo chuyến riêng',exact:true}).click();
  const date=p.locator('dialog input[name=startDate]');
  await date.fill(day(7));
  await p.waitForLoadState('networkidle');
  await p.evaluate(title=>{
    window.eventsSeen=[];
    for(const name of ['visibilitychange','pagehide','pageshow']){
      const target=name==='visibilitychange'?document:window;
      target.addEventListener(name,e=>window.eventsSeen.push([e.type,e.isTrusted,e.persisted??document.visibilityState,
        document.body.textContent.includes(title),!!document.querySelector('dialog input[name=startDate]')]));
    }
  },title);
  for(const revoke of [false,true]){
    if(history)await p.goto('http://localhost:4389/away');
    else await other.bringToFront();
    if(revoke){
      await a.call(path,undefined,'DELETE');
      await b.call(path+'?version=1',undefined,'GET',404);
    }else{
      await publish(id);
      assert.equal((await b.call(path)).version,2);
    }
    const gate={path:'/v1/'+path,arrived:Promise.withResolvers(),resume:Promise.withResolvers()};
    if(!prior)hold(gate);
    try{
      if(history)await p.goBack({waitUntil:'commit'});
      else await p.bringToFront();
      if(!prior)await Promise.race([gate.arrived.promise,delay(8000,null,{ref:false}).then(()=>{throw Error('No guide recheck')})]);
      await p.waitForTimeout(350);
      const events=await p.evaluate(()=>window.eventsSeen.splice(0));
      console.log('native tab guide',JSON.stringify({history,revoke,versions,events,copies}));
      assert.deepEqual(events.map(e=>e.slice(0,3)),history?
        [['pagehide',true,true],['visibilitychange',true,'hidden'],['visibilitychange',true,'visible'],['pageshow',true,true]]:
        [['visibilitychange',true,'hidden'],['visibilitychange',true,'visible']]);
      if(revoke)await p.screenshot({path:'.local/launch/v4-guide-'+(history?'history':'tab')+'-'+(prior?'before':'after')+'.png'});
      assert(events.every(e=>e[3]===prior&&e[4]===prior));
      assert.equal(await date.count(),prior?1:0);
    }finally{gate.resume.resolve()}
    if(!revoke||prior){
      await date.waitFor();
      assert.equal(await date.inputValue(),day(7));
      assert.equal(await p.locator('.tm-guide-story h1').innerText(),title);
      assert.match(await p.locator('dialog strong').innerText(),/Bản 1/);
    }else{
      await p.locator('.tm-guide-story [role=alert]').waitFor();
      assert.equal(await p.locator('dialog,.tm-guide-lead').count(),0);
      assert(!(await p.locator('body').innerText()).includes(title));
    }
  }
  assert.deepEqual(versions,prior?[null]:[null,'1','1']);
  assert.equal(copies,0);
  console.log('PASS guide version, date and withdrawal',prior?'baseline':'rechecked');
}
