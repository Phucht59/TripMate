import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import 'app/runtime.dart';
import 'app/session.dart';

const mode = String.fromEnvironment('TRIPMATE_MODE');
const project = String.fromEnvironment('TRIPMATE_PROJECT');
const apiKey = String.fromEnvironment('TRIPMATE_FIREBASE_API_KEY');
const appId = String.fromEnvironment('TRIPMATE_FIREBASE_APP_ID');
const messagingSenderId = String.fromEnvironment(
  'TRIPMATE_FIREBASE_MESSAGING_SENDER_ID',
);
const authDomain = String.fromEnvironment('TRIPMATE_FIREBASE_AUTH_DOMAIN');
const storageBucket = String.fromEnvironment(
  'TRIPMATE_FIREBASE_STORAGE_BUCKET',
);
const measurementId = String.fromEnvironment(
  'TRIPMATE_FIREBASE_MEASUREMENT_ID',
);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final supportedMobile =
      !kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.android ||
          defaultTargetPlatform == TargetPlatform.iOS);
  if (!kIsWeb && !supportedMobile) {
    blocked(
      'Production release currently supports Web, Android, and iOS.',
    );
    return;
  }

  final options = FirebaseOptions(
    apiKey: apiKey,
    appId: appId,
    messagingSenderId: messagingSenderId,
    projectId: project,
    authDomain: kIsWeb && Uri.base.host == 'heytripmate.me'
        ? 'heytripmate.me'
        : (authDomain.isEmpty ? '$project.firebaseapp.com' : authDomain),
    storageBucket: storageBucket.isEmpty ? null : storageBucket,
    measurementId: measurementId.isEmpty ? null : measurementId,
  );
  final RuntimeIdentity runtime;
  try {
    runtime = selectProduction(
      mode: mode,
      project: project,
      webOrigin: kIsWeb ? Uri.tryParse(Uri.base.origin) : null,
      options: options,
      isWeb: kIsWeb,
    );
  } on FormatException {
    blocked('Production configuration or HTTPS origin is invalid.');
    return;
  }

  runApp(
    SessionGate(
      runtime: runtime,
      connect: () async {
        final app = await Firebase.initializeApp(options: options);
        if (app.options.projectId != runtime.project) {
          throw StateError('Unexpected Firebase project');
        }
        final auth = FirebaseAuth.instanceFor(app: app);
        final db = FirebaseFirestore.instanceFor(app: app);
        db.settings = const Settings(persistenceEnabled: false);
        if (kIsWeb) {
          await auth.setPersistence(Persistence.LOCAL);
        }
        return (auth: auth, db: db);
      },
    ),
  );
}
