import {expect,it} from 'vitest';
import {day,lifetime,profileWithHistory,learn,counts,updateBuckets,totals,type Receipt} from '../src/disc/learning.ts';
import {responseEvidence} from '../src/disc/signals.ts';
import {diversify,scoreCard,standard,type Candidate,type Profile} from '../src/disc/rank.ts';
const now=50*day;
const viewer:Profile={version:0,personalized:true,prefer:['Đi bộ'],less:[],hidden:[],authors:[]};
const item:Candidate={kind:'post',id:'a',quality:75,createdAt:now,type:'story',topics:['Biển đảo']};
it('K09 counts only the highest conversion while preserving whole funnel, including undo',()=>{
  const row:Receipt={kind:'post',id:'a',generation:'1',version:1,surface:'home',rank:0,slot:'top',experiment:'A',
    issued:now-2000,seen:now,open:now+100,delivery:'x',map:false,saved:true,bookmark:now+1000};
  let buckets=updateBuckets(undefined,row,now);
  row.sent=counts(row);
  row.plans=['a','b'];
  buckets=updateBuckets(buckets,row,now);
  expect(totals(buckets,now)).toEqual({views:1,opens:1,kept:1,planned:1,converted:1});
  row.sent=counts(row);
  row.saved=false;
  buckets=updateBuckets(buckets,row,now);
  expect(totals(buckets,now)).toMatchObject({views:1,kept:0,converted:1});
  row.sent=counts(row);
  row.plans=[];
  buckets=updateBuckets(buckets,row,now);
  expect(totals(buckets,now)).toMatchObject({views:1,kept:0,planned:0,converted:0});
  expect(totals(buckets,now+lifetime+day).views).toBe(0);
});
it('K09 treats slot mix separately and uses the combined group only once',()=>{
  const high={views:1000,opens:500,kept:200,planned:50,converted:210};
  const low={views:100,opens:40,kept:5,planned:1,converted:5};
  expect(responseEvidence({'50_top':high,'50_rest':low},now)).toEqual(responseEvidence({'50_top':low,'50_rest':high},now));
  const combined={...item,combined:.68};
  const score=(extra:Partial<Candidate>)=>scoreCard({...combined,...extra},viewer,standard,now)?.score;
  expect(score({conversion:1,quality:99,useful:1})).toEqual(score({conversion:0,quality:0,useful:0}));
  expect(score({combined:.9})).toBeGreaterThan(score({combined:.68})!);
});
it('K11 removes learned interests when disabled and always honors an explicit hide',()=>{
  const learning=learn([], 'one',['Biển đảo'],now,now,now);
  const off=profileWithHistory({...viewer,personalized:false},{learning,discExpiry:now+day},now);
  expect(off.recent).toBeUndefined();
  expect(off.learned).toBeUndefined();
  expect(scoreCard(item,{...off,hidden:['Biển đảo']},standard,now)).toBeNull();
  expect(learn(learning,'one',['Biển đảo'],now,undefined,0)[0].kept).toBe(0);
});
it('K13 diversifies cafes, returns three eligible items without repetition, rejects a duplicate image',()=>{
  const cafe=Array.from({length:15},(_,i)=>({...item,topics:['Cà phê'],author:'cafe',area:'Đà Lạt',id:'coffee'+i}));
  const rest=Array.from({length:5},(_,i)=>({...item,author:'owner'+i,area:'area'+i,id:'other'+i,image:'img'+i}));
  const page=diversify([...cafe,...rest,{...rest[0],id:'duplicate'}],viewer,'seed',now);
  expect(page).toHaveLength(20);
  expect(page.slice(0,6).filter(c=>c.item.author==='cafe').length).toBeLessThanOrEqual(3);
  expect(diversify(rest.slice(0,3),viewer,'seed',now)).toHaveLength(3);
});
it('K14 short context decays faster than explicit preferences and saved topics',()=>{
  const learning=learn([], 'one',['Biển đảo'],now,now,now);
  const raw={learning,discExpiry:now+30*day};
  const near=profileWithHistory(viewer,raw,now);
  const later=profileWithHistory(viewer,raw,now+7*3600000);
  expect(near.recent?.['Biển đảo']).toBe(1);
  expect(later.recent).toBeUndefined();
  expect(later.learned?.['Biển đảo']).toBeGreaterThan(.4);
  expect(later.prefer).toEqual(['Đi bộ']);
  expect(profileWithHistory(viewer,raw,now+31*day).learned).toBeUndefined();
  expect(scoreCard(item,near,standard,now)!.score).toBeGreaterThan(scoreCard(item,later,standard,now)!.score);
});
