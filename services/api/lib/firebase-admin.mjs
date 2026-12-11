import {cert, getApps, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';

function loadServiceAccount() {
  const b64 = (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 ?? '').trim();
  if (b64) {
    const decoded = Buffer.from(b64, 'base64').toString('utf8');
    return JSON.parse(decoded);
  }
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? '').trim();
  if (raw) {
    return JSON.parse(raw);
  }
  throw Object.assign(
    new Error('Missing FIREBASE_SERVICE_ACCOUNT_BASE64 or FIREBASE_SERVICE_ACCOUNT_JSON'),
    {status: 503, code: 'auth-service-unavailable'},
  );
}

let cached;

export function getFirebaseAdmin() {
  if (cached) return cached;
  const serviceAccount = loadServiceAccount();
  const app = getApps()[0] ?? initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.project_id,
  });
  cached = {
    app,
    auth: getAuth(app),
    db: getFirestore(app),
    projectId: serviceAccount.project_id,
  };
  return cached;
}

export function isFirebaseAdminConfigured() {
  return Boolean(
    (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 ?? '').trim() ||
    (process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? '').trim(),
  );
}
