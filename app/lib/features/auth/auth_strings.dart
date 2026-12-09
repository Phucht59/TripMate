import 'auth_models.dart';

class AuthStrings {
  const AuthStrings._(this.vi);

  factory AuthStrings.of(bool vi) => vi ? _vi : _en;

  static const _vi = AuthStrings._(true);
  static const _en = AuthStrings._(false);

  final bool vi;

  String get signInTab => vi ? 'Đăng nhập' : 'Sign in';
  String get signUpTab => vi ? 'Đăng ký' : 'Create account';
  String get signInTitle => vi ? 'Chào mừng trở lại' : 'Welcome back';
  String get signInSubtitle => vi
      ? 'Đăng nhập bằng email hoặc tài khoản Google của bạn.'
      : 'Sign in with your email or Google account.';
  String get signUpTitle => vi ? 'Tạo tài khoản TripMate' : 'Create your TripMate account';
  String get signUpSubtitle => vi
      ? 'Xác thực nhanh bằng mã OTP gửi về email, hoặc tiếp tục với Google.'
      : 'Verify with a 6-digit email OTP, or continue with Google.';
  String get emailSignInSubtitle =>
      vi ? 'Đăng nhập bằng email và mật khẩu.' : 'Sign in with email and password.';
  String get signUpLinkSubtitle => vi
      ? 'Tạo tài khoản rồi xác thực qua liên kết gửi đến email.'
      : 'Create an account and verify it with an email link.';
  String get continueWithGoogle =>
      vi ? 'Tiếp tục với Google' : 'Continue with Google';
  String get signUpWithGoogle =>
      vi ? 'Đăng ký nhanh bằng Google' : 'Sign up with Google';
  String get orWithEmail => vi ? 'hoặc bằng email' : 'or with email';

  String get displayNameLabel => vi ? 'Tên hiển thị' : 'Display name';
  String get displayNameHint => vi ? 'Ví dụ: Trần Hạnh' : 'e.g. Alex Nguyen';
  String get handleLabel => vi ? 'Handle duy nhất' : 'Unique handle';
  String get handleHelper => vi
      ? '3–48 ký tự gồm chữ thường, số hoặc dấu gạch nối (-)'
      : '3–48 lowercase letters, numbers, or hyphens';
  String get emailLabel => 'Email';
  String get emailHint => 'ban@example.com';
  String get passwordLabel => vi ? 'Mật khẩu' : 'Password';
  String get newPasswordLabel => vi ? 'Mật khẩu mới' : 'New password';
  String get confirmPasswordLabel =>
      vi ? 'Xác nhận mật khẩu mới' : 'Confirm new password';
  String get showPassword => vi ? 'Hiện mật khẩu' : 'Show password';
  String get hidePassword => vi ? 'Ẩn mật khẩu' : 'Hide password';

  String get forgotPasswordLink => vi ? 'Quên mật khẩu?' : 'Forgot password?';
  String get signInButton => vi ? 'Đăng nhập' : 'Sign in';
  String get signUpButton =>
      vi ? 'Tạo tài khoản & gửi mã OTP' : 'Create account & send OTP';
  String get signUpLinkButton => vi ? 'Tạo tài khoản' : 'Create account';

  // OTP verification
  String get verifyOtpTitle =>
      vi ? 'Nhập mã xác thực OTP' : 'Enter verification code';
  String verifyOtpSubtitle(String maskedEmail) => vi
      ? 'Chúng tôi đã gửi mã gồm 6 chữ số đến $maskedEmail. Mã có hiệu lực trong 10 phút.'
      : 'We sent a 6-digit code to $maskedEmail. The code expires in 10 minutes.';
  String get verifyOtpButton => vi ? 'Xác thực email' : 'Verify email';
  String get resendOtpButton => vi ? 'Gửi lại mã OTP' : 'Resend code';
  String resendOtpCooldown(int seconds) {
    final mm = (seconds ~/ 60).toString().padLeft(2, '0');
    final ss = (seconds % 60).toString().padLeft(2, '0');
    return vi ? 'Gửi lại mã sau $mm:$ss' : 'Resend code in $mm:$ss';
  }
  String get switchAccountButton =>
      vi ? 'Dùng email khác' : 'Use a different email';
  String get otpInputHint => vi
      ? 'Có thể dán trực tiếp mã 6 chữ số'
      : 'You can paste the full 6-digit code';

