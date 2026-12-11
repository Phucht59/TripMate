import { useState } from 'react';
import { Link } from 'react-router-dom';
import { exportGroups } from '@tripmate/api-contract/social';
import { Message } from '@/components/tripmate/Controls';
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
  const ready = useSession(state => state.user !== null);
  const state = useResource<{ status: DeletionState }>(ready ? '/v1/account/deletion' : null);
  const [reported, setReported] = useState(false);
  const [operationId, setOperationId] = useState(operationKey);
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
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>Quyền riêng tư</h1></header>
    <div className="tm-screen-body tm-explore tm-stack">
      <section className="tm-card tm-stack">
        <h2>Dữ liệu của bạn</h2>
        {ready ? <button className="tm-button" type="button" disabled={exportData.pending} onClick={() => void exportData.run(undefined)}>
          {exportData.pending ? 'Đang xuất dữ liệu…' : 'Xuất dữ liệu'}
        </button> : <Link className="tm-button" to="/auth" state={{ returnTo: '/settings/privacy' }}>Đăng nhập</Link>}
        <Message error={exportData.error} />
      </section>
      <section className="tm-card tm-stack">
        <h2>Xóa tài khoản</h2>
        <Message loading={state.loading} error={state.error} retry={state.refresh} />
        {state.data && <p role="status">{deletionLabels[state.data.status]}</p>}
        <ol className="tm-deletion-steps" aria-label="Các bước xóa tài khoản">
          {(['requested', 'processing', 'completed'] as const).map(status => <li key={status}
            aria-current={state.data?.status === status ? 'step' : undefined}>{deletionLabels[status]}</li>)}
        </ol>
        <a className="tm-button" href="/data-deletion.html">Yêu cầu xóa tài khoản bằng OTP</a>
      </section>
      {ready && <section className="tm-card">
        <h2>Báo cáo vi phạm</h2>
        <form className="tm-form" onSubmit={async event => {
          event.preventDefault();
          const form = event.currentTarget;
          if (await report.run(new FormData(form))) { setReported(true); form.reset(); setOperationId(operationKey()); }
        }}>
          <label>Loại nội dung<select name="type"><option value="post">Bài viết</option>
            <option value="profile">Hồ sơ</option><option value="guide">Living Guide</option></select></label>
          <label>Mã nội dung<input name="targetId" maxLength={128} required /></label>
          <label>Lý do<textarea name="reason" minLength={10} maxLength={1000} required rows={3} /></label>
          <Message error={report.error} />
          {reported && <p role="status">Đã gửi báo cáo.</p>}
          <button className="tm-button tm-primary" disabled={report.pending}>Gửi báo cáo</button>
        </form>
      </section>}
    </div>
  </section>;
}
