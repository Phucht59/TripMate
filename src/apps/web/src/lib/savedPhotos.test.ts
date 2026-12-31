import {afterEach,expect,it,vi} from 'vitest';

const {api,session}=vi.hoisted(()=>({api:vi.fn(),session:{generation:4}}));
vi.mock('./api',()=>({api,TripMateError:class extends Error{constructor(readonly status:number,code:string){super(code)}}}));
vi.mock('./session',()=>({useSession:{getState:()=>session}}));
import {savedPhoto,splitPreviews} from './savedPhotos';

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

it('does not forward an old user’s photos after a session change',async()=>{
  vi.useFakeTimers();
  vi.stubGlobal('window',globalThis);
  const p=Promise.allSettled([0,1].map(i=>savedPhoto('/v1/posts/post'+i+'/media/file'+i,4,new AbortController().signal)));
  session.generation=5;
  await vi.advanceTimersByTimeAsync(30);
  expect(api).not.toHaveBeenCalled();
  for(const r of await p)expect(r).toMatchObject({status:'rejected',reason:{name:'AbortError'}});
});
