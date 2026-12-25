import {expect,it} from 'vitest';
import {deliveryCache,validMs} from '../src/disc/delivery.ts';
import type {Display,Pointer} from '../src/disc/learning.ts';

const entry:Pointer={kind:'post',id:'p1',generation:'version'};
const sample:Display={entry,uid:'a',at:0,profileVersion:0,version:0,session:'first',surface:'home',rank:1};
it('pins the first ranking, rejects expired cursors even after republishing the same scope',()=>{
  let now=0;
  const cache=deliveryCache(()=>now);
  const order=cache.publish('s',[entry],false);
  expect(cache.publish('s',[],true)).toEqual(order);
  const cursor=cache.deliver([],{scope:'s',stamp:order.stamp,index:1})!;
  expect(cache.resume('s',cursor)).toEqual({order,index:1});
  expect(cache.resume('t',cursor)).toBeNull();
  now=300001;
  expect(cache.resume('s')).toBeNull();
  expect(cache.publish('s',[],true).stamp).not.toBe(order.stamp);
  expect(cache.resume('s',cursor)).toBeNull();
});
it('never applies an evicted session cursor to a later snapshot with the same identifiers',()=>{
  const cache=deliveryCache();
  const order=cache.publish('old',[entry],false);
  const cursor=cache.deliver([],{scope:'old',stamp:order.stamp,index:1})!;
  for(let i=0;i<256;i++)cache.publish(String(i),[],false);
  cache.publish('old',[entry],false);
  expect(cache.resume('old',cursor)).toBeNull();
});
it('keeps search, admin and feed namespaces separate and limits display age and actor',()=>{
  let now=0;
  const cache=deliveryCache(()=>now);
  const key=cache.boundary('admin','s','last')!;
  expect(cache.after('admin','s',key)).toBe('last');
  expect(cache.after('search','s',key)).toBeNull();
  expect(cache.after('admin','other',key)).toBeNull();
  cache.deliver([['k',sample]],null);
  expect(cache.admit('a',['k'])).toEqual([null]);
  now=1000;
  expect(cache.admit('a',['k'])).toEqual([sample]);
  expect(cache.admit('b',['k'])).toEqual([null]);
  expect(cache.matches('k','a','post','p1')).toBe(true);
  expect(cache.matches('k','b','post','p1')).toBe(false);
  expect(cache.matches('k','a','post','p2')).toBe(false);
  expect(cache.matches('k','a','guide','p1')).toBe(false);
  now=validMs+1;
  expect(cache.matches('k','a','post','p1')).toBe(false);
  expect(cache.admit('a',['k'])).toEqual([null]);
  expect(cache.after('admin','s',key)).toBeNull();
});
it('bounds the display window and the aggregate event rate per actor',()=>{
  let now=1000;
  const cache=deliveryCache(()=>now,4096);
  for(let i=0;i<4097;i++)cache.deliver([[String(i),sample]],null);
  expect(cache.admit('a',['0','4096'])).toEqual([null,sample]);
  expect(cache.admit('a',Array(118).fill('k'))).toHaveLength(118);
  expect(cache.admit('a',['4096'])).toBeNull();
  expect(cache.admit('b',['4096'])).toEqual([null]);
  now+=60000;
  expect(cache.admit('a',['4096'])).toEqual([sample]);
});

it('K21 retains the oldest 15-minute display across 521 full pages with a fixed ceiling',()=>{
  let now=0;
  const cache=deliveryCache(()=>now);
  for(let i=0;i<521;i++){
    now=Math.round(900000*i/521);
    cache.deliver(Array.from({length:20},(_,j)=>[i+'-'+j,{...sample,at:now}]),null);
  }
  now=900000;
  expect(cache.admit('a',['0-0','520-19'])?.every(Boolean)).toBe(true);
  now++;
  expect(cache.admit('a',['0-0'])).toEqual([null]);
  for(const bad of [0,19,131073,Infinity,256.4])expect(()=>deliveryCache(()=>now,bad)).toThrow();
});

it('K21 high-capacity mode holds five minutes of distinct page orders at ten times high demand',()=>{
  let now=0;
  const cache=deliveryCache(()=>now,131072);
  const first=cache.publish('first',[entry],false);
  const cursor=cache.deliver([['start',sample]],{stamp:first.stamp,scope:'first',index:1})!;
  for(let i=0;i<1736;i++)cache.publish(String(i),[entry],false);
  now=299999;
  expect(cache.resume('first',cursor)?.index).toBe(1);
  now++;
  expect(cache.resume('first',cursor)).toBeNull();
  expect(cache.admit('a',['start'])).toEqual([sample]);
});
