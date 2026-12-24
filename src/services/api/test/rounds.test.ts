import { describe, expect, it } from 'vitest';
import { priceFit,preferences, rankedDates, setup, type Answer, type Setup } from '@tripmate/api-contract/rounds';

const start='2026-12-25',end='2026-12-30';
const config:Setup={start,end,days:2,kind:'destination',deadline:1,options:['Đà Lạt','Măng Đen'],multiple:false,suggestions:false};
const open:Answer={choices:[1],free:[{start,end}],busy:[],budget:null,maxDays:2,weekend:false};

describe('T16 · travel windows',()=>{
  it('combines adjacent ranges, never bridges a gap and subtracts a single busy day',()=>{
    const free=[{start,end:'2026-12-25'},{start:'2026-12-26',end:'2026-12-27'},{start:end,end}];
    const busy=[{start:'2026-12-27',end:'2026-12-27'}];
    const candidates=rankedDates(config,[{...open,free,busy}]);
    expect(candidates.map(row=>row.available)).toEqual([1,0,0,0,0]);
    expect(candidates[0].start).toBe(start);
  });
  it('uses weekend preferences only after coverage and breaks equal ties by date',()=>{
    expect(rankedDates(config,[open])[0].start).toBe(start);
    const preferred={...open,weekend:true};
    expect(rankedDates(config,[preferred])[0].start).toBe('2026-12-26');
    expect(rankedDates(config,[preferred,{...open,free:[{start,end:'2026-12-26'}]}])[0].start).toBe(start);
    expect(rankedDates(config,[{...open,maxDays:1}]).every(d=>!d.available)).toBe(true);
  });
  it('counts every calendar day once across leap day and never serializes personal data in matches',()=>{
    const range={start:'2028-02-28',end:'2028-03-01'};
    const rows=rankedDates({...config,...range},[{...open,budget:{low:1,high:7654321},free:[range,range]}]);
    expect(rows.map(row=>[row.start,row.available])).toEqual([['2028-02-28',1],['2028-02-29',1]]);
    expect(JSON.stringify(rows)).not.toContain('7654321');
  });
  it('rejects duplicates, reversed days, invalid budgets and unbounded searches',()=>{
    expect(setup.safeParse({...config,options:['Đà Lạt',' đà lạt ']}).success).toBe(false);
    expect(setup.safeParse({...config,end:'2030-01-01'}).success).toBe(false);
    expect(preferences.safeParse({...open,choices:[0,0]}).success).toBe(false);
    expect(preferences.safeParse({...open,busy:[{start:end,end:start}]}).success).toBe(false);
    expect(preferences.safeParse({...open,budget:{low:100,high:99}}).success).toBe(false);
  });
});

it('keeps uncertain dates out of attendance and honors busy days and trip duration',()=>{
  const maybe={...open,free:[],possible:[{start,end}]};
  const ranked=rankedDates(config,[maybe,{...maybe,busy:[{start,end}]},{...maybe,maxDays:1}]);
  expect(ranked.every(day=>day.available===0 && day.possible===1)).toBe(true);
  expect(rankedDates(config,[{...open,possible:[{start,end}]}])[0].possible).toBe(0);
});
it('never infers affordability from budgets and withholds one-sided or small cohorts',()=>{
  const yes:Answer={...open,affordability:['fits','high']};
  const no:Answer={...open,affordability:['high','high']};
  const group=[yes,yes,yes,no,no,no];
  expect(priceFit(config.options,group.slice(1))).toEqual([null,null]);
  expect(priceFit(config.options,group)).toEqual(['mixed',null]);
  expect(priceFit(config.options,[...group,{...open,budget:{low:1,high:99000}}])).toEqual(['mixed',null]);
  expect(priceFit(config.options,[...group,no])).toEqual(['few',null]);
});
