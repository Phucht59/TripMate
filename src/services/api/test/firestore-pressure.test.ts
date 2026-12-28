import {afterEach, describe, expect, it, vi} from 'vitest';
import {errorEnvelope} from '@tripmate/api-contract';
import {createAuthority} from '../index.ts';
import type {getFirebaseAdmin} from '../lib/firebase-admin.mjs';
import {firestorePressure} from '../src/firestore-pressure.ts';

function provider(services: object) {
  return (() => services) as unknown as typeof getFirebaseAdmin;
}
const exhausted = () => Object.assign(new Error('private provider details'), {code: 8});
const headers = {authorization: 'Bearer ' + 'a'.repeat(88)};

describe('Firestore collection backoff', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('uses only numeric gRPC 8 and a finite, endpoint-specific, non-extending window', () => {
    let now = 0;
    const pressure = firestorePressure(() => now);
    const path = '/v1/trips';
    for (const code of ['8', 'RESOURCE_EXHAUSTED', 14, 429, undefined]) {
      expect(pressure.record('GET', path, Object.assign(Error('quota'), {code}))).toBe(0);
    }
    for (const route of ['/v1/account', '/v1/world/cities', '/v1/trips/foo', '/v1/auth/otp/verify-email']) {
      expect(pressure.record('GET', route, exhausted())).toBe(0);
    }
    expect(pressure.record('POST', path, exhausted())).toBe(0);
    expect(pressure.seconds('GET', path)).toBe(0);
    expect(pressure.record('GET', path, exhausted())).toBe(30);
    now = 29_990;
    expect(pressure.record('GET', path, exhausted())).toBe(1);
    expect(pressure.seconds('GET', '/v1/guides')).toBe(0);
    expect(pressure.seconds('POST', path)).toBe(0);
    now = 30_000;
    expect(pressure.seconds('GET', path)).toBe(0);
  });

  it('returns a fresh retry envelope and resumes reads after 30 seconds', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(100_000);
    const collection = vi.fn()
      .mockImplementationOnce(() => {throw exhausted();})
      .mockImplementation(() => {throw Object.assign(Error('other failure'), {code: 14});});
    const app = createAuthority({publicBrowsing: true, admin: provider({db: {collection}})});
    const first = await app.request('/v1/guides');
    expect(first.status).toBe(503);
    expect(first.headers.get('Retry-After')).toBe('30');
    const body = errorEnvelope.parse(await first.json());
    expect(body).toMatchObject({code: 'firestore-busy', retryable: true, retryAfterSeconds: 30});
    clock.mockReturnValue(101_001);
    const second = await app.request('/v1/guides?query=abc');
    expect(second.status).toBe(503);
    expect(second.headers.get('Retry-After')).toBe('29');
    expect(second.headers.get('Cache-Control')).toBe('private, no-store');
    const retry = errorEnvelope.parse(await second.json());
    expect(retry.requestId).not.toBe(body.requestId);
    expect(retry.retryAfterSeconds).toBe(29);
    expect((await app.request('/v1/guides', {headers: {authorization: 'malformed'}})).status).toBe(401);
    expect((await app.request('/v1/guides', {method: 'POST'})).status).toBe(401);
    expect((await app.request('/v1/guides', {method: 'OPTIONS'})).status).toBe(204);
    expect((await app.request('/v1/capabilities')).status).toBe(200);
    expect(collection).toHaveBeenCalledTimes(1);
    clock.mockReturnValue(130_000);
    const next = await app.request('/v1/guides');
    expect(next.headers.get('Retry-After')).toBeNull();
    expect(await next.json()).toMatchObject({code: 'authority-unavailable'});
    await app.request('/v1/guides');
    expect(collection).toHaveBeenCalledTimes(3);
  });

  it('skips speculative document reads while still enforcing token revocation', async () => {
    const verifyIdToken = vi.fn().mockResolvedValue({
      uid: 'tester', email_verified: true, firebase: {sign_in_provider: 'password'},
    });
    const get = vi.fn().mockRejectedValue(exhausted());
    const admin = provider({auth: {verifyIdToken}, db: {doc: () => ({get})}});
    const app = createAuthority({admin});
    for (let i = 0; i < 2; i++) {
      const result = await app.request('/v1/trips', {headers});
      expect(result.status).toBe(503);
      expect(await result.json()).toMatchObject({code: 'firestore-busy', retryable: true});
      expect(verifyIdToken).toHaveBeenLastCalledWith('a'.repeat(88), true);
    }
    verifyIdToken.mockRejectedValueOnce(Object.assign(Error(), {code: 'auth/id-token-revoked'}));
    expect((await app.request('/v1/trips', {headers})).status).toBe(401);
    expect(get).toHaveBeenCalledTimes(1);
  });
});
