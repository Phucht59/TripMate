import {expect,it} from 'vitest';
import {day,lifetime,activeTopics,interestKey,profileWithHistory,learn,counts,updateBuckets,totals,type Receipt} from '../src/disc/learning.ts';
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

it('removes overlapping opens only from ranking and restores them on undo',()=>{
  const row:Receipt={kind:'post',id:'x',generation:'1',version:1,surface:'home',rank:0,slot:'top',experiment:'A',
    issued:now-2000,seen:now,open:now,delivery:'x',map:false,saved:false,bookmark:0};
  let buckets=updateBuckets(undefined,row,now);
  const original=responseEvidence(buckets,now).engagement;
  row.sent=counts(row);row.saved=true;
  buckets=updateBuckets(buckets,row,now);
  expect(responseEvidence(buckets,now).engagement).toBeLessThan(original!);
  expect(totals(buckets,now).opens).toBe(1);
  row.sent=counts(row);row.saved=false;
  buckets=updateBuckets(buckets,row,now);
  expect(responseEvidence(buckets,now).engagement).toBe(original);
});
it('keeps a valid long-term save when the short-term cleanup deadline passes',()=>{
  const raw={learning:learn([], 'one',['Biển đảo'],now,now,now),discExpiry:now+6*3600000};
  const after=profileWithHistory(viewer,raw,now+7*3600000);
  expect(after.recent).toBeUndefined();
  expect(after.learned?.['Biển đảo']).toBeGreaterThan(.4);
});

it('K10 has a neutral contributor prior and discounts repeated sources without propagating to other authors',async()=>{
  const {contributorPrior}=await import('../src/disc/signals.ts');
  const row={owner:'author',id:'a',createdAt:now,kind:'post',fingerprint:'a'};
  const prior={...row,id:'b',fingerprint:'b',createdAt:now-day,buckets:{'49_top':{views:200,converted:30,planned:4,opens:70,kept:28}}};
  expect(contributorPrior(row,[row],now)).toBe(.5);
  const active=contributorPrior(row,[prior],now);
  expect(active).toBeGreaterThan(.5);
  expect(active).toBeLessThanOrEqual(.75);
  expect(contributorPrior(row,[{...prior,owner:'someone'}],now)).toBe(.5);
  expect(contributorPrior(row,[{...prior,createdAt:now+1000}],now)).toBe(.5);
  expect(contributorPrior(row,[prior,{...prior,id:'c'},{...prior,id:'d'}],now)).toBeLessThan(active);
  expect(contributorPrior(row,[prior],now+40*day)).toBe(.5);
});
it('K10 dampens a synchronized conversion burst, preserving a positive signal and all funnel totals',async()=>{
  const {burstFactor}=await import('../src/disc/signals.ts');
  const at=now+1000;
  const counter={views:50,opens:30,converted:25,planned:0,kept:25};
  const single={'50_top':{...counter,minutes:{[Math.floor(at/60000)]:25}}};
  expect(burstFactor(single,at)).toBeLessThan(1);
  expect(responseEvidence(single,at).conversion).toBeGreaterThan(.42);
  expect(responseEvidence(single,at).conversion).toBeLessThan(responseEvidence({'50_top':counter},at).conversion);
  expect(totals(single,at)).toEqual(counter);
  expect(burstFactor(single,at+day*2)).toBe(1);
});

