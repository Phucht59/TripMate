import { afterEach, expect, it, vi } from 'vitest';
import { feedPlacesRepresentation } from '@tripmate/api-contract/social';

const session = vi.hoisted(() => ({ generation: 1, verified: true, user: { getIdToken: async () => 'unused' } }));
vi.mock('./session', () => ({ useSession: { getState: () => session } }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const path = '/v1/places';
const signal = new AbortController().signal;
const first = { items: [{ id: 'a', name: 'Hồ' }], nextCursor: null };

it('coalesces low-priority feed reads and keeps the full picker cache independent', async () => {
  const { api, fetchFeedPlaces } = await import('./api');
  const full = { items: [{ ...first.items[0], hours: '9–15' }], nextCursor: 'b' };
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(first)).mockResolvedValueOnce(Response.json(full));
  vi.stubGlobal('fetch', fetch);
  await expect(Promise.all([fetchFeedPlaces(path, signal), fetchFeedPlaces(path, signal)])).resolves.toEqual([first, first]);
  await expect(api(path)).resolves.toEqual(full);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[0][1].priority).toBe('low');
  expect(fetch.mock.calls[0][1].headers.get('accept')).toBe(feedPlacesRepresentation);
  expect(fetch.mock.calls[1][1].headers.has('accept')).toBe(false);
  for (const [, init] of fetch.mock.calls) expect(init.headers.has('authorization')).toBe(false);
});

it('follows legacy cursors once without projecting subsequent pages', async () => {
  const { fetchFeedPlaces } = await import('./api');
  const last = { id: 'b', name: 'Hồ' };
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ ...first, nextCursor: 'a' }))
    .mockResolvedValueOnce(Response.json({ items: [last], nextCursor: null }));
  vi.stubGlobal('fetch', fetch);
  await expect(fetchFeedPlaces(path, signal)).resolves.toEqual({ items: [...first.items, last], nextCursor: null });
  expect(fetch.mock.calls[1][0]).toMatch(/\/v1\/places\?cursor=a$/);
  expect(fetch.mock.calls[1][1].priority).toBe('low');
  expect(fetch.mock.calls[1][1].headers.has('accept')).toBe(false);
});
