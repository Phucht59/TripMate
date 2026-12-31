import type { Sharp } from 'sharp';
import { isEditorial } from './editorial.ts';
import { detailCover, regionalPreview } from './regional-preview.ts';
import { createHash, createPrivateKey, randomBytes, sign } from 'node:crypto';
import { createRoute, z } from '@hono/zod-openapi';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { bearer, entityId } from '@tripmate/api-contract';
import { mediaIntent, mediaTicket } from '@tripmate/api-contract/social';
import { acknowledgement, writeKey } from './accounts.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { resolveTripAccess, tripPermissions, preparationEnabled } from './trip-access.ts';

const maxBytes = 1024 * 1024;
const feedMinimum = 40 * 1024;
const feedWidth = 840;
const feedHeight = 1200;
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

type Representation = boolean|'portrait'|'tile'|'cover'|'strip-cover';
async function readValidatedObject(id: string, expected?: { bytes: number; sha256: string }, compact:Representation = false,
  previewSignal?:AbortSignal) {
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
  return decodeValidatedObject(Buffer.concat(chunks, bytes), expected, compact, previewSignal);
}

async function decodeValidatedObject(result: Buffer<ArrayBuffer>, expected?: { bytes: number; sha256: string },
  compact: Representation = false, previewSignal?: AbortSignal) {
  if (expected && !matchesAsset(result, expected)) throw new ApiError(422, 'media-format');
  // A faster regional hit may have already satisfied the leading reader.
  // Keep the strict original validation for others sharing this download.
  const decoded = await validateImage(result, previewSignal?.aborted ? false : compact);
  if (!decoded) throw new ApiError(422, 'media-format');
  return { bytes: result, ...decoded };
}

export async function readObject(id: string) {
  return (await readValidatedObject(id)).bytes;
}

// Concurrent readers of the same immutable attachment may share work while
// the provider is responding. No file survives the transfer. Each request
// independently checks its current actor, story and slot before AND after it.
type StoryTransfer = ReturnType<typeof readValidatedObject>;
const storyLoads = new WeakMap<Firestore,Map<string,StoryTransfer>>();
export async function readStoryImage(store:Firestore, id:string, expected:{bytes:number;sha256:string}, small:boolean) {
  const active = storyLoads.get(store) ?? new Map<string,StoryTransfer>();
  storyLoads.set(store,active);
  const key = id+':'+expected.bytes+':'+expected.sha256;
  let work = active.get(key);
  if (!work) {
    work = readValidatedObject(id,expected,small?'portrait':false);
    if (active.size<24) {
      active.set(key,work);
      const done = () => active.delete(key);
      void work.then(done,done);
    }
  }
  const image = await work;
  // A portrait request joining an original still needs a small response.
  const portrait = !small ? undefined : 'portrait' in image ? image.portrait :
    image.bytes.length>=16*1024 ? await encodePortrait(await imageDecoder(image.bytes),image.bytes.length) : undefined;
  return {bytes:image.bytes,portrait};
}

export async function cleanWebp(bytes: Buffer) {
  return Boolean(await validateImage(bytes));
}

