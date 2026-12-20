import { Hono } from 'hono';
import { expect, it, vi } from 'vitest';
import { verifyIdToken } from '../index.ts';
import type { ApiEnv } from '../src/http.ts';

const identity = { uid: 'reader', email_verified: true, firebase: { sign_in_provider: 'password' } };
function setup(verify: (check: boolean) => Promise<typeof identity>, enabled = true, fail = false) {
  const app = new Hono<ApiEnv>();
  const entered = vi.fn();
  const getAll = vi.fn(async (...refs: {path: string}[]) => {
    if (fail) throw new Error('unavailable');
    return refs.map(ref => ({ ref, data: () => ({ enabled, note: 'sensitive' }) }));
  });
  const verifyToken = vi.fn((_: string, check: boolean) => verify(check));
  const admin = () => ({ auth: { verifyIdToken: verifyToken }, db: { doc: (path: string) => ({path}), getAll } });
  app.onError((_, c) => c.text('unavailable', 503));
  app.get('/posts/:postId', verifyIdToken(admin as unknown as Parameters<typeof verifyIdToken>[0], 'postReader'), c => {
    entered(c.get('actor').uid);
    return c.json(c.get('postSnapshot')?.data());
  });
  const request = () => app.request('/posts/river', { headers: { authorization: 'Bearer ' + 'a'.repeat(100) } });
  return { request, entered, getAll, verifyToken };
}

it('reads metadata concurrently but cannot release it before revocation is checked', async () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const {request, entered, getAll} = setup(async check => {
    if (check) await gate;
    return identity;
  });
  const result = request();
  await vi.waitFor(() => expect(getAll).toHaveBeenCalledTimes(1));
  expect(entered).not.toHaveBeenCalled();
  release();
  expect((await result).status).toBe(200);
  expect(entered).toHaveBeenCalledWith('reader');
});

it('rejects revoked and disabled sessions even when the database succeeds or fails first', async () => {
  for (const fail of [true, false]) {
    for (const code of ['auth/id-token-revoked', 'auth/user-disabled', 'unavailable']) {
      const { request, entered } = setup(async check => {
        if (check) {
          await new Promise(resolve => setTimeout(resolve, 5));
          throw {code};
        }
        return identity;
      }, true, fail);
      const response = await request();
      expect(response.status).toBe(code === 'unavailable' ? 503 : 401);
      expect(await response.text()).not.toContain('sensitive');
      expect(entered).not.toHaveBeenCalled();
    }
  }
});

it('rejects invalid claims before a read, identity mismatch, missing access and failed reads', async () => {
  for (const reason of ['signature','unverified','mismatch','disabled','offline']) {
    const {request, entered, getAll} = setup(async check => {
      if (reason === 'signature') throw {code:'auth/invalid-id-token'};
      if (reason === 'unverified') return {...identity, email_verified:false};
      return reason === 'mismatch' && check ? {...identity,uid:'other'} : identity;
    }, reason !== 'disabled', reason === 'offline');
    expect((await request()).status).toBe(({signature:401,unverified:403,mismatch:401,disabled:403,offline:503})[reason]);
    expect(getAll).toHaveBeenCalledTimes(['signature','unverified'].includes(reason) ? 0 : 1);
    expect(entered).not.toHaveBeenCalled();
  }
});

it('never reuses an earlier authorization on a repeat read', async () => {
  let revoked = false;
  const {request,entered,verifyToken,getAll} = setup(async check => {
    if (revoked && check) throw {code:'auth/id-token-revoked'};
    return identity;
  });
  expect((await request()).status).toBe(200);
  revoked = true;
  expect((await request()).status).toBe(401);
  expect(verifyToken.mock.calls.map(call => call[1])).toEqual([false,true,false,true]);
  expect(entered).toHaveBeenCalledTimes(1);
  expect(getAll).toHaveBeenCalledTimes(2);
});
