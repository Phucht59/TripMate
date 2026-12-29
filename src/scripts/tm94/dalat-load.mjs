import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {installMeter} from '../m6-meter.mjs';
import {call} from '../m6-pilot.mjs';
import {joinPlan,key,newPlan,ownerOf} from './trip-fixture.mjs';
import {reportLoad,singleRangeBound} from './load-accounting.mjs';

// Count actual SDK operations made by the loopback authority, not billed units.
// A shared meter covers one batch at a time. Keys read by two different users
// are not evidence of duplicate work within one request.
async function measure(fn,verify,clients=[undefined]){
  const meter=installMeter({trackRepeated:clients.length===1,trackEmptyQueries:true,singleRangeBound});
  const completed=[],denied=[],totals={},n=32;
  assert.equal(n%clients.length,0);
  try{
    for(let index=0;index<n;index+=clients.length){
      const ops=meter.start();
      // Even if a request fails, drain the others before ending the meter,
      // destroying the trip or starting another permission check.
      const group=await Promise.allSettled(clients.map(async actor=>{
        const start=performance.now();
        const value=await fn(actor);
        return {value,ms:performance.now()-start};
      }));
      meter.end();
      assert.equal(ops.writes,0);
      assert(ops.keys+ops.queries>0);
      assert.equal(ops.found+ops.missing,ops.keys);
      assert(ops.emptyQueries>=0 && ops.emptyQueries<=ops.queries);
      assert(ops.boundedQueries>=0 && ops.boundedQueries<=ops.queries);
      assert(ops.results>=ops.queries-ops.emptyQueries);
      for(const [key,count] of Object.entries(ops))totals[key]=(totals[key]??0)+count;
      for(const [i,r] of group.entries()){
        if(r.status==='rejected')throw r.reason;
        const result=verify(r.value.value,i);
        totals.bytes=(totals.bytes??0)+Buffer.byteLength(JSON.stringify(r.value.value));
        (result==='denied'?denied:completed).push(r.value.ms);
      }
    }
  }finally{meter.close()}
  assert.equal(completed.length+denied.length,n);
  return {concurrent:clients.length,...reportLoad(totals,completed,denied)};
}
export async function checkLoad({p,baseURL,login,record},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(process.env.TRIPMATE_DISC_VISION,'off');
  assert.equal(baseURL,'https://127.0.0.1:4173');
  assert(usesFirebaseEmulators());
  const {db,projectId}=getFirebaseAdmin();
  assert.equal(projectId,'demo-tripmate-foundation');
  const owner=await ownerOf(p);
  const {trip,add,read}=await newPlan(owner);
  const actors=[],refs=[],suffix=key(),stopId=key(),note='C18-'+key();
  await p.goto('/privacy.html');
  const create=async n=>{
    const batch=db.batch();
    for(let i=0;i<n;i++){
      const id='0000c18-'+suffix+'-'+String(refs.length).padStart(3,'0');
      const author=['owner','companion','viewer','ux4'][i%4];
      const ref=db.doc('beta2Posts/'+id);
      batch.create(ref,{uid:'beta2-demo-'+author,body:'Thử tải tại Đà Lạt '+i,createdAt:Date.now()-i,
        kind:'status',visibility:'public',mediaIds:[],placeIds:['da-lat'],guideId:null,heartCount:0});
      refs.push(ref);
    }
    await batch.commit();
  };
  const phase=async(stops,members)=>{
    const feed=await measure(()=>call(owner,'/v1/community?mode=for-you'),page=>assert(page.items.some(item=>item.id.includes(suffix))));
    const plan=await measure(read,page=>assert.equal(page.activities.length,stops));
    const roster=await measure(()=>call(owner,trip+'/members'),page=>assert.equal(page.items.length,members));
    return {addedPosts:refs.length,stops,members,feed,plan,roster};
  };
  try{
    await create(4);
    await add({title:'Điểm số 1'},note,stopId);
    const before=await phase(1,1);
    for(const [i,role] of [[1,'EDITOR'],[2,'COMPANION'],[3,'VIEWER']]){
      const actor=await joinPlan(owner,login,trip,i,role);
      actors.push(actor);
      await actor.tab.goto('/privacy.html');
    }
    await create(96);
    for(let i=2;i<=20;i++)await add({title:'Điểm số '+i});
    const after=await phase(20,4);
    const clients=[owner,...actors],roles=['OWNER','EDITOR','COMPANION','VIEWER'];
    assert.equal(new Set(clients.map(a=>a.tab.context())).size,4);
    const feed=await measure(a=>call(a,'/v1/community?mode=for-you'),page=>{
      assert(page.items.some(item=>item.id.includes(suffix)));
      assert(!JSON.stringify(page).includes(note));
    },clients);
    const plan=await measure(read,(page,i)=>{
      assert.equal(page.role,roles[i]);
      assert.equal(page.activities.length,20);
      assert(!JSON.stringify(page).includes(note));
    },clients);
    const roster=await measure(a=>call(a,trip+'/members',undefined,'GET',a===actors[2]?404:200),(page,i)=>{
      if(i===3)assert(!page.items);
      else assert.deepEqual(page.items.map(row=>row.role).sort(),[...roles].sort());
      assert(!JSON.stringify(page).includes(note));
      if(i===3)return 'denied';
    },clients);
    const personal=await measure(a=>call(a,trip+'/private',undefined,'GET',a===actors[2]?404:200),(page,i)=>{
      if(i===3)assert(!page.stopNotes);
      else assert.deepEqual(page.stopNotes,i===0?{[stopId]:note}:{});
      assert.equal(JSON.stringify(page).includes(note),i===0);
      if(i===3)return 'denied';
    },clients);
    assert.equal(roster.denied,roster.n/clients.length);
    assert.equal(personal.denied,personal.n/clients.length);
    await record({id:'C18',width,client:'loopback',scope:'serial and parallel HTTP JSON',before,after,
      parallel:{roles,feed,plan,roster,personal,expectedViewer404:(roster.n+personal.n)/clients.length},vision:false});
  }finally{
    await Promise.all(actors.map(a=>a.tab.context().close()));
    const batch=db.batch();
    for(const ref of refs)batch.delete(ref);
    await batch.commit();
    await call(owner,trip,{operationId:key(),baseRevision:(await read()).trip.revision},'DELETE');
  }
}
