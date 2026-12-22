import { expect, it } from 'vitest';
import { storyDeadline } from './storyTime';

it('uses the server window for both a fast and a slow device clock',()=>{
  const server = 1800000000000;
  for (const skew of [-172800000,0,172800000]) {
    expect(storyDeadline(server+3000,server,120,server+skew)).toBe(3120);
    expect(storyDeadline(server-1,server,120,server+skew)).toBe(120);
  }
});

it('caps malformed windows and supports an older server without a timestamp',()=>{
  expect(storyDeadline(5000,undefined,100,4000)).toBe(1100);
  expect(storyDeadline(1e12,100,20,100)).toBe(86400020);
});
