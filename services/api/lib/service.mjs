import {createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
import {FieldValue} from 'firebase-admin/firestore';
import {createOtpMailer} from './mail.mjs';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_COOLDOWN_MS = 60 * 1000;
export const OTP_HOURLY_WINDOW_MS = 60 * 60 * 1000;
export const OTP_HOURLY_LIMIT = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

const uidPattern = /^[A-Za-z0-9_-]{1,128}$/;
const claimLeaseMs = 30_000;
const otpPattern = /^\d{6}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export class AuthOtpHttpError extends Error {
  constructor(status, code, details = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 254 || !emailPattern.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function maskEmail(email) {
  const [local = '', domain = ''] = String(email).split('@');
  if (!local || !domain) return '***';
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

function normalizeLocale(value) {
  return value === 'en' ? 'en' : 'vi';
}

function hashValue(secret, input) {
  return createHmac('sha256', secret).update(input).digest('hex');
}

function hashOtp(secret, challengeId, salt, code) {
  return hashValue(secret, `${challengeId}:${salt}:${code}`);
}

function codesEqual(expectedHex, candidateHex) {
  if (typeof expectedHex !== 'string' || typeof candidateHex !== 'string' ||
      expectedHex.length !== candidateHex.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(expectedHex, 'hex'), Buffer.from(candidateHex, 'hex'));
}

function generateOtpCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

function sendJson(response, status, body) {
  response.status(status);
  response.set('Content-Type', 'application/json; charset=utf-8');
  response.set('Cache-Control', 'private, no-store');
  response.set('X-Content-Type-Options', 'nosniff');
  response.set('Referrer-Policy', 'no-referrer');
  response.send(JSON.stringify(body));
}

function resolveAllowedOrigins(explicitOrigins) {
  if (Array.isArray(explicitOrigins)) {
    return new Set(explicitOrigins.map(value => value.trim()).filter(Boolean));
  }
  const configured = process.env.TRIPMATE_AUTH_ORIGINS ?? '';
  return new Set(configured.split(',').map(value => value.trim()).filter(Boolean));
}

function applyOriginPolicy(request, response, allowedOrigins) {
  response.set('Vary', 'Origin');
  const origin = request.get('origin');
  if (!origin) return true;
  if (!allowedOrigins.has(origin)) return false;
  response.set('Access-Control-Allow-Origin', origin);
  return true;
}

let localTestSecret;
function resolveSecret(explicitSecret, emulatorMode) {
  let raw = '';
  try {
    const resolved = typeof explicitSecret === 'function' ? explicitSecret() : explicitSecret;
    raw = typeof resolved === 'string' && resolved.trim()
      ? resolved
      : (process.env.TRIPMATE_AUTH_OTP_SECRET ?? '');
  } catch (_) {
    raw = process.env.TRIPMATE_AUTH_OTP_SECRET ?? '';
  }
  const configured = raw.trim();
  if (configured.length >= 32) return configured;
  if (emulatorMode && !process.env.VERCEL && !process.env.TRIPMATE_ENV) return localTestSecret ??= randomBytes(32).toString('hex');
  throw new AuthOtpHttpError(503, 'otp-service-unconfigured');
}

function parseBody(request) {
  if (request.body && typeof request.body === 'object' && !Buffer.isBuffer(request.body)) {
    return request.body;
  }
  if (typeof request.body === 'string' && request.body.trim()) {
    try {
      const parsed = JSON.parse(request.body);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (_) {
      throw new AuthOtpHttpError(400, 'invalid-json');
    }
  }
  if (Buffer.isBuffer(request.rawBody) && request.rawBody.length > 0) {
    if (request.rawBody.length > 8192) throw new AuthOtpHttpError(413, 'payload-too-large');
    try {
      const parsed = JSON.parse(request.rawBody.toString('utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (_) {
      throw new AuthOtpHttpError(400, 'invalid-json');
    }
  }
  return {};
}

async function verifyBearerToken(request, auth) {
  const match = /^Bearer ([A-Za-z0-9_.-]{80,4096})$/.exec(request.get('authorization') ?? '');
  if (!match) throw new AuthOtpHttpError(401, 'sign-in-required');
  try {
    const claims = await auth.verifyIdToken(match[1], true);
    if (!uidPattern.test(claims.uid ?? '')) {
      throw new AuthOtpHttpError(401, 'sign-in-required');
    }
    return claims;
  } catch (error) {
    if (error instanceof AuthOtpHttpError) throw error;
    throw new AuthOtpHttpError(401, 'sign-in-required');
  }
}

function verificationEmail(claims, user) {
  if (user.disabled) throw new AuthOtpHttpError(403, 'account-disabled');
  const provider = claims.firebase?.sign_in_provider;
  if (provider !== 'password' && provider !== 'facebook.com') {
    throw new AuthOtpHttpError(403, 'verification-provider-not-supported');
  }
  const email = normalizeEmail(user.email);
  if (!email) throw new AuthOtpHttpError(400, 'invalid-email');
  if (normalizeEmail(claims.email) !== email ||
      (provider === 'facebook.com' && !user.providerData?.some(identity =>
        identity.providerId === provider && normalizeEmail(identity.email) === email))) {
    throw new AuthOtpHttpError(401, 'sign-in-required');
  }
  return email;
}

async function verifyFirebaseEmail(auth, uid, email, correlationId, emulatorMode) {
  if (emulatorMode) {
    const current = await auth.getUserByEmail(email);
    if (current.uid !== uid || current.disabled) throw new AuthOtpHttpError(401, 'sign-in-required');
    await auth.updateUser(uid, {emailVerified: true});
    return;
  }
  // Use the Firebase action code for this address so verification applies only
  // to the email the user proved they can receive, even during account changes.
  const link = new URL(await auth.generateEmailVerificationLink(email));
  const oobCode = link.searchParams.get('oobCode');
  const apiKey = link.searchParams.get('apiKey');
  if (!oobCode || !apiKey || link.searchParams.get('mode') !== 'verifyEmail') {
    throw new AuthOtpHttpError(503, 'auth-service-unavailable');
  }
  const current = await auth.getUserByEmail(email);
  if (current.uid !== uid || current.disabled) {
    throw new AuthOtpHttpError(401, 'sign-in-required');
  }
  const endpoint = new URL('https://identitytoolkit.googleapis.com/v1/accounts:update');
  endpoint.searchParams.set('key', apiKey);
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'X-Correlation-Id': correlationId},
    body: JSON.stringify({oobCode}),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new AuthOtpHttpError(503, 'auth-service-unavailable');
  const result = await response.json();
  if (result.localId !== uid || result.emailVerified !== true) {
    throw new AuthOtpHttpError(401, 'sign-in-required');
  }
}

async function enforceRateLimit(db, rateKey, now, {
  cooldown = OTP_COOLDOWN_MS, limit = OTP_HOURLY_LIMIT,
} = {}) {
  const ref = db.doc(`authOtpRateLimits/${rateKey}`);
  await db.runTransaction(async transaction => {
    const row = (await transaction.get(ref)).data();
    const lastRequestedAt = Number.isSafeInteger(row?.lastRequestedAt) ? row.lastRequestedAt : 0;
    if (lastRequestedAt > 0 && lastRequestedAt + cooldown > now) {
      const retryAfterSeconds = Math.max(1, Math.ceil((lastRequestedAt + cooldown - now) / 1000));
      throw new AuthOtpHttpError(429, 'otp-cooldown', {retryAfterSeconds});
    }
    const recent = Array.isArray(row?.recentRequests)
      ? row.recentRequests.filter(ts => Number.isSafeInteger(ts) && ts > now - OTP_HOURLY_WINDOW_MS)
      : [];
    if (recent.length >= limit) {
      const oldest = Math.min(...recent);
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + OTP_HOURLY_WINDOW_MS - now) / 1000));
      throw new AuthOtpHttpError(429, 'otp-rate-limited', {retryAfterSeconds});
    }
    transaction.set(ref, {
      recentRequests: [...recent, now],
      lastRequestedAt: now,
      expiresAt: now + OTP_HOURLY_WINDOW_MS,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

async function reserveResendAllowance(db, now) {
  const date = new Date(now);
  const iso = date.toISOString();
  const tomorrow = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  const nextMonth = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
  const scopes = [
    { key: iso.slice(0, 10), period: 'day', ceiling: 100, resetAt: tomorrow },
    { key: iso.slice(0, 7), period: 'month', ceiling: 3000, resetAt: nextMonth },
  ];
  const milestones = await db.runTransaction(async tx => {
    const refs = scopes.map(scope => db.doc('beta2ProviderQuotas/resend-' + scope.key));
    const usage = await tx.getAll(...refs);
    const results = scopes.map((scope, index) => {
      const count = usage[index].data()?.attemptedSends ?? 0;
      if (count >= scope.ceiling) {
        throw new AuthOtpHttpError(429, 'otp-mail-quota', {
          retryAfterSeconds: Math.max(1, Math.ceil((scope.resetAt - now) / 1000)),
        });
      }
      return count + 1;
    });
    refs.forEach((ref, index) => tx.set(ref, {attemptedSends: results[index], period: scopes[index].period}));
    return scopes.filter((scope, index) => results[index] === Math.ceil(scope.ceiling * 0.7));
  });
  for (const scope of milestones) console.warn('TripMate Resend quota reached 70%', {period: scope.period});
}

async function issueChallenge({db, secret, challengeId, purpose, uid, emailHash, now}) {
  const code = generateOtpCode();
  const salt = randomBytes(16).toString('hex');
  const codeHash = hashOtp(secret, challengeId, salt, code);
  const expiresAt = now + OTP_TTL_MS;
  const ref = db.doc(`authOtpChallenges/${challengeId}`);
  await db.runTransaction(async tx => {
    const current = (await tx.get(ref)).data();
    if (current?.claimUntil > now) throw processing(current.claimUntil, now);
    tx.set(ref, {
      schema: 2,
      operationId: randomUUID(),
      purpose,
      uid,
      emailHash,
      salt,
      codeHash,
      attempts: 0,
      maxAttempts: OTP_MAX_ATTEMPTS,
      status: 'pending',
      createdAt: now,
      expiresAt,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return {code, expiresAt};
}

function processing(until, now) {
  return new AuthOtpHttpError(503, 'otp-processing', {
    retryAfterSeconds: Math.max(1, Math.ceil((until - now) / 1000)),
  });
}

async function verifyChallenge({
  db, secret, challengeId, expectedPurpose, expectedUid, expectedEmailHash,
  code, now, onVerified, external = false, payload = null,
}) {
  if (typeof code !== 'string' || !otpPattern.test(code.trim())) {
    throw new AuthOtpHttpError(400, 'otp-invalid');
  }
  const normalizedCode = code.trim();
  const ref = db.doc(`authOtpChallenges/${challengeId}`);
  const claimToken = external ? randomUUID() : null;
  const result = await db.runTransaction(async transaction => {
    const snap = await transaction.get(ref);
    const row = snap.data();
    if (!row || row.purpose !== expectedPurpose || row.status === 'verified') {
      throw new AuthOtpHttpError(400, 'otp-invalid');
    }
    if ((expectedUid && row.uid !== expectedUid) || row.emailHash !== expectedEmailHash) {
      throw new AuthOtpHttpError(400, 'otp-invalid');
    }
    if (row.status === 'locked' || (Number.isSafeInteger(row.attempts) && row.attempts >= (row.maxAttempts ?? OTP_MAX_ATTEMPTS))) {
      throw new AuthOtpHttpError(429, 'otp-too-many-attempts');
    }
    if (!Number.isSafeInteger(row.expiresAt) || row.expiresAt <= now) {
      return {error: new AuthOtpHttpError(410, 'otp-expired')};
    }

    const candidateHash = hashOtp(secret, challengeId, row.salt, normalizedCode);
    if (!codesEqual(row.codeHash, candidateHash)) {
      // After a successful claim, a different request cannot reopen the challenge.
      if (row.status !== 'pending') throw new AuthOtpHttpError(400, 'otp-invalid');
      const maxAttempts = Number.isSafeInteger(row.maxAttempts) ? row.maxAttempts : OTP_MAX_ATTEMPTS;
      const nextAttempts = (Number.isSafeInteger(row.attempts) ? row.attempts : 0) + 1;
      const locked = nextAttempts >= maxAttempts;
      transaction.update(ref, {
        attempts: nextAttempts,
        status: locked ? 'locked' : 'pending',
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (locked) {
        return {error: new AuthOtpHttpError(429, 'otp-too-many-attempts', {remainingAttempts: 0})};
      }
      return {error: new AuthOtpHttpError(400, 'otp-invalid', {remainingAttempts: maxAttempts - nextAttempts})};
    }

    if (external) {
      const operationId = row.operationId ?? claimToken;
      const digest = payload === null ? null : hashValue(secret, JSON.stringify([operationId, payload]));
      if (row.payloadDigest != null && !codesEqual(row.payloadDigest, digest ?? '')) {
        throw new AuthOtpHttpError(409, 'otp-payload-changed');
      }
      if (row.status === 'confirmed') return {uid: row.uid, confirmed: true, operationId};
      if (row.claimUntil > now) throw processing(row.claimUntil, now);
      transaction.update(ref, {
        operationId, claimToken, payloadDigest: digest,
        status: row.status === 'applied' ? 'applied' : 'processing',
        claimUntil: now + claimLeaseMs,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return {ref, uid: row.uid, operationId, claimToken, purpose: row.purpose, applied: row.status === 'applied'};
    }

    await onVerified?.(transaction);
    transaction.update(ref, {
      status: 'verified',
      consumedAt: now,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return {uid: row.uid, emailHash: row.emailHash};
  });
  if (result.error) throw result.error;
  return result;
}

async function markExternalStep(db, operation, status, now) {
  await db.runTransaction(async tx => {
    const row = (await tx.get(operation.ref)).data();
    if (row?.operationId !== operation.operationId || row.claimToken !== operation.claimToken) {
      throw processing(row?.claimUntil ?? now, now);
    }
    tx.update(operation.ref, {
      status,
      updatedAt: FieldValue.serverTimestamp(),
      ...(status === 'applied'
        ? {appliedAt: now, claimUntil: now + claimLeaseMs}
        : {confirmedAt: now, consumedAt: now, claimToken: null, claimUntil: null}),
    });
    if (status === 'confirmed') {
      tx.set(db.doc('authOtpReceipts/' + operation.operationId), {
        status, correlationId: operation.operationId, purpose: operation.purpose,
        confirmedAt: now,
      });
    }
  });
}

export async function cleanExpiredOtpRecords(db, {now = Date.now(), limit = 50} = {}) {
  if (!Number.isSafeInteger(now) || !Number.isInteger(limit) || limit < 1 || limit > 200) {
    throw new TypeError('Invalid cleanup arguments');
  }
  let challengesRemoved = 0;
  let rateLimitsRemoved = 0;

  const expiredChallenges = await db.collection('authOtpChallenges')
    .where('expiresAt', '<=', now)
    .limit(limit)
    .get();
  if (!expiredChallenges.empty) {
    const batch = db.batch();
    for (const doc of expiredChallenges.docs) {
      batch.delete(doc.ref);
      challengesRemoved++;
    }
    await batch.commit();
  }

  const expiredRates = await db.collection('authOtpRateLimits')
    .where('expiresAt', '<=', now)
    .limit(limit)
    .get();
  if (!expiredRates.empty) {
    const batch = db.batch();
    for (const doc of expiredRates.docs) {
      batch.delete(doc.ref);
      rateLimitsRemoved++;
    }
    await batch.commit();
  }

  return {challengesRemoved, rateLimitsRemoved};
}

function normalizeRoutePath(rawPath) {
  const path = String(rawPath ?? '/').replace(/\/+$/, '') || '/';
  return path.startsWith('/v5/auth/') ? path.slice('/v5/auth'.length) : path;
}

export function createAuthOtpHandler({
  db,
  auth,
  sendMail,
  secret,
  now = Date.now,
  allowedOrigins,
  emulatorMode = process.env.FUNCTIONS_EMULATOR === 'true' ||
    (process.env.GCLOUD_PROJECT ?? '').startsWith('demo-'),
} = {}) {
  const origins = resolveAllowedOrigins(allowedOrigins);
  const mailer = sendMail ?? createOtpMailer({emulatorMode});
  const deliver = async (message, clock) => {
    if (!emulatorMode && !sendMail && process.env.TRIPMATE_OTP_MAIL_PROVIDER?.trim().toLowerCase() === 'resend') {
      await reserveResendAllowance(db, clock);
    }
    await mailer(message);
  };

  return async (request, response) => {
    if (!applyOriginPolicy(request, response, origins)) {
      sendJson(response, 403, {code: 'origin-not-allowed'});
      return;
    }
    if (request.method === 'OPTIONS') {
      response.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      response.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      response.set('Cache-Control', 'private, no-store');
      response.status(204).send('');
      return;
    }
    if (request.method !== 'POST') {
      sendJson(response, 405, {code: 'method-not-allowed'});
      return;
    }

    const route = normalizeRoutePath(request.path);
    try {
      const otpSecret = resolveSecret(secret, emulatorMode);
      const clock = now();
      const body = parseBody(request);
      const locale = normalizeLocale(body.locale);

      if (route === '/otp/request-verification') {
        const claims = await verifyBearerToken(request, auth);
        const userRecord = await auth.getUser(claims.uid);
        if (userRecord.disabled) throw new AuthOtpHttpError(403, 'account-disabled');
        if (userRecord.emailVerified) {
          sendJson(response, 200, {status: 'already-verified', emailVerified: true});
          return;
        }
        const email = verificationEmail(claims, userRecord);

        const emailHash = hashValue(otpSecret, email);
        await enforceRateLimit(db, `verify_${emailHash}`, clock);
        const challengeId = `verify_${claims.uid}`;
        const {code} = await issueChallenge({
          db,
          secret: otpSecret,
          challengeId,
          purpose: 'email_verify',
          uid: claims.uid,
          emailHash,
          now: clock,
        });
        await deliver({to: email, code, purpose: 'email_verify', locale, expiresMinutes: OTP_TTL_MS / 60000}, clock);
        sendJson(response, 200, {
          status: 'sent',
          expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
          cooldownSeconds: Math.floor(OTP_COOLDOWN_MS / 1000),
          maskedEmail: maskEmail(email),
        });
        return;
      }

      if (route === '/otp/verify-email') {
        const claims = await verifyBearerToken(request, auth);
        const userRecord = await auth.getUser(claims.uid);
        const email = verificationEmail(claims, userRecord);
        const challengeId = 'verify_' + claims.uid;
        const emailHash = hashValue(otpSecret, email);
        // Keep the legacy already-verified response when verification happened
        // independently. A pending TripMate operation must finish its receipt.
        if (userRecord.emailVerified) {
          const row = (await db.runTransaction(tx =>
            tx.get(db.doc('authOtpChallenges/' + challengeId)))).data();
          if (row?.emailHash !== emailHash || !['processing', 'applied'].includes(row.status)) {
            sendJson(response, 200, {status: 'verified', emailVerified: true});
            return;
          }
        }
        const operation = await verifyChallenge({
          db, secret: otpSecret, challengeId, expectedPurpose: 'email_verify',
          expectedUid: claims.uid, expectedEmailHash: emailHash,
          code: body.code, now: clock, external: true,
        });
        if (!operation.confirmed) {
          if (!operation.applied) {
            if (!userRecord.emailVerified) await verifyFirebaseEmail(auth, claims.uid, email, operation.operationId, emulatorMode);
            await markExternalStep(db, operation, 'applied', now());
          }
          await markExternalStep(db, operation, 'confirmed', now());
        }
        sendJson(response, 200, {status: 'verified', emailVerified: true});
        return;
      }

      if (route === '/otp/request-password-reset') {
        const email = normalizeEmail(body.email);
        if (!email) throw new AuthOtpHttpError(400, 'invalid-email');
        const emailHash = hashValue(otpSecret, email);
        await enforceRateLimit(db, `reset_${emailHash}`, clock);

        let userRecord = null;
        try {
          userRecord = await auth.getUserByEmail(email);
        } catch (error) {
          if (error?.code !== 'auth/user-not-found') throw error;
        }

        // Anti-enumeration: only send OTP when a non-disabled password account exists,
        // while always returning the same neutral 200 payload.
        const hasPasswordProvider = Array.isArray(userRecord?.providerData) &&
          userRecord.providerData.some(provider => provider?.providerId === 'password');
        if (userRecord && !userRecord.disabled && hasPasswordProvider) {
          const challengeId = `reset_${emailHash}`;
          const {code} = await issueChallenge({
            db,
            secret: otpSecret,
            challengeId,
            purpose: 'password_reset',
            uid: userRecord.uid,
            emailHash,
            now: clock,
          });
          await deliver({to: email, code, purpose: 'password_reset', locale, expiresMinutes: OTP_TTL_MS / 60000}, clock);
        }

        sendJson(response, 200, {
          status: 'sent',
          expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
          cooldownSeconds: Math.floor(OTP_COOLDOWN_MS / 1000),
          maskedEmail: maskEmail(email),
        });
        return;
      }

      if (route === '/otp/confirm-password-reset') {
        const email = normalizeEmail(body.email);
        if (!email) throw new AuthOtpHttpError(400, 'invalid-email');
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
        if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
          throw new AuthOtpHttpError(400, 'weak-password');
        }
        const emailHash = hashValue(otpSecret, email);
        const operation = await verifyChallenge({
          db, secret: otpSecret, challengeId: 'reset_' + emailHash,
          expectedPurpose: 'password_reset', expectedEmailHash: emailHash,
          code: body.code, now: clock, external: true, payload: newPassword,
        });
        if (!operation.confirmed) {
          const userRecord = await auth.getUser(operation.uid);
          if (userRecord.disabled) throw new AuthOtpHttpError(403, 'account-disabled');
          if (normalizeEmail(userRecord.email) !== email ||
              !userRecord.providerData?.some(identity => identity.providerId === 'password')) {
            throw new AuthOtpHttpError(400, 'otp-invalid');
          }
          if (!operation.applied) {
            await auth.updateUser(operation.uid, {password: newPassword, emailVerified: true});
            await markExternalStep(db, operation, 'applied', now());
          }
          await auth.revokeRefreshTokens(operation.uid);
          await markExternalStep(db, operation, 'confirmed', now());
        }
        sendJson(response, 200, {status: 'password-updated'});
        return;
      }

      if (route === '/otp/request-data-deletion' || route === '/otp/confirm-data-deletion') {
        const email = normalizeEmail(body.email);
        if (!email) throw new AuthOtpHttpError(400, 'invalid-email');
        const emailHash = hashValue(otpSecret, email);
        const challengeId = `deletion_${emailHash}`;
        const sendCode = route === '/otp/request-data-deletion';
        const ip = request.get('x-vercel-forwarded-for')?.trim();
        if (!isIP(ip ?? '') && !emulatorMode) {
          throw new AuthOtpHttpError(503, 'auth-service-unavailable');
        }
        if (ip) {
          const rateKey = `deletion_${sendCode ? 'send' : 'verify'}_ip_${hashValue(otpSecret, ip)}`;
          await enforceRateLimit(db, rateKey, clock, {cooldown: 0, limit: sendCode ? 8 : 24});
        }
        if (sendCode) await enforceRateLimit(db, `deletion_send_${emailHash}`, clock);
        let userRecord;
        try {
          userRecord = await auth.getUserByEmail(email);
        } catch (error) {
          if (error?.code !== 'auth/user-not-found') throw error;
        }
        if (sendCode) {
          if (userRecord?.uid && normalizeEmail(userRecord.email) === email) {
            try {
              const {code} = await issueChallenge({
                db, secret: otpSecret, challengeId, purpose: 'data_deletion',
                uid: userRecord.uid, emailHash, now: clock,
              });
              await deliver({to: email, code, purpose: 'data_deletion', locale, expiresMinutes: OTP_TTL_MS / 60000}, clock);
            } catch (_) {
              console.warn('Data deletion verification email could not be issued');
            }
          }
          sendJson(response, 200, {status: 'sent', cooldownSeconds: OTP_COOLDOWN_MS / 1000});
          return;
        }
        if (!userRecord?.uid || normalizeEmail(userRecord.email) !== email) {
          throw new AuthOtpHttpError(400, 'otp-invalid');
        }
        const deletion = db.doc(`accountDeletionRequests/${userRecord.uid}`);
        const candidate = randomUUID();
        let receiptId = candidate;
        await verifyChallenge({
          db, secret: otpSecret, challengeId, expectedPurpose: 'data_deletion',
          expectedUid: userRecord.uid, expectedEmailHash: emailHash, code: body.code, now: clock,
          onVerified: async transaction => {
            const previous = (await transaction.get(deletion)).data();
            receiptId = previous?.receiptId ?? candidate;
            const status = previous?.status ?? 'requested';
            if (!previous) transaction.set(deletion, {status, receiptId, requestedAt: FieldValue.serverTimestamp()});
            else if (!previous.receiptId) transaction.update(deletion, {receiptId});
            transaction.set(db.doc('beta2DeletionStatus/' + receiptId), {status});
          },
        });
        sendJson(response, 200, {status: 'requested', receiptId});
        return;
      }

      throw new AuthOtpHttpError(404, 'auth-route-not-found');
    } catch (error) {
      if (response.headersSent) return;
      if (error instanceof AuthOtpHttpError) {
        sendJson(response, error.status, {code: error.code, ...error.details});
        return;
      }
      if (typeof error?.status === 'number' && typeof error?.code === 'string') {
        sendJson(response, error.status, {code: error.code});
        return;
      }
      sendJson(response, 503, {code: 'auth-service-unavailable'});
    }
  };
}
