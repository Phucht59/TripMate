import { afterEach, describe, expect, it, vi } from 'vitest';
import { canPrepare, prepareExploreAfterCover, routeCode } from './routeCode';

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

describe('Explore from the feed', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  function setup(loaded = false) {
    vi.useFakeTimers();
    class Photo extends EventTarget {
      constructor(readonly cover: boolean) { super(); }
      matches() { return this.cover; }
    }
    const connection = { saveData: false, effectiveType: '4g' };
    const page = Object.assign(new EventTarget(), {
      visibilityState: 'visible',
      querySelector: () => loaded ? {complete: true, naturalWidth: 640} : null,
    });
    vi.stubGlobal('HTMLImageElement', Photo);
    vi.stubGlobal('document', page);
    vi.stubGlobal('navigator', { onLine: true, connection });
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    function load(cover: boolean) {
      const event = new Event('load');
      Object.defineProperty(event, 'target', {value: new Photo(cover)});
      page.dispatchEvent(event);
    }
    const prepare = vi.fn(async () => {});
    const cancel = prepareExploreAfterCover(prepare);
    return { prepare, cancel, load, page, connection };
  }
  it('waits for a feed cover, skips unrelated images and schedules the module once', async () => {
    const {load, prepare, cancel} = setup();
    load(false);
    await vi.runAllTimersAsync();
    expect(prepare).not.toHaveBeenCalled();
    load(true);
    load(true);
    await vi.runAllTimersAsync();
    expect(prepare).toHaveBeenCalledTimes(1);
    cancel();
  });
  it('handles a cover that finished before the effect mounted', async () => {
    const {prepare, cancel} = setup(true);
    await vi.runAllTimersAsync();
    expect(prepare).toHaveBeenCalledTimes(1);
    cancel();
  });
  it.each(['before','after','hidden','saveData','slow'])('does not compete for bandwidth after %s', async reason => {
    const {load, prepare, cancel, page, connection} = setup();
    if (reason === 'before') cancel();
    load(true);
    if (reason === 'after') cancel();
    if (reason === 'hidden') page.visibilityState = 'hidden';
    if (reason === 'saveData') connection.saveData = true;
    if (reason === 'slow') connection.effectiveType = '3g';
    await vi.runAllTimersAsync();
    expect(prepare).not.toHaveBeenCalled();
    cancel();
  });
});
