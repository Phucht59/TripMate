import {it,expect} from 'vitest';
import {sampleStudy} from '../../../scripts/tm94/insight-fixture.mjs';
import {analyseStudy,signal} from '../src/admin/insights.ts';

const filter={traffic:'scenario',version:'v1',currency:'VND'} as const;
it('AD-09 projects model demand before applying quota and charges only work actually deferred',()=>{
  const demo=sampleStudy();
  const units=demo.events[0].units!;
  Object.assign(units,{images:4,uniqueImages:3,inferences:1,deferred:1});
  demo.prices.VND.price.deferred=1_000_000;
  const scenario=(daily:number)=>analyseStudy(demo,filter,daily).scenarios[0];
  // 1,200 images → 900 unique → 600 need the model. The other 300 incur no deferral cost.
  expect(scenario(240)).toMatchObject({unique:900,inferences:600,total:54000});
  expect(scenario(10)).toMatchObject({inferences:300,total:54300});
  expect(scenario(0)).toMatchObject({inferences:0,total:54600});
  delete demo.prices.VND.price.deferred;
  expect(scenario(240).total).toBe(54000);
  expect(scenario(10).total).toBeNull();
  units.deferred=0;
  units.inferences=0;
  expect(scenario(0)).toMatchObject({unique:900,inferences:0,total:54000});
});

it('uses a full seven-day observation window, matching a saved item only to its owner',()=>{
  const demo=sampleStudy();
  const scheduled=()=>analyseStudy(demo,filter,240).rates.find(r=>r.name==='scheduled');
  expect(scheduled()).toMatchObject({numerator:1,denominator:1});
  const plan=demo.events.find(e=>e.kind==='plan')!;
  plan.at++;
  expect(scheduled()?.ratio).toBe(0);
  plan.at--;plan.visitor='c'.repeat(20);
  expect(scheduled()?.ratio).toBe(0);
  const short=analyseStudy(demo,{...filter,to:'2026-09-04'},240);
  expect(short.rates.find(r=>r.name==='scheduled')).toMatchObject({denominator:0,ratio:null});
});
it('excludes failed, unconsented, automated and repeated events, and rejects extra fields',()=>{
  const demo=sampleStudy();
  const expected=analyseStudy(demo,filter,240);
  const first=demo.events[0];
  demo.events.push({...first},{...first,event:'2'.repeat(20),bot:true},{...first,event:'3'.repeat(20),committed:false},
    {...first,event:'4'.repeat(20),permitted:false});
  expect(analyseStudy(demo,filter,240)).toEqual(expected);
  expect(signal.safeParse({...first,email:'forbidden'}).success).toBe(false);
  expect(expected.activity.impressions).toBe(2);
  expect(expected.total).toBe(30);
});
it('reports missing prices and absent samples separately from a free resource',()=>{
  const demo=sampleStudy();
  const empty=analyseStudy(demo,{...filter,stage:'after'},240);
  expect(empty.rates.every(r=>r.ratio===null)).toBe(true);
  expect(empty.total).toBeNull();
  expect(analyseStudy(demo,{...filter,version:'v2'},240).total).toBeNull();
  const reduced=analyseStudy(demo,filter,1);
  expect(reduced.scenarios.map(s=>s.inferences)).toEqual([30,30,30]);
  expect(reduced.unitCosts.find(c=>c.unit==='inferences')?.amount).toBe(0);
});
