import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDocFromServer, runTransaction } from 'firebase/firestore';
import { checkPublishingEnvironment } from '../publish-b09.mjs';
import { maxImageBytes, MediaRejected, prepareImage } from './images.mjs';
import { assetPattern, readImage, renditionMime, storeImage } from './storage.mjs';
import { localVideoTools, maxVideoBytes, prepareVideo } from './videos.mjs';

const projectId = 'demo-tripmate-foundation';
const firestore = `http://127.0.0.1:8080/v1/projects/${projectId}/databases/(default)/documents/`;
const authLookup = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:lookup?key=demo-key';
const profileId = /^[a-z0-9][a-z0-9-]{0,47}$/;
const uidPattern = /^[A-Za-z0-9_-]{1,128}$/;
const mediaLifetime = 6 * 60 * 60 * 1000;

class RequestRejected extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

async function userDocument(path, token) {
  const response = await fetch(firestore + path, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(5000),
    redirect: 'error',
  });
  if (!response.ok) {
    if ([401, 403, 404].includes(response.status)) throw new RequestRejected(403, 'access-unavailable');
    throw new RequestRejected(503, 'authority-unavailable');
  }
  return (await response.json()).fields ?? {};
}

async function authenticate(request) {
  const match = /^Bearer ([a-zA-Z0-9_.-]{80,4096})$/.exec(request.headers.authorization ?? '');
  if (!match) throw new RequestRejected(401, 'sign-in-required');
  const token = match[1];
  const response = await fetch(authLookup, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: token }),
    signal: AbortSignal.timeout(5000),
    redirect: 'error',
  });
  if (!response.ok) throw new RequestRejected(401, 'sign-in-required');
  const { users } = await response.json();
  const uid = users?.[0]?.localId;
  if (typeof uid !== 'string' || !uidPattern.test(uid)) throw new RequestRejected(401, 'sign-in-required');
  const row = await userDocument(`members/${uid}`, token);
  if (row.enabled?.booleanValue !== true) throw new RequestRejected(403, 'access-unavailable');
  const profile = row.profileId?.stringValue;
  if (!profileId.test(profile ?? '')) throw new RequestRejected(403, 'access-unavailable');
  return { uid, token };
}

async function requestBody(request, maxBytes, kind) {
  const declared = Number(request.headers['content-length']);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new RequestRejected(413, `${kind}-size`);
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw new RequestRejected(413, `${kind}-size`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, bytes);
}

function metadataRef(db, uid, id) {
  return doc(db, 'users', uid, 'v5Media', id);
}

async function upload(db, uid, request, scope, videoTools) {
  if (!/^[a-f0-9]{32}$/.test(scope ?? '')) throw new RequestRejected(400, 'invalid-upload-scope');
  const contentType = request.headers['content-type']?.split(';', 1)[0].toLowerCase();
  const video = contentType?.startsWith('video/');
  if (video && !videoTools) throw new RequestRejected(503, 'video-unavailable');
  const prepared = video
    ? await prepareVideo(await requestBody(request, maxVideoBytes, 'video'), contentType, videoTools)
    : await prepareImage(await requestBody(request, maxImageBytes, 'image'),
      contentType === 'application/octet-stream' ? undefined : contentType);
  // A draft owns its rendition lifecycle independently of other drafts by the same user.
  prepared.id = createHash('sha256').update(scope).update(prepared.id).digest('hex');
  const { id, width, height, display, thumb } = prepared;
  const record = metadataRef(db, uid, id);
  const reserved = await runTransaction(db, async transaction => {
    const current = (await transaction.get(record)).data();
    if (current?.status === 'ready' || current?.status === 'published') return current;
    if (current?.status === 'deleting') throw new RequestRejected(409, 'media-cleanup-pending');
    const row = {
      schema: 1,
      status: 'uploading',
      ...(video ? {kind: 'video'} : {}),
      width,
      height,
      displayBytes: display.length,
      thumbBytes: thumb.length,
      expiresAt: Date.now() + mediaLifetime,
    };
    transaction.set(record, row);
    return row;
  });
  if (reserved.status === 'uploading') {
    await storeImage(uid, prepared);
    await runTransaction(db, async transaction => {
      const current = (await transaction.get(record)).data();
      if (current?.status === 'ready' || current?.status === 'published') return;
      if (current?.status !== 'uploading') throw new RequestRejected(409, 'media-cleanup-pending');
      transaction.update(record, { status: 'ready' });
    });
  }
  return { id, width, height, displayBytes: display.length, thumbBytes: thumb.length,
    ...(video ? {kind: 'video'} : {}) };
}

