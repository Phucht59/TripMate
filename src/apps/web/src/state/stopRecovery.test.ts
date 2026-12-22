import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { restoreStops, stopKey, storeStops, type PendingStops } from './stopRecovery';

const key = stopKey('trip', { name: 'Bến thuyền' });
const createdAt = Date.now();
const pending: PendingStops = {
  [key]: { tripId: 'trip', createdAt, body: {
    operationId: '0123456789abcdefghij', action: 'save-stop', stopId: 's1', baseRevision: 4,
    fields: { title: 'Bến thuyền', location: 'Bến thuyền', placeId: null, dayIndex: 2,
      time: '09:30', date: null, sharedNote: '' }, privateNote: '',
  } },
};
let data: string | null;
beforeEach(() => {
  data = null;
  vi.stubGlobal('sessionStorage', {
    getItem: () => data,
    setItem: (_: string, value: string) => { data = value; },
    removeItem: () => { data = null; },
  });
  vi.useFakeTimers();
  vi.setSystemTime(createdAt);
  storeStops('reader', pending);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('restores the exact manual stop and distinguishes catalog and trip keys', () => {
  expect(restoreStops('reader')).toEqual(pending);
  expect(stopKey('trip', { id:'qa', name:'Bến thuyền' })).not.toBe(key);
  expect(stopKey('other', { name:'Bến thuyền' })).not.toBe(key);
});

it.each(['other', null])('clears tab data for actor %s', actor => {
  expect(restoreStops(actor)).toEqual({});
  expect(restoreStops('reader')).toEqual({});
  expect(data).toBeNull();
});

it('drops expired, malformed and unrelated operations', () => {
  vi.setSystemTime(createdAt + 86400000);
  expect(restoreStops('reader')).toEqual({});
  expect(data).toBeNull();
  data = '{';
  expect(restoreStops('reader')).toEqual({});
  data = JSON.stringify({actor:'reader',rows:[{tripId:'trip',createdAt:Date.now(),body:{
    action:'remove-stop',stopId:'s1',operationId:'0123456789abcdefghij',baseRevision:4,
  }}]});
  expect(restoreStops('reader')).toEqual({});
});

it('never retries another pin with the same name and restores each exact operation after reload',()=>{
  const pins:PendingStops={};
  for(const [i,lat] of [11.941,11.961].entries()){
    const point:[number,number]=[lat,108.443];
    const id=stopKey('trip',{name:'Bến thuyền',coordinates:point});
    expect(id).not.toBe(key);
    pins[id]={tripId:'trip',createdAt,body:{operationId:'0123456789abcdefghi'+i,action:'suggest',
      location:'Bến thuyền',coordinates:point,baseRevision:1}};
  }
  expect(Object.keys(pins)).toHaveLength(2);
  storeStops('reader',pins);
  expect(restoreStops('reader')).toEqual(pins);
});
