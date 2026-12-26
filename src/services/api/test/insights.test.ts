import {it,expect} from 'vitest';
import {sampleStudy} from '../../../scripts/tm94/insight-fixture.mjs';
import {analyseStudy,signal} from '../src/admin/insights.ts';

const filter={traffic:'scenario',version:'v1',currency:'VND'} as const;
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
