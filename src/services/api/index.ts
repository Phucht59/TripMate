import {registerInsights} from './src/admin/insights.ts';
import {observeApi,registerOperations} from './src/admin/operations.ts';
import {workload} from './src/workload.ts';
import {firestorePressure} from './src/firestore-pressure.ts';
import {registerSupport} from './src/admin/support.ts';
import {registerDataRequests,trackDeletion} from './src/admin/privacy.ts';
import {registerRanking} from './src/admin/ranking.ts';
import {registerContent} from './src/admin/content.ts';
import {registerAdminPlaces} from './src/admin/places.ts';
import {registerSafety} from './src/admin/moderation.ts';
import {registerPermissions} from './src/admin/permissions.ts';
import {registerCases} from './src/admin/cases.ts';
import {registerStaff,adminEnabled} from './src/admin/access.ts';
import { routePath } from 'hono/route';
import { randomUUID } from 'node:crypto';
import {OpenAPIHono, createRoute, z} from '@hono/zod-openapi';
import type {Context, MiddlewareHandler} from 'hono';
import {bodyLimit} from 'hono/body-limit';
import {FieldValue, Timestamp, type Firestore} from 'firebase-admin/firestore';
import type {DecodedIdToken} from 'firebase-admin/auth';
import { bearer as bearerSecurity, entityId, errorEnvelope, openApiConfig, operationId, operationReceipt as receipt, tripReadResult } from '@tripmate/api-contract';
import {getFirebaseAdmin, isFirebaseAdminConfigured, usesFirebaseEmulators} from './lib/firebase-admin.mjs';
import {createAuthOtpHandler} from './lib/service.mjs';
import {processEdit} from './workers/editor-b06.mjs';
import {registerAdminFirestore} from './workers/firestore-port.mjs';
import {readTrip} from './src/trip-read.ts';
import {ApiError, canRetry, validationField, jsonBody, problem, response as statusResponse, type ApiEnv as Env} from './src/http.ts';
import {registerAccounts} from './src/accounts.ts';
import {registerProfileDisplay} from './src/profile-display.ts';
import {openingRepresentation, photoCheckRepresentation, postRepresentation} from '@tripmate/api-contract/social';
import {twoParty} from './src/finance.ts';
import {registerHostedDiscovery,runtimeChecks} from './src/disc/hosting.ts';
import {registerDiscoveryAdmin} from './src/disc/admin.ts';
import {registerFeedback} from './src/disc/feedback.ts';
import {registerDiscovery} from './src/disc/feed.ts';
import {postBatch, registerCommunity} from './src/community.ts';
import {registerGuides} from './src/guides.ts';
import {registerMedia} from './src/media.ts';
import {receiptRef, registerTrips} from './src/trips.ts';
import {registerDayPreferences} from './src/day-preferences.ts';
import {profileMap,resolveTripAccess} from './src/trip-access.ts';
import {registerTasks} from './src/team-tasks.ts';
import {registerPreparation} from './src/preparation.ts';
import {registerDiscussion} from './src/idea-discussion.ts';
import {registerRounds} from './src/rounds.ts';
import {registerExpenses} from './src/expenses.ts';
import {registerPlaceOffers} from './src/place-offers.ts';
import {registerRecommendations} from './src/recommendations.ts';
import {registerCommunityLearning} from './src/recommendation/feedback.ts';
import {registerWorld} from './src/world-search.ts';
import {registerPostcards} from './src/postcards.ts';
import {registerFootprints} from './src/footprints.ts';
import {registerRecap} from './src/recap.ts';
import {registerGroupAlbum} from './src/group-album.ts';
import {registerTripSharing} from './src/trip-sharing.ts';
import {registerInvites} from './src/invites.ts';
import {registerInbox} from './src/inbox.ts';
import {registerNotifications} from './src/notifications.ts';
import {registerStories} from './src/stories.ts';
import {capabilities} from '@tripmate/api-contract/connection';

type Dependencies = {
  admin?: typeof getFirebaseAdmin;
  otp?: ReturnType<typeof createAuthOtpHandler>;
  edit?: typeof processEdit;
  origins?: Iterable<string>;
  publicBrowsing?: boolean;
  storiesEnabled?: boolean;
  visitClock?: () => number;
};

