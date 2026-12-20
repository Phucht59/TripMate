import { describe, expect, it } from 'vitest';
import { visitPlan } from '@tripmate/api-contract';
import { feasibleOrder, timeline } from './visitTiming';
import type { TimedVisit } from './optimize';

const stop=(stopId:string,time:string|null,minutes=60,windows?:{open:string;close:string}[]):TimedVisit=>
  ({stopId,title:stopId,time,day:'1',visit:{minutes,windows}});
const a=stop('a','08:00');
const b=stop('b','10:30',75,[{open:'08:00',close:'11:00'},{open:'13:00',close:'17:00'}]);
const c=stop('c','14:30');
const free=new Set<string>();

describe('Opening hours and travel time',()=>{
  it('waits through a lunch closure and accounts for the full visit',()=>{
    expect(timeline([a,b,c],[5400,900],free).items).toMatchObject([
      {start:480,end:540},{start:780,end:855,wait:150},{start:870,end:930}
    ]);
  });
  it('rejects overlapping windows, invalid times, unbounded stays and closed days',()=>{
    expect(visitPlan.safeParse({minutes:60,windows:[{open:'08:00',close:'13:00'},{open:'12:30',close:'15:00'}]}).success).toBe(false);
    expect(visitPlan.safeParse({minutes:0}).success).toBe(false);
    expect(visitPlan.safeParse({minutes:5,windows:[{open:'19:00',close:'06:00'}]}).success).toBe(false);
    expect(timeline([a,stop('b','10:00',60,[])],[600],free).failed).toBe(1);
    expect(timeline([stop('a','23:50')],[],free).failed).toBe(0);
  });
  it('allows the exact closing time and refuses a missed locked appointment',()=>{
    const row=stop('d','10:00',60,[{open:'08:00',close:'11:00'}]);
    const locked=new Set(['d']);
    expect(timeline([a,row],[3600],locked).failed).toBe(-1);
    expect(timeline([a,row],[3601],locked).failed).toBe(1);
    expect(timeline([a,row],[3601],free).failed).toBe(1);
  });
  it('moves a closing venue ahead of a shorter but impossible route',()=>{
    const urgent=stop('u','12:00',30,[{open:'08:00',close:'10:00'}]);
    const rows=[a,stop('b','10:00'),urgent];
    const cost=(_:number,i:number,j:number)=>i===0 && j===2?900:300;
    expect(feasibleOrder(rows,cost,false,new Set())).toEqual([0,2,1]);
    expect(feasibleOrder(rows,cost,false,new Set([1]))).toBeUndefined();
  });
});
