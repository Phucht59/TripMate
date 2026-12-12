import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IdentityPoolClient } from 'google-auth-library';
import { runtimeProject } from '../lib/federation.mjs';

test('Firestore transport retains authentication after spreading request headers', async () => {
  const client = new IdentityPoolClient({
    type: 'external_account', audience: '//iam.googleapis.com/projects/1/locations/global/workloadIdentityPools/test/providers/test',
    subject_token_type: 'urn:ietf:params:oauth:token-type:jwt', token_url: 'https://sts.googleapis.com/v1/token',
    subject_token_supplier: { async getSubjectToken() { throw Error('unexpected network'); } },
  });
  client.setCredentials({ access_token: 'transport-unit-test', expiry_date: Date.now() + 3600000 });
  const headers = new Headers({ ...await client.getRequestHeaders() });
  assert.equal(headers.get('authorization'), 'Bearer transport-unit-test');
});

test('cloud runtime rejects cross-environment credentials, buckets and emulator flags', () => {
  const env = { VERCEL: '1', TRIPMATE_ENV: 'staging', TRIPMATE_FIREBASE_PROJECT: 'tripmate-stg-518b6', TRIPMATE_MEDIA_BUCKET: 'tripmate-staging' };
  assert.equal(runtimeProject(env),env.TRIPMATE_FIREBASE_PROJECT);
  for (const overrides of [{ TRIPMATE_FIREBASE_PROJECT: 'tripmate-518b6' }, { TRIPMATE_MEDIA_BUCKET: 'tripmate-private' },
    { FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' }, { FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' }, { TRIPMATE_ENV: '' }]) {
    assert.throws(() => runtimeProject({...env,...overrides}));
  }
});
