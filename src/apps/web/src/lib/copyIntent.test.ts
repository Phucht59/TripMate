import { describe, expect, it, vi } from 'vitest';
import { copyQueue } from './copyIntent';

const guide = { id: 'guide', version: 1 };
const key = () => crypto.randomUUID().replaceAll('-', '').slice(0, 20);

function tab() {
  let value: string | null = null;
  const storage = () => ({
    getItem: () => value,
    setItem: (_name: string, data: string) => { value = data; },
    removeItem: () => { value = null; },
  });
  return (user = 'first') => {
    const queue = copyQueue(storage);
    queue.select(user);
    return queue;
  };
}

describe('guide copy receipts', () => {
  it('does not replay a pending copy when the traveler changes timezone',()=>{
    const open=tab(),queue=open();
    const request=queue.begin(guide,'',key,false,'Asia/Singapore');
    expect(open().begin(guide,'',key,false,'Asia/Singapore')).toBe(request);
    expect(queue.begin(guide,'',key,false,'Asia/Tokyo')).not.toBe(request);
    expect(queue.begin(guide,'',key,false)).not.toBe(request);
  });
  it('reuses only the same version and date until confirmation', () => {
    const open = tab();
    const queue = open();
    const first = queue.begin(guide, '', key);
    expect(queue.begin(guide, '2027-02-01', key)).not.toBe(first);
    expect(queue.begin({ ...guide, version: 2 }, '', key)).not.toBe(first);
    const restored = open();
    expect(restored.previous(guide.id,2)?.version).toBe(1);
    expect(restored.previous(guide.id)?.version).toBe(2);
    expect(restored.previous('another')).toBeUndefined();
    expect(restored.find(guide)?.startDate).toBe('2027-02-01');
    expect(restored.begin(guide, '', key)).toBe(first);
    restored.finish(first);
    expect(open().begin(guide, '', key)).not.toBe(first);
  });

  it('clears pending dates on account change and logout', () => {
    const open = tab();
    open().begin(guide, '', key);
    expect(open('second').find(guide)).toBeUndefined();
    const queue = open();
    expect(queue.find(guide)).toBeUndefined();
    queue.begin(guide, '', key);
    queue.select(null);
    expect(open().find(guide)).toBeUndefined();
  });

  it('expires pending requests even in memory when storage is disabled', () => {
    vi.useFakeTimers();
    try {
      const queue = copyQueue(() => { throw new Error('disabled'); });
      queue.select('first');
      const first = queue.begin(guide, '', key);
      expect(queue.begin(guide, '', key)).toBe(first);
      vi.advanceTimersByTime(86_400_001);
      expect(queue.find(guide)).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});
