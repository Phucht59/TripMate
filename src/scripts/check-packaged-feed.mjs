// Run under the canonical, empty Auth + Firestore emulators after packaging.
// Import the actual deployment entry, including its SDKs, in a fresh process.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { getFirebaseAdmin, usesFirebaseEmulators } from '../services/api/lib/firebase-admin.mjs';
import { firstAlbumAccept, feedPhotoRepresentation, leadFeedRepresentation } from '@tripmate/api-contract/social';

const [target] = process.argv.slice(2);
assert(['stg', 'prod'].includes(target));
assert.equal(process.env.TRIPMATE_RUN_KIND, 'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT, 'demo-tripmate-foundation');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:19829');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:19830');
assert(!process.env.VERCEL && !process.env.TRIPMATE_ENV && usesFirebaseEmulators());
// The REST transport requires cloud credentials. Exercise the SDK's
// emulator transport here and check federated REST on the read-only canary.
process.env.FIRESTORE_PREFER_REST = 'false';
const { auth, db } = getFirebaseAdmin();
assert((await db.collection('beta2Posts').limit(1).get()).empty, 'Use a fresh emulator');
const email = 'reader@example.test';
const password = randomUUID();
const { uid } = await auth.createUser({ email, password, emailVerified: true });
const login = await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo', {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email, password, returnSecureToken: true }),
});
assert.equal(login.status, 200);
const authorization = 'Bearer ' + (await login.json()).idToken;
const source = await readFile('apps/web/public/assets/catalog/dai-noi.webp');
const post = db.doc('beta2Posts/entry');
const seed = db.batch();
seed.create(db.doc('members/' + uid), { enabled: true });
seed.create(db.doc('members/writer'), { enabled: true });
seed.create(db.doc('beta2Accounts/writer'), { handle: 'writer', displayName: 'An' });
seed.create(post, {
  uid: 'writer', body: 'Huế', kind: 'photo', visibility: 'public', createdAt: Date.now(),
  placeIds: [], mediaIds: ['cover'], guideId: null, heartCount: 0,
});
seed.create(db.doc('beta2Media/cover'), {
  uid: 'writer', postId: 'entry', bytes: source.length, sha256: createHash('sha256').update(source).digest('hex'),
});
await seed.commit();
const original = globalThis.fetch;
let downloads = 0;
delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
process.env.TRIPMATE_MEDIA_SUPABASE_URL = 'https://storage.example.test';
process.env.TRIPMATE_MEDIA_SUPABASE_KEY = 'sb_secret_fixture';
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname === '127.0.0.1') return original(input, init);
  assert.equal(url.hostname, 'storage.example.test');
  assert.equal(init.method, 'GET');
  downloads++;
  return new Response(source, { headers: { 'content-type': 'image/webp' } });
};
try {
  const start = performance.now();
  const { createAuthority } = await import('../.local/launch/api-' + target + '/api/index.mjs');
  const bootMs = Math.round(performance.now() - start);
  const origin = 'https://web.example.test';
  const app = createAuthority({ publicBrowsing: true, origins: [origin] });
  const feed = '/v1/community?mode=for-you';
  const photo = '/v1/posts/entry/media/cover';
  const headers = { origin, accept: firstAlbumAccept };
  const read = async (path, init, status) => {
    const response = await app.request(path, init);
    assert.equal(response.status, status, path + ' returned ' + response.status);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    return response;
  };
  await read(feed, { headers: { ...headers, origin: 'https://other.example.test' } }, 403);
  await read(feed, { headers: { ...headers, authorization: 'Bearer invalid' } }, 401);
  assert.equal(downloads, 0);
  const result = await read(feed, { headers }, 200);
  assert.equal(result.headers.get('access-control-allow-origin'), origin);
  assert.equal(result.headers.get('content-type'), leadFeedRepresentation);
  const bytes = Buffer.from(await result.arrayBuffer());
  const line = bytes.indexOf(10);
  const frame = bytes.indexOf(10, line + 1);
  assert(line > 0 && frame > line);
  assert.equal(JSON.parse(bytes.subarray(0, line)).items[0].id, 'entry');
  const image = bytes.subarray(frame + 1);
  assert.match(bytes.toString('ascii', line + 1, frame), new RegExp('^(feed|original) ' + image.length + '$'));
  const separate = await read(photo, { headers: { accept: feedPhotoRepresentation } }, 200);
  assert(image.length > 0 && image.equals(Buffer.from(await separate.arrayBuffer())));
  assert.equal(downloads, 1);
  for (const enabled of [true, true, false]) {
    const res = await read('/v1/posts/entry/heart', {
      method: 'PUT', headers: { authorization, 'content-type': 'application/json' },
      body: JSON.stringify({ enabled }),
    }, 200);
    assert.deepEqual(await res.json(), { hearted: enabled, heartCount: Number(enabled) });
  }
  await post.update({ visibility: 'private' });
  assert.deepEqual((await (await read(feed, { headers }, 200)).json()).items, []);
  await read(photo, {}, 404);
  await read(photo, { headers: { authorization } }, 404);
  await db.doc('members/' + uid).update({ enabled: false });
  await read(feed, { headers: { ...headers, authorization } }, 403);
  assert.equal(downloads, 1);
  console.log({ target, bootMs, routes: app.routes.length, bytes: image.length, downloads });
} finally {
  globalThis.fetch = original;
  await db.terminate();
}
