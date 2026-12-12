import sharp from 'sharp';
import { createHash, createPrivateKey, sign } from 'node:crypto';
import { createRoute, z } from '@hono/zod-openapi';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { bearer, entityId } from '@tripmate/api-contract';
import { mediaIntent, mediaTicket } from '@tripmate/api-contract/social';
import { acknowledgement, writeKey } from './accounts.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { resolveTripAccess, tripPermissions } from './trip-access.ts';

const maxBytes = 1024 * 1024;
const ticketTtl = 7200;

function provider() {
  const raw = process.env.TRIPMATE_MEDIA_SUPABASE_URL;
  const signingKey = process.env.TRIPMATE_MEDIA_SIGNING_KEY?.trim();
  const secret = process.env.TRIPMATE_MEDIA_SUPABASE_KEY;
  const bucket = process.env.TRIPMATE_MEDIA_BUCKET ?? 'tripmate-private';
  if (!raw || (!signingKey && !secret) || !/^[a-z0-9-]{3,62}$/.test(bucket)) throw new ApiError(503, 'media-unavailable');
  const base = new URL(raw);
  if (base.protocol !== 'https:' || base.username || base.password) throw new ApiError(503, 'media-unavailable');
  const send = (id: string, method: 'GET' | 'POST' | 'DELETE') => {
    const options = { method, signal: AbortSignal.timeout(10000), redirect: 'error' as const, cache: 'no-store' as const };
    if (signingKey) {
      if (!/^[a-f0-9]{32}$/.test(id)) throw new ApiError(422, 'media-format');
      const issued = String(Date.now());
      const key = createPrivateKey({ key: Buffer.from(signingKey, 'base64'), type: 'pkcs8', format: 'der' });
      const proof = sign(null, Buffer.from(['tm-media-v1', bucket, method, id, issued].join('\n')), key);
      return fetch(new URL('/functions/v1/tripmate-media', base), { ...options, headers: {
        'x-tm-bucket': bucket, 'x-tm-id': id, 'x-tm-issued': issued, 'x-tm-proof': proof.toString('base64url'),
      } });
    }
    if (process.env.VERCEL || !secret || method === 'DELETE') throw new ApiError(503, 'media-unavailable');
    const headers: Record<string, string> = { apikey: secret, 'content-type': 'application/json' };
    if (!secret.startsWith('sb_secret_')) headers.authorization = `Bearer ${secret}`;
    const route = method === 'GET' ? 'authenticated' : 'upload/sign';
    return fetch(new URL(`/storage/v1/object/${route}/${bucket}/${id}.webp`, base),
      { ...options, headers, body: method === 'POST' ? '{}' : undefined });
  };
  return { base, bucket, send };
}

