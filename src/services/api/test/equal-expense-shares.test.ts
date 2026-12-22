import { expect, it } from 'vitest';
import { equalExpenseShares } from '@tripmate/api-contract/journey';

it('keeps existing integer allocation for posting, reversing and explaining the share',()=>{
  const people=Object.freeze(['c','a','b']);
  expect(equalExpenseShares(100000,people)).toEqual([
    {uid:'a',minorAmount:33334},{uid:'b',minorAmount:33333},{uid:'c',minorAmount:33333},
  ]);
  expect(equalExpenseShares(2,people).map(row=>row.minorAmount)).toEqual([1,1,0]);
  expect(equalExpenseShares(100000,[])).toEqual([]);
  for(let n=1;n<=20;n++){
    const ids=Array.from({length:n},(_,i)=>'u'+(n-i));
    for(const minorAmount of [1,2,29,125000,200000,1000000000000]){
      const rows=equalExpenseShares(minorAmount,ids);
      expect(rows).toEqual(equalExpenseShares(minorAmount,[...ids].reverse()));
      expect(rows.reduce((sum,row)=>sum+row.minorAmount,0)).toBe(minorAmount);
      expect(Math.max(...rows.map(x=>x.minorAmount))-Math.min(...rows.map(x=>x.minorAmount))).toBeLessThanOrEqual(1);
    }
  }
});
