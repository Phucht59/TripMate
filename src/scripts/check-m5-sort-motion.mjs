// Playback against disposable trips. No IDs, credentials or request bodies in evidence.
import {chromium,firefox,webkit} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const engines=[['edge',chromium,{channel:'msedge'}],['chrome',chromium,{channel:'chrome'}],['firefox',firefox,{}],['webkit',webkit,{}]];
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
const button=(p,name)=>p.getByRole('button',{name,exact:true}).first();
const focus=l=>l.evaluate(el=>document.activeElement===el);
const leaving=new WeakSet();
async function navigate(p,url){
  await p.waitForTimeout(400);
  leaving.add(p);
  try{if(url)await p.goto(url);else await p.reload();}
  finally{leaving.delete(p);}
}
const names=['Đi bộ quanh hồ','Hẹn nhau ăn sáng','Thăm ga Đà Lạt','Cà phê cùng bạn'];
async function verify(p,f,row,out){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');await p.locator('[name=email]').fill(f.accounts[0]);await p.locator('[name=password]').fill(f.password);
  await button(p,'Đăng nhập').click();
  const headers={authorization:(await auth).headers().authorization};
  const call=async(url,data)=>{
    const r=await p.request.fetch(url,{method:data?'POST':'GET',headers,data});
    assert.equal(r.status(),200);
    return r.json();
  };
  const startDate='2026-12-26';
  const {id}=await call('/v1/trips',{operationId:key(),savedPlaceIds:[],startDate,endDate:'2026-12-27',
    timezone:'Asia/Ho_Chi_Minh',title:'Đà Lạt cùng bạn',destination:'Đà Lạt'});
  const trip='/v1/trips/'+id,write=trip+'/apply';
  const read=()=>call(trip);
  for(const [i,title] of names.entries())await call(write,{operationId:key(),baseRevision:(await read()).trip.revision,
    action:'save-stop',privateNote:'',stopId:'walk'+i,fields:{date:startDate,dayIndex:null,time:['07:00','08:30','10:00','14:30'][i],title,sharedNote:'',placeId:null}});
  const before=await read();
  await navigate(p,'/trips/'+id+'/planner');await p.locator('.tm-plan-step').first().waitFor();
  const modal=p.locator('.tm-day-order'),rows=modal.locator('li');
  const open=async()=>{
    await p.getByLabel('Quản lý chuyến đi',{exact:true}).first().click();
    await button(p,'Đổi thứ tự').click();await modal.waitFor();await p.waitForTimeout(330);
  };
  const first=async()=>rows.first().locator('strong').innerText();
  let requests=0;
  p.on('request',r=>{if(r.url().endsWith(write)&&r.method()==='POST')requests++;});
  // Move focus to the destructive action but never activate it. Escape
  // should only dismiss the menu and must not create a write.
  row.manage=[];
  const trigger=p.getByLabel('Quản lý chuyến đi',{exact:true}).first();
  const panel=p.locator('.tm-plan-toolbar details[open] .tm-action-menu-panel');
  const measure=()=>panel.evaluate(n=>{
    const focused=document.activeElement;
    const a=n.getBoundingClientRect(),r=focused.getBoundingClientRect();
    return {label:focused.textContent,outline:getComputedStyle(focused).outlineStyle,
      room:Math.floor(Math.min(r.top-a.top,a.bottom-r.bottom,r.left-a.left,a.right-r.right)),
      hit:focused.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
      height:r.height,overflow:Math.ceil(Math.max(0,-a.top,-a.left,a.bottom-innerHeight,a.right-innerWidth))};
  });
  row.frames=[];
  for(const reduced of [false,true]){
    const width=reduced?350:1440;
    await p.setViewportSize({width,height:reduced?740:900});
    await p.emulateMedia({colorScheme:reduced?'dark':'light',reducedMotion:reduced?'reduce':'no-preference'});
    await trigger.scrollIntoViewIfNeeded();
    await trigger.focus();
    await p.keyboard.press('Enter');
    await panel.waitFor();
    await p.waitForTimeout(330);
    await p.keyboard.press('End');
    await p.waitForTimeout(160);
    const end=await measure();
    if(row.engine==='edge')await p.screenshot({path:out+'manage-'+width+'.png'});
    await p.keyboard.press('Home');
    await p.waitForTimeout(160);
    const home=await measure();
    await p.keyboard.press('Escape');
    await p.waitForTimeout(210);
    row.manage.push({width,end,home,restored:await focus(trigger)&&!await panel.count(),writes:requests});
    await open();
    const down=button(p,'Đưa xuống · '+names[0]),up=button(p,'Đưa lên · '+names[0]);
    const pos=await down.boundingBox();
    await down.focus();
    await p.keyboard.press('Enter');
    const downFocused=await focus(down);
    const times=await rows.evaluateAll(elements=>elements.flatMap(el=>el.getAnimations().map(a=>a.effect.getTiming().duration)));
    await p.waitForTimeout(250);
    assert.equal(await first(),names[1]);
    const rendered=await down.boundingBox();
    const inside=await down.evaluate(el=>{
      const body=el.closest('.tm-dialog-body').getBoundingClientRect(),btn=el.getBoundingClientRect();
      return btn.top>=body.top-1&&btn.bottom<=body.bottom+1;
    });
    await up.focus();await p.keyboard.press('Space');await p.waitForTimeout(240);
    const upFocused=await focus(up);
    assert.equal(await first(),names[0]);
    row.frames.push({width,reduced,times,downFocused,upFocused,inside,shift:Math.round(rendered.y-pos.y)});
    if(row.engine==='edge')await p.screenshot({path:out+'return-'+width+'.png'});
    assert(await button(modal,'Áp dụng').isDisabled());
    // Reverse before the first animation settles, then press the disabled arrow.
    await down.focus();await p.keyboard.press('Enter');await up.focus();await p.keyboard.press('Space');await p.keyboard.press('Space');
    await p.waitForTimeout(240);
    assert.equal(await first(),names[0]);assert(await focus(up));
    assert(await button(modal,'Áp dụng').isDisabled());
    await button(modal,'Hủy').click();
    await modal.waitFor({state:'detached'});
    assert.deepEqual(await read(),before);assert.equal(requests,0);
  }
  await p.setViewportSize({width:1280,height:840});await p.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
  await open();
  const grip=rows.first().locator('.tm-grip');
  const from=await grip.boundingBox(),to=await rows.nth(2).boundingBox();
  const drag=async()=>{
    await p.mouse.move(from.x+20,from.y+20);await p.mouse.down();
    await p.mouse.move(to.x+30,to.y+to.height/2,{steps:8});
  };
  await drag();await p.mouse.move(1,1);await p.mouse.up();
  assert.equal(await first(),names[0]);assert(await button(modal,'Áp dụng').isDisabled());
  await drag();await p.mouse.up();await p.waitForTimeout(300);
  assert.equal(await first(),names[1]);assert.deepEqual(await read(),before);
  const release=Promise.withResolvers(),held=Promise.withResolvers();
  let operation;
  await p.route('**'+write,async route=>{
    operation=route.request().postDataJSON().operationId;
    const reply=await route.fetch();
    held.resolve(reply.status());
    await release.promise;
    await route.abort();
  },{times:1});
  const confirm=modal.locator('footer .tm-primary');
  await confirm.click();
  const timeout=setTimeout(()=>held.reject(Error('missing write')),10000);
  try{
    assert.equal(await held.promise,200);
    await p.keyboard.press('Escape');await p.waitForTimeout(230);
    assert(await modal.isVisible());assert(await confirm.isDisabled());
  }finally{clearTimeout(timeout);release.resolve();}
  const alert=modal.locator('[role=alert]').first();
  await alert.waitFor();
  await p.waitForTimeout(300);
  row.lost={message:await alert.innerText(),retry:await confirm.innerText(),focused:await focus(confirm)};
  if(row.engine==='edge')await p.screenshot({path:out+'receipt.png'});
  const receipt=p.waitForResponse(r=>r.url().endsWith('/v1/operations/'+operation));
  if(row.lost.focused)await p.keyboard.press('Enter');else await confirm.click();
  row.lost.receipt=(await receipt).status();
  await modal.waitFor({state:'detached'});
  const after=await read();
  row.lost.writes=requests;
  row.lost.revisionDelta=after.trip.revision-before.trip.revision;
  assert.equal(requests,1);assert.equal(row.lost.receipt,200);assert.equal(row.lost.revisionDelta,1);
  assert.deepEqual(after.activities.map(s=>s.title),[names[1],names[2],names[0],names[3]]);
  await navigate(p);await p.locator('.tm-plan-step').first().waitFor();
  assert((await p.locator('.tm-plan-step').first().innerText()).includes(names[1]));
  row.reread=true;
  // A separate lost response. Close without retrying and re-read the shared day.
  await open();
  await button(modal,'Đưa xuống · '+names[1]).click();
  await p.route('**'+write,async route=>{
    const response=await route.fetch();
    row.closedStatus=response.status();
    await route.abort();
  },{times:1});
  await confirm.click();
  await alert.waitFor();
  const refreshed=p.waitForResponse(r=>new URL(r.url()).pathname===trip && r.request().method()==='GET');
  await button(modal.locator('footer'),'Đóng').click();
  assert.equal((await refreshed).status(),200);
  await p.locator('.tm-plan-step').first().filter({hasText:names[2]}).waitFor();
  const final=await read();
  assert.equal(row.closedStatus,200);
  assert.equal(final.trip.revision,after.trip.revision+1);
  assert.equal(final.activities[0].title,names[2]);
  assert.equal(requests,2);
  row.closeRevalidated=true;
}
export async function checkSort({baseURL,out,f}){
  assert.equal(baseURL,'https://127.0.0.1:4173');
  const runs=[],errors=[];
  for(const [engine,driver,options] of engines){
    const browser=await driver.launch({headless:true,...options});
    const p=await browser.newPage({baseURL,locale:'vi-VN',ignoreHTTPSErrors:true,serviceWorkers:'block'});
    const row={engine,version:browser.version()};runs.push(row);
    p.setDefaultTimeout(12000);
    await p.route(url=>url.hostname!=='127.0.0.1',r=>r.abort());
    row.cancelledListeners=0;
    p.on('pageerror',e=>{
      const message=(e.name+':'+e.message).replace(/https?:[^ ]+/g,m=>{
        try{const u=new URL(m);return u.pathname.split('/').slice(0,3).join('/')+' '+u.searchParams.get('TYPE');}catch{return '[url]'}
      });
      if(engine==='webkit' && leaving.has(p) &&
        message==='Fetch API cannot load /google.firestore.v1.Firestore/Listen xmlhttp due to access control checks.'){
        row.cancelledListeners++;
        return;
      }
      console.error('Page',engine,message.slice(0,140));
      errors.push({engine,error:e.name.slice(0,25)});
    });
    try{
      await verify(p,f,row,out);console.log('checked',engine);
    }catch(e){
      const location=e.stack?.split('\n').find(t=>t.includes('check-m5-sort-motion'))?.split(':').slice(-2).join(':');
      errors.push({engine,error:e.name,location});console.error(engine,location,e.message.slice(0,150));
      await p.screenshot({path:out+engine+'-error.png'}).catch(()=>{});
    }finally{await browser.close();}
  }
  await writeFile(out+'result.json',JSON.stringify({runs,errors},null,2)+'\n');
  assert.equal(errors.length,0);
  for(const row of runs){
    assert.equal(row.manage.length,2);
    for(const sample of row.manage){
      assert(sample.restored&&sample.writes===0,JSON.stringify(sample));
      assert.equal(sample.home.label,'Đổi thứ tự');
      assert.equal(sample.end.label,'Xóa chuyến đi');
      for(const item of [sample.home,sample.end])assert(item.hit&&item.height>=44&&item.outline!=='none'&&item.room>=-1&&item.overflow<=1,JSON.stringify(item));
    }
    assert(row.lost.focused && row.lost.retry==='Thử lại');
    for(const frame of row.frames){
      assert(frame.downFocused && frame.upFocused && frame.inside && frame.shift>0);
      if(frame.reduced)assert.deepEqual(frame.times,[]);
      else assert(frame.times.length>=2 && frame.times.every(t=>t>=180 && t<=220));
    }
  }
}
