export default function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const otpSecretOk = (process.env.TRIPMATE_AUTH_OTP_SECRET ?? '').trim().length >= 32;
  const resendKeyOk = (process.env.TRIPMATE_OTP_RESEND_API_KEY ?? '').trim().startsWith('re_');
  const firebaseAdminOk = Boolean(
    (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 ?? '').trim() ||
    (process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? '').trim(),
  );
  const provider = (process.env.TRIPMATE_OTP_MAIL_PROVIDER ?? '').trim().toLowerCase() || 'unset';
  const originsConfigured = (process.env.TRIPMATE_AUTH_ORIGINS ?? '').trim().length > 0;

  const ready = otpSecretOk && resendKeyOk && firebaseAdminOk && provider === 'resend' && originsConfigured;
  res.status(ready ? 200 : 503).send(JSON.stringify({
    ok: ready,
    service: 'tripmate-auth-otp',
    provider,
    checks: {
      firebaseAdmin: firebaseAdminOk,
      otpSecret: otpSecretOk,
      resendApiKey: resendKeyOk,
      origins: originsConfigured,
    },
  }));
}
