import {FirstOuting,OutingSummary} from './FirstOuting';
import {dayPlan} from './dayPlan';
import {sampleByKey} from './TripSamples';
import { LanguagePicker } from '@/components/tripmate/LanguagePicker';
import { useLanguage, useTranslate } from '@/lib/language';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, GoogleAuthProvider, signInWithPopup, browserPopupRedirectResolver } from 'firebase/auth';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { MapPin, ChevronRight, ShieldCheck, Eye, EyeOff, Check } from 'lucide-react';
import { useViewportSpace } from '@/lib/useViewportSpace';
import { Brand } from '@/components/tripmate/Brand';
import { Message } from '@/components/tripmate/Controls';
import { api, TripMateError, useMutation } from '@/lib/api';
import { refreshVerifiedUser } from '@/lib/verification';
import { firebaseAuth, useSession } from '@/lib/session';
import './entry-refinements.css';

type OtpResponse = { status: string; cooldownSeconds?: number; emailVerified?: boolean; maskedEmail?: string };

function returnPath(state: unknown) {
  const value = (state as { returnTo?: unknown } | null)?.returnTo;
  return typeof value === 'string' && /^\/[^/\\]/.test(value) && !value.startsWith('/auth') ? value : '/community';
}

// Keep the intent across registration and password reset. Never echo a private
// trip title, recipient, invite token or arbitrary URL on the sign-in screen.
function signInIntent(next: string, en: boolean) {
  const route=next.split('?')[0];
  if (next==='/community?create=post') return en?'Write a post':'Viết bài trong Cộng đồng';
  if (route==='/guides/new') return en?'Write a guide':'Viết cẩm nang';
  if (route.startsWith('/guides/')) return en?'Create a trip from this guide':'Tạo chuyến từ cẩm nang';
  if (route==='/trips/new') return en?'Continue planning your trip':'Tiếp tục lên lịch cho chuyến đi';
  switch(route.split('/')[1]){
    case 'create': return en?'Share a moment or plan a trip':'Chia sẻ khoảnh khắc hoặc tạo chuyến đi';
    case 'trips': return en?'Open your trips':'Mở chuyến đi của bạn';
    case 'today': return en?'See today’s plans':'Xem lịch hôm nay';
    case 'saved': return en?'Open your saved places and posts':'Xem địa điểm và bài viết đã lưu';
    case 'inbox': return en?'Open your messages':'Mở tin nhắn';
    case 'notifications': return en?'See your notifications':'Xem thông báo';
    case 'profile': return en?'Open your profile':'Mở hồ sơ của bạn';
    default: return null;
  }
}

export function signOutAccount() {
  if (!firebaseAuth) return Promise.resolve();
  return signOut(firebaseAuth);
}

function AuthFrame({ title, children, verification }: { title: string; children: React.ReactNode; verification?: boolean }) {
  const t = useTranslate();
  const frame = useRef<HTMLElement>(null);
  useViewportSpace(frame);
  return <main ref={frame} className="tm-auth">
    <div className="tm-auth-image">
      <Link to="/community" aria-label={"TripMate · "+t("Về Cộng đồng")}><Brand /></Link>
      <p className="tm-auth-intro">{t("Lên lịch cùng bạn bè, chia tiền từng chặng.")}</p>
      <div className="tm-auth-caption">{t("Tối nay, phố cổ lên đèn.")}<small>{t("Lưu nơi bạn muốn ghé, rủ bạn đồng hành và cùng lên lịch.")}</small></div>
      <Link className="tm-photo-origin" to="/places/hoi-an"><MapPin size={16}/> {t("Phố cổ Hội An")} <ChevronRight size={16}/></Link>
    </div>
    <section className={`tm-auth-form${verification ? ' tm-auth-verification' : ''}`}>
      <Link to="/community" className="tm-auth-mobile-brand"><Brand /></Link>
      {verification && <span className="tm-otp-emblem" aria-hidden="true"><ShieldCheck size={30} /></span>}
      <div className="tm-auth-title"><h1>{title}</h1><LanguagePicker /></div>
      {children}
    </section>
  </main>;
}

function authFailure(error: unknown) {
  if (error instanceof TripMateError) return error;
  const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
  if (code === 'auth/email-already-in-use') return new Error('Email này đã được sử dụng. Bạn có thể đăng nhập hoặc đặt lại mật khẩu.');
  if (code === 'auth/password-does-not-meet-requirements' || code === 'auth/weak-password') return new Error('Dùng ít nhất 8 ký tự và bắt đầu bằng chữ hoa A–Z.');
  if (code === 'auth/invalid-credential') return new Error('Email hoặc mật khẩu chưa đúng.');
  return new Error('Chưa thể đăng nhập. Vui lòng kiểm tra và thử lại.');
}

