import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { restoreReviews, saveReviews } from './reviewRecovery';

let stored: string | null;
const day = 86400000;
const draft = { text: '  Chưa xong  ', stars: 0, baseUpdatedAt: null };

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

it('expires each place independently, even after another place is edited', () => {
  saveReviews('a', new Map([['first', { ...draft }]]));
  vi.setSystemTime(2 * day - 1);
  const restored = restoreReviews('a');
  expect(restored.get('first')).toEqual(draft);
  const second = { text: '', stars: 4, baseUpdatedAt: 123, visitLength: '1to2h' as const };
  restored.set('second', second);
  saveReviews('a', restored);
  vi.setSystemTime(2 * day);
  expect(restoreReviews('a')).toEqual(new Map([['second', second]]));
});

it('removes drafts on sign-out or account change', () => {
  for (const actor of [null, 'b']) {
    saveReviews('a', new Map([['town', { ...draft }]]));
    expect(restoreReviews(actor).size).toBe(0);
    expect(stored).toBeNull();
  }
});

it('rejects invalid or future rows without losing other edits', () => {
  stored = JSON.stringify({ actor: 'a', rows: [
    { place: 'valid', at: day, draft },
    { place: 'bad', at: day, draft: { ...draft, stars: 6 } },
    { place: 'later', at: day + 1, draft },
    { place: 'extra', at: day, draft: { ...draft, token: 'invalid' } },
  ] });
  expect(restoreReviews('a')).toEqual(new Map([['valid', draft]]));
});
