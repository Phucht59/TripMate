import { useLayoutEffect, useRef, type RefObject } from 'react';

// Animate only the mark, never the labels or the hit targets. Read both
// positions after layout so scrolling, translated labels and wrapped days work.
export function useSelectionSlide(list: RefObject<HTMLElement | null>, selection: string | undefined) {
  const previous = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const group = list.current;
    const from = previous.current;
    const to = group?.querySelector<HTMLElement>(':scope > :is([aria-current],[aria-pressed=true])') ?? null;
    previous.current = to;
    if (!group || !from || !to || from === to || from.parentElement !== group ||
        !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const x = a.left - b.left + (a.width - b.width) / 2;
    const y = a.top - b.top + (a.height - b.height) / 2;
    // A distant day picked with End may start several screens away.
    if (Math.abs(x) > group.clientWidth || Math.abs(y) > group.clientHeight) return;
    to.style.setProperty('--slide-from', `translate(${x}px,${y}px)`);
    to.dataset.glide = '';
    return () => {
      delete to.dataset.glide;
      to.style.removeProperty('--slide-from');
    };
  }, [list, selection]);
}