  // Forgot password
  String get forgotTitle => vi ? 'Quên mật khẩu' : 'Reset your password';
  String get forgotSubtitle => vi
      ? 'Nhập email đã đăng ký để nhận mã OTP 6 chữ số đặt lại mật khẩu.'
      : 'Enter your registered email to receive a 6-digit reset OTP.';
  String get forgotLinkSubtitle => vi
      ? 'Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu.'
      : 'Enter your registered email to receive a password reset link.';
  String get sendResetOtpButton => vi ? 'Gửi mã OTP' : 'Send reset code';
  String get sendResetLinkButton => vi ? 'Gửi liên kết đặt lại' : 'Send reset link';
  String get resetConfirmTitle =>
      vi ? 'Đặt mật khẩu mới' : 'Set a new password';
  String resetConfirmSubtitle(String maskedEmail) => vi
      ? 'Nhập mã OTP 6 chữ số đã gửi đến $maskedEmail cùng mật khẩu mới.'
      : 'Enter the 6-digit code sent to $maskedEmail and choose a new password.';
  String get resetConfirmButton =>
      vi ? 'Cập nhật mật khẩu' : 'Update password';
  String get backToSignIn => vi ? 'Quay lại đăng nhập' : 'Back to sign in';

  // Complete profile
  String get completeProfileTitle =>
      vi ? 'Hoàn tất hồ sơ TripMate' : 'Complete your TripMate profile';
  String completeProfileSubtitle(bool viaGoogle) => viaGoogle
      ? (vi
            ? 'Tài khoản Google đã được xác thực. Chọn tên hiển thị và handle duy nhất để bắt đầu.'
            : 'Your Google account is verified. Confirm your display name and unique handle to get started.')
      : (vi
            ? 'Email đã được xác thực thành công. Chọn tên hiển thị và handle duy nhất để bắt đầu.'
            : 'Your email is verified. Choose your display name and unique handle to continue.');
  String get completeProfileButton =>
      vi ? 'Hoàn tất & vào TripMate' : 'Finish setup';
  String get signOutLink => vi ? 'Đăng xuất' : 'Sign out';

  // Password strength
  String get passwordRuleMinLength =>
      vi ? 'Tối thiểu 12 ký tự' : 'At least 12 characters';
  String get passwordRuleMix =>
      vi ? 'Nên kết hợp chữ cái, số và ký tự đặc biệt' : 'Mix letters, numbers & symbols';
  String passwordStrengthLabel(int score) => switch (score) {
    <= 1 => vi ? 'Quá ngắn' : 'Too short',
    2 => vi ? 'Trung bình' : 'Fair',
    3 => vi ? 'Khá mạnh' : 'Good',
    _ => vi ? 'Mạnh' : 'Strong',
  };

  // Status & errors
  String otpErrorMessage(AuthOtpException error) => switch (error.code) {
    'otp-invalid' => error.remainingAttempts != null
        ? (vi
              ? 'Mã OTP không chính xác. Còn ${error.remainingAttempts} lần thử.'
              : 'Incorrect OTP code. ${error.remainingAttempts} attempts remaining.')
        : (vi ? 'Mã OTP không chính xác.' : 'Incorrect OTP code.'),
    'otp-expired' => vi
        ? 'Mã OTP đã hết hạn. Vui lòng bấm gửi lại mã mới.'
        : 'This OTP code has expired. Request a new code.',
    'otp-too-many-attempts' => vi
        ? 'Bạn đã nhập sai quá số lần quy định. Vui lòng yêu cầu mã OTP mới.'
        : 'Too many invalid attempts. Request a new OTP code.',
    'otp-cooldown' => vi
        ? 'Vui lòng chờ ${error.retryAfterSeconds ?? 60} giây trước khi gửi lại mã.'
        : 'Please wait ${error.retryAfterSeconds ?? 60}s before requesting another code.',
    'otp-rate-limited' => vi
        ? 'Bạn đã yêu cầu quá nhiều mã OTP. Vui lòng thử lại sau ít phút.'
        : 'Too many OTP requests. Please try again later.',
    'weak-password' => vi
        ? 'Mật khẩu mới phải có từ 12 đến 128 ký tự.'
        : 'Password must be between 12 and 128 characters.',
    'invalid-email' => vi
        ? 'Địa chỉ email không hợp lệ.'
        : 'Enter a valid email address.',
    'sign-in-required' => vi
        ? 'Vui lòng đăng xuất rồi đăng nhập lại để xác nhận email hiện tại.'
        : 'Sign out and sign in again to confirm your current email address.',
    'verification-provider-not-supported' => vi
        ? 'Phương thức đăng nhập này chưa hỗ trợ xác minh email bằng mã OTP.'
        : 'This sign-in method does not support email verification by OTP.',
    'otp-mail-unavailable' || 'otp-service-unconfigured' => vi
        ? 'Dịch vụ gửi email OTP chưa sẵn sàng. Vui lòng thử lại sau.'
        : 'Email OTP delivery is temporarily unavailable. Try again shortly.',
    _ => vi
        ? 'Không thể xử lý yêu cầu OTP. Vui lòng kiểm tra kết nối và thử lại.'
        : 'Could not complete the OTP request. Check your connection and retry.',
  };
}