async function validateImage(bytes: Buffer, compact:Representation = false) {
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
    const decoder = await imageDecoder(bytes);
    const meta = await decoder.metadata();
    if (meta.format !== 'webp' || meta.width > 1600 || meta.height > 1600 || (meta.pages ?? 1) !== 1) return false;
    const size = { width: meta.width, height: meta.height };
    // A successful strict portrait decode validates the same input as the
    // full-size branch. Avoid a second WebP decode for every visible author.
    if (compact==='portrait' && bytes.length>=16*1024) {
      const portrait = await encodePortrait(decoder,bytes.length);
      if (portrait) return {size,variant:undefined,portrait};
      // Failure or saturation must never admit an undecodable original.
      await (await imageDecoder(bytes)).resize(1,1).raw().toBuffer();
      return {size,variant:undefined,portrait:undefined};
    }
    // A successful resize decodes the source under the same strict limits.
    // If resizing fails, still require the normal decode before accepting it.
    const isTile = compact==='tile';
    const queuedCover = compact==='strip-cover';
    const attempt = isTile ? bytes.length>=tileMinimum && await reserveTile() :
      queuedCover ? bytes.length>=feedMinimum && needsResize(size) && await reserveTile() :
      (compact===true || compact==='cover') && bytes.length >= feedMinimum && encoding < 2 && needsResize(size);
    if (attempt) {
      if (!isTile && !queuedCover) encoding++;
      try {
        // Release the validated original to concurrent full-size readers
        // before encoding. At most two 840 x 1200 RGBA buffers are in flight.
        const { data, info } = await (isTile?fitTile(decoder):fitFeed(decoder)).raw().toBuffer({ resolveWithObject: true });
        const {default: sharp} = await import('sharp');
        const image = sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
        if (isTile) return {size,variant:undefined,tile:trackPreview(encodeTile(image,bytes.length))};
        return { size, variant: trackPreview(encodePreview(image,bytes.length,compact==='cover'||queuedCover)) };
      } catch {
        releaseEncoder();
      }
    }
    await (attempt ? await imageDecoder(bytes) : decoder).resize(1, 1).raw().toBuffer();
    return { size, variant: undefined };
  } catch { return false; }
}

export function matchesAsset(bytes: Buffer, record: { bytes: number; sha256: string }) {
  return bytes.length === record.bytes && createHash('sha256').update(bytes).digest('hex') === record.sha256;
}

export async function mediaForPost(db: Firestore, uid: string, intent: string, ids: string[], publicAlbum = false) {
  if (ids.length === 0) return [];
  const candidates = await db.getAll(...ids.map(id => db.doc(`beta2Media/${id}`)));
  return Promise.all(candidates.map(async asset => {
    const row = asset.data();
    if (!row || row.uid !== uid || row.scope !== 'post' || row.targetId !== intent || row.postId != null || row.storyId != null) {
      throw new ApiError(422, 'media-unavailable');
    }
    const { bytes: result, size } = await readValidatedObject(asset.id);
    if (!matchesAsset(result, { bytes: row.bytes, sha256: row.sha256 })) throw new ApiError(422, 'media-format');
    // Keep validated bytes only for a public album, and only until the
    // caller knows which post (if any) committed. A transaction may retry.
    const identity = { bytes: row.bytes as number, sha256: row.sha256 as string };
    return { ref: asset.ref, identity, size, file: publicAlbum ? result : undefined };
  }));
}

export async function attachedMediaMetadata(db: Firestore, mediaId: string, postId: string, reader?: import('./page-reader.ts').PageReader) {
  const ref = db.doc(`beta2Media/${mediaId}`);
  const row = (await (reader ? reader.get(ref) : ref.get())).data();
  if (row?.postId !== postId || row.retiring || row.removedAt) throw new ApiError(404, 'unavailable');
  if (row.editorialFile === true) {
    if (!isEditorial(row.uid) || typeof row.editionKey !== 'string' || !row.editionKey) throw new ApiError(404, 'unavailable');
    return { bytes: row.bytes, sha256: row.sha256, edition: { key: row.editionKey, uid: row.uid } };
  }
  return { bytes: row.bytes, sha256: row.sha256 };
}

// The original 12 MiB budget fits many more typical 50–120 KiB photos than
// a fixed count of twelve. Both optional derivatives stay <=75% each.
// Never store a reader,
// an authorization decision or an HTTP response. A fresh, authorized post and
// a live attachment with the same digest are prerequisites even on a hit.
type Transfer<T> = { ready: boolean; file: Promise<T> };
type Variant = Transfer<Buffer<ArrayBuffer> | undefined>;
type PublicFile = Transfer<{
  bytes: Buffer<ArrayBuffer>; size?: { width: number; height: number }; variant?: Variant; tile?: Variant;
}> & {
  postId: string; edition?: string; digest: string; size: number; expires: number; preview?: Variant; tile?: Variant;
};
const publicFiles = new WeakMap<Firestore, Map<string, PublicFile>>();

