import { Hono } from 'hono';
import { expect, it, vi } from 'vitest';
import { verifyIdToken } from '../index.ts';
import type { ApiEnv } from '../src/http.ts';

it('overlaps only membership with revocation on member reads and never admits a stale actor', async () => {
  for (const mode of ['ok', 'revoked', 'mismatch', 'disabled', 'offline', 'invalid', 'write']) {
    const app = new Hono<ApiEnv>();
    const entered = vi.fn();
    const get = vi.fn(async () => {
      if (mode === 'offline' || mode === 'revoked') throw new Error('offline');
      return { data: () => ({ enabled: mode !== 'disabled' }) };
    });
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const verify = vi.fn(async (_: string, check: boolean) => {
      if (mode === 'invalid') throw { code: 'auth/invalid-id-token' };
      if (check) {
        await gate;
        if (mode === 'revoked') throw { code: 'auth/id-token-revoked' };
      }
      return { uid: check && mode === 'mismatch' ? 'other' : 'reader',
        email_verified: true, firebase: { sign_in_provider: 'password' } };
    });
    const doc = vi.fn(() => ({ get }));
    const admin = () => ({ auth: { verifyIdToken: verify }, db: { doc } });
    app.onError((_, c) => c.text('offline', 503));
    app.all('/inbox', verifyIdToken(admin as unknown as Parameters<typeof verifyIdToken>[0]), c => {
      entered(c.get('actor').uid);
      return c.text('ok');
    });
    const response = app.request('/inbox', { method: mode === 'write' ? 'POST' : 'GET',
      headers: { authorization: 'Bearer ' + 'a'.repeat(100) } });
    await vi.waitFor(() => expect(verify).toHaveBeenCalledTimes(['write','invalid'].includes(mode) ? 1 : 2));
    expect(get).toHaveBeenCalledTimes(['write','invalid'].includes(mode) ? 0 : 1);
    expect(entered).not.toHaveBeenCalled();
    release();
    const expected = ({ revoked: 401, mismatch: 401, disabled: 403, offline: 503, invalid: 401 } as Record<string,number>)[mode] ?? 200;
    expect((await response).status).toBe(expected);
    expect(entered).toHaveBeenCalledTimes(expected === 200 ? 1 : 0);
    expect(get).toHaveBeenCalledTimes(mode === 'invalid' ? 0 : 1);
    if (mode !== 'invalid') expect(doc).toHaveBeenCalledWith('members/reader');
  }
});

it('exposes only numeric stage timings for staging member reads', async () => {
  for (const projectId of ['tripmate-stg-518b6', 'tripmate-518b6', 'demo-test']) {
    const app = new Hono<ApiEnv>();
    const identity = { uid: 'reader', email_verified: true, firebase: { sign_in_provider: 'password' } };
    const admin = () => ({ projectId, auth: { verifyIdToken: async () => identity },
      db: { doc: () => ({ get: async () => ({ data: () => ({ enabled: true }) }) }) } });
    app.all('/inbox', verifyIdToken(admin as unknown as Parameters<typeof verifyIdToken>[0]),
      c => c.text(c.get('readTiming') ?? ''));
    for (const method of ['GET','POST']) {
      const res = await app.request('/inbox', { method, headers: { authorization: 'Bearer ' + 'a'.repeat(100) } });
      expect(res.status).toBe(200);
      if (method === 'GET' && projectId === 'tripmate-stg-518b6') {
        expect(await res.text()).toMatch(/^signature;dur=[0-9]+, auth;dur=[0-9]+, member;dur=[0-9]+, gate;dur=[0-9]+$/);
      } else expect(await res.text()).toBe('');
    }
  }
});

it('waits for membership even when revocation resolves first', async () => {
  for (const state of ['active', 'absent', 'disabling', 'synthetic', 'offline']) {
    const app = new Hono<ApiEnv>();
    const entered = vi.fn();
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    const get = vi.fn(async () => {
      await pending;
      if (state === 'offline') throw new Error('offline');
      return { data: () => state === 'absent' ? undefined : {
        enabled: true, status: state, sandboxSynthetic: state === 'synthetic',
      } };
    });
    const verify = vi.fn(async () => ({
      uid: 'reader', email_verified: true, firebase: { sign_in_provider: 'password' },
    }));
    const admin = () => ({ auth: { verifyIdToken: verify }, db: { doc: () => ({ get }) } });
    app.onError((_, c) => c.text('offline', 503));
    app.get('/v1/community', verifyIdToken(admin as unknown as Parameters<typeof verifyIdToken>[0]), c => {
      entered();
      return c.text('ok');
    });
    const response = app.request('/v1/community', { headers: { authorization: 'Bearer ' + 'a'.repeat(100) } });
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    expect(verify).toHaveBeenCalledTimes(2);
    expect(entered).not.toHaveBeenCalled();
    finish();
    expect((await response).status).toBe(state === 'active' ? 200 : state === 'offline' ? 503 : 403);
    expect(entered).toHaveBeenCalledTimes(state === 'active' ? 1 : 0);
  }
});

