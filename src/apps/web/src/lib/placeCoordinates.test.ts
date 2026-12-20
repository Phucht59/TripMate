import { expect, it } from 'vitest';
import { hasCoordinates } from './placeCoordinates';

it('rejects incomplete, non-numeric, out-of-range and placeholder locations', () => {
  for (const p of [undefined, null, [], [1], [1, 2, 3], [0, 0], [0, null], ['1', 2],
    [NaN, 10], [1, Infinity], [-91, 12], [91, 12], [0, -181], [10, 181]]) {
    expect(hasCoordinates(p)).toBe(false);
  }
});

it('allows both hemispheres, the equator and prime meridian', () => {
  for (const p of [[0, 10], [-55, 0], [-90, -180], [90, 180], [15.883, 108.333]]) {
    expect(hasCoordinates(p)).toBe(true);
  }
});
