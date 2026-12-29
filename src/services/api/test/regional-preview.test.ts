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

it('does not reuse a cover across encoder versions, including rollback',async()=>{
  const {slot,get,image}=fixture();
  vi.stubEnv('TRIPMATE_DETAIL_COVER','off');
  const original=slot();
  await original.read();
  original.save(image);
  vi.stubEnv('TRIPMATE_DETAIL_COVER','on');
  expect(await slot().read()).toBeUndefined();
  expect(get.mock.calls[0][0]).not.toBe(get.mock.calls[1][0]);
  vi.stubEnv('TRIPMATE_DETAIL_COVER','off');
  expect(await slot().read()).toEqual(image);
});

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
  expect(options.ttl).toBe(3600);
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
  // Expiring the local entry must cause a regional lookup, not an
  // origin read. The last hit never extends the authenticated cutoff.
  get.mockClear();
  expect((await slot().read())?.equals(image)).toBe(true);
  expect(get).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(3600000-360000-1);
  expect((await other(runtime,key,'prod','post-a','photo-a',source)!.read())?.equals(image)).toBe(true);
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

it('accepts a late definite miss before the origin returns, only once across racing requests',async()=>{
  vi.useFakeTimers();
  const {image,get,set,slot}=fixture();
  get.mockImplementation(()=>new Promise(resolve=>setTimeout(()=>resolve(null),210)));
  const first=slot(),second=slot();
  const pending=Promise.all([first.read(),second.read()]);
  await vi.advanceTimersByTimeAsync(160);
  expect(await pending).toEqual([undefined,undefined]);
  expect(set).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(50);
  first.save(image);
  second.save(image);
  expect(set).toHaveBeenCalledTimes(1);
});

it.each(['late hit','origin first','corrupt','cancel','disabled','expired','cache error'])(
  'does not extend storage or preview lifetime on a slow lookup (%s)',async mode=>{
    vi.useFakeTimers();
    const {image,get,set,slot,cold,runtime,key,source}=fixture();
    if(mode==='disabled')vi.stubEnv('TRIPMATE_FAST_COVER','off');
    const writer=slot();
    await writer.read();
    writer.save(image);
    const raw=Buffer.from(set.mock.calls[0][1],'base64');
    if(mode==='corrupt')raw[raw.length-1]^=1;
    if(mode==='expired')vi.advanceTimersByTime(3600000-200);
    const other=await cold();
    const request=other(runtime,key,'prod','post-a','photo-a',source)!;
    get.mockImplementationOnce(()=>new Promise((resolve,reject)=>setTimeout(()=>{
      if(mode==='cache error')reject(Error('unavailable'));
      else resolve(raw.toString('base64'));
    },210)));
    const stop=new AbortController();
    const start=vi.fn(()=>new Promise<void>(resolve=>setTimeout(resolve,mode==='origin first'?12:950)));
    const began=Date.now();
    let readyAt:number|undefined;
    const result=request.read({start,signal:stop.signal}).then(value=>{
      readyAt=Date.now()-began;
      return value;
    });
    await vi.advanceTimersByTimeAsync(159);
    expect(start).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(start).toHaveBeenCalledTimes(mode==='disabled'?0:1);
    if(mode==='cancel')stop.abort();
    await vi.advanceTimersByTimeAsync(50);
    expect(readyAt).toBe(mode==='disabled'?160:mode==='origin first'?172:210);
    if(mode==='late hit')expect((await result)?.equals(image)).toBe(true);
    else expect(await result).toBeUndefined();
    expect(set).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledTimes(2);
    if(mode==='cancel' || mode==='origin first'){
      // The discarded reply must not populate the local buffer.
      get.mockResolvedValue(null);
      expect(await other(runtime,key,'prod','post-a','photo-a',source)!.read()).toBeUndefined();
      expect(get).toHaveBeenCalledTimes(3);
    }
  });

it('prepares asynchronously without waiting for a reader and keeps the old six-minute switch',async()=>{
  const {image,runtime,slot,set}=fixture();
  let finish!:(value:Buffer)=>void;
  slot().prepare!(new Promise(resolve=>{finish=resolve}));
  expect(set).not.toHaveBeenCalled();
  finish(image);
  await runtime.waitUntil.mock.calls[0][0];
  expect(set).toHaveBeenCalledTimes(1);
  expect((await slot().read())?.equals(image)).toBe(true);
  vi.stubEnv('TRIPMATE_FAST_COVER','off');
  const old=fixture(),entry=old.slot();
  expect(entry.prepare).toBeUndefined();
  await entry.read();
  entry.save(old.image);
  expect(old.set.mock.calls[0][2].ttl).toBe(360);
});
