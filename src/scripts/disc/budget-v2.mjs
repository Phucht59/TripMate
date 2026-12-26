import assert from 'node:assert/strict';
import {baseline,current,reserve,release} from '../../services/api/src/disc/limits.ts';
import {pilot,makePhotoPost,call} from '../m6-pilot.mjs';
import {jobRef,itemRef} from '../../services/api/src/disc/outbox.ts';
import {processJob} from '../../services/api/src/disc/worker.ts';

export async function budget(ctx){
  const {db,wait,report,model}=ctx;
  assert.equal(process.env.TRIPMATE_DISC_FAIR,'on');
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  const meter=db.doc('discControl/load'),control=current(db);
  const day=Date.UTC(2026,11,8),set=async limit=>control.set({revision:1,value:{...baseline,limits:{...baseline.limits,inferencesPerDay:limit}}});
  await set(2000);
  const take=async(owner,images=1,t=day)=>{
    const slot=await reserve(db,{owner,bytes:10,images},t);
    if(slot.token)await release(db,slot.token);
    return slot.infer;
  };
  for(let i=0;i<6;i++)assert(await take('test-a',4));
  assert.equal(await take('test-a'),false);
  assert.equal(await take('test-b'),true);
  const today=(await meter.get()).data();assert.equal(today.images,25);
  assert(!JSON.stringify(today).includes('test-a'));
  await meter.update({images:239});
  const last=await Promise.all(['reader-a','reader-b'].map(id=>take(id)));
  assert.equal(last.filter(Boolean).length,1);
  assert.equal((await meter.get()).get('images'),240);
  assert.equal(await take('reader-c'),false);
  assert(await take('test-a',1,day+86400000));
  report.quota={singleAuthor:24,anotherAuthor:true,lastSlot:last,cap:240,reset:true};
  await set(240);
  process.env.TRIPMATE_DISC_SELECTIVE='on';
  const {writer}=await pilot(ctx);
  const text='Sáng sớm ở Đà Lạt, săn mây, nên đi bộ lúc 5h, mang theo nước.';
  const post=async body=>makePhotoPost(writer,{body,files:[['m6-morning','Hồ Xuân Hương · Diane Selwyn']],placeIds:['da-lat']});
  const first=await post(text),second=await post('🌄');
  const run=(id,enc=model)=>processJob(db,jobRef(db,'post',id).id,{model:enc});
  await wait(650);
  const skip=await run(first.id);
  const rich=await run(second.id);
  assert.equal(skip.attempted,0);assert.equal(rich.attempted,1);
  const edit=async id=>call(writer,'/v1/posts/'+id,{operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),
    baseRevision:0,visibility:'public',body:'Bình minh trên hồ lúc 6h, nên đi bộ.'},'PATCH');
  await edit(first.id);await edit(second.id);await wait(640);
  const again=await run(first.id),retained=await run(second.id);
  assert.equal(again.attempted,0);assert.equal(retained.attempted,0);
  assert.equal((await itemRef(db,'post',second.id).get()).get('summary.model'),model.version);
  const duplicated=await run(second.id);
  assert.equal(duplicated.result,'skipped');
  report.selection={skip,rich,again,retained,duplicated};
}
