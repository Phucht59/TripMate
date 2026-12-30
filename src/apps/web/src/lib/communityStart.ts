declare global {
  interface Window {
    tripmateCommunityStarted?: boolean;
    tripmateStartCover?: () => string | undefined;
    tripmateCover?: {tag:string; result:Promise<ArrayBuffer|undefined>; end:()=>void};
    tripmateGuestFeed?: {
      path: string;
      result: Promise<Response | null>;
      release: () => void;
      cancel: () => void;
    };
  }
}

export const openingFeedPath = '/v1/community?mode=for-you';

// A late IndexedDB check must not start a second read after auth resolves.
export function settleGuestFeed(signedIn: boolean) {
  if (typeof window === 'undefined') return;
  window.tripmateCommunityStarted = true;
  if (signedIn) window.tripmateGuestFeed?.cancel();
}

export function takeGuestFeed(path: string, guest: boolean, signal: AbortSignal) {
  if (typeof window === 'undefined') return;
  window.tripmateCommunityStarted = true;
  const entry = window.tripmateGuestFeed;
  if (!entry) return;
  if (!guest || document.hidden || location.pathname !== '/community' || location.search ||
      location.hash || path !== openingFeedPath || entry.path !== path) {
    entry.cancel();
    return;
  }
  entry.release();
  signal.addEventListener('abort', entry.cancel, {once:true});
  return entry.result;
}
