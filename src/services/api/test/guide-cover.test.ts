import {describe, expect, it} from 'vitest';
import {guideCover} from '@tripmate/api-contract/social';
import {catalog} from '../src/catalog.ts';

describe('a cover from the published itinerary only', () => {
  const museum='vn-bao-tang-quang-ninh', bay='ha-long', cave='vn-hang-sung-sot';
  it('prefers a selected photo to a generic pin without changing stop order', () => {
    const stops=Object.freeze([museum, bay, cave]);
    expect(guideCover(stops,catalog)).toBe(catalog.get(bay)!.photo);
    expect(guideCover([bay,'da-lat'],catalog)).toBe(catalog.get(bay)!.photo);
  });
  it('never borrows an excluded location or an unselected photo from the city', () => {
    expect(guideCover([museum,cave],catalog)).toBe(catalog.get(museum)!.photo);
    expect(guideCover([],catalog)).toBeNull();
    expect(guideCover(['unavailable'],catalog)).toBeNull();
  });
});
