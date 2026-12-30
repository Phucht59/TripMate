// A38 and C11. Run after openDalat() via scripts/tm94/dalat.mjs.
// Set TRIPMATE_TM94_OFFLINE=on BEFORE check-m1.mjs starts its local API.
import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {joinPlan} from './trip-fixture.mjs';

const origin='https://127.0.0.1:4173';
const road='/road.html';
const button=(root,name)=>root.getByRole('button',{name,exact:true});
const day=24*60*60*1000;
const offlineFlag='Set TRIPMATE_TM94_OFFLINE=on before starting the dalat suite and use the device-review build';

function localOnly({p,baseURL},{owner,trip,id}){
  assert.equal(baseURL,origin);
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(new URL(p.url()).origin,origin);
  assert.equal(owner.tab,p);
  assert.match(id,/^[a-z0-9_-]+$/i);
  assert.equal(trip,'/v1/trips/'+id);
}

async function noStops(tab,fixture,extra=[]){
  const text=await tab.locator('body').innerText();
  for(const item of [...fixture.trip.day1.map(s=>s.title),...extra])assert(!text.includes(item),'Unexpected trip data');
  assert.doesNotMatch(text,/Đã đồng bộ/);
}
async function fit(tab){
  const overflow=await tab.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth));
  assert(overflow<=1,'Horizontal overflow');
}
async function download(tab,visit,fixture,plan,shot){
  const [lake,coffee]=fixture.trip.day1;
  await tab.goto('/today');
  // Never select a same-named trip by position. Check the itinerary ID.
  const current=tab.locator('.tm-today-rail a[href="/trips/'+visit.id+'/members"]');
  await tab.locator('.tm-today-rail').waitFor();
  if(!await current.isVisible()){
    await tab.locator('.tm-today-header summary').click();
    const picker=tab.locator('.tm-today-header button[value="'+visit.id+'"]');
    assert.equal(await picker.locator('.tm-today-option').evaluate(el=>el.firstChild.textContent),plan.trip.title);
    await picker.click();
  }
  await current.waitFor();
  await button(tab,'Mang theo khi mất mạng').click();
  const form=tab.locator('.tm-road-dialog');
  await form.getByText(/Không lưu vé, ảnh hay bản đồ/).waitFor();
  await form.getByText(/tối đa 24 giờ/).waitFor();
  const submit=button(form,'Tải điểm đã chọn');
  assert(await submit.isDisabled());
  await form.locator('label').filter({hasText:lake.title}).locator('[name=stop]').check();
  assert(!await form.locator('label').filter({hasText:coffee.title}).locator('[name=stop]').isChecked());
  assert.equal(await form.locator('input:checked').count(),1);
  await fit(tab);
  if(shot)await shot(tab,'dalat-road-selected-'+tab.viewportSize().width);
  await submit.click();
  const done=form.getByText(/^Đã tải\./);
  await done.or(form.getByRole('alert')).waitFor({timeout:22000});
  assert(await done.isVisible(),'The local download did not finish. Check the service worker and emulator grant.');
  await form.getByRole('link',{name:'Mở bản đã tải'}).click();
  await tab.waitForURL(origin+road);
  await tab.locator('.road-state strong').filter({hasText:'Đã đồng bộ'}).waitFor();
  await tab.getByText(lake.title,{exact:true}).waitFor();
}

async function inTime(tab,fixture){
  const [lake,coffee]=fixture.trip.day1;
  await tab.getByText('Mất kết nối',{exact:true}).waitFor();
  assert.equal(await tab.evaluate(()=>navigator.onLine),false);
  const list=tab.locator('main ol li');
  await list.locator('strong').filter({hasText:lake.title}).waitFor();
  assert.equal(await list.count(),1);
  assert.equal(await list.locator('time b').innerText(),lake.time);
  const date=fixture.trip.start.slice(5).split('-').reverse().join('/');
  assert((await list.locator('time').innerText()).includes(date));
  assert(!(await tab.locator('body').innerText()).includes(coffee.title));
  assert.equal(await tab.locator('main img,main canvas,main iframe').count(),0);
  const zone=tab.locator('.road-pass .road-zone');
  assert((await zone.innerText()).trim().length>0);
  assert.match(await tab.locator('.road-size').innerText(),/byte/);
  assert.equal(await tab.locator('.road-pass .road-size').count(),0);
  await fit(tab);
}

