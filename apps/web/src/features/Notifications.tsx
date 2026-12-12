import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { z } from 'zod';
import type { notification } from '@tripmate/api-contract/connection';
import { More, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { api, endpoint, useMutation, usePaged } from '@/lib/api';
import { useDesktop } from '@/lib/useDesktop';
import { useSession } from '@/lib/session';
import { muteKey } from '@/lib/muteKey';

type Notice = z.infer<typeof notification>;

const categories = { message: 'Tin nhắn', invite: 'Lời mời', guide: 'Cộng đồng' };
const timestamp = new Intl.DateTimeFormat('vi', { dateStyle: 'short', timeStyle: 'short' });

export function NotificationsPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [mode, setMode] = useState<'unread' | 'all'>('unread');
  const [filter, setFilter] = useState('all');
  const uid = useSession(state => state.user?.uid ?? '');
  const notices = usePaged<Notice>(endpoint('/v1/notifications', { mode }));
  const desktop = useDesktop();
  const mark = useMutation(async (id: string) => api(`/v1/notifications/${id}/read`, { method: 'PUT' }));
  const acceptInvite = useMutation(async (href: string) => api<{ id: string }>('/v1' + href + '/accept', { method: 'POST' }));
  const rows = notices.items.filter(item => {
    if (item.type === 'message' && item.href?.startsWith('/inbox/') && localStorage.getItem(muteKey(uid, item.href.slice(7))) === 'true') return false;
    return filter === 'all' || filter === item.type || (filter === 'trip' && (item.type === 'invite' || item.type === 'guide'));
  });
  const content = <div className="tm-notice-list tm-stack">
    <div className="tm-actions tm-page-with-actions">
      <div className="tm-segments tm-theme-options tm-notice-mode" role="group" aria-label="Trạng thái thông báo">
        <button type="button" aria-pressed={mode === 'unread'} onClick={() => setMode('unread')}>Chưa đọc
          {mode === 'unread' && notices.data && notices.items.length > 0 && <span> ({notices.items.length}{notices.cursor ? '+' : ''})</span>}
        </button>
        <button type="button" aria-pressed={mode === 'all'} onClick={() => setMode('all')}>Tất cả</button>
      </div>
    </div>
    <div className="tm-actions tm-notice-filters" role="group" aria-label="Nhóm thông báo">
      {([['all', 'Tất cả'], ['trip', 'Chuyến đi'], ['invite', 'Lời mời'], ['guide', 'Cộng đồng'], ['message', 'Tin nhắn']] as const).map(([value, label]) =>
        <button key={value} className="tm-chip" type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
    </div>
    <Message loading={notices.loading} error={notices.error ?? mark.error ?? acceptInvite.error} retry={notices.refresh} />
    {notices.data && !rows.length && <Empty>Chưa có thông báo trong nhóm này.</Empty>}
    {rows.length > 0 && <div className="tm-notice-items">
      {rows.map(item => <article className="tm-notice-row" data-unread={!item.read} key={item.id}>
        <div>
          {item.href ? <Link className="tm-inline-action" to={item.href}>{item.label}</Link> : <p className="tm-muted">{item.label}</p>}
          <div className="tm-notice-meta tm-muted">
            {!item.read && <span className="sr-only">Chưa đọc</span>}
            {item.href && <span>{categories[item.type]} · </span>}
            <time dateTime={new Date(item.createdAt).toISOString()}>{timestamp.format(item.createdAt)}</time>
          </div>
          <div className="tm-actions">
            {item.href?.startsWith('/invites/') && <><button className="tm-button tm-primary" type="button" disabled={acceptInvite.pending}
              onClick={async () => { const result = await acceptInvite.run(item.href!); if (result) navigate('/trips/' + result.id + '/planner'); }}>Chấp nhận</button>
              <Link className="tm-button" to={item.href}>Xem lời mời</Link></>}
          </div>
        </div>
        {!item.read && <button type="button" className="tm-icon-button tm-mark-read" aria-label="Đánh dấu đã đọc" title="Đánh dấu đã đọc"
          disabled={mark.pending} onClick={async () => { if (await mark.run(item.id)) notices.refresh(); }} />}
      </article>)}
    </div>}
    <More cursor={notices.cursor} pending={notices.more.pending} onMore={() => void notices.more.run(undefined)} />
  </div>;
  if (desktop) return <Modal title="Thông báo" preset="inspector-panel" drawer close={() => navigate(state?.from ?? '/community', { replace: true })}>{content}</Modal>;
  return <section className="tm-screen"><header className="tm-page-header"><h1>Thông báo</h1></header><div className="tm-screen-body">{content}</div></section>;
}