async function readPublished(db, token, post, id, variant) {
  const pointer = await userDocument(`posts/${post}`, token);
  const version = pointer.version?.stringValue;
  if (!/^v[1-9][0-9]{0,5}$/.test(version ?? '')) throw new RequestRejected(404, 'media-unavailable');
  const body = await userDocument(`posts/${post}/versions/${version}`, token);
  const media = body.media?.arrayValue?.values ?? [];
  if (!media.some(item => item.mapValue?.fields?.id?.stringValue === id)) {
    throw new RequestRejected(404, 'media-unavailable');
  }
  const owner = (await getDocFromServer(doc(db, 'socialOwners', post))).data()?.uid;
  if (!uidPattern.test(owner ?? '')) throw new RequestRejected(404, 'media-unavailable');
  const row = (await getDocFromServer(metadataRef(db, owner, id))).data();
  if (row?.status !== 'published' || row.postId !== post) {
    throw new RequestRejected(404, 'media-unavailable');
  }
  return { bytes: await readImage(owner, id, variant, row.kind), type: renditionMime(variant, row.kind) };
}

function send(response, status, body, type = 'application/json; charset=utf-8') {
  response.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  }).end(Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

export async function startGateway({ port = 7416, webPort = 7415 } = {}) {
  checkPublishingEnvironment();
  if (process.env.FIREBASE_STORAGE_EMULATOR_HOST !== '127.0.0.1:9199') {
    throw new Error('Start the local Afterglow Storage emulator first');
  }
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080 } });
  const origin = `http://127.0.0.1:${webPort}`;
  const videoTools = localVideoTools();
  const hits = new Map();
  let uploads = 0;
  const server = createServer(async (request, response) => {
    if (request.headers.host !== `127.0.0.1:${port}` || request.headers.origin !== origin) {
      send(response, 403, { code: 'preview-origin-required' });
      return;
    }
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
    if (request.method === 'OPTIONS') {
      response.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      }).end();
      return;
    }
    try {
      const url = new URL(request.url, origin);
      const { uid, token } = await authenticate(request);
      await env.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        if (request.method === 'POST' && url.pathname === '/v5/media/drafts') {
          const now = Date.now();
          for (const [key, times] of hits) {
            if (times.at(-1) < now - 60_000) hits.delete(key);
          }
          const recent = (hits.get(uid) ?? []).filter(time => time > now - 60_000);
          if (uploads >= 2 || recent.length >= 8) throw new RequestRejected(429, 'retry-later');
          hits.set(uid, [...recent, now]);
          uploads++;
          try {
            send(response, 200, await upload(db, uid, request, url.searchParams.get('scope'), videoTools));
          } finally {
            uploads--;
          }
          return;
        }
        if (request.method === 'GET') {
          const draft = /^\/v5\/media\/drafts\/([a-f0-9]{64})\/(thumb|display)$/.exec(url.pathname);
          const post = /^\/v5\/media\/posts\/(story-[a-z0-9]{20})\/([a-f0-9]{64})\/(thumb|display)$/.exec(url.pathname);
          if (draft && assetPattern.test(draft[1])) {
            const row = (await getDocFromServer(metadataRef(db, uid, draft[1]))).data();
            if (!row || (row.status !== 'published' && (row.status !== 'ready' || row.expiresAt <= Date.now()))) {
              throw new RequestRejected(404, 'media-unavailable');
            }
            send(response, 200, await readImage(uid, draft[1], draft[2], row.kind), renditionMime(draft[2], row.kind));
            return;
          }
          if (post) {
            const image = await readPublished(db, token, post[1], post[2], post[3]);
            send(response, 200, image.bytes, image.type);
            return;
          }
        }
        throw new RequestRejected(404, 'media-unavailable');
      });
    } catch (error) {
      if (response.writableEnded || response.destroyed) return;
      if (error instanceof RequestRejected) send(response, error.status, { code: error.code });
      else if (error instanceof MediaRejected) send(response, 422, { code: error.code });
      else send(response, 503, { code: 'media-service-unavailable' });
    }
  });
  server.requestTimeout = 18_000;
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  server.once('close', () => void env.cleanup());
  return server;
}
