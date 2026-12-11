import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LockKeyhole, MessageCircle, PanelRightClose, PanelRightOpen } from 'lucide-react';
import type { z } from 'zod';
import type { attachment, chatMessage, chatThread, invite, notification, tripMember } from '@tripmate/api-contract/connection';
import type { guideDetail } from '@tripmate/api-contract/social';
import { Empty, Message, Modal } from '@/components/tripmate/Controls';
import { LiquidGlassSurface } from '@/components/tripmate/LiquidGlassSurface';
import { api, endpoint, operationKey, TripMateError, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { More, type CatalogPlace } from './Community';
import { useTrip } from './Trips';
import type { TripEntry } from './journey';

type Member = z.infer<typeof tripMember>;
type Invite = z.infer<typeof invite>;
type Thread = z.infer<typeof chatThread>;
type ChatMessage = z.infer<typeof chatMessage>;
type Attachment = z.infer<typeof attachment>;
type Notice = z.infer<typeof notification>;
type Guide = z.infer<typeof guideDetail>;
const roles = { OWNER: 'Chủ chuyến đi', EDITOR: 'Chỉnh sửa', COMPANION: 'Bạn đồng hành', VIEWER: 'Chỉ xem' } as const;
const roleOptions = ['EDITOR', 'COMPANION', 'VIEWER'] as const;

export function MembersPage() {
  const { data, refresh } = useTrip();
  const path = `/v1/trips/${data.trip.id}`;
  const members = usePaged<Member>(data.role === 'VIEWER' ? null : path + '/members');
  const [handle, setHandle] = useState('');
  const [role, setRole] = useState<(typeof roleOptions)[number]>('COMPANION');
  const [created, setCreated] = useState('');
  const [confirm, setConfirm] = useState<Member | null>(null);
  const [transfer, setTransfer] = useState<Member | null>(null);
  const [operationId, setOperationId] = useState(operationKey);
  const create = useMutation(async () => api<{ id: string }>(path + '/invites', {
    method: 'POST', body: { operationId, handle, role },
  }));
  const change = useMutation(async ({ uid, role }: { uid: string; role: string | null }) => api(path + `/members/${uid}`, {
    method: 'PUT', body: { role },
  }));
  const assignOwner = useMutation(async (uid: string) => api(path + '/transfer', {
    method: 'POST', body: { uid, operationId, baseRevision: data.trip.revision },
  }));
  if (data.role === 'VIEWER') return <Empty>Danh sách thành viên không khả dụng trong chế độ Chỉ xem.</Empty>;
  return <div className="tm-stack">
    <h2>Thành viên</h2>
    <Message loading={members.loading} error={members.error ?? members.more.error ?? change.error} retry={members.refresh} />
    {members.items.map(member => <div className="tm-card tm-actions tm-page-with-actions" key={member.uid}>
      <div><strong>{member.name}</strong><p className="tm-muted">{roles[member.role]}</p></div>
      {data.role === 'OWNER' && member.role !== 'OWNER' && <div className="tm-actions">
        <select aria-label={`Vai trò của ${member.name}`} value={member.role} disabled={change.pending} onChange={async event => {
          if (await change.run({ uid: member.uid, role: event.target.value })) members.refresh();
        }}>{roleOptions.map(role => <option key={role} value={role}>{roles[role]}</option>)}</select>
        <button className="tm-button" type="button" onClick={() => setConfirm(member)}>Thu hồi</button>
        <button className="tm-button" type="button" onClick={() => setTransfer(member)}>Chuyển quyền chủ chuyến</button>
      </div>}
    </div>)}
    <More cursor={members.cursor} pending={members.more.pending} onMore={() => void members.more.run(undefined)} />
    {data.role === 'OWNER' && data.trip.state === 'OPEN' && <section className="tm-card tm-stack">
      <h3>Mời thành viên</h3>
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        const result = await create.run(undefined);
        if (result) { setCreated(result.id); setHandle(''); setOperationId(operationKey()); }
      }}>
        <label>Tên người nhận<input value={handle} onChange={event => setHandle(event.target.value)} autoCapitalize="off" required /></label>
        <label>Vai trò<select value={role} onChange={event => setRole(event.target.value as typeof role)}>
          {roleOptions.map(item => <option value={item} key={item}>{roles[item]}</option>)}
        </select></label>
        <Message error={create.error} />
        <button className="tm-button tm-primary" disabled={create.pending}>Gửi lời mời</button>
        {created && <p role="status">Đã gửi lời mời vào Thông báo của người nhận.</p>}
      </form>
    </section>}
    {confirm && <Modal title="Thu hồi quyền truy cập" close={() => setConfirm(null)}>
      <div className="tm-stack"><p>{confirm.name} sẽ mất quyền truy cập chuyến đi.</p>
        <Message error={change.error} />
        <button className="tm-button tm-primary" type="button" disabled={change.pending} onClick={async () => {
          if (await change.run({ uid: confirm.uid, role: null })) { setConfirm(null); members.refresh(); }
        }}>Xác nhận thu hồi</button>
      </div>
    </Modal>}
    {transfer && <Modal title="Chuyển quyền chủ chuyến" close={() => setTransfer(null)}>
      <div className="tm-stack"><p>{transfer.name} sẽ trở thành chủ chuyến đi. Vai trò của bạn chuyển thành người chỉnh sửa.</p>
        <Message error={assignOwner.error} />
        <button className="tm-button tm-primary" type="button" disabled={assignOwner.pending} onClick={async () => {
          if (await assignOwner.run(transfer.uid)) { setTransfer(null); setOperationId(operationKey()); refresh(); }
        }}>Xác nhận chuyển quyền</button>
      </div>
    </Modal>}
  </div>;
}

