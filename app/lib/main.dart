import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'app/design.dart';
import 'app/shell.dart';
import 'features/discovery/repository.dart';
import 'features/trips/repository.dart';
import 'features/trips/edit_repository.dart';

const mode = String.fromEnvironment('TRIPMATE_MODE', defaultValue: 'UNSET');
const host = String.fromEnvironment('TRIPMATE_HOST', defaultValue: '127.0.0.1');
const project = 'demo-tripmate-foundation';
const fixturePassword = 'TripMateFixtureOnly-2026'; // Synthetic only.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (kIsWeb && !['127.0.0.1', 'localhost'].contains(Uri.base.host)) {
    blocked('This foundation requires a loopback web origin.');
    return;
  }
  if (mode == 'LOCAL_UI_PREVIEW') {
    runApp(const ProviderScope(child: TripMateShellApp()));
    return;
  }
  final android = !kIsWeb && defaultTargetPlatform == TargetPlatform.android;
  if (mode != 'LOCAL_FIXTURE' ||
      !(host == '127.0.0.1' || (android && host == '10.0.2.2'))) {
    blocked('Unsupported environment. Cloud and LAN are disabled.');
    return;
  }
  try {
    // The native Firestore delegate looks up the default Firebase app.
    final demoApp = await Firebase.initializeApp(
      name: android ? defaultFirebaseAppName : null,
      demoProjectId: project,
    );
    if (demoApp.options.projectId != project) {
      throw StateError('Unexpected project');
    }
    final auth = FirebaseAuth.instanceFor(app: demoApp);
    await auth.useAuthEmulator(host, 9099, automaticHostMapping: false);
    final db = FirebaseFirestore.instanceFor(app: demoApp);
    db.settings = const Settings(persistenceEnabled: false);
    db.useFirestoreEmulator(host, 8080, automaticHostMapping: false);
    if (kIsWeb) await auth.setPersistence(Persistence.NONE);
    await auth.signOut(); // No retained fixture session on process start.
    runApp(_Gate(auth: auth, db: db));
  } catch (_) {
    blocked(
      'Local emulator bootstrap failed. Check the local host and SDK; no cloud fallback.',
    );
  }
}

void blocked(String reason) => runApp(
  MaterialApp(
    home: Scaffold(body: Center(child: Text(reason))),
  ),
);

class _Gate extends StatefulWidget {
  const _Gate({required this.auth, required this.db});

  final FirebaseAuth auth;
  final FirebaseFirestore db;
  @override
  State<_Gate> createState() => _GateState();
}

class _GateState extends State<_Gate> {
  String? role;
  FirestoreDiscovery? discovery;
  String message = 'Select a seeded fictional account. No real sign-in.';
  bool busy = false;
  Future<void> signIn(String selected) async {
    setState(() {
      busy = true;
      message = 'Checking local membership...';
    });
    try {
      final auth = widget.auth;
      await auth.signOut();
      final user = (await auth.signInWithEmailAndPassword(
        email: '$selected@tripmate.test',
        password: fixturePassword,
      )).user;
      if (user == null) throw StateError('No fixture user');
      final member = await widget.db
          .doc('members/${user.uid}')
          .get(const GetOptions(source: Source.server));
      if (member.data()?['enabled'] != true ||
          auth.currentUser?.uid != user.uid) {
        throw StateError('Denied');
      }
      if (mounted) {
        setState(() {
          role = selected;
          discovery = FirestoreDiscovery(
            widget.db,
            user.uid,
            member.data()?['profileId'] as String? ?? '',
          );
          busy = false;
        });
      }
    } catch (_) {
      try {
        await widget.auth.signOut();
      } catch (_) {
        /* gate remains closed */
      }
      if (mounted) {
        setState(() {
          role = null;
          discovery = null;
          busy = false;
          message = 'Access unavailable. Seed the demo and check membership/emulator.';
        });
      }
    }
  }

  Future<void> signOut() async {
    // Remove the shell immediately; no sensitive records are retained in this spike.
    setState(() {
      role = null;
      discovery = null;
      busy = true;
      message = 'Ending fixture session...';
    });
    try {
      await widget.auth.signOut();
    } catch (_) {
      /* remain signed out in UI */
    } finally {
      if (mounted) {
        setState(() {
          busy = false;
          message = 'Select a seeded fictional account.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (role != null) {
      return ProviderScope(
        key: ValueKey(role),
        overrides: [
          discoveryProvider.overrideWithValue(discovery),
          tripsProvider.overrideWithValue(
            FirestoreTrips(widget.db, discovery!.uid),
          ),
          tripEditsProvider.overrideWithValue(
            FirestoreTripEdits(widget.db, discovery!.uid),
          ),
        ],
        child: TripMateShellApp(onSignOut: signOut),
      );
    }
    return MaterialApp(
      theme: Editorial.theme(),
      home: Scaffold(
        appBar: AppBar(title: const Text('TripMate local fixture')),
        body: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(message, textAlign: TextAlign.center),
                  const SizedBox(height: 16),
                  for (final r in ['owner', 'member', 'outsider'])
                    Padding(
                      padding: const EdgeInsets.all(4),
                      child: OutlinedButton(
                        onPressed: busy ? null : () => signIn(r),
                        child: Text('Fixture $r'),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
