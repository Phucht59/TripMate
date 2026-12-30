import { afterEach, expect, it, vi } from 'vitest';
import { observeApproach } from './useNearTile';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function album(inset = 0) {
  vi.useFakeTimers();
  const viewport = Object.assign(new EventTarget(), {scrollY:0, innerHeight:844, setTimeout, clearTimeout});
  vi.stubGlobal('window', viewport);
  const notify: ((top: number, near?: boolean) => void)[] = [];
  const disconnect = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: IntersectionObserverCallback) {
      notify.push((top, near = true) => callback([{
        isIntersecting:near, boundingClientRect:{top,bottom:top+500},
      } as IntersectionObserverEntry], this as unknown as IntersectionObserver));
    }
    observe() {}
    disconnect = disconnect;
  });
  const tile = new EventTarget() as HTMLElement;
  const show = vi.fn();
  const dispose = observeApproach(tile, show, '640px 0px', true, inset);
  const scroll = (y: number) => {
    viewport.scrollY = y;
    viewport.dispatchEvent(new Event('scroll'));
  };
  return {notify, tile, show, dispose, scroll, disconnect};
}

it('waits for a secondary phone cover behind the dock, then admits it on scroll', () => {
  const {notify, show, dispose, scroll} = album(48);
  notify[0](825);
  vi.advanceTimersByTime(800);
  expect(show).not.toHaveBeenCalled();
  scroll(160);
  vi.advanceTimersByTime(110);
  expect(show).toHaveBeenCalledExactlyOnceWith('later');
  dispose();
});

it('does not force layout while attaching feed tiles', () => {
  const {tile, dispose} = album();
  const read = vi.fn(() => 0);
  Object.defineProperty(window, 'scrollY', {configurable:true, get:read});
  const stop = observeApproach(tile, vi.fn(), '640px', true);
  const stopGrid = observeApproach(tile, vi.fn());
  expect(read).not.toHaveBeenCalled();
  stop();
  stopGrid();
  dispose();
});

it('ignores queued visibility and focus events after the reader leaves', () => {
  const {notify, tile, show, dispose, scroll, disconnect} = album();
  notify[0](1304);
  dispose();
  expect(disconnect).toHaveBeenCalledTimes(2);
  notify[1](300);
  notify[0](300);
  tile.dispatchEvent(new Event('focus'));
  scroll(400);
  vi.runAllTimers();
  expect(show).not.toHaveBeenCalled();
});

it('cancels an imminent album load when the session card unmounts', () => {
  const {notify, show, dispose, scroll} = album();
  notify[0](1304);
  scroll(50);
  vi.advanceTimersByTime(90);
  expect(show).not.toHaveBeenCalled();
  dispose();
  vi.advanceTimersByTime(1000);
  expect(show).not.toHaveBeenCalled();
});

it('loads once after changing direction, even with a late focus event', () => {
  const {notify, tile, show, dispose, scroll} = album();
  notify[0](1304);
  scroll(4000);
  notify[0](-2696,false);
  scroll(0);
  notify[0](1304);
  // An old observer can still have a queued entry after disconnect().
  notify[1](300);
  vi.advanceTimersByTime(500);
  expect(show).not.toHaveBeenCalled();
  scroll(120);
  vi.advanceTimersByTime(110);
  expect(show).toHaveBeenCalledTimes(1);
  tile.dispatchEvent(new Event('focus'));
  expect(show).toHaveBeenCalledTimes(1);
  dispose();
});