it('keeps account enrollment, identity and writes behind the revocation check', async () => {
  for (const [access, method] of [['enroll','GET'], ['identity','GET'], ['member','PUT'],
    ['member','PATCH'], ['member','DELETE'], ['member','POST']] as const) {
    const app = new Hono<ApiEnv>();
    const doc = vi.fn();
    const verify = vi.fn(async () => { throw { code: 'auth/id-token-revoked' }; });
    const admin = () => ({ auth: { verifyIdToken: verify }, db: { doc } });
    app.all('/v1/account', verifyIdToken(admin as unknown as Parameters<typeof verifyIdToken>[0], access),
      c => c.text('unexpected'));
    const token = 'a'.repeat(100);
    const result = await app.request('/v1/account', { method, headers: { authorization: 'Bearer ' + token } });
    expect(result.status).toBe(401);
    expect(verify).toHaveBeenCalledExactlyOnceWith(token, true);
    expect(doc).not.toHaveBeenCalled();
  }
});

it('reads the signed-in profile with membership only after revocation and never exposes denied data', async () => {
  for (const mode of ['active','new','disabled','disabling','synthetic','offline']) {
    const app = new Hono<ApiEnv>();
    const account = { data: () => ({ handle: 'reader' }) };
    const membership = { data: () => mode === 'new' ? undefined : {
      enabled: mode !== 'disabled', status: mode, sandboxSynthetic: mode === 'synthetic',
    } };
    let verified = false;
    const getAll = vi.fn(async () => {
      expect(verified).toBe(true);
      if (mode === 'offline') throw new Error('offline');
      return [membership, account];
    });
    const verifyId = vi.fn(async (_token: string, check: boolean) => {
      verified = check;
      return { uid: 'reader', email_verified: true, firebase: { sign_in_provider: 'password' } };
    });
    const admin = () => ({ auth: { verifyIdToken: verifyId }, db: { doc: (path: string) => path, getAll } });
    app.onError((_, c) => c.text('offline', 503));
    const handler = vi.fn();
    app.get('/v1/account', verifyIdToken(admin as unknown as Parameters<typeof verifyIdToken>[0], 'enroll'), c => {
      handler(c.get('accountSnapshot'));
      return c.text('ok');
    });
    const response = await app.request('/v1/account', { headers: { authorization: 'Bearer ' + 'a'.repeat(100) } });
    expect(getAll).toHaveBeenCalledExactlyOnceWith('members/reader', 'beta2Accounts/reader');
    if (mode === 'active' || mode === 'new') {
      expect(response.status).toBe(200);
      expect(handler).toHaveBeenCalledExactlyOnceWith(account);
    } else {
      expect(response.status).toBe(mode === 'offline' ? 503 : 403);
      expect(handler).not.toHaveBeenCalled();
    }
  }
});

it('batches the requested board with membership only after checking revocation', async () => {
  for(const mode of ['active','revoked','disabled','offline']){
    const app=new Hono<ApiEnv>();
    const board={ref:{path:'beta2Threads/board'}};
    let verified=false;
    const getAll=vi.fn(async()=>{
      expect(verified).toBe(true);
      if(mode==='offline')throw new Error('offline');
      return [{data:()=>({enabled:mode!=='disabled'})},board];
    });
    const verifyIdTokenMock=vi.fn(async(_token:string,check:boolean)=>{
      if(mode==='revoked' && check)throw {code:'auth/id-token-revoked'};
      verified=check;
      return {uid:'reader',email_verified:true,firebase:{sign_in_provider:'password'}};
    });
    const admin=()=>({auth:{verifyIdToken:verifyIdTokenMock},db:{doc:(path:string)=>path,getAll}});
    app.onError((_,c)=>c.text('offline',503));
    const handler=vi.fn();
    app.get('/v1/community',verifyIdToken(admin as unknown as Parameters<typeof verifyIdToken>[0]),c=>{
      handler(c.get('boardSnapshot'));
      return c.text('ok');
    });
    const response=await app.request('/v1/community?groupId=board',{headers:{authorization:'Bearer '+'a'.repeat(100)}});
    expect(response.status).toBe(mode==='active'?200:mode==='revoked'?401:mode==='offline'?503:403);
    if(mode==='revoked')expect(getAll).not.toHaveBeenCalled();
    else expect(getAll).toHaveBeenCalledExactlyOnceWith('members/reader',board.ref.path);
    if(mode==='active')expect(handler).toHaveBeenCalledExactlyOnceWith(board);
    else expect(handler).not.toHaveBeenCalled();
  }
});
