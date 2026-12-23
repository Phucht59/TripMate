import {expect, it} from 'vitest';
import {postTime} from './postTime';

it('uses the local calendar across midnight, including New Year',()=>{
  const now = new Date(2027,0,1,0,1).getTime();
  expect(postTime(now-120_000,'vi',now).label).toMatch(/^Hôm qua lúc 23:59/);
  expect(postTime(now-120_000,'en-US',now).label).toMatch(/^Yesterday at 11:59/);
  const old=postTime(new Date(2026,11,30,23,55).getTime(),'vi',now);
  expect(old.label).toBe(old.full);
});
it('keeps short labels for today and tolerates a fast client clock',()=>{
  const now=new Date(2026,11,26,9,30).getTime();
  expect(postTime(now-125_000,'vi',now).label).toBe('2 phút trước');
  expect(postTime(now-3600_000,'en',now).label).toBe('1 hr ago');
  expect(postTime(now+60_000,'vi',now).label).toBe('Vừa xong');
});
