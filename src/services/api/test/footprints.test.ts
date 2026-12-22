import {describe,expect,it} from 'vitest';
import {mapChange,footprintVisit} from '@tripmate/api-contract/journey';

describe('F10 map projection',()=>{
  const intent={operationId:'abcdefghijklmnopqrst',expected:'initial'};
  it('keeps authorization data and album content out of visit rows',()=>{
    const row={id:'day1',version:'current',day:'2026-02-01',placeId:null,hidden:false,tripKey:'opaque'};
    expect(footprintVisit.parse({...row,tripId:'sensitive',stopId:'booking',visitedAt:1,note:'private',mediaIds:['asset']})).toEqual(row);
  });
  it('forbids direct visits, targeting someone else or attaching private content',()=>{
    const list={...intent,action:'list',placeId:'da-lat',enabled:true,list:'want'};
    expect(mapChange.safeParse(list).success).toBe(true);
    for(const patch of [{uid:'test'},{list:'visited'},{placeId:'../private'},{audience:'public'},{note:'secret'}]){
      expect(mapChange.safeParse({...list,...patch}).success).toBe(false);
    }
    expect(mapChange.safeParse({...intent,action:'edit',id:'test',day:'2026-02-29',placeId:'da-lat'}).success).toBe(false);
  });
});
