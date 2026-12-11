import { createHash } from 'node:crypto';
import { createRoute } from '@hono/zod-openapi';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { bearer } from '@tripmate/api-contract';
import { mediaIntent, mediaTicket } from '@tripmate/api-contract/social';
import { writeKey } from './accounts.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { resolveTripAccess, tripPermissions } from './trip-access.ts';

const maxBytes = 1024 * 1024;
const ticketTtl = 7200;

function provider() {
  const raw = process.env.TRIPMATE_MEDIA_SUPABASE_URL;
  const secret = process.env.TRIPMATE_MEDIA_SUPABASE_KEY;
  const bucket = process.env.TRIPMATE_MEDIA_BUCKET ?? 'tripmate-private';
  if (!raw || !secret || !/^[a-z0-9-]{3,62}$/.test(bucket)) throw new ApiError(503, 'media-unavailable');
  const base = new URL(raw);
  if (base.protocol !== 'https:' || base.username || base.password) throw new ApiError(503, 'media-unavailable');
  const headers = { authorization: `Bearer ${secret}`, apikey: secret };
  return { base, bucket, headers };
}

export async function readObject(id: string) {
  const { base, bucket, headers } = provider();
  const response = await fetch(new URL(`/storage/v1/object/authenticated/${bucket}/${id}.webp`, base), {
    headers, signal: AbortSignal.timeout(5000), redirect: 'error', cache: 'no-store',
  });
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
  if (!cleanWebp(result)) throw new ApiError(422, 'media-format');
  return result;
}

export function cleanWebp(bytes: Buffer) {
  if (bytes.length < 20 || bytes.toString('ascii', 0, 4) !== 'RIFF' ||
      bytes.readUInt32LE(4) + 8 !== bytes.length || bytes.toString('ascii', 8, 12) !== 'WEBP') return false;
  let offset = 12;
  let image = false;
  while (offset + 8 <= bytes.length) {
    const type = bytes.toString('ascii', offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    if (type === 'EXIF' || type === 'XMP ' || type === 'ANIM' || type === 'ANMF') return false;
    if (['VP8 ', 'VP8L'].includes(type)) image = true;
    offset += 8 + size + (size % 2);
    if (offset > bytes.length) return false;
  }
  return image && offset === bytes.length;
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
  return readObject(mediaId);
}

export function registerMedia({ app, db, member }: ApiScope) {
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
    const { base, bucket, headers } = provider();
    const id = writeKey(input.scope === 'trip' ? input.targetId : uid, `${input.scope}:${input.targetId}:${input.index}`);
    const mediaRef = store.doc(`beta2Media/${id}`);
    const now = new Date();
    const quotaRef = store.doc(`beta2Accounts/${uid}/mediaQuota/${now.toISOString().slice(0, 10)}`);
    await store.runTransaction(async tx => {
      if (input.scope === 'trip') {
        const role = await resolveTripAccess(store, tx, uid, input.targetId);
        if (!role || !tripPermissions.contribute(role.role)) throw new ApiError(404, 'unavailable');
      }
      const slot = (await tx.get(mediaRef)).data();
      if (slot) {
        if (slot.uid !== uid || slot.bytes !== input.bytes || slot.sha256 !== input.sha256 ||
          (input.scope === 'trip' && slot.memoryId)) throw new ApiError(409, 'media-slot-in-use');
        return;
      }
      const count = (await tx.get(quotaRef)).data()?.count ?? 0;
      if (count >= 60) {
        throw new ApiError(429, 'media-daily-limit', { retryAfterSeconds: 86400 - Math.floor((now.getTime() % 86400000) / 1000) });
      }
      tx.set(quotaRef, { count: FieldValue.increment(1) }, { merge: true });
      tx.create(mediaRef, { ...input, uid, createdAt: now.getTime() });
    });
    const uploadPath = `/storage/v1/object/upload/sign/${bucket}/${id}.webp`;
    const response = await fetch(new URL(uploadPath, base), {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: '{}',
      signal: AbortSignal.timeout(5000), redirect: 'error',
    });
    if (!response.ok) {
      const existing = await readObject(id);
      if (!matchesAsset(existing, input)) throw new ApiError(409, 'media-slot-in-use');
      return c.json({ id, uploadUrl: null, expiresInSeconds: 0 }, 200);
    }
    const { url } = await response.json() as { url?: string };
    if (!url) throw new ApiError(503, 'media-unavailable');
    const returned = new URL(url, base);
    const upload = new URL(uploadPath, base);
    if (returned.origin !== base.origin || !returned.searchParams.has('token')) throw new ApiError(503, 'media-unavailable');
    upload.searchParams.set('token', returned.searchParams.get('token')!);
    return c.json({ id, uploadUrl: upload.href, expiresInSeconds: ticketTtl }, 200);
  });
}
