import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { restoreCreation, saveCreation, type Creation } from './createRecovery';

const request: Creation = {
  createdAt: 1800000000000, body: {
    operationId:'1234567890abcdefghij', title:'Miền Trung', destination:'Hội An', timezone:'Asia/Ho_Chi_Minh',
    startDate:null, endDate:null, savedPlaceIds:['hoi-an','thien-mu'],
    savedSchedule:[{placeId:'hoi-an',day:1},{placeId:'thien-mu',day:2}],
  },
};
let data: string | null;
beforeEach(() => {
  data = null;
  vi.useFakeTimers();
  vi.setSystemTime(request.createdAt);
  vi.stubGlobal('sessionStorage', {
    getItem: () => data,
    setItem: (_: string, value: string) => { data = value; },
    removeItem: () => { data = null; },
  });
  saveCreation('reader', request);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
it('retains ordered selections and schedule, then forgets a confirmed request', () => {
  expect(restoreCreation('reader')).toEqual(request);
  saveCreation('reader', null);
  expect(restoreCreation('reader')).toBeNull();
});
it('restores the invitation step without including a recipient or changing the API payload', () => {
  saveCreation('reader', { ...request, inviteAfter: true });
  const restored = restoreCreation('reader');
  expect(restored?.inviteAfter).toBe(true);
  expect(restored?.body).toEqual(request.body);
  saveCreation('reader', { ...request, inviteAfter: true, handle:'unknown' } as Creation);
  expect(restoreCreation('reader')).toBeNull();
});
it.each([null,'other'])('purges a previous account on switch to %s', user => {
  expect(restoreCreation(user)).toBeNull();
  expect(restoreCreation('reader')).toBeNull();
});
it('drops invalid dates, mismatched stops and expired drafts', () => {
  for (const patch of [{startDate:'bad-date'}, {savedPlaceIds:['hoi-an']}]) {
    saveCreation('reader', { ...request, body:{ ...request.body, ...patch } });
    expect(restoreCreation('reader')).toBeNull();
  }
  saveCreation('reader', request);
  vi.setSystemTime(request.createdAt + 86400000);
  expect(restoreCreation('reader')).toBeNull();
});
