import assert from 'node:assert/strict';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {enabled} from '../../services/api/src/disc/outbox.ts';
import {day,lifetime} from '../../services/api/src/disc/learning.ts';
import {sweep} from '../../services/api/src/disc/feedback.ts';
import {installMeter} from '../m6-meter.mjs';

const pref=(db,id)=>db.doc('beta2Accounts/retention-'+id+'/settings/discovery');
const receipt=(db,id)=>db.doc('discFeedback/retention-'+id);
function check(db){
  assert(enabled() && db===getFirebaseAdmin().db);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
}
export async function retentionTest({db,report}){
  check(db);
  const now=Date.now(),old=now-lifetime,active=now-3600000;
  const expired={key:'expired',topics:['Đi bộ'],recent:now-21600000,kept:now-30*day};
  const saved={key:'saved',topics:['Biển đảo'],recent:old,kept:active};
  const row=seen=>({id:'test',kind:'post',seen,open:0,map:false,saved:false,sent:{views:1,opens:0,planned:0,converted:0,kept:0}});
  const visit=start=>({start,last:start,places:[],trial:false,openedPlace:false});
  const batch=db.batch();
  for(let i=0;i<47;i++){
    batch.create(receipt(db,i),{rows:[row(old)],visits:[visit(old)],expires:now});
    batch.create(pref(db,i),{version:i,personalized:i%2===0,learning:[expired,saved],discExpiry:now});
  }
  batch.create(pref(db,'repair'),{personalized:true,learning:[{...saved,recent:0}],discExpiry:old});
  batch.create(receipt(db,'mix'),{rows:[row(old),row(active)],visits:[visit(old),visit(active)],expires:old});
  batch.create(receipt(db,'fresh'),{rows:[row(active)],visits:[visit(active)],expires:active+lifetime});
  const unrelated=[];
  for(let i=0;i<21;i++){
    const ref=db.doc('beta2Accounts/other-'+i+'/settings/unrelated');
    batch.create(ref,{discExpiry:old-1,learning:[expired],keep:true});
    unrelated.push(ref);
  }
  await batch.commit();
  const meter=installMeter();
  const measure=async (label,limit)=>{
    const sdk=meter.start();
    try{
      const result=await sweep(db,now,limit);
      return report[label]={result,sdk};
    }finally{meter.end()}
  };
  try{
    for(const limit of [0,33,1.1])await assert.rejects(sweep(db,now,limit),RangeError);
    const initial=await measure('interrupted',1);
    assert.deepEqual(initial.result,{expired:20,profiles:0,skipped:20,batches:1,more:true});
    const flag=process.env.TRIPMATE_DISC;
    process.env.TRIPMATE_DISC='off';
    try{
      const next=await measure('cleanup');
      assert.deepEqual(next.result,{expired:28,profiles:48,skipped:1,batches:3,more:false});
    }finally{process.env.TRIPMATE_DISC=flag}
    const [receipts,profiles]=await Promise.all([
      db.getAll(...Array.from({length:47},(_,i)=>receipt(db,i))),
      db.getAll(...Array.from({length:47},(_,i)=>pref(db,i))),
    ]);
    const stale=receipts.filter(r=>r.exists).length;
    const retained=profiles.filter(p=>p.get('learning')?.some(x=>x.key==='expired')).length;
    report.backlog={stale,retained};
    assert.deepEqual(report.backlog,{stale:0,retained:0});
    for(const [i,p] of profiles.entries()){
      assert.equal(p.get('version'),i);
      const keep=i%2===0;
      assert.deepEqual(p.get('learning'),keep?[{...saved,recent:0}]:undefined);
      assert.equal(p.get('discExpiry'),keep?active+30*day:undefined);
    }
    const mix=(await receipt(db,'mix').get()).data();
    assert.deepEqual(mix,{rows:[row(active)],visits:[visit(active)],expires:active+lifetime});
    assert.deepEqual((await receipt(db,'fresh').get()).data(),mix);
    assert.equal((await pref(db,'repair').get()).get('discExpiry'),active+30*day);
    for(const d of await db.getAll(...unrelated))assert.deepEqual(d.data(),{discExpiry:old-1,learning:[expired],keep:true});
    const again=await measure('repeat');
    assert.equal(again.sdk.writes,0);
    report.checks={optOut:23,kept:24,unrelated:21,mixedReceipt:true,repairedDeadline:true};
  }finally{meter.close()}
}