const providers = new Set(['password', 'google.com', 'facebook.com']);
const invalidAuthCodes = new Set([
  'auth/argument-error', 'auth/invalid-argument', 'auth/invalid-id-token', 'auth/id-token-expired',
  'auth/id-token-revoked', 'auth/user-disabled', 'auth/user-not-found',
]);
const actorId = /^[A-Za-z0-9_-]{1,128}$/;
function validMemberClaims(claims: DecodedIdToken) {
  return actorId.test(claims.uid) && claims.email_verified === true &&
    (claims.tripmateSystemRole ?? 'member') === 'member' &&
    providers.has(claims.firebase?.sign_in_provider);
}

function firestoreBusy(c: Context<Env>, retryAfterSeconds: number) {
  c.header('Retry-After', String(retryAfterSeconds));
  return problem(c, 503, 'firestore-busy', {retryAfterSeconds});
}

export function verifyIdToken(
  admin: typeof getFirebaseAdmin,
  access: 'member' | 'enroll' | 'identity' | 'postReader' = 'member',
  delay?: (method: string, path: string) => number,
): MiddlewareHandler<Env> {
  return async (c, next) => {
    const bearer = /^Bearer ([A-Za-z0-9_.-]{80,4096})$/.exec(c.req.header('authorization') ?? '');
    if (!bearer) return problem(c, 401, 'sign-in-required');
    const {auth, db, projectId} = admin();
    const backoff = delay?.(c.req.method, c.req.path) ?? 0;
    const started = performance.now();
    const postId = access === 'postReader' && c.req.method === 'GET'
      ? entityId.safeParse(c.req.param('postId')).data : undefined;
    const boardId = access === 'member' && c.req.method === 'GET' && c.req.path === '/v1/community'
      ? entityId.safeParse(c.req.query('groupId')).data : undefined;
    let claims: DecodedIdToken;
    let docsMs = 0;
    let signedMs = 0;
    let pending: ReturnType<typeof postBatch> | undefined;
    let membershipRead: Promise<FirebaseFirestore.DocumentSnapshot> | undefined;
    try {
      if (!backoff && (postId || (!boardId && access === 'member' && c.req.method === 'GET'))) {
        // Verify the signed Firebase identity before issuing any database read.
        // Overlap only request-local metadata, never storage, handlers or writes.
        const identity = await auth.verifyIdToken(bearer[1], false);
        if (!validMemberClaims(identity)) return problem(c, 403, 'account-unavailable');
        if (postId) {
          const accept = c.req.header('accept');
          const mediaId = entityId.safeParse(c.req.param('mediaId')).data;
          const docsStart = performance.now();
          // File bytes, fingerprints and discussions never project the viewer's reaction.
          const includeReaction = mediaId ? accept === openingRepresentation || accept === postRepresentation : !c.req.path.endsWith('/comments');
          pending = postBatch(db, postId, identity.uid, { mediaId, check: accept === photoCheckRepresentation, includeReaction })
            .finally(() => { docsMs = performance.now() - docsStart; });
        } else {
          // Only this signed actor's membership can overlap revocation.
          // No handler, content read or write starts until both checks pass.
          const docsStart = performance.now();
          signedMs = docsStart - started;
          membershipRead = db.doc('members/' + identity.uid).get()
            .finally(() => { docsMs = performance.now() - docsStart; });
        }
        // Revocation failure takes precedence and must not wait for Firestore.
        // The original promise still rejects when awaited below.
        void pending?.catch(() => {});
        void membershipRead?.catch(() => {});
        claims = await auth.verifyIdToken(bearer[1], true);
        if (identity.uid !== claims.uid) return problem(c, 401, 'sign-in-required');
      } else {
        claims = await auth.verifyIdToken(bearer[1], true);
      }
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
      return invalidAuthCodes.has(code)
        ? problem(c, 401, 'sign-in-required')
        : problem(c, 503, 'authority-unavailable');
    }
    if (!validMemberClaims(claims)) return problem(c, 403, 'account-unavailable');
    // Revocation and identity still take precedence. Skip even the speculative member read.
    if (backoff) return firestoreBusy(c, backoff);
    if (access !== 'identity') {
      const ref = db.doc('members/' + claims.uid);
      const verified = performance.now();
      const batch = await pending;
      // Only the account GET uses the profile. Read both documents after
      // revocation, and expose the profile only after membership checks.
      const account = access === 'enroll' && c.req.method === 'GET' && c.req.path === '/v1/account'
        ? await db.getAll(ref, db.doc('beta2Accounts/' + claims.uid)) : undefined;
      // After revocation, batch both gates for exactly this discussion.
      // No post query runs until the two membership checks have passed.
      const board = boardId ? await db.getAll(ref,db.doc('beta2Threads/'+boardId)) : undefined;
      const membership = batch?.membership ?? account?.[0] ?? board?.[0] ?? await (membershipRead ?? ref.get());
      const member = membership.data();
      const allowed = member?.enabled === true && member.status !== 'disabling' && member.sandboxSynthetic !== true;
      if (!allowed && (access !== 'enroll' || member !== undefined)) return problem(c, 403, 'account-unavailable');
      if (board) c.set('boardSnapshot',board[1]);
      if (account) {
        c.set('activeMember', allowed);
        c.set('accountSnapshot', account[1]);
      }
      if (membershipRead && projectId === 'tripmate-stg-518b6') {
        // auth and member run concurrently after signature verification.
        c.set('readTiming', `signature;dur=${Math.round(signedMs)}, auth;dur=${Math.round(verified - started - signedMs)}, member;dur=${Math.round(docsMs)}, gate;dur=${Math.round(performance.now() - started)}`);
      }
      if (batch) {
        c.set('postSnapshot', batch.post);
        c.set('postReader', batch.reader);
        if (projectId === 'tripmate-stg-518b6') {
          c.set('readTiming', `auth;dur=${Math.round(verified - started)}, docs;dur=${Math.round(docsMs)}`);
        }
      }
    }
    c.set('actor', claims);
    await next();
  };
}

