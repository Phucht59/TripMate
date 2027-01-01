import { photoDigest } from './photoDigest';
import { entityId } from '@tripmate/api-contract';
import { photoOpening } from '@tripmate/api-contract/social';
import { pendingFile, visibleFile } from './visiblePhoto';
import type { MouseEvent } from 'react';
import type { Location, NavigateFunction } from 'react-router-dom';
import { useWorkspace } from '@/state/workspace';
import { api, type PhotoResponse, operationKey, readFeedPage, TripMateError, type Page } from './api';
import { useSession } from './session';
import type { comment } from '@tripmate/api-contract/social';
import type { z } from 'zod';
import type { Post } from '@/features/PostCard';

// A click starts the detail authorization while React mounts the dialog.
// Only its own navigation may consume this request. Never cache a response.
type Reply = z.infer<typeof comment>;
type Opening = {
  id: string;
  path: string;
  generation: number;
  liveTile?: HTMLImageElement;
  visit?: AbortController;
  request?: Promise<Post>;
  replies?: Promise<Page<Reply>>;
  controller: AbortController;
};
let pending: Opening | undefined;

// Only the exact detail object from this tap may use the fresh attachment.
// A live tile requires a matching, freshly authorized digest. Never reuse a prior grant.
const attachments = new WeakMap<Post, { path: string; generation: number; blob: Blob }>();

export function takeOpeningPhoto(post: Post, path: string, generation: number) {
  const file = attachments.get(post);
  attachments.delete(post);
  if (file?.generation === generation && file.path === path) return file.blob;
}

async function openRestricted(path: string, photoId: string, generation: number, controller: AbortController,
  link: HTMLAnchorElement, onGrant: (request: Promise<PhotoResponse>) => void) {
  const media = path + '/media/' + encodeURIComponent(photoId);
  const options = { signal: controller.signal, generation };
  try {
    const tile = link.querySelector('img');
    const visible = () => tile && visibleFile(tile, media, generation);
    const offered = visible();
    let source = offered?.file;
    const transfer = pendingFile(link, media, generation);
    if ((source || transfer) && crypto.subtle) {
      const authorize = () => api<PhotoResponse>(media, { ...options, binary: true, openingPhoto: true });
      let settled = !transfer;
      let fingerprint: ReturnType<typeof photoDigest> | undefined;
      let retry = false;
      const file = transfer?.file.then(blob => {
        settled = true;
        // Do not delay the fresh grant if the first one arrived before
        // the file. Both checks must finish before lending these bytes.
        if (!options.signal.aborted && transfer.active()) fingerprint = photoDigest(blob);
        return blob;
      }, error => {
        settled = true;
        if (error instanceof TripMateError && [401, 403, 404, 410].includes(error.status)) throw error;
        retry = error instanceof TripMateError && (error.status === 408 || error.status >= 500);
        return undefined;
      });
      const initialGrant = authorize();
      onGrant(initialGrant);
      const permission = initialGrant.then(response => ({ response, settled }));
      // A denial must never wait for local I/O.
      if (source && !transfer) fingerprint = photoDigest(source);
      // If the tile failed transiently, start the viewer's independent GET
      // alongside the grant. Neither result alone may restore the tile.
      const download = file?.then(blob => {
        if (blob || !retry || !transfer?.active()) return blob;
        options.signal.throwIfAborted();
        return api<Blob>(media, { ...options, binary: true });
      });
      const grant = Promise.all([permission, file]).then(([first]) => {
        options.signal.throwIfAborted();
        // Never bank a grant that preceded the original transfer settling.
        return first.settled ? first.response : authorize();
      });
      const [response, downloaded] = await Promise.all([grant, download]);
      options.signal.throwIfAborted();
      source = downloaded ?? source;
      if (!(response instanceof Blob)) {
        const { post, mediaId, photo } = photoOpening.parse(response.data);
        if (path !== '/v1/posts/' + post.id || mediaId !== photoId || !post.mediaIds.includes(photoId)) {
          throw new TripMateError(404, 'unavailable');
        }
        if (!source || (transfer && !transfer.active())) return post;
        const hex = await (fingerprint ?? photoDigest(source));
        options.signal.throwIfAborted();
        if (!hex) return post;
        if (transfer ? !transfer.active() : visible()?.file !== source) return post;
        if (source.size !== photo.bytes || hex !== photo.sha256) {
          // Replace only the originating tile. The new media GET checks access
          // again and supplies both readers, even if Back closes the dialog.
          const replacement = (transfer ?? offered)?.refresh(source);
          if (!replacement) return post;
          source = await replacement;
          options.signal.throwIfAborted();
        }
        if (retry) transfer?.recover(source);
        attachments.set(post, { path: media, generation, blob: source });
        return post;
      }
      // Older API versions return the actual image. Still require a new detail read.
      const post = await api<Post>(path, options);
      if (response.type === 'image/webp' && post.mediaIds.includes(photoId)) {
        attachments.set(post, { path: media, generation, blob: response });
      }
      return post;
    }
    const [post, blob] = await Promise.all([
      api<Post>(path, { ...options, photoId }),
      api<Blob>(media, { ...options, binary: true }).catch(error => {
        if (controller.signal.aborted || (error instanceof TripMateError && [401,403,404,410].includes(error.status))) throw error;
        // A transient storage failure still allows the normal viewer to retry.
        return undefined;
      }),
    ]);
    if (blob && post.mediaIds.includes(photoId) && (post.visibility !== 'public' || post.groupId)) {
      attachments.set(post, { path: media, generation, blob });
    }
    return post;
  } catch (error) {
    controller.abort();
    throw error;
  }
}

