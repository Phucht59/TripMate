import { takeLeadPhoto } from '@/lib/leadPhoto';
import { photoDigest } from '@/lib/photoDigest';
import { markLoading, markSource, type RefreshTile } from '@/lib/visiblePhoto';
import { photoCheck } from '@tripmate/api-contract/social';
import { RotateCw } from 'lucide-react';
import { prepareNavigation } from '@/lib/routeCode';
import { useTranslate } from '@/lib/language';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { forgetPublishedPhoto, justPublished } from '@/state/postOutbox';
import { api, type PhotoResponse, isFeedPhoto, TripMateError } from '@/lib/api';
import { useWorkspace } from '@/state/workspace';
import { useSession } from '@/lib/session';

// Only authorized public posts can lend an image. Never persist media.
type PhotoSize = { width: number; height: number };
type LivePhoto = {
  dimensions?: PhotoSize;
  source: string; readers: number; blob: Blob; full?: Blob;
  original?: { controller: AbortController; result: Promise<Blob | undefined> };
};
const mounted = new Map<string, LivePhoto>();

// Short handoff between workspace sections. Reuse requires a newly authorized feed item
// with the same public visibility, post ID, media ID and session generation.
const returning = new Map<string, { blob: Blob; dimensions?: PhotoSize; savedAt: number; timer: number }>();
function evict(key: string) {
  window.clearTimeout(returning.get(key)?.timer);
  returning.delete(key);
}
// React can run passive cleanup after the tab is visible again.
let visibilityEpoch = 0;
function discardReturnPhotos() {
  visibilityEpoch++;
  for (const key of returning.keys()) evict(key);
}
useSession.subscribe((next, prior) => {
  if (next.generation !== prior.generation) discardReturnPhotos();
});
if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) discardReturnPhotos(); });
  window.addEventListener('pagehide', discardReturnPhotos);
}
// The same handoff can reserve space for a legacy public post. No
// separate identity cache, and no extension of the file's lifetime.
export function returningPhotoSize(path: string) {
  return returning.get(useSession.getState().generation + ':' + path)?.dimensions;
}

function retainForReturn(key: string, blob: Blob, dimensions?: PhotoSize) {
  evict(key);
  returning.set(key, { blob, dimensions, savedAt: performance.now(), timer: window.setTimeout(() => evict(key), 120_000) });
  while (returning.size > 12 || [...returning.values()].reduce((n, item) => n + item.blob.size, 0) > 8 * 1024 * 1024) {
    const oldest = returning.keys().next().value;
    if (!oldest) break;
    evict(oldest);
  }
}

// A slow feed download may still be running when the independently authorized
// detail view mounts. Only that session's public readers can join the request.
type Download = { controller: AbortController; result: Promise<Blob>; readers: number };
const downloads = new Map<string, Download>();

type AlbumFile = Blob | Promise<Blob | undefined>;
type Album = Map<string, AlbumFile>;

// Prepare one adjacent file, never a chain of hidden image elements. A swipe
// that catches a download in flight must still authorize the bytes afterwards.
export function usePhotoAlbum(next: string | undefined, onDenied: (id: string) => void) {
  const generation = useSession(state => state.generation);
  const [album] = useState<Album>(() => new Map());
  const lifetime = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    const clear = () => {
      controller.abort();
      album.clear();
    };
    const hide = () => { if (document.hidden) clear(); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      clear();
    };
  }, [album, generation]);
  useEffect(() => {
    if (!next || !crypto.subtle) return;
    // Continuously animated pages may never get an idle slot. Only enqueue
    // a low-priority request here, without decoding the file on this frame.
    return prepareNavigation([async () => {
      const key = generation + ':' + next;
      if (album.has(key) || mounted.has(key) || downloads.has(key) || returning.has(key) ||
          [...album.values()].some(item => item instanceof Promise)) return;
      const signal = lifetime.current?.signal;
      if (!signal || signal.aborted) return;
      const file = api<Blob>(next, { binary: true, generation, signal, priority: 'low' }).catch(error => {
        if (!signal.aborted && generation === useSession.getState().generation &&
            error instanceof TripMateError && [401, 403, 404, 410].includes(error.status)) {
          onDenied(next.slice(next.lastIndexOf('/') + 1));
        }
        return undefined;
      });
      album.set(key, file);
      const blob = await file;
      if (album.get(key) !== file) return;
      if (blob && blob.size <= 1024 * 1024) album.set(key, blob);
      else album.delete(key);
    }], { timeout: 350 });
  }, [album, generation, next, onDenied]);
  return album;
}

