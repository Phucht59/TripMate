import {afterEach,expect,it,vi} from 'vitest';

const {api,session}=vi.hoisted(()=>({api:vi.fn(),session:{generation:4}}));
vi.mock('./api',()=>({api,TripMateError:class extends Error{constructor(readonly status:number,code:string){super(code)}}}));
vi.mock('./session',()=>({useSession:{getState:()=>session}}));
import {savedPhoto,splitPreviews} from './savedPhotos';
import {previewFiles} from './leadPhoto';

afterEach(()=>{api.mockReset();session.generation=4;vi.useRealTimers();vi.unstubAllGlobals()});

it('rejects a malformed, truncated or oversized packet before displaying any bytes',async()=>{
  for(const file of ['[4,1]\nabcd','[2,2]\nabcde','[3]\nabc','[1,-2]\nx','[1,2]','[1.5,1.5]\nabc','[0,614401]\n']){
    await expect(splitPreviews(new Blob([file]),2)).rejects.toThrow();
  }
});

it('keeps original photos separate from denied slots and falls back only for a large file',async()=>{
  vi.useFakeTimers();
  vi.stubGlobal('window',globalThis);
  api.mockResolvedValueOnce(new Blob(['[3,0,-1,4]\nabc1234'])).mockResolvedValueOnce(new Blob(['other']));
  const p=Promise.allSettled([0,1,2,3].map(i=>savedPhoto('/v1/posts/post'+i+'/media/file'+i,4,new AbortController().signal)));
  await vi.advanceTimersByTimeAsync(30);
  const result=await p;
  expect(result[1]).toMatchObject({status:'rejected',reason:{status:404}});
  expect(await Promise.all(result.flatMap(r=>r.status==='fulfilled'?[r.value.text()]:[]))).toEqual(['abc','other','1234']);
  expect(api.mock.calls.map(c=>c[0])).toEqual(['/v1/saved/previews','/v1/posts/post2/media/file2']);
});

it('marks only opted-in feed derivatives, leaving full originals eligible for detail handoff',async()=>{
  const body=new Blob(['[-3,4,0,-1]\nabcdefg']);
  await expect(splitPreviews(body,4)).rejects.toThrow();
  const files=await splitPreviews(body,4,[true,false,true,false]);
  expect(files[2]).toBeNull();
  expect(files[3]).toBe('single');
  expect(previewFiles.has(files[0] as Blob)).toBe(true);
  expect(previewFiles.has(files[1] as Blob)).toBe(false);
  expect(await (files[0] as Blob).text()).toBe('abc');
  expect(await (files[1] as Blob).text()).toBe('defg');
  await expect(splitPreviews(new Blob(['[-614401]\n']),1,[true])).rejects.toThrow();
});

it('groups a seven-photo tail without an extra singleton or reordering',async()=>{
  vi.useFakeTimers();
  vi.stubGlobal('window',globalThis);
  api.mockResolvedValueOnce(new Blob(['[1,1,1,1,1]\nabcde'])).mockResolvedValueOnce(new Blob(['[1,1]\nfg']));
  const files=Promise.all(Array.from({length:7},(_,i)=>savedPhoto('/v1/posts/p'+i+'/media/f'+i,4,new AbortController().signal)));
  await vi.advanceTimersByTimeAsync(30);
  expect(api.mock.calls.map(c=>c[1].body.items.length)).toEqual([5,2]);
  expect((await Promise.all((await files).map(file=>file.text()))).join('')).toBe('abcdefg');
});

it('does not forward an old user’s photos after a session change',async()=>{
  vi.useFakeTimers();
  vi.stubGlobal('window',globalThis);
  const p=Promise.allSettled([0,1].map(i=>savedPhoto('/v1/posts/post'+i+'/media/file'+i,4,new AbortController().signal)));
  session.generation=5;
  await vi.advanceTimersByTimeAsync(30);
  expect(api).not.toHaveBeenCalled();
  for(const r of await p)expect(r).toMatchObject({status:'rejected',reason:{name:'AbortError'}});
});