it('K10 repeated concentrated conversion windows on separate days lose only excess lift, with undo and expiry', async()=>{
  const {burstFactor}=await import('../src/disc/signals.ts');
  const at=now+3*day+100000;
  let grouped:Parameters<typeof updateBuckets>[0],spread:typeof grouped;
  const undo:Receipt[]=[];
  for(let d=0;d<3;d++)for(let i=0;i<12;i++){
    const t=now+d*day+60000;
    const row:Receipt={kind:'post',id:'a',generation:'1',version:1,surface:'home',rank:0,slot:i%2?'top':'rest',
      experiment:'B',issued:t-2000,seen:t,open:0,delivery:'t',map:false,saved:true,bookmark:t,convertedMinute:Math.floor(t/60000)};
    grouped=updateBuckets(grouped,row,at);
    spread=updateBuckets(spread,{...row,convertedMinute:row.convertedMinute!+i},at);
    if(i>=7)undo.push({...row,sent:counts(row),saved:false});
  }
  expect(totals(grouped,at)).toEqual(totals(spread,at));
  expect(burstFactor(spread,at)).toBe(1);
  expect(burstFactor(grouped,at)).toBeLessThan(1);
  const moderated=responseEvidence(grouped,at).conversion;
  expect(moderated).toBeGreaterThan(.42);
  expect(moderated).toBeLessThan(responseEvidence(spread,at).conversion);
  expect(burstFactor(grouped,at+lifetime)).toBe(1);
  for(const row of undo)grouped=updateBuckets(grouped,row,at);
  expect(totals(grouped,at).converted).toBe(21);
  expect(burstFactor(grouped,at)).toBe(1);
});
it('K10 a burst cannot disappear after twelve sparse minutes within the bounded sketch', async()=>{
  const {burstFactor}=await import('../src/disc/signals.ts');
  let groups:Parameters<typeof updateBuckets>[0];
  const at=now+20*60000;
  for(let i=0;i<42;i++){
    const offset=Math.max(0,i-29);
    groups=updateBuckets(groups,{kind:'post',id:'a',generation:'1',version:1,surface:'home',rank:1,slot:'top',
      experiment:'B',issued:now-2000,seen:now,open:0,delivery:'t',map:false,saved:true,bookmark:now,convertedMinute:Math.floor(now/60000)+offset},at);
  }
  expect(Object.keys(groups!['50_top'].minutes!)).toHaveLength(12);
  expect(burstFactor(groups,at)).toBeLessThan(1);
});

it('K13 distinguishes alternating authors even when every story shares a location and topic',()=>{
  const place={...item,place:'ha-long',area:'Hạ Long',context:1,newcomer:true};
  const pool=Array.from({length:12},(_,i)=>({...place,id:'trip'+i,author:'writer'+(i%2),quality:69}));
  const third={...place,id:'walk',author:'walker',quality:65,createdAt:now-day};
  const top=(candidate:Candidate,profile=viewer,config=standard)=>
    diversify([...pool,candidate],profile,'sample',now,config).slice(0,3).map(c=>c.item.author);
  expect(new Set(top(third)).size).toBe(3);
  expect(top({...third,quality:20})).not.toContain('walker');
  expect(top(third,{...viewer,authors:['walker']})).not.toContain('walker');
  expect(top(third,viewer,{...standard,diversity:0})).not.toContain('walker');
});

it('K11 masks both learned weights of a dismissed source without discarding independent saves or undo',async()=>{
  const {createHash}=await import('node:crypto');
  const {supplement}=await import('../src/disc/partitions.ts');
  const key=(kind:string)=>createHash('sha256').update(JSON.stringify([kind,'test'])).digest('hex').slice(0,24);
  const profile={...viewer,prefer:[]};
  const tagged=learn([],key('place'),['Biển đảo','Thiên nhiên'],now,now,now);
  const hidden=profileWithHistory({...profile,dismissed:['place:test']},{learning:tagged},now);
  expect(supplement(hidden,[],'one')).toBeUndefined();
  expect(hidden.recent).toBeUndefined();
  expect(hidden.learned).toBeUndefined();
  const learning=learn(tagged,key('guide'),['Thiên nhiên'],now,0,now);
  for(const p of [{...profile,dismissed:['place:test']},{...profile,hidden:['Biển đảo'] as const}]){
    const masked=profileWithHistory({...p,hidden:[...p.hidden]},{learning},now);
    expect(masked.learned).toEqual({'Thiên nhiên':.5});
    expect(masked.recent).toBeUndefined();
  }
  const restored=profileWithHistory(profile,{learning},now);
  expect(restored.learned).toEqual({'Thiên nhiên':1,'Biển đảo':.5});
  expect(restored.recent).toEqual({'Thiên nhiên':1,'Biển đảo':1});
  expect(profileWithHistory(profile,{learning},now+31*day).learned).toBeUndefined();
});

it('shows only opted-in topic names and respects expiry, hidden and dismissed sources',()=>{
  const state={...viewer,adaptive:true};
  const raw={learning:learn([],interestKey('place','beach'),['Biển đảo'],now,now,now)};
  const empty={recent:[],saved:[]};
  expect(activeTopics(viewer,raw,now)).toEqual(empty);
  expect(activeTopics(state,raw,now)).toEqual({recent:['Biển đảo'],saved:['Biển đảo']});
  expect(activeTopics({...state,hidden:['Biển đảo']},raw,now)).toEqual(empty);
  expect(activeTopics({...state,dismissed:['place:beach']},raw,now)).toEqual(empty);
  expect(activeTopics(state,raw,now+6*3600000)).toEqual({recent:[],saved:['Biển đảo']});
  expect(activeTopics(state,raw,now+30*day)).toEqual(empty);
});
