import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {installMeter} from '../m6-meter.mjs';
import {call} from '../m6-pilot.mjs';
import {joinPlan,key,newPlan,ownerOf} from './trip-fixture.mjs';

// Count actual SDK operations made by the loopback authority, not billed units.
// Each sample includes a fresh authenticated read, response and JSON parse.
async function measure(fn,verify){
  const meter=installMeter({trackRepeated:true});
  const samples=[];
  try{
    for(let index=0;index<32;index++){
      const start=performance.now(),ops=meter.start();
      const value=await fn();
      meter.end();
      const elapsed=performance.now()-start;
      verify(value);
      assert.equal(ops.writes,0);
      assert(ops.keys+ops.queries>0);
      samples.push({...ops,bytes:Buffer.byteLength(JSON.stringify(value)),ms:elapsed});
    }
  }finally{meter.close()}
  const times=samples.map(x=>x.ms).sort((a,b)=>a-b);
  const per1000=Object.fromEntries(Object.keys(samples[0]).filter(k=>k!=='ms')
    .map(k=>[k,Math.round(1000*samples.reduce((s,x)=>s+x[k],0)/samples.length)]));
  return {n:samples.length,medianMs:Math.round((times[15]+times[16])/2),p95Ms:Math.round(times[Math.ceil(times.length*.95)-1]),per1000};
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
  const actors=[],refs=[],suffix=key();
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
    await add({title:'Điểm số 1'});
    const before=await phase(1,1);
    for(const [i,role] of [[1,'EDITOR'],[2,'COMPANION'],[3,'VIEWER']]){
      const actor=await joinPlan(owner,login,trip,i,role);
      actors.push(actor);
      await actor.tab.context().close();
    }
    await create(96);
    for(let i=2;i<=20;i++)await add({title:'Điểm số '+i});
    const after=await phase(20,4);
    await record({id:'C18',width,client:'loopback',scope:'serial HTTP JSON',before,after,vision:false});
  }finally{
    await Promise.all(actors.map(a=>a.tab.context().close()));
    const batch=db.batch();
    for(const ref of refs)batch.delete(ref);
    await batch.commit();
    await call(owner,trip,{operationId:key(),baseRevision:(await read()).trip.revision},'DELETE');
  }
}
