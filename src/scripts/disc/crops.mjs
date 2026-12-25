import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,randomBytes} from 'node:crypto';
import sharp from 'sharp';
import {makePhotoPost,call} from '../m6-pilot.mjs';
import {processJob} from '../../services/api/src/disc/worker.ts';
import {itemRef,jobRef} from '../../services/api/src/disc/outbox.ts';
import {visualKey,similarCover} from '../../services/api/src/disc/crops.ts';
import {distance} from '../../services/api/src/disc/evidence.ts';
import {publicPool} from '../../services/api/src/disc/feed.ts';
import {diversify,standard} from '../../services/api/src/disc/rank.ts';

export async function cropTest({db,reader,writer,login,wait,report,model}){
  const second=await login(2),third=await login(3);
  const photo=await readFile('scripts/disc/fixtures/ta-xua.webp');
  const {width,height}=await sharp(photo).metadata();
  const dx=Math.round(width*.1),dy=Math.round(height*.1);
  const variant=await sharp(photo).extract({left:dx,top:dy,width:width-2*dx,height:height-2*dy})
    .resize(480).webp({quality:78}).toBuffer();
  const create=(actor,file,place,body,credit)=>makePhotoPost(actor,{placeIds:[],location:place,body,files:[[file,credit]]});
  const common='Săn mây trên đồi. Nên mang theo áo khoác, đi bộ lúc 5h và hỏi đường trước khi đi.';
  const credit='Tà Xùa · Linh Pham · CC0';
  const input=[
    await create(writer,photo,'Tà Xùa',common+' Mình đợi bình minh ở Tà Xùa.',credit),
    await create(second,variant,'Tà Xùa',common+' Buổi sớm trên núi ở Tà Xùa.',credit+' · cắt giữa'),
    await create(third,'cau-dat','Cầu Đất','Săn mây buổi sáng trên đồi. Đi bộ lúc 6h, nên mang nước theo.','Đồi chè Cầu Đất'),
  ];
  const ids=input.map(r=>r.id);
  await wait(600);
  const work=[];
  for(const id of ids){
    const outcome=await processJob(db,jobRef(db,'post',id).id,{model});
    assert.equal(outcome.result,'ready');
    work.push({bytes:outcome.bytes,attempted:outcome.attempted});
  }
  const topic='Thiên nhiên';
  const pool=await publicPool(db,standard,{kind:'topic',key:topic});
  const trio=ids.map(id=>pool.candidates.find(c=>c.id===id));
  const rows=(await db.getAll(...ids.map(id=>itemRef(db,'post',id)))).map(doc=>doc.data());
  report.states=rows.map(r=>({state:r.summary.state,topic:r.summary.topics.includes(topic),hasKey:!!r.cropKey}));
  assert(trio.every(Boolean),JSON.stringify(report.states));
  assert.equal(new Set(trio.map(c=>c.author)).size,3);
  const [a,b,c]=trio.map(row=>visualKey(row.hash,row.cropKey));
  assert(distance(trio[0].hash,trio[1].hash)>=9);
  assert(similarCover(a,b));
  assert(!similarCover(a,c));
  // Compare the same three actual candidates, first on a controlled quality
  // gradient (only in memory), then unmodified through authenticated pages.
  const viewer={version:0,personalized:false,prefer:[],less:[],hidden:[],authors:[]};
  const sample=trio.map((item,i)=>({...item,quality:[96,94,80][i],combined:undefined,scene:undefined,
    useful:undefined,conversion:undefined,newcomer:false,topics:[topic],type:'story',createdAt:10}));
  const order=candidates=>diversify(candidates,viewer,'sample',10).map(r=>ids.indexOf(r.item.id));
  const off=order(sample.map(({cropKey,...item})=>item)),on=order(sample);
  assert.deepEqual(off,[0,1,2]);assert.deepEqual(on,[0,2,1]);
  const pages=async(onFirst)=>{
    const session=randomUUID(),seen=[];
    let cursor,count=0;
    do{
      const args=new URLSearchParams({topic,session,limit:'1',...(cursor?{cursor}:{})});
      const page=await call(reader,'/v1/discovery?'+args);
      assert(!page.fallback);
      assert(!JSON.stringify(page).includes('cropKey'));
      for(const row of trio)assert(!JSON.stringify(page).includes(row.cropKey));
      for(const card of page.items)if(ids.includes(card.id))seen.push(ids.indexOf(card.id));
      cursor=page.nextCursor;
      if(++count===1 && onFirst)await onFirst(seen);
      assert(count<40);
    }while(cursor);
    return {seen,count};
  };
  const before=await pages();
  assert.deepEqual([...before.seen].sort(),[0,1,2]);
  let withdrawn;
  const after=await pages(async first=>{
    withdrawn=first.includes(1)?0:1;
    const actor=withdrawn?second:writer;
    await call(actor,'/v1/posts/'+ids[withdrawn],{operationId:randomBytes(10).toString('hex'),baseRevision:0,
      visibility:'public',body:common,distribute:false},'PATCH');
    assert(!(await itemRef(db,'post',ids[withdrawn]).get()).exists);
  });
  assert.deepEqual([...after.seen].sort(),[0,1,2].filter(n=>n!==withdrawn));
  report.crops={work,authors:3,controlled:{off,on},before,withdrawn,after,privateKeys:true};
}
