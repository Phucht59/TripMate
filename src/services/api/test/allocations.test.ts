import { describe,expect,it } from 'vitest';
import { allocateExpense,apportion,costAllocation,refundAllocation,type Allocation } from '@tripmate/api-contract/journey';

const rows=(...amounts:number[])=>amounts.map((minorAmount,i)=>({uid:'abcd'[i],minorAmount}));
const request:Allocation={paid:rows(60000,40000),method:'equal',weights:rows(1,1,1)};
describe('F06 shared allocations',()=>{
  it('balances 100,000/3 to the same people regardless of input order',()=>{
    expect(allocateExpense(100000,{...request,weights:[...request.weights].reverse()})?.shares).toEqual(rows(33334,33333,33333));
    expect(allocateExpense(100000,{...request,method:'percent',weights:rows(2500,7500)})?.shares).toEqual(rows(25000,75000));
    expect(allocateExpense(100000,{...request,method:'exact',weights:rows(2,99998)})?.shares).toEqual(rows(2,99998));
    expect(allocateExpense(100000,{...request,method:'parts',weights:rows(1,3)})?.shares).toEqual(rows(25000,75000));
  });
  it('rejects mismatched payers, shares, percentages and repeated member IDs',()=>{
    expect(allocateExpense(100001,request)).toBeNull();
    expect(allocateExpense(100000,{...request,method:'percent',weights:rows(2000,7999)})).toBeNull();
    expect(allocateExpense(100000,{...request,method:'exact',weights:rows(99999)})).toBeNull();
    expect(costAllocation.safeParse({...request,paid:[...request.paid,...request.paid]}).success).toBe(false);
  });
  it('rounds with integer arithmetic even when intermediate products exceed safe numbers',()=>{
    const values=apportion(999999999999,rows(999999999999,999999999998));
    expect(values).toEqual(rows(500000000000,499999999999));
  });
  it('partial refunds never reclaim more than each remaining line and all sums close',()=>{
    let prior={amount:100000,...allocateExpense(100000,request)!};
    for(const amount of [1,33333,231,66435]){
      const refund=refundAllocation(prior,amount);
      for(const side of ['paid','shares'] as const){
        expect(refund[side].reduce((n,item)=>n+item.minorAmount,0)).toBe(amount);
        expect(refund.next[side].every(item=>item.minorAmount>=0)).toBe(true);
      }
      prior=refund.next;
    }
    expect(prior.amount).toBe(0);
    expect(()=>refundAllocation(prior,1)).toThrow();
  });
});
