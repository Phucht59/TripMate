import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { restoreComments, saveComments } from './commentRecovery';

let stored: string | null;
const day = 86400000;
const draft = () => ({ body: '  Hẹn sáng mai', operationId: 'a'.repeat(20), placeNames: ['Cửa Đông'], placeIds: ['hoi-an'] });

beforeEach(() => {
  stored = null;
  vi.useFakeTimers();
  vi.setSystemTime(day);
  vi.stubGlobal('sessionStorage', {
    getItem: () => stored,
    setItem: (_: string, data: string) => { stored = data; },
    removeItem: () => { stored = null; },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('keeps the exact attempt and expires it independently of edits on another post', () => {
  const first = { ...draft(), submitted: true };
  saveComments('me', { first });
  vi.setSystemTime(2 * day - 1);
  const next = { ...draft(), body: '', placeIds: [], operationId: 'b'.repeat(20) };
  const recovered = restoreComments('me');
  expect(recovered.first).toEqual(first);
  saveComments('me', { ...recovered, next });
  vi.setSystemTime(2 * day);
  expect(restoreComments('me')).toEqual({ next });
  saveComments('me', { next: { ...next, placeNames: [] } });
  expect(stored).toBeNull();
});

it('purges mismatched, signed-out and invalid drafts', () => {
  for (const actor of ['different', null]) {
    saveComments('me', { first: draft() });
    expect(restoreComments(actor)).toEqual({});
    expect(stored).toBeNull();
  }
  saveComments('me', { first: { ...draft(), placeNames: ['A', 'B', 'C', 'D'] } });
  expect(restoreComments('me')).toEqual({});
  expect(stored).toBeNull();
  vi.stubGlobal('sessionStorage', undefined);
  saveComments('me', { first: draft() });
  expect(restoreComments('me')).toEqual({});
});
