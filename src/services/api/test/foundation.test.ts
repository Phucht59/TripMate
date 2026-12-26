import { describe, expect, it } from 'vitest';
import { errorEnvelope } from '@tripmate/api-contract';
import { createAuthority } from '../index.ts';
import { canRetry, validationField } from '../src/http.ts';
import { tripPermissions } from '../src/trip-access.ts';

describe('Hono public contract', () => {
  const app = createAuthority({ origins: ['https://heytripmate.me'] });

  it('publishes OpenAPI 3.1 with cross-platform Bearer authentication', async () => {
    const response = await app.request('/v1/openapi.json');
    expect(response.status).toBe(200);
    const document = await response.json();
    expect(document.openapi).toBe('3.1.0');
    expect(document.components.securitySchemes.firebaseBearer.scheme).toBe('bearer');
    expect(document.paths['/v1/trips/{tripId}'].get.security).toEqual([{ firebaseBearer: [] }]);
  });

  it('returns a request-scoped 401 and disables caching', async () => {
    const response = await app.request('/v1/trips/itinerary');
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const error = errorEnvelope.parse(await response.json());
    expect(error.code).toBe('sign-in-required');
    expect(response.headers.get('x-request-id')).toBe(error.requestId);
  });

  it('rejects unapproved browser origins and short reset passwords', async () => {
    const rejected = await app.request('/v1/openapi.json', { headers: { origin: 'https://external.example' } });
    expect(rejected.status).toBe(403);
    expect(rejected.headers.has('access-control-allow-origin')).toBe(false);
    const validation = await app.request('/v1/auth/otp/confirm-password-reset', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'traveler@example.test', code: '012345', newPassword: 'short' }),
    });
    expect(validation.status).toBe(422);
    const failure = await validation.json();
    expect(errorEnvelope.parse(failure)).toEqual({
      code: 'invalid-request', requestId: validation.headers.get('x-request-id'), field: 'newPassword', retryable: false,
    });
    expect(JSON.stringify(failure)).not.toMatch(/traveler|012345|short/);
  });

  it('does not reflect arbitrary field names or encourage blind retries of ambiguous writes', () => {
    expect(validationField('personalRecord', 'json')).toBe('body');
    expect(validationField(7, 'query')).toBe('query');
    expect(validationField('originalAmount', 'json')).toBe('originalAmount');
    expect(canRetry('POST', 503)).toBe(false);
    expect(canRetry('GET', 503)).toBe(true);
    expect(canRetry('POST', 429)).toBe(true);
    expect(canRetry('GET', 403)).toBe(false);
    expect(errorEnvelope.safeParse({ code: 'old', requestId: crypto.randomUUID() }).success).toBe(true);
  });

  it('rejects a lowercase initial even if the password contains a capital later', async () => {
    const result = await app.request('/v1/auth/otp/confirm-password-reset', {
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({email:'guest@example.test',code:'123456',newPassword:'exampleA'}),
    });
    expect(result.status).toBe(422);
  });

  it('keeps member management and publishing owner-only', () => {
    expect(tripPermissions.manage('OWNER')).toBe(true);
    expect(tripPermissions.manage('EDITOR')).toBe(false);
    expect(tripPermissions.editPlan('EDITOR')).toBe(true);
    expect(tripPermissions.editPlan('COMPANION')).toBe(false);
    expect(tripPermissions.contribute('COMPANION')).toBe(true);
    expect(tripPermissions.contribute('VIEWER')).toBe(false);
  });
});