function Password({ fresh, label = 'Mật khẩu' }: { fresh: boolean; label?: string }) {
  const t = useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const [show, setShow] = useState(false);
  const [caps,setCaps]=useState(false);
  const [lengthOK,setLengthOK]=useState(false);
  const [initialOK,setInitialOK]=useState(false);
  return <div className="tm-password">
    <label>{t(label)}<input name="password" type={show ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} required
      autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go"
      onKeyUp={e=>setCaps(e.getModifierState('CapsLock'))} onBlur={()=>setCaps(false)}
      onChange={e=>{
        if(!fresh)return;
        setLengthOK(Array.from(e.currentTarget.value).length>=8);
        setInitialOK(/^[A-Z]/.test(e.currentTarget.value));
      }}
      aria-describedby={fresh?'password-rules':undefined}
      minLength={fresh ? 8 : undefined} maxLength={128} pattern={fresh ? '[A-Z].{7,}' : undefined}
      title={fresh ? t("Từ 8 ký tự, bắt đầu bằng chữ hoa A–Z") : undefined} /></label>
    <button type="button" className="tm-icon-button" aria-label={show ? t("Ẩn các ký tự") : t("Hiện các ký tự")} onClick={() => setShow(!show)}>
      {show ? <EyeOff size={19}/> : <Eye size={19}/>}
    </button>
    {fresh && <small id="password-rules" className="tm-muted tm-auth-rules" aria-live="polite">
      <span data-met={lengthOK}>{lengthOK && <Check size={14} aria-label={en?'Met':'Đạt'}/>}{en?'8+ characters':'Từ 8 ký tự'}</span>
      <span data-met={initialOK}>{initialOK && <Check size={14} aria-label={en?'Met':'Đạt'}/>}{en?'Start with A–Z':'Bắt đầu bằng chữ hoa A–Z'}</span>
    </small>}
    {caps && <small role="status">{en?'Caps Lock is on':'Caps Lock đang bật'}</small>}
  </div>;
}

