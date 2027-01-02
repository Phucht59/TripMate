import {expect,it} from 'vitest';
import {dayCities,dayPlan,dayStops} from './dayPlan';

it('rebuilds a first outing from trusted places, preserving the chosen order and recomputing times',()=>{
  expect(dayCities.length).toBeGreaterThan(0);
  for(const {key,city} of dayCities){
    const ids=dayStops(key).slice(0,5).map(s=>s[4]!).reverse();
    const plan=dayPlan(key,ids);
    expect(plan?.city).toBe(city);
    expect(plan?.places).toEqual(ids);
    expect(plan?.stops[0][1]).toBe('08:00');
    expect(plan!.stops[1][1]>'08:00').toBe(true);
    const six=dayStops(key).slice(0,6).map(stop=>stop[4]!);
    if(six.length===6)expect(dayPlan(key,six)).toBeUndefined();
    expect(dayPlan(key,[ids[0],ids[0]])).toBeUndefined();
    expect(dayPlan(key,[...ids,'foreign'])).toBeUndefined();
    expect(dayPlan(key,['foreign'])).toBeUndefined();
    expect(dayPlan(key,[])).toBeUndefined();
  }
});
