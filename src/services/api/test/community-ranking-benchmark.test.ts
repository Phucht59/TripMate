import {expect,it} from 'vitest';
import {arrangePage,type FeedPost} from '../src/feed-ranking.ts';
import {mixWindow,recommendationWidth} from '../src/recommendation/community-window.ts';
import {accumulate,affinity} from '../src/recommendation/interests.ts';

// A reproducible offline comparison only. These samples have no connection
// to production users, engagement, or retention. Labels are assigned by
// the fixture, independently of the recommender's text classifier.
const now=Date.UTC(2026,11,27);
const captions=[
  ['Nhiếp ảnh','Góc chụp lúc hoàng hôn ở đây đẹp nhất.'],
  ['Ẩm thực','Quán ăn sáng này có bánh và bún.'],
  ['Lưu trú','Homestay có nhận giữ đồ đến chiều.'],
  ['Đi bộ','Đi bộ qua lối nhỏ sẽ ít xe hơn.'],
] as const;
const places=['da-lat','hoi-an','dai-noi','ha-long','son-tra','bai-sao','hoa-lo','thien-mu'];
const profiles=['mixed','burst','editorial'] as const;
const saved=new Set(['da-lat']);
const following=new Set(['author7']);
const samples=16;
const perWindow=40;
const top=10;

function fixture(profile:typeof profiles[number],seed:number){
  // Repeat exactly across Node versions and machines.
  let state=seed+1;
  const draw=(max:number)=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return Math.floor(state/2**32*max);
  };
  const intent=captions[seed%captions.length][0];
  const targets=new Set<string>();
  const rows=Array.from({length:perWindow},(_,i):FeedPost=>{
    const id='sample-'+seed+'-'+i;
    const burst=profile==='burst' && i<16;
    const editorial=profile==='editorial'?i<20:!burst && draw(5)===0;
    const handle=burst?'author0':(editorial?'editor':'author')+(1+draw(12));
    const place=burst?places[0]:places[draw(places.length)];
    const [label,text]=captions[draw(captions.length)];
    if(label===intent)targets.add(id);
    return {id,author:{displayName:handle,handle},createdAt:now-i*3_600_000,
      visibility:'public',kind:'status',body:draw(3)===0?text:text+' Mình đến lúc '+(6+draw(12))+'h.',
      ...(editorial?{editorial:true}:{}),...(draw(4)===0?{purpose:'review'}:{}),
      mediaIds:[],canDelete:false,placeIds:[place],trip:null,heartCount:0,hearted:false};
  });
  const interests=affinity(accumulate(undefined,[
    {action:'save',topics:[intent]},{action:'save',topics:[intent]},
  ],now),now);
  return {rows,interests,targets};
}

function stats(){
  return {author:0,place:0,caption:0,editorialTop10:0,targetTop10:0,targetTop3:0};
}
function measure(totals:ReturnType<typeof stats>,rows:FeedPost[],targets:Set<string>){
  rows.forEach((row,index)=>{
    const prev=rows[index-1];
    if(prev?.author.handle===row.author.handle)totals.author++;
    if(prev?.placeIds[0]===row.placeIds[0])totals.place++;
    if(prev?.body===row.body)totals.caption++;
    if(index<top && row.editorial)totals.editorialTop10++;
    if(index<top && targets.has(row.id))totals.targetTop10++;
    if(index<3 && targets.has(row.id))totals.targetTop3++;
  });
}

it('reduces repetition and improves top-ten intent matches on the same eligible posts',()=>{
  const totals={old20:stats(),old40:stats(),m9:stats(),m9OptIn:stats()};
  const width=recommendationWidth({mode:'for-you'},true,true);
  for(const profile of profiles)for(let seed=0;seed<samples;seed++){
    const {rows,interests,targets}=fixture(profile,seed);
    const first=arrangePage(rows.slice(0,20),saved,now,following);
    const second=arrangePage(rows.slice(20),saved,now,following);
    // Use the deployed member window and a partial final page. Count
    // transitions across cursor boundaries as well as within pages.
    const windows=[rows.slice(0,width),rows.slice(width)];
    const runs={
      old20:first.concat(second),
      old40:arrangePage(rows,saved,now,following),
      m9:windows.flatMap(page=>mixWindow(page,{now,saved,following})),
      m9OptIn:windows.flatMap(page=>mixWindow(page,{now,saved,following,interests})),
    };
    const ids=rows.map(row=>row.id).sort();
    for(const key of Object.keys(runs) as (keyof typeof runs)[]){
      expect(runs[key].map(row=>row.id).sort()).toEqual(ids);
      measure(totals[key],runs[key],targets);
    }
  }
  const windows=profiles.length*samples;
  if(process.env.REPORT_COMMUNITY_BENCHMARK==='1')console.info(JSON.stringify({
    windows,width,posts:windows*perWindow,transitions:windows*(perWindow-1),topSlots:windows*top,totals,
  }));
  for(const run of [totals.m9,totals.m9OptIn]){
    expect(run.author).toBeLessThan(totals.old20.author);
    expect(run.place).toBeLessThan(totals.old20.place);
    expect(run.caption).toBeLessThan(totals.old20.caption);
    expect(run.editorialTop10).toBeLessThan(totals.old20.editorialTop10);
  }
  expect(totals.m9OptIn.targetTop10).toBeGreaterThan(totals.m9.targetTop10);
  expect(totals.m9OptIn.targetTop10).toBeGreaterThan(totals.old40.targetTop10);
  // Against the preceding production member ranker (b5e598ab), with the
  // same widths, corpus, and consent. These are fixture counts, not live KPIs.
  const prior={author:112,place:185,caption:29,targetTop10:181,targetTop3:75};
  expect(totals.m9OptIn.author).toBeLessThanOrEqual(prior.author);
  expect(totals.m9OptIn.place).toBeLessThan(prior.place);
  expect(totals.m9OptIn.caption).toBeLessThan(prior.caption);
  expect(totals.m9OptIn.targetTop10).toBeGreaterThan(prior.targetTop10);
  expect(totals.m9OptIn.targetTop3).toBeGreaterThan(prior.targetTop3);
});
