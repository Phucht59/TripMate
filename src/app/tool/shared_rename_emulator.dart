import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/runtime.dart';
import 'package:tripmate/app/session.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (!kIsWeb || !loopbackOrigin(Uri.base)) throw StateError('Loopback only');
  const project = String.fromEnvironment(
    'TRIPMATE_BROWSER_FIXTURE_PROJECT',
    defaultValue: 'tripmate-unprovisioned-test',
  );
  const review = String.fromEnvironment(
    'TRIPMATE_BROWSER_FIXTURE_REVIEW',
    defaultValue: 'B13B-EMULATOR-ONLY',
  );
  const options = FirebaseOptions(
    apiKey: 'emulator-only',
    appId: '1:100000000000:web:synthetic',
    messagingSenderId: '100000000000',
    projectId: project,
  );
  final runtime = selectSandbox(
    mode: 'CLOUD_SANDBOX',
    project: project,
    emulatorHost: '',
    webOrigin: Uri.base,
    reviewed: const ReviewedSandbox(options: options, review: review),
  );
  runApp(
    SessionGate(
      runtime: runtime,
      review: review,
      connect: () async {
        final app = await Firebase.initializeApp(
          name: project,
          options: options,
        );
        final auth = FirebaseAuth.instanceFor(app: app);
        await auth.useAuthEmulator('127.0.0.1', 9099);
        await auth.setPersistence(Persistence.NONE);
        final db = FirebaseFirestore.instanceFor(app: app);
        db.settings = const Settings(persistenceEnabled: false);
        db.useFirestoreEmulator('127.0.0.1', 8080);
        return (auth: auth, db: db);
      },
    ),
  );
}
