function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const defaultSender = 'TripMate Security <security@heytripmate.me>';

export function buildOtpEmail({code, purpose, locale = 'vi', expiresMinutes = 10}) {
  const isVi = locale !== 'en';
  const isReset = purpose === 'password_reset';
  const isDeletion = purpose === 'data_deletion';
  const heading = isDeletion
    ? (isVi ? 'Xác nhận yêu cầu xóa dữ liệu' : 'Confirm your data deletion request')
    : isReset
    ? (isVi ? 'Đặt lại mật khẩu' : 'Reset your password')
    : (isVi ? 'Xác minh email' : 'Verify your email');
  const subject = isDeletion
    ? (isVi ? 'Mã xác nhận xóa dữ liệu TripMate' : 'Your TripMate data deletion code')
    : isReset
    ? (isVi ? 'Mã đặt lại mật khẩu TripMate' : 'Your TripMate password reset code')
    : (isVi ? 'Mã xác minh email TripMate' : 'Your TripMate email verification code');
  const intro = isDeletion
    ? (isVi
        ? 'Nhập mã bên dưới trên trang xóa dữ liệu TripMate để gửi yêu cầu của bạn.'
        : 'Enter the code below on the TripMate data deletion page to submit your request.')
    : isReset
    ? (isVi
        ? 'Nhập mã bên dưới để đặt mật khẩu mới cho tài khoản TripMate của bạn.'
        : 'Enter the code below to set a new password for your TripMate account.')
    : (isVi
        ? 'Nhập mã bên dưới để xác minh địa chỉ email cho tài khoản TripMate của bạn.'
        : 'Enter the code below to verify the email address for your TripMate account.');
  const expiry = isVi
    ? 'Mã dùng một lần và hết hạn sau ' + expiresMinutes + ' phút.'
    : 'This one-time code expires in ' + expiresMinutes + ' ' +
      (expiresMinutes === 1 ? 'minute.' : 'minutes.');
  const safety = isVi
    ? 'Đừng chia sẻ mã này. Nếu bạn không yêu cầu mã, hãy bỏ qua email này.'
    : 'Keep this code private. If you did not request it, you can ignore this email.';
  const text = ['TripMate Security', heading, intro, code, expiry, safety].join('\n\n');

  const html = `<!doctype html>
<html lang="${isVi ? 'vi' : 'en'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#FAF8F5;color:#241E1A;font-family:Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(intro)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAF8F5;">
    <tr><td align="center" style="padding:32px 16px;">
      <!--[if mso]><table role="presentation" width="480" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#FFFFFF;border:1px solid #E6DFD8;border-radius:20px;">
        <tr><td style="padding:28px;">
          <p style="margin:0 0 24px;color:#963B28;font-size:15px;line-height:1.5;font-weight:bold;">TripMate Security</p>
          <h1 style="margin:0 0 10px;font-size:26px;line-height:1.25;">${escapeHtml(heading)}</h1>
          <p style="margin:0 0 24px;color:#514842;font-size:16px;line-height:1.5;">${escapeHtml(intro)}</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr><td align="center" style="padding:16px 6px;background:#F8EFEA;border-radius:12px;color:#75301F;font-family:Consolas,'Courier New',monospace;font-size:32px;line-height:1.25;font-weight:bold;letter-spacing:4px;">${escapeHtml(code)}</td></tr>
          </table>
          <p style="margin:16px 0 0;color:#514842;font-size:14px;line-height:1.5;">${escapeHtml(expiry)}</p>
          <p style="margin:20px 0 0;padding-top:16px;border-top:1px solid #E6DFD8;color:#514842;font-size:14px;line-height:1.5;">${escapeHtml(safety)}</p>
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;

  return {subject, text, html};
}

function readStringOption(option, fallback = '') {
  try {
    const resolved = typeof option === 'function' ? option() : option;
    return typeof resolved === 'string' ? resolved : fallback;
  } catch (_) {
    return fallback;
  }
}

export function createOtpMailer({
  provider = () => process.env.TRIPMATE_OTP_MAIL_PROVIDER ?? '',
  resendApiKey = () => process.env.TRIPMATE_OTP_RESEND_API_KEY ?? '',
  fromEmail = () => process.env.TRIPMATE_OTP_FROM_EMAIL ?? defaultSender,
  webhookUrl = () => process.env.TRIPMATE_OTP_WEBHOOK_URL ?? '',
  webhookSecret = () => process.env.TRIPMATE_OTP_WEBHOOK_SECRET ?? '',
  emulatorMode = process.env.FUNCTIONS_EMULATOR === 'true' ||
    (process.env.GCLOUD_PROJECT ?? '').startsWith('demo-'),
  fetchImpl = globalThis.fetch,
  onEmulatorMail,
} = {}) {
  return async function sendOtpMail({to, code, purpose, locale = 'vi', expiresMinutes = 10}) {
    const normalizedProvider = readStringOption(provider).trim().toLowerCase();
    const resolvedResendKey = readStringOption(resendApiKey).trim();
    const resolvedFrom = readStringOption(fromEmail, defaultSender).trim() ||
      defaultSender;
    const resolvedWebhookUrl = readStringOption(webhookUrl).trim();
    const resolvedWebhookSecret = readStringOption(webhookSecret).trim();
    const message = buildOtpEmail({code, purpose, locale, expiresMinutes});

    if (normalizedProvider === 'resend') {
      if (!resolvedResendKey) {
        throw Object.assign(new Error('Resend API key is missing'), {code: 'otp-mail-unavailable', status: 503});
      }
      const response = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resolvedResendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resolvedFrom,
          to: [to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });
      if (!response.ok) {
        console.warn('Resend rejected OTP send', {status: response.status});
        throw Object.assign(new Error(`Resend returned ${response.status}`), {
          code: 'otp-mail-unavailable',
          status: 503,
        });
      }
      return {provider: 'resend'};
    }

    if (normalizedProvider === 'webhook') {
      if (!resolvedWebhookUrl.startsWith('https://')) {
        throw Object.assign(new Error('Webhook URL must use HTTPS'), {
          code: 'otp-mail-unavailable',
          status: 503,
        });
      }
      const headers = {'Content-Type': 'application/json'};
      if (resolvedWebhookSecret) headers['X-TripMate-Webhook-Secret'] = resolvedWebhookSecret;
      const response = await fetchImpl(resolvedWebhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to,
          from: resolvedFrom,
          purpose,
          locale,
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });
      if (!response.ok) {
        throw Object.assign(new Error(`Webhook returned ${response.status}`), {
          code: 'otp-mail-unavailable',
          status: 503,
        });
      }
      return {provider: 'webhook'};
    }

    if (emulatorMode) {
      if (typeof onEmulatorMail === 'function') {
        await onEmulatorMail({to, code, purpose, locale, ...message});
      }
      return {provider: 'emulator'};
    }

    throw Object.assign(new Error('OTP mail provider is not configured'), {
      code: 'otp-mail-unavailable',
      status: 503,
    });
  };
}
