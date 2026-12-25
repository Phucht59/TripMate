import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call,makePhotoPost} from '../m6-pilot.mjs';
import {processJob} from '../../services/api/src/disc/worker.ts';
import {itemRef,jobRef} from '../../services/api/src/disc/outbox.ts';

const key=()=>randomBytes(10).toString('hex');
export async function marketingTest({db,reader,writer,wait,report,load}){
  const promotion='Không nên mua tour ngoài bến. Inbox mình đặt tour ngay https://example.org/book';
  const advice='Nên đi bộ quanh hồ Xuân Hương lúc 6h rồi ghé ga Đà Lạt. Mình mua tour hết 399k/người, nên hỏi giá trước.';
  const copy='Đà Lạt buổi sáng. Nên ghé ga rồi đi bộ ngắm bình minh lúc 5h. ';
  const guideData={title:'Bình minh ở Đà Lạt',destination:'Đà Lạt',summary:copy.repeat(4),
    visibility:'public',itinerary:[{label:'Ngày 1',placeIds:['da-lat','ga-da-lat','cau-dat']}]};
  const guide=await call(writer,'/v1/guides',{...guideData,tips:promotion,operationId:key()});
  const post=await makePhotoPost(writer,{files:Array(3).fill(['m6-morning','Bình minh']),body:copy+promotion,placeIds:['da-lat']});
  const route=(kind,id)=>'/v1/'+kind+'s/'+id;
  const discover=async(kind,id)=>{
    const path=kind==='post'?'/v1/community?mode=discovery':'/v1/guides?discovery=1';
    const listed=async suffix=>(await call(reader,path+suffix)).items.some(x=>x.id===id);
    return {grid:(await load()).items.some(c=>c.id===id),search:await listed('&query=Da%20Lat'),place:await listed('&placeId=da-lat')};
  };
  const entries=[['guide',guide.id],['post',post.id]];
  const absent={grid:false,search:false,place:false};
  const evidence=[];
  await wait(650);
  for(const [kind,id] of entries){
    assert.equal((await call(reader,route(kind,id))).id,id);
    const pending=await discover(kind,id);
    const job=await processJob(db,jobRef(db,kind,id).id);
    const ref=itemRef(db,kind,id);
    const info=(await ref.get()).data();
    assert(info);
    const limited=await discover(kind,id);
    console.log(kind,{pending,limited,state:info.summary.state});
    assert.deepEqual(limited,absent);
    assert.deepEqual(pending,absent);
    assert.equal(job.bytes,0);
    assert.equal(info.summary.state,'limited');
    assert(!info.summary.featured);
    const status='/v1/discovery/mine?kind='+kind+'&id='+id;
    const own=await call(writer,status);
    assert.equal(own.category,'commercial-review');
    await call(reader,status,undefined,'GET',404);
    const appeal={kind,id,generation:own.generation};
    await call(writer,'/v1/discovery/appeal',appeal);
    assert((await call(writer,status)).appeal);
    assert.deepEqual(await discover(kind,id),absent);
    if(kind==='post')await call(writer,route(kind,id),{baseRevision:0,visibility:'public',body:advice,operationId:key()},'PATCH');
    else await call(writer,'/v1/guides',{...guideData,summary:copy,tips:advice,operationId:key(),guideId:id});
    assert.deepEqual(await discover(kind,id),absent);
    await wait(600);
    const clean=await processJob(db,jobRef(db,kind,id).id);
    assert.equal(clean.result,'ready');
    const restored=await discover(kind,id);
    assert(restored.search && restored.place);
    assert.equal((await call(writer,status)).appeal,false);
    await call(writer,'/v1/discovery/appeal',appeal,'POST',404);
    evidence.push({kind,pending,limited,bytes:job.bytes,appeal:true,restored});
  }
  report.marketing=evidence;
}
