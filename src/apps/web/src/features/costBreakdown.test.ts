import {describe,expect,it} from 'vitest';
import {expense} from '@tripmate/api-contract/journey';
import {breakdown,decimalAmount} from './costBreakdown';

const row=expense.parse({id:'original',ownerUid:'anna',createdAt:Date.parse('2026-01-01T19:00:00Z'),
  originalAmount:500000,currency:'VND',category:'Lưu trú',visibility:'shared',note:'',splitWith:['anna','bert','cora']});
const zone='Asia/Ho_Chi_Minh';
describe('expense report',()=>{
  it('nets only applied deposits and actual refunds using trip days',()=>{
    expect(breakdown([{...row,deposit:'held'},{...row,deposit:'returned',refundOf:'original'},
      {...row,deposit:'applied'},{...row,originalAmount:200000,refundOf:'applied'}],'shared','date','anna',zone))
      .toEqual([{key:'2026-01-02',currency:'VND',amount:300000}]);
  });
  it('keeps the scope and each currency separate and honors legacy payer and remainder',()=>{
    const rows=[row,{...row,originalAmount:0.29,currency:'USD',payerUid:'bert'},
      {...row,visibility:'private' as const,originalAmount:125000}];
    expect(breakdown(rows,'shared','payer','anna',zone)).toEqual([
      {key:'anna',currency:'VND',amount:500000},{key:'bert',currency:'USD',amount:29}]);
    expect(breakdown(rows,'private','category','bert',zone)).toEqual([]);
    expect(breakdown(rows,'private','category','anna',zone)[0].amount).toBe(125000);
    expect(breakdown(rows,'shared','mine','anna',zone).map(r=>r.amount)).toEqual([10,166667]);
  });
  it('prints minor units without decimal rounding or exponential notation',()=>{
    expect(decimalAmount(9007199254740991,'USD')).toBe('90071992547409.91');
    expect(decimalAmount(1,'KWD')).toBe('0.001');
    expect(decimalAmount(999,'VND')).toBe('999');
  });
});
