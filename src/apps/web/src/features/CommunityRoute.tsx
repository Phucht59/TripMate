import { createContext, useCallback, useContext, useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { endpoint, readFeedPage, usePaged, type Page } from '@/lib/api';
import { usePageHidden, useDisconnected } from '@/lib/pageVisibility';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import type { Post } from './PostCard';

// The account request can carry the first page for the same signed-in visit.
// Take it once, and never keep a copy on the account object.
export type FirstFeed = Page<Post>;
export function createFeedEntry() {
  let pending: { generation: number; page?: Page<Post> } | undefined;
  const listeners = new Set<() => void>();
  const snapshot = () => pending?.generation === useSession.getState().generation && !document.hidden ? pending?.page : undefined;
  function discard() {
    const changed = pending?.page;
    pending = undefined;
    if (changed) for (const notify of listeners) notify();
  }
  return {
    snapshot,
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    start() {
      discard();
      const entry = { generation: useSession.getState().generation };
      pending = entry;
      return (page?: Page<Post>) => {
        if (pending !== entry || document.hidden) return;
        pending.page = page;
        for (const notify of listeners) notify();
      };
    },
    discard,
    take() {
      const page = snapshot();
      // The adopting reader publishes this same page as its next result.
      pending = undefined;
      return page;
    },
  };
}
export const OpeningFeed = createContext<ReturnType<typeof createFeedEntry> | null>(null);

// Preserve cursor order on the wire. Only promote one already authorized
// post in the opening viewport, including after a partial page of own posts.
export function mixOpening<T extends {canDelete?:boolean}>(items:T[]){
  const other=items.findIndex(post=>!post.canDelete);
  if(other<3)return items;
  return [items[0],items[other],...items.slice(1,other),...items.slice(other+1)];
}

// Inside SessionGate, outside the lazy page. The visit owns the request even
// when the module is still loading. No speculative read or cross-visit cache.
function useFeedVisit(photoPost?: string) {
  // A block or group removal can happen while the browser holds a page.
  // End the visit before a snapshot and replay only the reading anchor.
  const disconnected=useDisconnected();
  const hidden = usePageHidden() || disconnected;
  const [params] = useSearchParams();
  const groupId = params.get('groupId');
  const user = useSession(state => state.verified ? state.user : null);
  const groups = Boolean(user && !groupId && params.get('feed') === 'groups');
  const mode = user && params.get('feed') === 'following' ? 'following' : 'for-you';
  const feedKey = groupId ? '/community?groupId=' + encodeURIComponent(groupId)
    : groups ? '/community?feed=groups' : mode === 'following' ? '/community?feed=following' : '/community';
  const resume = useWorkspace(state => state.feedViews.find(view => view.key === feedKey));
  const entry = useContext(OpeningFeed);
  if (!entry) throw new Error('Community route outside the session gate');
  const opening = useSyncExternalStore(entry.subscribe, entry.snapshot, () => undefined);
  const first = useCallback(async (path: string, signal: AbortSignal, depth?: number) => {
    // StrictMode immediately replaces its first reader.
    await Promise.resolve();
    signal.throwIfAborted();
    const initial = entry.take();
    if (initial && !depth && path === '/v1/community?mode=for-you') return initial;
    return readFeedPage<Post>(path, signal, depth);
  }, [entry]);
  const feed = usePaged<Post>(hidden || groups ? null : endpoint('/v1/community', groupId ? { groupId } : { mode }), true,
    resume?.depth ?? 0, first, resume, user && feedKey === '/community' ? opening : undefined);
  // A denied detail can be a single deletion or a block. If the same
  // author has other visible posts, hide them until the feed decides.
  const { items, discard, refresh } = feed;
  useLayoutEffect(() => {
    if (items.length < 2) return;
    return useWorkspace.subscribe((state, previous) => {
      if (state.withdrawnPosts === previous.withdrawnPosts) return;
      const denied = items.find(item => !item.canDelete && state.withdrawnPosts.includes(item.id)
        && !previous.withdrawnPosts.includes(item.id));
      if (!denied || !items.some(item => item.author.handle === denied.author.handle
        && !state.withdrawnPosts.includes(item.id))) return;
      discard();
      refresh();
    });
  }, [items, discard, refresh]);
  const mixed=user && feedKey==='/community' ? mixOpening(items) : items;
  return { groupId, groups, mode, feedKey, feed:{...feed,items:mixed}, photoPost, hidden };
}

const Visit = createContext<ReturnType<typeof useFeedVisit> | null>(null);

export function CommunityRoute({ children, photoPost }: { children: ReactNode; photoPost?: string }) {
  const visit = useFeedVisit(photoPost);
  return <Visit value={visit}>{children}</Visit>;
}

export function useCommunityFeed() {
  const visit = useContext(Visit);
  if (!visit) throw new Error('Community page outside its route');
  return visit;
}
