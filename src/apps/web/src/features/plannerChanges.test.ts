import { expect, it } from 'vitest';
import { hasPlanChanges } from './plannerChanges';

const base = { title: 'Ăn sáng', time: '09:15', date: '2026-12-27', dayIndex: '', placeId: '', sharedNote: '', privateNote: '' };

it('keeps Save disabled after an edit is reverted or a draft is restored', () => {
  expect(hasPlanChanges({...base, priority:false, location:''}, base)).toBe(false);
  expect(hasPlanChanges({...base, time:'08:15'}, base)).toBe(true);
  expect(hasPlanChanges({...base, privateNote:'Gọi trước'}, base)).toBe(true);
  expect(hasPlanChanges({...base, priority:true}, base)).toBe(true);
});

it('detects new pins and duration, and distinguishes unknown hours from a closed day', () => {
  expect(hasPlanChanges({...base, coordinates:[108.4,11.9]}, base)).toBe(true);
  const oneHour = {...base, visit:{ minutes:60 }};
  expect(hasPlanChanges(oneHour, base)).toBe(true);
  expect(hasPlanChanges({...base, visit:{minutes:60,windows:[]}}, oneHour)).toBe(true);
  expect(hasPlanChanges({...base, visit:{minutes:60,windows:[{open:'08:00',close:'10:00'}]}},
    {...base, visit:{windows:[{close:'10:00',open:'08:00'}],minutes:60}})).toBe(false);
});
