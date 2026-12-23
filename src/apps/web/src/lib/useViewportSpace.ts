import { useEffect, type RefObject } from 'react';

export function useViewportSpace(ref: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    const node = ref.current;
    const viewport = window.visualViewport;
    if (!enabled || !node || !viewport) return;
    let frame = 0;
    const auth = node.matches('main.tm-auth');
    const schedule = node.matches('dialog.tm-schedule-sheet,dialog.tm-plan-inspector-sheet');
    const revealField = () => {
      cancelAnimationFrame(frame);
      if (node.dataset.keyboard !== 'true') return;
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) || !node.contains(field)) return;
        if (auth) {
          if (field.name !== 'password') return;
          const button = field.form?.querySelector('button.tm-primary');
          if (!button) return;
          const bottom = button.getBoundingClientRect().bottom;
          // Keep the field visible first on short landscape screens.
          const room = field.getBoundingClientRect().top - viewport.offsetTop - 8;
          const delta = bottom - viewport.offsetTop - viewport.height + 12;
          if (delta > 0 && room > 0) window.scrollBy({ top: Math.min(delta, room), behavior: 'instant' });
          return;
        }
        const body = field.closest('.tm-dialog-body');
        if (!body) return;
        const bounds = body.getBoundingClientRect();
        const input = field.getBoundingClientRect();
        if (input.top < bounds.top || input.bottom > bounds.bottom) {
          body.scrollTop += (input.top + input.bottom - bounds.top - bounds.bottom) / 2;
        }
      });
    };
    const measure = (event?: Event) => {
      if (viewport.scale !== 1) return;
      node.style.setProperty('--tm-viewport-top', `${viewport.offsetTop}px`);
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      node.style.setProperty('--tm-visible-viewport', `${viewport.height}px`);
      node.style.setProperty('--tm-viewport-inset', `${inset}px`);
      node.dataset.keyboard = String(window.innerHeight - viewport.height > 80);
      if ((auth || schedule) && event?.type !== 'scroll') revealField();
    };
    if (auth || schedule) node.addEventListener('focusin', revealField);
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    return () => {
      cancelAnimationFrame(frame);
      if (auth || schedule) node.removeEventListener('focusin', revealField);
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
    };
  }, [ref, enabled]);
}
