import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'app/afterglow.dart';
import 'app/runtime.dart';
import 'app/session.dart';
import 'app/shell.dart';
import 'features/offline/platform.dart';
import 'features/offline/service.dart';

const mode = String.fromEnvironment('TRIPMATE_MODE');
const host = String.fromEnvironment('TRIPMATE_HOST', defaultValue: '127.0.0.1');

Future<RuntimeServices> _connect(RuntimeIdentity runtime, bool android) async {
  final demoApp = await Firebase.initializeApp(
    name: android ? defaultFirebaseAppName : null,
    demoProjectId: runtime.project,
  );
  if (demoApp.options.projectId != runtime.project) {
    throw StateError('Unexpected project');
  }
  final auth = FirebaseAuth.instanceFor(app: demoApp);
  await auth.useAuthEmulator(
    runtime.emulatorHost!,
    9099,
    automaticHostMapping: false,
  );
  final db = FirebaseFirestore.instanceFor(app: demoApp);
  db.settings = const Settings(persistenceEnabled: false);
  db.useFirestoreEmulator(
    runtime.emulatorHost!,
    8080,
    automaticHostMapping: false,
  );
  if (kIsWeb) await auth.setPersistence(Persistence.NONE);
  await auth
      .signOut(); // B03 online authority starts signed out in every process.
  return (auth: auth, db: db);
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final origin = kIsWeb ? Uri.base : null;
  if (origin != null && !loopbackOrigin(origin)) {
    blocked('This foundation requires a loopback web origin.');
    return;
  }
  if (mode == 'LOCAL_UI_PREVIEW') {
    runApp(const ProviderScope(child: TripMateShellApp()));
    return;
  }
  final android = !kIsWeb && defaultTargetPlatform == TargetPlatform.android;
  final RuntimeIdentity runtime;
  try {
    runtime = selectFixture(
      mode: mode,
      host: host,
      android: android,
      webOrigin: origin,
    );
  } on FormatException {
    blocked(
      'Unsupported environment. The local fixture requires its Emulator.',
    );
    return;
  }
  PreparedDownloads? downloads;
  try {
    downloads = await openPreparedDownloads(
      runtime.namespace,
      browserEnabled:
          afterglowEnabled &&
          const bool.fromEnvironment('TRIPMATE_AFTERGLOW_OFFLINE'),
    );
  } catch (_) {
    // A failure of device storage leaves the normal online login available.
  }
  runApp(
    SessionGate(
      runtime: runtime,
      connect: () => _connect(runtime, android),
      downloads: downloads,
      fixtures: {
        for (final role in ['owner', 'member', 'other', 'outsider'])
          role: (
            email: '$role@tripmate.test',
            password: 'TripMateFixtureOnly-2026',
          ),
      },
    ),
  );
}
