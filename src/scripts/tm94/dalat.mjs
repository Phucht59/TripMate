// Test-only inputs from 04-Scenarios.json. Only run against local emulators.
// Real UI and API writes are verified after injected network failures.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {call} from '../m6-pilot.mjs';
import {ownerOf} from './trip-fixture.mjs';
import {checkDraft} from './dalat-draft.mjs';
import {checkDalatRoles} from './dalat-roles.mjs';
import {checkDalatSplit} from './dalat-split.mjs';
import {checkReport} from './dalat-report.mjs';
import {checkDalatRace} from './dalat-race.mjs';
import {checkRest} from './dalat-rest.mjs';
import {checkHelp} from './dalat-help.mjs';

const local='https://127.0.0.1:4173';
const coffeeId='vn-ca-phe-tung',lakeId='da-lat';
const byName=(node,name)=>node.getByRole('button',{name,exact:true});
const titleOf=place=>place.title;
const canonical='.tm-moment[data-kind=place][data-note=false]';
const requested=(response,path,method)=>new URL(response.url()).pathname===path && response.request().method()===method;
const posted=(tab,path)=>tab.waitForResponse(response=>requested(response,path,'POST'));
const size=width=>({width,height:width===390?844:900});

function localOnly({p,baseURL}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,local);
  assert.equal(new URL(p.url()).origin,local);
}
function checkFit(tab){
  return tab.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,0)).then(px=>assert(px<=1,'horizontal overflow'));
}
async function exploreAndSave({p,record,shot},owner,fixture,width){
  const [lake,coffee]=fixture.trip.day1;
  const query=p.locator('.tm-explore-search input[type=search]').first();
  const card=id=>p.locator(canonical+'[data-result="place-'+id+'"] a[href="/places/'+id+'"]').first();
  const saved=async()=> (await call(owner,'/v1/saved?kind=place')).items.filter(x=>x.available).map(x=>x.id);
  const result=async term=>{
    const response=p.waitForResponse(r=>{
      const url=new URL(r.url());
      return url.pathname==='/v1/places' && url.searchParams.get('query')===term.trim() && !url.searchParams.has('cursor');
    });
    await query.fill(term);
    const raw=await response;
    assert.equal(raw.status(),200);
    const ids=(await raw.json()).items.filter(place=>!place.match).map(place=>place.id).sort();
    assert(ids.includes(coffeeId) && ids.includes(lakeId),'Both canonical venues must be searchable');
    await card(coffeeId).waitFor();
    await card(lakeId).waitFor();
    await p.waitForFunction(({selector,ids})=>{
      const shown=Array.from(document.querySelectorAll(selector),item=>item.dataset.result.slice(6));
      return ids.every(id=>shown.includes(id));
    },{selector:canonical,ids});
    return ids;
  };
  await p.goto('/explore');
  await p.locator('.tm-moment').first().waitFor();
  const ids=await result('da lat');
  assert.deepEqual(await result('Đà Lạt'),ids);
  assert.deepEqual(await result('   da    lat   '),ids);
  await checkFit(p);
  await shot(p,'dalat-search-'+width);
  await record({id:'A12',width,terms:3,sameCanonicalPlaces:true,count:ids.length});
  const savePlace=async (id,expected)=>{
    await card(id).click();
    await p.waitForURL(url=>url.pathname==='/places/'+id);
    const tasks=p.locator('.tm-place-tasks');
    const button=tasks.locator('[data-save-kind=place][aria-disabled=false]');
    await button.waitFor();
    await p.getByRole('heading',{name:expected,level:1,exact:true}).waitFor();
    const existed=await button.getAttribute('aria-pressed')==='true';
    if(!existed){
      const reply=p.waitForResponse(r=>requested(r,'/v1/saved/place/'+id,'PUT'));
      await button.click();
      assert.equal((await reply).status(),200);
    }
    await tasks.locator('[data-save-kind=place][aria-pressed=true]').waitFor();
    await p.reload();
    await tasks.locator('[data-save-kind=place][aria-pressed=true]').waitFor();
    assert.equal((await saved()).filter(x=>x===id).length,1);
    return !existed;
  };
  const first=await savePlace(coffeeId,coffee.title);
  await shot(p,'dalat-coffee-'+width);
  await p.goto('/explore');
  await query.waitFor();
  if((await query.inputValue()).trim()!=='da lat')await query.fill('da lat');
  const second=await savePlace(lakeId,lake.title);
  assert(first || second,'Use an isolated account without both existing bookmarks');
  await record({id:'A19',scope:'places',width,saves:Number(first)+Number(second),retained:2,duplicates:0});
}
async function createFromSaved({p,record,shot},owner,fixture,width){
  const [lake]=fixture.trip.day1;
  const weekend=fixture.cases.find(c=>c.id==='weekend').expect;
  const list=async()=> (await call(owner,'/v1/trips')).items.map(v=>v.id);
  const initial=await list();
  await p.goto('/saved');
  await byName(p,'Chọn điểm dừng').click();
  const box=p.getByRole('checkbox',{name:lake.title,exact:true});
  await box.waitFor({state:'attached'});
  await p.locator('.tm-saved-check').filter({has:box}).click();
  assert(await box.isChecked());
  await p.locator('.tm-selection-bar .tm-primary').click();
  await p.locator('.tm-stop-picker summary').filter({hasText:lake.title}).waitFor();
  assert.equal(await p.locator('.tm-route-target select').inputValue(),'');
  const flexible=p.locator('.tm-travel-date-title input');
  if(await flexible.isChecked())await flexible.uncheck();
  await byName(p,'Cuối tuần này').click();
  const dates=await p.locator('.tm-date-pair input').evaluateAll(xs=>xs.map(x=>x.value));
  assert.deepEqual(dates,[weekend.start,weekend.end]);
  assert.equal(await p.locator('[name=timezone]').inputValue(),fixture.timezone);
  await byName(p,'Giữ làm ý tưởng').click();
  await checkFit(p);
  await shot(p,'dalat-draft-'+width);
  assert.deepEqual(await list(),initial,'A preview cannot create a trip');
  const attempts=[];
  let original;
  const route=async r=>{
    if(r.request().method()!=='POST')return r.fallback();
    const input=r.request().postDataJSON();
    attempts.push(input);
    if(attempts.length>1)return r.fallback();
    const result=await r.fetch({maxRetries:0,maxRedirects:0});
    assert.equal(result.status(),200);
    original=(await result.json()).id;
    return r.abort('connectionreset');
  };
  await p.route('**/v1/trips',route);
  try{
    await p.locator('.tm-create-submit').click({clickCount:2});
    const retry=byName(p,'Tiếp tục tạo chuyến');
    await retry.waitFor();
    assert.equal(attempts.length,1);
    await p.reload();
    await retry.click();
    await p.waitForURL(url=>url.pathname==='/trips/'+original+'/planner');
  }finally{await p.unroute('**/v1/trips',route)}
  assert.equal(attempts.length,2);
  assert(attempts[0].operationId);
  assert.deepEqual(attempts[0],attempts[1]);
  assert.deepEqual(attempts[0].savedPlaceIds,[lakeId]);
  const id=original,trip='/v1/trips/'+id,path='/trips/'+id+'/planner?day='+weekend.start;
  const read=(actor=owner)=>call(actor,trip);
  const created=await list();
  assert.deepEqual(created.filter(v=>!initial.includes(v)),[id]);
  assert.equal(created.length,initial.length+1);
  assert.deepEqual((await call(owner,trip+'/members')).items.map(row=>row.role),['OWNER']);
  assert.deepEqual((await call(owner,trip+'/pending-invites')).items,[]);
  const state=await read();
  assert.equal(state.trip.timezone,fixture.timezone);
  assert.deepEqual([state.trip.startDate,state.trip.endDate],dates);
  assert.deepEqual(state.activities.map(stop=>[stop.placeId,stop.date,stop.time]),[[lakeId,null,null]]);
  await record({id:'A21',width,dates,previewWrites:0,attempts:attempts.length,oneOperation:true,created:1,invites:0});
  return {id,path,read,trip,owner};
}
async function onSecondTab({p,shot},visit,expected,fixture,width){
  const other=await p.context().newPage();
  try{
    other.setDefaultTimeout(12000);
    await other.setViewportSize(size(width));
    await other.bringToFront();
    await other.goto(visit.path);
    const rows=other.locator('.tm-plan-line .tm-plan-row');
    await rows.nth(expected.length-1).waitFor();
    assert.deepEqual(await rows.locator('.tm-stop-description strong').allTextContents(),expected.map(titleOf));
    assert.deepEqual(await rows.locator('time.tm-tabular-nums').allTextContents(),expected.map(row=>row.time));
    await checkFit(other);
    await shot(other,'dalat-tab-'+expected.length+'-'+width);
  }finally{
    await other.close();
    await p.bringToFront();
  }
  const live=await visit.read();
  assert.equal(live.trip.timezone,fixture.timezone);
  assert.equal(live.activities.length,expected.length);
  for(const wanted of expected){
    const matching=live.activities.filter(stop=>stop.placeId===(wanted.id==='lake'?lakeId:coffeeId));
    assert.equal(matching.length,1);
    const [row]=matching;
    assert.equal(row.date,fixture.trip.start);
    assert.equal(row.time,wanted.time);
    assert.equal(row.visit?.minutes??60,wanted.durationMin);
    assert.equal(!!row.timeLocked,wanted.locked);
  }
}
async function scheduleLake(env,visit,fixture,width){
  const {p,record}=env;
  const [lake]=fixture.trip.day1;
  await p.locator('.tm-plan-ideas .tm-plan-row').filter({hasText:lake.title}).click();
  const form=p.locator('.tm-activity-note');
  await form.locator('.tm-slot-date').click();
  await form.getByRole('group',{name:'Xếp vào ngày'}).getByRole('button',{name:/^Ngày 1/}).click();
  await form.locator('.tm-slot-time input').fill(lake.time);
  const apply=posted(p,visit.trip+'/apply');
  await p.locator('.tm-plan-save button[type=submit]').click();
  assert.equal((await apply).status(),200);
  await form.waitFor({state:'hidden'});
  await onSecondTab(env,visit,[lake],fixture,width);
  await record({id:'A23',scope:'time-and-another-tab',width,at:lake.time,zone:fixture.timezone,onlyLake:true});
}
async function conflict(env,visit,fixture,width){
  const {p,record,shot}=env;
  const scenario=fixture.cases.find(c=>c.id==='conflict');
  const {input,expect}=scenario;
  const before=await visit.read();
  assert.equal(before.activities.length,1);
  assert.equal(before.activities[0].placeId,lakeId);
  await p.goto('/saved');
  await p.locator('.tm-saved-image-card[href="/places/'+coffeeId+'"]').click();
  await p.waitForURL(url=>url.pathname==='/places/'+coffeeId);
  const add=p.locator('.tm-place-tasks .tm-primary');
  await add.waitFor();
  const modal=p.getByRole('dialog',{name:'Thêm vào chuyến đi'});
  const selected=modal.locator('select').first();
  const date=modal.locator('.tm-calendar-pair [type=date]');
  const at=modal.locator('.tm-calendar-pair [type=time]');
  const submit=modal.locator('button[type=submit]');
  const overlap=modal.locator('.tm-overlap');
  const held=Promise.withResolvers();
  const intercepted=Promise.withResolvers();
  const requests=[];
  let faultAt;
  const writes=[];
  const track=req=>{
    if(req.method()==='POST' && new URL(req.url()).pathname===visit.trip+'/apply')writes.push(req.postDataJSON().action);
  };
  p.on('request',track);
  // matchPin reads when a trip is selected, before a time is chosen.
  // Hold that read until 08:00 is on screen, fail exactly once, then let
  // all retries through unchanged. No retry click is generated by the test.
  const match=url=>url.pathname===visit.trip;
  const route=async r=>{
    if(r.request().method()!=='GET')return r.fallback();
    requests.push(performance.now());
    if(requests.length>input.transientErrorCount)return r.fallback();
    intercepted.resolve();
    await held.promise;
    faultAt=performance.now();
    return r.fulfill({status:503,json:{code:'authority-unavailable',requestId:crypto.randomUUID(),retryable:true}});
  };
  await p.route(match,route);
  try{
    await add.click();
    await selected.selectOption(visit.id);
    await date.fill(fixture.trip.start);
    await at.fill(input.at);
    await Promise.race([intercepted.promise,p.waitForTimeout(3500).then(()=>{throw Error('No plan validation read')})]);
    assert(await submit.isDisabled(),'Cannot save with unverified schedule');
    const resumed=p.waitForResponse(r=>requested(r,visit.trip,'GET') && r.status()===200,{timeout:7500});
    held.resolve();
    await resumed;
    await overlap.waitFor();
    assert(requests[1]>=faultAt,'Second read was not a retry of the failed one');
    assert(requests.length>=2 && requests.length<=3,'One initial read and at most two automatic retries');
    assert.equal(await selected.inputValue(),visit.id);
    assert.equal(await date.inputValue(),fixture.trip.start);
    assert.equal(await at.inputValue(),input.at);
    assert.match(await overlap.innerText(),/Trùng giờ.*60\s*phút/u);
    const direct=overlap.getByRole('button',{name:/09:00.*không di chuyển/iu});
    const buffered=overlap.getByRole('button',{name:/09:15.*15 phút/iu});
    assert.deepEqual(await overlap.getByRole('button').evaluateAll(buttons=>buttons.map(b=>b.textContent.trim().slice(0,5))),expect.candidates.map(c=>c.time));
    assert(await direct.isVisible() && await buffered.isVisible());
    assert.equal((await visit.read()).trip.revision,before.trip.revision);
    await checkFit(p);
    await shot(p,'dalat-conflict-'+width);
    await buffered.click();
    assert.equal(await at.inputValue(),expect.afterChoose);
    await overlap.waitFor({state:'hidden'});
    assert.deepEqual(writes,[]);
    const reply=posted(p,visit.trip+'/apply');
    await submit.click();
    const ack=await reply;
    assert.equal(ack.status(),200);
    const {fields,baseRevision}=ack.request().postDataJSON();
    assert.equal(fields.time,expect.afterChoose);
    assert.equal(fields.date,fixture.trip.start);
    assert.equal(fields.placeId,coffeeId);
    assert.equal(baseRevision,before.trip.revision);
    await p.waitForURL(url=>url.pathname==='/trips/'+visit.id+'/planner');
    await p.locator('.tm-plan-line .tm-plan-row').filter({hasText:fixture.trip.day1[1].title}).waitFor();
    assert.deepEqual(writes,['save-stop']);
    const after=await visit.read();
    assert.equal(after.activities.length-before.activities.length,expect.createdCount);
    assert.equal(after.trip.revision,before.trip.revision+1);
    await record({id:'A24',width,transientFailures:input.transientErrorCount,reads:requests.length,retryDelayMs:Math.round(requests[1]-faultAt),entered:input.at,selected:fields.time,writes:writes.length});
  }catch(error){
    await record({id:'A24',width,reads:requests.length,writes:writes.length,manualRetryOffered:await modal.getByRole('button',{name:/Thử lại/i}).isVisible(),status:'FAIL'});
    throw error;
  }finally{
    held.resolve();
    await p.unroute(match,route);
    p.off('request',track);
  }
  await onSecondTab(env,visit,fixture.trip.day1,fixture,width);
  await p.goto(visit.path);
  await p.locator('.tm-plan-line .tm-plan-row').nth(1).waitFor();
}

