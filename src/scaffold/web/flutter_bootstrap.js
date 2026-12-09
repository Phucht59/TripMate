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
  window.firebase_auth = auth;
  window.firebase_firestore = firestore;
  await _flutter.loader.load();
}

startTripMate().catch(() => {
  document.body.textContent = 'TripMate could not load its local web assets.';
});
