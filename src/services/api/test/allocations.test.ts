import { describe,expect,it } from 'vitest';
import { debitFund,fundTotals,fundLines,allocateExpense,apportion,costAllocation,refundAllocation,type Allocation } from '@tripmate/api-contract/journey';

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

describe('F06 shared fund',()=>{
  const book={target:500,accounts:[
    {uid:'b',incoming:500,spent:300,returned:100},
    {uid:'a',incoming:100,spent:0,returned:0},
    {uid:'c',incoming:900,spent:0,returned:900},
  ]};
  it('allocates from unspent and unreturned amounts, with stable rounding',()=>{
    expect(debitFund(book,199)?.paid).toEqual(rows(100,99));
    expect(fundTotals(book)).toEqual({incoming:1500,spent:300,returned:1000,left:200});
    expect(debitFund(book,201)).toBeNull();
    expect(debitFund(book,0)).toBeNull();
    expect(debitFund(book,0.9)).toBeNull();
  });
  it('conserves money through repeated odd debits',()=>{
    let next=book;
    for(const n of [3,11,101,1,84]){
      const debit=debitFund(next,n)!;
      expect(debit.paid.reduce((sum,line)=>sum+line.minorAmount,0)).toBe(n);
      expect(fundLines(debit.book).every(line=>line.left>=0)).toBe(true);
      next=debit.book;
    }
    expect(fundTotals(next).left).toBe(0);
    expect(debitFund(next,1)).toBeNull();
  });
});