async function checkDownload({p,record,shot,f},visit,fixture,actor){
  const tab=actor.tab,ctx=tab.context(),width=p.viewportSize().width;
  const plan=await visit.read(actor);
  assert.ok(plan.offlineGrant,offlineFlag);
  const start=Date.parse(fixture.asOf),until=Math.min(start+day,plan.offlineUntil??Infinity);
  assert(until>start);
  await download(tab,visit,fixture,plan,shot);
  await ctx.setOffline(true);
  const reload=await tab.reload();
  assert.ok(reload?.fromServiceWorker(),'Offline reload must use the downloaded shell');
  await inTime(tab,fixture);
  await tab.goto('about:blank');
  await tab.clock.setFixedTime(new Date(until-1000));
  const reopened=await tab.goto(road);
  assert.ok(reopened?.fromServiceWorker());
  await inTime(tab,fixture);
  await shot(tab,'dalat-road-reopened-'+width);
  await tab.clock.setFixedTime(new Date(until));
  const expired=tab.getByText(/^Bản tải đã hết hạn\./);
  await expired.waitFor();
  await noStops(tab,fixture);
  await shot(tab,'dalat-road-expired-'+width);
  await tab.clock.setFixedTime(new Date(start));
  await tab.reload();
  await expired.waitFor();
  await noStops(tab,fixture);
  await ctx.setOffline(false);
  // Use a fresh, readable download so an earlier expiry cannot mask a cross-account leak.
  await download(tab,visit,fixture,plan);
  const sibling=await ctx.newPage();
  await sibling.setViewportSize(p.viewportSize());
  await sibling.goto('/settings');
  await button(sibling,'Đăng xuất').click();
  await sibling.locator('.tm-settings-grid a[href="/auth"]').waitFor();
  await tab.bringToFront();
  await tab.getByText('Đăng nhập lại để mở bản đã tải.').waitFor();
  await noStops(tab,fixture);
  await sibling.bringToFront();
  await sibling.goto('/trips');
  await sibling.locator('[name=email]').fill(f.accounts[2]);
  await sibling.locator('[name=password]').fill(f.password);
  await button(sibling,'Đăng nhập').click();
  await sibling.waitForURL('**/trips');
  await tab.bringToFront();
  const empty=tab.getByText(/^Chưa có bản tải cho tài khoản này\./);
  await empty.waitFor();
  await noStops(tab,fixture);
  await ctx.setOffline(true);
  await tab.reload();
  await empty.waitFor();
  await noStops(tab,fixture);
  await shot(tab,'dalat-road-other-account-'+width);
  await record({id:'A38',width,selected:1,excluded:1,reloadViaWorker:true,reopenViaWorker:true,
    readableUntilMs:until-start-1000,expiredAtMs:until-start,clockRollback:'still expired',
    logout:'locked',otherAccount:'empty online and offline'});
}

