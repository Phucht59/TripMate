import { useLayoutEffect, useRef, type RefObject } from 'react';

// Move just the selection, keeping hit targets and labels stationary. Both
// buttons are measured in the same frame, after any scrolling or reflow.
export function useSelectionMotion(row: RefObject<HTMLElement | null>, value?: string) {
  const last = useRef<HTMLElement | null>(null);
  const running = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const previous = last.current;
    const next = row.current?.querySelector<HTMLElement>('button[aria-pressed="true"] .tm-selection') ?? null;
    last.current = next;
    if (!previous?.isConnected || !next?.animate || previous === next ||
        matchMedia('(prefers-reduced-motion:reduce), (forced-colors:active)').matches) return;
    const from = previous.getBoundingClientRect();
    running.current?.cancel();
    const to = next.getBoundingClientRect();
    // Wrapped text uses two rows at large font sizes. Never fly through labels.
    if (!from.width || !to.width || Math.abs(from.y - to.y) > 4) return;
    const dx = from.x + from.width / 2 - to.x - to.width / 2;
    running.current = next.animate([
      { transform: 'translateX('+dx+'px) scaleX('+from.width/to.width+')' },
      { transform: 'none' },
    ], { id:'tm-selection', duration:295, easing:'cubic-bezier(.22,.85,.22,1.06)' });
  }, [row, value]);
  useLayoutEffect(() => () => running.current?.cancel(), []);
}
