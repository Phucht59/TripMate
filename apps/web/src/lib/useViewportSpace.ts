import { useEffect, type RefObject } from 'react';

export function useViewportSpace(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const node = ref.current;
    const viewport = window.visualViewport;
    if (!node || !viewport) return;
    const measure = () => {
      if (viewport.scale !== 1) return;
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      node.style.setProperty('--tm-visible-viewport', `${viewport.height}px`);
      node.style.setProperty('--tm-viewport-inset', `${inset}px`);
      node.dataset.keyboard = String(inset > 80);
    };
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    return () => {
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
    };
  }, [ref]);
}