const locale = z.string().optional();
const email = z.string().max(256);
const otpCode = z.string().regex(/^\d{6}$/);
const otpResult = z.object({
  status: z.string(), emailVerified: z.boolean().optional(), cooldownSeconds: z.number().int().optional(),
  expiresInSeconds: z.number().int().optional(), maskedEmail: z.string().optional(), receiptId: z.uuid().optional(),
}).passthrough();
const otpError = errorEnvelope.extend({remainingAttempts: z.number().int().nonnegative().optional()}).passthrough();
const otpStatuses = [400, 401, 403, 404, 405, 409, 410, 422, 429, 503] as const;
const otpBodies = {
  'request-verification': z.object({locale}),
  'verify-email': z.object({locale, code: otpCode}),
  'request-password-reset': z.object({locale, email}),
  'confirm-password-reset': z.object({locale, email, code: otpCode, newPassword: z.string().min(8).max(128).regex(/^[A-Z]/)}),
  'request-data-deletion': z.object({locale, email}),
  'confirm-data-deletion': z.object({locale, email, code: otpCode}),
};
type OtpAction = keyof typeof otpBodies;
function isOtpAction(action: string): action is OtpAction {
  return Object.hasOwn(otpBodies, action);
}

export function createAuthority({
  admin = getFirebaseAdmin,
  visitClock,
  otp,
  edit = processEdit,
  origins = (process.env.TRIPMATE_AUTH_ORIGINS ?? '').split(',').map(value => value.trim()),
  publicBrowsing = process.env.TRIPMATE_PUBLIC_BROWSING === 'true',
  storiesEnabled = process.env.TRIPMATE_STORIES_ENABLED === 'true',
}: Dependencies = {}) {
  const allowedOrigins = new Set(origins);
  const pressure = firestorePressure();
  const app = new OpenAPIHono<Env>({defaultHook: (result, c) => {
    if (!result.success) return problem(c, 422, 'invalid-request', {
      field: validationField(result.error.issues[0]?.path[0], result.target),
    });
  }});
  app.openAPIRegistry.registerComponent('securitySchemes', 'firebaseBearer', {
    type: 'http', scheme: 'bearer', bearerFormat: 'Firebase ID token',
  });

  app.use('*', async (c, next) => {
    const started = performance.now();
    const origin = c.req.header('origin');
    const requestId = randomUUID();
    c.set('requestId', requestId);
    c.header('Vary', 'Origin');
    c.header('Cache-Control', 'private, no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Request-Id', requestId);
    try {
      const result = await handleRequest();
      if (result) c.res = result;
      if (c.res.ok && c.req.method === 'GET') {
        const timings = c.get('readTiming');
        c.header('Server-Timing', `app;dur=${Math.round(performance.now() - started)}` + (timings ? ', ' + timings : ''));
      }
    } finally {
      if(c.req.method!=='OPTIONS')workload?.http(c.req.path,c.res.status,performance.now()-started);
      if(adminEnabled() && c.req.method!=='OPTIONS'){
        observeApi(admin().db,c.req.path,c.res.status,performance.now()-started);
      }
      if (process.env.TRIPMATE_ENV) {
        // Never include raw URL, headers, uid, request data or provider errors.
        console.info(JSON.stringify({
          event: 'http', requestId, method: c.req.method, route: routePath(c, -1) ?? 'unmatched',
          status: c.res.status, elapsedMs: Math.round(performance.now() - started),
          release: process.env.TRIPMATE_RELEASE ?? 'unknown',
        }));
      }
    }
    async function handleRequest() {
      if (origin) {
        if (!allowedOrigins.has(origin)) return problem(c, 403, 'origin-not-allowed');
        c.header('Access-Control-Allow-Origin', origin);
        c.header('Access-Control-Expose-Headers', 'X-Request-Id, Retry-After, X-TripMate-Post');
      }
      if (c.req.method === 'OPTIONS') {
        // Only cache the cross-origin handshake. Each real request still checks origin and access.
        if (origin) c.header('Access-Control-Max-Age', '600');
        c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        c.header('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-TripMate-Export');
        return c.body(null, 204);
      }
      await next();
    }
  });
  const limit=(maxSize:number)=>bodyLimit({maxSize,onError:c=>problem(c,413,'body-too-large')});
  const standardLimit=limit(24*1024),artworkLimit=limit(940*1024),bookLimit=limit(3900*1024);
  app.use('*',(c,next)=>c.req.method==='POST' && /^\/v1\/postcards\/(?:visit|post|stamp)\/[A-Za-z0-9_-]{1,128}$/.test(c.req.path)
    ? (c.req.query('book')==='1'?bookLimit:artworkLimit)(c,next):standardLimit(c,next));
  app.notFound(c => problem(c, 404, 'route-not-found'));
  app.onError((error, c) => {
    if (error instanceof ApiError) return problem(c, error.status, error.code, error.details);
    if ('status' in error && error.status === 400) return problem(c, 400, 'invalid-json');
    if (process.env.TRIPMATE_ENV) {
      const value = 'code' in error ? String(error.code) : '';
      const reason = ['PERMISSION_DENIED', 'UNAUTHENTICATED', 'ENOENT', 'Cannot find module', 'metadata',
        'Could not load the default credentials', 'requires an index', 'invalid_grant', 'quota', 'provider',
        'access token', 'not a function', 'credential', 'serialize', 'Could not resolve', 'undefined',
        'Missing or insufficient permissions', 'permission to use project', 'serviceusage.services.use',
        'insufficient authentication scopes', 'SERVICE_DISABLED', 'blocked', 'denied', 'not authorized']
        .find(category => error.message.includes(category)) ?? 'unknown';
      console.error(JSON.stringify({event: 'authority-error', requestId: c.get('requestId'), reason,
        code: /^(?:[0-9]{1,3}|ENOENT|ECONNRESET|ETIMEDOUT|ERR_MODULE_NOT_FOUND)$/.test(value) ? value : 'unknown'}));
    }
    const delay = pressure.record(c.req.method, c.req.path, error);
    if (delay) return firestoreBusy(c, delay);
    return problem(c, 503, 'authority-unavailable');
  });

  async function handleOtp(c: Context<Env>, action: OtpAction, body: unknown) {
    otp ??= createAuthOtpHandler({...admin(), onDeletion:trackDeletion, allowedOrigins: [...allowedOrigins], emulatorMode: usesFirebaseEmulators()});
    let status = 503;
    const headers = new Headers();
    let result: string | undefined;
    const response = {
      get headersSent() {return result !== undefined;},
      status(value: number) {status = value; return this;},
      set(key: string, value: string) {headers.set(key, value); return this;},
      send(payload: string) {result = payload;},
    };
    await otp({method: c.req.method, path: '/v5/auth/otp/' + action, body,
      get: (name: string) => c.req.header(name)}, response);
    for (const [key, value] of headers) c.header(key, value);
    const payload = JSON.parse(result ?? '{"code":"auth-service-unavailable"}');
    if (status === 200) return c.json(otpResult.parse(payload), 200);
    const errorStatus = otpStatuses.find(value => value === status) ?? 503;
    return c.json(otpError.parse({...payload, retryable: canRetry(c.req.method, errorStatus), requestId: c.get('requestId')}), errorStatus);
  }

  // Flutter v5 uses its current payloads and error codes. The same domain service
  // also backs the versioned OpenAPI routes.
  const legacyOtp = async (c: Context<Env>, action: string) => {
    if (!isOtpAction(action)) return problem(c, 404, 'auth-route-not-found');
    if (c.req.method !== 'POST') return problem(c, 405, 'method-not-allowed');
    const raw = await c.req.text();
    let body: unknown;
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return problem(c, 400, 'invalid-json');
    }
    return handleOtp(c, action, body);
  };
  app.all('/v5/auth/otp/:action', c => legacyOtp(c, c.req.param('action')));
  app.all('/otp/:action', c => legacyOtp(c, c.req.param('action')));
  app.all('/api/otp', c => legacyOtp(c, c.req.query('action') ?? ''));
  for (const [action, schema] of Object.entries(otpBodies)) {
    app.openapi(createRoute({
      method: 'post', path: '/v1/auth/otp/' + action,
      ...(action === 'request-verification' || action === 'verify-email' ? { security: bearerSecurity } : {}),
      request: {body: jsonBody(schema)},
      responses: {
        200: statusResponse(otpResult, 'OTP result'),
        default: statusResponse(otpError, 'OTP error'),
      },
    }), c => handleOtp(c, action as OtpAction, c.req.valid('json')));
  }

  const memberOnly = verifyIdToken(admin, 'member', pressure.seconds);
  const browse: MiddlewareHandler<Env> = async (c, next) => {
    if (!publicBrowsing || c.req.header('authorization')) return memberOnly(c, next);
    const delay = pressure.seconds(c.req.method, c.req.path);
    return delay ? firestoreBusy(c, delay) : next();
  };
  const scope = {
    app, db: () => admin().db, member: memberOnly, browse,
    verified: verifyIdToken(admin, 'enroll'), activeIdentity: verifyIdToken(admin, 'identity'),
  };
  registerHostedDiscovery(scope);
  registerStaff(scope);
  registerSafety(scope);
  registerInsights(scope);
  registerOperations(scope);
  registerSupport(scope);
  registerDataRequests(scope);
  registerRanking(scope);
  registerContent(scope);
  registerAdminPlaces(scope);
  registerCases(scope);
  registerPermissions(scope);
  registerAccounts(scope,storiesEnabled);
  registerProfileDisplay(scope);
  const postReader = verifyIdToken(admin, 'postReader');
  registerCommunity({ ...scope, browsePost: (c, next) =>
    publicBrowsing && !c.req.header('authorization') ? next() : postReader(c, next) });
  registerGuides(scope);
  registerDiscovery(scope);
  registerFeedback(scope);
  registerDiscoveryAdmin(scope);
  registerMedia(scope);
  registerTrips(scope,visitClock);
  registerDayPreferences(scope);
  registerExpenses(scope);
  registerRounds(scope,visitClock);
  registerDiscussion(scope);
  registerPreparation(scope);
  registerTasks(scope);
  registerTripSharing(scope);
  registerGroupAlbum(scope);
  registerRecap(scope);
  registerFootprints(scope);
  registerWorld(scope);
  registerPostcards(scope,storiesEnabled);
  registerRecommendations(scope);
  registerCommunityLearning(scope);
  registerPlaceOffers(scope);
  registerInvites(scope);
  registerInbox(scope);
  registerNotifications(scope);
  registerStories(scope, storiesEnabled);
  app.openapi(createRoute({
    method: 'get', path: '/v1/capabilities',
    responses: { 200: statusResponse(capabilities, 'Enabled platform features') },
  }), c => c.json({
    stories: storiesEnabled, profileMap: profileMap(), inboxPins: true,
    media: Boolean(process.env.TRIPMATE_MEDIA_SUPABASE_URL && (process.env.TRIPMATE_MEDIA_SIGNING_KEY || process.env.TRIPMATE_MEDIA_SUPABASE_KEY)),
    publicBrowsing,
  }, 200));
  const operationRef = (c: Context<Env>, id: string) =>
    admin().db.doc('users/' + c.get('actor').uid + '/editIntents/' + id);

  app.post('/api/trip-edit', memberOnly, async c => {
    const input = z.object({id: operationId}).safeParse(await c.req.json());
    if (!input.success) return problem(c, 400, 'invalid-intent-id');
    const target = operationRef(c, input.data.id);
    await edit(registerAdminFirestore(admin().db, {FieldValue, Timestamp}), target);
    return c.json({status: 'processed'});
  });

  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/edits', middleware: [memberOnly] as const,
    security: bearerSecurity,
    request: {body: jsonBody(z.object({operationId, baseRevision: z.number().int().positive()}).strict())},
    responses: {
      200: statusResponse(receipt, 'Confirmed or pending operation'),
      default: statusResponse(errorEnvelope, 'Trip edit error'),
    },
  }), async c => {
    const {operationId: id, baseRevision} = c.req.valid('json') as {
      operationId: string; baseRevision: number;
    };
    const target = operationRef(c, id);
    const intent = (await target.get()).data();
    if (!intent) return problem(c, 404, 'unavailable');
    if (intent.base !== baseRevision) return problem(c, 409, 'changed-intent');
    await edit(registerAdminFirestore(admin().db, {FieldValue, Timestamp}), target);
    const row = (await target.get()).data();
    if (!row) return problem(c, 404, 'unavailable');
    if (row.code === 'conflict') {
      return problem(c, 409, 'conflict', {currentRevision: row.currentRevision});
    }
    if (row.code === 'unavailable') return problem(c, 404, 'unavailable');
    if (row.code === 'expired') return problem(c, 410, 'expired');
    if (row.code === 'changed-intent') return problem(c, 409, 'changed-intent');
    if (row.status === 'rejected') return problem(c, 422, row.code ?? 'edit-rejected');
    if (row.status !== 'confirmed') return problem(c, 503, 'operation-unconfirmed');
    return c.json(receipt.parse({...row, operationId: id}), 200);
  });

  app.openapi(createRoute({
    method: 'get', path: '/v1/operations/{id}', middleware: [memberOnly] as const,
    security: bearerSecurity,
    request: {params: z.object({id: operationId})},
    responses: {
      200: statusResponse(receipt, 'Actor-scoped operation receipt'),
      default: statusResponse(errorEnvelope, 'Operation unavailable'),
    },
  }), async c => {
    const {id} = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store: Firestore = admin().db;
    const beta2 = await store.runTransaction(async tx => {
      const row = (await tx.get(receiptRef(store, uid, id))).data();
      if (row && row.kind !== 'remove-trip' && !await resolveTripAccess(store, tx, uid, row.tripId)) throw new ApiError(404, 'unavailable');
      return row ? receipt.parse(row) : null;
    }, { readOnly: true });
    if (beta2) return c.json(beta2, 200);
    const row = (await operationRef(c, id).get()).data();
    if (!row || row.code === 'unavailable') return problem(c, 404, 'unavailable');
    return c.json(receipt.parse({...row, operationId: id}), 200);
  });

  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}', middleware: [memberOnly] as const,
    security: bearerSecurity,
    request: { params: z.object({ tripId: entityId }) },
    responses: {
      200: statusResponse(tripReadResult, 'Current plan or viewer projection'),
      default: statusResponse(errorEnvelope, 'Trip unavailable'),
    },
  }), async c => {
    const result = await readTrip(admin().db, c.get('actor').uid, c.req.valid('param').tripId);
    if (!result) return problem(c, 404, 'unavailable');
    return c.json(result, 200);
  });

  app.get('/api/health', c => {
    const env = process.env;
    const checks = {
      ...runtimeChecks(),
      ...(env.TRIPMATE_ENV==='production' && {twoPartyFinance:twoParty()}),
      firebaseAdmin: isFirebaseAdminConfigured(),
      storage: Boolean(env.TRIPMATE_MEDIA_SUPABASE_URL && env.TRIPMATE_MEDIA_SIGNING_KEY && env.TRIPMATE_MEDIA_BUCKET),
      otpSecret: (env.TRIPMATE_AUTH_OTP_SECRET ?? '').trim().length >= 32,
      resendApiKey: (env.TRIPMATE_OTP_RESEND_API_KEY ?? '').trim().startsWith('re_'),
      origins: (env.TRIPMATE_AUTH_ORIGINS ?? '').trim().length > 0,
    };
    const provider = (env.TRIPMATE_OTP_MAIL_PROVIDER ?? '').trim().toLowerCase() || 'unset';
    const ok = provider === 'resend' && Object.values(checks).every(Boolean);
    return c.json({ok, service: 'tripmate-beta2', provider, checks,
      release: process.env.TRIPMATE_RELEASE ?? 'local',
      ...(ok ? {} : {code: 'authority-unavailable', requestId: c.get('requestId')})}, ok ? 200 : 503);
  });
  app.doc31('/v1/openapi.json', openApiConfig);
  return app;
}

export default createAuthority();
