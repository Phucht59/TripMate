import {describe,it,expect} from 'vitest';
import {recapEdit} from '@tripmate/api-contract/journey';
import {directMeters,measuredSegments} from '../src/recap.ts';
import {guideBand} from '../src/trip-sharing.ts';

describe('F09 recap',()=>{
  it('requires a complete chain of check-ins and counts repeated visits separately',()=>{
    expect(directMeters([])).toBeNull();
    expect(directMeters([[10,106]])).toBeNull();
    expect(directMeters([[10,106],null,[11,106]])).toBeNull();
    expect(directMeters([[10,106],[10,106]])).toBe(0);
    expect(directMeters([[0,0],[0,1],[0,0]])).toBe(222390);
    expect(directMeters([[0,179.5],[0,-179.5]])).toBe(111195);
  });
  it('reports partial distance without drawing a line across a missing pin',()=>{
    expect(measuredSegments([[0,0],[0,1],null,[0,2],[0,3]])).toEqual({known:2,missing:2,meters:222390});
  });
  it('excludes zero, malformed or out-of-range totals and rounds into the preview band',()=>{
    for(const total of [undefined,-1,0,1.2,1_000_000_001])expect(guideBand(total)).toBeUndefined();
    expect(guideBand(500000)).toEqual({currency:'VND',min:0,max:500000});
    expect(guideBand(500001)).toEqual({currency:'VND',min:500000,max:1000000});
  });
  it('accepts only selected favorites, unique references and permitted fields',()=>{
    const photo={id:'photo-1',version:'v1'};
    const edit={moment:'',places:['da-lat'],favorite:'da-lat',photos:[photo],showVisits:true,showDistance:false};
    expect(recapEdit.safeParse(edit).success).toBe(true);
    for(const patch of [{favorite:'other'},{places:['da-lat','da-lat']},{amount:125000},
      {photos:[photo,{...photo,version:'v2'}]},{photos:[{...photo,mediaId:'private'}]}]){
      expect(recapEdit.safeParse({...edit,...patch}).success).toBe(false);
    }
  });
});
