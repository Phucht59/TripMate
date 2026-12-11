import {createHash} from 'node:crypto';
import {isAbsolute} from 'node:path';
import {FieldValue} from 'firebase-admin/firestore';
import {assetPattern, renditionMime} from './storage.mjs';
import {maxImageBytes, maxVideoBytes} from './limits.mjs';

const profileId = /^[a-z0-9][a-z0-9-]{0,47}$/;
const uidPattern = /^[A-Za-z0-9_-]{1,128}$/;
const postIdPattern = /^story-[a-z0-9]{20}$/;
const versionPattern = /^v[1-9][0-9]{0,5}$/;
const uploadLifetime = 6 * 60 * 60 * 1000;
const eligibleForCleanup = new Set(['uploading', 'ready', 'retired', 'deleting']);

async function packagedVideoTools() {
  try {
    const [encoder, inspector] = await Promise.all([import('ffmpeg-static'), import('ffprobe-static')]);
    const encode = encoder.default;
    const probe = inspector.default?.path ?? inspector.path;
    return typeof encode === 'string' && isAbsolute(encode) &&
        typeof probe === 'string' && isAbsolute(probe)
      ? {encode, probe}
      : null;
  } catch (_) {
    return null;
  }
}

class MediaHttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

function send(response, status, body, type = 'application/json; charset=utf-8') {
  response.status(status);
  response.set('Content-Type', type);
  response.set('Cache-Control', 'private, no-store');
  response.set('X-Content-Type-Options', 'nosniff');
  response.set('Referrer-Policy', 'no-referrer');
  response.send(Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function originAllowed(request, response) {
  const origin = request.get('origin');
  if (!origin) return true;
  const allowed = new Set((process.env.TRIPMATE_AFTERGLOW_MEDIA_ORIGINS ?? '')
    .split(',').map(value => value.trim()).filter(Boolean));
  if (!allowed.has(origin)) return false;
  response.set('Access-Control-Allow-Origin', origin);
  response.set('Vary', 'Origin');
  return true;
}

async function authenticate(request, auth, db) {
  const match = /^Bearer ([A-Za-z0-9_.-]{80,4096})$/.exec(request.get('authorization') ?? '');
  if (!match) throw new MediaHttpError(401, 'sign-in-required');
  let claims;
  try {
    claims = await auth.verifyIdToken(match[1], true);
  } catch (_) {
    throw new MediaHttpError(401, 'sign-in-required');
  }
  if (claims.email_verified !== true || claims.firebase?.sign_in_provider !== 'password' ||
      !uidPattern.test(claims.uid ?? '')) {
    throw new MediaHttpError(403, 'verified-account-required');
  }
  const member = (await db.doc(`members/${claims.uid}`).get()).data();
  if (member?.enabled !== true || member.status === 'disabling' ||
      !profileId.test(member.profileId ?? '')) {
    throw new MediaHttpError(403, 'access-unavailable');
  }
  const profile = (await db.doc(`profiles/${member.profileId}`).get()).data();
  if (profile?.status !== 'active') throw new MediaHttpError(403, 'access-unavailable');
  return {uid: claims.uid, profileId: member.profileId, canPublish: profile.freezePublication !== true};
}

function mediaRef(db, uid, id) {
  return db.doc(`users/${uid}/v5Media/${id}`);
}

function mediaObject(bucket, uid, id, variant, kind) {
  if (!uidPattern.test(uid) || !assetPattern.test(id) || !['thumb', 'display'].includes(variant)) {
    throw new Error('Invalid media reference');
  }
  const extension = renditionMime(variant, kind) === 'video/mp4' ? 'mp4' : 'webp';
  return bucket.file(`v5/${uid}/${id}/${variant}.${extension}`);
}

async function enforceUploadRate(db, uid, now) {
  const ref = db.doc(`users/${uid}/v5MediaRate/current`);
  await db.runTransaction(async transaction => {
    const row = (await transaction.get(ref)).data();
    const recent = Array.isArray(row?.uploads)
      ? row.uploads.filter(value => Number.isSafeInteger(value) && value > now - 60_000)
      : [];
    if (recent.length >= 8) throw new MediaHttpError(429, 'retry-later');
    transaction.set(ref, {uploads: [...recent, now], touchedAt: FieldValue.serverTimestamp()});
  });
}

export async function cleanExpiredMedia(db, bucket, {now = Date.now(), limit = 16} = {}) {
  if (!Number.isSafeInteger(now) || !Number.isInteger(limit) || limit < 1 || limit > 16) {
    throw new TypeError('Expected a safe cleanup clock and a batch limit from 1 to 16');
  }
  if (!bucket || typeof bucket.file !== 'function') throw new TypeError('Expected a media bucket');
  const rows = await db.collectionGroup('v5Media')
    .where('status', 'in', [...eligibleForCleanup])
    .where('expiresAt', '<=', now)
    .orderBy('expiresAt')
    .limit(limit)
    .get();
  let removed = 0;
  for (const entry of rows.docs) {
    const pieces = entry.ref.path.split('/');
    const [root, uid, group, id, ...extra] = pieces;
    if (root !== 'users' || group !== 'v5Media' || extra.length ||
        !uidPattern.test(uid) || !assetPattern.test(id)) continue;
    const claimed = await db.runTransaction(async transaction => {
      const row = (await transaction.get(entry.ref)).data();
      if (!row || !eligibleForCleanup.has(row.status) ||
          !Number.isSafeInteger(row.expiresAt) || row.expiresAt > now) return null;
      if (row.status !== 'deleting') transaction.update(entry.ref, {status: 'deleting'});
      return {kind: row.kind};
    });
    if (!claimed) continue;
    await Promise.all(['display', 'thumb'].map(variant =>
      mediaObject(bucket, uid, id, variant, claimed.kind).delete({ignoreNotFound: true})));
    await db.runTransaction(async transaction => {
      const row = (await transaction.get(entry.ref)).data();
      if (row?.status === 'deleting') transaction.delete(entry.ref);
    });
    removed++;
  }
  return {scanned: rows.size, removed};
}

async function reserveAndStore({db, bucket, uid, scope, bytes, contentType, video, videoTools, now}) {
  if (!/^[a-f0-9]{32}$/.test(scope ?? '')) throw new MediaHttpError(400, 'invalid-upload-scope');
  let prepared;
  if (video) {
    const {localVideoTools, prepareVideo} = await import('./videos.mjs');
    const tools = videoTools ?? localVideoTools() ?? await packagedVideoTools();
    if (!tools) throw new MediaHttpError(503, 'video-unavailable');
    prepared = await prepareVideo(bytes, contentType, tools);
  } else {
    const {prepareImage} = await import('./images.mjs');
    prepared = await prepareImage(bytes, contentType === 'application/octet-stream' ? undefined : contentType);
  }
  prepared.id = createHash('sha256').update(scope).update(prepared.id).digest('hex');
  const {id, width, height, display, thumb} = prepared;
  const ref = mediaRef(db, uid, id);
  const reserved = await db.runTransaction(async transaction => {
    const current = (await transaction.get(ref)).data();
    if (current?.status === 'ready' || current?.status === 'published') return current;
    if (current?.status === 'deleting') throw new MediaHttpError(409, 'media-cleanup-pending');
    const row = {
      schema: 1,
      status: 'uploading',
      ...(video ? {kind: 'video'} : {}),
      width,
      height,
      displayBytes: display.length,
      thumbBytes: thumb.length,
      expiresAt: now + uploadLifetime,
    };
    transaction.set(ref, row);
    return row;
  });
  if (reserved.status === 'uploading') {
    await Promise.all(['display', 'thumb'].map(async variant => {
      const file = mediaObject(bucket, uid, id, variant, prepared.kind);
      await file.save(prepared[variant], {
        resumable: false,
        validation: 'crc32c',
        metadata: {
          contentType: renditionMime(variant, prepared.kind),
          cacheControl: 'private, max-age=300',
        },
      });
    }));
    await db.runTransaction(async transaction => {
      const current = (await transaction.get(ref)).data();
      if (current?.status === 'ready' || current?.status === 'published') return;
      if (current?.status !== 'uploading') throw new MediaHttpError(409, 'media-cleanup-pending');
      transaction.update(ref, {status: 'ready'});
    });
  }
  return {id, width, height, displayBytes: display.length, thumbBytes: thumb.length,
    ...(video ? {kind: 'video'} : {})};
}

async function readPublished({db, bucket, viewerUid, viewerProfileId, postId, id, variant}) {
  if (!postIdPattern.test(postId)) throw new MediaHttpError(404, 'media-unavailable');
  const postRef = db.doc(`posts/${postId}`);
  const post = (await postRef.get()).data();
  const ownerUid = (await db.doc(`socialOwners/${postId}`).get()).data()?.uid;
  const owner = uidPattern.test(ownerUid ?? '') ? ownerUid : null;
  const catalog = (await db.doc('catalog/current').get()).data();
  const demoProject = (process.env.GCLOUD_PROJECT ?? '').startsWith('demo-');
  const publicMemberPost = post?.audience === 'members';
  const privateOwnerPost = post?.audience === 'private' && owner === viewerUid &&
    post.authorId === viewerProfileId;
  if (!owner || post?.status !== 'published' || (!publicMemberPost && !privateOwnerPost) ||
      !post.releaseId || post.releaseId !== catalog?.releaseId ||
      (!demoProject && (post.synthetic !== false || catalog?.synthetic !== false)) ||
      !versionPattern.test(post.version ?? '')) {
    throw new MediaHttpError(404, 'media-unavailable');
  }
  const version = (await db.doc(`posts/${postId}/versions/${post.version}`).get()).data();
  if (!Array.isArray(version?.media) || !version.media.some(value => value.id === id)) {
    throw new MediaHttpError(404, 'media-unavailable');
  }
  const asset = (await mediaRef(db, owner, id).get()).data();
  if (asset?.status !== 'published' || asset.postId !== postId) {
    throw new MediaHttpError(404, 'media-unavailable');
  }
  const file = mediaObject(bucket, owner, id, variant, asset.kind);
  const [bytes] = await file.download();
  return {bytes, type: renditionMime(variant, asset.kind)};
}

export function createMediaHandler({db, auth, bucket, now = Date.now, videoTools}) {
  return async (request, response) => {
    if (!originAllowed(request, response)) {
      send(response, 403, {code: 'origin-not-allowed'});
      return;
    }
    if (request.method === 'OPTIONS') {
      response.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      response.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      response.status(204).send('');
      return;
    }
    try {
        const {uid, profileId: viewerProfileId, canPublish} = await authenticate(request, auth, db);
      if (request.method === 'POST' && request.path === '/v5/media/drafts') {
        if (!bucket) throw new MediaHttpError(503, 'storage-unavailable');
          if (!canPublish) throw new MediaHttpError(403, 'publication-disabled');
        const video = request.get('content-type')?.toLowerCase().startsWith('video/') === true;
        const limit = video ? maxVideoBytes : maxImageBytes;
        const declared = Number(request.get('content-length'));
        if (Number.isFinite(declared) && declared > limit) throw new MediaHttpError(413, video ? 'video-size' : 'image-size');
        const bytes = request.rawBody;
        if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > limit) {
          throw new MediaHttpError(413, video ? 'video-size' : 'image-size');
        }
        const clock = now();
        await enforceUploadRate(db, uid, clock);
        await cleanExpiredMedia(db, bucket, {now: clock});
        send(response, 200, await reserveAndStore({
          db, bucket, uid, scope: request.query.scope, bytes,
          contentType: request.get('content-type')?.split(';', 1)[0].toLowerCase() === 'application/octet-stream'
            ? undefined
            : request.get('content-type')?.split(';', 1)[0].toLowerCase(),
          video, videoTools, now: clock,
        }));
        return;
      }
      if (request.method === 'GET') {
        if (!bucket) throw new MediaHttpError(503, 'storage-unavailable');
        const draft = /^\/v5\/media\/drafts\/([a-f0-9]{64})\/(thumb|display)$/.exec(request.path);
        const post = /^\/v5\/media\/posts\/(story-[a-z0-9]{20})\/([a-f0-9]{64})\/(thumb|display)$/.exec(request.path);
        if (draft && assetPattern.test(draft[1])) {
          const row = (await mediaRef(db, uid, draft[1]).get()).data();
          if (!row || (row.status !== 'published' &&
              (row.status !== 'ready' || !Number.isSafeInteger(row.expiresAt) || row.expiresAt <= now()))) {
            throw new MediaHttpError(404, 'media-unavailable');
          }
          const [bytes] = await mediaObject(bucket, uid, draft[1], draft[2], row.kind).download();
          send(response, 200, bytes, renditionMime(draft[2], row.kind));
          return;
        }
        if (post) {
          const image = await readPublished({db, bucket, viewerUid: uid, viewerProfileId,
            postId: post[1], id: post[2], variant: post[3]});
          send(response, 200, image.bytes, image.type);
          return;
        }
      }
      throw new MediaHttpError(404, 'media-unavailable');
    } catch (error) {
      if (response.headersSent) return;
      if (error instanceof MediaHttpError) send(response, error.status, {code: error.code});
      else if (error?.name === 'MediaRejected' && typeof error.code === 'string') {
        send(response, 422, {code: error.code});
      }
      else send(response, 503, {code: 'media-service-unavailable'});
    }
  };
}
