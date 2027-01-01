import {beforeEach,describe,expect,it,vi} from 'vitest';
import {readBookmark} from './bookmarkQueue';
import {api,TripMateError} from './api';

vi.mock('./api',()=>({
  api:vi.fn(),
  TripMateError:class extends Error {constructor(public status:number){super();}},
}));

const request=vi.mocked(api);
const marker=(i:number,generation=1)=>readBookmark('/v1/saved/place/ex-'+i,generation,true);
const pair=()=>[marker(1),marker(2)];
describe('discovery bookmarks',()=>{
  beforeEach(()=>{request.mockReset();});

  it('keeps the item order and never sends more than 30 choices',async()=>{
    request.mockResolvedValueOnce({values:Array.from({length:30},(_,i)=>i%2===0)}).mockResolvedValueOnce(null);
    const results=await Promise.all(Array.from({length:31},(_,i)=>marker(i)));
    expect(results).toEqual(Array.from({length:31},(_,i)=>i<30&&i%2===0));
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenCalledWith('/v1/saved/place/ex-30',{generation:1,bookmarkOnly:true});
    expect(request).toHaveBeenCalledWith('/v1/saved/markers',{generation:1,method:'POST',body:{
      items:Array.from({length:30},(_,i)=>({kind:'place',id:'ex-'+i})),
    }});
  });

  it('separates account generations, aborts stale reads and never caches results',async()=>{
    const abort=new DOMException('Account changed','AbortError');
    request.mockRejectedValueOnce(abort).mockResolvedValueOnce({values:[false,true]}).mockResolvedValueOnce({values:[true,false]});
    const result=await Promise.allSettled([...pair(),marker(1,2),marker(2,2)]);
    expect(result).toEqual([{status:'rejected',reason:abort},{status:'rejected',reason:abort},
      {status:'fulfilled',value:false},{status:'fulfilled',value:true}]);
    expect(await Promise.all([marker(1,2),marker(2,2)])).toEqual([true,false]);
    expect(request.mock.calls.map(c=>c[1]?.generation)).toEqual([1,2,2]);
  });

  it.each([404,405])('uses the single endpoint only on missing route %i',async status=>{
    request.mockRejectedValueOnce(Object.assign(Object.create(TripMateError.prototype),{status})).mockResolvedValueOnce({id:'ex-1'}).mockResolvedValueOnce(null);
    expect(await Promise.all(pair())).toEqual([true,false]);
    expect(request.mock.calls.map(c=>c[0])).toEqual(['/v1/saved/markers','/v1/saved/place/ex-1','/v1/saved/place/ex-2']);
  });

  it.each([401,403,422,503])('never fans out a denial or service error %i',async status=>{
    const error=Object.assign(Object.create(TripMateError.prototype),{status});
    request.mockRejectedValueOnce(error);
    expect(await Promise.allSettled(pair())).toEqual(Array(2).fill({status:'rejected',reason:error}));
    expect(request).toHaveBeenCalledTimes(1);
  });

  it.each([{values:[false]},{values:[0,true]},{}])('rejects the entire malformed response %j',async response=>{
    request.mockResolvedValueOnce(response);
    const results=await Promise.allSettled(pair());
    expect(results.map(r=>r.status)).toEqual(['rejected','rejected']);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('preserves direct reads outside discovery',async()=>{
    request.mockResolvedValue(null);
    await Promise.all([readBookmark('/v1/saved/post/feed',1,false),readBookmark('/v1/saved/place/ho%20tay',1,true)]);
    expect(request.mock.calls.every(c=>c[1]?.bookmarkOnly)).toBe(true);
    expect(request).toHaveBeenCalledTimes(2);
  });
});
