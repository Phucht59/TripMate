import { afterEach, expect, it, vi } from 'vitest';
import { setPostHeart } from './api';

const session = vi.hoisted(() => ({ generation: 7, verified: true, user: { getIdToken: async () => 'demo' } }));
vi.mock('./session', () => ({ useSession: { getState: () => session } }));
afterEach(() => {
  session.generation = 7;
  vi.unstubAllGlobals();
});

const write = (enabled = true) => setPostHeart('a', 7, enabled);
const unavailable = () => new Response('{}', { status: 503 });
const current = { id: 'a', hearted: true, heartCount: 3, text: 'private' };

it('accepts the server count directly and keeps only the reaction', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(current));
  vi.stubGlobal('fetch', fetch);
  await expect(write()).resolves.toEqual({ hearted: true, heartCount: 3 });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it.each([true, false])('rechecks once after an ambiguous response to enabled=%s', async enabled => {
  const fetch = vi.fn().mockResolvedValueOnce(enabled ? new Response('{') : unavailable())
    .mockResolvedValueOnce(Response.json({ ...current, hearted: enabled }));
  vi.stubGlobal('fetch', fetch);
  await expect(write(enabled)).resolves.toEqual({ hearted: enabled, heartCount: 3 });
  expect(fetch.mock.calls.map(([url, options]) => [url, options.method ?? 'GET'])).toEqual([
    ['/v1/posts/a/heart', 'PUT'], ['/v1/posts/a', 'GET'],
  ]);
});

it.each([{ id: 'b' }, { hearted: false }, { heartCount: -1 }])('rejects an unrelated or inconsistent read %j', async change => {
  const fetch = vi.fn().mockResolvedValueOnce(unavailable()).mockResolvedValueOnce(Response.json({ ...current, ...change }));
  vi.stubGlobal('fetch', fetch);
  await expect(write()).rejects.toMatchObject({ status: 503 });
  expect(fetch).toHaveBeenCalledTimes(2);
});

it.each([true, false])('invalidates the post on denial, including after an ambiguous write (%s)', async lost => {
  const dispatchEvent = vi.fn();
  vi.stubGlobal('window', { dispatchEvent });
  const fetch = vi.fn();
  if (lost) fetch.mockResolvedValueOnce(unavailable());
  fetch.mockResolvedValueOnce(new Response('{}', { status: 404 }));
  vi.stubGlobal('fetch', fetch);
  await expect(write()).rejects.toMatchObject({ status: 404 });
  expect(fetch).toHaveBeenCalledTimes(lost ? 2 : 1);
  expect(dispatchEvent).toHaveBeenCalledTimes(1);
  expect(dispatchEvent.mock.calls[0][0]).toMatchObject({ type: 'tripmate:post-write-denied', detail: { postId: 'a' } });
});

it('ignores a read that returns after switching accounts', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(unavailable()).mockImplementationOnce(async () => {
    session.generation++;
    return Response.json(current);
  });
  vi.stubGlobal('fetch', fetch);
  await expect(write()).rejects.toMatchObject({ name: 'AbortError' });
  expect(fetch).toHaveBeenCalledTimes(2);
});
