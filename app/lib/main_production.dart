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
  if (!kIsWeb) {
    blocked('The production release currently supports desktop web only.');
    return;
  }

  final options = FirebaseOptions(
    apiKey: apiKey,
    appId: appId,
    messagingSenderId: messagingSenderId,
    projectId: project,
    authDomain: authDomain.isEmpty ? '$project.firebaseapp.com' : authDomain,
    storageBucket: storageBucket.isEmpty ? null : storageBucket,
    measurementId: measurementId.isEmpty ? null : measurementId,
  );
  final RuntimeIdentity runtime;
  try {
    runtime = selectProduction(
      mode: mode,
      project: project,
      webOrigin: Uri.tryParse(Uri.base.origin),
      options: options,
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
        await auth.setPersistence(Persistence.LOCAL);
        return (auth: auth, db: db);
      },
    ),
  );
}
