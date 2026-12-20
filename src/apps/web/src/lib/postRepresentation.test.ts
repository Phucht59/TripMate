import { afterEach, expect, it, vi } from 'vitest';
import { openingRepresentation, photoCheckRepresentation, postRepresentation } from '@tripmate/api-contract/social';
import { api } from './api';

const state = vi.hoisted(() => ({ generation: 1, verified: true, user: { getIdToken: async () => 'token' } }));
vi.mock('./session', () => ({ useSession: { getState: () => state } }));
const post = '/v1/posts/a';
const photo = post + '/media/b';
const open = () => api(post, { photoId: 'b' });
const advertise = () => api(photo, { binary: true });
const webp = () => new Response('photo', { headers: {
  'Content-Type': 'image/webp', 'X-TripMate-Post': postRepresentation,
} });
afterEach(() => { vi.unstubAllGlobals(); });

it('does not retry a denied photo through the ordinary post URL', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(webp()).mockResolvedValueOnce(new Response('{}', { status: 404 }));
  vi.stubGlobal('fetch', fetch);
  await advertise();
  await expect(open()).rejects.toMatchObject({status:404});
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][0]).toBe(photo);
  expect(fetch.mock.calls[1][1].headers.get('Accept')).toBe(postRepresentation);
});

it('rechecks the account before consuming an in-flight response', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(webp()).mockImplementationOnce(async () => {
    state.generation++;
    return new Response('{}', { headers: { 'Content-Type': postRepresentation } });
  });
  vi.stubGlobal('fetch', fetch);
  await advertise();
  await expect(open()).rejects.toMatchObject({name:'AbortError'});
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('falls back after server rollback and forgets the incompatible format', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(webp()).mockResolvedValueOnce(webp())
    .mockResolvedValueOnce(Response.json({id:'a'})).mockResolvedValueOnce(Response.json({id:'a'}));
  vi.stubGlobal('fetch', fetch);
  await advertise();
  expect(await open()).toEqual({id:'a'});
  expect(await open()).toEqual({id:'a'});
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([photo, photo, post, post]);
});

it('rechecks the live attachment when a guest opens a public tile', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(webp()).mockResolvedValueOnce(new Response('{}', { status: 404 }));
  vi.stubGlobal('fetch', fetch);
  await api(photo, { binary: true, auth: 'never' });
  await expect(api(post, { photoId: 'b', auth: 'never' })).rejects.toMatchObject({status:404});
  expect(fetch).toHaveBeenCalledTimes(2);
  const [url,options] = fetch.mock.calls[1];
  expect(url).toBe(photo);
  expect(options.headers.has('Authorization')).toBe(false);
  expect(options.headers.get('Accept')).toBe(postRepresentation);
});

it.each([
  { options: { openingPhoto: true }, mime: openingRepresentation },
  { options: { checkPhoto: true }, mime: photoCheckRepresentation },
])('reads $mime directly and keeps older image responses binary', async ({ options, mime }) => {
  const grant = new Response('{"bytes":5}', { headers: { 'Content-Type': mime + '; charset=utf-8' } });
  const blob = vi.spyOn(grant, 'blob');
  const fetch = vi.fn().mockResolvedValueOnce(grant).mockResolvedValueOnce(webp());
  vi.stubGlobal('fetch', fetch);
  const read = () => api(photo, { binary: true, ...options });
  await expect(read()).resolves.toEqual({ data: { bytes: 5 } });
  expect(blob).not.toHaveBeenCalled();
  expect(fetch.mock.calls[0][1].headers.get('Accept')).toBe(mime);
  await expect(read()).resolves.toBeInstanceOf(Blob);
});

it('rejects malformed grants without interpreting them as images', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{', {
    headers: { 'Content-Type': openingRepresentation },
  })));
  await expect(api(photo, { binary: true, openingPhoto: true })).rejects.toBeInstanceOf(SyntaxError);
});
