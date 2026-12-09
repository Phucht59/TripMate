import {FieldValue, Timestamp} from 'firebase-admin/firestore';
import {getFirebaseAdmin} from '../lib/firebase-admin.mjs';
import {processEdit} from '../workers/editor-b06.mjs';
import {registerAdminFirestore} from '../workers/firestore-port.mjs';

const origins = new Set((process.env.TRIPMATE_AUTH_ORIGINS ?? '').split(',').map(value => value.trim()));
const supportedProviders = new Set(['password', 'google.com', 'facebook.com']);

export default async function handler(req, res) {
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'private, no-store');
  const origin = req.headers.origin;
  if (origin) {
    if (!origins.has(origin)) return res.status(403).json({code: 'origin-not-allowed'});
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'POST') return res.status(405).json({code: 'method-not-allowed'});

  const operation = req.body?.id;
  if (typeof operation !== 'string' || !/^[a-zA-Z0-9]{20}$/.test(operation)) {
    return res.status(400).json({code: 'invalid-intent-id'});
  }
  const bearer = /^Bearer ([A-Za-z0-9_.-]{80,4096})$/.exec(req.headers.authorization ?? '');
  if (!bearer) return res.status(401).json({code: 'sign-in-required'});

  const {auth, db} = getFirebaseAdmin();
  let claims;
  try {
    claims = await auth.verifyIdToken(bearer[1], true);
  } catch (_) {
    return res.status(401).json({code: 'sign-in-required'});
  }
  if (claims.email_verified !== true || !supportedProviders.has(claims.firebase?.sign_in_provider) ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(claims.uid)) {
    return res.status(403).json({code: 'account-unavailable'});
  }

  try {
    const target = db.doc(`users/${claims.uid}/editIntents/${operation}`);
    await processEdit(registerAdminFirestore(db, {FieldValue, Timestamp}), target);
    return res.status(200).json({status: 'processed'});
  } catch (_) {
    return res.status(503).json({code: 'worker-unavailable'});
  }
}