export async function openDalat(env,fixture,width=1440){
  const {p,record}=env;
  localOnly(env);
  p.setDefaultTimeout(12000);
  await p.setViewportSize(size(width));
  await p.bringToFront();
  const owner=await ownerOf(p);
  await p.clock.setFixedTime(new Date(fixture.asOf));
  assert.equal(await p.evaluate(()=>new Date().toISOString()),new Date(fixture.asOf).toISOString());
  const start=performance.now();
  await exploreAndSave(env,owner,fixture,width);
  const visit=await createFromSaved(env,owner,fixture,width);
  await scheduleLake(env,visit,fixture,width);
  await conflict(env,visit,fixture,width);
  await record({scope:'A12-A24-journey',width,durationMs:Math.round(performance.now()-start),through:'second-tab-confirmed',automated:true});
  return visit;
}

async function checkBudget({p,shot,record},width){
  await p.clock.setFixedTime(new Date('2026-12-28T16:05:00+07:00'));
  const writes=[];
  const watch=r=>{if(new URL(r.url()).pathname==='/v1/trips' && r.method()==='POST')writes.push(1)};
  p.on('request',watch);
  try{
    await p.goto('/trips/new');
    const form=p.locator('.tm-companion-budget');
    await form.locator('summary').click();
    const phrase=form.locator('input');
    await phrase.fill('4 người, 1,5 triệu, Đà Lạt');
    await byName(form,'Mỗi người').waitFor();
    assert.doesNotMatch(await form.innerText(),/6\.000\.000/);
    await byName(form,'Cả nhóm').click();
    assert.match(await form.locator('strong').innerText(),/1\.500\.000/);
    await byName(form,'Mỗi người').click();
    assert.match(await form.locator('strong').innerText(),/6\.000\.000/);
    await byName(form,'Điền điểm đến').click();
    assert.equal(await p.locator('[name=destination]').inputValue(),'Đà Lạt');
    await phrase.fill('Tụi mình 4 đứa, đi Đà Lạt cuối tuần, mỗi đứa 1,5 triệu, đi ít thôi.');
    await byName(form,'Điền điểm đến và ngày').click();
    assert.deepEqual(await p.locator('.tm-date-pair input').evaluateAll(xs=>xs.map(x=>x.value)),['2027-01-02','2027-01-03']);
    await checkFit(p);
    await shot(p,'dalat-budget-'+width);
    assert.deepEqual(writes,[]);
    await record({id:'C02',width,ambiguous:true,perPerson:6000000,total:1500000,datesVerified:true,writes:0});
  }finally{p.off('request',watch);await p.clock.setFixedTime(new Date())}
}

