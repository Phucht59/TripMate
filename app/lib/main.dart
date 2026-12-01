import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'app/design.dart';
import 'app/shell.dart';
import 'features/discovery/repository.dart';
import 'features/offline/authority.dart';
import 'features/offline/package.dart';
import 'features/offline/platform.dart';
import 'features/offline/service.dart';
import 'features/offline/status.dart';
import 'features/privacy/recovery.dart';
import 'features/social/repository.dart';
import 'features/sharing/repository.dart';
import 'features/trips/edit_repository.dart';
import 'features/trips/repository.dart';

const mode = String.fromEnvironment('TRIPMATE_MODE', defaultValue: 'UNSET');
const host = String.fromEnvironment('TRIPMATE_HOST', defaultValue: '127.0.0.1');
const project = 'demo-tripmate-foundation';
const fixturePassword = 'TripMateFixtureOnly-2026'; // Synthetic fixtures only.
typedef _Online = ({FirebaseAuth auth, FirebaseFirestore db});

Future<_Online> _connect(bool android) async {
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
  await auth
      .signOut(); // B03 online authority starts signed out in every process.
  return (auth: auth, db: db);
}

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
  PreparedDownloads? downloads;
  try {
    downloads = await openPreparedDownloads('$mode/$project');
  } catch (_) {
    // A failure of device storage leaves the normal online login available.
  }
  runApp(_Gate(() => _connect(android), downloads));
}

void blocked(String reason) => runApp(
  MaterialApp(
    home: Scaffold(body: Center(child: Text(reason))),
  ),
);

class _Gate extends StatefulWidget {
  const _Gate(this.connect, this.downloads);
  final Future<_Online> Function() connect;
  final PreparedDownloads? downloads;

  @override
  State<_Gate> createState() => _GateState();
}

