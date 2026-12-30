// §8.3 A. One trip from the discovery map through the public guide index.
// No hand-written store rows. All grants, receipts, visits and posts come from the product.
import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {processJob} from '../../services/api/src/disc/worker.ts';
import {call} from '../m6-pilot.mjs';
import {ownerOf,key} from './trip-fixture.mjs';

export async function run({p,login,record,shot,wait}){
 assert.ok(usesFirebaseEmulators());
 const {db}=getFirebaseAdmin();
 const owner=await ownerOf(p),member=await login(1),outside=await login(3);
 const btn=(name,scope=p)=>scope.getByRole('button',{name,exact:true}).first();
 const ids=['vn-bao-tang-quang-ninh','vn-hang-sung-sot','ha-long'];
 const [museum,,bay]=ids;
 const names=await Promise.all(ids.map(async id=>(await call(owner,'/v1/places/'+id)).name));
 const sorted=list=>[...list].sort();
 const date=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
 const tentative=new Date(Date.parse(date)+86400000).toISOString().slice(0,10);
 const title='Ven vịnh cùng bạn',guideTitle='Một ngày xem vịnh Hạ Long';
 const saved=async()=> (await call(owner,'/v1/saved?kind=place')).items.filter(x=>x.available).map(x=>x.id);
 const trips=async()=> (await call(owner,'/v1/trips')).items.map(x=>x.id);
 const posted=(path,page=p)=>page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===path);
 const denied=path=>call(outside,path,undefined,'GET',404);
 let page=p;
 try{
  p.setDefaultTimeout(12000);await p.bringToFront();await p.setViewportSize({width:390,height:844});
  await p.goto('/explore');await p.locator('.tm-moment').first().waitFor();
  await p.locator('.tm-explore-search input').first().fill('ha long');
  await p.locator('.tm-pin-count').filter({hasText:'6 điểm có ghim'}).waitFor();
  await btn('So sánh').click();const compare=p.locator('.tm-compare-sheet[open]');
  const a=compare.locator('select').first(),b=compare.locator('select').nth(1);
  if(await b.inputValue()===bay)await b.selectOption(await a.inputValue()===museum ? ids[1] : museum);
  await a.selectOption(bay);await b.selectOption(museum);
  assert.match(await compare.getByRole('status').innerText(),/11,9 km theo đường thẳng/);
  await compare.evaluate(panel=>Promise.allSettled(panel.getAnimations({subtree:true})
    .filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished)));
  await shot(p,'compare');await p.keyboard.press('Escape');await compare.waitFor({state:'hidden'});
  const map=p.locator('.tm-atlas'),save=map.locator('.tm-save-action[aria-disabled=false]');
  let writes=0;
  for(const id of ids){
   await p.locator('[data-result="place-'+id+'"] .tm-location-link').click();
   const place=map.locator('.tm-place-callout a[href="/places/'+id+'"]');
   await place.waitFor();await save.waitFor();
   if(await save.getAttribute('aria-pressed')!=='true'){
    const ack=p.waitForResponse(r=>new URL(r.url()).pathname==='/v1/saved/place/'+id && r.request().method()==='PUT');
    await save.click();assert.equal((await ack).status(),200);writes++;
   }
   await map.locator('.tm-save-action[aria-pressed=true]').waitFor();
   assert.ok((await saved()).includes(id));
   if(id===museum){
    await shot(p,'pin');await place.click();await p.locator('.tm-place-index').waitFor();
    await p.goBack();await place.waitFor();await map.locator('.tm-save-action[aria-pressed=true]').waitFor();
   }
  }
  assert.ok(writes>0);await p.reload();await map.locator('.tm-place-callout a[href="/places/'+bay+'"]').waitFor();
  const bookmarks=await saved();assert.ok(ids.every(id=>bookmarks.includes(id)));
  await record({id:'A-discovery',query:'ha long',places:ids,compare:true,back:true,saved:writes,retainedAfterReload:3});
  const initial=await trips();
  await p.goto('/saved');await btn('Chọn điểm dừng').click();
  for(const name of names){
   const box=p.getByRole('checkbox',{name,exact:true});await box.waitFor({state:'attached'});await box.evaluate(e=>e.closest('label').click());
  }
  const next=p.locator('.tm-selection-bar .tm-primary');
  await next.click();await p.locator('.tm-picked-order').waitFor();
  assert.deepEqual(await p.locator('.tm-picked-order label span').allTextContents(),names);
  await p.locator('.tm-writing-header button').first().click();await next.waitFor();assert.deepEqual(await trips(),initial);
  await next.click();await p.locator('.tm-picked-order').waitFor();
  const schedule=p.locator('.tm-travel-date-title button');
  if(await schedule.getAttribute('aria-expanded')==='true')await schedule.click();
  assert.equal(await schedule.getAttribute('aria-expanded'),'false');
  assert.equal(await p.locator('input[name=startDate]').count(),0);
  await schedule.click();
  assert.equal(await schedule.getAttribute('aria-expanded'),'true');
  await p.locator('input[name=startDate]').fill(tentative);await p.locator('input[name=endDate]').fill(tentative);
  await btn('Xếp thử theo ngày').click();
  assert.deepEqual(await p.locator('.tm-route-move select').evaluateAll(xs=>xs.map(e=>e.value)),['1','1','1']);
  await p.locator('.tm-voyage-settings summary').click();await p.locator('[name=title]').fill(title);
  await shot(p,'draft');
  const requests=[];
  await p.route('**/v1/trips',async r=>{
    if(r.request().method()!=='POST')return r.continue();
    requests.push(r.request().postDataJSON());
    if(requests.length===1){const result=await r.fetch();assert.equal(result.status(),200);return r.abort('connectionreset')}
    return r.continue();
  });
  await p.locator('.tm-create-submit').click();await btn('Tiếp tục tạo chuyến').waitFor();await shot(p,'interrupted');
  await p.reload();const create=posted('/v1/trips');await btn('Tiếp tục tạo chuyến').click();
  const response=await create;assert.equal(response.status(),200);await p.unroute('**/v1/trips');
  const {id}=await response.json(),base='/trips/'+id,trip='/v1'+base;
  const read=(actor=owner)=>call(actor,trip);
  assert.equal(requests.length,2);assert.deepEqual(requests[0],requests[1]);assert.deepEqual(requests[0].savedPlaceIds,ids);
  assert.deepEqual((await trips()).filter(item=>!initial.includes(item)),[id]);await p.waitForURL('**'+base+'/planner*');
  const itinerary=await read();assert.equal(itinerary.trip.title,title);assert.equal(itinerary.trip.startDate,tentative);
  assert.deepEqual(itinerary.activities.map(x=>x.placeId),ids);assert.ok(itinerary.activities.every(x=>x.date===tentative));
  await denied(trip);
  await record({id:'A-create',cancelCreated:0,attempts:2,sameOperation:true,created:1,scheduled:ids,outsider:404});
  await p.goto(base+'/members');await btn('Mời bạn đồng hành').click();
  await p.locator('.tm-invite-recipient input').fill('@demo-companion');await p.locator('#invite-person').waitFor();
  const issued=posted(trip+'/invites');await btn('Gửi lời mời').click();const invitation=await issued;
  assert.equal(invitation.status(),200);const acceptance='/v1/invites/'+(await invitation.json()).id+'/accept';
  await call(outside,acceptance,{},'POST',404);const joined=await call(member,acceptance,{});
  assert.equal(joined.id,id);assert.equal((await read(member)).role,'COMPANION');
  const rounds=trip+'/rounds',overview=(user=owner)=>call(user,rounds);
  const change=async(action,values={})=>call(owner,rounds,{action,expected:(await overview()).version,operationId:key(),...values});
  await change('draft',{setup:{kind:'destination',options:['Hạ Long','Hội An'],start:date,end:date,days:1,deadline:Date.now()+120000,multiple:false,suggestions:false}});
  await change('open');await denied(rounds);
  for(const actor of [owner,member]){
   const {round}=await overview(actor);
   await call(actor,rounds,{action:'answer',operationId:key(),expected:round.expected,round:round.id,
    answer:{choices:[0],free:[{start:date,end:date}],busy:[],maxDays:1,weekend:false,budget:null}});
  }
  assert.deepEqual((await overview()).round.counts,[2,0]);await change('close');
  await p.goto(base+'/planner?round=1');const decision=p.locator('.tm-round-dialog');
  await btn('Xem trước khi chốt',decision).click();await btn('Chốt và cập nhật lịch chung',decision).waitFor();await shot(p,'decision');
  const close=posted(rounds);await btn('Chốt và cập nhật lịch chung',decision).click();assert.equal((await close).status(),200);
  const active=await read(member);assert.equal(active.trip.destination,'Hạ Long');assert.equal(active.trip.revision,itinerary.trip.revision+1);
  assert.equal((await call(member,rounds+'/history')).items.length,1);
  assert.deepEqual(active.activities.map(x=>x.placeId),ids);
  assert.equal(active.trip.startDate,date);assert.ok(active.activities.every(x=>x.date===date && x.previousSlot?.date===tentative));
  await record({id:'A-team',broughtForwardDays:1,inviteAccepted:true,wrongRecipient:404,roundAccess:404,ballots:[2,0],decision:'Hạ Long',history:1,scheduled:3});
  await p.goto('/today');
  const trigger=p.locator('.tm-today-header summary').first();await trigger.waitFor();
  if(!(await trigger.innerText()).includes(title)){
   await trigger.click();await p.locator('.tm-today-option').filter({hasText:title}).click();
  }
  const count=n=>p.locator('.tm-day-count').filter({hasText:n+'/3'}).waitFor();
  await count(0);
  const order=p.locator('.tm-today-timeline[data-sequence]');
  await order.locator('li').nth(2).waitFor();
  assert.equal(await order.locator('time').count(),0);
  assert.equal(await p.locator('.tm-agenda-heading small').innerText(),'Chưa xếp giờ');
  assert.deepEqual(await order.locator('.tm-agenda-slot > [aria-hidden]').allTextContents(),['01','02','03']);
  await shot(p,'today');
  await btn('Ghi chi phí').click();
  const sheet=p.locator('.tm-dialog-expense'),amount=sheet.getByLabel('Số tiền',{exact:true});
  await amount.pressSequentially('125000');assert.equal(await amount.inputValue(),'125.000');
  await sheet.locator('.tm-expense-private input').uncheck();await btn('Ăn uống',sheet).click();
  const ledger=trip+'/expenses',expense=posted(ledger);await sheet.getByRole('button',{name:/^Lưu khoản chi/}).click();
  assert.equal((await expense).status(),200);await sheet.waitFor({state:'hidden'});
  assert.equal((await call(member,ledger+'/overview')).sharedActual.VND,125000);await denied(ledger+'/overview');
  for(let n=1;n<=3;n++){
   const ack=posted(trip+'/apply');await btn('Đã ghé').click();await btn('Lưu kỷ niệm riêng').click();
   assert.equal((await ack).status(),200);await count(n);await wait(370);
  }
  const memories=async actor=>(await call(actor,'/v1/memories?tripId='+id)).items;
  const visits=await memories(owner);
  assert.deepEqual(sorted(visits.map(x=>x.placeId)),sorted(ids));assert.equal((await memories(member)).length,0);
  await denied('/v1/memories/'+visits[0].id);
  await record({id:'A-today',sharedVND:125000,ledgerOutside:404,visits:3,memberVisits:0,visitOutside:404});
  await p.locator('.tm-checkin-receipt a[href$="/memories"]').click();
  await p.waitForURL('**'+base+'/memories');await p.locator('.tm-memory-card').nth(2).waitFor();
  await p.locator('.tm-journal-toggle').click();
  for(const name of names)await p.locator('.tm-memory-card').filter({hasText:name}).first().locator('.tm-journal-pick input').check();
  const selection=p.locator('.tm-journal-selection');await selection.scrollIntoViewIfNeeded();await shot(p,'selected');
  await selection.getByRole('button',{name:/Sắp xếp và viết cẩm nang/}).click();
  const entry=p.locator('.tm-write-guide');await entry.waitFor();
  assert.deepEqual(sorted(await entry.locator('.tm-guide-stop-title input').evaluateAll(rows=>rows.map(row=>row.value))),sorted(names));
  await entry.locator('[name=title]').fill(guideTitle);await entry.locator('[name=destination]').fill('Hạ Long');
  await entry.locator('summary').filter({hasText:'Thêm giới thiệu'}).click();
  await entry.locator('textarea[name=summary]').fill('Một ngày khám phá bảo tàng và cảnh vịnh Hạ Long cùng bạn bè.');
  await entry.locator('textarea[name=tips]').fill('Hãy chừa thời gian nghỉ và kiểm tra lịch tàu trước khi ra vịnh.');
  await entry.locator('[name=visibility]').selectOption('public');await entry.locator('[name=distribute]').check();
  assert.equal(await entry.locator('.tm-guide-checklist li[data-met=true]').count(),4);
  await btn('Xem trước').click();const preview=p.getByRole('dialog',{name:'Xem trước'});
  await preview.locator('.tm-guide-visit').nth(2).waitFor();assert.equal(await preview.locator('.tm-guide-visit time').count(),0);
  await shot(p,'preview');await btn('Tiếp tục viết',preview).click();
  const created=posted('/v1/guides');await btn('Xuất bản cẩm nang').click();
  const result=await created;assert.equal(result.status(),200);
  const guide=(await result.json()).id;await p.waitForURL('**/guides/'+guide);
  const publicView=await call(outside,'/v1/guides/'+guide);assert.equal(publicView.tier,'explore');
  assert.deepEqual(sorted(publicView.itinerary.flatMap(x=>x.placeIds)),sorted(ids));
  for(const row of [result.request().postDataJSON(),publicView]){
   const serialized=JSON.stringify(row);
   for(const fragment of [id,'125000','privatePin','memoryId','visitedAt',...visits.map(x=>x.id)])assert.ok(!serialized.includes(fragment));
  }
  await wait(600);assert.equal((await processJob(db,'guide_'+guide)).result,'ready');
  assert.equal((await db.doc('discItems/guide_'+guide).get()).get('revision'),1);
  page=outside.tab;await page.bringToFront();page.setDefaultTimeout(10000);
  await page.goto('/explore');await page.locator('.tm-moment').first().waitFor();
  await btn('Cẩm nang',page.locator('.tm-explore-filters')).click();
  const shown=page.locator('[data-result="guide-'+guide+'"]');await shown.waitFor();
  assert.ok((await shown.innerText()).includes(guideTitle));await shot(page,'discovery');await denied(trip);
  await record({id:'A-publish',selected:3,criteria:4,tier:'explore',indexRevision:1,publicDiscovery:true,privateTrip:404,privateFields:false});
 }catch(e){await shot(page,'failure');throw e}
 finally{for(const {tab} of [member,outside])await tab.context().close()}
}
