import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'afterglow.dart';
import 'afterglow_language.dart';
import 'afterglow_login.dart';
import 'account_enrollment.dart';
import 'design.dart';
import 'pilot_diagnostics.dart';
import 'production_session_guard.dart';
import 'shell.dart';
import '../features/auth/auth_models.dart';
import '../features/auth/auth_strings.dart';
import '../features/auth/auth_ui.dart';
import '../features/auth/google_auth.dart';
import '../features/auth/otp_client.dart';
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
import '../features/v7/v7_app.dart';
import '../features/v7/v7_components.dart';
import '../features/v7/v7_live.dart';
import '../features/v7/v7_public_links.dart';
import '../features/v7/v7_tokens.dart';
import '../features/v7/v7_state.dart';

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
    this.otpClient,
    this.googleSignIn,
    super.key,
  });
  final RuntimeIdentity runtime;
  final Future<RuntimeServices> Function() connect;
  final PreparedDownloads? downloads;
  final Map<String, Credentials> fixtures;
  final String? review;
  final AuthOtpClient? otpClient;
  final GoogleSignInRunner? googleSignIn;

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
  String? _accountEntryLocation;
  String? preparedLocation;
  bool storageBlocked = false;
  final email = TextEditingController();
  final password = TextEditingController();
  final confirmPassword = TextEditingController();
  final fullName = TextEditingController();
  final handle = TextEditingController();
  AuthScreenMode _authMode = AuthScreenMode.signIn;
  bool _messageIsError = false;
  String _otpCode = '';
  String _otpMaskedEmail = '';
  int _resendCooldownSeconds = 0;
  Timer? _resendTimer;
  bool _googleProfileSetup = false;
  AuthOtpClient? _ownedOtpClient;
  bool _showFixtureCredentials = false;
  late String message = usesV7Accounts ? '' : loginPrompt;
  bool get fixture => widget.runtime.fixture;
  bool get usesV7Accounts => widget.runtime.usesV7Accounts;
  bool get fixtureWeb => fixture && kIsWeb;
  bool get _isVi => AfterglowLanguage.instance.value.languageCode == 'vi';
  AuthStrings get _authStrings => AuthStrings.of(_isVi);
  String get loginPrompt => fixture
      ? 'Choose a fictional account to open its trips and profile.'
      : usesV7Accounts
      ? ''
      : 'Sign in with an admitted synthetic identity.';
  bool busy = false;

  AuthOtpClient? _resolveOtpClient() {
    if (widget.otpClient != null) return widget.otpClient;
    if (!widget.runtime.production) return null;
    if (_ownedOtpClient != null) return _ownedOtpClient;
    final endpoint = AuthOtpClient.resolveEndpoint();
    if (endpoint == null) return null;
    return _ownedOtpClient = AuthOtpClient(baseUri: endpoint);
  }

  void _startResendCooldown(int seconds) {
    _resendTimer?.cancel();
    if (seconds <= 0) {
      if (mounted) setState(() => _resendCooldownSeconds = 0);
      return;
    }
    if (mounted) setState(() => _resendCooldownSeconds = seconds);
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted || _resendCooldownSeconds <= 1) {
        timer.cancel();
        if (mounted) setState(() => _resendCooldownSeconds = 0);
      } else {
        setState(() => _resendCooldownSeconds -= 1);
      }
    });
  }

  void _selectAuthMode(AuthScreenMode next) {
    if (busy) return;
    setState(() {
      _authMode = next;
      _messageIsError = false;
      message = '';
      _otpCode = '';
      if (next == AuthScreenMode.signIn ||
          next == AuthScreenMode.signUp ||
          next == AuthScreenMode.forgotPasswordRequest) {
        password.clear();
        confirmPassword.clear();
      }
    });
  }

  void _prefillProfileFromUser(User user) {
    final isGoogle = user.providerData.any(
      (provider) => provider.providerId == 'google.com',
    );
    _googleProfileSetup = isGoogle;
    if (fullName.text.trim().isEmpty) {
      final candidateName = AccountEnrollment.validateName(
        user.displayName ?? '',
      );
      if (candidateName != null) fullName.text = candidateName;
    }
    if (handle.text.trim().isEmpty) {
      final suggested = AuthValidation.suggestHandle(
        displayName: user.displayName,
        email: user.email,
      );
      if (suggested.isNotEmpty) handle.text = suggested;
    }
  }

  void _submitCredentials() {
    final address = email.text.trim();
    if (usesV7Accounts) {
      if (address.isEmpty || password.text.isEmpty) {
        setState(() {
          _messageIsError = true;
          message = _isVi
              ? 'Vui lòng nhập đầy đủ email và mật khẩu.'
              : 'Enter your email and password.';
        });
        return;
      }
      signIn((email: address, password: password.text));
      return;
    }
    if (address.isEmpty || password.text.isEmpty) {
      setState(() => message = 'Enter your email and password.');
      return;
    }
    signIn((email: address, password: password.text));
  }

  @override
  void initState() {
    super.initState();
    if (usesV7Accounts && kIsWeb) {
      final address = Uri.base;
      final fragment = Uri.tryParse(address.fragment);
      final route = fragment?.path.startsWith('/') == true &&
          fragment?.hasAuthority == false && fragment?.hasScheme == false
          ? fragment!
          : Uri(path: address.path, query: address.hasQuery ? address.query : null);
      if (route.path.startsWith('/') && route.path != '/') {
        _accountEntryLocation = route.toString();
      }
    }
    WidgetsBinding.instance.addObserver(this);
    if (usesV7Accounts) {
      busy = true;
      message = 'Checking saved session…';
      unawaited(restoreAccountSession());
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

  Future<void> restoreAccountSession() async {
    try {
      final connected = online ??= await widget.connect();
      final redirectResult = widget.runtime.production
          ? await GoogleAuthService.checkRedirectResult(connected.auth)
          : null;
      final user =
          redirectResult?.user ??
          await connected.auth.authStateChanges().first.timeout(
            const Duration(seconds: 10),
          );
      if (user == null) {
        if (mounted) {
          setState(() {
            busy = false;
            _authMode = AuthScreenMode.signIn;
            _messageIsError = false;
            message = '';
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
        final session = await refreshed.getIdTokenResult();
        if (session.signInProvider == 'facebook.com') {
          await _beginFacebookVerification(
            connected.auth,
            refreshed,
            sendCode: redirectResult?.user != null,
          );
          return;
        }
        final otpClient = _resolveOtpClient();
        if (otpClient != null) {
          if (mounted) {
            setState(() {
              busy = false;
              _authMode = AuthScreenMode.verifyEmailOtp;
              _otpCode = '';
              _otpMaskedEmail = AuthValidation.maskEmail(refreshed.email ?? '');
              _messageIsError = false;
              message = _isVi
                  ? 'Nhập mã OTP đã gửi về email hoặc bấm gửi lại để tiếp tục.'
                  : 'Enter the OTP sent to your email, or request a new code.';
            });
          }
          return;
        }
        await connected.auth.signOut();
        if (mounted) {
          setState(() {
            busy = false;
            _authMode = AuthScreenMode.signIn;
            _messageIsError = true;
            message = _isVi
                ? 'Vui lòng xác thực email rồi đăng nhập lại.'
                : 'Verify your email, then sign in again to continue.';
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
        _prefillProfileFromUser(refreshed);
        if (mounted) {
          setState(() {
            busy = false;
            _authMode = AuthScreenMode.completeProfile;
            _messageIsError = false;
            message = '';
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
          _authMode = AuthScreenMode.signIn;
          _messageIsError = true;
          message = _isVi
              ? 'Không thể khôi phục phiên đăng nhập. Vui lòng đăng nhập lại.'
              : 'Could not restore the session. Sign in again to check account access.';
        });
      }
    }
  }

  @override
  void dispose() {
    expiration?.cancel();
    _resendTimer?.cancel();
    _ownedOtpClient?.close();
    unawaited(pilotAuth?.cancel());
    unawaited(fixtureAuth?.cancel());
    unawaited(productionGuard?.dispose());
    unawaited(preparedInvalidation?.cancel());
    passphraseRequest?.complete(null);
    email.dispose();
    password.dispose();
    confirmPassword.dispose();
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
      if (usesV7Accounts) {
        await user.reload();
        final refreshed = auth.currentUser;
        if (refreshed == null || refreshed.uid != user.uid) {
          throw StateError('Session ended during sign-in');
        }
        if (!refreshed.emailVerified) {
          final otpClient = _resolveOtpClient();
          if (otpClient != null) {
            var masked = AuthValidation.maskEmail(
              refreshed.email ?? credentials.email,
            );
            var cooldown = 60;
            String info = _isVi
                ? 'Tài khoản chưa xác thực email. Chúng tôi vừa gửi mã OTP 6 chữ số đến $masked.'
                : 'Your email is not verified yet. We sent a 6-digit OTP to $masked.';
            try {
              final token = await refreshed.getIdToken(true);
              if (token != null) {
                final sent = await otpClient.requestVerificationOtp(
                  idToken: token,
                  locale: _isVi ? 'vi' : 'en',
                );
                masked = sent.maskedEmail ?? masked;
                cooldown = sent.cooldownSeconds;
              }
            } on AuthOtpException catch (otpError) {
              if (otpError.code == 'otp-cooldown') {
                cooldown = otpError.retryAfterSeconds ?? 60;
                info = _authStrings.otpErrorMessage(otpError);
              }
            } catch (_) {
              // Still let the user enter an already received code or retry sending.
            }
            if (mounted) {
              password.clear();
              _startResendCooldown(cooldown);
              setState(() {
                busy = false;
                _authMode = AuthScreenMode.verifyEmailOtp;
                _otpCode = '';
                _otpMaskedEmail = masked;
                _messageIsError = false;
                message = info;
              });
            }
            return;
          }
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
              _authMode = AuthScreenMode.signIn;
              _messageIsError = true;
              message = _isVi
                  ? 'Vui lòng xác thực email rồi đăng nhập lại.'
                  : 'Verify your email, then sign in again to continue.';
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
      if (!member.exists && usesV7Accounts) {
        _prefillProfileFromUser(user);
        if (!mounted) return;
        setState(() {
          busy = false;
          _authMode = AuthScreenMode.completeProfile;
          _messageIsError = false;
          message = '';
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
          _messageIsError = true;
          message = switch (error) {
            FirebaseAuthException(code: 'too-many-requests') =>
              _isVi
                  ? 'Thao tác quá nhiều lần. Vui lòng chờ giây lát rồi thử lại.'
                  : 'Too many attempts. Wait a moment, then try again.',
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
              usesV7Accounts && _isVi
                  ? 'Email hoặc mật khẩu không chính xác.'
                  : 'The email or password is incorrect.',
            TimeoutException() ||
            FirebaseException(
              code: 'network-request-failed' || 'unavailable',
            ) when fixture => 'The local sandbox is unreachable. Check the Emulator and try again.',
            _ when fixture => 'Demo sign-in failed. Check that the fictional accounts were seeded.',
            _ =>
              usesV7Accounts
                  ? (_isVi
                        ? 'Không thể đăng nhập. Kiểm tra thông tin và kết nối rồi thử lại.'
                        : 'Could not sign in. Check your details and connection, then retry.')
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
    if (usesV7Accounts) {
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
    if (usesV7Accounts) {
      watchProductionAccount(connected, newTrips);
    } else if (fixture) {
      watchFixtureAccount(auth, newTrips);
    }
  }

  Future<void> signInWithGoogle() => signInWithSocial();

  Future<void> _beginFacebookVerification(
    FirebaseAuth auth,
    User user, {
    required bool sendCode,
  }) async {
    final address = AuthValidation.normalizeEmail(user.email ?? '');
    if (address == null) {
      await auth.signOut();
      if (!mounted) return;
      setState(() {
        busy = false;
        _authMode = AuthScreenMode.signIn;
        _messageIsError = true;
        message = _isVi
            ? 'Facebook chưa chia sẻ email. Hãy thêm email vào Facebook và cho phép TripMate dùng địa chỉ đó, hoặc dùng phương thức đăng nhập khác.'
            : 'Facebook did not share an email address. Add an email to Facebook and allow TripMate to use it, or choose another sign-in method.';
      });
      return;
    }

    final otpClient = _resolveOtpClient();
    var masked = AuthValidation.maskEmail(address);
    var cooldown = 0;
    var problem = false;
    var info = _isVi
        ? 'Nhập mã đã nhận hoặc yêu cầu gửi lại để xác minh email.'
        : 'Enter the code you received or request another code to verify your email.';
    if (sendCode) {
      try {
        if (otpClient == null) {
          throw const AuthOtpException(code: 'otp-service-unconfigured', statusCode: 503);
        }
        final token = await user.getIdToken(true);
        if (token == null) throw StateError('Missing ID token');
        final sent = await otpClient.requestVerificationOtp(
          idToken: token,
          locale: _isVi ? 'vi' : 'en',
        );
        if (sent.alreadyVerified) {
          await user.reload();
          final refreshed = auth.currentUser;
          if (refreshed?.uid != user.uid || refreshed?.emailVerified != true) {
            throw StateError('Facebook session changed');
          }
          await restoreAccountSession();
          return;
        }
        masked = sent.maskedEmail ?? masked;
        cooldown = sent.cooldownSeconds;
        info = _isVi ? 'Đã gửi mã OTP đến $masked.' : 'We sent an OTP to $masked.';
      } on AuthOtpException catch (error) {
        cooldown = error.retryAfterSeconds ?? 0;
        info = _authStrings.otpErrorMessage(error);
        problem = error.code != 'otp-cooldown';
      } catch (_) {
        problem = true;
        info = _isVi
            ? 'Chưa gửi được mã OTP. Vui lòng thử gửi lại.'
            : 'The OTP could not be sent. Please try again.';
      }
    }
    if (!mounted || auth.currentUser?.uid != user.uid) return;
    _startResendCooldown(cooldown);
    setState(() {
      busy = false;
      _authMode = AuthScreenMode.verifyEmailOtp;
      _otpCode = '';
      _otpMaskedEmail = masked;
      _messageIsError = problem;
      message = info;
    });
  }

  Future<void> signInWithSocial({bool facebook = false}) async {
    final providerName = facebook ? 'Facebook' : 'Google';
    if (busy || !widget.runtime.production) return;
    setState(() {
      busy = true;
      _messageIsError = false;
      message = _isVi
          ? 'Đang kết nối tài khoản $providerName…'
          : 'Connecting your $providerName account…';
    });
    try {
      final connected = online ??= await widget.connect();
      final auth = connected.auth;
      await auth.signOut();
      if (facebook) {
        fullName.clear();
        handle.clear();
      }
      final credential = await (facebook
          ? FacebookAuthService.signIn(auth)
          : (widget.googleSignIn ?? GoogleAuthService.signIn)(auth));
      if (credential == null) {
        // Web redirect flow initiated; page navigation will resume in restoreAccountSession.
        if (mounted) {
          setState(() {
            busy = false;
            _messageIsError = false;
            message = _isVi
                ? 'Đang chuyển hướng tới $providerName để đăng nhập…'
                : 'Redirecting to $providerName to complete sign-in…';
          });
        }
        return;
      }
      final user = credential.user;
      if (user == null) throw StateError('$providerName sign-in failed');
      await user.reload();
      final refreshed = auth.currentUser;
      if (refreshed == null || refreshed.uid != user.uid) {
        throw StateError('Session ended during $providerName sign-in');
      }
      if (!refreshed.emailVerified) {
        if (facebook) {
          await _beginFacebookVerification(auth, refreshed, sendCode: true);
          return;
        }
        await auth.signOut();
        if (mounted) {
          setState(() {
            busy = false;
            _messageIsError = true;
            message = _isVi
                ? 'Tài khoản $providerName này chưa xác thực email.'
                : 'This $providerName account does not have a verified email.';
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
        _prefillProfileFromUser(refreshed);
        if (!mounted) return;
        setState(() {
          busy = false;
          _authMode = AuthScreenMode.completeProfile;
          _googleProfileSetup = !facebook;
          _messageIsError = false;
          message = '';
        });
        return;
      }
      if (membership.data()?['enabled'] != true) {
        await auth.signOut();
        throw StateError('Account access is disabled');
      }
      await _openMemberSession(connected, refreshed, membership.data()!);
    } on FirebaseAuthException catch (error) {
      if (!mounted) return;
      final cancelled =
          error.code == 'popup-closed-by-user' ||
          error.code == 'cancelled-popup-request' ||
          error.code == 'web-context-cancelled';
      if (!cancelled) {
        try {
          await online?.auth.signOut();
        } catch (_) {}
      }
      setState(() {
        busy = false;
        _messageIsError = !cancelled;
        message = switch (error.code) {
          'popup-closed-by-user' ||
          'cancelled-popup-request' ||
          'web-context-cancelled' => '',
          'account-exists-with-different-credential' =>
            _isVi
                ? 'Email này đã có tài khoản TripMate. Hãy dùng phương thức đăng nhập đã đăng ký cho tài khoản đó.'
                : 'This email already has a TripMate account. Use the sign-in method originally used for that account.',
          'too-many-requests' =>
            _isVi
                ? 'Thao tác quá nhiều lần. Vui lòng chờ giây lát rồi thử lại.'
                : 'Too many attempts. Wait a moment, then try again.',
          _ =>
            _isVi
                ? 'Không thể đăng nhập bằng $providerName. Vui lòng kiểm tra kết nối và thử lại.'
                : 'Could not sign in with $providerName. Check your connection and retry.',
        };
      });
    } catch (_) {
      try {
        await online?.auth.signOut();
      } catch (_) {}
      if (!mounted) return;
      setState(() {
        busy = false;
        _messageIsError = true;
        message = _isVi
            ? 'Không thể đăng nhập bằng $providerName. Vui lòng thử lại.'
            : 'Could not sign in with $providerName. Please try again.';
      });
    }
  }

  Future<void> createAccount() async {
    if (busy || !usesV7Accounts) return;
    final name = AccountEnrollment.validateName(fullName.text);
    final accountHandle = AccountEnrollment.validateHandle(handle.text);
    final normalizedEmail = AuthValidation.normalizeEmail(email.text);
    final passwordCheck = AuthValidation.evaluatePassword(password.text);
    if (name == null) {
      setState(() {
        _messageIsError = true;
        message = _isVi
            ? 'Nhập tên hiển thị hợp lệ (tối đa 48 ký tự).'
            : 'Enter a display name of up to 48 characters.';
      });
      return;
    }
    if (accountHandle == null) {
      setState(() {
        _messageIsError = true;
        message = _isVi
            ? 'Chọn handle từ 3–48 ký tự gồm chữ thường, số hoặc dấu gạch nối.'
            : 'Choose a 3–48 character handle using letters, numbers, and hyphens.';
      });
      return;
    }
    if (normalizedEmail == null) {
      setState(() {
        _messageIsError = true;
        message = _isVi
            ? 'Nhập địa chỉ email hợp lệ.'
            : 'Enter a valid email address.';
      });
      return;
    }
    if (!passwordCheck.isValid) {
      setState(() {
        _messageIsError = true;
        message = _isVi
            ? 'Mật khẩu cần tối thiểu 12 ký tự (tối đa 128 ký tự).'
            : 'Password must be between 12 and 128 characters.';
      });
      return;
    }
    final otpClient = _resolveOtpClient();
    setState(() {
      busy = true;
      _messageIsError = false;
      message = otpClient == null
          ? (_isVi ? 'Đang tạo tài khoản…' : 'Creating your account…')
          : _isVi
          ? 'Đang tạo tài khoản và gửi mã OTP…'
          : 'Creating your account and sending OTP…';
    });
    try {
      final connected = online ??= await widget.connect();
      final credential = await connected.auth
          .createUserWithEmailAndPassword(
            email: normalizedEmail,
            password: password.text,
          )
          .timeout(const Duration(seconds: 10));
      final user = credential.user;
      if (user == null) throw StateError('Account creation failed');

      if (otpClient != null) {
        final token = await user.getIdToken(true);
        if (token == null) throw StateError('Could not obtain auth token');
        final sent = await otpClient.requestVerificationOtp(
          idToken: token,
          locale: _isVi ? 'vi' : 'en',
        );
        if (!mounted) return;
        password.clear();
        _startResendCooldown(sent.cooldownSeconds);
        setState(() {
          busy = false;
          _authMode = AuthScreenMode.verifyEmailOtp;
          _otpCode = '';
          _otpMaskedEmail =
              sent.maskedEmail ?? AuthValidation.maskEmail(normalizedEmail);
          _googleProfileSetup = false;
          _messageIsError = false;
          message = _isVi
              ? 'Đã gửi mã OTP 6 chữ số đến $_otpMaskedEmail.'
              : 'A 6-digit verification code was sent to $_otpMaskedEmail.';
        });
        return;
      }

      // Fallback when OTP endpoint is not configured in a standalone build.
      await user.sendEmailVerification().timeout(const Duration(seconds: 10));
      await connected.auth.signOut();
      if (!mounted) return;
      password.clear();
      setState(() {
        busy = false;
        _authMode = AuthScreenMode.signIn;
        _messageIsError = false;
        message = _isVi
            ? 'Kiểm tra email để xác thực tài khoản, sau đó đăng nhập để hoàn tất.'
            : 'Check your email to verify the account, then sign in to finish setup.';
      });
    } on AuthOtpException catch (error) {
      if (!mounted) return;
      password.clear();
      if (error.code == 'otp-cooldown') {
        _startResendCooldown(error.retryAfterSeconds ?? 60);
      }
      setState(() {
        busy = false;
        _authMode = AuthScreenMode.verifyEmailOtp;
        _otpCode = '';
        _otpMaskedEmail = AuthValidation.maskEmail(normalizedEmail);
        _messageIsError = true;
        message = _authStrings.otpErrorMessage(error);
      });
    } on FirebaseAuthException catch (error) {
      try {
        await online?.auth.signOut();
      } catch (_) {}
      if (!mounted) return;
      password.clear();
      setState(() {
        busy = false;
        _messageIsError = true;
        message = switch (error.code) {
          'email-already-in-use' =>
            _isVi
                ? 'Không thể tạo tài khoản với email này. Hãy đăng nhập nếu bạn đã đăng ký.'
                : 'Could not create an account with those details. Sign in if you already registered.',
          'invalid-email' =>
            _isVi
                ? 'Địa chỉ email không hợp lệ.'
                : 'Enter a valid email address.',
          'weak-password' =>
            _isVi
                ? 'Hãy chọn mật khẩu mạnh hơn rồi thử lại.'
                : 'Choose a stronger password and try again.',
          'too-many-requests' =>
            _isVi
                ? 'Thao tác quá nhiều lần. Vui lòng chờ giây lát rồi thử lại.'
                : 'Too many attempts. Wait a moment, then try again.',
          _ =>
            _isVi
                ? 'Không thể tạo tài khoản. Vui lòng kiểm tra thông tin và thử lại.'
                : 'Account creation failed. Check your details and try again.',
        };
      });
    } catch (_) {
      if (!mounted) return;
      password.clear();
      setState(() {
        busy = false;
        _messageIsError = true;
        message = _isVi
            ? 'Không thể gửi mã OTP ngay lúc này. Hãy thử đăng nhập lại để nhận mã.'
            : 'Account created or OTP delivery interrupted. Sign in to verify and continue.';
      });
    }
  }

  Future<void> verifyEmailOtp() async {
    if (busy || !usesV7Accounts) return;
    if (!AuthValidation.isValidOtp(_otpCode)) {
      setState(() {
        _messageIsError = true;
        message = _isVi
            ? 'Vui lòng nhập đủ 6 chữ số OTP.'
            : 'Enter the full 6-digit OTP code.';
      });
      return;
    }
    final connected = online;
    final user = connected?.auth.currentUser;
    final otpClient = _resolveOtpClient();
    if (connected == null || user == null || otpClient == null) {
      setState(() {
        _authMode = AuthScreenMode.signIn;
        _messageIsError = true;
        message = _isVi
            ? 'Phiên xác thực đã hết hạn. Vui lòng đăng nhập lại.'
            : 'Verification session expired. Sign in again to continue.';
      });
      return;
    }
    setState(() {
      busy = true;
      _messageIsError = false;
      message = _isVi ? 'Đang xác thực mã OTP…' : 'Verifying OTP code…';
    });
    try {
      final token = await user.getIdToken(true);
      if (token == null) throw StateError('Missing ID token');
      await otpClient.verifyEmailOtp(idToken: token, code: _otpCode);
      await user.reload();
      final refreshed = connected.auth.currentUser;
      if (refreshed == null || refreshed.uid != user.uid || !refreshed.emailVerified) {
        throw StateError('Email verification could not be confirmed');
      }
      final session = await refreshed.getIdTokenResult(true);
      if (session.signInProvider == 'facebook.com') {
        _resendTimer?.cancel();
        await restoreAccountSession();
        return;
      }

      // If name and handle were already provided on Sign Up, enroll immediately!
      final validName = AccountEnrollment.validateName(fullName.text);
      final validHandle = AccountEnrollment.validateHandle(handle.text);
      if (validName != null && validHandle != null) {
        try {
          await AccountEnrollment(
            connected.auth,
            connected.db,
          ).createProfile(name: validName, handle: validHandle);
          final membership = await connected.db
              .doc('members/${refreshed.uid}')
              .get(FirestoreTrips.server)
              .timeout(const Duration(seconds: 6));
          if (membership.exists && membership.data()?['enabled'] == true) {
            if (!mounted) return;
            _resendTimer?.cancel();
            await _openMemberSession(connected, refreshed, membership.data()!);
            return;
          }
        } catch (_) {
          // Handle collision or transient error: keep email verified and let user adjust handle!
          if (!mounted) return;
          setState(() {
            busy = false;
            _authMode = AuthScreenMode.completeProfile;
            _googleProfileSetup = false;
            _messageIsError = true;
            message = _isVi
                ? 'Email đã xác thực! Handle này có thể đã được dùng — hãy chọn handle khác.'
                : 'Email verified! That handle may already be taken — choose another handle.';
          });
          return;
        }
      }

      _prefillProfileFromUser(refreshed);
      if (!mounted) return;
      setState(() {
        busy = false;
        _authMode = AuthScreenMode.completeProfile;
        _googleProfileSetup = false;
        _messageIsError = false;
        message = _isVi
            ? 'Xác thực email thành công! Hoàn tất hồ sơ để bắt đầu.'
            : 'Email verified! Finish your profile to get started.';
      });
    } on AuthOtpException catch (error) {
      if (!mounted) return;
      setState(() {
        busy = false;
        _messageIsError = true;
        message = _authStrings.otpErrorMessage(error);
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        busy = false;
        _messageIsError = true;
        message = _isVi
            ? 'Không thể xác thực mã OTP. Vui lòng thử lại.'
            : 'Could not verify the OTP code. Please try again.';
      });
    }
  }

  Future<void> resendVerificationOtp() async {
    if (busy || !usesV7Accounts || _resendCooldownSeconds > 0) return;
    final connected = online;
    final user = connected?.auth.currentUser;
    final otpClient = _resolveOtpClient();
    if (connected == null || user == null || otpClient == null) return;
    setState(() {
      busy = true;
      _messageIsError = false;
      message = _isVi ? 'Đang gửi lại mã OTP…' : 'Resending OTP code…';
    });
    try {
      final token = await user.getIdToken(true);
      if (token == null) throw StateError('Missing ID token');
      final sent = await otpClient.requestVerificationOtp(
        idToken: token,
        locale: _isVi ? 'vi' : 'en',
      );
      if (!mounted) return;
      if (sent.alreadyVerified) {
        await user.reload();
        if (connected.auth.currentUser?.uid != user.uid ||
            connected.auth.currentUser?.emailVerified != true) {
          throw StateError('Email verification could not be confirmed');
        }
        _resendTimer?.cancel();
        await restoreAccountSession();
        return;
      }
      _startResendCooldown(sent.cooldownSeconds);
      setState(() {
        busy = false;
        _otpCode = '';
        _otpMaskedEmail = sent.maskedEmail ?? _otpMaskedEmail;
        _messageIsError = false;
        message = _isVi
            ? 'Đã gửi mã OTP mới đến $_otpMaskedEmail.'
            : 'A new OTP code was sent to $_otpMaskedEmail.';
      });
    } on AuthOtpException catch (error) {
      if (!mounted) return;
      if (error.code == 'otp-cooldown' && error.retryAfterSeconds != null) {
        _startResendCooldown(error.retryAfterSeconds!);
      }
      setState(() {
        busy = false;
        _messageIsError = true;
        message = _authStrings.otpErrorMessage(error);
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        busy = false;
        _messageIsError = true;
        message = _isVi
            ? 'Không thể gửi lại mã OTP. Vui lòng thử lại.'
            : 'Could not resend the OTP code. Try again.';
      });
    }
  }

  Future<void> requestPasswordResetOtp() async {
    if (busy || !usesV7Accounts) return;
    final address = AuthValidation.normalizeEmail(email.text);
    if (address == null) {
      setState(() {
        _messageIsError = true;
        message = _isVi
            ? 'Vui lòng nhập địa chỉ email hợp lệ.'
            : 'Enter a valid email address.';
      });
      return;
    }
    final otpClient = _resolveOtpClient();
    setState(() {
      busy = true;
      _messageIsError = false;
      message = otpClient == null
          ? (_isVi
              ? 'Đang gửi liên kết đặt lại mật khẩu…'
              : 'Sending a password reset link…')
          : _isVi
          ? 'Đang gửi mã OTP đặt lại mật khẩu…'
          : 'Sending password reset OTP…';
    });
    if (otpClient != null) {
      try {
        final sent = await otpClient.requestPasswordResetOtp(
          email: address,
          locale: _isVi ? 'vi' : 'en',
        );
        if (!mounted) return;
        _startResendCooldown(sent.cooldownSeconds);
        password.clear();
        confirmPassword.clear();
        setState(() {
          busy = false;
          _authMode = AuthScreenMode.forgotPasswordConfirm;
          _otpCode = '';
          _otpMaskedEmail =
              sent.maskedEmail ?? AuthValidation.maskEmail(address);
          _messageIsError = false;
          message = _isVi
              ? 'Nếu tài khoản tồn tại, mã OTP 6 chữ số đã được gửi đến $_otpMaskedEmail.'
              : 'If an account matches this email, a 6-digit code was sent to $_otpMaskedEmail.';
        });
      } on AuthOtpException catch (error) {
        if (!mounted) return;
        if (error.code == 'otp-cooldown' && error.retryAfterSeconds != null) {
          _startResendCooldown(error.retryAfterSeconds!);
        }
        setState(() {
          busy = false;
          _messageIsError = true;
          message = _authStrings.otpErrorMessage(error);
        });
      } catch (_) {
        if (!mounted) return;
        setState(() {
          busy = false;
          _messageIsError = true;
          message = _isVi
              ? 'Không thể gửi mã đặt lại mật khẩu. Kiểm tra kết nối và thử lại.'
              : 'Could not send a reset code. Check your connection and retry.';
        });
      }
      return;
    }

    // Fallback when OTP endpoint is unavailable.
    try {
      final connected = online ??= await widget.connect();
      await connected.auth
          .sendPasswordResetEmail(email: address)
          .timeout(const Duration(seconds: 10));
    } catch (_) {
      // Keep neutral anti-enumeration response.
    }
    if (!mounted) return;
    setState(() {
      busy = false;
      _authMode = AuthScreenMode.signIn;
      _messageIsError = false;
      message = _isVi
          ? 'Nếu tài khoản có thể nhận email, liên kết đặt lại mật khẩu sẽ được gửi tới hộp thư.'
          : 'If this account can receive email, a reset link will arrive shortly.';
    });
  }

  Future<void> confirmPasswordResetOtp() async {
    if (busy || !usesV7Accounts) return;
    final address = AuthValidation.normalizeEmail(email.text);
    final otpClient = _resolveOtpClient();
    if (address == null || otpClient == null) return;
    if (!AuthValidation.isValidOtp(_otpCode)) {
      setState(() {
        _messageIsError = true;
        message = _isVi
            ? 'Vui lòng nhập đủ 6 chữ số OTP.'
            : 'Enter the full 6-digit OTP code.';
      });
      return;
    }
    if (!AuthValidation.evaluatePassword(password.text).isValid) {
      setState(() {
        _messageIsError = true;
        message = _isVi
            ? 'Mật khẩu mới cần tối thiểu 12 ký tự (tối đa 128 ký tự).'
            : 'New password must be between 12 and 128 characters.';
      });
      return;
    }
    if (password.text != confirmPassword.text) {
      setState(() {
        _messageIsError = true;
        message = _isVi
            ? 'Mật khẩu xác nhận không khớp.'
            : 'Password confirmation does not match.';
      });
      return;
    }
    setState(() {
      busy = true;
      _messageIsError = false;
      message = _isVi ? 'Đang cập nhật mật khẩu…' : 'Updating your password…';
    });
    try {
      await otpClient.confirmPasswordResetOtp(
        email: address,
        code: _otpCode,
        newPassword: password.text,
      );
      if (!mounted) return;
      _resendTimer?.cancel();
      password.clear();
      confirmPassword.clear();
      setState(() {
        busy = false;
        _otpCode = '';
        _resendCooldownSeconds = 0;
        _authMode = AuthScreenMode.signIn;
        _messageIsError = false;
        message = _isVi
            ? 'Đặt lại mật khẩu thành công! Hãy đăng nhập bằng mật khẩu mới.'
            : 'Password updated! Sign in with your new password.';
      });
    } on AuthOtpException catch (error) {
      if (!mounted) return;
      setState(() {
        busy = false;
        _messageIsError = true;
        message = _authStrings.otpErrorMessage(error);
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        busy = false;
        _messageIsError = true;
        message = _isVi
            ? 'Không thể cập nhật mật khẩu. Vui lòng thử lại.'
            : 'Could not update your password. Please try again.';
      });
    }
  }

  Future<void> signOutPending() async {
    if (busy || !usesV7Accounts) return;
    _resendTimer?.cancel();
    try {
      await online?.auth.signOut();
    } catch (_) {}
    if (!mounted) return;
    password.clear();
    confirmPassword.clear();
    setState(() {
      _otpCode = '';
      _otpMaskedEmail = '';
      _resendCooldownSeconds = 0;
      _googleProfileSetup = false;
      _authMode = AuthScreenMode.signIn;
      _messageIsError = false;
      message = '';
    });
  }

  Future<void> finishProfile() async {
    if (busy || !usesV7Accounts) return;
    final connected = online;
    final user = connected?.auth.currentUser;
    if (connected == null || user == null) {
      setState(() {
        _authMode = AuthScreenMode.signIn;
        _messageIsError = true;
        message = _isVi
            ? 'Vui lòng đăng nhập lại để hoàn tất hồ sơ.'
            : 'Sign in again to finish creating your profile.';
      });
      return;
    }
    setState(() {
      busy = true;
      _messageIsError = false;
      message = _isVi ? 'Đang lưu hồ sơ…' : 'Saving your profile…';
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
      _authMode = AuthScreenMode.signIn;
      _googleProfileSetup = false;
      password.clear();
      await _openMemberSession(connected, user, membership.data()!);
    } on FormatException catch (error) {
      if (mounted) {
        setState(() {
          busy = false;
          _messageIsError = true;
          message = _isVi
              ? 'Vui lòng nhập tên hiển thị (tối đa 48 ký tự) và handle hợp lệ.'
              : error.message;
        });
      }
    } on StateError catch (error) {
      if (mounted) {
        setState(() {
          busy = false;
          _messageIsError = true;
          message = error.message;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          busy = false;
          _messageIsError = true;
          message = _isVi
              ? 'Handle này có thể đã được sử dụng hoặc không thể lưu hồ sơ. Hãy chọn handle khác.'
              : 'The handle may be taken or your profile could not be saved. Retry or choose another handle.';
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
    if (usesV7Accounts) {
      AfterglowAccountPreferences.resetAccountPreferences();
      FocusManager.instance.primaryFocus?.unfocus();
      TextInput.finishAutofillContext(shouldSave: false);
      _resendTimer?.cancel();
      email.clear();
      password.clear();
      confirmPassword.clear();
      fullName.clear();
      handle.clear();
      _otpCode = '';
      _otpMaskedEmail = '';
      _resendCooldownSeconds = 0;
      _googleProfileSetup = false;
      _authMode = AuthScreenMode.signIn;
      _messageIsError = false;
    }
    setState(() {
      discovery = null;
      trips = null;
      onlineLocation = null;
      _accountEntryLocation = null;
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
            ? usesV7Accounts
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
      if (discovery case final FirestoreDiscovery liveDiscovery when usesV7Accounts) {
        return ProviderScope(
          key: ValueKey(onlineTrips.uid),
          overrides: [
            v7LiveProvider.overrideWithValue(V7LiveRepository(
              liveDiscovery,
              onlineTrips,
              idToken: () async {
                final auth = online?.auth;
                final user = auth?.currentUser;
                if (user == null || user.uid != onlineTrips.uid) return null;
                final token = await user.getIdToken();
                return auth?.currentUser?.uid == user.uid ? token : null;
              },
            )),
            v7SignOutProvider.overrideWithValue(signOut),
          ],
          child: TripMateV7App(initialLocation: _accountEntryLocation ?? '/community'),
        );
      }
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
    final form = usesV7Accounts
        ? ProductionAuthPanel(
            mode: _authMode,
            busy: busy,
            message: message,
            isError: _messageIsError,
            emailController: email,
            passwordController: password,
            confirmPasswordController: confirmPassword,
            fullNameController: fullName,
            handleController: handle,
            otpCode: _otpCode,
            otpMaskedEmail: _otpMaskedEmail,
            resendCooldownSeconds: _resendCooldownSeconds,
            googleProfileSetup: _googleProfileSetup,
            onModeSelected: _selectAuthMode,
            onSignInEmail: _submitCredentials,
            onSignUpEmail: () => unawaited(createAccount()),
            onGoogleSignIn: widget.runtime.production
                ? () => unawaited(signInWithGoogle())
                : null,
            useEmailLinks: _resolveOtpClient() == null,
            onFacebookSignIn:
                widget.runtime.production &&
                const bool.fromEnvironment('TRIPMATE_FACEBOOK_LOGIN')
                ? () => unawaited(signInWithSocial(facebook: true))
                : null,
            onOtpChanged: (value) => setState(() => _otpCode = value),
            onVerifyEmailOtp: () => unawaited(verifyEmailOtp()),
            onResendOtp: () => unawaited(resendVerificationOtp()),
            onRequestPasswordReset: () => unawaited(requestPasswordResetOtp()),
            onConfirmPasswordReset: () => unawaited(confirmPasswordResetOtp()),
            onCompleteProfile: () => unawaited(finishProfile()),
            onSignOutPending: () => unawaited(signOutPending()),
          )
        : Center(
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
                      if (!fixture || _showFixtureCredentials) ...[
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
                          decoration: const InputDecoration(
                            labelText: 'Password',
                          ),
                        ),
                        const SizedBox(height: 12),
                        FilledButton(
                          onPressed: busy ? null : _submitCredentials,
                          child: const Text('Sign in'),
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
    final useAfterglowChrome = afterglowEnabled || usesV7Accounts;
    final login = Scaffold(
      appBar: useAfterglowChrome
          ? null
          : AppBar(
              title: Text('TripMate · ${widget.runtime.environment.label}'),
            ),
      body: usesV7Accounts
          ? Builder(builder: (context) => _V7Login(form: form))
          : (useAfterglowChrome ? AfterglowLogin(form: form) : form),
    );
    // A Navigator would replace the browser fragment with its login page route.
    Widget loginApp([ThemeMode mode = ThemeMode.system, Locale? locale]) =>
        MaterialApp(
          locale: locale,
          supportedLocales: const [Locale('en'), Locale('vi')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          theme: usesV7Accounts
              ? V7Theme.build(TripMateTokens.light)
              : (useAfterglowChrome ? Afterglow.theme() : Editorial.theme()),
          darkTheme: usesV7Accounts
              ? V7Theme.build(TripMateTokens.dark)
              : (useAfterglowChrome ? Afterglow.theme(dark: true) : null),
          themeMode: mode,
          home: fixtureWeb || (usesV7Accounts && kIsWeb) ? null : login,
          builder: fixtureWeb || (usesV7Accounts && kIsWeb) ? (_, _) => login : null,
        );
    return useAfterglowChrome
        ? ValueListenableBuilder<ThemeMode>(
            valueListenable: AfterglowAppearance.instance,
            builder: (_, mode, _) => ValueListenableBuilder<Locale>(
              valueListenable: AfterglowLanguage.instance,
              builder: (_, locale, _) => loginApp(mode, locale),
            ),
          )
        : loginApp();
  }
}

class _V7Login extends StatelessWidget {
  const _V7Login({required this.form});

  final Widget form;

  @override
  Widget build(BuildContext context) => SafeArea(
    child: ListView(
      padding: const EdgeInsets.all(24),
      children: [
        Row(children: [
          const V7BrandMark(),
          const Spacer(),
          ValueListenableBuilder<Locale>(
            valueListenable: AfterglowLanguage.instance,
            builder: (context, locale, child) => TextButton(
              onPressed: () => AfterglowLanguage.instance.select(
                locale.languageCode == 'vi' ? 'en' : 'vi',
              ),
              child: Text(locale.languageCode == 'vi' ? 'English' : 'Tiếng Việt'),
            ),
          ),
        ]),
        const SizedBox(height: 28),
        Center(child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 460),
          child: V7SurfaceCard(
            padding: const EdgeInsets.all(24),
            child: form,
          ),
        )),
        const SizedBox(height: 8),
        const V7PublicLinks(),
      ],
    ),
  );
}
