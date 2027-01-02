import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { expenseKey, restoreExpenses, storeExpenses, type PendingExpenses } from './expenseRecovery';

const now = Date.UTC(2026, 11, 31);
const key = expenseKey('linh', 'trip1', undefined, 'ab123456789012345678');
const draft: PendingExpenses = {
  [key]: { tripId: 'trip1', createdAt: now, body: {
    operationId: 'ab123456789012345678', baseRevision: 1, visibility: 'private', currency: 'USD',
    category: 'Ăn uống', originalAmount: 11.25, note: 'Cà phê', splitWith: [],
  } },
};
let value: string | null;
beforeEach(() => {
  value = null;
  vi.useFakeTimers();
  vi.setSystemTime(now);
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

it('retains a private foreign currency request across reload without extending its lifetime', () => {
  storeExpenses('linh', draft);
  vi.setSystemTime(now + 86_399_999);
  expect(restoreExpenses('linh')).toEqual(draft);
  vi.setSystemTime(now + 86_400_000);
  expect(restoreExpenses('linh')).toEqual({});
  expect(value).toBeNull();
});

it.each([null, 'other'])('clears the old tab when authentication resolves to %s', actor => {
  storeExpenses('linh', draft);
  expect(restoreExpenses(actor)).toEqual({});
  expect(value).toBeNull();
  expect(restoreExpenses('linh')).toEqual({});
});

it('ignores corrupted storage and invalid transaction identifiers', () => {
  value = '{';
  expect(restoreExpenses('linh')).toEqual({});
  storeExpenses('linh', draft);
  value = String(value).replace(draft[key].body.operationId, 'bad');
  expect(restoreExpenses('linh')).toEqual({});
  expect(value).toBeNull();
});

it('falls back to in-memory state when tab storage is disabled', () => {
  vi.stubGlobal('sessionStorage', undefined);
  expect(() => storeExpenses('linh', draft)).not.toThrow();
  expect(restoreExpenses('linh')).toEqual({});
  expect(draft[key].body.originalAmount).toBe(11.25);
});

it('migrates the previous v1 list and keeps both books independent per operation', () => {
  const first=draft[key];
  const other={...first,body:{...first.body,visibility:'shared',operationId:'cd123456789012345678',splitWith:['linh']}};
  value=JSON.stringify({actor:'linh',entries:[first,other,first]});
  const restored=restoreExpenses('linh');
  expect(Object.keys(restored)).toHaveLength(2);
  expect(restored[expenseKey('linh','trip1',undefined,other.body.operationId)]).toEqual(other);
  delete restored[key];
  storeExpenses('linh',restored);
  expect(Object.values(restoreExpenses('linh'))).toEqual([other]);
});
