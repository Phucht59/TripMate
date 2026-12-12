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
  const credential = {
    async getAccessToken() {
      const { token } = await client.getAccessToken();
      const expires = client.credentials.expiry_date;
      if (!token || !expires || expires <= Date.now()) throw new Error('Federated credential unavailable');
      return { access_token: token, expires_in: Math.floor((expires - Date.now()) / 1000) };
    },
  };
  // google-gax 4.x spreads plain request headers. Its 9.x auth dependency
  // must stay aligned until the Firestore transport accepts WHATWG Headers.
  const db = new Firestore({ projectId, preferRest: true, auth: new GoogleAuth({ projectId, authClient: client }) });
  return { credential, db };
}
