import {expect,it} from 'vitest';
import {currentPack,redactExpired,type Pack} from './roadStore';

const now=100_000;
const pack:Pack={
  trip:'a',revision:1,grant:'grant',login:'initial',zone:'Asia/Ho_Chi_Minh',
  title:'Chuyến đi',contact:'Quầy hỗ trợ',downloaded:now,until:now+1000,
  stops:[{title:'Hồ',date:'2027-03-20',location:'Bến thuyền',note:'Điểm hẹn'}],
  costs:[{amount:27000,operationId:'pending',revision:1,category:'Ăn uống'}],
};

it('leaves a live offline pack intact, including the small allowed device clock skew',()=>{
  for(const time of [now-60_000,now,now+999]){
    expect(currentPack(pack,time)).toBe(true);
    expect(redactExpired(pack,time)).toBe(pack);
  }
});
it.each([now-60_001,now+1000,now+2000])('scrubs expired itinerary data at %d and never revives it after clock rollback',time=>{
  const next=redactExpired(pack,time);
  expect(next.title).toBe('');
  expect(next.contact).toBeUndefined();
  expect(next.stops).toEqual([]);
  expect(next.costs).toEqual(pack.costs);
  expect(next.grant).toBe(pack.grant);
  expect(currentPack(next,now)).toBe(false);
  expect(redactExpired(next,now)).toBe(next);
  expect(redactExpired(next,time)).toBe(next);
});
