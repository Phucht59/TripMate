import {afterEach,expect,it,vi} from 'vitest';
import {randomBytes} from 'node:crypto';
import {issueDisplay,readDisplay,issueBoundary,readBoundary} from '../src/disc/tickets.ts';
import {reviewer} from '../src/disc/admin.ts';
import {digest} from '../src/digest.ts';
import {live} from '../src/disc/outbox.ts';
import {discoveryDisplay} from '@tripmate/api-contract/social';

afterEach(()=>vi.unstubAllEnvs());

it('keeps display attribution transient and bound to the viewer and surface across workers',()=>{
  vi.stubEnv('TRIPMATE_DISC_TICKETS',randomBytes(32).toString('hex'));
  const now=Date.now();
  const info={uid:'one',entry:{id:'bai-sao',kind:'place' as const},version:0,profileVersion:2,at:now,rank:0,surface:'home',session:'trip'};
  const token=issueDisplay(info);
  expect(discoveryDisplay.parse(token)).toBe(token);
  expect(readDisplay('one',token,now+1200)).toEqual(info);
  expect(readDisplay('two',token,now+1200)).toBeUndefined();
  expect(readDisplay('one',token,now+900001)).toBeUndefined();
  expect(readDisplay('one',token,now+999)).toBeUndefined();
  const cursor=issueBoundary('search','u','post_'+'1'.repeat(46),now);
  expect(cursor.length).toBeLessThanOrEqual(128);
  expect(readBoundary('search','u',cursor,now)).toBe('post_'+'1'.repeat(46));
  expect(readBoundary('admin','u',cursor,now)).toBeNull();
  expect(readBoundary('search','v',cursor,now)).toBeNull();
  expect(readBoundary('search','u',cursor,now+300000)).toBeNull();
});

it('pins the production reviewer to one immutable UID and never honors the demo operator',()=>{
  for(const [key,value] of Object.entries({TRIPMATE_DISC_TICKETS:randomBytes(32).toString('hex'),
    TRIPMATE_ENV:'production',VERCEL_ENV:'production',TRIPMATE_FIREBASE_PROJECT:'tripmate-518b6',TRIPMATE_MEDIA_BUCKET:'tripmate-private',
    TRIPMATE_DISC_READ:'on',TRIPMATE_DISC:'on',TRIPMATE_DISC_OPERATOR:'beta2-demo-ux4'}))vi.stubEnv(key,value);
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST',undefined);
  vi.stubEnv('FIRESTORE_EMULATOR_HOST',undefined);
  vi.stubEnv('TRIPMATE_DISC_REVIEWER',undefined);
  expect(live()).toBe(true);
  expect(reviewer('beta2-demo-ux4')).toBe(false);
  expect(reviewer('operator')).toBe(false);
  vi.stubEnv('TRIPMATE_DISC_REVIEWER',digest(['discovery-admin','tripmate-518b6','operator']));
  expect(reviewer('operator')).toBe(true);
  expect(reviewer('another-member')).toBe(false);
  vi.stubEnv('VERCEL_ENV','preview');
  expect(live()).toBe(false);
  expect(reviewer('operator')).toBe(false);
});
