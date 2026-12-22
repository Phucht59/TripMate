// The cloud build substitutes the paired web and API origins for staging.
const endpoint = location.origin === 'https://heytripmate.me'
  ? 'https://api.heytripmate.me/v5/auth/otp/' : '/v1/auth/otp/';
const copy = {
  vi: {
    confirm: 'Xác minh và gửi yêu cầu',
    sent: 'Nếu email này thuộc một tài khoản TripMate, mã xác minh sẽ được gửi đến hộp thư đó.',
    requested: 'TripMate đã nhận yêu cầu xóa dữ liệu để xem xét.',
    invalid: 'Mã không hợp lệ hoặc đã hết hạn. Kiểm tra email và mã, hoặc yêu cầu mã mới.',
    limited: 'Bạn đã thử nhiều lần. Vui lòng đợi rồi thử lại.',
    error: 'Chưa xử lý được yêu cầu. Vui lòng thử lại.',
  },
  en: {
    confirm: 'Verify and submit request',
    sent: 'If this email belongs to a TripMate account, a verification code will arrive in that inbox.',
    requested: 'TripMate received your deletion request for review.',
    invalid: 'The code is invalid or expired. Check your email and code or request a new code.',
    limited: 'Too many attempts. Wait before trying again.',
    error: 'The request could not be processed. Please try again.',
  },
};

for (const form of document.querySelectorAll('[data-deletion-form]')) {
  const locale = form.lang;
  const messages = copy[locale];
  const email = form.elements.email;
  const code = form.elements.code;
  const codeField = form.querySelector('[data-code]');
  const submit = form.querySelector('[type=submit]');
  const reset = form.querySelector('[type=reset]');
  const status = form.querySelector('[role=status]');
  submit.disabled = false;
  const sendLabel = submit.textContent;
  let step = 'email';

  form.addEventListener('reset', () => {
    step = 'email';
    email.readOnly = false;
    code.required = false;
    code.disabled = true;
    codeField.hidden = true;
    reset.hidden = true;
    submit.disabled = false;
    submit.textContent = sendLabel;
    status.textContent = '';
    email.focus();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || step === 'done') return;
    submit.disabled = reset.disabled = true;
    status.textContent = '';
    const confirming = step === 'code';
    try {
      const action = confirming ? 'confirm-data-deletion' : 'request-data-deletion';
      const response = await fetch(endpoint + action, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: email.value.trim(), locale, ...(confirming ? {code: code.value.trim()} : {})}),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      if (response.ok && !confirming && result.status === 'sent') {
        step = 'code';
        email.readOnly = true;
        code.required = true;
        code.disabled = false;
        codeField.hidden = reset.hidden = false;
        submit.textContent = messages.confirm;
        code.focus();
        status.textContent = messages.sent;
      } else if (response.ok && confirming && result.status === 'requested') {
        step = 'done';
        code.value = '';
        code.required = false;
        code.disabled = codeField.hidden = true;
        const label = locale === 'vi' ? 'Mã tra cứu' : 'Reference';
        status.textContent = messages.requested + (result.receiptId ? ' ' + label + ' ' + result.receiptId : '');
      } else {
        status.textContent = response.status === 429 ? messages.limited :
          confirming && (response.status === 400 || response.status === 410) ? messages.invalid : messages.error;
      }
    } catch (_) {
      status.textContent = messages.error;
    } finally {
      submit.disabled = step === 'done';
      reset.disabled = false;
    }
  });
}
