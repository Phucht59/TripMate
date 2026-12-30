import { canMove, motion } from '@/lib/motion';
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
        !canMove()) return;
    const from = previous.getBoundingClientRect();
    running.current?.cancel();
    const to = next.getBoundingClientRect();
    // Wrapped text uses two rows at large font sizes. Never fly through labels.
    if (!from.width || !to.width || Math.abs(from.y - to.y) > 4) return;
    const dx = from.x + from.width / 2 - to.x - to.width / 2;
    // Adjacent tabs share a sliding rule. On a longer jump reveal the rule
    // under its destination instead of sweeping across unrelated labels.
    const span = next.parentElement?.offsetWidth || to.width;
    const start = Math.abs(dx) > span * 1.5
      ? { transform: 'scaleX(.7)', opacity: .45 }
      : { transform: 'translateX('+dx+'px) scaleX('+from.width/to.width+')' };
    running.current = next.animate([
      start,
      { transform: 'none' },
    ], { id:'tm-selection', duration:motion.sheetMs, easing:motion.settle });
  }, [row, value]);
  useLayoutEffect(() => () => running.current?.cancel(), []);
}
