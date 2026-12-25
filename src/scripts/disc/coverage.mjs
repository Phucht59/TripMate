import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {installMeter} from '../m6-meter.mjs';
import {seed} from './measure.mjs';
import {drain} from '../../services/api/src/disc/worker.ts';
import {invalidate,serve} from '../../services/api/src/disc/feed.ts';
import {itemRef,sourceRef} from '../../services/api/src/disc/outbox.ts';

const key=()=>randomBytes(10).toString('hex');
const day=86400000;
export async function coverageTest({db,reader,writer,wait,login,report,p,shot}){
  process.env.TRIPMATE_DISC_OPERATOR='beta2-demo-ux4';
  const operator=await login(3);
  const post=async(body,experience)=>(await call(writer,'/v1/community',{operationId:key(),kind:'status',body,experience,
    visibility:'public',placeIds:['hoi-an'],mediaIds:[],guideId:null})).id;
  const food=await post('Cao lầu Hội An, nên ăn sáng lúc 6h. Đi bộ qua phố cổ, gọi một phần 35k trước khi qua chợ.');
  const notice=await post('Phố cổ Hội An, lối vào hẹp.',{kind:'caution',month:'2025-10',
    recheckOn:new Date(Date.now()+day*10).toISOString().slice(0,10)});
  const base=Date.now()-60000;
  for(const id of [food,notice])await sourceRef(db,'post',id).update({createdAt:base-day});
  await wait(600);
  await drain(db,{batch:12});
  const owner=(await sourceRef(db,'post',food).get()).get('uid');
  const route='/v1/discovery/admin';
  const item=(await call(operator,route)).items.find(c=>c.id===notice);
  assert(item?.canVerify);
  const load=(actor,params,session=key())=>call(actor,'/v1/discovery?'+new URLSearchParams({session,...params}));
  const before={surface:'before',placeId:'hoi-an',limit:3},related={surface:'related',placeId:'hoi-an',limit:6};
  const match=(page,id)=>page.items.some(c=>c.id===id);
  assert(!match(await load(reader,before),notice));
  await call(operator,route+'/review',{id:notice,kind:'post',revision:item.revision,generation:item.generation,category:'recheck',
    action:'verify',reason:'Duyệt trường hợp đối chứng trên máy thử',until:Date.now()+300000});
  const account='/v1/account/discovery';
  const choices=await call(reader,account);
  await call(reader,account,{...choices,personalized:true,prefer:['Ẩm thực'],operationId:key()},'PUT');
  const scenarios={notice:before,related,topic:{topic:'Ẩm thực'},area:{destination:'Hội An'},personalized:{}};
  const measure=async()=>{
    invalidate(db);
    const result={};
    for(const [name,params] of Object.entries(scenarios)){
      const page=await load(reader,params);
      assert(!page.fallback);
      const target=name==='notice'?notice:food;
      result[name]=page.items.findIndex(c=>c.id===target)+1;
      if(name!=='notice')assert(!match(page,notice));
      if(name==='notice')assert(!match(page,food));
    }
    return result;
  };
  report.rank={};
  report.cost=[];
  report.rank.small=await measure();
  report.q=await Promise.all([food,notice].map(async id=>(await itemRef(db,'post',id).get()).get('rank')));
  for(const n of [64,640]){
    await seed(db,owner,n===64?0:64,n,base);
    report.rank[n]=await measure();
    await compare(db,n,scenarios,food,notice,report);
  }
  for(const row of Object.values(report.rank))assert(Object.values(row).every(position=>position>0),JSON.stringify(report.rank));
  const stable=key();
  const suggested=await load(reader,{},stable);
  assert(match(suggested,food));
  const entry=suggested.items.find(c=>c.id===food);
  assert.equal(entry.reason,'Bạn ưu tiên Ẩm thực');
  assert.equal(suggested.items.filter(c=>c.id===food).length,1);
  const neutral=await load(writer,{},stable);
  assert(!match(neutral,food));
  assert(!match(await load(reader,{...before,placeId:'ha-long'}),notice));
  assert(!match(await load(reader,{...scenarios.topic,destination:'Hạ Long'}),food));
  await p.setViewportSize({width:390,height:844});
  await p.bringToFront();
  await p.goto('/places/hoi-an');
  const panel=p.locator('.tm-place-links');
  await panel.getByRole('button',{name:'Lưu ý trước khi đi',exact:true}).click();
  const alert=panel.locator('article').filter({hasText:'lối vào hẹp'});
  await alert.waitFor();await alert.scrollIntoViewIfNeeded();await shot('notice');
  await panel.getByRole('button',{name:'Trải nghiệm liên quan',exact:true}).click();
  const link=panel.locator('a[href*="'+food+'"]');
  await link.waitFor();await panel.scrollIntoViewIfNeeded();await wait(250);await shot('related');
  assert.equal(await alert.count(),0);
  await link.click();
  await p.locator('.tm-place-story').waitFor();
  assert.equal(new URL(p.url()).searchParams.get('post'),food);
  assert(report.screens.every(x=>!x.overflow));
  const session=key();
  assert(match(await load(reader,before,session),notice));
  const noticeRef=itemRef(db,'post',notice);
  await noticeRef.update({'review.until':Date.now()-1});
  for(const s of [session,key()])assert(!match(await load(reader,before,s),notice));
  const itemSession=key();
  assert(match(await load(reader,related,itemSession),food));
  await sourceRef(db,'post',food).update({visibility:'private'});
  for(const [params,s] of [[related,itemSession],[{},stable],[scenarios.topic,key()],[scenarios.area,key()]]){
    const reply=JSON.stringify(await load(reader,params,s));
    assert(!reply.includes(food) && !reply.includes('gọi một phần'));
  }
  const multi=await call(writer,'/v1/community',{operationId:key(),kind:'status',
    body:'Hạ Long rồi Hội An. Nên đi bộ qua phố cổ lúc 6h, mang theo nước và hỏi giá trước khi thử cao lầu 35k.',
    visibility:'public',placeIds:['ha-long','hoi-an'],mediaIds:[],guideId:null});
  await wait(600);
  await drain(db,{batch:12});
  const areas=(await itemRef(db,'post',multi.id).get()).get('summary.areas');
  assert.equal(areas.indexOf('Hội An'),1);
  assert(match(await load(reader,scenarios.area),multi.id));
  assert(!match(await load(reader,{destination:'Đà Lạt'}),multi.id));
  await call(reader,account,{...await call(reader,account),personalized:false,operationId:key()},'PUT');
  assert(!(await load(reader,{})).items.some(c=>c.reason==='Bạn ưu tiên Ẩm thực'));
  report.safety={secondaryArea:true,optOut:true,oldSession:true,revoked:true,expired:true,neutral:true,otherArea:true,reason:entry.reason,opened:true};
}