async function checkShared({p,shot,record,wait},visit,fixture,actor){
  const {trip,owner,read}=visit;
  const tab=actor.tab,ctx=tab.context(),width=p.viewportSize().width;
  const scenario=fixture.cases.find(c=>c.id==='offline');
  assert(scenario.input.permissionRevokedWhileOffline && scenario.expect.needsPermissionCheck);
  const first=await read(actor);
  const members=(await call(owner,trip+'/members')).items;
  const editor=members.find(m=>m.role==='EDITOR' && m.uid===actor.uid);
  assert(editor?.grantVersion && first.role==='EDITOR');
  const lake=fixture.trip.day1.find(item=>item.id==='lake');
  const stop=first.activities.find(row=>row.title===lake.title && row.date===fixture.trip.start);
  assert(stop);
  const draft=lake.title+' · hẹn ở cổng bắc';
  await tab.goto(visit.path);
  await tab.locator('.tm-plan-line .tm-plan-row').filter({hasText:lake.title}).click();
  const input=tab.locator('.tm-activity-note .tm-writing-title input');
  await input.fill(draft);
  // Simulate loss at the moment of saving. Once navigator.onLine is false
  // the planner itself is deliberately hidden, including its save button.
  const target=url=>url.origin===origin && url.pathname===trip+'/apply';
  const attempts=[];
  const loseSave=async route=>{
    const req=route.request();
    if(req.method()!=='POST')return route.fallback();
    attempts.push(req.postDataJSON());
    return route.abort('internetdisconnected');
  };
  await tab.route(target,loseSave);
  await tab.locator('.tm-plan-save button[type=submit]').click();
  await button(tab,'Kiểm tra & thử lại').waitFor();
  assert.equal(await input.inputValue(),draft);
  assert.equal(attempts.length,scenario.input.pendingSharedChanges);
  const [pending]=attempts;
  assert.equal(pending.action,'save-stop');
  assert.equal(pending.stopId,stop.id);
  assert.equal(pending.fields.title,draft);
  assert.ok(pending.operationId);
  await shot(tab,'dalat-offline-draft-'+width);
  await ctx.setOffline(true);
  const offline=tab.locator('.tm-offline');
  await offline.getByText(/kiểm tra lại quyền/).waitFor();
  assert.equal(await tab.evaluate(()=>navigator.onLine),false);
  await noStops(tab,fixture,[draft]);
  await tab.unroute(target,loseSave);
  await shot(tab,'dalat-offline-disconnected-'+width);
  const writes=[];
  ctx.on('request',req=>{
    const url=new URL(req.url());
    if(url.origin===origin && (url.pathname===trip || url.pathname.startsWith(trip+'/')) &&
       !['GET','HEAD','OPTIONS'].includes(req.method()))writes.push(req.method());
  });
  const revalidate=()=>tab.waitForResponse(r=>{
    const url=new URL(r.url());
    return url.origin===origin && url.pathname===trip && r.request().method()==='GET';
  });
  // Control case with unchanged permission. Recovering the same pending
  // input proves that a vanishing draft cannot make the revoked case pass.
  const valid=revalidate();
  await ctx.setOffline(false);
  const permitted=(await valid).status();
  assert.equal(permitted,200);
  await input.waitFor();
  assert.equal(await input.inputValue(),draft);
  assert.equal(writes.length,0);
  await shot(tab,'dalat-offline-retained-'+width);
  await ctx.setOffline(true);
  await offline.getByText(/kiểm tra lại quyền/).waitFor();
  await noStops(tab,fixture,[draft]);
  // Use the owner's independent online context. No direct writes to Firestore.
  await call(owner,trip+'/members/'+editor.uid,{role:null,grantVersion:editor.grantVersion},'PUT');
  const afterRevocation=await read();
  assert.deepEqual(afterRevocation.activities,first.activities);
  assert.equal(await tab.evaluate(()=>navigator.onLine),false);
  const unavailable=tab.locator('.tm-trip-unavailable');
  const check=revalidate();
  await ctx.setOffline(false);
  const status=(await check).status();
  assert([403,404,410].includes(status),'Revalidation must reject a revoked grant');
  await unavailable.getByText(/Quyền truy cập có thể đã hết hạn hoặc được thu hồi/).waitFor();
  await noStops(tab,fixture,[draft]);
  await fit(tab);
  await shot(tab,'dalat-offline-revoked-'+width);
  const recheck=revalidate();
  await tab.reload();
  assert([403,404,410].includes((await recheck).status()));
  await unavailable.waitFor();
  await noStops(tab,fixture,[draft]);
  await wait(900);
  assert.equal(writes.length,scenario.expect.writesAfterReconnect);
  await call(actor,'/v1/operations/'+pending.operationId,undefined,'GET',404);
  const final=await read();
  assert.equal(final.trip.revision,afterRevocation.trip.revision);
  assert.deepEqual(final.activities,afterRevocation.activities);
  await record({id:'C11',width,sharedChanges:attempts.length,draft:'retained after authorized reconnect',permitted,
    deniedOnReconnect:status,unavailableAfterReload:true,receipt:404,writesAfterReconnect:writes.length,
    unchangedActivities:true});
}

export async function checkDalatOffline(env,visit,fixture){
  localOnly(env,visit);
  const {login,p,record,shot}=env;
  const width=p.viewportSize().width;
  const which=width===390?6:5;
  const members=async()=>(await call(visit.owner,visit.trip+'/members')).items;
  const before=new Set((await members()).map(m=>m.uid));
  const editor=await joinPlan(visit.owner,login,visit.trip,which,'EDITOR');
  const failures=[];
  const run=async(id,actor,fn)=>{
    const tab=actor.tab;
    assert.notEqual(tab.context(),p.context());
    const errors=[];
    tab.on('pageerror',e=>errors.push(e.name));
    try{
      assert.equal(new URL(tab.url()).origin,origin);
      await tab.bringToFront();
      await tab.setViewportSize(p.viewportSize());
      await tab.clock.setFixedTime(new Date(fixture.asOf));
      await fn(env,visit,fixture,actor);
      assert.deepEqual(errors,[]);
    }catch(e){
      failures.push(e);
      await record({id,width,status:'FAIL',error:e.name,location:e.stack?.split('\n').find(s=>s.includes('dalat-offline.mjs:'))?.trim()});
      if(!await tab.locator('input[type=password]').count())await shot(tab,'dalat-offline-failure-'+id+'-'+width).catch(()=>{});
    }finally{
      await tab.context().close();
    }
  };
  try{
    const invited=(await members()).filter(m=>!before.has(m.uid) && m.role==='EDITOR');
    assert.equal(invited.length,1);
    editor.uid=invited[0].uid;
    // Separate browser contexts so expiry/logout cannot make C11 pass by accident.
    if(process.env.TRIPMATE_OFFLINE==='on' && process.env.TRIPMATE_TM94_OFFLINE==='on'){
      await run('A38',await login(which),checkDownload);
    }else{
      await record({id:'A38',width,status:'NOT RUN',reason:offlineFlag});
      failures.push(new Error(offlineFlag));
    }
    await run('C11',editor,checkShared);
  }finally{
    if(!editor.tab.isClosed())await editor.tab.context().close();
    await p.bringToFront();
  }
  if(failures.length)throw failures[0];
}
