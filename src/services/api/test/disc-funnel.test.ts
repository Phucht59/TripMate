import {expect,it} from 'vitest';
import {lifetime,type Receipt} from '../src/disc/learning.ts';
import {activeVisits,sessionFunnel,trackVisit,type Visit} from '../src/disc/funnel.ts';

const t=10*lifetime;
const minute=60000;
const place=(id='x'):Receipt=>({kind:'place',id,generation:'catalog',version:0,surface:'home',rank:0,slot:'top',
  experiment:'test',delivery:'token',seen:t,issued:t-1100,open:t,bookmark:0,saved:false,map:false});
it('uses qualified impressions across surfaces, merges refreshes and splits after 30 idle minutes',()=>{
  const visits:Visit[]=[];
  const a=place();
  trackVisit(visits,a,t,false);
  trackVisit(visits,a,t+minute,false);
  trackVisit(visits,{...a,surface:'related'},t+29*minute,true);
  trackVisit(visits,a,t+59*minute,false);
  expect(visits.length).toBe(2);
  const actors=[{visits,rows:[a]},{visits:[visits[0]],rows:[place()]},{visits:[],rows:[]}];
  expect(sessionFunnel(actors,t+60*minute)).toMatchObject({eligible:3,people:2,converted:0,repeatPeople:1,
    trialSessions:2,distinctPlaces:1,rate:0});
  expect(sessionFunnel(actors,t+2*lifetime)).toMatchObject({eligible:0,people:0,rate:null,firstSaveMs:null});
});
it('counts conversion once per originating session and honors undo, reschedule and other devices',()=>{
  const visits:Visit[]=[];
  const a=place(),b=place('y');
  const visit=trackVisit(visits,a,t,false);
  trackVisit(visits,b,t+1,false);
  trackVisit(visits,a,t+60*minute,false);
  a.saved=true;a.saveVisit=visit.start;a.savedAt=t+2200;
  b.plans=['x.idea','y.schedule','z.copy'];
  b.planVisits=[t,t,t];
  const sample=()=>sessionFunnel([{visits,rows:[a,b]}],t+61*minute);
  expect(sample()).toMatchObject({eligible:2,people:1,converted:1,rate:.5,savePlace:1,idea:1,schedule:1,copy:1,firstSaveMs:2200});
  a.saved=false;b.plans=['x.schedule','y.schedule'];
  expect(sample()).toMatchObject({converted:1,savePlace:0,idea:0,schedule:1,copy:0,firstSaveMs:null});
  b.plans=[];
  expect(sample()).toMatchObject({converted:0,convertedPeople:0});
  a.kind='post';a.saved=true;
  expect(sample()).toMatchObject({converted:0,saveOther:1});
});
it('limits storage and never reconstructs sessions from legacy receipts or expired origins',()=>{
  const v:Visit[]=[];
  for(let i=0;i<90;i++)trackVisit(v,place(),t+i*31*minute,false);
  expect(v.length).toBe(64);
  const old={...place(),saved:true,saveVisit:t,savedAt:t+10};
  expect(sessionFunnel([{visits:v,rows:[old]},{rows:[old]}],t+90*31*minute)).toMatchObject({converted:0,people:1});
  expect(activeVisits(v,t+2*lifetime)).toEqual([]);
});

it('does not erase a concurrent commit when a transaction retries with an older clock',()=>{
  const future:Visit[]=[];
  trackVisit(future,place(),t+1,false);
  expect(activeVisits(future,t)).toEqual(future);
  expect(sessionFunnel([{rows:[],visits:future}],t).eligible).toBe(0);
});

it('keeps the old series and credits an eligible saved post or plan only once after undo',()=>{
  const visits:Visit[]=[];
  const a=place(),b=place('second');a.kind='post';
  trackVisit(visits,a,t,true);trackVisit(visits,b,t+1,false);
  const sample=()=>sessionFunnel([{visits,rows:[a,b]}],t+10*minute);
  a.saved=true;a.saveVisit=t;a.savedAt=t+2500;
  expect(sample()).toMatchObject({converted:0,useful:1,savePost:1,usefulRate:1,firstActionMs:2500});
  b.plans=['a.idea','b.schedule'];b.planVisits=[t,t];b.planTimes=[t+1300,t+1800];
  expect(sample()).toMatchObject({useful:1,idea:1,schedule:1,actionSamples:1,firstActionMs:1300});
  a.saved=false;b.plans=[];
  expect(sample()).toMatchObject({useful:0,firstActionMs:null});
});
