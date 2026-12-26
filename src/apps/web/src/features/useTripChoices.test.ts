import {expect,it} from 'vitest';
import {sameDestination} from './useTripChoices';

const itinerary='Đà Lạt · Hội An · Hạ Long';
it('recognizes a stop and a subset of stops on multi-city itineraries',()=>{
  for(const place of ['da lat','  hội   an ','Ha Long','Hạ Long · Đà Lạt',itinerary]){
    expect(sameDestination(itinerary,place)).toBe(true);
  }
});
it('does not treat partial place names or a partly matching route as a match',()=>{
  for(const place of ['',' ',undefined,'Hội','Đà','Hà Nội · Hội An','Đà Lạt ·','Lạt · Hội']){
    expect(sameDestination(itinerary,place)).toBe(false);
  }
  expect(sameDestination('', 'Đà Lạt')).toBe(false);
});