// Keep the feedback on the already displayed link, even before the
// detail module loads. A new tap may reuse this node before the old GET ends.
let clearCue: (() => void) | undefined;
function markOpening(link: HTMLAnchorElement, request: Promise<Post>, visit: AbortSignal, read: AbortSignal) {
  const { top, bottom } = link.getBoundingClientRect();
  const below = window.innerHeight - bottom;
  link.dataset.openingPhoto = below < 96 && top > below ? 'above' : 'below';
  const clear = () => {
    if (clearCue !== clear) return;
    delete link.dataset.openingPhoto;
    clearCue = undefined;
    visit.removeEventListener('abort', clear);
    read.removeEventListener('abort', clear);
  };
  clearCue = clear;
  visit.addEventListener('abort', clear, { once: true });
  read.addEventListener('abort', clear, { once: true });
  void request.then(clear, clear);
}

function startPostOpen(id: string, key: string, click?: { photoId?: string; restricted: boolean; link: HTMLAnchorElement }, photoOnly = false) {
  const photoId = click?.photoId;
  const tile = click?.link.querySelector('img');
  leaveOpening();
  const path = '/v1/posts/' + id;
  const controller = new AbortController();
  const generation = useSession.getState().generation;
  let grant: Promise<PhotoResponse> | undefined;
  const request = photoId && click.restricted
    ? openRestricted(path, photoId, generation, controller, click.link, read => { grant = read; })
    : api<Post>(path, { signal: controller.signal, generation, photoId });
  // Only a discussion navigation starts the first page. This overlaps
  // the route download. Replies stay hidden until the post is allowed.
  const split = photoId && matchMedia('(min-width:1024px)').matches;
  const replies = photoOnly || (photoId && !split) ? undefined : api<Page<Reply>>(path + '/comments', { signal: controller.signal, generation });
  void replies?.catch(() => {});
  // Navigation may be abandoned before a reader attaches.
  void request.catch(() => {});
  const liveTile = photoId && !click.restricted && tile?.isConnected && tile.naturalWidth && !document.hidden ? tile : undefined;
  // A saved card or profile can open before the detail code has loaded.
  // Account for a denial even if no detail reader ever mounts.
  const visit = click ? new AbortController() : undefined;
  if (liveTile && visit && click) markOpening(click.link, request, visit.signal, controller.signal);
  if (visit) trackAccess(id, generation, controller, request, visit.signal, replies);
  const entry: Opening = { id: key, path, generation, request, replies, controller, liveTile, visit };
  pending = entry;
  const expire = () => { if (pending === entry) leaveOpening(); };
  setTimeout(() => {
    if (pending !== entry) return;
    // On a direct visit there is no originating card to reconcile. Drop
    // each successful response separately so the still-pending sibling can
    // finish. A failure invalidates both. Never reuse a settled permission.
    if (replies && !click) {
      const drop = (part: 'request' | 'replies') => {
        if (pending !== entry) return;
        entry[part] = undefined;
        if (!entry.request && !entry.replies) expire();
      };
      void request.then(() => drop('request'), expire);
      void replies.then(() => drop('replies'), expire);
    } else if (replies) {
      // The desktop photo reader also joins a discussion. Its replies must
      // never keep an already settled media authorization alive.
      if (grant) void grant.then(expire, expire);
      void request.then(expire, expire);
      void replies.then(expire, expire);
    } else if (grant) {
      // Join an unfinished authorization, never a completed grant whose
      // digest, replacement download or tile transfer is still pending.
      void grant.then(expire, expire);
      void request.then(expire, expire);
    } else if (!click || (photoId && !click.restricted)) {
      // Reloading a photo restores its route, never a tile or permission.
      // Like a public tile opening, it can join its own unfinished detail
      // read until settlement. Only liveTile can keep an image in view.
      void request.then(expire, expire);
    } else expire();
  }, 1000);
  return entry.id;
}

