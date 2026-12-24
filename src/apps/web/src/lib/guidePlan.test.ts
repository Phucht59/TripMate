import { expect,it } from 'vitest';
import { guideCopy,guideCopyStatus,guideStops,selectGuideStops } from '@tripmate/api-contract/social';
import { dayAfter,previewPlan } from './guidePlan';
import { copyQueue } from './copyIntent';

const itinerary=[
  {label:'First',placeIds:['lake','lake'],stops:[{title:'One',time:'08:00',placeId:'lake'},{title:'Two',time:'08:15',placeId:'lake'}]},
  {label:'Second',placeIds:['town']},
  {label:'Third',placeIds:[],stops:[{title:'Last',time:null,placeId:null}]},
];
const source={id:'guide',author:{handle:'alice',displayName:'A'},version:1,criteria:[],title:'Test',summary:'',tips:'',destination:'Town',
  visibility:'public' as const,tier:'personal' as const,cover:null,itinerary,
  facts:[{name:'Lake',id:'lake',located:true,hours:'08:00 – 09:00',admission:null,checkedAt:null}]};
const identity={operationId:'1234567890abcdef1234',guideId:'guide',version:1,startDate:null};
it('keeps order, repeated places, offset days, untimed manual stops and legacy days',()=>{
  const all=guideStops(itinerary,id=>id.toUpperCase());
  expect(selectGuideStops(all,3)?.stops.map(s=>s.title)).toEqual(['One','Two','TOWN','Last']);
  expect(selectGuideStops(all,3,[1,3])?.stops.map(s=>s.dayIndex)).toEqual([1,3]);
  expect(selectGuideStops(all,3,[3])).toEqual({days:1,stops:[{position:3,dayIndex:1,title:'Last',placeId:null,time:null}]});
  expect(selectGuideStops(all,3,[3,4])).toBeNull();
  expect(dayAfter('2028-02-28',2)).toBe('2028-03-01');
  expect(dayAfter('9999-12-31',1)).toBe('');
});
it('uses selected stops only for conflicts and flags a partial visit beyond closing time',()=>{
  const plan=previewPlan(source,undefined,'2026-12-31');
  expect(plan.groups[0].stops.map(s=>[s.clash,s.outside])).toEqual([[45,false],[45,true]]);
  expect(plan.missing).toBe(2);
  expect(plan.unavailable).toBe(1);
  expect(plan.groups[1].stops[0].unavailable).toBe(true);
  expect(plan.groups[2].stops[0].unavailable).toBe(false);
  const reduced=previewPlan(source,[1,3],'2026-12-31');
  expect(reduced.groups[0].stops[1].clash).toBe(0);
  expect(reduced.groups[2].date).toBe('2027-01-02');
  expect(reduced.missing).toBe(1);
  expect(reduced.unavailable).toBe(0);
});
it('rejects injected contents, invalid positions and unsafe estimates',()=>{
  for(const remix of [{positions:[]},{positions:[1,0]},{positions:[0,0]},{positions:[250]},{positions:[-1]},
    {title:'Forged'},{preferences:{budgetVnd:1.5}},{preferences:{people:0}},{preferences:{privateNote:'Private'}}]){
    expect(guideCopy.safeParse({...identity,remix}).success).toBe(false);
  }
  expect(guideCopy.safeParse({...identity,remix:true}).success).toBe(false);
  expect(guideCopyStatus.safeParse({...identity,remix:true}).success).toBe(true);
});
it('separates pending whole and customized copies without storing the plan',()=>{
  const queue=copyQueue(()=>{throw new Error('unavailable');});
  queue.select('first');
  const id=queue.begin(source,'',()=>identity.operationId,true);
  expect(queue.previous('guide',1)?.operationId).toBe(id);
  expect(queue.begin(source,'',()=> 'new')).not.toBe(id);
  expect(queue.begin(source,'',()=> 'second',true)).toBe(id);
  queue.select('other');
  expect(queue.previous('guide')).toBeUndefined();
});
