import {randomBytes} from 'node:crypto';
import {afterEach,expect,it,vi} from 'vitest';
import {previewSlot,regionalPreview} from '../src/regional-preview.ts';

afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs()});

function fixture(){
  const key=randomBytes(32);
  const source={bytes:600000,sha256:'b'.repeat(64)};
  const image=randomBytes(122542);
  const get=vi.fn<(id:string)=>Promise<unknown>>().mockResolvedValue(null);
  const set=vi.fn<(id:string,data:string,options:{ttl:number})=>Promise<void>>().mockResolvedValue(undefined);
  const runtime={getCache:()=>({get,set}),waitUntil:vi.fn()};
  const slot=()=>previewSlot(runtime,key,'prod','post-a','photo-a',source)!;
  const cold=async()=>{
    vi.resetModules();
    return (await import('../src/regional-preview.ts')).previewSlot;
  };
  return {key,source,image,get,set,runtime,slot,cold};
}

it('returns exactly the same bytes on another instance without storing identifiers or plaintext',async()=>{
  const {image,get,set,slot,cold,runtime,key,source}=fixture();
  const page=slot();
  expect(await page.read()).toBeUndefined();
  page.save(image);
  page.save(image);
  expect(set).toHaveBeenCalledTimes(1);
  expect(runtime.waitUntil).toHaveBeenCalledTimes(1);
  const [id,data,options]=set.mock.calls[0];
  expect(id).toMatch(/^[a-f0-9]{64}$/);
  expect(options.ttl).toBe(360);
  expect(Buffer.from(data,'base64').includes(image.subarray(0,30))).toBe(false);
  expect(await slot().read()).toEqual(image);
  expect(get).toHaveBeenCalledTimes(1);
  get.mockResolvedValue(data);
  const other=await cold();
  expect((await other(runtime,key,'prod','post-a','photo-a',source)!.read())?.equals(image)).toBe(true);
  expect(await other(runtime,key,'prod','post-b','photo-a',source)!.read()).toBeUndefined();
  expect(await other(runtime,key,'prod','post-a','photo-b',source)!.read()).toBeUndefined();
  expect(await other(runtime,key,'other','post-a','photo-a',source)!.read()).toBeUndefined();
  expect(await other(runtime,key,'prod','post-a','photo-a',{...source,sha256:'f'.repeat(64)})!.read()).toBeUndefined();
  expect(await other(runtime,randomBytes(32),'prod','post-a','photo-a',source)!.read()).toBeUndefined();
  expect(set).toHaveBeenCalledTimes(1);
});

it('rejects corrupted data and expired entries even if the provider keeps them',async()=>{
  vi.useFakeTimers();
  const {image,get,set,slot,cold,runtime,key,source}=fixture();
  const initial=slot();
  await initial.read();
  initial.save(image);
  const data=set.mock.calls[0][1];
  const raw=Buffer.from(data,'base64');
  raw[raw.length-1]^=1;
  const other=await cold();
  get.mockResolvedValue(raw.toString('base64'));
  expect(await other(runtime,key,'prod','post-a','photo-a',source)!.read()).toBeUndefined();
  get.mockResolvedValue(data);
  vi.advanceTimersByTime(359999);
  expect((await slot().read())?.equals(image)).toBe(true);
  vi.advanceTimersByTime(1);
  expect(await slot().read()).toBeUndefined();
  expect(await other(runtime,key,'prod','post-a','photo-a',source)!.read()).toBeUndefined();
});

it('does not delay the storage fallback on errors or a stalled cache',async()=>{
  vi.useFakeTimers();
  const {get,set,image,slot}=fixture();
  get.mockRejectedValueOnce(Error('unavailable'));
  expect(await slot().read()).toBeUndefined();
  get.mockImplementationOnce(()=>new Promise(()=>{}));
  const page=slot(),pending=page.read();
  await vi.advanceTimersByTimeAsync(160);
  expect(await pending).toBeUndefined();
  page.save(image);
  expect(set).not.toHaveBeenCalled();
});

it('skips large copies, invalid metadata, and environments without a production cache key',async()=>{
  const {slot,source,runtime,key,set}=fixture();
  const page=slot();
  await page.read();
  page.save(Buffer.alloc(193*1024));
  expect(set).not.toHaveBeenCalled();
  expect(previewSlot(runtime,key,'prod','post','media',{bytes:40960,sha256:'x'})).toBeUndefined();
  vi.stubEnv('VERCEL_ENV','production');
  vi.stubEnv('TRIPMATE_PREVIEW_KEY',undefined);
  expect(regionalPreview('post','media',source)).toBeUndefined();
  vi.stubEnv('TRIPMATE_PREVIEW_KEY',key.toString('hex'));
  vi.stubEnv('VERCEL_ENV','preview');
  expect(regionalPreview('post','media',source)).toBeUndefined();
});