export async function run(env){
  localOnly(env);
  const fixture=JSON.parse(await readFile(new URL('./fixtures/companion.json',import.meta.url),'utf8'));
  const follow=[
    ['A29','./dalat-delay.mjs','checkDalatDelay'],
    ['A31+C06','./dalat-money.mjs','checkDalatMoney'],
    ['A38+C11','./dalat-offline.mjs','checkDalatOffline'],
  ];
  const failures=[];
  const focus=process.env.TRIPMATE_DALAT_ONLY;
  const finance=[['C02',checkBudget],['C05',checkDraft],['A30',checkDalatRace],['A32',checkReport],
    ['A33',(ctx,width)=>checkDalatSplit(ctx,fixture,width)],['A34',checkDalatRoles]];
  const daily=[['A25',checkRest],['C13',checkHelp]];
  const checks=[...finance,...daily];
  if(focus)assert(['finance','daily','journey',...checks.map(([code])=>code)].includes(focus),'Invalid subset');
  for(const width of [1440,390]){
    const p=width===1440?env.p:(await env.login(8)).tab;
    const tabErrors=[];
    const error=e=>tabErrors.push(e.name);
    p.on('pageerror',error);
    const ctx={...env,p};
    await p.setViewportSize(size(width));
    p.setDefaultTimeout(11000);
    let stage='openDalat';
    try{
      for(const [id,check] of checks){
        const group=daily.some(([code])=>code===id)?'daily':'finance';
        if(focus && focus!==group && focus!==id)continue;
        try{
          await check(ctx,width);
        }catch(err){
          failures.push({width,stage:id,reason:err.name});
          await env.record({id,width,status:'FAIL',error:err.name,location:err.stack?.split('\n').find(line=>line.includes('dalat')&&line.includes('.mjs:'))?.trim()});
          await env.shot(p,'dalat-failure-'+id+'-'+width);
          console.error(id,width,err.message.slice(0,350));
        }
      }
      if(focus && focus!=='journey'){
        assert.deepEqual(tabErrors,[]);
        continue;
      }
      const visit=await openDalat(ctx,fixture,width);
      for(const [id,file,name] of follow){
        stage=id;
        const module=new URL(file,import.meta.url);
        if(!existsSync(module)){
          await env.record({id,width,status:'NOT RUN',reason:'module absent'});
          continue;
        }
        const fn=(await import(module.href))[name];
        assert.equal(typeof fn,'function');
        await fn(ctx,visit,fixture);
      }
      assert.deepEqual(tabErrors,[]);
    }catch(err){
      failures.push({width,stage,reason:err.name});
      await env.record({width,stage,status:'FAIL',error:err.name,location:err.stack?.split('\n').find(line=>line.includes('dalat')&&line.includes('.mjs:'))?.trim()});
      await env.shot(p,'dalat-failure-'+width);
      console.error('Đà Lạt',width,stage,err.message.slice(0,350));
    }finally{
      p.off('pageerror',error);
      if(p!==env.p)await p.context().close();
      else await p.clock.setFixedTime(new Date());
    }
  }
  assert.deepEqual(failures,[],'See .local/tm94/dalat/results.json and failure screenshots');
}
