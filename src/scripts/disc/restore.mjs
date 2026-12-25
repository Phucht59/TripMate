import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {backfill,drain} from '../../services/api/src/disc/worker.ts';
import {itemRef,jobRef} from '../../services/api/src/disc/outbox.ts';
const key=()=>randomBytes(10).toString('hex');
export async function restoreTest({db,reader,writer,story,wait,report,model,metrics,load}){
  await wait(600);
  await drain(db,{batch:12,model});
  const ref=itemRef(db,'post',story.id);
  const path='/v1/posts/'+story.id;
  const saved='/v1/saved/post/'+story.id;
  await call(reader,saved,{enabled:true},'PUT');
  const input={operationId:key(),title:'Kiểm tra khôi phục',destination:'Hạ Long',timezone:'Asia/Ho_Chi_Minh',
    startDate:null,endDate:null,savedPlaceIds:[],postPlaces:{postId:story.id,placeIds:['ha-long']}};
  const trip=await call(reader,'/v1/trips',input);
  const baseline=await call(reader,'/v1/trips/'+trip.id);
  const bookmark=await call(reader,saved);
  assert(bookmark);
  const resume=async epoch=>{
    const steps=[];
    for(let i=0;i<50;i++){
      const row=await backfill(db,'post',2,epoch);
      steps.push(row);
      if(row.done)return steps;
    }
    assert.fail('checkpoint did not converge');
  };
  const initial=await resume(0);
  await wait(600);
  const seed=await drain(db,{batch:12,model});
  assert(seed.every(job=>!['retry','failed','partial'].includes(job.result)));
  const before=metrics.length;
  const version=(await ref.get()).get('generation');
  process.env.TRIPMATE_DISC='off';
  await call(reader,'/v1/discovery?session='+key(),undefined,'GET',404);
  assert.deepEqual((await call(reader,path)).mediaIds,story.mediaIds);
  assert.deepEqual(await call(reader,saved),bookmark);
  await call(writer,path,{operationId:key(),visibility:'public',baseRevision:0,
    body:'Hạ Long. Đi thuyền nên hỏi giá trước, 5h30 ngắm bình minh rồi chèo kayak.'},'PATCH');
  const fresh=await call(writer,'/v1/community',{operationId:key(),visibility:'public',kind:'status',placeIds:['ha-long'],
    body:'Hạ Long. Nên đi bộ ra bến lúc 6h, hỏi giá thuê kayak trước, 80k một giờ.',guideId:null,mediaIds:[]});
  assert(!(await jobRef(db,'post',fresh.id).get()).exists);
  process.env.TRIPMATE_DISC='on';
  assert(!(await load()).items.some(x=>x.id===story.id));
  const first=await backfill(db,'post',2,1);
  assert.equal(first.done,false);
  const checkpoint=db.doc('discCheckpoints/post');
  const snapshot=(await checkpoint.get()).data();
  process.env.TRIPMATE_DISC='off';
  await assert.rejects(backfill(db,'post',2,1));
  assert.deepEqual((await checkpoint.get()).data(),snapshot);
  process.env.TRIPMATE_DISC='on';
  const steps=[first,...await resume(1)];
  assert((await jobRef(db,'post',fresh.id).get()).exists);
  assert((await jobRef(db,'post',story.id).get()).exists);
  assert.equal((await backfill(db,'post',2,0)).queued,0);
  await wait(600);
  const work=await drain(db,{batch:12,model});
  report.inspection={seed,work,initial,steps};
  assert.equal(metrics.length,before);
  assert(work.some(x=>x.reused===3 && x.bytes===0));
  assert.notEqual((await ref.get()).get('generation'),version);
  assert((await itemRef(db,'post',fresh.id).get()).exists);
  assert.deepEqual((await call(reader,path)).mediaIds,story.mediaIds);
  assert(await call(reader,saved));
  assert.deepEqual((await call(reader,'/v1/trips/'+trip.id)).activities,baseline.activities);
  const retry=await call(reader,'/v1/trips',input);
  assert.equal(retry.id,trip.id);
  assert.equal((await resume(2)).reduce((n,x)=>n+x.queued,0),0);
  assert.equal((await drain(db,{model})).length,0);
  // A text policy change invalidates a projection, not the underlying pixels.
  const stable=await ref.get();
  const beforePolicy=metrics.length;
  await ref.update({'summary.languageVersion':'retired',sourceKey:'old-language'});
  assert(!(await load()).items.some(c=>c.id===story.id));
  const search=async()=> (await call(reader,'/v1/community?mode=discovery&query=Ha%20Long')).items.some(c=>c.id===story.id);
  assert(!await search());
  const refresh=await resume(3);
  assert.equal(refresh.reduce((n,x)=>n+x.queued,0),1);
  await wait(600);
  const next=await drain(db,{batch:12,model});
  assert.equal(next.length,1);
  assert.equal(next[0].bytes,0);assert.equal(next[0].reused,3);
  assert.equal(metrics.length,beforePolicy);
  assert.equal((await ref.get()).get('summary.languageVersion'),stable.get('summary.languageVersion'));
  assert(await search());
  report.textPolicy={held:true,queued:1,reused:3,additionalEncoderCalls:0,bytes:0,restored:true};
  // A preprocessing change requires a new frame, unlike the text-only migration.
  const frames=(await ref.get()).get('photos');
  const starting=metrics.length;
  await ref.update({photos:frames.map(f=>({...f,preprocess:'retired'})),sourceKey:'old-frame'});
  assert(!(await load()).items.some(c=>c.id===story.id));
  assert(!await search());
  assert.equal((await resume(4)).reduce((n,x)=>n+x.queued,0),1);
  await wait(600);
  const migrated=await drain(db,{batch:12,model});
  assert.equal(migrated.length,1);
  assert.equal(migrated[0].result,'ready');
  assert.equal(migrated[0].reused,0);
  assert.equal(migrated[0].attempted,3);
  assert.equal(metrics.length,starting+1);
  assert.deepEqual((await ref.get()).get('photos'),frames);
  assert(await search());
  assert.equal((await resume(5)).reduce((n,x)=>n+x.queued,0),0);
  report.preprocess={held:true,queued:1,renewed:migrated[0].attempted,restored:true,repeat:0};
  report.restore={initial:initial.length,resumed:steps.length,work,duplicateJobs:0,additionalEncoderCalls:0,bookmark:true,order:true,trip:true};
}
