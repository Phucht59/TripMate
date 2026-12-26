// This small, self-hosted script is only attached to the public Explore shell.
// It has no access to a user token. Restrict the overlap to fresh browsers:
// any local persistence, restored navigation or uncertainty takes the normal path.
(async () => {
  if (location.pathname !== '/explore' || location.search || location.hash ||
      history.state?.key || document.hidden || !navigator.onLine ||
      navigator.connection?.saveData || !indexedDB.databases ||
      localStorage.length || sessionStorage.length || (await indexedDB.databases()).length) return;
  const api = document.querySelector('link[rel=preconnect][data-tripmate-api]')?.href;
  if (!api || window.tripmateExploreStarted || document.hidden || location.pathname !== '/explore') return;
  const visit = crypto.randomUUID();
  const path = '/v1/discovery?round=0&limit=12&session='+visit+'_default_v2_0';
  const controller = new AbortController();
  const { signal } = controller;
  const result = fetch(new URL(path, api), {
    credentials:'omit', referrerPolicy:'no-referrer', redirect:'error',
    cache:'no-store', signal, priority:'high',
  }).catch(() => null);
  const cancel = () => {
    if (window.tripmateOpening?.visit === visit) delete window.tripmateOpening;
    controller.abort();
  };
  const timeout = setTimeout(cancel, 5000);
  const events = new AbortController();
  const release = () => {
    clearTimeout(timeout);
    events.abort();
    if (window.tripmateOpening?.visit === visit) delete window.tripmateOpening;
  };
  signal.addEventListener('abort', release, {once:true});
  for (const type of ['pagehide','popstate','visibilitychange']) {
    const target = type === 'visibilitychange' ? document : window;
    target.addEventListener(type, cancel, {signal:events.signal, once:true});
  }
  window.tripmateOpening = {visit, path, result, release, cancel};
})().catch(() => {});
