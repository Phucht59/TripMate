import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { travelTastes } from '@tripmate/api-contract/social';
import { Brand } from '@/components/tripmate/Brand';
import { Message } from '@/components/tripmate/Controls';
import { api, TripMateError, useMutation } from '@/lib/api';
import { refreshVerifiedUser } from '@/lib/verification';
import { firebaseAuth, useSession } from '@/lib/session';

type OtpResponse = { status: string; cooldownSeconds?: number; emailVerified?: boolean; maskedEmail?: string };

function returnPath(state: unknown) {
  const value = (state as { returnTo?: unknown } | null)?.returnTo;
  return typeof value === 'string' && /^\/[^/\\]/.test(value) && !value.startsWith('/auth') ? value : '/community';
}

export function signOutAccount() {
  if (!firebaseAuth) return Promise.resolve();
  return signOut(firebaseAuth);
}

function AuthFrame({ title, children, verification }: { title: string; children: React.ReactNode; verification?: boolean }) {
  return <main className="tm-auth">
    <div className="tm-auth-image">
      <Link to="/community" aria-label="Về Cộng đồng"><Brand /></Link>
      <div className="tm-auth-caption">Khám phá thế giới qua trải nghiệm của mọi người.<small>Theo hành trình của riêng bạn.</small></div>
    </div>
    <section className={`tm-auth-form${verification ? ' tm-auth-verification' : ''}`}>
      <Link to="/community" className="tm-auth-mobile-brand"><Brand /></Link>
      {verification && <span className="tm-otp-emblem" aria-hidden="true"><ShieldCheck size={30} /></span>}
      <h1>{title}</h1>
      {children}
    </section>
  </main>;
}

function authFailure(error: unknown) {
  if (error instanceof TripMateError) return error;
  const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
  if (code === 'auth/invalid-credential') return new Error('Email hoặc mật khẩu chưa đúng.');
  return new Error('Chưa thể đăng nhập. Vui lòng kiểm tra và thử lại.');
}

