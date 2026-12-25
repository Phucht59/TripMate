import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {installMeter} from '../m6-meter.mjs';
import {drain} from '../../services/api/src/disc/worker.ts';
import {compact} from '../../services/api/src/disc/feedback.ts';
import {itemRef} from '../../services/api/src/disc/outbox.ts';
import {responseEvidence} from '../../services/api/src/disc/signals.ts';
import {totals} from '../../services/api/src/disc/learning.ts';

const key=()=>randomBytes(10).toString('hex');
export async function exchangeTest({db,reader,writer,story,wait,login,report,shot}){
  const active=process.env.TRIPMATE_DISC_EXCHANGE!=='off';
  report.enabled=active;
  const actors=[writer,reader,await login(2),await login(4)];
  const ids=[story.id];
  for(const [i,body] of [
    'Hạ Long, đi thuyền buổi sớm. Nên mang nước vì bến xa, vé 80k.',
    'Hạ Long. Sáng đi bộ ra bãi biển sớm lúc 6h. Nên mua vé trước.',
    'Hạ Long, chèo kayak. Nên mang theo nước và mũ.',
  ].entries()){
    const post=await call(actors[i+1],'/v1/community',{operationId:key(),kind:'status',body,visibility:'public',
      placeIds:['ha-long'],mediaIds:[],guideId:null});
    ids.push(post.id);
  }
  await wait(600);
  for(let i=0;i<3;i++)if(!(await drain(db,{batch:12})).length)break;
  const items=async()=>(await db.getAll(...ids.map(id=>itemRef(db,'post',id)))).map(doc=>doc.data());
  const initial=await items();
  assert.equal(new Set(initial.map(item=>item.owner)).size,4);
  const feed=actor=>call(actor,'/v1/discovery?'+new URLSearchParams({session:key(),destination:'Hạ Long'}));
  const displays=[];
  for(const actor of actors){
    const page=await feed(actor);
    const rows=ids.map(id=>page.items.find(entry=>entry.id===id));
    assert(rows.every(Boolean),'each public post must be available');
    displays.push(rows.map(r=>r.display));
  }
  await wait(1050);
  const save=(i,j,enabled)=>call(actors[i],'/v1/saved/post/'+ids[j],
    {enabled,...enabled?{display:displays[i][j]}:{}},'PUT');
  for(const [i,actor] of actors.entries()){
    const events=displays[i].map(display=>({display,action:'seen'}));
    await call(actor,'/v1/discovery/feedback',{events});
    for(let j=0;j<ids.length;j++)if(j!==i)await save(i,j,true);
  }
  const meter=installMeter();
  try{
    report.cost=meter.start();
    report.batch=await compact(db);
  }finally{meter.end();meter.close()}
  assert.equal(report.batch.flushed,12);
  const measure=(item,now=Date.now())=>{
    const buckets=item.buckets;
    const ordinary=Object.fromEntries(Object.entries(buckets).map(([id,{exchange,...rest}])=>[id,rest]));
    return {counts:totals(buckets,now),matched:Object.values(buckets).reduce((s,x)=>s+(x.exchange??0),0),
      raw:responseEvidence(ordinary,now).conversion,adjusted:responseEvidence(buckets,now).conversion};
  };
  const after=await items();
  report.exchange=after.map(item=>measure(item));
  for(const [i,row] of report.exchange.entries()){
    assert.equal(row.matched,active?3:0);
    assert.equal(row.counts.views,3);
    assert.equal(row.counts.kept,3);
    if(active)assert(Math.abs(row.adjusted-(.42+(row.raw-.42)/2))<1e-10);
    else assert.equal(row.adjusted,row.raw);
    assert.deepEqual(after[i].summary,initial[i].summary);
    assert.equal(after[i].rank,initial[i].rank);
  }
  assert(!JSON.stringify(await feed(reader)).match(/exchange|buckets|savedAt|beta2-demo/));
  for(const actor of (await db.collection('discFeedback').get()).docs){
    assert(!JSON.stringify(actor.data()).match(/exchange|author|peer|beta2-demo/));
  }
  assert.equal((await compact(db)).flushed,0);
  if(!active)return;
  const reviewer=await login(3),fourth=await login(5);
  const admin='/v1/discovery/admin';
  const lookup={kind:'post',id:story.id,generation:initial[0].generation,revision:0};
  const summary=(actor,status=200,body=lookup)=>call(actor,admin+'/evidence',body,'POST',status);
  await summary(reader,403);
  process.env.TRIPMATE_DISC_OPERATOR='beta2-demo-ux4';
  await summary(writer,403);
  await summary(reviewer,409,{...lookup,revision:1});
  await summary(reviewer,409,{...lookup,generation:key()});
  const status=reports=>({reports,limitedLift:true});
  assert.deepEqual(await summary(reviewer),status('none'));
  const incident={type:'post',targetId:story.id,reason:'Lý do kiểm thử riêng không được công bố.',operationId:key()};
  const notify=(actor,row=incident)=>call(actor,'/v1/account/reports',row);
  await notify(reader);await notify(reader);
  await notify(reader,{...incident,operationId:key()});
  assert.deepEqual(await summary(reviewer),status('pending'));
  for(const actor of [actors[2],actors[3],fourth])await notify(actor,{...incident,operationId:key()});
  const reports=await db.collection('beta2Reports').where('targetId','==',story.id).get();
  assert.equal(reports.size,5);
  assert(reports.docs.every(doc=>doc.get('status')==='requested'));
  assert.deepEqual(await items(),after);
  assert((await feed(reader)).items.some(item=>item.id===story.id));
  const evidence=installMeter();
  try{
    report.reviewCost=evidence.start();
    assert.deepEqual(await summary(reviewer),status('clustered'));
  }finally{evidence.end();evidence.close()}
  assert.equal(report.reviewCost.writes,0);
  const tab=reviewer.tab;
  tab.setDefaultTimeout(10000);
  await tab.setViewportSize({width:390,height:844});
  let checks=0;
  tab.on('request',r=>{if(r.url().endsWith(admin+'/evidence'))checks++});
  await tab.goto('/settings/discovery-review');
  const card=tab.locator('.tm-disc-review article').filter({hasText:'Sáng sớm trên boong tàu'});
  await card.waitFor();
  assert.match(await card.innerText(),/Điểm rủi ro \d+\/100/);
  assert.equal(checks,0);
  await card.getByRole('button',{name:'Kiểm tra phản hồi',exact:true}).press('Enter');
  const notice=card.getByText(/Nhiều báo cáo đến gần nhau/);
  await notice.waitFor();
  assert.equal(checks,1);
  await card.getByText(/được tính nhẹ hơn/).waitFor();
  assert(!(await card.innerText()).includes(incident.reason));
  await notice.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await wait(350);await shot('cluster',tab);
  await tab.setViewportSize({width:320,height:800});
  await tab.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await tab.addStyleTag({content:'html{font-size:125%!important}'});
  await notice.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await wait(300);await shot('large',tab);
  await call(reviewer,'/v1/profiles/demo-companion/block',{enabled:true},'PUT');
  await summary(reviewer,404);
  const recheck=tab.waitForResponse(r=>r.url().endsWith(admin+'/evidence'));
  await card.getByRole('button',{name:'Kiểm tra lại phản hồi'}).click();
  assert.equal((await recheck).status(),404);
  await card.waitFor({state:'detached'});
  await call(reviewer,'/v1/profiles/demo-companion/block',{enabled:false},'PUT');
  assert.deepEqual(await summary(reviewer),status('clustered'));
  const seed=db.batch();
  for(let i=0;i<36;i++)seed.create(db.collection('beta2Reports').doc(),{type:'post',targetId:story.id,uid:'fixture-'+i,
    status:'requested',createdAt:Date.now()});
  await seed.commit();
  assert.deepEqual(await summary(reviewer),status('partial'));
  report.reports={requests:6,queued:5,distinct:4,grouped:true,partial:true,unchanged:true,blocked:true,staleDenied:true};
  await save(1,0,false);
  await compact(db);
  report.undo=measure((await items())[0]);
  assert.equal(report.undo.matched,2);
  assert.equal(report.undo.raw,report.undo.adjusted);
  assert.equal(report.undo.counts.kept,2);
  for(let i=0;i<3;i++){await save(1,0,true);await save(1,0,false)}
  await compact(db);
  assert.deepEqual(measure((await items())[0]),report.undo);
  report.stable=true;
  assert(report.screens.every(s=>!s.overflow));
}