// Do not start or join I/O here. A completed public file can be matched
// against live metadata in the final read-only transaction of a batch.
// Returning the closure alone never authorizes access.
export async function preparedPublicFile(db: Firestore, mediaId: string, postId: string,feed=false) {
  const entry = publicFiles.get(db)?.get(mediaId);
  if (!entry?.ready || entry.postId !== postId || entry.expires <= Date.now()) return;
  const {bytes,size,variant}=await entry.file;
  if(feed && bytes.length>=feedMinimum && (!size || needsResize(size))){
    entry.preview??=variant;
    if(!entry.preview && await reserveTile()){
      if(entry.preview)releaseEncoder();
      else entry.preview=trackPreview(feedVersion(bytes,true));
    }
  }
  const preview=feed ? await entry.preview?.file : undefined;
  return (identity: Awaited<ReturnType<typeof attachedMediaMetadata>>) => {
    const edition = identity.edition && identity.edition.uid + ':' + identity.edition.key;
    if (entry.edition !== edition || entry.digest !== identity.sha256 || entry.size !== identity.bytes ||
        entry.expires <= Date.now() || publicFiles.get(db)?.get(mediaId) !== entry) return;
    return {bytes,preview};
  };
}

// Curated archive rows are Firestore documents, not member objects. A
// recently listed, exact public address may schedule this one local read.
// Treat the result as untrusted until a later transaction proves the live
// parent, visitor and metadata. Never use these paths to open external storage.
export async function archiveCandidate(db:Firestore,mediaId:string,postId:string,owner:string,feed=false) {
  if(!isEditorial(owner))return;
  const doc=(await db.doc('beta2EditorialFiles/'+mediaId).get()).data();
  if(!doc || doc.uid!==owner || doc.postId!==postId || typeof doc.editionKey!=='string' ||
     !doc.editionKey || !Buffer.isBuffer(doc.file) || doc.file.length>600*1024)return;
  const bytes=Buffer.from(doc.file);
  if(!matchesAsset(bytes,{bytes:bytes.length,sha256:doc.sha256}))return;
  const decoded=await validateImage(bytes,feed?'strip-cover':false);
  if(!decoded)return;
  const preview=feed?await decoded.variant?.file:undefined;
  return (identity:Awaited<ReturnType<typeof attachedMediaMetadata>>)=>{
    if(identity.edition?.uid!==owner || identity.edition.key!==doc.editionKey ||
       identity.bytes!==bytes.length || identity.sha256!==doc.sha256)return;
    // Publish only a verified file. Never wait for another download after
    // the final snapshot, even if a different request filled the same slot.
    reusePublicFile(db,mediaId,postId,identity,()=>Promise.resolve({bytes,...decoded}));
    return {bytes,preview};
  };
}

export function forgetPublicAlbum(store:Firestore, postId:string) {
  const files = publicFiles.get(store);
  if (files) for (const [id, entry] of files) if (entry.postId===postId) files.delete(id);
}

function expirePublicFiles(files: Map<string, PublicFile>) {
  const now = Date.now();
  for (const [id, entry] of files) if (entry.expires <= now) files.delete(id);
}

// Share a bounded encoding budget across the feed and story strip.
let encoding = 0;

// An opening grid usually requests two or three rows together. Keep two
// encoders, queue at most the rest of those rows, and fall back to normal
// validation for overflow. Waiting jobs have no decoded buffers.
const tileMinimum = 32 * 1024;
const waitingTiles: Array<(ok:boolean)=>void> = [];
function reserveTile() {
  if (encoding < 2) { encoding++; return true; }
  if (waitingTiles.length >= 7) return false;
  return new Promise<boolean>(resolve=>waitingTiles.push(resolve));
}
function releaseEncoder() {
  const next = waitingTiles.shift();
  if (next) next(true);
  else encoding--;
}
function fitTile(image:Sharp) {
  const width=process.env.TRIPMATE_DISC_RERANK==='on'?360:480;
  return image.resize({width,height:width*4/3,fit:'inside',withoutEnlargement:true});
}
function encodeTile(image:Sharp, originalSize:number) {
  return encodeFeed(image,originalSize,process.env.TRIPMATE_DISC_RERANK==='on'?74:82,2);
}

