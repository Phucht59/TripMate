{{flutter_js}}
{{flutter_build_config}}

async function startTripMate() {
  const preparedWeb = Boolean(document.querySelector('meta[name="tripmate-prepared-web"]'));
  if (preparedWeb) {
    const browserVault = await import('./afterglow/prepared-vault.js');
    window.tripMateOpenPreparedVault = browserVault.openPreparedVault;
    window.tripMateOfflineShellReady = async () => false;
    if (navigator.serviceWorker) {
      const installed = navigator.serviceWorker.register('./afterglow-prepared-worker.js')
        .then(() => navigator.serviceWorker.ready)
        .then(() => true, () => false);
      window.tripMateOfflineShellReady = () => new Promise(resolve => {
        const timer = setTimeout(() => resolve(false), 8000);
        installed.then(ready => { clearTimeout(timer); resolve(ready); });
      });
    }
  }
  const [core, auth, firestore] = await Promise.all([
    import('./firebase-sdk/firebase-app.js'),
    import('./firebase-sdk/firebase-auth.js'),
    import('./firebase-sdk/firebase-firestore-pipelines.js'),
  ]);
  // FlutterFire reuses these modules instead of loading them from the CDN.
  window.firebase_core = core;
  window.firebase_auth = {
    ...auth,
    initializeAuth(app, options) {
      const client = auth.initializeAuth(app, options);
      if (app.options.projectId === 'demo-tripmate-v71-accounts' &&
          ['127.0.0.1', 'localhost'].includes(location.hostname)) {
        // Connect before FlutterFire waits for restoration of a saved user.
        auth.connectAuthEmulator(client, 'http://127.0.0.1:9099', { disableWarnings: true });
      }
      return client;
    },
    connectAuthEmulator(client, url, options) {
      // The app marks the local environment without laying a banner over navigation.
      const local = new URL(url).origin === 'http://127.0.0.1:9099';
      return auth.connectAuthEmulator(client, url, local
        ? { ...options, disableWarnings: true }
        : options);
    },
  };
  window.firebase_firestore = firestore;
  await _flutter.loader.load(preparedWeb ? { config: { canvasKitVariant: 'full' } } : {});
}

startTripMate().catch(() => {
  document.body.textContent = 'TripMate could not load its local web assets.';
});
