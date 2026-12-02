import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import 'app/runtime.dart';
import 'app/session.dart';
import 'app/pilot_diagnostics.dart';

// Change only as part of the documented, explicitly approved B13B admission.
const ReviewedSandbox? _admittedSandbox = null;

Future<void> main() => startCloudSandbox(_admittedSandbox);

Future<void> startCloudSandbox(ReviewedSandbox? admission) async {
  WidgetsFlutterBinding.ensureInitialized();
  if (admission == null ||
      !const bool.fromEnvironment('TRIPMATE_SANDBOX_WEB_PROFILE')) {
    blocked('Cloud sandbox admission is closed.');
    return;
  }
  final RuntimeIdentity runtime;
  try {
    runtime = selectSandbox(
      mode: const String.fromEnvironment('TRIPMATE_MODE'),
      project: const String.fromEnvironment('TRIPMATE_PROJECT'),
      emulatorHost: const String.fromEnvironment('TRIPMATE_HOST'),
      webOrigin: kIsWeb ? Uri.base : null,
      reviewed: admission,
    );
  } on FormatException {
    blocked('Cloud sandbox admission is closed.');
    return;
  }
  startPilotDiagnostics();
  runApp(
    SessionGate(
      runtime: runtime,
      review: admission.review,
      connect: () async {
        final app = await Firebase.initializeApp(
          name: runtime.project,
          options: admission.options,
        );
        if (app.options.projectId != runtime.project) {
          throw StateError('Unexpected sandbox project');
        }
        final auth = FirebaseAuth.instanceFor(app: app);
        final db = FirebaseFirestore.instanceFor(app: app);
        db.settings = const Settings(persistenceEnabled: false);
        await auth.setPersistence(Persistence.NONE);
        await auth.signOut();
        return (auth: auth, db: db);
      },
    ),
  );
}