// Keep one encoder available for a leading post even during a burst of
// portraits. Queue at most one visible strip, never cache members' images.
let portraitTail = Promise.resolve();
let portraits = 0;
async function encodePortrait(image:Sharp, originalSize:number) {
  if (portraits >= 8) return;
  const previous = portraitTail;
  let release!: () => void;
  portraitTail = new Promise<void>(resolve => { release = resolve });
  portraits++;
  await previous;
  try {
    if (encoding >= 2) return;
    encoding++;
    try {
      const small = await image.resize({ width: 240, height: 240, fit: 'cover', withoutEnlargement: true })
        .webp({ quality: 82, effort: 2 }).toBuffer();
      return small.length <= originalSize * .75 ? small : undefined;
    } catch {
      return;
    } finally {
      releaseEncoder();
    }
  } finally {
    portraits--;
    release();
  }
}

// Public metadata, ranking and account reads do not need the native codec.
async function imageDecoder(bytes: Buffer) {
  const {default: sharp} = await import('sharp');
  return sharp(bytes, { limitInputPixels: 1600 * 1600, failOn: 'warning' });
}

function needsResize(size: { width: number; height: number }) {
  return size.width > feedWidth || size.height > feedHeight;
}

// Only a currently authorized public file can produce this smaller representation.
// Keep it in the original's digest-scoped slot.
function fitFeed(image: Sharp) {
  return image.resize({ width: feedWidth, height: feedHeight, fit: 'inside', withoutEnlargement: true });
}

async function encodeFeed(image: Sharp, originalSize: number, quality=77, effort=1) {
  const small = await image.webp({ quality, effort }).toBuffer();
  return small.length <= originalSize * .75 ? small : undefined;
}

async function encodePreview(image:Sharp,originalSize:number,cover:boolean){
  if(cover && detailCover(originalSize)){
    // libwebp's text preset preserves high-contrast edges. Use the resized
    // original, never a previously encoded preview. Keep the same byte cap.
    try{
      const small=await image.clone().webp({preset:'text',quality:78,effort:4}).toBuffer();
      if(small.length<=originalSize*.75)return small;
    }catch{/* Use the standard encoder if this preset is unavailable. */}
  }
  return encodeFeed(image,originalSize);
}

async function feedVersion(bytes: Buffer,cover:boolean) {
  const image = await imageDecoder(bytes);
  if (needsResize(await image.metadata())) return encodePreview(fitFeed(image),bytes.length,cover);
}

// The caller reserves one encoder before decoding. A missing derivative
// falls back to the verified original without caching the raw pixels.
function trackPreview(work: Variant['file']): Variant {
  const variant = { ready: false, file: work.catch(() => undefined) };
  void variant.file.then(() => {
    releaseEncoder();
    variant.ready = true;
  });
  return variant;
}

