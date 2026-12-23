import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { usesFirebaseEmulators } from '../services/api/lib/firebase-admin.mjs';

assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT === 'demo-tripmate-foundation',
  'The demo media adapter requires the local TripMate emulators.');
process.env.TRIPMATE_TEAM_IDEAS ??= 'on';
process.env.TRIPMATE_MEMBER_PRECONDITIONS ??= 'on';
process.env.TRIPMATE_MANUAL_AGENDA ??= 'on';
process.env.TRIPMATE_OFFLINE ??= 'on';
process.env.TRIPMATE_RANKED_FEED ??= 'on';
process.env.TRIPMATE_PLACE_OFFERS ??= 'on';
process.env.TRIPMATE_QUESTION_PLACES ??= 'on';
process.env.TRIPMATE_PROFILE_MAP ??= 'on';
process.env.TRIPMATE_GROUP_ALBUM ??= 'on';
process.env.TRIPMATE_GUIDE_REMIX ??= 'on';
process.env.TRIPMATE_GROUP_ROUNDS ??= 'on';
process.env.TRIPMATE_TWO_PARTY_FINANCE ??= 'on';
await import('../services/api/stage-vercel-workers.mjs');

const photo = await readFile(new URL('../apps/web/public/assets/catalog/hoi-an-evening.webp', import.meta.url));
const dayPhoto = await readFile(new URL('../apps/web/public/assets/catalog/hoi-an.webp', import.meta.url));
const origin = 'https://tripmate-demo-media.invalid';
const fetchRemote = globalThis.fetch;
process.env.TRIPMATE_MEDIA_SUPABASE_URL = origin;
process.env.TRIPMATE_MEDIA_SUPABASE_KEY = 'emulator-only';
process.env.TRIPMATE_MEDIA_BUCKET = 'tripmate-private';
globalThis.fetch = (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== origin) return fetchRemote(input, options);
  if (url.pathname==='/storage/v1/object/authenticated/tripmate-private/m2-hoi-an-day.webp'){
    return Promise.resolve(new Response(dayPhoto,{headers:{'content-type':'image/webp','content-length':String(dayPhoto.length)}}));
  }
  if (!['demo-hoi-an-photo','m1-story-photo'].some(id=>url.pathname==='/storage/v1/object/authenticated/tripmate-private/'+id+'.webp')) {
    return Promise.resolve(new Response(null, { status: 404 }));
  }
  return Promise.resolve(new Response(photo, { headers: {
    'content-type': 'image/webp', 'content-length': String(photo.length),
  } }));
};
if(process.env.TRIPMATE_DEMO_VISIT_AT){
  // Only the emulator's check-in clock changes. Auth, grant expiry and
  // transaction timing still use the real clock.
  const fixed = Date.parse(process.env.TRIPMATE_DEMO_VISIT_AT);
  assert(Number.isFinite(fixed));
  const {createRequire}=await import('node:module');
  const {serve}=createRequire(new URL('../services/api/server.ts',import.meta.url))('@hono/node-server');
  const {createAuthority}=await import('../services/api/index.ts');
  const app=createAuthority({visitClock:()=>fixed});
  serve({fetch:app.fetch,hostname:'127.0.0.1',port:Number(process.env.PORT ?? 8787)});
} else await import('../services/api/server.ts');
