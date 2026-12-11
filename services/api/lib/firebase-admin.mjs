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

function emulatorProject() {
  const projectId = process.env.GCLOUD_PROJECT ?? '';
  const local = value => /^127\.0\.0\.1:\d{1,5}$/.test(value ?? '');
  return /^demo-[a-z0-9-]+$/.test(projectId) &&
    local(process.env.FIREBASE_AUTH_EMULATOR_HOST) && local(process.env.FIRESTORE_EMULATOR_HOST)
    ? projectId : null;
}

export function usesFirebaseEmulators() {
  return emulatorProject() !== null;
}

export function getFirebaseAdmin() {
  if (cached) return cached;
  const demo = emulatorProject();
  const serviceAccount = demo ? null : loadServiceAccount();
  const projectId = demo ?? serviceAccount.project_id;
  const app = getApps()[0] ?? initializeApp({
    ...(serviceAccount ? {credential: cert(serviceAccount)} : {}),
    projectId,
  });
  cached = {
    app,
    auth: getAuth(app),
    db: getFirestore(app),
    projectId,
  };
  return cached;
}

export function isFirebaseAdminConfigured() {
  return Boolean(
    usesFirebaseEmulators() || (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 ?? '').trim() ||
    (process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? '').trim(),
  );
}