export const directOpening = (key: string) => 'direct:' + key;

export function prepareDirectPost(id: string, key: string, restored?: string, photoOnly = false) {
  if (!entityId.safeParse(id).success || document.hidden) return;
  const opening = restored ?? directOpening(key);
  let active = true;
  // StrictMode replaces the initial effect before this microtask.
  queueMicrotask(() => {
    if (active && !document.hidden && !pending) startPostOpen(id, opening, undefined, photoOnly);
  });
  return () => {
    active = false;
    if (pending?.id === opening) cancelOpening();
  };
}

// Stop offering this read to any subsequent navigation. A check with an
// originating card still needs to settle, just like a dismissed dialog.
function leaveOpening() {
  clearCue?.();
  const entry = pending;
  pending = undefined;
  if (entry?.visit) entry.visit.abort();
  else entry?.controller.abort();
}

// A tab can be suspended before the lazy module mounts its own listeners.
function cancelOpening() {
  clearCue?.();
  pending?.controller.abort();
  pending = undefined;
}
if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelOpening(); });
  window.addEventListener('pagehide', cancelOpening);
  // While code is loading the detail has no resource listeners yet. Never
  // adopt a response that predates a relationship change or media denial.
  window.addEventListener('tripmate:following', cancelOpening);
  // A write can settle after the originating dialog has closed. Revoke
  // the background card and any opening for the same post.
  window.addEventListener('tripmate:post-write-denied', event => {
    const id = (event as CustomEvent<{postId: string}>).detail?.postId;
    if (!id) return;
    if (pending?.path === '/v1/posts/' + id) cancelOpening();
    useWorkspace.setState(state => state.withdrawnPosts.includes(id) ? state
      : { withdrawnPosts: [...state.withdrawnPosts, id] });
  });
  window.addEventListener('tripmate:post-media-denied', event => {
    const id = (event as CustomEvent<{postId: string}>).detail?.postId;
    if (id && pending?.path === '/v1/posts/' + id) cancelOpening();
  });
  // Back followed by Forward can reuse the history key before the original
  // dialog has mounted. That return always needs a new pair of reads.
  window.addEventListener('popstate', leaveOpening);
}

export function readOpeningReplies(path: string, signal: AbortSignal, restore?: number, id?: string) {
  const entry = pending;
  if (!restore && entry?.replies && entry.id === id && path === entry.path + '/comments' &&
      entry.generation === useSession.getState().generation) {
    // StrictMode can replace the reader before the first microtask.
    queueMicrotask(() => { if (!signal.aborted) entry.replies = undefined; });
    return entry.replies;
  }
  return readFeedPage<Reply>(path, signal, restore);
}

// Only the original tap can keep the existing feed in view. History state
// alone must never switch a deep link or restored page into this mode.
export function hasLiveTile(id: string | undefined, postId: string) {
  return Boolean(id && pending?.id === id && pending.path === '/v1/posts/' + postId &&
    pending.generation === useSession.getState().generation && pending.liveTile?.isConnected && !document.hidden);
}

// The dialog can close before a block or withdrawal reaches the browser.
// Keep only the current read alive until it settles (bounded by the API timeout).
// Older reads cannot unlock a newer check or affect another account.
const checks = new Map<string, AbortController>();
useSession.subscribe((next, prior) => {
  if (next.generation === prior.generation) return;
  cancelOpening();
  for (const controller of checks.values()) controller.abort();
  checks.clear();
  useWorkspace.setState({ checkingPosts: [] });
});

