import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {placeEvidence} from '@tripmate/api-contract/social';
import {publicPlace,revisedPlace,type Atlas} from '../src/admin/atlas.ts';
import {catalog} from '../src/catalog.ts';
import {detailSchema,placeDetail} from '../src/place-detail.ts';

const id='vn-bao-tang-quang-ninh';
const base=catalog.get(id)!;
const date='2026-12-27';
const tomorrow='2026-12-28';
const now=Date.parse(tomorrow+'T16:05:00+07:00');
const hours='10:00 – 16:00';

beforeEach(()=>{
  vi.stubEnv('VITE_TRIPMATE_COMPANION','on');
  vi.stubEnv('TRIPMATE_ENV','test');
  vi.stubEnv('VERCEL',undefined);
  vi.stubEnv('GCLOUD_PROJECT','demo-tripmate-foundation');
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST','127.0.0.1:19829');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST','127.0.0.1:19830');
});
afterEach(()=>{vi.unstubAllEnvs();});

// Pure edit path. There is no database, transaction or staff session.
async function publish(atlas:Atlas,reference='INTERNAL-A',checkedAt=date,value=hours){
  const expectedRevision=atlas.get(id)?.revision??0;
  const edit=await revisedPlace(Object.create(null),Object.create(null),atlas,id,
    {expectedRevision,source:{reference,checkedAt},fact:{field:'hours',value}},now);
  atlas.set(id,edit);
  return detailSchema.parse(placeDetail(publicPlace(atlas,id,now)));
}

it('C15 compares two fresh publications, hides both schedules and keeps the ticket source',async()=>{
  const atlas:Atlas=new Map();
  const response=await publish(atlas);
  expect(response.hours).toBeNull();
  const evidence=placeEvidence.parse(response.evidence);
  expect(evidence.hours).toEqual({disputed:true,checkedAt:null,sources:[
    {kind:'catalog',link:base.visitorSource,checkedAt:date},{kind:'editorial',checkedAt:date},
  ]});
  expect(evidence.admission).toEqual({link:base.visitorSource,checkedAt:date});
  expect(response.admission).toBe(base.admission);
  expect(JSON.stringify(response)).not.toMatch(/INTERNAL-|confirmedHours|reference"/);
  atlas.set('ha-long',{revision:1,facts:{},canonical:id});
  expect(publicPlace(atlas,'ha-long',now).evidence).toEqual(evidence);
  expect(publicPlace(atlas,'ha-long',now).hours).toBeNull();
});

it('C15 resolves only after a subsequent independent check agrees, then rechecks future changes',async()=>{
  const atlas:Atlas=new Map();
  await publish(atlas);
  const confirmed=await publish(atlas,'INTERNAL-B',tomorrow,'10:00-16:00');
  expect(confirmed.evidence?.hours).toEqual({editorial:true,checkedAt:tomorrow});
  expect(confirmed.hours).toBe('10:00-16:00');
  expect(JSON.stringify(confirmed)).not.toMatch(/INTERNAL-|confirmedHours|reference"/);
  const changed=await publish(atlas,'INTERNAL-C',tomorrow,'09:20–16:30');
  expect(changed.hours).toBeNull();
  expect(changed.evidence?.hours.disputed).toBe(true);
});

it.each([['INTERNAL-A',tomorrow,hours],['INTERNAL-B',date,hours],['INTERNAL-B',tomorrow,'11:00-18:00']])(
  'C15 does not treat %s on %s with hours %s as an independent resolution',async(reference,stamp,value)=>{
    const atlas:Atlas=new Map();
    await publish(atlas);
    const unconfirmed=await publish(atlas,reference,stamp,value);
    expect(unconfirmed.hours).toBeNull();
    expect(unconfirmed.evidence?.hours.disputed).toBe(true);
  });

it('C15 ignores formatting differences, future checks and expired publications',async()=>{
  const atlas:Atlas=new Map();
  const same=await publish(atlas,'INTERNAL-A',date,base.hours!.replaceAll('–',' - '));
  expect(same.evidence?.hours.disputed).toBeUndefined();
  await publish(atlas,'INTERNAL-B',tomorrow);
  const expiry=Date.parse(date+'T00:00:00+07:00')+180*86400000;
  expect(publicPlace(atlas,id,expiry).evidence.hours.disputed).toBe(true);
  expect(publicPlace(atlas,id,expiry+1).evidence.hours.disputed).toBeUndefined();
  expect(publicPlace(atlas,id,Date.parse(date+'T12:00:00+07:00')).evidence.hours.disputed).toBeUndefined();
});

it.each([['VITE_TRIPMATE_COMPANION','off'],['VERCEL','1'],['GCLOUD_PROJECT','unrelated'],['TRIPMATE_ENV','production']])(
  'C15 leaves legacy presentation intact when %s is %s',async(key,value)=>{
    vi.stubEnv(key,value);
    const published=await publish(new Map());
    expect(published.hours).toBe(hours);
    expect(published.evidence?.hours).toEqual({editorial:true,checkedAt:date});
  });
