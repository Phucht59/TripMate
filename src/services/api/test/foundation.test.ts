import { describe, expect, it } from 'vitest';
import { errorEnvelope } from '@tripmate/api-contract';
import { createAuthority } from '../index.ts';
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
    expect(errorEnvelope.parse(await validation.json()).code).toBe('invalid-request');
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
