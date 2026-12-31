import {it, expect} from 'vitest';
import {quoteRoute,routeKey,usableQuote,roadLifetime,type LegQuote} from './delayRoads';
import type {TimedVisit} from './optimize';

const now=Date.parse('2026-12-31T08:00:00+07:00');
const visit=(id:string):TimedVisit=>({stopId:id,title:id,time:'09:15',date:'2027-01-02',day:'2/1',
  place:{coordinates:[12,108],id,name:id,category:'',region:'',destination:'',photo:''}});
const a=visit('a'),b=visit('b'),c=visit('c');
const road:LegQuote={source:'Valhalla',at:now,mode:'auto',minutes:3};
const key=routeKey('trip',1,[a,b]);
it('requires the same trip revision, date, direction, pair, pins and mode',()=>{
  expect(routeKey('other',1,[a,b])).not.toBe(key);
  expect(routeKey('trip',2,[a,b])).not.toBe(key);
  for(const visits of [[a,c],[b,a],[a,{...b,date:'2027-01-03'}],[a,{...b,time:'10:00'}],
    [a,{...b,arrival:{from:'a',mode:'pedestrian' as const}}],
    [{...a,place:{...a.place!,coordinates:[12,109] as [number,number]}},b]]){
    expect(routeKey('trip',1,visits)).not.toBe(key);
  }
});
it('limits estimates by the oldest leg. Never reuses an onward or manual estimate',()=>{
  const rows=[a,b,c];
  const id=routeKey('trip',1,rows);
  const leg={...road,at:now-2000,minutes:8};
  const quote=quoteRoute(id,rows,[road,leg,{...road,minutes:80}],now);
  expect(quote?.legs.map(l=>l?.minutes)).toEqual([3,8]);
  expect(usableQuote(quote,['a','b','c'],now+roadLifetime-2001)).toBe(true);
  expect(usableQuote(quote,['a','b','c'],now+roadLifetime-2000)).toBe(false);
  expect(usableQuote(quote,['b','a','c'],now)).toBe(false);
  expect(usableQuote(quote,['a','b'],now)).toBe(false);
  expect(quoteRoute(id,rows,[road,undefined],now)).toBeUndefined();
  expect(quoteRoute(id,rows,[road,leg],now+roadLifetime)).toBeUndefined();
  expect(quoteRoute(id,rows,[road,leg],now-1)).toBeUndefined();
  expect(quoteRoute(id,rows,[null,leg],now)?.legs).toEqual([null,leg]);
  for(const minutes of [0,1.3,1441,NaN])expect(quoteRoute(key,[a,b],[{...road,minutes}],now)).toBeUndefined();
});