export function AuthPage() {
  const t = useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const user = useSession(state => state.user);
  const verified = useSession(state => state.verified);
  const { state } = useLocation();
  const [creating, setCreating] = useState(false);
  const [email,setEmail]=useState('');
  const [invalidEmail,setInvalidEmail]=useState(false);
  const [attempt,resetAttempt]=useState({});
  const google = useMutation(async () => {
    if (!firebaseAuth) throw new Error('Chưa kết nối dịch vụ đăng nhập.');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(firebaseAuth, provider, browserPopupRedirectResolver);
    } catch (e) {
      const code = e && typeof e === 'object' && 'code' in e ? e.code : null;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      throw new Error(code === 'auth/popup-blocked' ? 'Cho phép mở cửa sổ Google trên trang này để tiếp tục.' : 'Chưa thể kết nối Google. Vui lòng thử lại hoặc dùng email.');
    }
  },attempt);
  const action = useMutation(async (form: FormData) => {
    if (!firebaseAuth) throw new Error('Chưa cấu hình Firebase Auth cho bản cài đặt này.');
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    try {
      return creating ? await createUserWithEmailAndPassword(firebaseAuth, email, password)
        : await signInWithEmailAndPassword(firebaseAuth, email, password);
    } catch (error) { throw authFailure(error); }
  },attempt);
  const busy=action.pending || google.pending;
  const next=returnPath(state);
  const sampleKey=next.startsWith('/trips/new?')?new URLSearchParams(next.split('?')[1]).get('sample'):null;
  const outing=dayPlan(sampleKey,state?.dayPicks);
  const sample=outing??sampleByKey(sampleKey);
  const saving=next.startsWith('/places/') && typeof state?.saveName==='string'?state.saveName.slice(0,110):null;
  const following=next.startsWith('/u/') && typeof state?.followHandle==='string'?'@'+state.followHandle.slice(0,60):null;
  const goal=following?(en?'Sign in to follow':'Đăng nhập để theo dõi'):
    next==='/community?feed=following'?(en?'Sign in to see people you follow':'Đăng nhập để xem người bạn theo dõi'):
    !sample && !saving?signInIntent(next,en):null;
  const context=following || (next.startsWith('/guides/')?state?.guideTitle:next==='/trips/new?from=post'?state?.planName:null);
  if (user) return <Navigate to={verified ? returnPath(state) : '/auth/otp'} state={state} replace />;

  const start=!creating && !saving && !sample && !goal && !state?.returnTo;
  return <AuthFrame title={creating ? t("Tạo tài khoản") : start?(en?'Where to today?':'Hôm nay đi đâu?'):t("Đăng nhập")}>
    {start && <FirstOuting/>}
    {outing?<OutingSummary plan={outing}/>:goal?<p role="status" className="tm-auth-context">{goal} {typeof context==='string' && <strong>{context.slice(0,100)}</strong>}</p>:saving || sample?<p role="status" className="tm-auth-context">
      {saving?(state?.saveIdea?(en?'Sign in to return and save this tip':'Đăng nhập để quay lại lưu gợi ý'):t('Đăng nhập để quay lại lưu địa điểm')):t('Đăng nhập để dùng lịch mẫu')} <strong>{saving || sample?.name}</strong>
    </p>:!creating && <div className="tm-guest-start">
      <Link to="/explore" className="tm-inline-action">{t('Khám phá không cần đăng nhập')} <ChevronRight size={18}/></Link>
    </div>}
    {start && <h2 className="tm-auth-section">{t("Đăng nhập")}</h2>}
    <button type="button" className="tm-button tm-google" disabled={google.pending || action.pending} onClick={() => void google.run(undefined)}>
      <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h6a5.2 5.2 0 0 1-2.2 3.4v2.8h3.6c2.1-2 3.2-4.8 3.2-8.2Z"/>
        <path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.6l-3.6-2.8a6.6 6.6 0 0 1-10-3.5H2.1V17A11 11 0 0 0 12 23Z"/>
        <path fill="#FBBC05" d="M5.8 14.1a6.7 6.7 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10Z"/>
        <path fill="#EA4335" d="M12 5.4c1.7 0 3.2.6 4.3 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9A6.6 6.6 0 0 1 12 5.4Z"/>
      </svg>{google.pending ? t("Đang kết nối…") : t("Tiếp tục với Google")}
    </button>
    <div className="tm-or">{t("hoặc dùng email")}</div>
    <form key={String(creating)} className="tm-form" aria-busy={busy}
      onInput={()=>{if(action.error || google.error)resetAttempt({});}}
      onSubmit={event => { event.preventDefault(); if(!busy)void action.run(new FormData(event.currentTarget)); }}>
      <label>Email<input name="email" type="email" autoComplete="email" required value={email}
        inputMode="email" enterKeyHint="next" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        onChange={event=>{setEmail(event.currentTarget.value);setInvalidEmail(false);}}
        onBlur={event=>setInvalidEmail(event.currentTarget.validity.typeMismatch)}
        onInvalid={event=>setInvalidEmail(event.currentTarget.validity.typeMismatch)}
        aria-invalid={invalidEmail || undefined} aria-describedby={invalidEmail?'email-format':undefined}/></label>
      {invalidEmail && <small className="tm-auth-format" role="status" id="email-format">{en?'Check your email, e.g. name@example.com':'Kiểm tra địa chỉ email, ví dụ ten@example.com'}</small>}
      <Password fresh={creating} />
      <Message error={action.error ?? google.error} />
      <button className="tm-button tm-primary" disabled={busy}>
        {action.pending ? (creating ? (en?'Creating account…':'Đang tạo tài khoản…') : (en?'Signing in…':'Đang đăng nhập…')) :
          creating ? t("Tạo tài khoản") : t("Đăng nhập")}
      </button>
    </form>
    <div className="tm-actions">
      <button className="tm-text-button" type="button" disabled={busy} onClick={() => {
        setCreating(!creating);resetAttempt({});setInvalidEmail(false);
      }}>{creating ? t("Đã có tài khoản") : t("Tạo tài khoản")}</button>
      {!creating && <Link to="/auth/reset" state={state}>{t("Quên mật khẩu")}</Link>}
    </div>
    {!creating && !saving && !sample && !goal ? <div className="tm-auth-preview">

      <Link className="tm-guest-entry" aria-label={t("Xem Cộng đồng không cần đăng nhập")} to="/community" replace>
        {t('Cộng đồng')}<ChevronRight size={16} aria-hidden/>
      </Link>
    </div> : <Link className="tm-button tm-guest-entry" to="/community" replace>{t("Xem Cộng đồng không cần đăng nhập")}</Link>}
  </AuthFrame>;
}

