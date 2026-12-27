import {it,expect,describe} from 'vitest';
import {arrangePage,type FeedPost} from '../src/feed-ranking.ts';

const now=Date.UTC(2026,11,22);
function entry(id:string,handle:string,place:string,age=0):FeedPost{
  return {id,author:{handle,displayName:handle},createdAt:now-age*86400000,body:'Đường đi bộ ven hồ',
    mediaIds:[],visibility:'public',kind:'status',canDelete:false,placeIds:[place],trip:null,heartCount:0,hearted:false};
}
const empty=new Set<string>();
describe('R01 page-local ordering',()=>{
  it('preserves input and every ID, varies adjacent authors and gives newcomers a stable page',()=>{
    const items=[entry('a','first','da-lat'),entry('b','first','da-lat'),entry('c','second','hoi-an')];
    const result=arrangePage(items,empty,now);
    expect(result.map(row=>row.id)).toEqual(['a','c','b']);
    expect(items.map(row=>row.id)).toEqual(['a','b','c']);
    expect(items.every(row=>!row.feedHint)).toBe(true);
    expect(arrangePage(items,empty,now)).toEqual(result);
    expect(arrangePage([],empty,now)).toEqual([]);
  });
  it('considers saved catalog references, caps old content and does not promote unknown IDs',()=>{
    const items=[entry('a','first','da-lat'),entry('b','second','hoi-an'),entry('c','third','manual')];
    expect(arrangePage(items,new Set(['hoi-an']),now)[0].feedHint).toBe('saved');
    expect(arrangePage(items,new Set(['manual']),now)[0].id).toBe('a');
    items[1].createdAt-=86400000*60;
    expect(arrangePage(items,new Set(['hoi-an']),now)[0].id).toBe('a');
  });
  it('does not use raw heart counts, private plan, use, check-in or vote signals as public popularity',()=>{
    const first=entry('a','first','da-lat'),second=entry('b','second','hoi-an');
    const expected=arrangePage([first,second],empty,now).map(row=>row.id);
    for(const field of ['planAdds','scheduleUses','checkIns','helpfulVotes','heartCount']){
      const next={...second,[field]:9999};
      expect(arrangePage([first,next],empty,now).map(row=>row.id)).toEqual(expected);
    }
  });
});
it('includes only resolved international tags and authenticated follow signals',()=>{
  const first=entry('first','first','da-lat');
  const city=entry('city','city','world-g1880252');
  city.placeHints=[{id:city.placeIds[0],name:'Singapore',region:'Quốc tế',destination:'Singapore'}];
  expect(arrangePage([first,city],new Set(city.placeIds),now)[0].feedHint).toBe('saved');
  expect(arrangePage([first,city],empty,now,new Set(['city']))[0].feedHint).toBe('following');
  expect(arrangePage([first,city],empty,now)[0].id).toBe('first');
});