function trackAccess(postId: string, generation: number, controller: AbortController, request: Promise<Post>, signal: AbortSignal, replies?: Promise<Page<Reply>>) {
  const previous = checks.get(postId);
  if (previous !== controller) previous?.abort();
  checks.set(postId, controller);
  const current = () => checks.get(postId) === controller && generation === useSession.getState().generation;
  const hide = () => {
    if (!current()) return;
    useWorkspace.setState(state => state.checkingPosts.includes(postId) ? state
      : { checkingPosts: [...state.checkingPosts, postId] });
  };
  signal.addEventListener('abort', hide, { once: true });
  let awaitingReplies = !!replies;
  let detailDone = false;
  function settle(result: 'allow' | 'deny' | 'unknown') {
    signal.removeEventListener('abort', hide);
    if (!current()) return;
    detailDone = true;
    if (!awaitingReplies || result === 'deny') checks.delete(postId);
    useWorkspace.setState(state => ({
      checkingPosts: state.checkingPosts.filter(key => key !== postId),
      withdrawnPosts: result === 'deny' && !state.withdrawnPosts.includes(postId)
        ? [...state.withdrawnPosts, postId] : state.withdrawnPosts,
      pausedPosts: result === 'unknown' && !state.pausedPosts.includes(postId)
        ? [...state.pausedPosts, postId] : state.pausedPosts,
    }));
  }
  const denied = (error: unknown) => error instanceof TripMateError && [401,403,404,410].includes(error.status);
  // Comments also authorize the parent. A refusal can arrive after Back,
  // even when the detail was already allowed. An outage alone does not
  // revoke a valid card. A newer visit supersedes both checks.
  const finishReplies = (error?: unknown) => {
    awaitingReplies = false;
    if (denied(error)) settle('deny');
    else if (detailDone && current()) checks.delete(postId);
  };
  void replies?.then(() => finishReplies(), finishReplies);
  void request.then(post => settle(post?.id === postId ? 'allow' : 'unknown'),
    error => settle(denied(error) ? 'deny' : 'unknown'));
}

export function readPostOpen(path: string, signal: AbortSignal, id?: string) {
  const generation = useSession.getState().generation;
  const postId = path.slice('/v1/posts/'.length);
  const entry = pending?.id === id && pending?.path === path && pending.generation === generation
    ? pending : undefined;
  const controller = entry?.controller ?? new AbortController();
  const request = entry?.request ?? Promise.resolve().then(() => {
    signal.throwIfAborted();
    return api<Post>(path, { signal: controller.signal, generation });
  });
  queueMicrotask(() => {
    // StrictMode replaces the first reader synchronously.
    if (signal.aborted) {
      if (!entry) controller.abort();
      return;
    }
    if (generation !== useSession.getState().generation) return;
    if (entry && pending === entry) pending = undefined;
    const visit = entry?.visit;
    if (visit) {
      signal.addEventListener('abort', () => visit.abort(), { once: true });
    } else {
      trackAccess(postId, generation, controller, request, signal);
    }
  });
  return request;
}

// The same tap intent in a feed, a profile grid and a saved collection.
// Text-only links open discussion. Modified clicks retain native link behavior.
export function postLink(navigate: NavigateFunction, location: Location, id: string, photoId?: string, restricted = false, intent?: 'suggest'|'comment') {
  const to = '/posts/' + id;
  const state = location.pathname === '/notifications'
    ? { fromNotices: true, background: location.state?.background }
    : { background: location, from: location.pathname + location.search, photoId };
  return { to, state, onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const albumOrder = photoId && location.pathname==='/community'
      ? Array.from(document.querySelectorAll<HTMLElement>('[data-feed-id]:has(.tm-photo-story)')).map(el=>el.dataset.feedId)
      : photoId && /^\/(profile|u)\b/.test(location.pathname) && event.currentTarget.closest('[data-content=photos]')
        ? Array.from(document.querySelectorAll<HTMLElement>('[data-content=photos] a[data-feed-id][data-slide-id]')).map(el=>el.dataset.feedId)
        : undefined;
    navigate(to, { state: { ...state, ...(intent==='suggest' && {suggestFor:id}), ...(intent==='comment' && {commentFor:id}), albumOrder, opening: startPostOpen(id, operationKey(), { photoId, restricted, link: event.currentTarget }) } });
  } };
}
