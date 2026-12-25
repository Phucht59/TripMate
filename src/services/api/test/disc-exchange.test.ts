import {it,expect} from 'vitest';
import {exchanges} from '../src/disc/exchange.ts';
import {counts,day,lifetime,totals,updateBuckets,type Buckets,type Receipt} from '../src/disc/learning.ts';
import {responseEvidence,contributorPrior} from '../src/disc/signals.ts';

const now=day*40+15*60000;
function receipt(id:string,overrides:Partial<Receipt>={}):Receipt{
  return {kind:'post',id,generation:'current',version:1,surface:'home',rank:1,slot:'top',experiment:'B',
    issued:now-3000,seen:now-1000,open:now-800,delivery:'x',map:false,saved:true,bookmark:now,
    savedAt:now,convertedMinute:Math.floor(now/60000),...overrides};
}
it('K10 counts reciprocal saves normally but limits only the positive lift, even below burst size',()=>{
  const a=receipt('a');
  let all:Buckets|undefined;
  for(let i=0;i<6;i++)all=updateBuckets(all,a,now);
  const ordinary=responseEvidence(all,now);
  const concentrated={'40_top':{...all!['40_top'],exchange:6}};
  expect(totals(concentrated,now)).toEqual(totals(all,now));
  const limited=responseEvidence(concentrated,now);
  expect(limited.n).toBe(6);
  expect(limited.engagement).toBe(ordinary.engagement);
  expect(limited.conversion).toBeGreaterThan(.42);
  expect(limited.conversion).toBeLessThan(ordinary.conversion);
  const item={id:'next',createdAt:now,kind:'post',owner:'z'};
  const older={...item,id:'a',createdAt:now-5000};
  const score=(buckets:Buckets)=>contributorPrior(item,[{...older,buckets}],now);
  expect(score(concentrated)).toBeGreaterThan(.5);
  expect(score(concentrated)).toBeLessThan(score(all!));
  expect(responseEvidence(concentrated,now+lifetime+day)).toEqual(responseEvidence(undefined,now));
  const quiet={'40_top':{...all!['40_top'],views:1000}};
  expect(responseEvidence({'40_top':{...quiet['40_top'],exchange:6}},now)).toEqual(responseEvidence(quiet,now));
  expect(score({'40_top':{...quiet['40_top'],exchange:6}})).toBe(score(quiet));
});
it('K10 does not lose a burst split by the boundary between two adjacent minutes or count it twice',()=>{
  const minute=Math.floor(now/60000);
  const grouped=(left:number,right:number,span=1,exchange=0)=>({'40_top':{views:40,opens:20,
    kept:left+right,planned:0,converted:left+right,exchange,minutes:{[minute-span]:left,[minute]:right}}});
  const whole=responseEvidence(grouped(0,14),now);
  expect(responseEvidence(grouped(7,7),now)).toEqual(whole);
  expect(responseEvidence(grouped(7,7,1,14),now)).toEqual(whole);
  expect(responseEvidence(grouped(7,7,3),now).conversion).toBeGreaterThan(whole.conversion);
  expect(responseEvidence(grouped(6,5),now)).toEqual(responseEvidence(grouped(6,5,3),now));
});

function saves(n:number){
  const accounts=Array.from({length:n},(_,i)=>String(i));
  return accounts.flatMap(viewer=>accounts.filter(x=>x!==viewer).map(author=>({viewer,author,row:receipt(author)})));
}
it('K10 requires a complete four-way exchange of new saves rather than volume or popularity',()=>{
  const four=saves(4);
  expect(exchanges(four,now).size).toBe(12);
  expect(exchanges(four.slice(1),now).size).toBe(0);
  expect(exchanges(saves(3),now).size).toBe(0);
  const star=saves(12).filter(p=>p.viewer==='0' || p.author==='0');
  expect(exchanges(star,now).size).toBe(0);
  const sides=saves(12).filter(p=>(Number(p.viewer)<6)!==(Number(p.author)<6));
  expect(exchanges(sides,now).size).toBe(0);
  expect(exchanges(saves(12),now).size).toBe(132);
  const independent=saves(8).filter(p=>(Number(p.author)<4)===(Number(p.viewer)<4));
  const extra={viewer:'0',author:'4',row:receipt('extra')};
  const mixed=exchanges([...independent,extra,{viewer:'4',author:'0',row:receipt('back')}],now);
  expect(mixed.size).toBe(24);
  expect(mixed.has(extra.row)).toBe(false);
});
it('K10 excludes self, stale saves, repeat packets, trips, places and future events',()=>{
  for(const change of [{saved:false},{sent:counts(receipt('a'))},{plans:['trip.idea']},{savedAt:undefined},
    {savedAt:now+1},{savedAt:now-1100},{seen:now-700000,savedAt:now-600000},{kind:'place' as const}]){
    const group=saves(4);
    group[0].row=receipt('a',change);
    expect(exchanges(group,now).size).toBe(0);
  }
  const group=saves(4);
  group[0].author=group[0].viewer;
  expect(exchanges([...group,...group],now).size).toBe(0);
});
it('K10 removes the aggregate estimate on undo or planning, leaving no per-user label',()=>{
  const row=receipt('a');
  const next=updateBuckets(undefined,row,now,true);
  expect(next['40_top'].exchange).toBe(1);
  expect(row).toEqual(receipt('a'));
  const saved={...row,sent:counts(row)};
  expect(updateBuckets(next,saved,now,true)).toEqual(next);
  const undone=updateBuckets(next,{...saved,saved:false},now);
  expect(undone['40_top'].exchange).toBeUndefined();
  const planned=updateBuckets(next,{...saved,plans:['new.schedule']},now);
  expect(planned['40_top'].exchange).toBeUndefined();
  expect(totals(planned,now)).toMatchObject({converted:1,planned:1,kept:1});
});
