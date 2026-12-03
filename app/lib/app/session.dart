import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'design.dart';
import 'pilot_diagnostics.dart';
import 'shell.dart';
import '../features/discovery/repository.dart';
import '../features/offline/authority.dart';
import '../features/offline/package.dart';
import '../features/offline/service.dart';
import '../features/offline/status.dart';
import '../features/privacy/recovery.dart';
import '../features/social/repository.dart';
import '../features/sharing/repository.dart';
import '../features/trips/edit_repository.dart';
import '../features/trips/repository.dart';

import 'runtime.dart';

void blocked(String reason) => runApp(
  MaterialApp(
    home: Scaffold(body: Center(child: Text(reason))),
  ),
);

typedef RuntimeServices = ({FirebaseAuth auth, FirebaseFirestore db});
typedef Credentials = ({String email, String password});

class SessionGate extends StatefulWidget {
  const SessionGate({
    required this.runtime,
    required this.connect,
    this.downloads,
    this.fixtures = const {},
    this.review,
    super.key,
  });
  final RuntimeIdentity runtime;
  final Future<RuntimeServices> Function() connect;
  final PreparedDownloads? downloads;
  final Map<String, Credentials> fixtures;
  final String? review;

  @override
  State<SessionGate> createState() => _GateState();
}

class _GateState extends State<SessionGate> with WidgetsBindingObserver {
  RuntimeServices? online;
  FirestoreDiscovery? discovery;
  FirestoreTrips? trips;
  PreparedAccess? access;
  Timer? expiration;
  StreamSubscription<User?>? pilotAuth;
  StreamSubscription<User?>? fixtureAuth;
  String? onlineLocation;
  bool storageBlocked = false;
  final email = TextEditingController();
  final password = TextEditingController();
  late String message = loginPrompt;
  bool get fixture => widget.runtime.fixture;
  bool get fixtureWeb => fixture && kIsWeb;
  String get loginPrompt => fixture
      ? 'Choose a fictional account to open its trips and profile.'
      : 'Sign in with an admitted synthetic identity.';
  bool busy = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    expiration?.cancel();
    unawaited(pilotAuth?.cancel());
    unawaited(fixtureAuth?.cancel());
    email.dispose();
    password.dispose();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused && access?.offline == true) {
      unawaited(lockDownloads());
    }
  }

  Future<void> signIn(Credentials credentials) async {
    if (busy) return;
    pilotTrace('gate', 'checking');
    setState(() {
      busy = true;
      message = 'Checking membership…';
    });
    try {
      final connected = online ??= await widget.connect();
      final auth = connected.auth;
      if (pilotDiagnosticsEnabled) {
        pilotAuth ??= auth.authStateChanges().listen(
          (user) => pilotTrace('auth', user == null ? 'signedOut' : 'signedIn'),
          onError: (Object error) => pilotTrace('auth', 'error', error: error),
        );
      }
      await auth.signOut();
      final user =
          (await auth
                  .signInWithEmailAndPassword(
                    email: credentials.email,
                    password: credentials.password,
                  )
                  .timeout(const Duration(seconds: 10)))
              .user;
      if (mounted) password.clear();
      if (user == null) throw StateError('Denied');
      pilotTrace('auth', 'completed');
      final membership = connected.db.doc('members/${user.uid}');
      late final DocumentSnapshot<TripData> member;
      try {
        member = await pilotDocument(
          'membership',
          membership
              .get(FirestoreTrips.server)
              .timeout(const Duration(seconds: 6)),
        );
        if (member.metadata.isFromCache || member.metadata.hasPendingWrites) {
          throw StateError('Membership requires a current server response');
        }
        if (!fixture) {
          final admission = await pilotDocument(
            'admission',
            connected.db
                .doc('runtimeAdmission/current')
                .get(FirestoreTrips.server)
                .timeout(const Duration(seconds: 6)),
          );
          if (admission.metadata.isFromCache ||
              admission.metadata.hasPendingWrites ||
              admission.data()?['project'] != widget.runtime.project ||
              admission.data()?['review'] != widget.review ||
              admission.data()?['sparkApproved'] != true) {
            throw StateError('Sandbox admission unavailable');
          }
        }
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
        journal: OperationJournal(
          connected.db,
          user.uid,
          runtime: widget.runtime,
        ),
        fixture: fixture,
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
      if (auth.currentUser?.uid != user.uid) {
        throw StateError('Session ended during sign-in');
      }
      pilotTrace('gate', 'admitted');
      newTrips.journal?.reconcileAfterSignIn();
      final location = fixtureWeb ? Uri.tryParse(Uri.base.fragment) : null;
      setState(() {
        onlineLocation =
            location != null &&
                !location.hasScheme &&
                !location.hasAuthority &&
                !location.hasFragment &&
                location.path.startsWith('/') &&
                location.path != '/'
            ? location.toString()
            : null;
        discovery = FirestoreDiscovery(
          connected.db,
          user.uid,
          member.data()?['profileId'] as String? ?? '',
          fixture: fixture,
        );
        trips = newTrips;
        access = prepared;
        busy = false;
      });
      if (fixture) watchFixtureAccount(auth, newTrips);
    } catch (error) {
      pilotTrace('gate', 'rejected', error: error);
      if (mounted) password.clear();
      try {
        await online?.auth.signOut();
      } catch (_) {
        // The local login gate remains closed.
      }
      if (mounted) {
        setState(() {
          busy = false;
          message = switch (error) {
            FirebaseException(code: 'resource-exhausted') =>
              'Quota unavailable. Try again after service access resets.',
            FirebaseException(code: 'permission-denied') when fixture =>
              'This account is not an enabled sandbox member.',
            TimeoutException() ||
            FirebaseException(
              code: 'network-request-failed' || 'unavailable',
            ) when fixture => 'The local sandbox is unreachable. Check the Emulator and try again.',
            _ when fixture => 'Demo sign-in failed. Check that the fictional accounts were seeded.',
            _ => 'Sandbox access unavailable. Check connection and membership.',
          };
        });
      }
    }
  }

  void watchFixtureAccount(FirebaseAuth auth, FirestoreTrips session) {
    void endSession() {
      if (mounted && identical(trips, session)) {
        unawaited(signOut(sessionEnded: true));
      }
    }

    fixtureAuth = auth.authStateChanges().listen((user) {
      if (user?.uid != session.uid) endSession();
    }, onError: (Object _) => endSession());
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

  Future<void> signOut({bool sessionEnded = false}) async {
    if (busy) return;
    expiration?.cancel();
    if (fixture) {
      FocusManager.instance.primaryFocus?.unfocus();
      TextInput.finishAutofillContext(shouldSave: false);
    }
    setState(() {
      discovery = null;
      trips = null;
      onlineLocation = null;
      access = null;
      busy = true;
      message = 'Ending session…';
    });
    final subscription = fixtureAuth;
    fixtureAuth = null;
    try {
      await subscription?.cancel();
    } catch (_) {
      // The shell is already closed and late events cannot match it.
    }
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
    if (fixtureWeb) {
      try {
        await SystemNavigator.routeInformationUpdated(
          uri: Uri(path: '/'),
          replace: true,
        );
      } catch (_) {
        // Address-bar updates must not prevent the session from closing.
      }
    }
    if (mounted) {
      setState(() {
        busy = false;
        message = storageBlocked
            ? 'Signed out. Prepared storage is unavailable.'
            : sessionEnded
            ? 'Your session ended. Choose an account to sign in again.'
            : loginPrompt;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (trips case final onlineTrips?) {
      return ProviderScope(
        key: ValueKey('${widget.runtime.namespace}/online/${onlineTrips.uid}'),
        overrides: [
          runtimeProvider.overrideWithValue(widget.runtime),
          discoveryProvider.overrideWithValue(discovery),
          tripsProvider.overrideWithValue(onlineTrips),
          tripEditsProvider.overrideWithValue(
            FirestoreTripEdits(
              onlineTrips.db,
              onlineTrips.uid,
              journal: onlineTrips.journal,
              fixture: fixture,
            ),
          ),
          operationJournalProvider.overrideWithValue(onlineTrips.journal),
          preparedAccessProvider.overrideWithValue(access),
          if (fixture)
            socialProvider.overrideWithValue(
              FirestoreSocial(onlineTrips.db, onlineTrips.uid),
            ),
          sharingProvider.overrideWithValue(
            FirestoreSharing(onlineTrips.db, onlineTrips.uid, fixture: fixture),
          ),
        ],
        child: TripMateShellApp(
          onSignOut: signOut,
          initialLocation: onlineLocation,
        ),
      );
    }
    final offline = access;
    if (offline?.offline == true) {
      return ProviderScope(
        key: ValueKey(
          '${widget.runtime.namespace}/offline/${offline!.principal}',
        ),
        overrides: [
          runtimeProvider.overrideWithValue(widget.runtime),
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
    final login = Scaffold(
      appBar: AppBar(
        title: Text('TripMate · ${widget.runtime.environment.label}'),
      ),
      body: Center(
        child: SingleChildScrollView(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (fixture) ...[
                    Text(
                      'Sandbox sign-in',
                      style: Theme.of(context).textTheme.headlineLarge,
                    ),
                    const SizedBox(height: 8),
                  ],
                  Semantics(
                    liveRegion: true,
                    child: Text(message, textAlign: TextAlign.center),
                  ),
                  const SizedBox(height: 16),
                  if (widget.downloads != null && !storageBlocked)
                    FilledButton.icon(
                      onPressed: busy ? null : unlockDownloads,
                      icon: const Icon(Icons.offline_pin_outlined),
                      label: const Text('Open prepared trips'),
                    ),
                  if (!fixture) ...[
                    TextField(
                      controller: email,
                      enabled: !busy,
                      decoration: const InputDecoration(
                        labelText: 'Synthetic email',
                      ),
                    ),
                    TextField(
                      controller: password,
                      enabled: !busy,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'Password'),
                    ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: busy
                          ? null
                          : () => signIn((
                              email: email.text.trim(),
                              password: password.text,
                            )),
                      child: const Text('Sign in'),
                    ),
                  ],
                  for (final role in widget.fixtures.keys)
                    Padding(
                      padding: const EdgeInsets.all(4),
                      child: OutlinedButton(
                        onPressed: busy
                            ? null
                            : () => signIn(widget.fixtures[role]!),
                        child: Text('Fixture $role'),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    // A Navigator would replace the browser fragment with its login page route.
    return MaterialApp(
      theme: Editorial.theme(),
      home: fixtureWeb ? null : login,
      builder: fixtureWeb ? (_, _) => login : null,
    );
  }
}
