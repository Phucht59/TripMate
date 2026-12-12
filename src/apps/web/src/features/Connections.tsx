import { useChatSignal } from '@/lib/chatSignal';
import { muteKey } from '@/lib/muteKey';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useDesktop } from '@/lib/useDesktop';
import { useViewportSpace } from '@/lib/useViewportSpace';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronRight, Ellipsis, LockKeyhole, MapPin, NotebookPen, PanelRightClose, PanelRightOpen, Paperclip, Plus, Route, Search, Send, Users, X } from 'lucide-react';
import type { z } from 'zod';
import type { attachment, chatMessage, chatThread, invite, notification, tripMember } from '@tripmate/api-contract/connection';
import type { account, guideDetail } from '@tripmate/api-contract/social';
import { More, ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { Avatar } from '@/components/tripmate/Avatar';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { api, endpoint, operationKey, TripMateError, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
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
  const [removeFromChat, setRemoveFromChat] = useState(true);
  const change = useMutation(async ({ uid, role }: { uid: string; role: string | null }) => api(path + `/members/${uid}`, {
    method: 'PUT', body: { role, ...(role === null && { removeFromChat }) },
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
        <button className="tm-button" type="button" onClick={() => { setRemoveFromChat(true); setConfirm(member); }}>Thu hồi</button>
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
    {confirm && <ConfirmRemoval title="Thu hồi quyền truy cập" pending={change.pending} error={change.error}
      label="Xác nhận thu hồi" keep="Hủy" progress="Đang xử lý…" cancel={() => setConfirm(null)} confirm={async () => {
        if (await change.run({ uid: confirm.uid, role: null })) { setConfirm(null); members.refresh(); }
      }}>{confirm.name} sẽ mất quyền truy cập chuyến đi.<br/><label><input type="checkbox" checked={removeFromChat} onChange={event => setRemoveFromChat(event.target.checked)}/> Gỡ khỏi nhóm chat chuyến đi do tôi tạo</label>{!removeFromChat && <small>Thành viên vẫn có thể đọc và gửi tin nhắn trong nhóm.</small>}</ConfirmRemoval>}
    {transfer && <ConfirmRemoval title="Chuyển quyền chủ chuyến" pending={assignOwner.pending} error={assignOwner.error}
      label="Xác nhận chuyển quyền" keep="Hủy" progress="Đang xử lý…" cancel={() => setTransfer(null)} confirm={async () => {
        if (await assignOwner.run(transfer.uid)) { setTransfer(null); setOperationId(operationKey()); refresh(); }
      }}>{transfer.name} sẽ trở thành chủ chuyến đi. Vai trò của bạn chuyển thành người chỉnh sửa.</ConfirmRemoval>}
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
  const stored = useWorkspace(state => state.messages[threadId]);
  const [initial] = useState(() => ({ text: '', attachment: trip ? { type: 'trip' as const, id: trip } : null,
    operationId: operationKey(), messageId: operationKey() }));
  const draft = stored ?? initial;
  const [picker, setPicker] = useState<Attachment['type'] | null>(null);
  const change = (patch: Partial<typeof draft>) => {
    const store = useWorkspace.getState();
    store.update('messages', { ...store.messages, [threadId]: { ...draft, ...patch } });
  };
  const write = useMutation(async () => api(`/v1/inbox/${threadId}/messages`, {
    method: 'POST', body: draft,
  }));
  return <form className="tm-form tm-chat-composer" onSubmit={async event => {
    event.preventDefault();
    if (await write.run(undefined)) {
      change({ text: '', attachment: null, operationId: operationKey(), messageId: operationKey() });
      afterSend();
    }
  }}>
    {draft.attachment && <p className="tm-chat-draft-attachment">
      <Paperclip size={16} /> Đã đính kèm {attachmentOptions[draft.attachment.type].label.toLowerCase()}
      <button type="button" className="tm-icon-button" aria-label="Bỏ đính kèm" disabled={write.pending} onClick={() => change({ attachment: null })}><X size={16} /></button>
    </p>}
    <div className="tm-chat-input">
      <div className="tm-chat-tools">
      <button type="button" className="tm-icon-button" aria-label="Gắn địa điểm" disabled={write.pending} onClick={() => setPicker('place')}><MapPin size={22} /></button>
      <button type="button" className="tm-icon-button" aria-label="Gắn chuyến đi" disabled={write.pending} onClick={() => setPicker('trip')}><Route size={22} /></button>
      <ActionMenu label="Đính kèm vào tin nhắn" trigger={<><Paperclip size={19} /><span className="tm-attach-label">Đính kèm</span></>} className="tm-chat-picker">
        {Object.entries(attachmentOptions).map(([type, { label, Icon }]) => <button key={type} type="button"
          disabled={write.pending} onClick={() => setPicker(type as Attachment['type'])}><Icon size={17} />{label}</button>)}
      </ActionMenu>
      </div>
      <label><span className="sr-only">Tin nhắn</span><textarea rows={1} placeholder="Nhắn tin…" value={draft.text}
        onChange={event => change({ text: event.target.value })} maxLength={4000} disabled={write.pending} /></label>
      <button className="tm-button tm-primary tm-attachment-trigger" aria-label={write.error ? 'Gửi lại' : 'Gửi'}
        disabled={write.pending || (!draft.text.trim() && !draft.attachment)}><Send size={18} /></button>
    </div>
    <Message error={write.error} />
    {picker && <ChatAttachmentPicker type={picker} close={() => setPicker(null)} select={id => {
      change({ attachment: { type: picker, id } }); setPicker(null);
    }} />}
  </form>;
}

const attachmentOptions = {
  place: { label: 'Địa điểm', Icon: MapPin },
  guide: { label: 'Living Guide', Icon: NotebookPen },
  trip: { label: 'Chuyến đi', Icon: Route },
};

function ChatAttachmentPicker({ type, close, select }: { type: Attachment['type']; close: () => void; select: (id: string) => void }) {
  const places = usePaged<CatalogPlace>(type === 'place' ? '/v1/places' : null);
  const guides = usePaged<Guide>(type === 'guide' ? '/v1/guides' : null);
  const trips = usePaged<TripEntry>(type === 'trip' ? '/v1/trips' : null);
  const request = type === 'place' ? places : type === 'guide' ? guides : trips;
  const items = type === 'place' ? places.items.map(place => ({ id: place.id, title: place.name }))
    : type === 'guide' ? guides.items : trips.items.flatMap(item => item.available ? [{ id: item.id, title: item.trip.title }] : []);
  const { Icon, label } = attachmentOptions[type];
  return <Modal title={'Đính kèm ' + label} close={close} sheet>
    <div className="tm-stack">
      <Message loading={request.loading} error={request.error ?? request.more.error} retry={request.refresh} />
      {request.data && !items.length && <Empty>Chưa có mục để đính kèm.</Empty>}
      {items.map(item => <button key={item.id} type="button" className="tm-button" onClick={() => select(item.id)}><Icon size={17} />{item.title}</button>)}
      <More cursor={request.cursor} pending={request.more.pending} onMore={() => void request.more.run(undefined)} />
    </div>
  </Modal>;
}

export function InboxPage() {
  const threadPane = useRef<HTMLElement>(null);
  useViewportSpace(threadPane);
  const { threadId: routeThreadId } = useParams();
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const [box, setBox] = useState<'main' | 'waiting'>('main');
  const [to, setTo] = useState(query.get('to') ?? '');
  const [newChat, setNewChat] = useState(Boolean(query.get('to')));
  const [search, setSearch] = useState('');
  const [info, setInfo] = useState(true);
  const [mobileInfo, setMobileInfo] = useState(false);
  const desktop = useDesktop();
  const threads = usePaged<Thread>(endpoint('/v1/inbox', { box }));
  const threadId = routeThreadId ?? (desktop ? threads.items[0]?.id : undefined);
  const current = useResource<Thread>(threadId ? `/v1/inbox/${threadId}` : null);
  const self = useResource<z.infer<typeof account>>(current.data ? '/v1/account' : null);
  const messages = usePaged<ChatMessage>(current.data ? `/v1/inbox/${threadId}/messages` : null, true);
  const log = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ height: number; top: number; thread?: string } | null>(null);
  const newest = messages.items[0]?.id;
  const oldest = messages.items.at(-1)?.id;
  useLayoutEffect(() => {
    const el = log.current;
    if (!el || !newest) return;
    const prior = anchor.current;
    el.scrollTop = prior?.thread === threadId && prior ? prior.top + el.scrollHeight - prior.height : el.scrollHeight;
    anchor.current = null;
  }, [newest, oldest, threadId]);
  const messageNotices = useResource<Page<Notice>>('/v1/notifications?mode=unread');
  const unread = new Set(messageNotices.data?.items.flatMap(item => item.type === 'message' && item.href ? [item.href] : []));
  const create = useMutation(async () => api<{ id: string }>('/v1/inbox', { method: 'POST', body: { handle: to } }));
  const accept = useMutation(async () => api(`/v1/inbox/${threadId}/accept`, { method: 'POST' }));
  const trip = query.get('trip') ?? '';
  const revalidateThread = current.refresh;
  const revalidateMessages = messages.refresh;
  const uid = useSession(state => state.user?.uid);
  const [pendingThread, setPendingThread] = useState('');
  const updateChat = () => {
    const el = log.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight > 80) {
      setPendingThread(threadId ?? '');
    } else revalidateMessages();
  };
  useChatSignal(uid, threadId, updateChat);
  const matching = threads.items.filter(thread => (thread.kind === 'trip' ? thread.title : `${thread.participant.displayName} @${thread.participant.handle}`)
    .toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')));
  const shared = [...new Map(messages.items.flatMap(message => message.attachment?.available && message.attachment.type !== 'trip'
    ? [[message.attachment.type + message.attachment.id, message.attachment] as const] : [])).values()];
  const threadInfo = current.data && <>
    {current.data.kind === 'trip' ? <GroupMembers key={current.data.id} thread={current.data}
      refresh={() => { current.refresh(); threads.refresh(); messages.refresh(); }} /> :
      <Link to={`/u/${current.data.participant.handle}`}>@{current.data.participant.handle}</Link>}
    {shared.length > 0 && <section className="tm-stack tm-shared-attachments">
      <h3>Địa điểm &amp; Guide đã chia sẻ</h3>
      {shared.map(item => <ChatAttachment key={item.type + item.id} item={item} />)}
    </section>}
    {threadId && <MuteConversation key={'mute-' + threadId} threadId={threadId} />}
  </>;
  useEffect(() => {
    const refresh = () => { if (!document.hidden) { revalidateThread(); revalidateMessages(); } };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [revalidateThread, revalidateMessages]);
  return <section className="tm-screen">
    <div className="tm-inbox" data-conversation={Boolean(threadId)} data-info={info}>
      <section className="tm-inbox-list tm-stack">
        <div className="tm-actions tm-page-with-actions"><h1>Tin nhắn</h1>
          <button type="button" className="tm-icon-button" aria-label="Tin nhắn mới" onClick={() => setNewChat(true)}><Plus size={21} /></button>
        </div>
        <label className="tm-search-field"><Search size={18} /><input type="search" placeholder="Tìm hội thoại…" aria-label="Tìm hội thoại"
          value={search} onChange={event => setSearch(event.target.value)} /></label>
        <div className="tm-segments tm-theme-options" role="group" aria-label="Hộp thư">
          <button type="button" aria-pressed={box === 'main'} onClick={() => setBox('main')}>Chính</button>
          <button type="button" aria-pressed={box === 'waiting'} onClick={() => setBox('waiting')}>Tin nhắn chờ</button>
        </div>
        <Message error={threads.error} loading={threads.loading} retry={threads.refresh} />
        {matching.map(thread => {
          const latest = thread.id === threadId ? messages.items[0] : undefined;
          return <Link className="tm-thread-link" key={thread.id} aria-current={threadId === thread.id ? 'page' : undefined}
          data-unread={unread.has('/inbox/' + thread.id)} to={endpoint(`/inbox/${thread.id}`, { trip })}>
          {thread.kind === 'trip' ? <span className="tm-group-portrait" aria-hidden="true">
            {thread.members.slice(0,3).map(member => <Avatar key={member.handle} handle={member.handle} name={member.displayName} />)}
            {!thread.members.length && <Users size={20} />}
          </span>
            : <Avatar handle={thread.participant.handle} name={thread.participant.displayName} />}
          <div className="tm-inbox-name"><div className="tm-thread-title">
            <strong>{thread.kind === 'trip' ? thread.title : '@' + thread.participant.handle}</strong>
            {thread.kind === 'trip' && <span>{thread.members.length} thành viên</span>}
          </div>
            <small>{latest?.text || (thread.kind === 'trip' ? thread.members.length + ' thành viên' : thread.participant.displayName)}</small>
          </div>
          {latest && <time dateTime={new Date(latest.createdAt).toISOString()}>{new Date(latest.createdAt).toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' })}</time>}
        </Link>; })}
        {!threads.loading && threads.data && !threads.items.length && <Empty>Chưa có cuộc trò chuyện.</Empty>}
        <More cursor={threads.cursor} pending={threads.more.pending} onMore={() => void threads.more.run(undefined)} />
      </section>
      <section ref={threadPane} className="tm-inbox-thread tm-stack">
        {threadId && <Link className="tm-inline-action tm-inbox-back" to={endpoint('/inbox', { trip })}>← Hội thoại</Link>}
        <Message error={current.error ?? messages.error} loading={current.loading || messages.loading} retry={() => { current.refresh(); messages.refresh(); }} />
        {!threadId && <Empty>Chọn cuộc trò chuyện để xem tin nhắn.</Empty>}
        {current.data && <>
          <div className="tm-actions tm-page-with-actions tm-inbox-conversation-heading">
            <div>
              <h2>{current.data.kind === 'trip' ? current.data.title : current.data.participant.displayName}</h2>
              {current.data.kind === 'trip' && <p className="tm-muted">{current.data.members.length} thành viên
                {current.data.hasPosts && <> · <Link style={{color:'var(--tm-accent-ink)'}} to={'/community?groupId=' + current.data.id}>Bài viết nhóm</Link></>}</p>}
            </div>
            <button className="tm-icon-button tm-inbox-info-toggle" type="button" aria-label={info ? 'Ẩn thông tin' : 'Mở thông tin'}
              aria-pressed={info} onClick={() => setInfo(!info)}>{info ? <PanelRightClose size={20} /> : <PanelRightOpen size={20} />}</button>
            <button className="tm-icon-button tm-inbox-info-popup" type="button" aria-label="Thông tin hội thoại"
              onClick={() => setMobileInfo(true)}><PanelRightOpen size={20} /></button>
          </div>
          <div ref={log} className="tm-chat-list" aria-label="Tin nhắn" data-scroll-region>
            <More cursor={messages.cursor} pending={messages.more.pending} onMore={() => {
              const el = log.current;
              if (el) anchor.current = { height: el.scrollHeight, top: el.scrollTop, thread: threadId };
              void messages.more.run(undefined);
            }} />
            {[...messages.items].reverse().map((message, i, ordered) => {
              const previous = ordered[i - 1];
              const grouped = previous && message.mine === previous.mine &&
                (message.mine || Boolean(message.sender && message.sender.handle === previous.sender?.handle)) &&
                Math.abs(message.createdAt - previous.createdAt) < 300000;
              return <ChatEntry key={message.id} message={message} self={self.data?.profile?.handle} grouped={Boolean(grouped)} />;
            })}
          </div>
          {threadId && pendingThread === threadId && <button type="button" className="tm-button tm-chat-catchup" onClick={() => {
            setPendingThread(''); revalidateMessages();
          }}>Xem tin nhắn mới ↓</button>}
          {current.data.canAccept ? <div className="tm-card tm-stack">
            <p>Chấp nhận để trả lời tin nhắn chờ.</p>
            <Message error={accept.error} />
            <button type="button" className="tm-button tm-primary" disabled={accept.pending} onClick={async () => {
              if (await accept.run(undefined)) { setBox('main'); current.refresh(); threads.refresh(); }
            }}>Chấp nhận</button>
          </div> : current.data.pending && messages.items.length ? <p className="tm-muted">Đang chờ người nhận chấp nhận.</p>
            : <ChatComposer key={threadId} threadId={threadId!} trip={trip}
              afterSend={messages.refresh} />}
        </>}
      </section>
      {info && current.data && <aside className="tm-inbox-person tm-stack">
        <h2>Thông tin hội thoại</h2>
        {!mobileInfo && threadInfo}
      </aside>}
    </div>
    {mobileInfo && current.data && <Modal title="Thông tin hội thoại" close={() => setMobileInfo(false)} sheet>
      <div className="tm-stack">{threadInfo}</div>
    </Modal>}
    {newChat && <Modal title="Tin nhắn mới" close={() => setNewChat(false)}>
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        const result = await create.run(undefined);
        if (result) { setNewChat(false); navigate(endpoint('/inbox/' + result.id, { trip })); threads.refresh(); }
      }}>
        <label>Tên người nhận<input value={to} onChange={event => setTo(event.target.value)} required autoCapitalize="off" /></label>
        <Message error={create.error} />
        <button className="tm-button tm-primary" disabled={create.pending}>Mở cuộc trò chuyện</button>
      </form>
    </Modal>}
  </section>;
}

function ChatEntry({ message, grouped, self }: { message: ChatMessage; grouped: boolean; self?: string }) {
  const { mine, createdAt, attachment: item } = message;
  const sender = mine && self ? { handle: self, displayName: self } : message.sender;
  const date = new Date(createdAt);
  return <article className="tm-chat-bubble" data-mine={mine} data-grouped={grouped}>
    <header className={grouped ? 'sr-only' : 'tm-chat-author'}>
      <strong>{sender ? '@' + sender.handle : mine ? 'Bạn' : 'Thành viên'}</strong>
      <time title={date.toLocaleString('vi')} dateTime={date.toISOString()}>{date.toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' })}</time>
    </header>
    <div className="tm-chat-content">
      {!grouped && sender && <Avatar handle={sender.handle} name={sender.displayName} />}
      {message.text && <p>{message.text}</p>}
      {item && (item.available ? <ChatAttachment item={item} rich /> :
        <span className="tm-muted"><LockKeyhole size={15} /> Nội dung này hiện không khả dụng.</span>)}
    </div>
  </article>;
}

function ChatAttachment({ item, rich = false }: { item: Extract<NonNullable<ChatMessage['attachment']>, { available: true }>; rich?: boolean }) {
  const place = useResource<CatalogPlace>(item.type === 'place' ? '/v1/places/' + item.id : null);
  const guide = useResource<Guide>(item.type === 'guide' ? '/v1/guides/' + item.id : null);
  const cover = place.data?.photo ?? guide.data?.cover;
  const media = cover ? <img src={cover} alt="" /> : <span className="tm-attachment-icon"><Route size={20} /></span>;
  const label = attachmentOptions[item.type].label;
  const summary = <><strong>{item.title}</strong><small>{place.data ? [place.data.destination, place.data.category].filter(Boolean).join(' · ') : label}</small></>;
  return rich ? <div className="tm-chat-attachment tm-chat-preview" data-component="chat-attachment" data-kind={item.type}>
    {media}
    <div>{summary}
      <div className="tm-actions">
        <Link className="tm-button" to={item.href}>Xem {item.type === 'guide' ? label : label.toLowerCase()}<ChevronRight size={17} aria-hidden="true" /></Link>
        {item.type !== 'trip' && <SaveButton kind={item.type} id={item.id} short />}
      </div>
    </div>
  </div> : <Link className="tm-chat-attachment" to={item.href} data-component="chat-attachment" data-kind={item.type}>
    {media}<span>{summary}</span>
  </Link>;
}


function MuteConversation({ threadId }: { threadId: string }) {
  const uid = useSession(state => state.user?.uid ?? '');
  const key = muteKey(uid, threadId);
  const [muted, setMuted] = useState(() => localStorage.getItem(key) === 'true');
  return <label className="tm-mute-option"><span>Tắt thông báo</span>
    <input type="checkbox" role="switch" checked={muted} onChange={event => {
      localStorage.setItem(key, String(event.target.checked));
      setMuted(event.target.checked);
    }} />
  </label>;
}

function GroupMembers({ thread, refresh }: { thread: Extract<Thread, { kind: 'trip' }>; refresh: () => void }) {
  const [handle, setHandle] = useState('');
  const [adding, setAdding] = useState(false);
  const [removeMember, setRemoveMember] = useState('');
  const write = useMutation(async ({ target, enabled }: { target: string; enabled: boolean }) => api(
    `/v1/inbox/${thread.id}/members/${encodeURIComponent(target.trim())}`, { method: 'PUT', body: { enabled } },
  ));
  return <>
    <h3>Thành viên chat</h3>
    {thread.hasPosts && <Link className="tm-inline-action" to={'/community?groupId=' + thread.id}>Bài viết nhóm</Link>}
    {thread.members.map((person, index) => <div className="tm-actions" key={person.handle}>
      <Link to={`/u/${person.handle}`} className="tm-inbox-member"><Avatar handle={person.handle} name={person.displayName} />
        <span><strong>{person.displayName}</strong><small>@{person.handle}</small></span>
      </Link>
      {thread.canManage && index > 0 && <ActionMenu label={'Quản lý ' + person.handle} trigger={<Ellipsis size={17} />}>
        <button type="button" className="tm-danger-action" disabled={write.pending}
          onClick={() => setRemoveMember(person.handle)}>Xóa khỏi nhóm chat</button></ActionMenu>}
    </div>)}
    {thread.canManage && removeMember && thread.members.slice(1).some(person => person.handle === removeMember) &&
      <ConfirmRemoval title="Xóa khỏi nhóm chat?" pending={write.pending} error={write.error}
        cancel={() => setRemoveMember('')} confirm={async () => {
          if (await write.run({ target: removeMember, enabled: false })) { setRemoveMember(''); refresh(); }
        }}>@{removeMember} sẽ mất quyền vào nhóm chat. Quyền truy cập chuyến đi không thay đổi.</ConfirmRemoval>}
    {thread.canManage && <button type="button" className="tm-button" onClick={() => setAdding(true)}><Plus size={17} />Thêm thành viên</button>}
    {adding && <Modal title="Thêm thành viên vào nhóm chat" close={() => setAdding(false)} sheet>
      <form className="tm-form" onSubmit={async event => {
      event.preventDefault();
      if (await write.run({ target: handle, enabled: true })) { setHandle(''); setAdding(false); refresh(); }
    }}>
      <label>Tên người dùng<input value={handle} onChange={event => setHandle(event.target.value)} autoCapitalize="off" maxLength={30} required /></label>
      <p className="tm-muted">Quyền vào nhóm chat và quyền mở chuyến đi được cấp riêng.</p>
      <button className="tm-button" disabled={write.pending || !handle.trim()}>Thêm vào nhóm chat</button>
      <Message error={write.error} />
      </form>
    </Modal>}
    <Message error={write.error} />
  </>;
}
