import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {companionEnabled} from '../src/companion.ts';
import {standaloneTasksEnabled} from '../src/team-tasks.ts';
import {allowClockChoice} from '../src/trip-write.ts';
import {groupAlbum,guideRemix,placeOffers,questionPlaces} from '../src/trip-access.ts';

beforeEach(()=>{
  for(const [key,value] of Object.entries({
    VERCEL:'1',VERCEL_ENV:'production',TRIPMATE_ENV:'production',TRIPMATE_COMPANION:'on',
    TRIPMATE_PLANNING:'on',TRIPMATE_FIREBASE_PROJECT:'tripmate-518b6',TRIPMATE_MEDIA_BUCKET:'tripmate-private',
    GCLOUD_PROJECT:'tripmate-518b6',GOOGLE_CLOUD_PROJECT:'tripmate-518b6',
    FIREBASE_AUTH_EMULATOR_HOST:'',FIRESTORE_EMULATOR_HOST:'',FUNCTIONS_EMULATOR:'',
    VITE_TRIPMATE_COMPANION:'off',
  }))vi.stubEnv(key,value);
});
afterEach(()=>vi.unstubAllEnvs());

it('enables the hosted release independently of the browser flag and keeps unrelated previews closed',()=>{
  expect(companionEnabled()).toBe(true);
  expect(standaloneTasksEnabled()).toBe(true);
  expect(allowClockChoice()).toBe(true);
  expect([groupAlbum(),guideRemix(),placeOffers(),questionPlaces()]).toEqual([false,false,false,false]);
});

it.each([
  ['TRIPMATE_PLANNING','off'],['TRIPMATE_COMPANION','off'],['VERCEL_ENV','preview'],['VERCEL',''],
  ['TRIPMATE_ENV','staging'],['TRIPMATE_FIREBASE_PROJECT','other'],['TRIPMATE_MEDIA_BUCKET','tripmate-staging'],
  ['GCLOUD_PROJECT','demo-tripmate-foundation'],['GOOGLE_CLOUD_PROJECT','demo-test'],
  ['FIRESTORE_EMULATOR_HOST','127.0.0.1:19830'],['FIREBASE_AUTH_EMULATOR_HOST','127.0.0.1:19829'],
])('denies mixed deployments and rollback when %s changes',(name,value)=>{
  vi.stubEnv('VITE_TRIPMATE_COMPANION','on');
  vi.stubEnv(name,value);
  expect(companionEnabled()).toBe(false);
  expect(standaloneTasksEnabled()).toBe(false);
  expect(allowClockChoice()).toBe(false);
});
