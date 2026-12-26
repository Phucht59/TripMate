import {expect,it} from 'vitest';
import {sampleByKey,sampleFor} from './TripSamples';

it('offers a sample for a matching destination and length only',()=>{
  expect(sampleFor('Đà Nẵng 3 ngày 2 đêm')?.key).toBe('danang');
  expect(sampleFor('da nang 3 ngay 2 dem')?.key).toBe('danang');
  expect(sampleFor('Đà Nẵng 2 ngày 1 đêm')?.key).toBe('danang-2');
  expect(sampleFor('Đà Nẵng 2 ngày 2 đêm')).toBeUndefined();
  expect(sampleFor('Hà Nội 3 ngày 2 đêm')?.key).toBe('hanoi-3');
  expect(sampleFor('Hà Nội 3 ngày 2 đêm đi lặn')).toBeUndefined();
  expect(sampleByKey('unknown')).toBeUndefined();
});
it('keeps a named indoor, family or seaside alternative separate from exact matches',()=>{
  expect(sampleFor('trời mưa ở Hội An')?.key).toBe('rain');
  expect(sampleFor('Phú Quốc cho gia đình')?.key).toBe('family');
  expect(sampleFor('biển gần Sài Gòn')?.key).toBe('coast');
  expect(sampleFor('Đà Lạt dưới 2 triệu')?.key).toBe('dalat');
});