async function compare(db,size,scenarios,food,notice,report){
  const meter=installMeter();
  const prior=process.env.TRIPMATE_DISC_PARTITIONS;
  try{
    for(const [name,params] of Object.entries(scenarios)){
      for(const mode of ['off','on']){
        process.env.TRIPMATE_DISC_PARTITIONS=mode;
        for(const cold of [true,false]){
          const samples=[],requests=cold?3:8;
          for(let i=0;i<requests;i++){
            if(cold)invalidate(db);
            const sdk=meter.start(),start=performance.now();
            const page=await serve(db,'beta2-demo-owner',{...params,session:'coverage-'+size+'-'+name+'-'+cold+'-'+i});
            const ms=performance.now()-start;
            meter.end();
            const hit=page.items.some(c=>c.id===(name==='notice'?notice:food));
            assert.equal(page.fallback,false);
            assert.equal(hit,mode==='on',name+' '+mode);
            assert.equal(sdk.writes,0);
            if(!cold)assert.equal(sdk.queries,0);
            samples.push({ms,...sdk});
          }
          const sorted=samples.map(a=>a.ms).sort((a,b)=>a-b);
          const percentile=p=>+sorted[Math.ceil(requests*p)-1].toFixed(2);
          const max=k=>Math.max(...samples.map(a=>a[k]));
          const row={size,name,mode,cold,requests,queries:max('queries'),results:max('results'),keys:max('keys'),
            writes:max('writes'),p50:percentile(.5),p95:percentile(.95)};
          report.cost.push(row);
          if(size===640){
            const baseline=report.cost.find(r=>r.size===64 && r.name===name && r.mode===mode && r.cold===cold);
            assert(row.keys+row.results<=1.3*(baseline.keys+baseline.results));
          }
        }
      }
    }
  }finally{
    if(prior===undefined)delete process.env.TRIPMATE_DISC_PARTITIONS;else process.env.TRIPMATE_DISC_PARTITIONS=prior;
    meter.close();invalidate(db);
  }
}
