import { describe, expect, it } from 'vitest';
import { assignSlots, fastestOrder, routeWindows, type TimedVisit } from './optimize';
import { fromPixel, mercator } from './streetTiles';

describe('Itinerary optimization',()=>{
  it('uses directed costs and includes the onward leg',()=>{
    const seconds=[[0,10,30,0],[10,0,5,8],[30,4,0,60]];
    const time=(_:number,i:number,j:number)=>seconds[i][j];
    expect(fastestOrder(3,time,false)).toEqual([0,1,2]);
    expect(fastestOrder(3,time,true)).toEqual([0,2,1]);
    expect(fastestOrder(3,time,true,new Set([1]))).toEqual([0,1,2]);
  });
  it('retains slot times and transport modes including the next day',()=>{
    const rows:TimedVisit[]=['a','b','c','d'].map((id,i)=>({stopId:id,title:id,day:i===3?'2':'1',time:i+':00'}));
    rows[1].arrival={from:'a',mode:'motorcycle'};
    rows[2].arrival={from:'b',mode:'pedestrian'};
    rows[3].arrival={from:'c',mode:'motorcycle'};
    const result=assignSlots(rows,[0,2,1,3]);
    expect(result.map(r=>r.time)).toEqual(rows.map(r=>r.time));
    expect(result.map(r=>r.arrival)).toEqual([undefined,{from:'a',mode:'motorcycle'},
      {from:'c',mode:'pedestrian'},{from:'b',mode:'motorcycle'}]);
    expect(rows[3].arrival.from).toBe('c');
  });
  it('handles time-dependent leg costs and preserves the original in ties',()=>{
    expect(fastestOrder(4,(step,_,to)=>to===[0,3,1,2][step]?1:4,false)).toEqual([0,3,1,2]);
    expect(fastestOrder(5,()=>5,false)).toEqual([0,1,2,3,4]);
    expect(()=>fastestOrder(3,()=>Infinity,false)).toThrow();
  });
  it('converts pointer movement in projected pixels back to latitude and longitude',()=>{
    const [lat,lon]=fromPixel([16.4,107.5],128,-70,15000);
    expect((lon-107.5)*15000).toBeCloseTo(128);
    expect((mercator(lat)-mercator(16.4))*15000).toBeCloseTo(70);
    expect(fromPixel([0,179],2,0,1)[1]).toBe(-179);
    expect(fromPixel([84,0],0,-10000,1)[0]).toBe(85);
  });
});

it('considers moves across the old matrix boundaries and covers the final slots',()=>{
  expect(routeWindows(2)).toEqual([]);
  expect(routeWindows(12)).toEqual([0]);
  expect(routeWindows(13)).toEqual([0,1]);
  for(let count=13;count<=60;count++){
    const starts=routeWindows(count);
    expect(starts).toContain(count-12);
    expect(new Set(starts).size).toBe(starts.length);
    for(let i=0;i+2<count;i+=11)expect(starts).toContain(i);
    for(let i=1;i<count-1;i++)expect(starts.some(s=>s<i && s+12>i+1)).toBe(true);
  }
});
