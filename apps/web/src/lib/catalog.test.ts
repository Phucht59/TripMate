import { expect, it, vi } from 'vitest';
import { collectCatalog } from './catalog';
import { localDate } from '../features/journey';

it('includes place 41 and rejects broken or repeating pagination', async () => {
  const page = (start: number, count: number, nextCursor: string | null) => ({
    items: Array.from({ length: count }, (_, i) => i + start), nextCursor,
  });
  const load = vi.fn(async (cursor: string) => cursor === 'a' ? page(21, 20, 'b') : page(41, 1, null));
  const result = await collectCatalog(page(1, 20, 'a'), load);
  expect(result).toEqual(page(1, 41, null));
  expect(load.mock.calls).toEqual([['a'], ['b']]);
  await expect(collectCatalog(page(1, 1, 'a'), async () => page(2, 1, 'a'))).rejects.toThrow();
  await expect(collectCatalog(page(1, 1, 'a'), async () => { throw Error('network'); })).rejects.toThrow('network');
});

it('uses the trip day and year at a calendar boundary', () => {
  const at = new Date('2026-12-31T17:15:00Z');
  expect(localDate('Asia/Ho_Chi_Minh', at)).toBe('2027-01-01');
  expect(localDate('America/Los_Angeles', at)).toBe('2026-12-31');
});
