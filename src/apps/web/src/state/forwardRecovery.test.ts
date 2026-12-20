import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { forwardSlot, restoreForwards, storeForwards, type Forwards } from './forwardRecovery';

let value: string | null;
const createdAt = Date.UTC(2026, 11, 17);
const key = 'a'.repeat(20);
const slot = forwardSlot('group', 'post');
const attempts: Forwards = new Map([[slot, { key, pending: true, createdAt }]]);

beforeEach(() => {
  value = null;
  vi.useFakeTimers();
  vi.setSystemTime(createdAt);
  vi.stubGlobal('sessionStorage', {
    getItem: () => value,
    setItem: (_: string, next: string) => { value = next; },
    removeItem: () => { value = null; },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('restores only a retry, never an active delivery, without renewing its lifetime', () => {
  storeForwards('first', attempts);
  expect(JSON.parse(value!)).toEqual({ actor: 'first', entries: [{ room: 'group', post: 'post', key, createdAt }] });
  vi.setSystemTime(createdAt + 86399999);
  const recovered = restoreForwards('first');
  expect(recovered.get(slot)).toEqual({ key, createdAt, pending: false });
  expect(recovered.has(forwardSlot('other', 'post'))).toBe(false);
  vi.setSystemTime(createdAt + 86400000);
  expect(restoreForwards('first').size).toBe(0);
  expect(value).toBeNull();
});

it('removes attempts on logout, actor switch or acknowledgement', () => {
  for (const actor of [null, 'second']) {
    storeForwards('first', attempts);
    expect(restoreForwards(actor).size).toBe(0);
    expect(value).toBeNull();
  }
  storeForwards('first', attempts);
  storeForwards('first', new Map());
  expect(value).toBeNull();
});

it('ignores unsafe identifiers, future dates and damaged storage', () => {
  const valid = { room: 'group', post: 'post', key, createdAt };
  value = JSON.stringify({actor:'first', entries:[
    { ...valid, room: 'group/a' }, { ...valid, key: 'bad' }, { ...valid, createdAt: createdAt+1 },
  ]});
  expect(restoreForwards('first').size).toBe(0);
  value = '{';
  expect(restoreForwards('first').size).toBe(0);
  vi.stubGlobal('sessionStorage', undefined);
  storeForwards('first', attempts);
  expect(restoreForwards('first').size).toBe(0);
});