export async function readObject(id: string) {
  const response = await provider().send(id, 'GET');
  if (response.status === 404 || response.status === 400) throw new ApiError(404, 'media-missing');
  if (!response.ok || !response.body) throw new ApiError(503, 'media-unavailable');
  const length = Number(response.headers.get('content-length'));
  if (length > maxBytes || !response.headers.get('content-type')?.startsWith('image/webp')) {
    await response.body.cancel();
    throw new ApiError(422, 'media-format');
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new ApiError(422, 'media-format');
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const result = Buffer.concat(chunks, bytes);
  if (!await cleanWebp(result)) throw new ApiError(422, 'media-format');
  return result;
}

export async function cleanWebp(bytes: Buffer) {
  if (bytes.length > maxBytes || bytes.length < 20 || bytes.toString('ascii', 0, 4) !== 'RIFF' ||
      bytes.readUInt32LE(4) + 8 !== bytes.length || bytes.toString('ascii', 8, 12) !== 'WEBP') return false;
  let offset = 12;
  let image = false;
  while (offset + 8 <= bytes.length) {
    const type = bytes.toString('ascii', offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    if (image || !['VP8X', 'ALPH', 'VP8 ', 'VP8L'].includes(type)) return false;
    if (type === 'VP8X' && (offset !== 12 || size !== 10 || (bytes[offset + 8] & ~0x10))) return false;
    if (type === 'VP8 ' || type === 'VP8L') image = true;
    offset += 8 + size + (size % 2);
    if (offset > bytes.length) return false;
  }
  if (!image || offset !== bytes.length) return false;
  try {
    // Decode before admitting a file. A valid RIFF header alone does not imply a usable frame.
    const decoder = sharp(bytes, { limitInputPixels: 1600 * 1600, failOn: 'warning' });
    const meta = await decoder.metadata();
    if (meta.format !== 'webp' || meta.width > 1600 || meta.height > 1600 || (meta.pages ?? 1) !== 1) return false;
    await decoder.resize(1, 1).raw().toBuffer();
    return true;
  } catch { return false; }
}

export function matchesAsset(bytes: Buffer, record: { bytes: number; sha256: string }) {
  return bytes.length === record.bytes && createHash('sha256').update(bytes).digest('hex') === record.sha256;
}

export async function mediaForPost(db: Firestore, uid: string, intent: string, ids: string[]) {
  if (ids.length === 0) return [];
  const candidates = await db.getAll(...ids.map(id => db.doc(`beta2Media/${id}`)));
  return Promise.all(candidates.map(async asset => {
    const row = asset.data();
    if (!row || row.uid !== uid || row.scope !== 'post' || row.targetId !== intent || row.postId != null || row.storyId != null) {
      throw new ApiError(422, 'media-unavailable');
    }
    const result = await readObject(asset.id);
    if (!matchesAsset(result, { bytes: row.bytes, sha256: row.sha256 })) throw new ApiError(422, 'media-format');
    return asset;
  }));
}

export async function readAttachedMedia(db: Firestore, mediaId: string, postId: string) {
  const row = (await db.doc(`beta2Media/${mediaId}`).get()).data();
  if (row?.postId !== postId) throw new ApiError(404, 'unavailable');
  const bytes = await readObject(mediaId);
  if (!matchesAsset(bytes, { bytes: row.bytes, sha256: row.sha256 })) throw new ApiError(422, 'media-format');
  return bytes;
}

// Only the server can decide that a slot is no longer referenced. A lost
// storage response leaves a retryable tombstone rather than reusing a URL.
export async function retireMedia(store: Firestore, mediaId: string, uid: string, postId?: string) {
  const ref = store.doc(`beta2Media/${mediaId}`);
  const needed = await store.runTransaction(async tx => {
    const row = (await tx.get(ref)).data();
    if (!row || row.uid !== uid || (postId && row.postId !== postId)) throw new ApiError(404, 'unavailable');
    if (row.storyId || row.memoryId) throw new ApiError(409, 'media-slot-in-use');
    if (row.postId) {
      const post = (await tx.get(store.doc(`beta2Posts/${row.postId}`))).data();
      if (!post || post.uid !== uid || !post.withdrawn) throw new ApiError(409, 'media-slot-in-use');
    }
    // If an outstanding signed PUT was used after withdrawal, one last
    // removal after its expiry is still allowed. Later retries do no I/O.
    const expires = Math.max(row.createdAt ?? 0, row.lastIntentAt ?? 0) + ticketTtl * 1000;
    if (row.removedAt && (row.removedAt >= expires || Date.now() < expires)) return false;
    if (!row.retiring) tx.update(ref, { retiring: true, retiredAt: Date.now() });
    return true;
  });
  if (!needed) return;
  const result = await provider().send(mediaId, 'DELETE');
  if (!result.ok) throw new ApiError(503, 'media-unavailable');
  await ref.update({ removedAt: Date.now() });
}

export function registerMedia({ app, db, member }: ApiScope) {
  app.openapi(createRoute({
    method: 'delete', path: '/v1/media/{mediaId}', middleware: [member] as const, security: bearer,
    request: { params: z.object({ mediaId: entityId }) },
    responses: responses(acknowledgement, 'Retire an unused upload or remove media from a withdrawn post'),
  }), async c => {
    const { mediaId } = c.req.valid('param');
    await retireMedia(db(), mediaId, c.get('actor').uid);
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/media/upload-intent', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(mediaIntent) },
    responses: responses(mediaTicket, 'A single-use signed WebP upload URL'),
  }), async c => {
    const input = c.req.valid('json');
    const uid = c.get('actor').uid;
    const store = db();
    if (input.scope === 'post' && (input.index >= 5 || !/^[A-Za-z0-9]{20}$/.test(input.targetId))) {
      throw new ApiError(422, 'media-limit');
    }
    const { base, bucket, send } = provider();
    const id = writeKey(input.scope === 'trip' ? input.targetId : uid, `${input.scope}:${input.targetId}:${input.index}`);
    const mediaRef = store.doc(`beta2Media/${id}`);
    const now = new Date();
    const quotaRef = store.doc(`beta2Accounts/${uid}/mediaQuota/${now.toISOString().slice(0, 10)}`);
    const retry = await store.runTransaction(async tx => {
      if (input.scope === 'trip') {
        const role = await resolveTripAccess(store, tx, uid, input.targetId);
        if (!role || !tripPermissions.contribute(role.role)) throw new ApiError(404, 'unavailable');
      }
      const slot = (await tx.get(mediaRef)).data();
      if (slot) {
        if (slot.uid !== uid || slot.bytes !== input.bytes || slot.sha256 !== input.sha256 ||
          slot.postId || slot.storyId || slot.memoryId || slot.retiring) throw new ApiError(409, 'media-slot-in-use');
        tx.update(mediaRef, { lastIntentAt: now.getTime() });
        return true;
      }
      const count = (await tx.get(quotaRef)).data()?.count ?? 0;
      if (count >= 60) {
        throw new ApiError(429, 'media-daily-limit', { retryAfterSeconds: 86400 - Math.floor((now.getTime() % 86400000) / 1000) });
      }
      tx.set(quotaRef, { count: FieldValue.increment(1) }, { merge: true });
      tx.create(mediaRef, { ...input, uid, createdAt: now.getTime() });
      return false;
    });
    if (retry) {
      // A PUT may have succeeded even if its response was lost.
      try {
        const existing = await readObject(id);
        if (!matchesAsset(existing, input)) throw new ApiError(409, 'media-slot-in-use');
        return c.json({ id, uploadUrl: null, expiresInSeconds: 0 }, 200);
      } catch (e) {
        if (!(e instanceof ApiError && e.code === 'media-missing')) throw e;
      }
    }
    const uploadPath = `/storage/v1/object/upload/sign/${bucket}/${id}.webp`;
    const response = await send(id, 'POST');
    if (!response.ok) throw new ApiError(503, 'media-unavailable');
    const { url } = await response.json() as { url?: string };
    if (!url) throw new ApiError(503, 'media-unavailable');
    const returned = new URL(url, base);
    const upload = new URL(uploadPath, base);
    if (returned.origin !== base.origin || !returned.searchParams.has('token')) throw new ApiError(503, 'media-unavailable');
    upload.searchParams.set('token', returned.searchParams.get('token')!);
    return c.json({ id, uploadUrl: upload.href, expiresInSeconds: ticketTtl }, 200);
  });
}
