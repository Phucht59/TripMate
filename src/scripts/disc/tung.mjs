import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {drain} from '../../services/api/src/disc/worker.ts';
import {compact} from '../../services/api/src/disc/feedback.ts';
import {totals} from '../../services/api/src/disc/learning.ts';
const key=()=>randomBytes(10).toString('hex');

export async function tungTest({db,reader,writer,report,wait,load,p,shot}){
  await wait(600);await drain(db,{batch:12});
  const saved='/v1/saved/place/da-lat';
  const preexisting=!!await call(reader,saved);
  if(preexisting)await call(reader,saved,{enabled:false},'PUT');
  assert.equal(await call(reader,saved),null);
  const card=(await load()).items.find(x=>x.id==='da-lat' && x.kind==='place');
  assert(card);
  await wait(1050);
  await call(reader,'/v1/discovery/feedback',{events:['seen','open'].map(action=>({action,display:card.display}))});
  const source={place:'da-lat',note:'ca-phe',choice:'tung'};
  await p.setViewportSize({width:390,height:844});
  await p.goto('/places/da-lat?note=ca-phe');
  const note=p.locator('#note-ca-phe');
  await note.locator('input[value=tung]').check();await wait(350);await shot('choice');
  await call(reader,saved,{enabled:true},'PUT');
  const idea={operationId:key(),sources:[source],personalNote:''};
  const save=()=>call(reader,'/v1/saved-ideas',idea);
  await save();await save();
  const ideas=(await call(reader,'/v1/saved-ideas')).items;
  assert.equal(ideas.length,1);assert.deepEqual(ideas[0].source,source);
  assert.deepEqual((await call(writer,'/v1/saved-ideas')).items,[]);
  const trip=await call(reader,'/v1/trips',{operationId:key(),title:'Hai ngày bên hồ',destination:'Đà Lạt',
    timezone:'Asia/Ho_Chi_Minh',startDate:'2030-12-26',endDate:'2030-12-27',savedPlaceIds:[]});
  const route='/v1/trips/'+trip.id;
  const apply=(input,status=200)=>call(reader,route+'/apply',input,'POST',status);
  const stop={action:'save-stop',operationId:key(),stopId:key(),editorial:source,baseRevision:0,privateNote:'',
    fields:{title:'Cà phê Tùng',location:'Cà phê Tùng',placeId:null,time:null,date:null,dayIndex:null,sharedNote:''}};
  stop.baseRevision=(await call(reader,route)).trip.revision;
  const created=await apply(stop);
  await apply({...stop,operationId:key(),stopId:key(),baseRevision:created.revision},409);
  const scheduled={...stop,operationId:key(),baseRevision:created.revision,fields:{...stop.fields,time:'08:00',date:'2030-12-26'}};
  const result=await apply(scheduled);
  assert.equal((await apply(scheduled)).revision,result.revision);
  const plan=await call(reader,route);
  assert.equal(plan.activities.length,1);
  const only=plan.activities[0];
  assert.equal(only.title,'Cà phê Tùng');assert.equal(only.placeId,null);
  assert.equal(only.time,'08:00');assert.deepEqual(only.editorial,source);
  const stats=async()=>{
    await compact(db);
    return totals((await db.doc('discPlaces/da-lat').get()).get('buckets'),Date.now());
  };
  const funnel=await stats();
  assert.equal(funnel.converted,1);assert.equal(funnel.planned,1);assert.equal(funnel.kept,1);
  const receipts=(await db.collection('discFeedback').limit(1).get()).docs[0].get('rows');
  const claims=receipts.find(r=>r.id==='da-lat').plans;
  assert.equal(claims.filter(token=>token.endsWith('.schedule')).length,1);
  assert(!JSON.stringify(receipts).includes(trip.id));
  await call(reader,saved,{enabled:false},'PUT');
  const undo=await stats();
  assert.equal(undo.kept,0);assert.equal(undo.converted,1);
  report.tung={preexisting,source,bookmarkedParent:true,funnel,undo,retry:true,duplicateDenied:true,scheduled:1,privateNotesIsolated:true};
}
