import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { usesFirebaseEmulators } from '../services/api/lib/firebase-admin.mjs';

assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT === 'demo-tripmate-foundation',
  'The demo media adapter requires the local TripMate emulators.');
await import('../services/api/stage-vercel-workers.mjs');

const photo = await readFile(new URL('../apps/web/public/assets/catalog/hoi-an-evening.webp', import.meta.url));
const origin = 'https://tripmate-demo-media.invalid';
const fetchRemote = globalThis.fetch;
process.env.TRIPMATE_MEDIA_SUPABASE_URL = origin;
process.env.TRIPMATE_MEDIA_SUPABASE_KEY = 'emulator-only';
process.env.TRIPMATE_MEDIA_BUCKET = 'tripmate-private';
globalThis.fetch = (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== origin) return fetchRemote(input, options);
  if (url.pathname !== '/storage/v1/object/authenticated/tripmate-private/demo-hoi-an-photo.webp') {
    return Promise.resolve(new Response(null, { status: 404 }));
  }
  return Promise.resolve(new Response(photo, { headers: {
    'content-type': 'image/webp', 'content-length': String(photo.length),
  } }));
};
await import('../services/api/server.ts');
