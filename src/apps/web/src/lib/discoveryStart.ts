declare global {
  interface Window {
    tripmateExploreStarted?: boolean;
    tripmateOpening?: {
      visit: string;
      path: string;
      result: Promise<Response | null>;
      release: () => void;
      cancel: () => void;
    };
  }
}

// The same session seed must be used for follow-up pages and refreshes.
export function discoveryVisitId() {
  if (typeof window === 'undefined') return crypto.randomUUID();
  window.tripmateExploreStarted = true;
  return window.tripmateOpening?.visit ?? crypto.randomUUID();
}

// Consume a response exactly once and only from the matching guest visit.
// The normal API client handles status, generation, timeout and JSON parsing.
export function takeDiscoveryStart(path: string, guest: boolean, signal: AbortSignal) {
  const entry = typeof window === 'undefined' ? undefined : window.tripmateOpening;
  if (!entry) return;
  if (!guest || document.hidden || location.pathname !== '/explore' || entry.path !== path) {
    entry.cancel();
    return;
  }
  entry.release();
  signal.addEventListener('abort', entry.cancel, { once: true });
  return entry.result;
}