class _GateState extends State<_Gate> with WidgetsBindingObserver {
  _Online? online;
  FirestoreDiscovery? discovery;
  FirestoreTrips? trips;
  PreparedAccess? access;
  Timer? expiration;
  bool storageBlocked = false;
  String message = 'Select a seeded fictional account. No real sign-in.';
  bool busy = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    expiration?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused && access?.offline == true) {
      unawaited(lockDownloads());
    }
  }

  Future<void> signIn(String selected) async {
    setState(() {
      busy = true;
      message = 'Checking local membership...';
    });
    try {
      final connected = online ??= await widget.connect();
      final auth = connected.auth;
      await auth.signOut();
      final user = (await auth.signInWithEmailAndPassword(
        email: '$selected@tripmate.test',
        password: fixturePassword,
      )).user;
      if (user == null) throw StateError('Denied');
      final membership = connected.db.doc('members/${user.uid}');
      DocumentSnapshot<TripData>? member;
      try {
        member = await membership.get(FirestoreTrips.server);
      } on FirebaseException catch (error) {
        if (error.code == 'permission-denied') {
          await widget.downloads?.revokePrincipal(user.uid);
        }
        rethrow;
      }
      if (member.data()?['enabled'] != true ||
          auth.currentUser?.uid != user.uid) {
        await widget.downloads?.revokePrincipal(user.uid);
        throw StateError('Denied');
      }
      final newTrips = FirestoreTrips(
        connected.db,
        user.uid,
        journal: OperationJournal(connected.db, user.uid),
      );
      PreparedAccess? prepared;
      final downloads = widget.downloads;
      if (downloads != null && !storageBlocked) {
        try {
          await downloads.admitPrincipal(user.uid);
          final authority = FirestorePreparedAuthority(
            newTrips,
            () => auth.currentUser?.uid,
          );
          await downloads.reconcile(authority);
          prepared = PreparedAccess(downloads, user.uid, authority: authority);
        } catch (_) {
          storageBlocked = true;
          await downloads.lock();
        }
      }
      if (!mounted) return;
      setState(() {
        discovery = FirestoreDiscovery(
          connected.db,
          user.uid,
          member?.data()?['profileId'] as String? ?? '',
        );
        trips = newTrips;
        access = prepared;
        busy = false;
      });
    } catch (_) {
      try {
        await online?.auth.signOut();
      } catch (_) {
        // The local login gate remains closed.
      }
      if (mounted) {
        setState(() {
          busy = false;
          message = 'Access unavailable. Seed the demo and check membership/emulator.';
        });
      }
    }
  }

  Future<void> unlockDownloads() async {
    setState(() {
      busy = true;
      message = 'Checking prepared downloads…';
    });
    try {
      final downloads = widget.downloads!;
      final session = await downloads.unlock();
      if (!session.hasTrips) {
        await downloads.lock();
        final states = session.entries.values.map((entry) => entry.state);
        throw DownloadFailure(
          states.contains(DownloadState.invalid)
              ? DownloadIssue.invalid
              : states.contains(DownloadState.restricted)
              ? DownloadIssue.restricted
              : DownloadIssue.notPrepared,
        );
      }
      if (!mounted) return;
      final principal = session.grant.scope.principal;
      var oldest = session.grant.issued;
      for (final entry in session.entries.values) {
        final saved = entry.package?.savedAt;
        if (saved != null && saved.isBefore(oldest)) oldest = saved;
      }
      expiration?.cancel();
      expiration = Timer(
        oldest.add(authorizationLifetime).difference(downloads.clock()),
        () => unawaited(lockDownloads()),
      );
      setState(() {
        access = PreparedAccess(downloads, principal);
        busy = false;
      });
    } on DownloadFailure catch (failure) {
      if (mounted) {
        setState(() {
          busy = false;
          message = failure.message;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          busy = false;
          message = 'Prepared downloads cannot be opened on this device.';
        });
      }
    }
  }

  Future<void> lockDownloads() async {
    if (access?.offline != true || !mounted) return;
    expiration?.cancel();
    setState(() {
      access = null;
      busy = true;
      message = 'Locking prepared downloads…';
    });
    try {
      await widget.downloads?.lock();
    } finally {
      if (mounted) {
        setState(() {
          busy = false;
          message = 'Prepared downloads locked.';
        });
      }
    }
  }

  void reconnect() {
    expiration?.cancel();
    setState(() {
      access = null;
      message = 'Sign in to check the current trip and download permissions.';
    });
  }

  Future<void> signOut() async {
    expiration?.cancel();
    setState(() {
      discovery = null;
      trips = null;
      access = null;
      busy = true;
      message = 'Ending fixture session...';
    });
    try {
      await widget.downloads?.signOut();
    } catch (_) {
      storageBlocked = true;
    } finally {
      try {
        await online?.auth.signOut();
      } catch (_) {
        // The local login gate is closed.
      }
    }
    if (mounted) {
      setState(() {
        busy = false;
        message = storageBlocked
            ? 'Signed out. Prepared storage is unavailable.'
            : 'Select a seeded fictional account.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (trips case final onlineTrips?) {
      return ProviderScope(
        key: ValueKey('online/${onlineTrips.uid}'),
        overrides: [
          discoveryProvider.overrideWithValue(discovery),
          tripsProvider.overrideWithValue(onlineTrips),
          tripEditsProvider.overrideWithValue(
            FirestoreTripEdits(
              onlineTrips.db,
              onlineTrips.uid,
              journal: onlineTrips.journal,
            ),
          ),
          operationJournalProvider.overrideWithValue(onlineTrips.journal),
          preparedAccessProvider.overrideWithValue(access),
          socialProvider.overrideWithValue(
            FirestoreSocial(onlineTrips.db, onlineTrips.uid),
          ),
          sharingProvider.overrideWithValue(
            FirestoreSharing(onlineTrips.db, onlineTrips.uid),
          ),
        ],
        child: TripMateShellApp(onSignOut: signOut),
      );
    }
    final offline = access;
    if (offline?.offline == true) {
      return ProviderScope(
        key: ValueKey('offline/${offline!.principal}'),
        overrides: [
          tripsProvider.overrideWithValue(
            PreparedTripRepository(offline.downloads, offline.principal),
          ),
          preparedAccessProvider.overrideWithValue(offline),
        ],
        child: TripMateShellApp(
          onSignOut: signOut,
          onLock: lockDownloads,
          onReconnect: reconnect,
        ),
      );
    }
    return MaterialApp(
      theme: Editorial.theme(),
      home: Scaffold(
        appBar: AppBar(title: const Text('TripMate local fixture')),
        body: Center(
          child: SingleChildScrollView(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(message, textAlign: TextAlign.center),
                    const SizedBox(height: 16),
                    if (widget.downloads != null && !storageBlocked)
                      FilledButton.icon(
                        onPressed: busy ? null : unlockDownloads,
                        icon: const Icon(Icons.offline_pin_outlined),
                        label: const Text('Open prepared trips'),
                      ),
                    for (final role in ['owner', 'member', 'other', 'outsider'])
                      Padding(
                        padding: const EdgeInsets.all(4),
                        child: OutlinedButton(
                          onPressed: busy ? null : () => signIn(role),
                          child: Text('Fixture $role'),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
