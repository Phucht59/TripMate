import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'afterglow.dart';
import 'afterglow_login.dart';
import 'account_enrollment.dart';
import 'design.dart';
import 'pilot_diagnostics.dart';
import 'production_session_guard.dart';
import 'shell.dart';
import '../features/discovery/repository.dart';
import '../features/offline/authority.dart';
import '../features/offline/package.dart';
import '../features/offline/passphrase.dart';
import '../features/offline/platform.dart';
import '../features/offline/service.dart';
import '../features/offline/shared_authority.dart';
import '../features/offline/status.dart';
import '../features/privacy/recovery.dart';
import '../features/settings/account_preferences.dart';
import '../features/social/discussion.dart';
import '../features/social/media_repository.dart';
import '../features/social/repository.dart';
import '../features/sharing/repository.dart';
import '../features/trips/edit_repository.dart';
import '../features/trips/editor_panels.dart';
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
  ProductionSessionGuard? productionGuard;
  StreamSubscription<void>? preparedInvalidation;
  Completer<String?>? passphraseRequest;
  String? onlineLocation;
  String? preparedLocation;
  bool storageBlocked = false;
  final email = TextEditingController();
  final password = TextEditingController();
  final fullName = TextEditingController();
  final handle = TextEditingController();
  bool _creatingAccount = false;
  bool _completeProfile = false;
  bool _showFixtureCredentials = false;
  late String message = loginPrompt;
  bool get fixture => widget.runtime.fixture;
  bool get production => widget.runtime.production;
  bool get fixtureWeb => fixture && kIsWeb;
  String get loginPrompt => fixture
      ? 'Choose a fictional account to open its trips and profile.'
      : production
      ? 'Sign in to your TripMate account.'
      : 'Sign in with an admitted synthetic identity.';
  bool busy = false;

  void _submitCredentials() {
    final address = email.text.trim();
    if (_completeProfile) {
      unawaited(finishProfile());
      return;
    }
    if (address.isEmpty || password.text.isEmpty) {
      setState(() => message = 'Enter your email and password.');
      return;
    }
    if (_creatingAccount) {
      unawaited(createAccount());
      return;
    }
    signIn((email: address, password: password.text));
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (production) {
      busy = true;
      message = 'Checking saved session…';
      unawaited(restoreProductionSession());
    }
    if (widget.downloads?.device case final PreparedDeviceInvalidation device) {
      preparedInvalidation = device.invalidations.listen((_) {
        if (!mounted) return;
        if (access?.offline == true) {
          unawaited(lockDownloads());
        } else {
          unawaited(widget.downloads?.lock());
          final pending = passphraseRequest;
          setState(() {
            storageBlocked = true;
            access = null;
            passphraseRequest = null;
          });
          pending?.complete(null);
        }
      });
    }
  }

  Future<void> restoreProductionSession() async {
    try {
      final connected = online ??= await widget.connect();
      final user = await connected.auth.authStateChanges().first.timeout(
        const Duration(seconds: 10),
      );
      if (user == null) {
        if (mounted) {
          setState(() {
            busy = false;
            message = loginPrompt;
          });
        }
        return;
      }
      await user.reload();
      final refreshed = connected.auth.currentUser;
      if (refreshed == null || refreshed.uid != user.uid) {
        throw StateError('Saved session is no longer available');
      }
      if (!refreshed.emailVerified) {
        await connected.auth.signOut();
        if (mounted) {
          setState(() {
            busy = false;
            message = 'Verify your email, then sign in again to continue.';
          });
        }
        return;
      }
      await refreshed.getIdToken(true);
      final membership = await connected.db
          .doc('members/${refreshed.uid}')
          .get(FirestoreTrips.server)
          .timeout(const Duration(seconds: 6));
      if (membership.metadata.isFromCache ||
          membership.metadata.hasPendingWrites) {
        throw StateError('Membership requires a current server response');
      }
      if (!membership.exists) {
        if (mounted) {
          setState(() {
            busy = false;
            _completeProfile = true;
            message = 'Email verified. Choose your display name and handle.';
          });
        }
        return;
      }
      if (membership.data()?['enabled'] != true) {
        throw StateError('Account access is disabled');
      }
      await _openMemberSession(connected, refreshed, membership.data()!);
    } catch (_) {
      try {
        await online?.auth.signOut();
      } catch (_) {}
      if (mounted) {
        setState(() {
          busy = false;
          message = 'Could not restore the session. Sign in again to check account access.';
        });
      }
    }
  }

  @override
  void dispose() {
    expiration?.cancel();
    unawaited(pilotAuth?.cancel());
    unawaited(fixtureAuth?.cancel());
    unawaited(productionGuard?.dispose());
    unawaited(preparedInvalidation?.cancel());
    passphraseRequest?.complete(null);
    email.dispose();
    password.dispose();
    fullName.dispose();
    handle.dispose();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final backgrounded =
        state == AppLifecycleState.paused ||
        (kIsWeb && state == AppLifecycleState.hidden);
    if (backgrounded) {
      if (access?.offline == true) {
        unawaited(lockDownloads());
      } else if (kIsWeb) {
        unawaited(widget.downloads?.lock());
      }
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
      if (user == null) throw StateError('Denied');
      pilotTrace('auth', 'completed');
      if (production) {
        await user.reload();
        final refreshed = auth.currentUser;
        if (refreshed == null || refreshed.uid != user.uid) {
          throw StateError('Session ended during sign-in');
        }
        if (!refreshed.emailVerified) {
          try {
            await refreshed.sendEmailVerification();
          } catch (_) {
            // Auth throttling does not change the verification requirement.
          }
          await auth.signOut();
          if (mounted) {
            password.clear();
            setState(() {
              busy = false;
              _completeProfile = false;
              message = 'Verify your email, then sign in again to continue.';
            });
          }
          return;
        }
        await refreshed.getIdToken(true);
      }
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
        if (widget.runtime.environment == RuntimeEnvironment.cloudSandbox) {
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
      if (!member.exists && production) {
        if (!mounted) return;
        setState(() {
          busy = false;
          _completeProfile = true;
          _creatingAccount = false;
          message = 'Email verified. Choose your display name and handle.';
        });
        return;
      }
      if (member.data()?['enabled'] != true ||
          auth.currentUser?.uid != user.uid) {
        await widget.downloads?.revokePrincipal(user.uid);
        throw StateError('Denied');
      }
      if (mounted) password.clear();
      await _openMemberSession(connected, user, member.data()!);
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
            FirebaseAuthException(code: 'too-many-requests') =>
              'Too many attempts. Wait a moment, then try again.',
            FirebaseException(code: 'resource-exhausted') =>
              'Quota unavailable. Try again after service access resets.',
            FirebaseException(code: 'permission-denied') when fixture =>
              'This account is not an enabled sandbox member.',
            FirebaseAuthException(
              code: 'invalid-credential' ||
                  'wrong-password' ||
                  'user-not-found' ||
                  'invalid-email',
            ) =>
              'The email or password is incorrect.',
            TimeoutException() ||
            FirebaseException(
              code: 'network-request-failed' || 'unavailable',
            ) when fixture => 'The local sandbox is unreachable. Check the Emulator and try again.',
            _ when fixture => 'Demo sign-in failed. Check that the fictional accounts were seeded.',
            _ =>
              production
                  ? 'Could not sign in. Check your details and connection, then retry.'
                  : 'Sandbox access unavailable. Check connection and membership.',
          };
        });
      }
    }
  }

  Future<void> _openMemberSession(
    RuntimeServices connected,
    User user,
    Map<String, dynamic> memberData,
  ) async {
    final auth = connected.auth;
    if (production) {
      AfterglowAccountPreferences.resetAccountPreferences();
      try {
        final preferences = await FirestoreAccountPreferences(
          connected.db,
          user.uid,
        ).read();
        AfterglowAccountPreferences.applyAccountPreferences(
          timeZone: preferences.timeZone,
          tripReminders: preferences.tripReminders,
        );
      } catch (_) {
        // Account settings are non-critical; keep account-scoped defaults.
      }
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
        final sharing = FirestoreSharing(
          connected.db,
          user.uid,
          fixture: fixture,
        );
        final sharedAuthority = SharedPreparedAuthority(
          principal: user.uid,
          signedInPrincipal: () => auth.currentUser?.uid,
          readView: sharing.view,
          readGrant: sharing.currentGrant,
        );
        await downloads.reconcile(authority);
        await downloads.reconcileShared(sharedAuthority);
        prepared = PreparedAccess(
          downloads,
          user.uid,
          authority: authority,
          sharedAuthority: sharedAuthority,
        );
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
        memberData['profileId'] as String? ?? '',
        fixture: fixture,
      );
      trips = newTrips;
      access = prepared;
      busy = false;
    });
    if (production) {
      watchProductionAccount(connected, newTrips);
    } else if (fixture) {
      watchFixtureAccount(auth, newTrips);
    }
  }

  Future<void> createAccount() async {
    if (busy || !production) return;
    final name = AccountEnrollment.validateName(fullName.text);
    final accountHandle = AccountEnrollment.validateHandle(handle.text);
    if (name == null) {
      setState(() => message = 'Enter a display name of up to 48 characters.');
      return;
    }
    if (accountHandle == null) {
      setState(
        () => message = 'Choose a 3–48 character handle using letters, numbers, and hyphens.',
      );
      return;
    }
    if (email.text.trim().isEmpty || password.text.length < 12) {
      setState(
        () => message =
            'Enter an email and a password with at least 12 characters.',
      );
      return;
    }
    setState(() {
      busy = true;
      message = 'Creating your account…';
    });
    try {
      final connected = online ??= await widget.connect();
      final credential = await connected.auth
          .createUserWithEmailAndPassword(
            email: email.text.trim(),
            password: password.text,
          )
          .timeout(const Duration(seconds: 10));
      final user = credential.user;
      if (user == null) throw StateError('Account creation failed');
      await user.sendEmailVerification().timeout(const Duration(seconds: 10));
      await connected.auth.signOut();
      if (!mounted) return;
      password.clear();
      setState(() {
        busy = false;
        _creatingAccount = false;
        _completeProfile = false;
        message = 'Check your email to verify the account, then sign in to finish setup.';
      });
    } on FirebaseAuthException catch (error) {
      try {
        await online?.auth.signOut();
      } catch (_) {}
      if (!mounted) return;
      password.clear();
      setState(() {
        busy = false;
        message = switch (error.code) {
          'email-already-in-use' => 'Could not create an account with those details. Sign in if you already registered.',
          'invalid-email' => 'Enter a valid email address.',
          'weak-password' => 'Choose a stronger password and try again.',
          'too-many-requests' =>
            'Too many attempts. Wait a moment, then try again.',
          _ => 'Account creation failed. Check your details and try again.',
        };
      });
    } catch (_) {
      try {
        await online?.auth.signOut();
      } catch (_) {}
      if (!mounted) return;
      password.clear();
      setState(() {
        busy = false;
        message = 'Account created or email delivery interrupted. Sign in to verify and continue.';
      });
    }
  }

  Future<void> resetPassword() async {
    if (busy || !production) return;
    final address = email.text.trim();
    if (address.isEmpty) {
      setState(() => message = 'Enter your email to request a password reset.');
      return;
    }
    setState(() {
      busy = true;
      message = 'Requesting a password reset…';
    });
    try {
      final connected = online ??= await widget.connect();
      await connected.auth
          .sendPasswordResetEmail(email: address)
          .timeout(const Duration(seconds: 10));
    } catch (_) {
      // Use the same response whether the account exists or the mail service rejects it.
    }
    if (!mounted) return;
    setState(() {
      busy = false;
      message = 'If this account can receive email, a reset link will arrive shortly.';
    });
  }

  Future<void> finishProfile() async {
    if (busy || !production) return;
    final connected = online;
    final user = connected?.auth.currentUser;
    if (connected == null || user == null) {
      setState(() {
        _completeProfile = false;
        message = 'Sign in again to finish creating your profile.';
      });
      return;
    }
    setState(() {
      busy = true;
      message = 'Saving your profile…';
    });
    try {
      await AccountEnrollment(
        connected.auth,
        connected.db,
      ).createProfile(name: fullName.text, handle: handle.text);
      final membership = await connected.db
          .doc('members/${user.uid}')
          .get(FirestoreTrips.server)
          .timeout(const Duration(seconds: 6));
      if (membership.metadata.isFromCache ||
          membership.metadata.hasPendingWrites ||
          membership.data()?['enabled'] != true ||
          connected.auth.currentUser?.uid != user.uid) {
        throw StateError('Profile enrollment could not be confirmed');
      }
      if (!mounted) return;
      _completeProfile = false;
      password.clear();
      await _openMemberSession(connected, user, membership.data()!);
    } on FormatException catch (error) {
      if (mounted) {
        setState(() {
          busy = false;
          message = error.message;
        });
      }
    } on StateError catch (error) {
      if (mounted) {
        setState(() {
          busy = false;
          message = error.message;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          busy = false;
          message = 'The handle may be taken or your profile could not be saved. Retry or choose another handle.';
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

  void watchProductionAccount(
    RuntimeServices connected,
    FirestoreTrips session,
  ) {
    unawaited(productionGuard?.dispose());
    productionGuard = ProductionSessionGuard(
      uid: session.uid,
      identityChanges: connected.auth.idTokenChanges().map((user) => user?.uid),
      membershipChanges: connected.db
          .doc('members/${session.uid}')
          .snapshots(includeMetadataChanges: true)
          .map((snapshot) {
            if (snapshot.metadata.isFromCache ||
                snapshot.metadata.hasPendingWrites) {
              return null;
            }
            final member = snapshot.data();
            return snapshot.exists &&
                member?['enabled'] == true &&
                member?['status'] != 'disabling' &&
                member?['status'] != 'disabled';
          }),
      isAuthorizationFailure: (error) =>
          error is FirebaseException &&
          (error.code == 'permission-denied' ||
              error.code == 'unauthenticated'),
      onInvalidated: () {
        if (mounted && identical(trips, session)) {
          unawaited(signOut(sessionEnded: true));
        }
      },
    )..start();
  }

  Future<void> unlockDownloads() async {
    setState(() {
      busy = true;
      message = 'Checking prepared downloads…';
    });
    try {
      final downloads = widget.downloads!;
      final session = await downloads.unlock(
        prompt: kIsWeb ? ({required initial}) => _promptForPassphrase() : null,
      );
      await _showPrepared(downloads, session);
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

  Future<void> _requirePreparedTrips(
    PreparedDownloads downloads,
    PreparedSession session,
  ) async {
    if (session.entries.values.any(
      (entry) =>
          (entry.package != null &&
              validPreparedAge(entry.package!.savedAt, downloads.clock())) ||
          (entry.shared != null && entry.shared!.usableAt(downloads.clock())),
    )) {
      return;
    }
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

  Future<void> _showPrepared(
    PreparedDownloads downloads,
    PreparedSession session, {
    String? location,
  }) async {
    if (!identical(downloads.unlocked, session)) {
      throw const DownloadFailure(DownloadIssue.restricted);
    }
    await _requirePreparedTrips(downloads, session);
    if (!mounted) return;
    var expires = session.grant.issued.add(authorizationLifetime);
    for (final entry in session.entries.values) {
      if (entry.shared != null && !entry.shared!.usableAt(downloads.clock())) {
        continue;
      }
      final saved = entry.package?.savedAt ?? entry.shared?.savedAt;
      if (saved != null && saved.add(authorizationLifetime).isBefore(expires)) {
        expires = saved.add(authorizationLifetime);
      }
    }
    expiration?.cancel();
    expiration = Timer(
      expires.difference(downloads.clock()),
      () => unawaited(lockDownloads()),
    );
    setState(() {
      discovery = null;
      trips = null;
      onlineLocation = null;
      preparedLocation = location;
      access = PreparedAccess(downloads, session.grant.scope.principal);
      busy = false;
    });
  }

  Future<void> enterPreparedMode(PreparedPrompt prompt) async {
    final current = access;
    final onlineTrips = trips;
    final auth = online?.auth;
    if (busy || current == null || onlineTrips == null || auth == null) return;
    final authority = current.authority;
    if (authority == null) return;
    busy = true;
    var signedOut = false;
    try {
      final downloads = current.downloads;
      await downloads.unlock(
        expectedPrincipal: current.principal,
        prompt: prompt,
      );
      await downloads.reconcile(authority);
      if (current.sharedAuthority case final sharedAuthority?) {
        if (!await downloads.reconcileShared(sharedAuthority)) {
          throw const DownloadFailure(DownloadIssue.connection);
        }
      }
      final session = downloads.unlocked;
      if (!identical(access, current) ||
          session == null ||
          auth.currentUser?.uid != current.principal) {
        throw const DownloadFailure(DownloadIssue.restricted);
      }
      await _requirePreparedTrips(downloads, session);
      await fixtureAuth?.cancel();
      fixtureAuth = null;
      await auth.signOut();
      signedOut = true;
      await _showPrepared(downloads, session, location: '/trips/offline');
    } catch (_) {
      if (signedOut && mounted && identical(trips, onlineTrips)) {
        setState(() {
          discovery = null;
          trips = null;
          access = null;
          message = 'Prepared downloads locked.';
        });
      }
      rethrow;
    } finally {
      busy = false;
      if (!signedOut &&
          fixture &&
          mounted &&
          identical(trips, onlineTrips) &&
          fixtureAuth == null) {
        watchFixtureAccount(auth, onlineTrips);
      }
    }
  }

  Future<String?> _promptForPassphrase() {
    if (!mounted) return Future.value();
    final request = Completer<String?>();
    setState(() => passphraseRequest = request);
    return request.future;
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
    if (busy && !sessionEnded) return;
    expiration?.cancel();
    if (fixture) {
      FocusManager.instance.primaryFocus?.unfocus();
      TextInput.finishAutofillContext(shouldSave: false);
      if (afterglowEnabled) {
        email.clear();
        password.clear();
        _showFixtureCredentials = false;
      }
    }
    if (production) {
      AfterglowAccountPreferences.resetAccountPreferences();
      FocusManager.instance.primaryFocus?.unfocus();
      TextInput.finishAutofillContext(shouldSave: false);
      email.clear();
      password.clear();
      fullName.clear();
      handle.clear();
      _creatingAccount = false;
      _completeProfile = false;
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
    final sessionGuard = productionGuard;
    productionGuard = null;
    try {
      await subscription?.cancel();
      await sessionGuard?.dispose();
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
            ? production
                  ? 'Your session ended. Sign in again to continue.'
                  : 'Your session ended. Choose an account to sign in again.'
            : loginPrompt;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final mediaEndpoint = AfterglowMedia.endpointFor(fixture: fixture);
    if (trips case final onlineTrips?) {
      return ProviderScope(
        key: ValueKey('${widget.runtime.namespace}/online/${onlineTrips.uid}'),
        overrides: [
          runtimeProvider.overrideWithValue(widget.runtime),
          discoveryProvider.overrideWithValue(discovery),
          tripNotesScratchProvider.overrideWith(TripNotesScratch.new),
          commentDraftsProvider.overrideWith(CommentDrafts.new),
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
          if (afterglowMediaEnabled && mediaEndpoint != null)
            afterglowMediaProvider.overrideWithValue(
              AfterglowMedia(() async {
                final auth = online?.auth;
                final user = auth?.currentUser;
                if (user == null || user.uid != onlineTrips.uid) return null;
                final token = await user.getIdToken();
                return auth?.currentUser?.uid == user.uid ? token : null;
              }, endpoint: mediaEndpoint),
            ),
          sharingProvider.overrideWithValue(
            FirestoreSharing(onlineTrips.db, onlineTrips.uid, fixture: fixture),
          ),
        ],
        child: TripMateShellApp(
          onSignOut: signOut,
          onEnterPrepared: enterPreparedMode,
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
          initialLocation: preparedLocation,
        ),
      );
    }
    final form = Center(
      child: SingleChildScrollView(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (fixture) ...[
                  Builder(
                    builder: (context) => Text(
                      'Sandbox sign-in',
                      style: Theme.of(context).textTheme.headlineLarge,
                    ),
                  ),
                  const SizedBox(height: 8),
                  if (afterglowEnabled) ...[
                    const Text(
                      'Afterglow preview · Local Firebase emulator',
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 12),
                  ],
                ],
                Semantics(
                  liveRegion: true,
                  child: Text(message, textAlign: TextAlign.center),
                ),
                const SizedBox(height: 16),
                if (passphraseRequest case final request?)
                  PreparedPassphraseForm(
                    initial: false,
                    onResult: (value) {
                      setState(() => passphraseRequest = null);
                      request.complete(value);
                    },
                  ),
                if (widget.downloads != null &&
                    !storageBlocked &&
                    passphraseRequest == null)
                  FilledButton.icon(
                    onPressed: busy ? null : unlockDownloads,
                    icon: const Icon(Icons.offline_pin_outlined),
                    label: const Text('Open prepared trips'),
                  ),
                if (fixture && afterglowEnabled)
                  TextButton(
                    onPressed: busy
                        ? null
                        : () {
                            setState(() {
                              _showFixtureCredentials =
                                  !_showFixtureCredentials;
                              message = _showFixtureCredentials
                                  ? 'Use an account from this local sandbox.'
                                  : loginPrompt;
                              password.clear();
                            });
                          },
                    child: Text(
                      _showFixtureCredentials
                          ? 'Hide email sign-in'
                          : 'Sign in with email',
                    ),
                  ),
                if (production && !_completeProfile)
                  TextButton(
                    onPressed: busy
                        ? null
                        : () => setState(() {
                            _creatingAccount = !_creatingAccount;
                            message = _creatingAccount
                                ? 'Create an account with your email, display name, and unique handle.'
                                : loginPrompt;
                          }),
                    child: Text(
                      _creatingAccount
                          ? 'Already have an account? Sign in'
                          : 'Create an account',
                    ),
                  ),
                if (!fixture || _showFixtureCredentials) ...[
                  if (production && (_creatingAccount || _completeProfile)) ...[
                    TextField(
                      controller: fullName,
                      enabled: !busy,
                      textCapitalization: TextCapitalization.words,
                      textInputAction: TextInputAction.next,
                      maxLength: 48,
                      decoration: const InputDecoration(
                        labelText: 'Display name',
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: handle,
                      enabled: !busy,
                      autocorrect: false,
                      textInputAction: TextInputAction.next,
                      decoration: const InputDecoration(
                        labelText: 'Unique handle',
                        prefixText: '@',
                        helperText: '3–48 letters, numbers, or hyphens',
                      ),
                    ),
                    const SizedBox(height: 8),
                  ],
                  TextField(
                    controller: email,
                    enabled: !busy,
                    keyboardType: TextInputType.emailAddress,
                    autocorrect: false,
                    textInputAction: TextInputAction.next,
                    decoration: const InputDecoration(labelText: 'Email'),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: password,
                    enabled: !busy,
                    obscureText: true,
                    textInputAction: TextInputAction.done,
                    onSubmitted: (_) {
                      if (!busy) _submitCredentials();
                    },
                    decoration: const InputDecoration(labelText: 'Password'),
                  ),
                  const SizedBox(height: 12),
                  FilledButton(
                    onPressed: busy ? null : _submitCredentials,
                    child: Text(
                      _completeProfile
                          ? 'Create profile'
                          : _creatingAccount
                          ? 'Create account'
                          : 'Sign in',
                    ),
                  ),
                  if (production && !_creatingAccount && !_completeProfile)
                    TextButton(
                      onPressed: busy ? null : resetPassword,
                      child: const Text('Forgot password?'),
                    ),
                ],
                for (final role in widget.fixtures.keys)
                  SizedBox(
                    width: afterglowEnabled ? double.infinity : null,
                    child: Padding(
                      padding: const EdgeInsets.all(4),
                      child: OutlinedButton(
                        onPressed: busy
                            ? null
                            : () => signIn(widget.fixtures[role]!),
                        child: Text('Fixture $role'),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
    final login = Scaffold(
      appBar: afterglowEnabled
          ? null
          : AppBar(
              title: Text('TripMate · ${widget.runtime.environment.label}'),
            ),
      body: afterglowEnabled ? AfterglowLogin(form: form) : form,
    );
    // A Navigator would replace the browser fragment with its login page route.
    Widget loginApp([ThemeMode mode = ThemeMode.system]) => MaterialApp(
      theme: Editorial.theme(),
      darkTheme: afterglowEnabled ? Afterglow.theme(dark: true) : null,
      themeMode: mode,
      home: fixtureWeb ? null : login,
      builder: fixtureWeb ? (_, _) => login : null,
    );
    return afterglowEnabled
        ? ValueListenableBuilder(
            valueListenable: AfterglowAppearance.instance,
            builder: (_, mode, _) => loginApp(mode),
          )
        : loginApp();
  }
}
