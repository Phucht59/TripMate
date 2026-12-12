import { getVercelOidcToken } from '@vercel/oidc';
import { GoogleAuth, IdentityPoolClient } from 'google-auth-library';
import { Firestore } from 'firebase-admin/firestore';

export function runtimeProject(env = process.env) {
  const tier = env.TRIPMATE_ENV;
  if (!env.VERCEL && !tier) return null;
  const expected = tier === 'staging' ? 'tripmate-stg-518b6' : tier === 'production' ? 'tripmate-518b6' : null;
  if (!expected || env.TRIPMATE_FIREBASE_PROJECT !== expected ||
    env.FIRESTORE_EMULATOR_HOST || env.FIREBASE_AUTH_EMULATOR_HOST || env.FUNCTIONS_EMULATOR ||
    env.GCLOUD_PROJECT?.startsWith('demo-') || env.GOOGLE_CLOUD_PROJECT?.startsWith('demo-') ||
    (tier === 'staging' && env.TRIPMATE_MEDIA_BUCKET !== 'tripmate-staging') ||
    (tier === 'production' && env.TRIPMATE_MEDIA_BUCKET !== 'tripmate-private')) {
    throw new Error('Invalid TripMate runtime configuration');
  }
  return expected;
}

// No downloaded service account key. Google also checks team, immutable project
// ID and the exact Vercel environment subject on token exchange.
export function federatedAdmin(projectId, number) {
  if (!/^\d{6,16}$/.test(number)) throw new Error('Invalid project number');
  const serviceAccount = 'beta2-authority@' + projectId + '.iam.gserviceaccount.com';
  const client = new IdentityPoolClient({
    type: 'external_account',
    audience: '//iam.googleapis.com/projects/' + number + '/locations/global/workloadIdentityPools/tripmate-vercel/providers/vercel',
    subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
    token_url: 'https://sts.googleapis.com/v1/token',
    service_account_impersonation_url: 'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' + serviceAccount + ':generateAccessToken',
    subject_token_supplier: { getSubjectToken: () => getVercelOidcToken() },
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  let checked = false;
  const credential = {
    async getAccessToken() {
      const { token } = await client.getAccessToken();
      const expires = client.credentials.expiry_date;
      if (!token || !expires || expires <= Date.now()) throw new Error('Federated credential unavailable');
      if (process.env.TRIPMATE_ENV === 'staging' && !checked) {
        checked = true;
        // Verify effective runtime access, without logging identities or documents.
        const permissions = ['datastore.entities.get', 'datastore.entities.list', 'datastore.databases.get',
          'datastore.databases.getMetadata', 'serviceusage.services.use', 'firebaseauth.users.get'];
        const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
        try {
          const response = await fetch('https://cloudresourcemanager.googleapis.com/v1/projects/' + projectId + ':testIamPermissions',
            { method: 'POST', headers, body: JSON.stringify({permissions}), signal: AbortSignal.timeout(3000) });
          const effective = (await response.json()).permissions ?? [];
          const read = await fetch('https://firestore.googleapis.com/v1/projects/' + projectId + '/databases/(default)/documents/members/staging-probe',
            { headers, signal: AbortSignal.timeout(3000) });
          const failure = (await read.json()).error;
          console.info(JSON.stringify({event:'iam-check', status:response.status, read:read.status,
            reason:failure?.details?.[0]?.reason, missing:permissions.filter(p=>!effective.includes(p))}));
        } catch { console.warn('Runtime IAM check unavailable'); }
      }
      return { access_token: token, expires_in: Math.floor((expires - Date.now()) / 1000) };
    },
  };
  const db = new Firestore({ projectId, preferRest: true, auth: new GoogleAuth({ projectId, authClient: client }) });
  return { credential, db };
}
