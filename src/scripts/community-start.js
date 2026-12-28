// Bundled with the first paint hint. Never inspect user data or send credentials.
(async () => {
  const fresh = () => location.pathname === '/community' && !location.search && !location.hash &&
    !window.tripmateCommunityStarted && !document.hidden && !document.prerendering &&
    navigator.onLine && !navigator.connection?.saveData && !history.state?.key &&
    !localStorage.length && !sessionStorage.length;
  if (!fresh() || !indexedDB.databases || (await indexedDB.databases()).length || !fresh()) return;
  const api = document.querySelector('link[rel=preconnect][data-tripmate-api]')?.href;
  if (!api) return;
  window.tripmateCommunityStarted = true;
  const path = '/v1/community?mode=for-you';
  const controller = new AbortController();
  const events = new AbortController();
  const result = fetch(new URL(path, api), {
    headers:{Accept:'application/vnd.tripmate.feed-photo;album=first'},
    credentials:'omit', referrerPolicy:'no-referrer', redirect:'error',
    cache:'no-store', signal:controller.signal, priority:'high',
  }).catch(() => null);
  const release = () => {
    clearTimeout(timeout);
    events.abort();
    delete window.tripmateGuestFeed;
  };
  const cancel = () => {
    release();
    controller.abort();
  };
  // Leave a failed handoff for the first reader on timeout, so it can surface
  // a retry action instead of issuing a second automatic request.
  const timeout = setTimeout(() => {
    controller.abort();
    window.tripmateGuestFeed.result = Promise.resolve(null);
  }, 12000);
  window.tripmateGuestFeed = {path,result,release,cancel};
  for (const type of ['pagehide','popstate','visibilitychange']) {
    const target = type === 'visibilitychange' ? document : window;
    target.addEventListener(type, cancel, {signal:events.signal, once:true});
  }
})().catch(() => {});