export async function readAttachedMedia(db: Firestore, mediaId: string, postId: string,
  reader?: import('./page-reader.ts').PageReader, allowReuse = false, compact: boolean|'tile'|'cover'|'strip-cover' = false,
  previewSignal?:AbortSignal) {
  const row = await attachedMediaMetadata(db, mediaId, postId, reader);
  // Licensed files in the editorial archive are separate from metadata so
  // scrolling the feed never downloads the original images speculatively.
  const read = async () => {
    if (!row.edition) return readValidatedObject(mediaId, row, allowReuse && compact, previewSignal);
    const doc = (await db.doc('beta2EditorialFiles/' + mediaId).get()).data();
    if (!doc || doc.uid !== row.edition.uid || doc.editionKey !== row.edition.key || doc.postId !== postId ||
        doc.sha256 !== row.sha256 || !Buffer.isBuffer(doc.file) || doc.file.length > maxBytes) {
      throw new ApiError(404, 'unavailable');
    }
    const bytes = doc.file.buffer instanceof ArrayBuffer
      ? Buffer.from(doc.file.buffer, doc.file.byteOffset, doc.file.byteLength) : Buffer.from(doc.file);
    return decodeValidatedObject(bytes, row, allowReuse && compact, previewSignal);
  };
  const fileStart = performance.now();
  if (!allowReuse) return { bytes: (await read()).bytes, waited: true, fileStart, preview: undefined };
  const entry = reusePublicFile(db, mediaId, postId, row, read);
  // Capture before awaiting. Every reader joining a pending download must
  // recheck its own access, even if another reader started the transfer.
  const waited = !entry.ready;
  const { bytes, variant: prepared, tile, size } = await entry.file;
  // Never occupy an encoder on behalf of a finished or cancelled request.
  // A still-active joiner can request its own preview from the same entry.
  if(previewSignal?.aborted)return {bytes,waited,fileStart,preview:undefined};
  if (compact==='tile') {
    // Same digest, TTL, authorization and encoder semaphore as the larger feed preview.
    if (tile) entry.tile=tile;
    if (!entry.tile && bytes.length>=tileMinimum && encoding<2) {
      encoding++;
      entry.tile=trackPreview(imageDecoder(bytes).then(image=>encodeTile(fitTile(image),bytes.length)));
    }
    const variant=entry.tile;
    const recheck=waited || Boolean(variant && !variant.ready);
    return {bytes,waited:recheck,fileStart,preview:variant && await variant.file};
  }
  if (!compact || bytes.length < feedMinimum || (size && !needsResize(size))) {
    return { bytes, waited, fileStart, preview: undefined };
  }
  if (prepared) entry.preview = prepared;
  if (!entry.preview && encoding < 2) {
    encoding++;
    entry.preview = trackPreview(feedVersion(bytes,compact==='cover'||compact==='strip-cover'));
  }
  const version = entry.preview;
  const recheck = waited || Boolean(version && !version.ready);
  return { bytes, waited: recheck, fileStart, preview: version && await version.file };
}

export function rememberPublishedAlbum(db: Firestore, postId: string, assets: Awaited<ReturnType<typeof mediaForPost>>, prepareCover=false) {
  for (const asset of assets) {
    const {ref,file,identity,size}=asset;
    if (!file) continue;
    const entry=reusePublicFile(db, ref.id, postId, identity, () => Promise.resolve({ bytes: file, size }));
    // Only the first validated attachment of a committed public photo.
    // Do not fetch it again or queue up encodes behind active readers.
    if (!prepareCover || asset!==assets[0] || file.length<feedMinimum || !needsResize(size) ||
        encoding>=2 || entry.preview || process.env.TRIPMATE_LEAD_PHOTO==='off') continue;
    const slot=regionalPreview(postId,ref.id,identity);
    if (!slot?.prepare) continue;
    encoding++;
    entry.preview=trackPreview(feedVersion(file,true));
    slot.prepare(entry.preview.file);
  }
}

function reusePublicFile(db: Firestore, mediaId: string, postId: string,
  row: { bytes: number; sha256: string; edition?: { key: string; uid: string } }, read: () => PublicFile['file']) {
  const edition = row.edition && row.edition.uid + ':' + row.edition.key;
  let files = publicFiles.get(db);
  if (!files) {
    files = new Map<string, PublicFile>();
    publicFiles.set(db, files);
  }
  const now = Date.now();
  const prior = files.get(mediaId);
  if (prior && prior.expires > now && prior.postId === postId && prior.edition === edition &&
      prior.digest === row.sha256 && prior.size === row.bytes) {
    // LRU reorder never extends the hard expiry.
    files.delete(mediaId);
    files.set(mediaId, prior);
    return prior;
  }

  const ttl = 6 * 60_000;
  const file = read();
  const entry: PublicFile = { ready: false, postId, edition, digest: row.sha256, size: row.bytes, expires: now + ttl, file };
  files.delete(mediaId);
  files.set(mediaId, entry);
  let size = 0;
  for (const cached of files.values()) size += cached.size;
  while (files.size > 128 || size > 12*maxBytes) {
    const oldest = files.keys().next().value;
    if (oldest===undefined) break;
    size -= files.get(oldest)!.size;
    files.delete(oldest);
  }
  const forget = () => {
    if (files.get(mediaId) === entry) files.delete(mediaId);
  };
  setTimeout(expirePublicFiles, ttl, files).unref();
  void file.then(() => { entry.ready = true; }, forget);
  return entry;
}

