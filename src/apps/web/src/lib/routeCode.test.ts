import { describe, expect, it, vi } from 'vitest';
import { canPrepare, routeCode } from './routeCode';

describe('section code preparation', () => {
  it('shares in-flight work with a click and exposes the resolved page synchronously', async () => {
    const page = () => null;
    const loader = vi.fn(async () => ({ page }));
    const code = routeCode(loader);
    const pending = code.prepare();
    expect(code.current()).toBeUndefined();
    expect(code.prepare()).toBe(pending);
    await pending;
    expect(code.current()?.page).toBe(page);
    expect(code.prepare()).toBe(pending);
    expect(loader).toHaveBeenCalledTimes(1);
  });
  it('allows a real visit to retry a failed speculative load', async () => {
    const code = routeCode(vi.fn(async () => 'ok').mockRejectedValueOnce(new Error('offline')));
    await expect(code.prepare()).rejects.toThrow('offline');
    expect(code.current()).toBeUndefined();
    expect(await code.prepare()).toBe('ok');
  });
  it('skips speculation when hidden, offline, metered by preference or slow', () => {
    expect(canPrepare(false, true)).toBe(false);
    expect(canPrepare(true, false)).toBe(false);
    expect(canPrepare(true, true, { saveData: true })).toBe(false);
    for (const effectiveType of ['slow-2g', '2g', '3g']) {
      expect(canPrepare(true, true, { effectiveType })).toBe(false);
    }
    expect(canPrepare(true, true, { effectiveType: '4g' })).toBe(true);
    expect(canPrepare(true, true)).toBe(true);
  });
});
