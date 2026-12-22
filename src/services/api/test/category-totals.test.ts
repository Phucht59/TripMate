import {describe,it,expect} from 'vitest';
import {usageLevel,type expense} from '@tripmate/api-contract/journey';
import type {z} from 'zod';
import {categoryState, updateCategories} from '../src/expenses.ts';

type Expense=z.infer<typeof expense>;
const first:Expense={id:'first',ownerUid:'person',createdAt:0,note:'',category:'Ăn uống',visibility:'shared',
  originalAmount:80,currency:'VND',splitWith:['person']};
describe('F06 category totals',()=>{
  it('does not round up before the chosen threshold',()=>{
    const limit={minorAmount:10001,warnAt:80};
    expect(usageLevel(8000,limit)).toBe('ok');
    expect(usageLevel(8001,limit)).toBe('warn');
    expect(usageLevel(10002,limit)).toBe('over');
  });
  it('reverses an edited line and keeps foreign amounts in minor units',()=>{
    const categories=updateCategories(undefined,'one',undefined,first);
    const next=updateCategories({actual:{VND:80},categories},'two',first,
      {...first,currency:'USD',category:'Lưu trú',originalAmount:1.01});
    expect(next.totals).toEqual([{category:'Lưu trú',currency:'USD',amount:101}]);
    expect(categories.totals?.[0].amount).toBe(80);
  });
  it('detects a missing or stale projection and never guesses category totals',()=>{
    expect(categoryState({actual:{VND:80}}).totals).toBeNull();
    const categories=updateCategories(undefined,'one',undefined,first);
    expect(categoryState({actual:{VND:81},categories}).totals).toBeNull();
    expect(categoryState({actual:{},categories}).totals).toEqual([]);
  });
});