export function InvitePage() {
  const { token } = useParams();
  const invitation = useResource<Invite>(`/v1/invites/${token}`);
  const navigate = useNavigate();
  const accept = useMutation(async () => api<{ id: string }>(`/v1/invites/${token}/accept`, { method: 'POST' }));
  const retired = invitation.error instanceof TripMateError && [403, 404, 410].includes(invitation.error.status);
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>Lời mời chuyến đi</h1></header>
    <div className="tm-screen-body tm-explore tm-stack">
      {retired ? <Empty>{invitation.error instanceof TripMateError && invitation.error.status === 410 ? 'Lời mời đã hết hạn.' : 'Lời mời không còn khả dụng.'}</Empty>
        : <Message loading={invitation.loading} error={invitation.error ?? accept.error} retry={invitation.refresh} />}
      {invitation.data && <div className="tm-card tm-stack">
        <h2>{invitation.data.tripTitle}</h2>
        <p>Người mời · {invitation.data.invitedBy}</p>
        <p>Vai trò · {roles[invitation.data.role]}</p>
        <p>Hạn dùng · {new Date(invitation.data.expiresAt).toLocaleString('vi')}</p>
        <button className="tm-button tm-primary" type="button" disabled={accept.pending} onClick={async () => {
          const result = await accept.run(undefined);
          if (result) navigate(`/trips/${result.id}/planner`, { replace: true });
        }}>{invitation.data.state === 'accepted' ? 'Vào chuyến đi' : 'Chấp nhận'}</button>
      </div>}
    </div>
  </section>;
}

