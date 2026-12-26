import {expect,it} from 'vitest';
import {rainShelter} from './rainShelter';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';

const origin:CatalogPlace={id:'lake',category:'Thiên nhiên',name:'Hồ',destination:'Đà Lạt',region:'',photo:'',coordinates:[11.94,108.44]};
const nearby:CatalogPlace={...origin,id:'cafe',category:'Cà phê',name:'Góc phố',coordinates:[11.941,108.44]};
const museum:CatalogPlace={...origin,id:'museum',category:'Văn hóa',name:'Bảo tàng thành phố',coordinates:[11.95,108.44]};
it('suggests an existing nearby indoor candidate, not an arbitrary cultural site',()=>{
  const places=[origin,museum,nearby];
  expect(rainShelter(places,{placeId:'lake'})).toBe(nearby);
  expect(rainShelter(places,{placeId:'cafe'})).toBe(museum);
  expect(rainShelter([origin,museum],{placeId:null,coordinates:[11.94,108.44]})).toBe(museum);
  expect(rainShelter([origin,{...museum,name:'Sân vận động'}],{placeId:'lake'})).toBeUndefined();
});
it('does not claim proximity from missing pins, distant or differently located options',()=>{
  expect(rainShelter([nearby],{placeId:'absent'})).toBeUndefined();
  expect(rainShelter([origin,{...nearby,coordinates:[0,0]}],{placeId:'lake'})).toBeUndefined();
  expect(rainShelter([origin,{...nearby,coordinates:[12.1,108.44]}],{placeId:'lake'})).toBeUndefined();
  expect(rainShelter([origin,{...nearby,destination:'Hội An'}],{placeId:'lake'})).toBeUndefined();
});
