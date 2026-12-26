// Fixed local contrast cases. Outcomes measure sensitivity, not human relevance.
import {readFile} from 'node:fs/promises';
import {analyse,conversation,needsVision} from '../../services/api/src/disc/evidence.ts';
import {fromRow,available} from '../../services/api/src/disc/feed.ts';
import {diversify,standard} from '../../services/api/src/disc/rank.ts';
import {inspect} from '../../services/api/src/disc/photos.ts';
import {encoder} from './encoder.mjs';
import assert from 'node:assert/strict';
const cases=[
  ['beach','bai-sao','🌊',['bai-sao']],
  ['lake','da-lat','🌄',['m6-morning']],
  ['boat','ha-long','Lần đầu cùng nhau thức dậy lúc 4h',['m6-boat','ha-long']],
  ['food','hoi-an','35k mà ngon hết nước chấm',['m6-cao-lau']],
  ['street','hoi-an','Nên đi bộ ra chợ lúc 6h rồi ăn cao lầu ở Hội An, hỏi giá trước.',['hoi-an-cho']],
  ['wrong','da-lat','🌊',['bai-sao']],
  ['sale','da-lat','Inbox chốt đơn, đặt tour ngay, giảm giá 40%.',['cau-dat']],
  ['morning','da-lat','Sáng sớm ở Đà Lạt, săn mây, nên đi bộ lúc 5h, mang theo nước.',['cau-dat']],
  ['mixed','bai-sao','Biển sáng ở Bãi Sao. Nhiều chặng từ Hội An đến Phú Quốc.',['hoi-an-evening','hoi-an-cho','bai-sao','hai-cafe','m6-cao-lau']],
  ['palace','dinh-doc-lap','Dinh Độc Lập, nên đi bộ tham quan kiến trúc lúc 8h.',['dinh-doc-lap']],
];
const names=[...new Set(cases.flatMap(c=>c[3]))],photos=new Map(),metrics=[];
const model=encoder(metrics);
for(let i=0;i<names.length;i+=5){
  const batch=names.slice(i,i+5);
  const measures=await Promise.all(batch.map(async n=>inspect(await readFile('apps/web/public/assets/catalog/'+n+'.webp'))));
  const rows=await model.encode(measures.map(m=>m.thumbnail));
  batch.forEach((id,j)=>{
    const {thumbnail,...frame}=measures[j];
    photos.set(id,{id,...frame,semantic:rows[j]});
  });
}
const now=50*86400000;
const profile={version:0,personalized:true,prefer:['Biển đảo'],less:[],hidden:[],authors:[]};
const seed='ablation-041';
function scenario(disabled,preferences=profile,session=seed){
  const selected=new Set();
  let uses=0;
  const outcomes=[],items=[];
  for(const [i,[id,place,body,assets]] of cases.entries()){
    const input={kind:'post',body:disabled==='caption'?'':body,places:disabled==='place'?[]:[place],
      photos:disabled==='photo'?[]:assets.map(name=>{
        const {semantic,...rest}=photos.get(name);
        if(disabled==='encoder'||(disabled==='selective'&&!needsVision(body,[place],assets.length)))return rest;
        uses++;selected.add(name);
        return {...rest,semantic};
      })};
    const summary=analyse(input);
    const owner='demo'+(i%3);
    const positions={views:60,opens:18,kept:i,converted:i,planned:Math.floor(i/3)};
    const r={summary,id,owner,kind:'post',createdAt:now-1000*i,trialStart:now,rank:summary.q,place:input.places[0],
      buckets:disabled==='actions'?undefined:{'49_rest':positions},
      discussion:disabled==='comments'?null:conversation([{actor:'reader',body:i%2?'Em đẹp':'Xin info quán'}],owner)};
    const history=disabled==='author'?[]:[{id:'earlier',owner,kind:'post',createdAt:now-86400000,
      buckets:{'49_rest':{views:150,opens:42,converted:i%2?25:1,kept:i%2?25:1,planned:0}}}];
    if(available(r,now,standard))items.push(fromRow(r,now,history));
    outcomes.push({id,state:summary.state,q:summary.q,cover:summary.cover,model:summary.model});
  }
  const page=disabled==='spread'?items.map(i=>diversify([i],preferences,session,now)[0]).sort((a,b)=>b.score-a.score):
    diversify(items,preferences,session,now);
  const controlsShown=page.filter(x=>['sale','wrong'].includes(x.item.id)).map(x=>x.item.id);
  return {disabled,uses,uniqueAssets:selected.size,controlsShown,outcomes,qualified:outcomes.filter(r=>['testing','recommended'].includes(r.state)).length,withinTrialLimits:items.length,page:page.map(row=>({id:row.item.id,score:+row.score.toFixed(5),final:+row.adjusted.toFixed(5)}))};
}
const rankFlag=process.env.TRIPMATE_DISC_RERANK;
process.env.TRIPMATE_DISC_RERANK='off';
const reference=scenario('none');
process.env.TRIPMATE_DISC_RERANK='on';
const variants=['none','encoder','photo','caption','comments','author','actions','place','selective','spread'].map(v=>scenario(v));
const profiles=[];
for(const session of [seed,'ablation-042','ablation-043'])for(const [name,personalized,prefer] of [
  ['off',false,['Ẩm thực']],['neutral',true,[]],['food',true,['Ẩm thực']],['nature',true,['Thiên nhiên']],
]){
  const r=scenario('none',{...profile,personalized,prefer},session);
  profiles.push({session,name,page:r.page,controlsShown:r.controlsShown});
}
const reading=[];
for(const session of [seed,'ablation-042','ablation-043']){
  for(const mode of ['both','noRecent','noSaved','neither','off']){
    const viewer={...profile,prefer:[],personalized:mode!=='off',
      ...(['both','noSaved','off'].includes(mode)?{recent:{'Ẩm thực':.9}}:{}),
      ...(['both','noRecent','off'].includes(mode)?{learned:{'Thiên nhiên':.8}}:{})};
    const row=scenario('none',viewer,session);
    reading.push({session,mode,page:row.page,controlsShown:row.controlsShown});
  }
  const disabled=reading.at(-1).page;
  assert.deepEqual(disabled,reading.at(-2).page);
  assert.notDeepEqual(reading.at(-5).page,disabled);
}
const comparisons=variants.map(row=>{
  const ids=r=>r.page.map(x=>x.id);
  const baseline=ids(variants[0]),next=ids(row);
  return {disabled:row.disabled,missingVsB:baseline.filter(id=>!next.includes(id)),extraVsB:next.filter(id=>!baseline.includes(id)),
    moved:next.filter(id=>baseline.includes(id) && next.indexOf(id)!==baseline.indexOf(id)).length,
    emptySlots:20-next.length};
});
if(rankFlag===undefined)delete process.env.TRIPMATE_DISC_RERANK;
else process.env.TRIPMATE_DISC_RERANK=rankFlag;
assert.deepEqual(variants[0].controlsShown,[]);
assert.deepEqual(variants[1].controlsShown,[]);
assert(variants[0].page.some(x=>x.id==='beach'));
assert(!variants[1].page.some(x=>x.id==='beach'));
await model.close();
console.log(JSON.stringify({seed,model:model.version,metrics,independentLabels:0,syntheticResponses:true,reference,profiles,variants,reading,comparisons},null,2));