function OTPDigits({ code, setCode, pending = false, invalid = false }: {
  code: string; setCode: (value: string) => void; pending?: boolean; invalid?: boolean;
}) {
  const t = useTranslate();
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
    <legend>{t("Mã xác minh")}</legend>
    <div>{Array.from({ length: 6 }, (_, index) => <input key={index} aria-label={`${t("Chữ số")} ${index + 1}`}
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
  const t = useTranslate();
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
      const result = await api<OtpResponse>('/v1/auth/otp/request-verification', { method: 'POST', body: { locale: useLanguage.getState().language }, auth: 'always' });
      if (result.emailVerified) await syncVerified();
      else { setSent(true); cooldown.start(result.cooldownSeconds ?? 60); }
      return result;
    } catch (error) {
      if (error instanceof TripMateError && error.retryAfterSeconds) { setSent(true); cooldown.start(error.retryAfterSeconds); }
      throw error;
    }
  });
  const confirm = useMutation(async () => {
    await api<OtpResponse>('/v1/auth/otp/verify-email', { method: 'POST', body: { locale: useLanguage.getState().language, code }, auth: 'always' });
    await syncVerified();
  });
  if (!ready) return <AuthFrame title={t("Xác minh email")}><Message loading /></AuthFrame>;
  if (!user) return <Navigate to="/auth" state={state} replace />;
  if (verified) return <Navigate to={returnPath(state)} state={state} replace />;

  return <AuthFrame title={t("Xác minh email")} verification>
    <p className="tm-muted">{t("Nhập mã 6 số được gửi từ")} <strong>auth@heytripmate.me</strong> {t("đến")} {user.email}{t(". Mã có hiệu lực trong 10 phút.")}</p>
    <form className="tm-form" onSubmit={event => { event.preventDefault(); void confirm.run(undefined); }}>
      <OTPDigits code={code} setCode={setCode} pending={confirm.pending} invalid={Boolean(confirm.error)} />
      <Message error={confirm.error ?? send.error} />
      <button className="tm-button tm-primary" disabled={code.length !== 6 || confirm.pending}>{t("Xác minh")}</button>
      <button className="tm-button" type="button" disabled={send.pending || cooldown.seconds > 0} onClick={() => void send.run(undefined)}>
        {cooldown.seconds ? `${t("Gửi lại sau")} ${cooldown.seconds}s` : sent ? t("Gửi lại mã") : t("Gửi mã xác minh")}
      </button>
    </form>
    <button className="tm-text-button" type="button" onClick={() => void signOutAccount()}>{t("Đổi tài khoản")}</button>
    <Link className="tm-button tm-guest-entry" to="/community" replace>{t("Xem Cộng đồng không cần đăng nhập")}</Link>
  </AuthFrame>;
}

export function ResetPage() {
  const t = useTranslate();
  const {state}=useLocation();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const cooldown = useCooldown();
  const send = useMutation(async () => {
    try {
      const response = await api<OtpResponse>('/v1/auth/otp/request-password-reset', { method: 'POST', body: { email, locale: useLanguage.getState().language }, auth: 'never' });
      setSent(true);
      cooldown.start(response.cooldownSeconds ?? 60);
    } catch (error) {
      if (error instanceof TripMateError && error.retryAfterSeconds) cooldown.start(error.retryAfterSeconds);
      throw error;
    }
  });
  const confirm = useMutation(async (form: FormData) => {
    await api<OtpResponse>('/v1/auth/otp/confirm-password-reset', {
      method: 'POST', body: { email, code, locale: useLanguage.getState().language, newPassword: form.get('password') }, auth: 'never',
    });
    await signOutAccount();
    setDone(true);
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sent) void confirm.run(new FormData(event.currentTarget));
    else void send.run(undefined);
  }
  if (done) return <AuthFrame title={t("Đã đổi mật khẩu")}>
    <div className="tm-reset-done" role="status"><Check size={24}/><p>{t("Bạn có thể đăng nhập bằng mật khẩu mới.")}</p></div>
    <Link className="tm-button tm-primary" to="/auth" state={state} replace>{t("Đăng nhập")}</Link>
  </AuthFrame>;
  return <AuthFrame title={sent ? t("Tạo mật khẩu mới") : t("Quên mật khẩu?")}>
    <form className="tm-form" onSubmit={submit}>
      <label>Email<input type="email" autoComplete="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={event => { setEmail(event.target.value); setSent(false); setCode(''); }} required /></label>
      {sent && <>
        <p className="tm-muted">{t("Nếu địa chỉ có tài khoản TripMate, mã sẽ được gửi đến email này.")}</p>
        <OTPDigits code={code} setCode={setCode} />
        <Password label={t("Mật khẩu mới")} fresh />
        <button className="tm-button" type="button" disabled={cooldown.seconds > 0 || send.pending} onClick={() => void send.run(undefined)}>
          {cooldown.seconds ? `${t("Gửi lại sau")} ${cooldown.seconds}s` : t("Gửi lại mã")}
        </button>
      </>}
      <Message error={confirm.error ?? send.error} />
      <button className="tm-button tm-primary" disabled={confirm.pending || send.pending || (sent ? code.length !== 6 : cooldown.seconds > 0)}>
        {sent ? t("Cập nhật mật khẩu") : t("Gửi mã")}
      </button>
    </form>
    <Link to="/auth" state={state} replace>{t("Quay lại đăng nhập")}</Link>
  </AuthFrame>;
}
