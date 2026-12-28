import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {offlineGrant} from '../src/trip-access.ts';

beforeEach(()=>{
  vi.stubEnv('TRIPMATE_ENV','production');
  vi.stubEnv('TRIPMATE_FIREBASE_PROJECT','tripmate-518b6');
  vi.stubEnv('VERCEL_ENV','production');
  vi.stubEnv('TRIPMATE_PLANNING','on');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST',undefined);
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST',undefined);
  vi.stubEnv('TRIPMATE_OFFLINE',undefined);
});
afterEach(()=>vi.unstubAllEnvs());
const access={role:'EDITOR' as const,ownerUid:'owner',grantVersion:'23_5',trip:{state:'OPEN',ownerEpoch:1}};
it('binds an offline snapshot to the actor, trip and exact membership generation',()=>{
  const current=offlineGrant(access,'me','trip');
  expect(current).toMatch(/^[0-9a-f]{64}$/);
  expect(offlineGrant({...access,role:'VIEWER'},'me','trip')).toBeUndefined();
  expect(offlineGrant({...access,trip:{state:'CLOSED'}},'me','trip')).toBeUndefined();
  expect(offlineGrant(access,'you','trip')).not.toBe(current);
  expect(offlineGrant(access,'me','another')).not.toBe(current);
  expect(offlineGrant({...access,grantVersion:'25_6'},'me','trip')).not.toBe(current);
  expect(offlineGrant({...access,trip:{...access.trip,ownerEpoch:2}},'me','trip')).not.toBe(current);
});
it.each([
  ['TRIPMATE_OFFLINE','off'],['TRIPMATE_ENV','staging'],['TRIPMATE_PLANNING','off'],
  ['VERCEL_ENV','preview'],['TRIPMATE_FIREBASE_PROJECT','another'],['FIRESTORE_EMULATOR_HOST','127.0.0.1:19830'],
])('does not release offline data with an incompatible %s setting',(key,value)=>{
  vi.stubEnv(key,value);
  expect(offlineGrant(access,'me','trip')).toBeUndefined();
});
