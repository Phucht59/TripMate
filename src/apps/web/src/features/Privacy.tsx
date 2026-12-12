import { useEffect, useState } from 'react';
import { Download, Globe2, LockKeyhole, MessageCircle, Trash2 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { exportGroups } from '@tripmate/api-contract/social';
import { Message, Modal } from '@/components/tripmate/Controls';
import { SettingsLayout, ThemePicker } from '@/components/tripmate/SettingsLayout';
import { api, endpoint, operationKey, useMutation, useResource, type Page } from '@/lib/api';
import { useSession } from '@/lib/session';

type DeletionState = 'none' | 'requested' | 'processing' | 'completed';
const deletionLabels = { none: 'Chưa yêu cầu', requested: 'Đã gửi yêu cầu', processing: 'Đang xử lý', completed: 'Đã hoàn tất' };

function download(data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tripmate-data.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PrivacyPage() {
  const user = useSession(state => state.verified ? state.user : null);
  const ready = user !== null;
  const { hash, key, search } = useLocation();
  const post = new URLSearchParams(search).get('post') ?? '';
  useEffect(() => {
    if (hash === '#reports') document.getElementById('reports')?.scrollIntoView();
  }, [ready, hash, key]);
  const state = useResource<{ status: DeletionState }>(ready ? '/v1/account/deletion' : null);
  const [reported, setReported] = useState(false);
  const [operationId, setOperationId] = useState(operationKey);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [receiptId, setReceiptId] = useState('');
  const [receiptInput, setReceiptInput] = useState('');
  const sendCode = useMutation(async () => api('/v1/auth/otp/request-data-deletion', {
    method: 'POST', auth: 'never', body: { email: user?.email, locale: 'vi' },
  }));
  const confirmCode = useMutation(async () => api<{ receiptId?: string }>('/v1/auth/otp/confirm-data-deletion', {
    method: 'POST', auth: 'never', body: { email: user?.email, code, locale: 'vi' },
  }));
  const checkReceipt = useMutation(async () => api<{ status: DeletionState }>('/v1/account/deletion-status', {
    method: 'POST', auth: 'never', body: { receiptId: receiptInput.trim() },
  }));
  const [receiptStatus, setReceiptStatus] = useState<DeletionState | null>(null);
  const report = useMutation(async (form: FormData) => api('/v1/account/reports', {
    method: 'POST', body: { operationId, type: form.get('type'), targetId: form.get('targetId'), reason: form.get('reason') },
  }));
  const exportData = useMutation(async () => {
    const generation = useSession.getState().generation;
    const result: Record<string, unknown[]> = {};
    for (const group of exportGroups) {
      result[group] = [];
      let cursor: string | undefined;
      do {
        if (useSession.getState().generation !== generation) return;
        const page = await api<Page<unknown>>(endpoint('/v1/account/export', { group, cursor }));
        result[group].push(...page.items);
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
    }
    if (useSession.getState().generation === generation) download(result);
  });
  return <SettingsLayout title="Quyền riêng tư & Dữ liệu">
    <div className="tm-stack tm-privacy-sections">
      <p className="tm-muted">Xem quy tắc hiển thị, quản lý giao diện và dữ liệu cá nhân của bạn.</p>
      <section className="tm-stack">
        <h2>Hiển thị mặc định</h2>
        <div className="tm-card tm-privacy-defaults">
          <div><LockKeyhole size={19} /><p><strong>Kỷ niệm chuyến đi riêng tư mặc định</strong><small>Kỷ niệm cá nhân nằm trong album riêng tư của bạn.</small></p></div>
          <div><MessageCircle size={19} /><p><strong>Tin nhắn chờ từ người bạn chưa theo dõi</strong><small>Tin nhắn đầu tiên từ người bạn chưa theo dõi cần được chấp nhận.</small></p></div>
          <div><Globe2 size={19} /><p><strong>Hiển thị gu du lịch trên hồ sơ</strong><small>Các sở thích bạn chọn xuất hiện trên hồ sơ du lịch.</small></p></div>
        </div>
      </section>
      <section className="tm-stack">
        <h2>Giao diện nhanh</h2><ThemePicker />
      </section>
      <section className="tm-stack">
        <h2>Dữ liệu cá nhân &amp; Xóa tài khoản</h2>
        <div className="tm-card tm-stack tm-privacy-actions">
        <div className="tm-actions">
        {ready ? <button className="tm-button" type="button" disabled={exportData.pending} onClick={() => void exportData.run(undefined)}>
          <Download size={16} />{exportData.pending ? 'Đang xuất dữ liệu…' : 'Xuất dữ liệu cá nhân'}
        </button> : <Link className="tm-button" to="/auth" state={{ returnTo: '/settings/privacy' }}>Đăng nhập</Link>}
        {user ? <button className="tm-button tm-danger-outline" type="button" disabled={state.data?.status === 'processing' || state.data?.status === 'completed'}
          onClick={() => setDeleteOpen(true)}><Trash2 size={16} />Yêu cầu xóa tài khoản (OTP)</button>
          : <Link className="tm-button" to="/auth" state={{ returnTo: '/settings/privacy' }}>Đăng nhập để yêu cầu xóa tài khoản</Link>}
        </div>
        <Message error={exportData.error} />
        <Message loading={state.loading} error={state.error} retry={state.refresh} />
        <ol className="tm-deletion-steps" aria-label="Các bước xóa tài khoản">
          {(['requested', 'processing', 'completed'] as const).map((status, index, steps) => <li key={status}
            data-complete={index < steps.indexOf(state.data?.status as typeof status)}
            aria-current={state.data?.status === status ? 'step' : undefined}><span aria-hidden="true" />{deletionLabels[status]}</li>)}
        </ol>
        {state.data && <p className="tm-muted" role="status">{deletionLabels[state.data.status]} · Việc xóa chỉ hoàn tất sau khi hệ thống xử lý xong dữ liệu.</p>}
        {receiptId && <p role="status">Lưu mã để theo dõi sau khi đăng xuất <code>{receiptId}</code></p>}
        </div>
        <details className="tm-privacy-receipt"><summary>Tra cứu theo mã</summary>
        <form className="tm-form" onSubmit={async event => {
          event.preventDefault();
          const result = await checkReceipt.run(undefined);
          setReceiptStatus(result?.status ?? null);
        }}>
          <label>Mã theo dõi<input value={receiptInput} onChange={event => { setReceiptInput(event.target.value); setReceiptStatus(null); }}
            maxLength={36} required /></label>
          <button className="tm-button" disabled={checkReceipt.pending}>Kiểm tra yêu cầu</button>
          <Message error={checkReceipt.error} />
          {receiptStatus && <p role="status">{deletionLabels[receiptStatus]}</p>}
        </form>
        </details>
      </section>
      {ready && <section className="tm-card">
        <h2 id="reports">Báo cáo vi phạm</h2>
        <form className="tm-form" onSubmit={async event => {
          event.preventDefault();
          const form = event.currentTarget;
          if (await report.run(new FormData(form))) { setReported(true); form.reset(); setOperationId(operationKey()); }
        }}>
          <label>Loại nội dung<select name="type"><option value="post">Bài viết</option>
            <option value="profile">Hồ sơ</option><option value="guide">Living Guide</option></select></label>
          <label>Mã nội dung<input name="targetId" key={post} defaultValue={post} maxLength={128} required /></label>
          <label>Lý do<textarea name="reason" minLength={10} maxLength={1000} required rows={3} /></label>
          <Message error={report.error} />
          {reported && <p role="status">Đã gửi báo cáo.</p>}
          <button className="tm-button tm-primary" disabled={report.pending}>Gửi báo cáo</button>
        </form>
      </section>}
    </div>
    {deleteOpen && <Modal title="Yêu cầu xóa tài khoản" close={() => setDeleteOpen(false)}>
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        if (!sent) {
          if (await sendCode.run(undefined)) setSent(true);
        } else {
          const result = await confirmCode.run(undefined);
          if (result) {
            setReceiptId(result.receiptId ?? ''); setDeleteOpen(false); setCode(''); setSent(false); state.refresh();
          }
        }
      }}>
        <p>Mã xác minh được gửi tới {user?.email}. TripMate sẽ hiển thị tiến độ xử lý sau khi bạn xác nhận.</p>
        {sent && <label>Mã xác minh<input value={code} maxLength={6} inputMode="numeric" autoComplete="one-time-code"
          onChange={event => setCode(event.target.value.replace(/\D/g, ''))} required /></label>}
        <Message error={sendCode.error ?? confirmCode.error} />
        <button className="tm-button tm-primary" disabled={sendCode.pending || confirmCode.pending || (sent && code.length !== 6)}>
          {sent ? 'Xác nhận yêu cầu xóa' : 'Gửi mã'}
        </button>
      </form>
    </Modal>}
  </SettingsLayout>;
}
