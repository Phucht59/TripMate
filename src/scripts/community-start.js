// Bundled with the first paint hint. Never read account records or send credentials.
(async () => {
  if (location.pathname !== '/community') return;
  const link = document.querySelector('link[rel=preconnect][data-tripmate-api]');
  if (!link?.href) return;
  // Only a deployment with an encrypted public editorial cover sets this
  // hint. It contains neither a post ID nor anything that can display it.
  const cover = link.dataset.tripmateCover;
  if (cover && /^[a-f0-9]{32}$/.test(cover) && window.crypto?.subtle) {
    window.tripmateStartCover = () => {
      if (window.tripmateCover) return window.tripmateCover.tag;
      if (location.pathname !== '/community' || location.search || location.hash ||
          document.hidden || document.prerendering || !navigator.onLine || navigator.connection?.saveData) return;
      const ac = new AbortController();
      const end = () => {
        ac.abort();
        clearTimeout(deadline);
        delete window.tripmateCover;
        delete window.tripmateStartCover;
      };
      const deadline = setTimeout(end, 10000);
      const result = fetch('/assets/edition-' + cover + '.bin', {
        credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', priority:'high', signal:ac.signal,
      }).then(res => res.ok && res.headers.get('content-type')?.startsWith('application/octet-stream')
        ? res.arrayBuffer() : undefined).catch(() => undefined);
      window.tripmateCover = {tag:cover, result, end};
      window.addEventListener('pagehide',end,{once:true,signal:ac.signal});
      document.addEventListener('visibilitychange',end,{once:true,signal:ac.signal});
      return cover;
    };
  }
  const returning = link.dataset?.tripmateGuest === 'returning';
  const preferencesOnly = () => !localStorage.length || (returning && localStorage.length ===
    Number(localStorage.getItem('tripmate.theme') !== null) + Number(localStorage.getItem('tripmate.language') !== null));
  const fresh = () => location.pathname === '/community' && !location.search && !location.hash &&
    !window.tripmateCommunityStarted && !document.hidden && !document.prerendering &&
    navigator.onLine && !navigator.connection?.saveData && !history.state?.key &&
    !sessionStorage.length && preferencesOnly();
  if (!fresh() || !indexedDB.databases) return;
  const databases = await indexedDB.databases();
  if (!fresh()) return;
  if (databases.length) {
    // Firebase leaves an empty v1 store even for a guest. Only count rows.
    // Unknown schemas, blocked storage and upgrades defer to the normal SDK.
    const name = 'firebaseLocalStorageDb';
    if (!returning || !databases.some(db => db.name === name && db.version === 1) ||
        databases.some(db => db.name !== name && db.name !== 'firebase-heartbeat-database')) return;
    const empty = await new Promise(resolve => {
      const request = indexedDB.open(name);
      request.onblocked = request.onerror = () => resolve(false);
      request.onupgradeneeded = () => { request.transaction.abort(); resolve(false); };
      request.onsuccess = () => {
        const db = request.result;
        const store = 'firebaseLocalStorage';
        try {
          if (!fresh() || db.version !== 1 || db.objectStoreNames.length !== 1 || db.objectStoreNames[0] !== store) return resolve(false);
          const tx = db.transaction(store, 'readonly');
          const count = tx.objectStore(store).count();
          tx.onabort = tx.onerror = () => resolve(false);
          tx.oncomplete = () => resolve(count.result === 0);
        } catch { resolve(false); } finally { db.close(); }
      };
    });
    if (!empty || !fresh()) return;
  }
  window.tripmateCommunityStarted = true;
  const path = '/v1/community?mode=for-you';
  const controller = new AbortController();
  const events = new AbortController();
  const packet = window.tripmateStartCover?.();
  const result = fetch(new URL(path, link.href), {
    headers:{Accept:'application/vnd.tripmate.feed-photo;album=first' + (packet ? ';cover=' + packet : '')},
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
