import { afterEach, expect, it, vi } from 'vitest';
import { postSlotId, uploadPostPhotos } from './media';
import { api } from './api';
import { preparePhoto } from './photoCodec';

vi.mock('./session', () => ({ useSession: { getState: () => ({ generation: 3 }) } }));
vi.mock('./api', () => ({ api: vi.fn() }));
vi.mock('./photoCodec', () => ({ preparePhoto: vi.fn(), webp: vi.fn() }));

const files = Array.from({ length: 5 }, (_, i) => new File([String(i)], i + '.jpg'));
function batch() {
  const releases: ((err?: Error) => void)[] = [];
  vi.mocked(preparePhoto).mockImplementation(async file => file);
  vi.mocked(api).mockImplementation(async (_, options) => {
    const { index } = options!.body as { index: number };
    await new Promise<void>((resolve, reject) => {
      releases[index] = err => err ? reject(err) : resolve();
    });
    return { id: 'id-' + index, uploadUrl: null };
  });
  const progress = vi.fn();
  const result = uploadPostPhotos(files, 'test-operation', 3, progress);
  return { releases, progress, result };
}
afterEach(() => { vi.resetAllMocks(); vi.unstubAllGlobals(); });

it('caps uploads at three and publishes in selection order', async () => {
  const { releases, progress, result } = batch();
  await vi.waitFor(() => expect(releases).toHaveLength(3));
  expect(preparePhoto).toHaveBeenCalledTimes(3);
  releases[2]();
  await vi.waitFor(() => expect(releases).toHaveLength(4));
  releases[0]();
  await vi.waitFor(() => expect(releases).toHaveLength(5));
  for (const index of [4, 3, 1]) releases[index]();
  expect(await result).toEqual(['id-0', 'id-1', 'id-2', 'id-3', 'id-4']);
  expect(progress.mock.calls.flat()).toEqual([1, 2, 3, 4, 5]);
});

it('halts queued work on failure and waits for active slots before enabling retry', async () => {
  const { releases, progress, result } = batch();
  const settled = vi.fn();
  const caught = result.catch(error => { settled(); return error; });
  await vi.waitFor(() => expect(releases).toHaveLength(3));
  const failure = new Error('network');
  releases[1](failure);
  releases[2]();
  await vi.waitFor(() => expect(progress).toHaveBeenCalledOnce());
  expect(settled).not.toHaveBeenCalled();
  releases[0]();
  expect(await caught).toBe(failure);
  expect(api).toHaveBeenCalledTimes(3);
});

it('prefetches tickets while only three PUTs can occupy the uplink', async () => {
  const finish: (() => void)[] = [];
  const put = vi.fn(() => new Promise(resolve => finish.push(() => resolve({ok:true}))));
  vi.stubGlobal('fetch',put);
  vi.mocked(preparePhoto).mockImplementation(async file => file);
  vi.mocked(api).mockImplementation(async (_, options) => {
    const { index } = options!.body as { index:number };
    return { id:'id-'+index, uploadUrl:'https://example.test/'+index };
  });
  const result = uploadPostPhotos(files,'test-operation',3,vi.fn());
  await vi.waitFor(() => expect(api).toHaveBeenCalledTimes(5));
  expect(put).toHaveBeenCalledTimes(3);
  finish[1]();
  await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(4));
  finish[2]();
  await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(5));
  for (const idx of [3,4,0]) finish[idx]();
  expect(await result).toEqual(files.map((_,i) => 'id-'+i));
});

it('rechecks the same slot after a lost PUT response without resending stored bytes', async () => {
  vi.mocked(preparePhoto).mockImplementation(async file => file);
  vi.mocked(api).mockResolvedValueOnce({id:'a',uploadUrl:'https://example.test/a'})
    .mockResolvedValueOnce({id:'a',uploadUrl:null});
  const put = vi.fn().mockRejectedValue(new TypeError('connection lost'));
  vi.stubGlobal('fetch',put);
  const done = vi.fn();
  expect(await uploadPostPhotos([files[0]],'key',3,done)).toEqual(['a']);
  expect(vi.mocked(api).mock.calls[1]).toEqual(vi.mocked(api).mock.calls[0]);
  expect(put).toHaveBeenCalledOnce();
  expect(done).toHaveBeenCalledExactlyOnceWith(1);
});

it('keeps confirmed positions across a partial retry and leaves failed tickets open', async () => {
  const confirmed = new Map([[1,'id-1'],[3,'id-3']]);
  vi.mocked(preparePhoto).mockImplementation(async file => file);
  vi.mocked(api).mockImplementation(async (_, options) => {
    const { index } = options!.body as { index:number };
    return { id:'id-'+index, uploadUrl:index === 2 ? 'https://example.test/2' : null };
  });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ok:false,status:400}).mockResolvedValueOnce({ok:true}));
  const progress = vi.fn();
  const attempt = () => uploadPostPhotos(files,'same-key',3,progress,undefined,undefined,confirmed);
  await expect(attempt()).rejects.toThrow();
  expect(confirmed.has(2)).toBe(false);
  const left = files.filter((_,i) => !confirmed.has(i));
  expect(left).toContain(files[2]);
  vi.mocked(preparePhoto).mockClear();
  expect(await attempt()).toEqual(files.map((_,i) => 'id-'+i));
  expect(vi.mocked(preparePhoto).mock.calls.flat()).toEqual(left);
  expect(progress.mock.calls.flat()).toEqual([3,4,5]);
});

it('recovers only the matching actor, operation and index for post cleanup',async()=>{
  const expected='f7b891ef38b08810490c570a592ab7d7';
  expect(await postSlotId('local','0123456789abcdefghij',2)).toBe(expected);
  expect(await postSlotId('other','0123456789abcdefghij',2)).not.toBe(expected);
  expect(await postSlotId('local','0123456789abcdefghik',2)).not.toBe(expected);
  expect(await postSlotId('local','0123456789abcdefghij',1)).not.toBe(expected);
});