// Scoped to the currently open public album. Keep compressed files only.
// The server checks the reader, post and attachment again on every revisit.
async function readAlbumPhoto(path: string, generation: number, signal: AbortSignal, candidate?: AlbumFile, feedPriority?: RequestPriority, tile=false) {
  signal.throwIfAborted();
  const options = { binary: true, generation, signal, priority: feedPriority };
  if (!candidate || !crypto.subtle) {
    // The stream stays a single column even on high-density desktops.
    // The detail reader upgrades the visible preview to the original when
    // its actual fitted size needs more pixels, after fresh authorization.
    const feedPhoto = tile?'tile':feedPriority !== undefined;
    return api<Blob>(path, { ...options, feedPhoto });
  }
  const verify = () => api<PhotoResponse>(path, { ...options, checkPhoto: true });
  // Start a fresh read on swipe. A denial must remove the post immediately,
  // even when the speculative transfer is stuck. An early grant cannot be
  // banked for bytes that arrive later.
  let prior = candidate instanceof Promise ? undefined : candidate;
  const permission = verify();
  let fingerprint = prior ? photoDigest(prior) : undefined;
  // A swipe may join an unfinished prefetch. Start hashing at arrival,
  // independently of whether a second authorization will be needed.
  const transfer = candidate instanceof Promise
    ? candidate.then(file => {
      prior = file;
      if (file && !signal.aborted) fingerprint = photoDigest(file);
    }) : undefined;
  let response = await permission;
  if (response instanceof Blob) return response;
  if (!prior && transfer) {
    await transfer;
    signal.throwIfAborted();
    if (!prior) return api<Blob>(path, options);
    response = await verify();
  }
  if (!prior) return api<Blob>(path, options);
  // Older servers and posts that are no longer public send the image itself.
  if (response instanceof Blob) return response;
  const check = photoCheck.parse(response.data);
  if (check.bytes === prior.size) {
    const hash = await (fingerprint ?? photoDigest(prior));
    signal.throwIfAborted();
    if (check.sha256 === hash) return prior;
  }
  return api<Blob>(path, options);
}

function acquirePhoto(path: string, generation: number, shared: boolean, signal: AbortSignal, chatCheck?: number, prior?: AlbumFile, feedPriority?: RequestPriority, tile=false, feedEntry?: object) {
  const local = justPublished(path, generation);
  if (local) return Promise.resolve(local);
  if (!shared) return api<Blob>(path, { binary: true, generation, signal, priority: feedPriority });

  const key = generation + ':' + path;
  const saved = returning.get(key);
  const onReturn = /^\/(community|explore|saved|profile|u|places|posts)(\/|$)/.test(location.pathname);
  const freshMessage = saved && chatCheck !== undefined && chatCheck > saved.savedAt &&
    /^\/inbox(\/|$)/.test(location.pathname);
  // A StrictMode probe can be disposed before the promise settles.
  // Only the reader that actually mounts consumes the handoff.
  if (saved && (onReturn || freshMessage)) return Promise.resolve(saved.blob);
  const current = downloads.get(key);
  const flight = current ?? start();
  function start(): Download {
    const controller = new AbortController();
    // StrictMode immediately disposes the probe. Check its signal in
    // readAlbumPhoto before issuing a guest fetch without a token await.
    const result = Promise.resolve().then(async () => {
      const lead=feedEntry && !tile && !prior ? await takeLeadPhoto(feedEntry,path,generation,controller.signal) : undefined;
      return lead ?? readAlbumPhoto(path, generation, controller.signal, prior, feedPriority, tile);
    }).finally(() => {
      if (downloads.get(key)?.controller === controller) downloads.delete(key);
    });
    const request = { controller, result, readers: 0 };
    downloads.set(key, request);
    return request;
  }
  flight.readers++;
  signal.addEventListener('abort', () => {
    if (--flight.readers === 0 && downloads.get(key) === flight) {
      downloads.delete(key);
      flight.controller.abort();
    }
  }, { once: true });
  return flight.result;
}
// Restricted tiles do not share by URL. They must still share a denial for the
// same session and URL, including a thumbnail behind an open dialog.
type PhotoReader = { withdraw: () => void; recover?: (photo: LivePhoto) => void };
const readers = new Map<string, Set<PhotoReader>>();

