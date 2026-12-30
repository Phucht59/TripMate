import { useRef, useLayoutEffect } from 'react';
import { useWorkspace } from '@/state/workspace';

export function ReadingPosition({ scope, feedKey, ready, depth, atEnd }: { scope: 'feedViews' | 'profileViews'; feedKey: string; ready: boolean; depth: number; atEnd: boolean }) {
  const resume = useWorkspace(state => state[scope].find(view => view.key === feedKey));
  const restored = useRef(false);
  const latest = useRef({ ready, depth, atEnd });
  useLayoutEffect(() => { latest.current = { ready, depth, atEnd }; }, [ready, depth, atEnd]);
  useLayoutEffect(() => {
    const actor = useWorkspace.getState().actor;
    // Scroll events run before paint. Avoid laying out a partially unmounted
    // feed to rediscover that the reader is still at the top. If the page
    // leaves before the first frame, fall back to the actual scroll position.
    let atTop = false;
    const measure = () => { atTop = window.scrollY <= 0; };
    const first = requestAnimationFrame(measure);
    window.addEventListener('scroll', measure, { passive: true });
    return () => {
      window.removeEventListener('scroll', measure);
      cancelAnimationFrame(first);
      const state = useWorkspace.getState();
      if (state.actor !== actor || (actor && location.pathname.startsWith('/auth'))) return;
      // A second navigation during a fetch must preserve the last readable
      // position. Store IDs and geometry only, never post data or permissions.
      const previous = state[scope].find(view => view.key === feedKey);
      if (!latest.current.ready && !previous) return;
      const rows = latest.current.ready && !atTop && feedKey !== '/community?feed=groups' && window.scrollY > 0
        ? Array.from(document.querySelectorAll<HTMLElement>(scope === 'feedViews' ? '.tm-feed [data-feed-id]' : '.tm-profile-grid [data-feed-id]')) : [];
      const gallery = scope === 'profileViews';
      // At the beginning the header is the anchor. Tracking the first row
      // would scroll past tabs or stories when they load or change height.
      let index = rows.findIndex(item => item.getBoundingClientRect().bottom > (gallery ? 90 : 120));
      // A change in gallery size can change the leading tile span on mobile.
      // Prefer a photo in the first visible row when it wraps onto a new row.
      if (gallery && index >= 0) {
        const top = rows[index].getBoundingClientRect().top;
        for (let i = index; i < rows.length && Math.abs(rows[i].getBoundingClientRect().top - top) < 1; i++) {
          if (rows[i].querySelector('img')) { index = i; break; }
        }
      }
      const row = rows[index];
      const view = !latest.current.ready && previous ? previous : {
        nextId: row && rows[index + 1]?.dataset.feedId, previousId: rows[index - 1]?.dataset.feedId,
        key: feedKey, atEnd: latest.current.atEnd, depth: latest.current.depth, id: row?.dataset.feedId ?? '', offset: row?.getBoundingClientRect().top ?? 0,
      };
      state.update(scope, [view, ...state[scope].filter(entry => entry.key !== feedKey)].slice(0, 8));
    };
  }, [feedKey, scope]);
  useLayoutEffect(() => {
    if (restored.current || !ready || !resume?.id) return;
    restored.current = true;
    // A removed post must never be restored from memory. Prefer its next
    // surviving neighbour in the newly authorized list, then the previous one.
    const rows = new Map(Array.from(document.querySelectorAll<HTMLElement>(scope === 'feedViews' ? '.tm-feed [data-feed-id]' : '.tm-profile-grid [data-feed-id]'),
      item => [item.dataset.feedId, item] as const));
    const row = rows.get(resume.id) ?? rows.get(resume.nextId) ?? rows.get(resume.previousId);
    if (!row) return;
    const align = () => {
      if (row.isConnected) window.scrollBy(0, row.getBoundingClientRect().top - resume.offset);
    };
    align();
    const frame = requestAnimationFrame(align);
    const observer = new ResizeObserver(align);
    observer.observe(document.body);
    observer.observe(row);
    if (row.parentElement?.parentElement) observer.observe(row.parentElement.parentElement);
    const events = ['wheel', 'pointerdown', 'keydown', 'touchstart'];
    const stop = () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const event of events) window.removeEventListener(event, stop);
      window.clearTimeout(timer);
    };
    const timer = window.setTimeout(stop, 3000);
    for (const event of events) window.addEventListener(event, stop, { passive: true });
    return stop;
  }, [ready, resume, scope]);
  return null;
}