// Only the server can decide that a slot is no longer referenced. A lost
// storage response leaves a retryable tombstone rather than reusing a URL.
export async function retireMedia(store: Firestore, mediaId: string, uid: string, postId?: string) {
  const ref = store.doc(`beta2Media/${mediaId}`);
  const needed = await store.runTransaction(async tx => {
    const row = (await tx.get(ref)).data();
    if (!row || row.uid !== uid || (postId && row.postId !== postId)) throw new ApiError(404, 'unavailable');
    if (row.storyId) {
      const story = (await tx.get(store.doc(`beta2Stories/${row.storyId}`))).data();
      if (!story || story.uid !== uid || story.photoId !== mediaId || (!story.withdrawn && (story.archive===true || !(story.expiresAt <= Date.now())))) throw new ApiError(409, 'media-slot-in-use');
    }
    if (row.memoryId || row.bookingId) throw new ApiError(409, 'media-slot-in-use');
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
  publicFiles.get(store)?.delete(mediaId);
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
    if (input.scope === 'booking' && !preparationEnabled()) throw new ApiError(404, 'unavailable');
    const rootId = input.scope === 'booking' ? writeKey(uid, 'booking:'+input.targetId+':'+input.bookingIntent) : writeKey(input.scope === 'trip' ? input.targetId : uid, `${input.scope}:${input.targetId}:${input.index}`);
    const root = store.doc(`beta2Media/${rootId}`);
    const now = new Date();
    const quotaRef = store.doc(`beta2Accounts/${uid}/mediaQuota/${now.toISOString().slice(0, 10)}`);
    const { id, retry } = await store.runTransaction(async tx => {
      if (input.scope === 'trip' || input.scope === 'booking') {
        const role = await resolveTripAccess(store, tx, uid, input.targetId);
        if (!role || !tripPermissions.contribute(role.role) || (input.scope==='booking' && role.trip.state!=='OPEN')) throw new ApiError(404, 'unavailable');
      }
      // The first upload keeps its legacy ID. Its tombstone is also
      // the stable slot index, pointing directly to the latest object.
      // A late signed PUT or cleanup can only touch its own object key.
      const first = (await tx.get(root)).data();
      let ref = root;
      let slot = first;
      if (input.scope === 'trip' && first?.currentTripMedia) {
        const key = first.currentTripMedia;
        if (typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key) || !first.removedAt || !first.retiring) {
          throw new ApiError(409, 'media-slot-in-use');
        }
        ref = store.doc('beta2Media/' + key);
        slot = (await tx.get(ref)).data();
        if (!slot) throw new ApiError(409, 'media-slot-in-use');
      }
      if (slot) {
        if (slot.scope !== input.scope || slot.targetId !== input.targetId || slot.index !== input.index ||
            slot.postId || slot.storyId || slot.memoryId || slot.bookingId) throw new ApiError(409, 'media-slot-in-use');
        if (input.scope === 'trip' && slot.retiring && slot.removedAt) {
          // Never replace a pending or failed removal. Competing writers
          // must both verify this root and current slot in the transaction.
          ref = store.doc('beta2Media/' + randomBytes(16).toString('hex'));
        } else {
          if (slot.uid !== uid || slot.bytes !== input.bytes || slot.sha256 !== input.sha256 ||
              slot.retiring || slot.removedAt) throw new ApiError(409, 'media-slot-in-use');
          tx.update(ref, { lastIntentAt: now.getTime() });
          return { id: ref.id, retry: true };
        }
      }
      const count = (await tx.get(quotaRef)).data()?.count ?? 0;
      if (count >= 60) {
        throw new ApiError(429, 'media-daily-limit', { retryAfterSeconds: 86400 - Math.floor((now.getTime() % 86400000) / 1000) });
      }
      tx.set(quotaRef, { count: FieldValue.increment(1) }, { merge: true });
      if (ref !== root) tx.update(root, { currentTripMedia: ref.id });
      tx.create(ref, { ...input, uid, createdAt: now.getTime() });
      return { id: ref.id, retry: false };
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