// The mounted preview owns its original request. Back can remove the viewer
// before a denial arrives, and a second tap can join the same transfer.
function readOriginal(entry: LivePhoto, key: string, path: string, generation: number) {
  if (entry.original) return entry.original.result;
  const controller = new AbortController();
  const { signal } = controller;
  const current = () => !signal.aborted && mounted.get(key) === entry &&
    generation === useSession.getState().generation;
  const epoch = visibilityEpoch;
  const result = api<Blob>(path, { binary: true, generation, signal }).then(file => {
      if (!current() || isFeedPhoto(file) || document.hidden || epoch !== visibilityEpoch) return;
      entry.full = file;
      return file;
    }, error => {
      if (current() && error instanceof TripMateError && [401, 403, 404, 410].includes(error.status)) {
        for (const reader of [...(readers.get(key) ?? [])]) reader.withdraw();
      }
      // Keep the authorized preview on a transient failure.
      return undefined;
    }).finally(() => {
      if (entry.original?.controller === controller) entry.original = undefined;
    });
  entry.original = { controller, result };
  return result;
}

function communitySource() {
  if (location.pathname !== '/community') return undefined;
  const params = new URLSearchParams(location.search);
  return params.has('groupId') ? 'group:' + params.get('groupId') : params.get('feed') || 'for-you';
}

// Let the cover paint before rasterizing its blurred letterbox. Use only the
// adjacent image's live URL and cancel both the listener and frame on removal.
function paintCoverTone(layer: HTMLSpanElement | null) {
  const photo = layer?.nextElementSibling;
  if (!layer || !(photo instanceof HTMLImageElement)) return;
  let frame: number | undefined;
  const loaded = () => {
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (photo.isConnected && photo.naturalWidth) layer.style.backgroundImage = 'url("' + photo.src + '")';
      });
    });
  };
  if (photo.complete) loaded();
  else photo.addEventListener('load', loaded, { once: true });
  return () => {
    photo.removeEventListener('load', loaded);
    if (frame !== undefined) cancelAnimationFrame(frame);
  };
}

