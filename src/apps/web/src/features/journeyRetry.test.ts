import { afterEach, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import {betaWindow,viewedPlaces} from '@/lib/betaEvents';
import { applyTrip, type TripMutation } from './journey';

const state = vi.hoisted(() => ({
  generation: 1, verified: true, user: { getIdToken: async () => 'local' },
}));
vi.mock('@/lib/session', () => ({ useSession: { getState: () => state } }));

const input: TripMutation = {
  action: 'suggest', operationId: '12345678901234567890', baseRevision: 2, location: 'Điểm hẹn',
};
const missing = () => Response.json({ code: 'unavailable', requestId: crypto.randomUUID() }, { status: 404 });
const confirmed = { status: 'confirmed', operationId: input.operationId, revision: 3 };

afterEach(() => { vi.unstubAllGlobals(); });

it.each(['lookup', 'retry'])('drops a late error body after an account change during %s', async mode => {
  const response = missing();
  const read = response.json.bind(response);
  vi.spyOn(response, 'json').mockImplementation(async () => {
    const body = await read();
    state.generation++;
    return body;
  });
  const fetch = vi.fn().mockResolvedValueOnce(response).mockResolvedValueOnce(Response.json(confirmed));
  vi.stubGlobal('fetch', fetch);
  const result = mode === 'lookup' ? api('/v1/operations/' + input.operationId) : applyTrip('demo', input, true);
  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('sends the original intent once after a missing receipt in the same session', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(missing()).mockResolvedValueOnce(Response.json(confirmed));
  vi.stubGlobal('fetch', fetch);
  await expect(applyTrip('demo', input, true)).resolves.toEqual(confirmed);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][0]).toBe('/v1/trips/demo/apply');
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual(input);
});

it('does not resend a confirmed intent', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(confirmed));
  vi.stubGlobal('fetch', fetch);
  await expect(applyTrip('demo', input, true)).resolves.toEqual(confirmed);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('attributes only a confirmed new scheduled visit, never an edit or a prior receipt', async () => {
  const fields={title:'Huế',placeId:'hue',dayIndex:1,date:null,time:null,sharedNote:''};
  const stop:TripMutation={action:'save-stop',operationId:input.operationId,baseRevision:2,stopId:'stop',fields,privateNote:'private'};
  const fetch=vi.fn()
    .mockResolvedValueOnce(Response.json(confirmed))
    .mockResolvedValueOnce(Response.json(confirmed))
    .mockResolvedValueOnce(Response.json({...confirmed,status:'pending'}))
    .mockResolvedValueOnce(Response.json(confirmed));
  vi.stubGlobal('fetch',fetch);
  const signal=vi.fn();
  const trial=betaWindow(signal);
  try{
    viewedPlaces(['hue']);
    await applyTrip('demo',stop,false,{...fields,id:'stop'});
    await applyTrip('demo',stop,true);
    await applyTrip('demo',stop);
    expect(signal.mock.calls).toEqual([['community','view']]);
    await applyTrip('demo',stop);
    expect(signal.mock.calls).toEqual([['community','view'],['community','plan']]);
  }finally{trial.close()}
});
