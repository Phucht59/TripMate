import {expect,it} from 'vitest';
import {readOutlook} from './outlook';

const now=Date.UTC(2026,11,28,4);
const place='da-lat',date='2026-12-28';
const sample={placeId:place,date,issuedAt:now-90000,expiresAt:now+90000,rainPercent:58};

it('accepts only one current sample for the chosen date and stop',()=>{
  const result=readOutlook([sample,{...sample,date:'2026-12-27'},{...sample,placeId:'ha-long'}],place,date,now);
  expect(result).toEqual({state:'valid',rainPercent:58,issuedAt:now-90000,expiresAt:now+90000});
});
it('shows an expired issue time without reusing its probability',()=>{
  expect(readOutlook([sample],place,date,sample.expiresAt)).toEqual({state:'expired',issuedAt:sample.issuedAt});
  expect(readOutlook([{...sample,expiresAt:now},sample],place,date,now).state).toBe('valid');
});
it('does not pick the most alarming bulletin when sources disagree',()=>{
  expect(readOutlook([sample,{...sample,rainPercent:99}],place,date,now)).toEqual({state:'conflict'});
});
it('ignores invalid, future, overlong and unrelated bulletins',()=>{
  expect(readOutlook([null,{},'rain',{...sample,issuedAt:now+1},{...sample,rainPercent:101},
    {...sample,issuedAt:now-90000000},{...sample,expiresAt:sample.issuedAt},
    {...sample,issuedAt:Infinity},{...sample,placeId:'different'}],place,date,now)).toEqual({state:'missing'});
});
