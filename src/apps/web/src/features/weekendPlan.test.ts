import {expect,it} from 'vitest';
import {compareWeekend,type WeekendInput,type Destination} from './weekendPlan';

const request:WeekendInput={from:'city',start:'2026-12-26',end:'2026-12-27',people:'2',budget:'1.000.000',perPerson:true,
  taste:'',radius:'',mode:'Xe khách',fare:'100000',room:'500000',meals:'200000'};
const city:Destination={id:'city',category:'Văn hóa',name:'A',destination:'A',region:'B',photo:'',coordinates:[10,10],
  admissionRangeVnd:[40000,80000],checkedAt:'2026-12-22',visitorSource:'https://example.invalid'};
const stops:Destination[]=[city,{...city,id:'lake',category:'Thiên nhiên',coordinates:[11,11],visitorSource:undefined},
  {...city,id:'hill',category:'Thiên nhiên',coordinates:null}];
const run=(change:Partial<WeekendInput>={})=>compareWeekend({...request,...change},stops,new Set(['lake']),new Set(),'vi');
it('keeps unsourced tickets unknown, ranks saves and excludes places without a distance',()=>{
  expect(run()?.choices.map(row=>row.place.id)).toEqual(['lake','city']);
  expect(run()?.noLocation).toBe(1);
  expect(run()?.choices[0].missing).toContain('Vé tham quan');
  expect(run({radius:'20',taste:'Thiên nhiên'})?.choices).toHaveLength(0);
});
it('budgets return travel once, rooms by night, food by person-day and admission by person',()=>{
  expect(run()?.choices[1]).toMatchObject({min:1480000,max:1560000,days:2,limit:2000000});
  expect(run({perPerson:false})?.choices).toHaveLength(0);
  const oneDay=run({end:request.start})!.choices;
  // A shorter outing moves the nearer stop first. Compare the admission
  // for the named venue, including both travellers, regardless of position.
  expect(oneDay.map(row=>row.place.id)).toEqual(['city','lake']);
  expect(oneDay.find(r=>r.place.id==='city')).toMatchObject({min:580000,max:660000,days:1});
  expect(oneDay.find(r=>r.place.id==='lake')?.min).toBe(500000);
  expect(run({fare:''})?.choices[1].missing).toContain('Di chuyển');
  expect(run({fare:'0'})?.choices[1].missing).not.toContain('Di chuyển');
});
it('rejects bad totals and backwards dates',()=>{
  for(const value of ['1.0','-1','2e5',''])expect(run({budget:value})).toBeUndefined();
  expect(run({end:'2026-12-25'})).toBeUndefined();
  expect(run({people:'0'})).toBeUndefined();
});

it('puts reachable clusters ahead of a distant bookmark without filtering out the bookmark',()=>{
  const places=[...stops,{...city,id:'near',coordinates:[10.01,10.01] as [number,number]},
    {...city,id:'unknown',coordinates:[0,0] as [number,number]}];
  const result=compareWeekend({...request,mode:'Xe máy'},places,new Set(['lake']),new Set(),'vi');
  expect(result?.choices.map(r=>r.place.id)).toEqual(['near','city','lake']);
  expect(result?.noLocation).toBe(2);
});
