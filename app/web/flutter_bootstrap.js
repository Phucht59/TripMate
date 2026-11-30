{{flutter_js}}
{{flutter_build_config}}

async function startTripMate() {
  const [core, auth, firestore] = await Promise.all([
    import('./firebase-sdk/firebase-app.js'),
    import('./firebase-sdk/firebase-auth.js'),
    import('./firebase-sdk/firebase-firestore-pipelines.js'),
  ]);
  // FlutterFire reuses these modules instead of loading them from the CDN.
  window.firebase_core = core;
  window.firebase_auth = {
    ...auth,
    connectAuthEmulator(client, url, options) {
      // The app marks the local environment without laying a banner over navigation.
      const local = new URL(url).origin === 'http://127.0.0.1:9099';
      return auth.connectAuthEmulator(client, url, local
        ? { ...options, disableWarnings: true }
        : options);
    },
  };
  window.firebase_firestore = firestore;
  await _flutter.loader.load();
}

startTripMate().catch(() => {
  document.body.textContent = 'TripMate could not load its local web assets.';
});
