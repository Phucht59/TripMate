import '../../app/account_enrollment.dart';

enum AuthScreenMode {
  signIn,
  signUp,
  verifyEmailOtp,
  forgotPasswordRequest,
  forgotPasswordConfirm,
  completeProfile,
}

class OtpRequestResult {
  const OtpRequestResult({
    required this.status,
    this.alreadyVerified = false,
    this.expiresInSeconds = 600,
    this.cooldownSeconds = 60,
    this.maskedEmail,
  });

  final String status;
  final bool alreadyVerified;
  final int expiresInSeconds;
  final int cooldownSeconds;
  final String? maskedEmail;
}

class AuthOtpException implements Exception {
  const AuthOtpException({
    required this.code,
    required this.statusCode,
    this.retryAfterSeconds,
    this.remainingAttempts,
  });

  final String code;
  final int statusCode;
  final int? retryAfterSeconds;
  final int? remainingAttempts;

  @override
  String toString() => 'AuthOtpException($statusCode, $code)';
}

class PasswordAssessment {
  const PasswordAssessment({
    required this.hasMinLength,
    required this.withinMaxLength,
    required this.hasLetter,
    required this.hasDigit,
    required this.hasSymbol,
  });

  final bool hasMinLength;
  final bool withinMaxLength;
  final bool hasLetter;
  final bool hasDigit;
  final bool hasSymbol;

  bool get isValid => hasMinLength && withinMaxLength;

  /// 0 (empty) to 4 (strong).
  int get score {
    if (!hasMinLength) return 1;
    var points = 1;
    if (hasLetter) points++;
    if (hasDigit) points++;
    if (hasSymbol) points++;
    return points;
  }
}

abstract final class AuthValidation {
  static const int minPasswordLength = 12;
  static const int maxPasswordLength = 128;
  static const int otpLength = 6;

  static final RegExp _emailPattern = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$');
  static final RegExp _otpPattern = RegExp(r'^\d{6}$');

  static String? normalizeEmail(String raw) {
    final trimmed = raw.trim().toLowerCase();
    if (trimmed.length < 5 ||
        trimmed.length > 254 ||
        !_emailPattern.hasMatch(trimmed)) {
      return null;
    }
    return trimmed;
  }

  static bool isValidOtp(String raw) => _otpPattern.hasMatch(raw.trim());

  static PasswordAssessment evaluatePassword(String value) {
    return PasswordAssessment(
      hasMinLength: value.length >= minPasswordLength,
      withinMaxLength: value.length <= maxPasswordLength,
      hasLetter: RegExp(r'[A-Za-z]').hasMatch(value),
      hasDigit: RegExp(r'\d').hasMatch(value),
      hasSymbol: RegExp(r'[^A-Za-z0-9\s]').hasMatch(value),
    );
  }

  static String maskEmail(String email) {
    final parts = email.trim().split('@');
    if (parts.length != 2 || parts[0].isEmpty || parts[1].isEmpty) return '***';
    final local = parts[0];
    final domain = parts[1];
    if (local.length <= 2) return '${local[0]}***@$domain';
    return '${local[0]}***${local[local.length - 1]}@$domain';
  }

  /// Derives a valid TripMate handle suggestion from a Google display name or email.
  static String suggestHandle({String? displayName, String? email}) {
    final source = (displayName != null && displayName.trim().isNotEmpty)
        ? displayName.trim()
        : (email ?? '').split('@').first.trim();
    if (source.isEmpty) return '';
    final folded = _foldVietnameseDiacritics(source.toLowerCase());
    var candidate = folded
        .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
        .replaceAll(RegExp(r'-+'), '-')
        .replaceAll(RegExp(r'^-+|-+$'), '');
    if (candidate.length > 48) {
      candidate = candidate
          .substring(0, 48)
          .replaceAll(RegExp(r'-+$'), '');
    }
    if (candidate.length < 3 && candidate.isNotEmpty) {
      candidate = '${candidate}trip';
    }
    return AccountEnrollment.validateHandle(candidate) ?? '';
  }

  static String _foldVietnameseDiacritics(String input) {
    const groups = <(String, String)>[
      ('a', 'àáạảãâầấậẩẫăằắặẳẵ'),
      ('e', 'èéẹẻẽêềếệểễ'),
      ('i', 'ìíịỉĩ'),
      ('o', 'òóọỏõôồốộổỗơờớợởỡ'),
      ('u', 'ùúụủũưừứựửữ'),
      ('y', 'ỳýỵỷỹ'),
      ('d', 'đ'),
    ];
    var out = input;
    for (final (replacement, chars) in groups) {
      for (final rune in chars.runes) {
        out = out.replaceAll(String.fromCharCode(rune), replacement);
      }
    }
    return out;
  }
}
