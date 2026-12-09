import 'dart:convert';

import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tripmate/app/afterglow.dart';
import 'package:tripmate/app/runtime.dart';
import 'package:tripmate/features/auth/auth_models.dart';
import 'package:tripmate/features/auth/auth_ui.dart';
import 'package:tripmate/features/auth/otp_client.dart';

void main() {
  group('AuthValidation', () {
    test('normalizes emails and masks local part safely', () {
      expect(
        AuthValidation.normalizeEmail('  Hanh.Tran@Example.COM '),
        'hanh.tran@example.com',
      );
      expect(AuthValidation.normalizeEmail('bad-email'), isNull);
      expect(
        AuthValidation.maskEmail('hanh.tran@example.com'),
        'h***n@example.com',
      );
      expect(AuthValidation.maskEmail('an@example.com'), 'a***@example.com');
    });

    test('suggests valid ASCII handles from Vietnamese Google display names', () {
      expect(
        AuthValidation.suggestHandle(displayName: 'Trần Hạnh'),
        'tran-hanh',
      );
      expect(
        AuthValidation.suggestHandle(displayName: 'Đỗ Minh Ngọc'),
        'do-minh-ngoc',
      );
      expect(
        AuthValidation.suggestHandle(displayName: '', email: 'An.Le@gmail.com'),
        'an-le',
      );
    });

    test('evaluates 12-character password policy and 6-digit OTP', () {
      expect(AuthValidation.evaluatePassword('short123').isValid, isFalse);
      expect(
        AuthValidation.evaluatePassword('TripMate2026!').isValid,
        isTrue,
      );
      expect(AuthValidation.evaluatePassword('TripMate2026!').score, 4);
      expect(AuthValidation.isValidOtp('482910'), isTrue);
      expect(AuthValidation.isValidOtp('48291'), isFalse);
      expect(AuthValidation.isValidOtp('48a910'), isFalse);
    });
  });

  group('Production runtime platform selection', () {
    const webOptions = FirebaseOptions(
      apiKey: 'AIzaTestKey',
      appId: '1:123456:web:abc123',
      messagingSenderId: '123456',
      projectId: 'tripmate-live',
    );
    const androidOptions = FirebaseOptions(
      apiKey: 'AIzaTestKey',
      appId: '1:123456:android:abc123',
      messagingSenderId: '123456',
      projectId: 'tripmate-live',
    );
    const iosOptions = FirebaseOptions(
      apiKey: 'AIzaTestKey',
      appId: '1:123456:ios:abc123',
      messagingSenderId: '123456',
      projectId: 'tripmate-live',
    );

    test('admits HTTPS Web, Android, and iOS production builds', () {
      expect(
        selectProduction(
          mode: 'PRODUCTION',
          project: 'tripmate-live',
          webOrigin: Uri.parse('https://tripmate.app'),
          options: webOptions,
          isWeb: true,
        ).production,
        isTrue,
      );
      expect(
        selectProduction(
          mode: 'PRODUCTION',
          project: 'tripmate-live',
          webOrigin: null,
          options: androidOptions,
          isWeb: false,
        ).production,
        isTrue,
      );
      expect(
        selectProduction(
          mode: 'PRODUCTION',
          project: 'tripmate-live',
          webOrigin: null,
          options: iosOptions,
          isWeb: false,
        ).production,
        isTrue,
      );
    });

    test('rejects insecure HTTP web origins or mismatched platform app IDs', () {
      expect(
        () => selectProduction(
          mode: 'PRODUCTION',
          project: 'tripmate-live',
          webOrigin: Uri.parse('http://tripmate.app'),
          options: webOptions,
          isWeb: true,
        ),
        throwsFormatException,
      );
      expect(
        () => selectProduction(
          mode: 'PRODUCTION',
          project: 'tripmate-live',
          webOrigin: null,
          options: webOptions,
          isWeb: false,
        ),
        throwsFormatException,
      );
    });
  });

  group('AuthOtpClient', () {
    test('resolves stable Vercel OTP endpoint for both Web and Mobile production', () {
      expect(
        AuthOtpClient.resolveEndpoint(
          configured: '',
          isWeb: true,
          webBaseUri: Uri.parse('https://tripmate-518b6.web.app'),
        ).toString(),
        defaultProductionAuthOtpEndpoint,
      );
      expect(
        AuthOtpClient.resolveEndpoint(
          configured: '',
          isWeb: false,
        ).toString(),
        defaultProductionAuthOtpEndpoint,
      );
    });

    test('sends verification OTP request with Bearer token and parses errors', () async {
      late http.Request captured;
      final client = AuthOtpClient(
        baseUri: Uri.parse('https://tripmate.app/v5/auth'),
        client: MockClient((request) async {
          captured = request;
          if (request.url.path.endsWith('/otp/request-verification')) {
            return http.Response(
              jsonEncode({
                'status': 'sent',
                'expiresInSeconds': 600,
                'cooldownSeconds': 60,
                'maskedEmail': 'h***h@example.com',
              }),
              200,
            );
          }
          return http.Response(
            jsonEncode({'code': 'otp-invalid', 'remainingAttempts': 3}),
            400,
          );
        }),
      );

      final sent = await client.requestVerificationOtp(
        idToken: 'id-token-123',
        locale: 'vi',
      );
      expect(captured.headers['Authorization'], 'Bearer id-token-123');
      expect(sent.maskedEmail, 'h***h@example.com');
      expect(sent.cooldownSeconds, 60);

      await expectLater(
        () => client.verifyEmailOtp(idToken: 'id-token-123', code: '000000'),
        throwsA(
          isA<AuthOtpException>()
              .having((e) => e.code, 'code', 'otp-invalid')
              .having((e) => e.remainingAttempts, 'remainingAttempts', 3),
        ),
      );
    });
  });

  group('Auth UI widgets', () {
    testWidgets('OtpCodeInput supports pasting a full 6-digit OTP', (
      tester,
    ) async {
      String latest = '';
      String? completed;
      await tester.pumpWidget(
        MaterialApp(
          theme: Afterglow.theme(),
          home: Scaffold(
            body: OtpCodeInput(
              onChanged: (value) => latest = value,
              onCompleted: (value) => completed = value,
            ),
          ),
        ),
      );

      await tester.enterText(find.byKey(const ValueKey('otp-digit-0')), '482910');
      await tester.pump();
      expect(latest, '482910');
      expect(completed, '482910');
    });

    testWidgets(
      'ProductionAuthPanel renders Google Sign-In, Email/Password, OTP, and Reset flows',
      (tester) async {
        final email = TextEditingController();
        final password = TextEditingController();
        final confirm = TextEditingController();
        final fullName = TextEditingController();
        final handle = TextEditingController();
        addTearDown(() {
          email.dispose();
          password.dispose();
          confirm.dispose();
          fullName.dispose();
          handle.dispose();
        });

        AuthScreenMode mode = AuthScreenMode.signIn;
        String otp = '';
        var googleTapped = false;
        var verifyTapped = false;

        Future<void> pumpPanel(StateSetter? rebuild) async {
          await tester.pumpWidget(
            MaterialApp(
              locale: const Locale('vi'),
              supportedLocales: const [Locale('en'), Locale('vi')],
              localizationsDelegates: GlobalMaterialLocalizations.delegates,
              theme: Afterglow.theme(),
              home: Scaffold(
                body: StatefulBuilder(
                  builder: (context, setState) => ProductionAuthPanel(
                    mode: mode,
                    busy: false,
                    message: '',
                    isError: false,
                    emailController: email,
                    passwordController: password,
                    confirmPasswordController: confirm,
                    fullNameController: fullName,
                    handleController: handle,
                    otpCode: otp,
                    otpMaskedEmail: 'h***h@example.com',
                    resendCooldownSeconds: 45,
                    googleProfileSetup: true,
                    onModeSelected: (next) => setState(() => mode = next),
                    onSignInEmail: () {},
                    onSignUpEmail: () {},
                    onGoogleSignIn: () => googleTapped = true,
                    onOtpChanged: (value) => setState(() => otp = value),
                    onVerifyEmailOtp: () => verifyTapped = true,
                    onResendOtp: () {},
                    onRequestPasswordReset: () {},
                    onConfirmPasswordReset: () {},
                    onCompleteProfile: () {},
                    onSignOutPending: () {},
                  ),
                ),
              ),
            ),
          );
        }

        await pumpPanel(null);
        expect(find.byKey(const ValueKey('auth-google-button')), findsOneWidget);
        expect(find.text('Tiếp tục với Google'), findsOneWidget);
        await tester.tap(find.byKey(const ValueKey('auth-google-button')));
        expect(googleTapped, isTrue);

        // Switch to Sign Up
        await tester.tap(find.byKey(const ValueKey('auth-tab-signup')));
        await tester.pump();
        expect(find.byKey(const ValueKey('auth-name-field')), findsOneWidget);
        expect(find.byKey(const ValueKey('auth-handle-field')), findsOneWidget);

        // Render OTP verification mode
        mode = AuthScreenMode.verifyEmailOtp;
        await pumpPanel(null);
        expect(find.text('Nhập mã xác thực OTP'), findsOneWidget);
        expect(find.text('Gửi lại mã sau 00:45'), findsOneWidget);
        await tester.enterText(
          find.byKey(const ValueKey('otp-digit-0')),
          '654321',
        );
        await tester.pump();
        expect(verifyTapped, isTrue);

        // Render Complete Profile mode after Google Sign-In
        mode = AuthScreenMode.completeProfile;
        await pumpPanel(null);
        expect(find.text('Hoàn tất hồ sơ TripMate'), findsOneWidget);
        expect(
          find.byKey(const ValueKey('auth-profile-handle-field')),
          findsOneWidget,
        );
      },
    );
  });
}
