import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/afterglow.dart';
import '../../app/afterglow_language.dart';
import 'auth_models.dart';
import 'auth_strings.dart';

/// Vector Google 'G' mark rendered without external image or network assets.
class GoogleGLogo extends StatelessWidget {
  const GoogleGLogo({this.size = 18, super.key});

  final double size;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: size,
    height: size,
    child: CustomPaint(painter: _GoogleLogoPainter()),
  );
}

class _GoogleLogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final stroke = size.width * 0.2;
    final rect = Rect.fromLTWH(
      stroke / 2,
      stroke / 2,
      size.width - stroke,
      size.height - stroke,
    );
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.butt;

    const pi = 3.1415926535897932;
    // Blue arc (right -> bottom-right)
    paint.color = const Color(0xFF4285F4);
    canvas.drawArc(rect, -0.05 * pi, 0.32 * pi, false, paint);
    // Green arc (bottom)
    paint.color = const Color(0xFF34A853);
    canvas.drawArc(rect, 0.25 * pi, 0.56 * pi, false, paint);
    // Yellow arc (left)
    paint.color = const Color(0xFFFBBC05);
    canvas.drawArc(rect, 0.80 * pi, 0.42 * pi, false, paint);
    // Red arc (top)
    paint.color = const Color(0xFFEA4335);
    canvas.drawArc(rect, 1.20 * pi, 0.55 * pi, false, paint);

    // Horizontal crossbar for the 'G'
    final barPaint = Paint()
      ..color = const Color(0xFF4285F4)
      ..style = PaintingStyle.fill;
    final barTop = size.height * 0.42;
    final barHeight = stroke;
    canvas.drawRect(
      Rect.fromLTWH(size.width * 0.50, barTop, size.width * 0.48, barHeight),
      barPaint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Accessible 6-digit OTP input with auto-advance, backspace nav & full paste support.
class OtpCodeInput extends StatefulWidget {
  const OtpCodeInput({
    required this.onChanged,
    this.onCompleted,
    this.enabled = true,
    this.hasError = false,
    this.vi = true,
    super.key,
  });

  final ValueChanged<String> onChanged;
  final ValueChanged<String>? onCompleted;
  final bool enabled;
  final bool hasError;
  final bool vi;

  @override
  State<OtpCodeInput> createState() => OtpCodeInputState();
}

class OtpCodeInputState extends State<OtpCodeInput> {
  static const _length = AuthValidation.otpLength;
  late final List<TextEditingController> _controllers = List.generate(
    _length,
    (_) => TextEditingController(),
  );
  late final List<FocusNode> _nodes = List.generate(
    _length,
    (_) => FocusNode(),
  );

  String get currentCode => _controllers.map((c) => c.text).join();

  void clear() {
    for (final controller in _controllers) {
      controller.clear();
    }
    widget.onChanged('');
    if (_nodes.first.canRequestFocus) {
      _nodes.first.requestFocus();
    }
  }

  @override
  void dispose() {
    for (final controller in _controllers) {
      controller.dispose();
    }
    for (final node in _nodes) {
      node.dispose();
    }
    super.dispose();
  }

  void _handleChanged(int index, String raw) {
    final digits = raw.replaceAll(RegExp(r'\D'), '');
    if (digits.isEmpty) {
      _controllers[index].clear();
      widget.onChanged(currentCode);
      return;
    }

    if (digits.length > 1) {
      // Paste or SMS/email autofill into any box.
      final start = digits.length >= _length ? 0 : index;
      for (var i = 0; i < digits.length && start + i < _length; i++) {
        _controllers[start + i].text = digits[i];
      }
      final nextIndex = (start + digits.length).clamp(0, _length - 1);
      _nodes[nextIndex].requestFocus();
    } else {
      _controllers[index].text = digits;
      _controllers[index].selection = const TextSelection.collapsed(offset: 1);
      if (index + 1 < _length) {
        _nodes[index + 1].requestFocus();
      } else {
        _nodes[index].unfocus();
      }
    }

    final code = currentCode;
    widget.onChanged(code);
    if (code.length == _length) {
      widget.onCompleted?.call(code);
    }
  }

  KeyEventResult _handleKeyEvent(int index, KeyEvent event) {
    if (event is KeyDownEvent &&
        event.logicalKey == LogicalKeyboardKey.backspace &&
        _controllers[index].text.isEmpty &&
        index > 0) {
      _controllers[index - 1].clear();
      _nodes[index - 1].requestFocus();
      widget.onChanged(currentCode);
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final borderColor = widget.hasError ? colors.error : colors.outlineVariant;
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        for (var i = 0; i < _length; i++) ...[
          if (i > 0) const SizedBox(width: 8),
          Expanded(
            child: Semantics(
              label: widget.vi
                  ? 'Chữ số OTP ${i + 1} trên $_length'
                  : 'OTP digit ${i + 1} of $_length',
              child: Focus(
                onKeyEvent: (_, event) => _handleKeyEvent(i, event),
                child: TextField(
                  key: ValueKey('otp-digit-$i'),
                  controller: _controllers[i],
                  focusNode: _nodes[i],
                  enabled: widget.enabled,
                  textAlign: TextAlign.center,
                  keyboardType: TextInputType.number,
                  autofillHints: i == 0
                      ? const [AutofillHints.oneTimeCode]
                      : null,
                  textInputAction: i == _length - 1
                      ? TextInputAction.done
                      : TextInputAction.next,
                  style: Theme.of(context).textTheme.headlineSmall
                      ?.copyWith(fontWeight: FontWeight.w700, letterSpacing: 0),
                  decoration: InputDecoration(
                    counterText: '',
                    contentPadding: const EdgeInsets.symmetric(vertical: 14),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide(color: borderColor, width: 1.2),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide(
                        color: widget.hasError ? colors.error : colors.primary,
                        width: 2,
                      ),
                    ),
                  ),
                  onChanged: (value) => _handleChanged(i, value),
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class PasswordStrengthMeter extends StatelessWidget {
  const PasswordStrengthMeter({
    required this.password,
    required this.strings,
    super.key,
  });

  final String password;
  final AuthStrings strings;

  @override
  Widget build(BuildContext context) {
    if (password.isEmpty) return const SizedBox.shrink();
    final assessment = AuthValidation.evaluatePassword(password);
    final colors = Theme.of(context).colorScheme;
    final activeColor = switch (assessment.score) {
      <= 1 => colors.error,
      2 => const Color(0xFFD97706),
      3 => const Color(0xFF0E9F6E),
      _ => const Color(0xFF047857),
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 8),
        Row(
          children: [
            for (var i = 0; i < 4; i++) ...[
              if (i > 0) const SizedBox(width: 6),
              Expanded(
                child: AnimatedContainer(
                  duration: AfterglowMotion.of(
                    context,
                    AfterglowMotion.feedback,
                  ),
                  height: 4,
                  decoration: BoxDecoration(
                    color: i < assessment.score
                        ? activeColor
                        : colors.outlineVariant,
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
              ),
            ],
            const SizedBox(width: 10),
            Text(
              strings.passwordStrengthLabel(assessment.score),
              style: Theme.of(context).textTheme.labelSmall
                  ?.copyWith(color: activeColor, fontWeight: FontWeight.w700),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            Icon(
              assessment.hasMinLength
                  ? Icons.check_circle_outline
                  : Icons.radio_button_unchecked,
              size: 14,
              color: assessment.hasMinLength
                  ? const Color(0xFF0E9F6E)
                  : colors.onSurfaceVariant,
            ),
            const SizedBox(width: 6),
            Expanded(
              child: Text(
                '${strings.passwordRuleMinLength} · ${strings.passwordRuleMix}',
                style: Theme.of(context).textTheme.bodySmall
                    ?.copyWith(color: colors.onSurfaceVariant),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class ProductionAuthPanel extends StatefulWidget {
  const ProductionAuthPanel({
    required this.mode,
    required this.busy,
    required this.message,
    required this.isError,
    required this.emailController,
    required this.passwordController,
    required this.confirmPasswordController,
    required this.fullNameController,
    required this.handleController,
    required this.otpCode,
    required this.otpMaskedEmail,
    required this.resendCooldownSeconds,
    required this.googleProfileSetup,
    required this.onModeSelected,
    required this.onSignInEmail,
    required this.onSignUpEmail,
    required this.onGoogleSignIn,
    this.onFacebookSignIn,
    this.useEmailLinks = false,
    required this.onOtpChanged,
    required this.onVerifyEmailOtp,
    required this.onResendOtp,
    required this.onRequestPasswordReset,
    required this.onConfirmPasswordReset,
    required this.onCompleteProfile,
    required this.onSignOutPending,
    super.key,
  });

  final AuthScreenMode mode;
  final bool busy;
  final String message;
  final bool isError;
  final TextEditingController emailController;
  final TextEditingController passwordController;
  final TextEditingController confirmPasswordController;
  final TextEditingController fullNameController;
  final TextEditingController handleController;
  final String otpCode;
  final String otpMaskedEmail;
  final int resendCooldownSeconds;
  final bool googleProfileSetup;
  final ValueChanged<AuthScreenMode> onModeSelected;
  final VoidCallback onSignInEmail;
  final VoidCallback onSignUpEmail;
  final VoidCallback? onGoogleSignIn;
  final VoidCallback? onFacebookSignIn;
  final bool useEmailLinks;
  final ValueChanged<String> onOtpChanged;
  final VoidCallback onVerifyEmailOtp;
  final VoidCallback onResendOtp;
  final VoidCallback onRequestPasswordReset;
  final VoidCallback onConfirmPasswordReset;
  final VoidCallback onCompleteProfile;
  final VoidCallback onSignOutPending;

  @override
  State<ProductionAuthPanel> createState() => _ProductionAuthPanelState();
}

class _ProductionAuthPanelState extends State<ProductionAuthPanel> {
  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  final _otpInputKey = GlobalKey<OtpCodeInputState>();

  @override
  void didUpdateWidget(covariant ProductionAuthPanel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.mode != widget.mode) {
      _obscurePassword = true;
      _obscureConfirm = true;
    }
  }

  @override
  Widget build(BuildContext context) {
    final vi = afterglowVietnamese(context);
    final strings = AuthStrings.of(vi);
    final theme = Theme.of(context);
    final colors = theme.colorScheme;

    return Center(
      child: SingleChildScrollView(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 440),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (widget.mode == AuthScreenMode.signIn ||
                    widget.mode == AuthScreenMode.signUp) ...[
                  _AuthModeTabs(
                    signUp: widget.mode == AuthScreenMode.signUp,
                    busy: widget.busy,
                    strings: strings,
                    onSelect: (isSignUp) => widget.onModeSelected(
                      isSignUp ? AuthScreenMode.signUp : AuthScreenMode.signIn,
                    ),
                  ),
                  const SizedBox(height: 22),
                ],
                _buildHeader(context, strings),
                if (widget.message.trim().isNotEmpty) ...[
                  const SizedBox(height: 16),
                  _StatusBanner(
                    message: widget.message,
                    isError: widget.isError,
                  ),
                ],
                const SizedBox(height: 20),
                switch (widget.mode) {
                  AuthScreenMode.signIn => _buildSignIn(
                    context,
                    strings,
                    colors,
                  ),
                  AuthScreenMode.signUp => _buildSignUp(
                    context,
                    strings,
                    colors,
                  ),
                  AuthScreenMode.verifyEmailOtp => _buildVerifyOtp(
                    context,
                    strings,
                    colors,
                    vi,
                  ),
                  AuthScreenMode.forgotPasswordRequest => _buildForgotRequest(
                    context,
                    strings,
                  ),
                  AuthScreenMode.forgotPasswordConfirm => _buildForgotConfirm(
                    context,
                    strings,
                    colors,
                    vi,
                  ),
                  AuthScreenMode.completeProfile => _buildCompleteProfile(
                    context,
                    strings,
                    colors,
                  ),
                },
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(BuildContext context, AuthStrings strings) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final (title, subtitle, icon) = switch (widget.mode) {
      AuthScreenMode.signIn => (
        strings.signInTitle,
        widget.onGoogleSignIn == null && widget.onFacebookSignIn == null
            ? strings.emailSignInSubtitle
            : strings.signInSubtitle,
        null,
      ),
      AuthScreenMode.signUp => (
        strings.signUpTitle,
        widget.useEmailLinks ? strings.signUpLinkSubtitle : strings.signUpSubtitle,
        null,
      ),
      AuthScreenMode.verifyEmailOtp => (
        strings.verifyOtpTitle,
        strings.verifyOtpSubtitle(widget.otpMaskedEmail),
        Icons.mark_email_read_outlined,
      ),
      AuthScreenMode.forgotPasswordRequest => (
        strings.forgotTitle,
        widget.useEmailLinks ? strings.forgotLinkSubtitle : strings.forgotSubtitle,
        Icons.lock_reset_outlined,
      ),
      AuthScreenMode.forgotPasswordConfirm => (
        strings.resetConfirmTitle,
        strings.resetConfirmSubtitle(widget.otpMaskedEmail),
        Icons.verified_user_outlined,
      ),
      AuthScreenMode.completeProfile => (
        strings.completeProfileTitle,
        strings.completeProfileSubtitle(widget.googleProfileSetup),
        Icons.person_add_alt_1_outlined,
      ),
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (icon != null) ...[
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: colors.secondaryContainer,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(icon, color: colors.onSecondaryContainer, size: 22),
          ),
          const SizedBox(height: 14),
        ],
        Text(
          title,
          style: theme.textTheme.headlineMedium?.copyWith(
            fontWeight: FontWeight.w800,
            letterSpacing: -0.3,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          subtitle,
          style: theme.textTheme.bodyMedium?.copyWith(
            color: colors.onSurfaceVariant,
            height: 1.45,
          ),
        ),
      ],
    );
  }

  Widget _buildGoogleButton(
    BuildContext context,
    String label,
    ColorScheme colors,
  ) => OutlinedButton(
    key: const ValueKey('auth-google-button'),
    onPressed: widget.busy ? null : widget.onGoogleSignIn,
    style: OutlinedButton.styleFrom(
      minimumSize: const Size.fromHeight(48),
      backgroundColor: colors.surface,
      side: BorderSide(color: colors.outlineVariant, width: 1.2),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
    child: Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        const GoogleGLogo(size: 18),
        const SizedBox(width: 10),
        Flexible(
          child: Text(
            label,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: colors.onSurface,
              fontWeight: FontWeight.w600,
              fontSize: 14.5,
            ),
          ),
        ),
      ],
    ),
  );

  Widget _buildFacebookButton(ColorScheme colors, bool vi) =>
      OutlinedButton.icon(
        key: const ValueKey('auth-facebook-button'),
        onPressed: widget.busy ? null : widget.onFacebookSignIn,
        style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
        icon: const Icon(Icons.facebook, color: Color(0xFF1877F2)),
        label: Text(vi ? 'Tiếp tục với Facebook' : 'Continue with Facebook'),
      );

  Widget _buildOrDivider(BuildContext context, AuthStrings strings) {
    final colors = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 18),
      child: Row(
        children: [
          Expanded(child: Divider(color: colors.outlineVariant)),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Text(
              strings.orWithEmail,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: colors.onSurfaceVariant,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          Expanded(child: Divider(color: colors.outlineVariant)),
        ],
      ),
    );
  }

  Widget _buildEmailField(
    AuthStrings strings, {
    TextInputAction action = TextInputAction.next,
    VoidCallback? onSubmitted,
  }) => TextField(
    key: const ValueKey('auth-email-field'),
    controller: widget.emailController,
    enabled: !widget.busy,
    keyboardType: TextInputType.emailAddress,
    autofillHints: const [AutofillHints.email],
    autocorrect: false,
    textInputAction: action,
    onSubmitted: onSubmitted == null ? null : (_) => onSubmitted(),
    decoration: InputDecoration(
      labelText: strings.emailLabel,
      hintText: strings.emailHint,
      prefixIcon: const Icon(Icons.mail_outline, size: 19),
    ),
  );

  Widget _buildPasswordField(
    AuthStrings strings, {
    required TextEditingController controller,
    required String label,
    required bool obscure,
    required VoidCallback onToggleObscure,
    required ValueKey<String> fieldKey,
    TextInputAction action = TextInputAction.done,
    VoidCallback? onSubmitted,
    bool showStrength = false,
  }) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      TextField(
        key: fieldKey,
        controller: controller,
        enabled: !widget.busy,
        obscureText: obscure,
        textInputAction: action,
        onSubmitted: onSubmitted == null ? null : (_) => onSubmitted(),
        decoration: InputDecoration(
          labelText: label,
          prefixIcon: const Icon(Icons.lock_outline, size: 19),
          suffixIcon: IconButton(
            tooltip: obscure ? strings.showPassword : strings.hidePassword,
            onPressed: widget.busy ? null : onToggleObscure,
            icon: Icon(
              obscure
                  ? Icons.visibility_outlined
                  : Icons.visibility_off_outlined,
              size: 19,
            ),
          ),
        ),
      ),
      if (showStrength)
        ValueListenableBuilder<TextEditingValue>(
          valueListenable: controller,
          builder: (_, value, _) =>
              PasswordStrengthMeter(password: value.text, strings: strings),
        ),
    ],
  );

  Widget _buildPrimaryCta({
    required ValueKey<String> buttonKey,
    required String label,
    required VoidCallback? onPressed,
  }) => FilledButton(
    key: buttonKey,
    onPressed: widget.busy ? null : onPressed,
    style: FilledButton.styleFrom(
      minimumSize: const Size.fromHeight(48),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
    child: widget.busy
        ? const SizedBox(
            width: 20,
            height: 20,
            child: CircularProgressIndicator(strokeWidth: 2.2),
          )
        : Text(label),
  );

  Widget _buildSignIn(
    BuildContext context,
    AuthStrings strings,
    ColorScheme colors,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      if (widget.onGoogleSignIn != null)
        _buildGoogleButton(context, strings.continueWithGoogle, colors),
      if (widget.onFacebookSignIn != null) ...[
        if (widget.onGoogleSignIn != null) const SizedBox(height: 10),
        _buildFacebookButton(colors, strings.vi),
      ],
      if (widget.onGoogleSignIn != null || widget.onFacebookSignIn != null)
        _buildOrDivider(context, strings),
      _buildEmailField(strings),
      const SizedBox(height: 12),
      _buildPasswordField(
        strings,
        controller: widget.passwordController,
        label: strings.passwordLabel,
        obscure: _obscurePassword,
        onToggleObscure: () =>
            setState(() => _obscurePassword = !_obscurePassword),
        fieldKey: const ValueKey('auth-password-field'),
        onSubmitted: widget.busy ? null : widget.onSignInEmail,
      ),
      const SizedBox(height: 4),
      Align(
        alignment: Alignment.centerRight,
        child: TextButton(
          key: const ValueKey('auth-forgot-link'),
          onPressed: widget.busy
              ? null
              : () =>
                    widget.onModeSelected(AuthScreenMode.forgotPasswordRequest),
          child: Text(strings.forgotPasswordLink),
        ),
      ),
      const SizedBox(height: 8),
      _buildPrimaryCta(
        buttonKey: const ValueKey('auth-submit-signin'),
        label: strings.signInButton,
        onPressed: widget.onSignInEmail,
      ),
    ],
  );

  Widget _buildSignUp(
    BuildContext context,
    AuthStrings strings,
    ColorScheme colors,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      if (widget.onGoogleSignIn != null)
        _buildGoogleButton(context, strings.signUpWithGoogle, colors),
      if (widget.onFacebookSignIn != null) ...[
        if (widget.onGoogleSignIn != null) const SizedBox(height: 10),
        _buildFacebookButton(colors, strings.vi),
      ],
      if (widget.onGoogleSignIn != null || widget.onFacebookSignIn != null)
        _buildOrDivider(context, strings),
      TextField(
        key: const ValueKey('auth-name-field'),
        controller: widget.fullNameController,
        enabled: !widget.busy,
        textCapitalization: TextCapitalization.words,
        textInputAction: TextInputAction.next,
        maxLength: 48,
        decoration: InputDecoration(
          labelText: strings.displayNameLabel,
          hintText: strings.displayNameHint,
          prefixIcon: const Icon(Icons.badge_outlined, size: 19),
          counterText: '',
        ),
      ),
      const SizedBox(height: 12),
      TextField(
        key: const ValueKey('auth-handle-field'),
        controller: widget.handleController,
        enabled: !widget.busy,
        autocorrect: false,
        textInputAction: TextInputAction.next,
        decoration: InputDecoration(
          labelText: strings.handleLabel,
          prefixText: '@',
          helperText: strings.handleHelper,
          prefixIcon: const Icon(Icons.alternate_email, size: 19),
        ),
      ),
      const SizedBox(height: 12),
      _buildEmailField(strings),
      const SizedBox(height: 12),
      _buildPasswordField(
        strings,
        controller: widget.passwordController,
        label: strings.passwordLabel,
        obscure: _obscurePassword,
        onToggleObscure: () =>
            setState(() => _obscurePassword = !_obscurePassword),
        fieldKey: const ValueKey('auth-password-field'),
        onSubmitted: widget.busy ? null : widget.onSignUpEmail,
        showStrength: true,
      ),
      const SizedBox(height: 18),
      _buildPrimaryCta(
        buttonKey: const ValueKey('auth-submit-signup'),
        label: widget.useEmailLinks ? strings.signUpLinkButton : strings.signUpButton,
        onPressed: widget.onSignUpEmail,
      ),
    ],
  );

  Widget _buildVerifyOtp(
    BuildContext context,
    AuthStrings strings,
    ColorScheme colors,
    bool vi,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      OtpCodeInput(
        key: _otpInputKey,
        enabled: !widget.busy,
        hasError: widget.isError,
        vi: vi,
        onChanged: widget.onOtpChanged,
        onCompleted: (_) {
          if (!widget.busy) widget.onVerifyEmailOtp();
        },
      ),
      const SizedBox(height: 8),
      Text(
        strings.otpInputHint,
        textAlign: TextAlign.center,
        style: Theme.of(context).textTheme.bodySmall
            ?.copyWith(color: colors.onSurfaceVariant),
      ),
      const SizedBox(height: 18),
      _buildPrimaryCta(
        buttonKey: const ValueKey('auth-submit-otp'),
        label: strings.verifyOtpButton,
        onPressed: AuthValidation.isValidOtp(widget.otpCode)
            ? widget.onVerifyEmailOtp
            : null,
      ),
      const SizedBox(height: 12),
      Wrap(
        alignment: WrapAlignment.spaceBetween,
        runAlignment: WrapAlignment.center,
        spacing: 8,
        runSpacing: 4,
        children: [
          TextButton(
            key: const ValueKey('auth-resend-otp'),
            onPressed: widget.busy || widget.resendCooldownSeconds > 0
                ? null
                : () {
                    _otpInputKey.currentState?.clear();
                    widget.onResendOtp();
                  },
            child: Text(
              widget.resendCooldownSeconds > 0
                  ? strings.resendOtpCooldown(widget.resendCooldownSeconds)
                  : strings.resendOtpButton,
            ),
          ),
          TextButton(
            key: const ValueKey('auth-otp-switch-email'),
            onPressed: widget.busy ? null : widget.onSignOutPending,
            child: Text(strings.switchAccountButton),
          ),
        ],
      ),
    ],
  );

  Widget _buildForgotRequest(BuildContext context, AuthStrings strings) =>
      Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _buildEmailField(
            strings,
            action: TextInputAction.done,
            onSubmitted: widget.busy ? null : widget.onRequestPasswordReset,
          ),
          const SizedBox(height: 18),
          _buildPrimaryCta(
            buttonKey: const ValueKey('auth-submit-forgot-request'),
            label: widget.useEmailLinks ? strings.sendResetLinkButton : strings.sendResetOtpButton,
            onPressed: widget.onRequestPasswordReset,
          ),
          const SizedBox(height: 10),
          TextButton.icon(
            onPressed: widget.busy
                ? null
                : () => widget.onModeSelected(AuthScreenMode.signIn),
            icon: const Icon(Icons.arrow_back, size: 16),
            label: Text(strings.backToSignIn),
          ),
        ],
      );

  Widget _buildForgotConfirm(
    BuildContext context,
    AuthStrings strings,
    ColorScheme colors,
    bool vi,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      OtpCodeInput(
        key: _otpInputKey,
        enabled: !widget.busy,
        hasError: widget.isError,
        vi: vi,
        onChanged: widget.onOtpChanged,
      ),
      const SizedBox(height: 8),
      Align(
        alignment: Alignment.centerRight,
        child: TextButton(
          key: const ValueKey('auth-resend-reset-otp'),
          onPressed: widget.busy || widget.resendCooldownSeconds > 0
              ? null
              : widget.onRequestPasswordReset,
          child: Text(
            widget.resendCooldownSeconds > 0
                ? strings.resendOtpCooldown(widget.resendCooldownSeconds)
                : strings.resendOtpButton,
          ),
        ),
      ),
      const SizedBox(height: 6),
      _buildPasswordField(
        strings,
        controller: widget.passwordController,
        label: strings.newPasswordLabel,
        obscure: _obscurePassword,
        onToggleObscure: () =>
            setState(() => _obscurePassword = !_obscurePassword),
        fieldKey: const ValueKey('auth-new-password-field'),
        action: TextInputAction.next,
        showStrength: true,
      ),
      const SizedBox(height: 12),
      _buildPasswordField(
        strings,
        controller: widget.confirmPasswordController,
        label: strings.confirmPasswordLabel,
        obscure: _obscureConfirm,
        onToggleObscure: () =>
            setState(() => _obscureConfirm = !_obscureConfirm),
        fieldKey: const ValueKey('auth-confirm-password-field'),
        onSubmitted: widget.busy ? null : widget.onConfirmPasswordReset,
      ),
      const SizedBox(height: 18),
      _buildPrimaryCta(
        buttonKey: const ValueKey('auth-submit-forgot-confirm'),
        label: strings.resetConfirmButton,
        onPressed: widget.onConfirmPasswordReset,
      ),
      const SizedBox(height: 10),
      TextButton.icon(
        onPressed: widget.busy
            ? null
            : () => widget.onModeSelected(AuthScreenMode.signIn),
        icon: const Icon(Icons.arrow_back, size: 16),
        label: Text(strings.backToSignIn),
      ),
    ],
  );

  Widget _buildCompleteProfile(
    BuildContext context,
    AuthStrings strings,
    ColorScheme colors,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      TextField(
        key: const ValueKey('auth-profile-name-field'),
        controller: widget.fullNameController,
        enabled: !widget.busy,
        textCapitalization: TextCapitalization.words,
        textInputAction: TextInputAction.next,
        maxLength: 48,
        decoration: InputDecoration(
          labelText: strings.displayNameLabel,
          hintText: strings.displayNameHint,
          prefixIcon: const Icon(Icons.badge_outlined, size: 19),
          counterText: '',
        ),
      ),
      const SizedBox(height: 12),
      TextField(
        key: const ValueKey('auth-profile-handle-field'),
        controller: widget.handleController,
        enabled: !widget.busy,
        autocorrect: false,
        textInputAction: TextInputAction.done,
        onSubmitted: (_) {
          if (!widget.busy) widget.onCompleteProfile();
        },
        decoration: InputDecoration(
          labelText: strings.handleLabel,
          prefixText: '@',
          helperText: strings.handleHelper,
          prefixIcon: const Icon(Icons.alternate_email, size: 19),
        ),
      ),
      const SizedBox(height: 18),
      _buildPrimaryCta(
        buttonKey: const ValueKey('auth-submit-profile'),
        label: strings.completeProfileButton,
        onPressed: widget.onCompleteProfile,
      ),
      const SizedBox(height: 10),
      TextButton(
        onPressed: widget.busy ? null : widget.onSignOutPending,
        child: Text(strings.signOutLink),
      ),
    ],
  );
}

class _AuthModeTabs extends StatelessWidget {
  const _AuthModeTabs({
    required this.signUp,
    required this.busy,
    required this.strings,
    required this.onSelect,
  });

  final bool signUp;
  final bool busy;
  final AuthStrings strings;
  final ValueChanged<bool> onSelect;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: colors.surfaceContainerHighest.withValues(alpha: 0.45),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: colors.outlineVariant),
      ),
      child: Padding(
        padding: const EdgeInsets.all(4),
        child: Row(
          children: [
            _TabPill(
              key: const ValueKey('auth-tab-signin'),
              label: strings.signInTab,
              selected: !signUp,
              onTap: busy ? null : () => onSelect(false),
            ),
            _TabPill(
              key: const ValueKey('auth-tab-signup'),
              label: strings.signUpTab,
              selected: signUp,
              onTap: busy ? null : () => onSelect(true),
            ),
          ],
        ),
      ),
    );
  }
}

class _TabPill extends StatelessWidget {
  const _TabPill({
    required this.label,
    required this.selected,
    required this.onTap,
    super.key,
  });

  final String label;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Expanded(
      child: Material(
        color: selected ? colors.surface : Colors.transparent,
        borderRadius: BorderRadius.circular(10),
        elevation: selected ? 0.5 : 0,
        child: InkWell(
          borderRadius: BorderRadius.circular(10),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
            child: Text(
              label,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.labelLarge?.copyWith(
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                color: selected ? colors.onSurface : colors.onSurfaceVariant,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _StatusBanner extends StatelessWidget {
  const _StatusBanner({required this.message, required this.isError});

  final String message;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final bg = isError
        ? colors.error.withValues(alpha: 0.1)
        : colors.secondaryContainer.withValues(alpha: 0.6);
    final fg = isError ? colors.error : colors.onSurface;
    final border = isError
        ? colors.error.withValues(alpha: 0.35)
        : colors.outlineVariant;
    return Semantics(
      liveRegion: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: border),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                isError ? Icons.error_outline : Icons.info_outline,
                size: 18,
                color: fg,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  message,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: fg,
                    fontWeight: FontWeight.w500,
                    height: 1.4,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