export function PrivatePhoto({ feedEntry, tile, ambient, storyPortrait, feedPriority, onFreshRead, openingFile, path, alt, onOpen, publicPost: shareable = false, onReady, onUnavailable, onDenied, retryable, chatCheck, album }: { feedEntry?: object; tile?: boolean; ambient?: boolean; storyPortrait?: boolean; feedPriority?: RequestPriority; onFreshRead?: () => void; openingFile?: (path: string, generation: number) => Blob | undefined; album?: Album; chatCheck?: number; onOpen?: () => void; onDenied?: () => void; retryable?: boolean; onReady?: () => void; onUnavailable?: () => void; path: string; alt: string; publicPost?: boolean }) {
  const t = useTranslate();
  const generation = useSession(state => state.generation);
  // An offscreen saved item has only a file address, not current authorization.
  // Confirm its metadata in the same render as a newly authorized response.
  const freshRead = !!onFreshRead;
  const publicPost = shareable && !freshRead;
  const confirm = useEffectEvent(() => onFreshRead?.());
  const unavailable = useEffectEvent(() => onUnavailable?.());
  const denied = useEffectEvent(() => onDenied?.());
  const indicator = useRef<HTMLSpanElement>(null);
  const displayed = useRef<HTMLImageElement>(null);
  const [opening] = useState(() => openingFile);
  // A feed insertion or a reorder must never restart a live transfer.
  const [initialPriority] = useState(feedPriority);
  const [initialEntry] = useState(feedEntry);
  const [initialCheck] = useState(chatCheck);
  const [originFeed] = useState(communitySource);
  const [originSection] = useState(() => location.pathname.split('/')[1]);
  const [attempt, setAttempt] = useState(0);
  const [image, setImage] = useState<{ source: string | null; tile?: { file: Blob; refresh: RefreshTile }; generation: number; path: string; denied?: boolean } | null>(() => {
    const preview = publicPost && mounted.get(generation + ':' + path);
    return preview ? { source: preview.source, generation, path } : null;
  });
  // Only an already authorized attachment needs to be mounted before paint.
  // Leave ordinary feed downloads and album reads in the passive effect.
  const handoff = useRef<{ path: string; generation: number; blob: Blob; source: string; adopt: () => void } | null>(null);
  useLayoutEffect(() => {
    if (freshRead || !opening || publicPost || attempt) return;
    const previous = handoff.current;
    const blob = previous?.path === path && previous.generation === generation
      ? previous.blob : opening(path, generation);
    if (!blob) return;
    const source = URL.createObjectURL(blob);
    let adopted = false;
    const clear = () => { if (handoff.current === current) handoff.current = null; };
    const current = { path, generation, blob, source, adopt() {
      adopted = true;
      queueMicrotask(clear);
    } };
    handoff.current = current;
    setImage({ source, generation, path });
    // StrictMode can replay the same mount synchronously. Never retain the
    // attachment for a later visit. The reader below owns URL disposal.
    return () => {
      if (adopted) return;
      URL.revokeObjectURL(source);
      queueMicrotask(clear);
    };
  }, [path, generation, publicPost, freshRead, opening, attempt]);
  useEffect(() => {
    const epoch = visibilityEpoch;
    const controller = new AbortController();
    const key = generation + ':' + path;
    const ready = !freshRead && !attempt ? handoff.current : null;
    let entry: LivePhoto | undefined = publicPost ? mounted.get(key)
      : ready?.path === path && ready.generation === generation ? { source: ready.source, blob: ready.blob, readers: 0 } : undefined;
    const subscribers = readers.get(key) ?? new Set<PhotoReader>();
    readers.set(key, subscribers);
    const withdraw = () => {
      dispose();
      album?.delete(key);
      evict(key);
      setImage({ source: null, generation, path, denied: true });
      denied();
    };
    const reader: PhotoReader = { withdraw };
    subscribers.add(reader);
    const dispose = () => {
      if (controller.signal.aborted) return;
      controller.abort();
      subscribers.delete(reader);
      if (!subscribers.size) readers.delete(key);
      if (!entry || --entry.readers) return;
      entry.original?.controller.abort();
      if (mounted.get(key) === entry) {
        mounted.delete(key);
        // A place listing can unmount just as its post dialog comes back.
        // Do not hand off a tile paused or withdrawn by a visibility check.
        const id = path.match(/^\/v1\/posts\/([^/]+)\/media\//)?.[1];
        const state = useWorkspace.getState();
        // Returning to Community from another section mounts a fresh feed.
        // Closing an overlay on the same feed does not grant a new handoff.
        const toFeed = location.pathname === '/community' && (
          ['saved', 'profile', 'u', 'places', 'explore', 'inbox'].includes(originSection) ||
          (originFeed !== undefined && originFeed !== communitySource())
        );
        if (id && !entry.original && epoch === visibilityEpoch && !state.withdrawnPosts.includes(id) && !state.pausedPosts.includes(id) &&
            (toFeed || (originSection === 'places' && location.pathname.startsWith("/posts/")) || /^\/(inbox|today|explore|trips|saved|profile|u|places|guides)(\/|$)/.test(location.pathname)) && !document.hidden &&
            useSession.getState().generation === generation && subscribers.size === 0) {
          retainForReturn(key, entry.full ?? entry.blob, entry.dimensions);
        }
      }
      URL.revokeObjectURL(entry.source);
    };
    if (entry) {
      entry.readers++;
      if (!publicPost && ready) {
        ready.adopt();
        return dispose;
      }
      const { source } = entry;
      queueMicrotask(() => {
        if (!controller.signal.aborted) setImage(current =>
          current?.source === source && current.generation === generation && current.path === path
            ? current : { source, generation, path });
      });
      return dispose;
    }
    const acquire = () => freshRead || storyPortrait
      ? api<Blob>(path, { binary: true, generation, signal: controller.signal, storyPortrait, priority: initialPriority })
      : acquirePhoto(path, generation, publicPost, controller.signal, initialCheck, album?.get(key), attempt ? undefined : initialPriority, tile && !attempt, attempt ? undefined : initialEntry);
    // Do not start a duplicate fallback download during the StrictMode probe.
    const image = !freshRead && opening && !attempt ? Promise.resolve().then(() => {
      controller.signal.throwIfAborted();
      // A later saved tile uses an independent media read even for a public
      // post. The opening may already have checked its bytes against a fresh
      // grant. Consume only that exact post, path and account generation.
      return (publicPost && epoch === visibilityEpoch && !document.hidden
        ? opening(path, generation) : undefined) ?? acquire();
    }) : acquire();
    // Even a late saved tile can offer its own pending transfer. It still
    // needs a fresh grant after the file settles and a matching digest.
    if (indicator.current && !publicPost && !opening && !retryable && !document.hidden) {
      const link = indicator.current.closest('a');
      if (link) markLoading(indicator.current, {
        path, generation, file: image, refresh,
        recover: blob => {
          if (!entry && link.isConnected && epoch === visibilityEpoch && !document.hidden) show(blob);
        },
        active: () => link.isConnected && !controller.signal.aborted && epoch === visibilityEpoch && !document.hidden,
      });
    }
    function refresh(stale: Blob) {
      if (publicPost || !entry || entry.blob !== stale || controller.signal.aborted ||
          document.hidden || epoch !== visibilityEpoch || generation !== useSession.getState().generation) return;
      forgetPublishedPhoto(path, generation);
      URL.revokeObjectURL(entry.source);
      entry = undefined;
      setImage(null);
      const replacement = api<Blob>(path, { binary: true, generation, signal: controller.signal });
      void replacement.then(show, fail);
      return replacement;
    }
    void image.then(show, fail);
    function show(blob: Blob) {
      if (!controller.signal.aborted && generation === useSession.getState().generation) {
        entry = (publicPost && mounted.get(key)) || { source: URL.createObjectURL(blob), readers: 0, blob };
        entry.readers++;
        if (publicPost) {
          if (album && !isFeedPhoto(blob) && epoch === visibilityEpoch && !document.hidden && blob.size <= 1024 * 1024) {
            album.delete(key);
            album.set(key, blob);
            if (album.size > 5) album.delete(album.keys().next().value!);
          }
          evict(key);
          mounted.set(key, entry);
          // A successful viewer retry also repairs a failed, still-mounted
          // public thumbnail. No additional download or cross-visit handoff.
          if (opening && !document.hidden && epoch === visibilityEpoch) {
            for (const subscriber of subscribers) subscriber.recover?.(entry);
          }
        }
        if (freshRead) confirm();
        setImage({ source: entry.source, generation, path, tile: !publicPost && !opening && !retryable ? { file: blob, refresh } : undefined });
      }
    }
    function fail(error: unknown) {
      if (controller.signal.aborted || generation !== useSession.getState().generation) return;
      if (error instanceof TripMateError && [401, 403, 404, 410].includes(error.status)) {
        forgetPublishedPhoto(path, generation);
        for (const subscriber of [...subscribers]) subscriber.withdraw();
        return;
      }
      if (publicPost && !opening && !retryable && initialPriority !== undefined) {
        reader.recover = photo => {
          if (entry || controller.signal.aborted || epoch !== visibilityEpoch ||
              generation !== useSession.getState().generation || document.hidden) return;
          reader.recover = undefined;
          entry = photo;
          entry.readers++;
          setImage({ source: photo.source, generation, path });
        };
      }
      setImage({ source: null, generation, path });
      unavailable();
    }
    return dispose;
  }, [path, generation, publicPost, freshRead, storyPortrait, attempt, originSection, originFeed, initialCheck, initialPriority, initialEntry, album, opening, retryable, tile]);
  // A fresh detail read may show its public feed image immediately. Use
  // the original only if the fitted image needs more physical pixels.
  const [upgrade, setUpgrade] = useState<{ from: string; source: string }>();
  useEffect(() => {
    const element = displayed.current;
    const key = generation + ':' + path;
    const entry = mounted.get(key);
    if (!opening || !publicPost || !element || !image?.source || !entry ||
        entry.source !== image.source || !isFeedPhoto(entry.blob)) return;
    const controller = new AbortController();
    const signal = controller.signal;
    let source: string | undefined;
    let started = false;
    const live = () => !signal.aborted && element.isConnected && !document.hidden &&
      useSession.getState().generation === generation && mounted.get(key) === entry;
    async function improve() {
      if (started || !live() || !element?.naturalWidth || !entry) return;
      const scale = Math.min(element.clientWidth / element.naturalWidth, element.clientHeight / element.naturalHeight);
      if (!scale || (!entry.full && scale * window.devicePixelRatio <= 1)) return;
      started = true;
      try {
        const full = entry.full ?? await readOriginal(entry, key, path, generation);
        if (!full || !live()) return;
        source = URL.createObjectURL(full);
        const decoded = new Image();
        decoded.src = source;
        await decoded.decode();
        if (!live()) return;
        setUpgrade({ from: entry.source, source });
      } catch {
        // A decode failure must not replace a working preview.
        if (live()) entry.full = undefined;
        if (source) URL.revokeObjectURL(source);
      }
    }
    const check = () => { void improve(); };
    const observer = new ResizeObserver(check);
    observer.observe(element);
    element.addEventListener('load', check);
    check();
    return () => {
      controller.abort();
      observer.disconnect();
      element.removeEventListener('load', check);
      if (source) URL.revokeObjectURL(source);
    };
  }, [generation, path, image, opening, publicPost]);
  if (image?.generation !== generation || image.path !== path) return <span ref={indicator} className="tm-photo-status" role="status">{t("Đang tải ảnh…")}</span>;
  if (image.source) {
    // The leading feed image has already passed the viewport check. A second
    // lazy-load gate can stall its local blob while waiting for another frame.
    const eager = opening || initialPriority === 'high' || storyPortrait;
    const cover = initialPriority === 'high' && !!initialEntry;
    const displayedSource=upgrade?.from === image.source ? upgrade.source : image.source;
    const photo = <img ref={opening ? displayed : element => {
      if (element && image.tile) return markSource(element, path, generation, image.tile.file, image.tile.refresh);
    }} src={displayedSource} alt={alt} loading={eager ? 'eager' : 'lazy'} fetchPriority={cover ? 'high' : undefined} onLoad={event => {
      if (publicPost) {
        const entry = mounted.get(generation + ':' + path);
        const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
        if (entry && entry.source === image.source && width && height) entry.dimensions = { width, height };
      }
      onReady?.();
    }} onError={() => {
      const key = generation + ':' + path;
      // Never lend a broken blob to a retry. Existing readers release it on cleanup.
      if (mounted.get(key)?.source === image.source) mounted.delete(key);
      forgetPublishedPhoto(path, generation);
      setImage({ source: null, generation, path });
      onUnavailable?.();
    }} />;
    // Older posts can discover their aspect ratio at load. Reserve the same
    // React slot for the sharp image so adding a tone cannot remount it.
    if (cover) return <>
      {ambient && <span key={displayedSource} ref={paintCoverTone} aria-hidden="true" className="tm-photo-tone" />}
      {photo}
    </>;
    if (ambient) return <>
      <span aria-hidden="true" className="tm-photo-tone" style={{backgroundImage:'url("'+displayedSource+'")'}}/>
      {photo}
    </>;
    return onOpen ? <button type="button" className="tm-memory-open" onClick={onOpen}>{photo}</button> : photo;
  }
  return retryable && !image.denied ? <span className="tm-photo-status tm-photo-retry">
      <span role="status">{t("Chưa tải được ảnh.")}</span>
      <button type="button" className="tm-inline-action" onClick={() => {
        setImage(null);
        setAttempt(value => value + 1);
      }}><RotateCw size={16} aria-hidden="true" />{t("Tải lại ảnh")}</button>
    </span>
    : <span className="tm-photo-status" role="status">{image.denied ? t("Ảnh không còn khả dụng.") : t("Chưa tải được ảnh.")}</span>;
}
