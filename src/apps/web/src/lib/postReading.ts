import { useLayoutEffect, useRef, useState } from 'react';
import { useSession } from './session';

type Position = { depth: number; top: number; anchor?: string; nextId?: string; atEnd: boolean; offset: number };
type Reading = { mode?: 'photo' | 'thread'; photo?: string; position?: Position };

// Back/Forward resumes one history entry. A new click on the same post has its
// own key. Keep IDs and geometry only, never a grant, message or cursor.
const entries = new Map<string, Reading & { postId: string }>();
useSession.subscribe((state, before) => {
  if (state.generation !== before.generation) entries.clear();
});

// Only recovery links resume the latest view. Ordinary links still select
// their own target, and every retry needs a new permission check.
export function retryPhoto(postId: string, fallback?: string) {
  const last = Array.from(entries.values()).reverse().find(entry => entry.postId === postId);
  return last?.mode === 'thread' ? undefined : last?.photo ?? fallback;
}

export function usePostReading(postId: string, locationKey: string, requestedPhoto?: string) {
  const [reading] = useState(() => {
    const generation = useSession.getState().generation;
    const key = locationKey + ':' + postId;
    return {
      initial: entries.get(key),
      // Suspension can interrupt the initial read before a viewer ever mounts.
      // Prefer later swipes in this visit over the original tapped slide.
      currentPhoto: () => entries.get(key)?.photo ?? requestedPhoto,
      currentPosition: () => entries.get(key)?.position,
      save(patch: Reading) {
        if (useSession.getState().generation !== generation) return;
        // A first read can fail before the viewer records the active slide.
        const next = { postId, photo: requestedPhoto, ...entries.get(key), ...patch };
        entries.delete(key);
        entries.set(key, next);
        if (entries.size > 16) entries.delete(entries.keys().next().value!);
      },
    };
  });
  return reading;
}

export function useThreadPosition(reading: ReturnType<typeof usePostReading>,
  ready: boolean, depth: number, visible: boolean, atEnd: boolean) {
  const thread = useRef<HTMLDivElement>(null);
  const applied = useRef(false);
  useLayoutEffect(() => {
    const panel = thread.current;
    if (!panel || !ready || !visible || !panel.clientHeight) return;
    const rows = () => panel.querySelectorAll<HTMLElement>('[data-reply-id]');
    const position = reading.currentPosition();
    if (!applied.current && position) {
      const replies = Array.from(rows());
      const match = position.anchor && (replies.find(row => row.dataset.replyId === position.anchor)
        ?? replies.find(row => row.dataset.replyId === position.nextId));
      if (match) panel.scrollTop += match.getBoundingClientRect().top - panel.getBoundingClientRect().top - position.offset;
      else panel.scrollTop = position.top;
    }
    applied.current = true;
    function remember() {
      if (!panel?.clientHeight) return;
      const bounds = panel.getBoundingClientRect();
      const replies = Array.from(rows());
      const index = replies.findIndex(el => el.getBoundingClientRect().bottom > bounds.top);
      const row = replies[index];
      const top = row?.getBoundingClientRect().top;
      const anchored = top !== undefined && top < bounds.bottom;
      reading.save({ position: { depth, atEnd, nextId: anchored ? replies[index + 1]?.dataset.replyId : undefined, top: panel.scrollTop, anchor: anchored ? row?.dataset.replyId : undefined,
        offset: anchored ? top - bounds.top : 0 } });
    }
    // Capture before link navigation, before closing the dialog, or after scrolling stops.
    panel.addEventListener('click', remember, true);
    panel.addEventListener('scrollend', remember);
    return () => {
      remember();
      panel.removeEventListener('click', remember, true);
      panel.removeEventListener('scrollend', remember);
    };
  }, [reading, ready, depth, visible, atEnd]);
  return thread;
}
