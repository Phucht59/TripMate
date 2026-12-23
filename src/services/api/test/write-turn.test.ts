import {expect, it} from 'vitest';
import {createWriteTurn} from '../src/write-turn.ts';

it('serializes only the same post on the same store, releases after failure and never shares results', async () => {
  const run = createWriteTurn();
  const db = {};
  let release!: () => void;
  const gate = new Promise<void>(resolve => {release = resolve;});
  const seen: boolean[] = [];
  const first = run(db, 'lake', async waited => {
    seen.push(waited);
    await gate;
    throw new Error('changed access');
  });
  const second = run(db, 'lake', async waited => { seen.push(waited); return 42; });
  const third = run(db, 'lake', async waited => { seen.push(waited); return 99; });
  expect(await run(db, 'city', async waited => waited)).toBe(false);
  expect(await run({}, 'lake', async waited => waited)).toBe(false);
  expect(seen).toEqual([false]);
  release();
  await expect(first).rejects.toThrow('changed access');
  expect(await Promise.all([second,third])).toEqual([42,99]);
  expect(seen).toEqual([false,true,true]);
  expect(await run(db,'lake',async waited=>waited)).toBe(false);
});

it('bounds local waiting and still runs the independent transaction at capacity', async () => {
  const run = createWriteTurn();
  const db = {};
  let release!: () => void;
  const gate = new Promise<void>(resolve => {release = resolve;});
  const waiting = Array.from({length:32},()=>run(db,'lake',async waited=>{
    await gate;
    return waited;
  }));
  expect(await run(db,'lake',async waited=>waited)).toBe(false);
  release();
  expect((await Promise.all(waiting)).filter(Boolean)).toHaveLength(31);
  expect(await run(db,'lake',async waited=>waited)).toBe(false);
});