export function AuthPage() {
  const user = useSession(state => state.user);
  const verified = useSession(state => state.verified);
  const { state } = useLocation();
  const [creating, setCreating] = useState(false);
  const action = useMutation(async (form: FormData) => {
    if (!firebaseAuth) throw new Error('Chưa cấu hình Firebase Auth cho bản cài đặt này.');
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    try {
      return creating ? await createUserWithEmailAndPassword(firebaseAuth, email, password)
        : await signInWithEmailAndPassword(firebaseAuth, email, password);
    } catch (error) { throw authFailure(error); }
  });
  if (user) return <Navigate to={verified ? returnPath(state) : '/auth/otp'} state={state} replace />;

  return <AuthFrame title={creating ? 'Tạo tài khoản' : 'Đăng nhập'}>
    <form className="tm-form" onSubmit={event => { event.preventDefault(); void action.run(new FormData(event.currentTarget)); }}>
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Mật khẩu<input name="password" type="password" autoComplete={creating ? 'new-password' : 'current-password'} required
        minLength={creating ? 12 : undefined} maxLength={128} /></label>
      {creating && <p className="tm-muted">Dùng ít nhất 12 ký tự.</p>}
      <Message error={action.error} />
      <button className="tm-button tm-primary" disabled={action.pending}>{creating ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
    </form>
    <div className="tm-actions">
      <button className="tm-text-button" type="button" onClick={() => setCreating(!creating)}>{creating ? 'Đã có tài khoản' : 'Tạo tài khoản'}</button>
      <Link to="/auth/reset">Quên mật khẩu</Link>
    </div>
  </AuthFrame>;
}

function OTPDigits({ code, setCode, pending = false, invalid = false }: {
  code: string; setCode: (value: string) => void; pending?: boolean; invalid?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const apply = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    const digits = cleaned.length === 6 ? cleaned : cleaned.slice(0, 6 - index);
    if (raw && !digits) return;
    if (digits.length === 6) setCode(digits);
    else if (!digits) setCode(code.slice(0, index) + code.slice(index + 1));
    else {
      const position = Math.min(code.length, index);
      setCode((code.slice(0, position) + digits + code.slice(position + digits.length)).slice(0, 6));
    }
    if (digits.length) refs.current[Math.min(index + digits.length, 5)]?.focus();
  };
  return <fieldset className="tm-otp" disabled={pending}>
    <legend>Mã xác minh</legend>
    <div>{Array.from({ length: 6 }, (_, index) => <input key={index} aria-label={`Chữ số ${index + 1}`}
      ref={element => { refs.current[index] = element; }}
      data-filled={Boolean(code[index])} inputMode="numeric" value={code[index] ?? ''} autoComplete={index === 0 ? 'one-time-code' : 'off'} aria-invalid={invalid || undefined}
      onFocus={event => event.currentTarget.select()} onChange={event => apply(index, event.currentTarget.value)}
      onPaste={event => { event.preventDefault(); apply(index, event.clipboardData.getData('text')); }}
      onKeyDown={event => {
        if (event.key === 'Backspace' && !code[index]) refs.current[Math.max(0, index - 1)]?.focus();
        if (event.key === 'ArrowLeft') refs.current[Math.max(0, index - 1)]?.focus();
        if (event.key === 'ArrowRight') refs.current[Math.min(5, index + 1)]?.focus();
      }} />)}</div>
  </fieldset>;
}

function useCooldown() {
  const [until, setUntil] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const start = (duration: number) => { setSeconds(duration); setUntil(Date.now() + duration * 1000); };
  useEffect(() => {
    if (!until) return;
    const timer = window.setInterval(() => setSeconds(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 250);
    return () => window.clearInterval(timer);
  }, [until]);
  return { seconds, start };
}

export function OTPPage() {
  const user = useSession(state => state.user);
  const verified = useSession(state => state.verified);
  const ready = useSession(state => state.ready);
  const { state } = useLocation();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const cooldown = useCooldown();

  const syncVerified = async () => {
    if (!user) return;
    const current = () => firebaseAuth?.currentUser === user && useSession.getState().user === user;
    if (await refreshVerifiedUser(user, current)) {
      useSession.setState(session => session.user !== user || session.verified ? session : { verified: true, generation: session.generation + 1 });
    }
  };
  const send = useMutation(async () => {
    try {
      const result = await api<OtpResponse>('/v1/auth/otp/request-verification', { method: 'POST', body: { locale: 'vi' }, auth: 'always' });
      if (result.emailVerified) await syncVerified();
      else { setSent(true); cooldown.start(result.cooldownSeconds ?? 60); }
      return result;
    } catch (error) {
      if (error instanceof TripMateError && error.retryAfterSeconds) { setSent(true); cooldown.start(error.retryAfterSeconds); }
      throw error;
    }
  });
  const confirm = useMutation(async () => {
    await api<OtpResponse>('/v1/auth/otp/verify-email', { method: 'POST', body: { locale: 'vi', code }, auth: 'always' });
    await syncVerified();
  });
  if (!ready) return <AuthFrame title="Xác minh email"><Message loading /></AuthFrame>;
  if (!user) return <Navigate to="/auth" state={state} replace />;
  if (verified) return <Navigate to={returnPath(state)} state={state} replace />;

  return <AuthFrame title="Xác minh email" verification>
    <p className="tm-muted">Nhập mã 6 số được gửi từ <strong>auth@heytripmate.me</strong> đến {user.email}. Mã có hiệu lực trong 10 phút.</p>
    <form className="tm-form" onSubmit={event => { event.preventDefault(); void confirm.run(undefined); }}>
      <OTPDigits code={code} setCode={setCode} pending={confirm.pending} invalid={Boolean(confirm.error)} />
      <Message error={confirm.error ?? send.error} />
      <button className="tm-button tm-primary" disabled={code.length !== 6 || confirm.pending}>Xác minh</button>
      <button className="tm-button" type="button" disabled={send.pending || cooldown.seconds > 0} onClick={() => void send.run(undefined)}>
        {cooldown.seconds ? `Gửi lại sau ${cooldown.seconds}s` : sent ? 'Gửi lại mã' : 'Gửi mã xác minh'}
      </button>
    </form>
    <button className="tm-text-button" type="button" onClick={() => void signOutAccount()}>Đổi tài khoản</button>
  </AuthFrame>;
}

export function ResetPage() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const cooldown = useCooldown();
  const send = useMutation(async () => {
    try {
      const response = await api<OtpResponse>('/v1/auth/otp/request-password-reset', { method: 'POST', body: { email, locale: 'vi' }, auth: 'never' });
      setSent(true);
      cooldown.start(response.cooldownSeconds ?? 60);
    } catch (error) {
      if (error instanceof TripMateError && error.retryAfterSeconds) cooldown.start(error.retryAfterSeconds);
      throw error;
    }
  });
  const confirm = useMutation(async (form: FormData) => {
    await api<OtpResponse>('/v1/auth/otp/confirm-password-reset', {
      method: 'POST', body: { email, code, locale: 'vi', newPassword: form.get('password') }, auth: 'never',
    });
    await signOutAccount();
    setDone(true);
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sent) void confirm.run(new FormData(event.currentTarget));
    else void send.run(undefined);
  }
  return <AuthFrame title="Đặt lại mật khẩu">
    {done ? <p role="status">Mật khẩu đã được cập nhật.</p> : <form className="tm-form" onSubmit={submit}>
      <label>Email<input type="email" value={email} onChange={event => { setEmail(event.target.value); setSent(false); setCode(''); }} required /></label>
      {sent && <>
        <p className="tm-muted">Nếu địa chỉ có tài khoản TripMate, mã sẽ được gửi đến email này.</p>
        <OTPDigits code={code} setCode={setCode} />
        <label>Mật khẩu mới<input type="password" name="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
        <button className="tm-button" type="button" disabled={cooldown.seconds > 0 || send.pending} onClick={() => void send.run(undefined)}>
          {cooldown.seconds ? `Gửi lại sau ${cooldown.seconds}s` : 'Gửi lại mã'}
        </button>
      </>}
      <Message error={confirm.error ?? send.error} />
      <button className="tm-button tm-primary" disabled={confirm.pending || send.pending || (sent ? code.length !== 6 : cooldown.seconds > 0)}>
        {sent ? 'Cập nhật mật khẩu' : 'Gửi mã'}
      </button>
    </form>}
    <Link to="/auth">Quay lại đăng nhập</Link>
  </AuthFrame>;
}

export function OnboardingPage() {
  const user = useSession(state => state.user);
  const verified = useSession(state => state.verified);
  const [choices, setChoices] = useState<(typeof travelTastes)[number][]>([]);
  const navigate = useNavigate();
  const { state } = useLocation();
  const save = useMutation(async ({ form, skip }: { form: FormData; skip: boolean }) => {
    const profile = await api('/v1/account/onboarding', {
      method: 'POST', body: {
        handle: String(form.get('handle')).trim(), displayName: String(form.get('displayName')), tastes: skip ? [] : choices,
      },
    });
    if (profile) navigate(returnPath(state), { replace: true });
  });
  if (!user) return <Navigate to="/auth" state={state} replace />;
  if (!verified) return <Navigate to="/auth/otp" state={state} replace />;
  return <AuthFrame title="Tạo hồ sơ du lịch">
    <form className="tm-form" onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
      void save.run({ form, skip: form.has('skip') });
    }}>
      <label>Tên hiển thị<input name="displayName" defaultValue={user.displayName ?? ''} maxLength={80} required /></label>
      <label>Tên người dùng<input name="handle" aria-describedby="tm-handle-tip" autoCapitalize="off" pattern="[A-Za-z0-9][A-Za-z0-9_\-]{1,28}[A-Za-z0-9]" required /></label>
      <p className="tm-muted" id="tm-handle-tip">Dùng 3–30 ký tự chữ cái, chữ số, dấu gạch dưới hoặc gạch ngang.</p>
      <fieldset>
        <legend>Chọn 3–5 gu du lịch</legend>
        <div className="tm-actions">
          {travelTastes.map(taste => <button type="button" className="tm-chip" aria-pressed={choices.includes(taste)} key={taste}
            disabled={choices.length === 5 && !choices.includes(taste)}
            onClick={() => setChoices(choices.includes(taste) ? choices.filter(value => value !== taste) : [...choices, taste])}>{taste}</button>)}
        </div>
      </fieldset>
      <Message error={save.error} />
      <div className="tm-actions">
        <button className="tm-button tm-primary" disabled={save.pending || choices.length < 3}>Hoàn tất</button>
        <button className="tm-button" name="skip" value="1" disabled={save.pending}>Bỏ qua</button>
      </div>
    </form>
  </AuthFrame>;
}
