import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import 'auth_models.dart';

const configuredAuthOtpEndpoint = String.fromEnvironment(
  'TRIPMATE_AUTH_OTP_ENDPOINT',
);

/// Public HTTPS production OTP API endpoint hosted on Vercel (non-secret).
const defaultProductionAuthOtpEndpoint =
    'https://api.heytripmate.me/v5/auth';

class AuthOtpClient {
  AuthOtpClient({required this.baseUri, http.Client? client})
    : _client = client ?? http.Client(),
      _ownsClient = client == null;

  final Uri baseUri;
  final http.Client _client;
  final bool _ownsClient;

  static Uri? resolveEndpoint({
    String configured = configuredAuthOtpEndpoint,
    bool isWeb = kIsWeb,
    Uri? webBaseUri,
  }) {
    final trimmed = configured.trim();
    if (trimmed.isNotEmpty) {
      final parsed = Uri.tryParse(trimmed);
      if (parsed == null || !parsed.hasScheme || parsed.host.isEmpty) {
        return null;
      }
      final loopback =
          parsed.host == '127.0.0.1' || parsed.host == 'localhost';
      if (parsed.scheme == 'https' || (loopback && parsed.scheme == 'http')) {
        return _stripTrailingSlash(parsed);
      }
      return null;
    }
    if (isWeb) {
      final origin = webBaseUri ?? Uri.base;
      if (origin.scheme == 'https' &&
          origin.host.isNotEmpty &&
          origin.host != 'localhost' &&
          origin.host != '127.0.0.1') {
        return Uri.parse(defaultProductionAuthOtpEndpoint);
      }
      return null;
    }
    // Mobile production (Android / iOS) uses the stable HTTPS OTP endpoint.
    return Uri.parse(defaultProductionAuthOtpEndpoint);
  }

  static Uri _stripTrailingSlash(Uri uri) {
    final path = uri.path.endsWith('/') && uri.path.length > 1
        ? uri.path.substring(0, uri.path.length - 1)
        : uri.path;
    return uri.replace(path: path);
  }

  Uri _route(String suffix) {
    final prefix = baseUri.path == '/' ? '' : baseUri.path;
    return baseUri.replace(path: '$prefix$suffix');
  }

  Future<OtpRequestResult> requestVerificationOtp({
    required String idToken,
    String locale = 'vi',
  }) async {
    final payload = await _postJson(
      '/otp/request-verification',
      body: {'locale': locale},
      idToken: idToken,
    );
    final status = payload['status'] as String? ?? 'sent';
    return OtpRequestResult(
      status: status,
      alreadyVerified:
          status == 'already-verified' || payload['emailVerified'] == true,
      expiresInSeconds: (payload['expiresInSeconds'] as num?)?.toInt() ?? 600,
      cooldownSeconds: (payload['cooldownSeconds'] as num?)?.toInt() ?? 60,
      maskedEmail: payload['maskedEmail'] as String?,
    );
  }

  Future<void> verifyEmailOtp({
    required String idToken,
    required String code,
  }) async {
    await _postJson(
      '/otp/verify-email',
      body: {'code': code.trim()},
      idToken: idToken,
    );
  }

  Future<OtpRequestResult> requestPasswordResetOtp({
    required String email,
    String locale = 'vi',
  }) async {
    final payload = await _postJson(
      '/otp/request-password-reset',
      body: {'email': email.trim(), 'locale': locale},
    );
    return OtpRequestResult(
      status: payload['status'] as String? ?? 'sent',
      expiresInSeconds: (payload['expiresInSeconds'] as num?)?.toInt() ?? 600,
      cooldownSeconds: (payload['cooldownSeconds'] as num?)?.toInt() ?? 60,
      maskedEmail: payload['maskedEmail'] as String?,
    );
  }

  Future<void> confirmPasswordResetOtp({
    required String email,
    required String code,
    required String newPassword,
  }) async {
    await _postJson(
      '/otp/confirm-password-reset',
      body: {
        'email': email.trim(),
        'code': code.trim(),
        'newPassword': newPassword,
      },
    );
  }

  Future<Map<String, dynamic>> _postJson(
    String suffix, {
    required Map<String, Object?> body,
    String? idToken,
  }) async {
    final headers = <String, String>{
      'Content-Type': 'application/json; charset=utf-8',
      'Accept': 'application/json',
      if (idToken != null && idToken.isNotEmpty)
        'Authorization': 'Bearer $idToken',
    };
    final response = await _client
        .post(_route(suffix), headers: headers, body: jsonEncode(body))
        .timeout(const Duration(seconds: 15));

    Map<String, dynamic> decoded = const {};
    if (response.body.isNotEmpty) {
      try {
        final parsed = jsonDecode(response.body);
        if (parsed is Map<String, dynamic>) decoded = parsed;
      } catch (_) {
        // Leave decoded empty for malformed error bodies.
      }
    }

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return decoded;
    }

    throw AuthOtpException(
      code: decoded['code'] as String? ?? 'auth-service-unavailable',
      statusCode: response.statusCode,
      retryAfterSeconds: (decoded['retryAfterSeconds'] as num?)?.toInt(),
      remainingAttempts: (decoded['remainingAttempts'] as num?)?.toInt(),
    );
  }

  void close() {
    if (_ownsClient) _client.close();
  }
}