function ChatComposer({ threadId, trip, afterSend }: { threadId: string; trip: string; afterSend: () => void }) {
  const [text, setText] = useState('');
  const [attachmentType, setType] = useState<Attachment['type'] | ''>(trip ? 'trip' : '');
  const [attachmentId, setAttachment] = useState(trip);
  const [operationId, setOperationId] = useState(operationKey);
  const [messageId, setMessageId] = useState(operationKey);
  const places = useResource<Page<CatalogPlace>>(attachmentType === 'place' ? '/v1/places' : null);
  const guides = useResource<Page<Guide>>(attachmentType === 'guide' ? '/v1/guides' : null);
  const trips = useResource<Page<TripEntry>>(attachmentType === 'trip' ? '/v1/trips' : null);
  const targets = attachmentType === 'place' ? places.data?.items.map(place => ({ id: place.id, title: place.name }))
    : attachmentType === 'guide' ? guides.data?.items.map(guide => ({ id: guide.id, title: guide.title }))
      : trips.data?.items.flatMap(entry => entry.available ? [{ id: entry.id, title: entry.trip.title }] : []);
  const write = useMutation(async () => api(`/v1/inbox/${threadId}/messages`, {
    method: 'POST', body: { text, operationId, messageId, attachment: attachmentType && attachmentId ? { type: attachmentType, id: attachmentId } : null },
  }));
  return <form className="tm-form tm-chat-composer" onSubmit={async event => {
    event.preventDefault();
    if (await write.run(undefined)) {
      setText(''); setType(''); setAttachment(''); setOperationId(operationKey()); setMessageId(operationKey());
      afterSend();
    }
  }}>
    <label>Tin nhắn<textarea rows={2} value={text} onChange={event => setText(event.target.value)} maxLength={4000} /></label>
    <div className="tm-actions">
      <select aria-label="Loại đính kèm" value={attachmentType} onChange={event => {
        setType(event.target.value as typeof attachmentType); setAttachment('');
      }}>
        <option value="">Đính kèm</option><option value="place">Địa điểm</option><option value="guide">Living Guide</option><option value="trip">Chuyến đi</option>
      </select>
      {attachmentType && <select aria-label="Chọn đính kèm" value={attachmentId} onChange={event => setAttachment(event.target.value)}>
        <option value="">Chọn nội dung</option>{targets?.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>}
      <button className="tm-button tm-primary" disabled={write.pending || (!text.trim() && !attachmentId)}>
        {write.error ? 'Gửi lại' : 'Gửi'}
      </button>
    </div>
    <Message error={write.error} />
  </form>;
}

export function InboxPage() {
  const { threadId } = useParams();
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const [box, setBox] = useState<'main' | 'waiting'>('main');
  const [to, setTo] = useState(query.get('to') ?? '');
  const [info, setInfo] = useState(true);
  const threads = usePaged<Thread>(endpoint('/v1/inbox', { box }));
  const current = useResource<Thread>(threadId ? `/v1/inbox/${threadId}` : null);
  const messages = usePaged<ChatMessage>(current.data ? `/v1/inbox/${threadId}/messages` : null);
  const create = useMutation(async () => api<{ id: string }>('/v1/inbox', { method: 'POST', body: { handle: to } }));
  const accept = useMutation(async () => api(`/v1/inbox/${threadId}/accept`, { method: 'POST' }));
  const trip = query.get('trip') ?? '';
  const revalidateThread = current.refresh;
  const revalidateMessages = messages.refresh;
  useEffect(() => {
    const refresh = () => { if (!document.hidden) { revalidateThread(); revalidateMessages(); } };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [revalidateThread, revalidateMessages]);
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>Tin nhắn</h1></header>
    <div className="tm-inbox" data-conversation={Boolean(threadId)} data-info={info}>
      <section className="tm-inbox-list tm-stack">
        <LiquidGlassSurface preset="segmented-bar" className="tm-theme-options" role="group" aria-label="Hộp thư">
          <button type="button" aria-pressed={box === 'main'} onClick={() => setBox('main')}>Chính</button>
          <button type="button" aria-pressed={box === 'waiting'} onClick={() => setBox('waiting')}>Tin nhắn chờ</button>
        </LiquidGlassSurface>
        <form className="tm-form" onSubmit={async event => {
          event.preventDefault();
          const result = await create.run(undefined);
          if (result) { navigate(endpoint(`/inbox/${result.id}`, { trip })); threads.refresh(); }
        }}>
          <label>Tên người nhận<input value={to} onChange={event => setTo(event.target.value)} required autoCapitalize="off" /></label>
          <button className="tm-button" disabled={create.pending}>Mở cuộc trò chuyện</button>
        </form>
        <Message error={create.error ?? threads.error} loading={threads.loading} retry={threads.refresh} />
        {threads.items.map(thread => <Link className="tm-thread-link" key={thread.id} aria-current={threadId === thread.id ? 'page' : undefined}
          to={endpoint(`/inbox/${thread.id}`, { trip })}><MessageCircle size={19} />{thread.kind === 'trip' ? thread.title : thread.participant.displayName}</Link>)}
        {!threads.loading && threads.data && !threads.items.length && <Empty>Chưa có cuộc trò chuyện.</Empty>}
        <More cursor={threads.cursor} pending={threads.more.pending} onMore={() => void threads.more.run(undefined)} />
      </section>
      <section className="tm-inbox-thread tm-stack">
        {threadId && <Link className="tm-inline-action tm-inbox-back" to={endpoint('/inbox', { trip })}>← Hội thoại</Link>}
        <Message error={current.error ?? messages.error} loading={current.loading || messages.loading} retry={() => { current.refresh(); messages.refresh(); }} />
        {!threadId && <Empty>Chọn cuộc trò chuyện để xem tin nhắn.</Empty>}
        {current.data && <>
          <div className="tm-actions tm-page-with-actions">
            <div>
              <h2>{current.data.kind === 'trip' ? current.data.title : current.data.participant.displayName}</h2>
              {current.data.kind === 'trip' && <p className="tm-muted">{current.data.members.length} thành viên</p>}
            </div>
            <button className="tm-icon-button tm-inbox-info-toggle" type="button" aria-label={info ? 'Ẩn thông tin' : 'Mở thông tin'}
              aria-pressed={info} onClick={() => setInfo(!info)}>{info ? <PanelRightClose size={20} /> : <PanelRightOpen size={20} />}</button>
          </div>
          <div className="tm-chat-list" aria-label="Tin nhắn">
            <More cursor={messages.cursor} pending={messages.more.pending} onMore={() => void messages.more.run(undefined)} />
            {[...messages.items].reverse().map(message => <article className="tm-chat-bubble" data-mine={message.mine} key={message.id}>
              {message.sender && <strong>{message.sender.displayName}</strong>}
              {message.text && <p>{message.text}</p>}
              {message.attachment && (message.attachment.available ? <Link className="tm-button" to={message.attachment.href}>{message.attachment.title}</Link>
                : <span className="tm-muted"><LockKeyhole size={15} /> Nội dung này hiện không khả dụng.</span>)}
              <time className="tm-muted" dateTime={new Date(message.createdAt).toISOString()}>{new Date(message.createdAt).toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' })}</time>
            </article>)}
          </div>
          {current.data.canAccept ? <div className="tm-card tm-stack">
            <p>Chấp nhận để trả lời tin nhắn chờ.</p>
            <Message error={accept.error} />
            <button type="button" className="tm-button tm-primary" disabled={accept.pending} onClick={async () => {
              if (await accept.run(undefined)) { setBox('main'); current.refresh(); threads.refresh(); }
            }}>Chấp nhận</button>
          </div> : current.data.pending && messages.items.length ? <p className="tm-muted">Đang chờ người nhận chấp nhận.</p>
            : <ChatComposer key={threadId} threadId={threadId!} trip={trip || (current.data.kind === 'trip' ? current.data.tripId ?? '' : '')}
              afterSend={messages.refresh} />}
        </>}
      </section>
      {info && current.data && <aside className="tm-inbox-person tm-stack">
        <h2>Thông tin</h2>
        {current.data.kind === 'trip' ? <GroupMembers key={current.data.id} thread={current.data} refresh={() => { current.refresh(); threads.refresh(); messages.refresh(); }} />
          : <Link to={`/u/${current.data.participant.handle}`}>@{current.data.participant.handle}</Link>}
      </aside>}
    </div>
  </section>;
}

function GroupMembers({ thread, refresh }: { thread: Extract<Thread, { kind: 'trip' }>; refresh: () => void }) {
  const [handle, setHandle] = useState('');
  const write = useMutation(async ({ target, enabled }: { target: string; enabled: boolean }) => api(
    `/v1/inbox/${thread.id}/members/${encodeURIComponent(target.trim())}`, { method: 'PUT', body: { enabled } },
  ));
  return <>
    <h3>Thành viên chat</h3>
    {thread.members.map((person, index) => <div className="tm-actions" key={person.handle}>
      <Link to={`/u/${person.handle}`}>@{person.handle}</Link>
      {thread.canManage && index > 0 && <button type="button" className="tm-text-button" disabled={write.pending}
        aria-label={`Xóa ${person.handle} khỏi nhóm chat`} onClick={async () => {
          if (await write.run({ target: person.handle, enabled: false })) refresh();
        }}>Xóa</button>}
    </div>)}
    {thread.canManage && <form className="tm-form" onSubmit={async event => {
      event.preventDefault();
      if (await write.run({ target: handle, enabled: true })) { setHandle(''); refresh(); }
    }}>
      <label>Tên người dùng<input value={handle} onChange={event => setHandle(event.target.value)} autoCapitalize="off" maxLength={30} required /></label>
      <p className="tm-muted">Quyền vào nhóm chat và quyền mở chuyến đi được cấp riêng.</p>
      <button className="tm-button" disabled={write.pending || !handle.trim()}>Thêm vào nhóm chat</button>
      <Message error={write.error} />
    </form>}
  </>;
}

const desktopQuery = '(min-width: 1024px)';
function listenDesktop(change: () => void) {
  const query = matchMedia(desktopQuery);
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [mode, setMode] = useState<'unread' | 'all'>('unread');
  const [filter, setFilter] = useState<Notice['type'] | ''>('');
  const notices = usePaged<Notice>(endpoint('/v1/notifications', { mode }));
  const desktop = useSyncExternalStore(listenDesktop, () => matchMedia(desktopQuery).matches, () => false);
  const mark = useMutation(async (id: string) => api(`/v1/notifications/${id}/read`, { method: 'PUT' }));
  const rows = notices.items.filter(item => !filter || item.type === filter);
  const content = <div className="tm-stack">
    <div className="tm-actions tm-page-with-actions">
      <div className="tm-page-tabs" role="group" aria-label="Trạng thái thông báo">
        <button type="button" aria-pressed={mode === 'unread'} onClick={() => setMode('unread')}>Chưa đọc</button>
        <button type="button" aria-pressed={mode === 'all'} onClick={() => setMode('all')}>Tất cả</button>
      </div>
      <select aria-label="Nhóm thông báo" value={filter} onChange={event => setFilter(event.target.value as typeof filter)}>
        <option value="">Mọi nhóm</option><option value="invite">Lời mời</option><option value="guide">Living Guide</option><option value="message">Tin nhắn</option>
      </select>
    </div>
    <Message loading={notices.loading} error={notices.error ?? mark.error} retry={notices.refresh} />
    {notices.data && !rows.length && <Empty>Chưa có thông báo trong nhóm này.</Empty>}
    {rows.map(item => <article className="tm-card tm-stack" key={item.id}>
      {item.href ? <Link className="tm-inline-action" to={item.href}>{item.label}</Link> : <p className="tm-muted">{item.label}</p>}
      <div className="tm-actions">
        {item.href?.startsWith('/invites/') && <Link className="tm-button" to={item.href}>Xem lời mời</Link>}
        {!item.read && <button type="button" className="tm-text-button" disabled={mark.pending} onClick={async () => {
          if (await mark.run(item.id)) notices.refresh();
        }}>Đánh dấu đã đọc</button>}
      </div>
    </article>)}
    <More cursor={notices.cursor} pending={notices.more.pending} onMore={() => void notices.more.run(undefined)} />
  </div>;
  if (desktop) return <Modal title="Thông báo" preset="inspector-panel" drawer close={() => navigate(state?.from ?? '/community', { replace: true })}>{content}</Modal>;
  return <section className="tm-screen"><header className="tm-page-header"><h1>Thông báo</h1></header><div className="tm-screen-body">{content}</div></section>;
}
