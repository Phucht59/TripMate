import { ContentReport } from './ContentReport';
import './tripOperations.css';
import { CalendarPlus, Wallet } from 'lucide-react';
import { usePanelMotion } from '@/components/tripmate/useNavigationMotion';
import { useSelectionSlide } from '@/components/tripmate/useSelectionSlide';
import { canMove, motion } from '@/lib/motion';
import type {expensesOverview} from '@tripmate/api-contract/journey';
import {money} from './expenseMoney';
import {ReportConfirmation,type ReportResult} from './ReportStatus';
import { useDisconnected } from '@/lib/pageVisibility';
import {OfferInbox} from './PlaceOffers';
import { updateSocialAccess } from '@/lib/socialAccess';
import { LeaveTrip, LeaveMembership } from './LeaveTrip';
import { useTripDenial } from './useTripDenial';
import { needsDestination } from '@/lib/placeLabels';
import { MeetingSearchField } from './MeetingSearchField';
import { useHeldDirectory, useMeetingSearch } from './useMeetingSearch';
import { AreaMatches } from '@/components/tripmate/DestinationMatches';
import { NearbySearch } from './LocationHint';
import { MeetingPointLink } from '@/components/tripmate/MeetingPointLink';
import { GroupIdeas } from './GroupIdeas';
import { useNearTile } from '@/lib/useNearTile';
import { retryPhoto } from '@/lib/postReading';
import { postLink } from '@/lib/postOpen';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { readNotice, useReadSignal } from '@/lib/noticeRead';
import { InboxHint } from '@/lib/inboxHint';
import { useLanguage, useTranslate } from '@/lib/language';
import { TripInvitations, InviteCover, permissions } from './TripInvitations';
import { useChatSignal, useGroupSignal, useInboxPinSignal } from '@/lib/chatSignal';
import { muteKey, isMuted, setMute } from '@/lib/muteKey';
import { useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useDesktop } from '@/lib/useDesktop';
import { useViewportSpace } from '@/lib/useViewportSpace';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUp, ChevronLeft, Info, ListFilter, MailOpen, MessageCircle, ChevronDown, ChevronRight, Ellipsis, LockKeyhole, MapPin, NotebookPen, PanelRightClose, Paperclip, Pencil, Pin, Plus, Route, Search, SquarePen, Users, X } from 'lucide-react';
import type { z } from 'zod';
import {AddPlaceToTrip} from './AddPlaceToTrip';
import type { messageHead, attachment, chatMessage, chatThread, invite, tripMember } from '@tripmate/api-contract/connection';
import type { guideDetail } from '@tripmate/api-contract/social';
import { More, ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { Avatar } from '@/components/tripmate/Avatar';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { api, endpoint, operationKey, TripMateError, useCatalog, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { useSession } from '@/lib/session';
import { usePageHidden } from '@/lib/pageVisibility';
import { useWorkspace, type ChatDraft } from '@/state/workspace';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { useTrip } from './Trips';
import type { TripEntry } from './journey';
import './messages.css';

type Member = z.infer<typeof tripMember>;
type Invite = z.infer<typeof invite>;
type Thread = z.infer<typeof chatThread>;
type ChatMessage = z.infer<typeof chatMessage>;
type Attachment = z.infer<typeof attachment>;

// A room can stay mounted for hours. A reused row must never give a newer
// blob clearance. Tie each preview to the read that authorized that row.
const previewChecks = new WeakMap<object, number>();
function recordPreviewChecks(messages: Page<ChatMessage> & { restoredPages?: number }, started: number) {
  for (const { attachment } of messages.items) {
    if (attachment?.available && attachment.previewId) previewChecks.set(attachment, started);
  }
  return messages;
}
type Guide = z.infer<typeof guideDetail>;
const roles = { OWNER: 'Trưởng chuyến', EDITOR: 'Biên tập viên', COMPANION: 'Bạn đồng hành', VIEWER: 'Chỉ xem' } as const;
const roleOptions = ['EDITOR', 'COMPANION', 'VIEWER'] as const;

export function MembersPage() {
  const { data } = useTrip();
  return <TripMembers key={JSON.stringify([data.trip.id,data.role,data.trip.state])} />;
}

function ViewerBalance({tripId,uid}:{tripId:string;uid:string}){
  const t=useTranslate();
  const overview=useResource<z.infer<typeof expensesOverview>>('/v1/trips/'+tripId+'/expenses/overview');
  const net=new Map<string,number>();
  for(const row of overview.data?.split??[]){
    if(row.from!==uid && row.to!==uid)continue;
    net.set(row.currency,(net.get(row.currency)??0)+(row.to===uid?1:-1)*row.minorAmount);
  }
  return <span className="tm-viewer-balance" role="status">
    {overview.loading?t('Đang tải…'):!overview.data?t('Chưa kiểm tra được số dư. Hãy xem sổ trước khi đổi quyền.'):
      !net.size?t('Hiện không có khoản cần chuyển hoặc nhận.'):
      [...net].map(([currency,value])=><span key={currency}>{t(value>0?'Cần nhận':'Cần chuyển')} <b>{money(Math.abs(value),currency,true)}</b></span>)}
  </span>;
}

function TripMembers() {
  const t = useTranslate();
  const en = useLanguage(state=>state.language==='en');
  const viewerId = useSession(state=>state.user?.uid);
  const [query, setQuery] = useState('');
  const [roleHelp, setRoleHelp] = useState(false);
  const { data, recheck } = useTrip();
  const path = `/v1/trips/${data.trip.id}`;
  const members = usePaged<Member>(data.role === 'VIEWER' ? null : path + '/members');
  const [confirm, setConfirm] = useState<Member | null>(null);
  const [viewer,setViewer]=useState<Member|null>(null);
  const [transfer, setTransfer] = useState<(Member & { operationId: string; baseRevision: number }) | null>(null);
  const [scope, setScope] = useState({});
  const [expanded, setExpanded] = useState('');
  const [removeFromChat, setRemoveFromChat] = useState(true);
  const change = useMutation(async ({ member: { uid, grantVersion, chatVersion }, role }: { member: Member; role: string | null }) => api(path + `/members/${uid}`, {
    method: 'PUT', body: { role, grantVersion, ...(role === null && { removeFromChat, ...(removeFromChat && chatVersion && {chatVersion}) }) },
  }), scope);
  const assignOwner = useMutation(async ({ uid, grantVersion, operationId, baseRevision }: NonNullable<typeof transfer>) => api(path + '/transfer', {
    method: 'POST', body: { uid, operationId, baseRevision, grantVersion },
  }), transfer ?? undefined);
  const busy = assignOwner.pending || change.pending;
  const stale = [change.error, assignOwner.error].some(error => error instanceof TripMateError && error.status === 409);
  function refresh() {
    setScope({});
    setTransfer(null);
    setConfirm(null);
    setViewer(null);
    setExpanded('');
    members.refresh();
    if (stale) recheck();
  }
  useTripDenial(recheck, members.error ?? members.more.error, members.loading);
  useTripDenial(recheck, change.error);
  useTripDenial(recheck, assignOwner.error);
  if (data.role === 'VIEWER') return <Empty>{t("Danh sách thành viên không khả dụng trong chế độ Chỉ xem.")}</Empty>;

  const canInvite = data.role === 'OWNER' && data.trip.state === 'OPEN';
  const term = searchText(query);
  const roster = term ? members.items.filter(person =>
    searchText([person.name,person.handle && '@'+person.handle,t(roles[person.role])].join(' ')).includes(term)
  ) : members.items;
  const searchable = members.items.length >= 4 || !!members.cursor || !!query;
  const memberSearch = en ? 'Name, @username or role' : 'Tên, @tài khoản hoặc vai trò';
  return <div className="tm-members" data-invite={canInvite} data-compact={!members.cursor && members.items.length < 4}>
    {canInvite && <TripInvitations members={members.items} refreshMembers={members.refresh} />}
    <section className="tm-member-list">
    <header className="tm-roster-heading">
      <h2>{t("Thành viên")}{!members.cursor && members.items.length > 0 && ' · ' + members.items.length}</h2>
      <button type="button" className="tm-inline-action" aria-expanded={roleHelp} aria-controls="trip-role-guide" onClick={()=>setRoleHelp(!roleHelp)}>
        <Info size={16} aria-hidden="true"/>{en?'Role guide':'Quyền từng vai trò'}
      </button>
      <dl id="trip-role-guide" className="tm-roster-roles" hidden={!roleHelp}>
          <div><dt>{t(roles.OWNER)}</dt><dd>{en?'Invites people, manages access and can transfer ownership.':'Mời thành viên, quản lý quyền và chuyển quyền chủ chuyến.'}</dd></div>
          {roleOptions.map(role=><div key={role}><dt>{t(roles[role])}</dt><dd>{t(permissions[role])}</dd></div>)}
          <div><dt>{en?'Trip fund & chat':'Quỹ và nhóm chat'}</dt><dd>{t('Quyền quản lý quỹ được cấp riêng.')} {en?'Invitations do not add people to group chat.':'Lời mời không tự thêm người vào nhóm chat.'}</dd></div>
      </dl>
    </header>
    {searchable && <label className="tm-search-field tm-roster-search">
      <Search size={17} aria-hidden="true"/>
      <input type="search" placeholder={memberSearch} aria-label={memberSearch} value={query}
        onChange={event=>{setExpanded('');setQuery(event.target.value)}}/>
    </label>}
    <Message loading={members.loading} error={members.error ?? members.more.error ?? (confirm || viewer ? undefined : change.error)} retry={refresh} />
    {term && members.data && !members.loading && <p role="status" className="tm-roster-results">
      <span>{en?'Matches':'Kết quả'} · {roster.length}{members.cursor && (en?' in loaded members':' trong danh sách đã tải')}</span>
      <button type="button" className="tm-inline-action" onClick={()=>setQuery('')}>{t('Xóa tìm kiếm')}</button>
    </p>}
    {roster.map(member => <div className="tm-member" key={member.uid}>
      <Avatar handle={member.handle ?? member.uid} name={member.name}/>
      <div className="tm-roster-identity">
        <div><strong>{member.handle ? <Link className="tm-roster-profile" to={'/u/'+member.handle}>{member.name}</Link> : member.name}</strong>
          {member.handle && <bdi className="tm-member-handle">@{member.handle}</bdi>}
        </div>
        <p className="tm-muted"><span>{t(roles[member.role])}</span>{member.managesFund && <span className="tm-role-finance"><Wallet size={14} aria-hidden="true"/>{t('Quản lý quỹ')}</span>}</p>
      </div>
      <div className="tm-roster-tools">
        {viewerId && viewerId!==member.uid && member.handle && <Link to={endpoint('/inbox',{to:member.handle})}
          className="tm-icon-button" title={t('Nhắn tin')} aria-label={t('Nhắn tin')+' '+member.name}><MessageCircle size={19} aria-hidden="true"/></Link>}
        {data.role === 'OWNER' && member.role !== 'OWNER' &&
        <button type="button" className="tm-icon-button" aria-label={t('Quản lý')+' ' + member.name}
          aria-expanded={expanded === member.uid} onClick={() => setExpanded(expanded === member.uid ? '' : member.uid)}><Ellipsis size={20}/></button>}
      </div>
      {data.role === 'OWNER' && member.role !== 'OWNER' && expanded === member.uid && <div className="tm-actions tm-member-actions">
        <select aria-label={`${t('Vai trò của')} ${member.name}`} value={member.role} disabled={busy || stale} onChange={async event => {
          if(event.target.value==='VIEWER'){setScope({});setViewer(member);return}
          if (await change.run({ member, role: event.target.value })) members.refresh();
        }}>{roleOptions.map(role => <option key={role} value={role}>{t(roles[role])}</option>)}</select>
        <button className="tm-button" type="button" disabled={busy || stale} onClick={() => { setScope({}); setRemoveFromChat(member.chatVersion===undefined); setConfirm(member); }}>{t("Thu hồi")}</button>
        <button className="tm-button" type="button" disabled={busy || stale} onClick={() => setTransfer({ ...member, operationId: operationKey(), baseRevision: data.trip.revision })}>{t("Chuyển quyền chủ chuyến")}</button>
      </div>}
    </div>)}
    <More cursor={members.cursor} pending={members.more.pending} onMore={() => void members.more.run(undefined)} />
      <LeaveTrip />
    </section>
    {viewer && <ConfirmRemoval title={t('Chuyển sang Chỉ xem?')} pending={change.pending} error={change.error}
      label={stale?t('Kiểm tra lại'):t('Xác nhận đổi quyền')} keep={t('Hủy')} progress={t('Đang xử lý…')}
      cancel={()=>stale?refresh():setViewer(null)} confirm={async()=>{
        if(stale)return refresh();
        if(await change.run({member:viewer,role:'VIEWER'})){refresh();recheck()}
      }}>
      {!stale && <><strong>{viewer.name}</strong> {t('vẫn xem được lịch, nhưng sẽ mất quyền xem sổ và đối soát. Số dư cũ được giữ nguyên.')}
        <ViewerBalance key={viewer.uid} uid={viewer.uid} tripId={data.trip.id}/>
        {t('Quyền trong nhóm chat vẫn giữ nguyên.')}
        {viewer.chatVersion && <> {t('Để gỡ khỏi chat, mở Thông tin hội thoại trong nhóm.')}</>}
      </>}
    </ConfirmRemoval>}
    {confirm && <ConfirmRemoval title={t("Thu hồi quyền truy cập")} pending={change.pending} error={change.error}
      label={stale ? t("Kiểm tra lại") : t("Xác nhận thu hồi")} keep={t("Hủy")} progress={t("Đang xử lý…")} cancel={() => stale ? refresh() : setConfirm(null)} confirm={async () => {
        if (stale) return refresh();
        if (await change.run({ member: confirm, role: null })) { setConfirm(null); members.refresh(); }
      }}>{!stale && <>{confirm.name} {t("sẽ mất quyền truy cập chuyến đi.")}<br/>{t("Các khoản chưa tất toán vẫn nằm trong sổ. Hãy đối chiếu với người này khi cần.")}{confirm.chatVersion!==null && <><br/><label><input type="checkbox" checked={removeFromChat} onChange={event => setRemoveFromChat(event.target.checked)}/> {t("Gỡ khỏi nhóm chat chuyến đi do tôi tạo")}</label>{!removeFromChat && <small>{t("Thành viên vẫn có thể đọc và gửi tin nhắn trong nhóm.")}</small>}</>}</>}</ConfirmRemoval>}
    {transfer && <ConfirmRemoval title={t("Chuyển quyền chủ chuyến")} pending={assignOwner.pending} error={assignOwner.error}
      label={stale ? t("Kiểm tra lại") : t("Xác nhận chuyển quyền")} keep={t("Hủy")} progress={t("Đang xử lý…")} cancel={() => stale ? refresh() : setTransfer(null)} confirm={async () => {
        if (stale) return refresh();
        if (await assignOwner.run(transfer)) { setTransfer(null); recheck(); }
      }}>{!stale && <>{transfer.name} {t("sẽ trở thành chủ chuyến đi. Vai trò của bạn chuyển thành người chỉnh sửa.")}<br/>{t("Lời mời đang chờ sẽ hết hiệu lực. Quyền trong nhóm chat vẫn giữ nguyên.")}{data.role==='OWNER' && data.groupRounds && <><br/>{t("Bản nháp bình chọn sẽ được cất riêng. Vòng chưa chốt sẽ bị hủy. Chủ mới có thể mở vòng khác.")}</>}</>}</ConfirmRemoval>}
  </div>;
}

export function InvitePage() {
  const { token } = useParams();
  const { key } = useLocation();
  const generation = useSession(state => state.generation);
  const hidden = usePageHidden();
  return hidden ? null : <RecipientInvitation key={JSON.stringify([generation, key, token])} token={token} />;
}

function RecipientInvitation({ token }: { token?: string }) {
  const t = useTranslate();
  const { state } = useLocation();
  const invitation = useResource<Invite>(`/v1/invites/${token}`);
  const navigate = useNavigate();
  const accept = useMutation(async () => api<{ id: string }>(`/v1/invites/${token}/accept`, { method: 'POST' }));
  const [confirm, setConfirm] = useState(false);
  const [declined, setDeclined] = useState(false);
  const decline = useMutation(async () => api<{ ok: true }>('/v1/invites/' + token + '/decline', { method: 'POST' }));
  const error = invitation.error ?? accept.error ?? decline.error;
  const status = error instanceof TripMateError ? error.status : 0;
  const retired = [400, 403, 404, 410, 422].includes(status);
  const detail = invitation.data;
  const expiry = detail?.state === 'pending' ? detail.expiresAt : undefined;
  const checked = useRef<number | undefined>(undefined);
  const refresh = invitation.refresh;
  useLayoutEffect(() => {
    // Only the server knows if another device accepted the invitation.
    // Check once per deadline even when the local clock runs ahead.
    if (expiry === undefined || retired || checked.current === expiry) return;
    const check = () => {
      checked.current = expiry;
      refresh();
    };
    const delay = expiry - Date.now();
    if (delay <= 0) return check();
    const timer = window.setTimeout(check, delay);
    return () => window.clearTimeout(timer);
  }, [expiry, retired, refresh]);
  const screen = useRef<HTMLElement>(null);
  return <section ref={screen} className="tm-screen">
    <header className="tm-page-header">
      {state?.fromNotices && <button className="tm-inline-action" type="button" onClick={() => navigate(-1)}>
        <ArrowLeft size={17}/>{t("Thông báo")}
      </button>}
      <h1>{t("Lời mời chuyến đi")}</h1>
    </header>
    <div className="tm-screen-body tm-invitation tm-stack">
      {declined ? <p role="status">{t("Bạn đã từ chối lời mời.")}</p> : retired ? <div className="tm-stack" role="status">
        <LockKeyhole size={28} />
        <h2>{status === 410 ? t("Lời mời đã hết hạn.") : t("Lời mời không còn khả dụng.")}</h2>
        <p>{t("Kiểm tra xem bạn đã đăng nhập đúng tài khoản nhận lời mời chưa. Bạn có thể nhờ trưởng chuyến gửi lời mời mới qua Thông báo.")}</p>
      </div> : <>
        <Message loading={invitation.loading} error={error} retry={invitation.error ? invitation.refresh : undefined} />
        {detail && <div className="tm-ticket">
          <InviteCover trip={detail} title={detail.tripTitle} />
          <div className="tm-ticket-body">
            <p><strong>{detail.invitedBy}</strong> {t("đã mời bạn tham gia")}</p>
            {detail.note && <blockquote>{detail.note}</blockquote>}
            {detail.state === 'accepted' ?
              <Link className="tm-button tm-primary" to={'/trips/' + detail.tripId + '/planner'}>{t("Vào chuyến đi")}</Link> : <>
              <div className="tm-invite-rights"><strong>{t(roles[detail.role])}</strong>
                <p>{t(permissions[detail.role])}</p></div>
              <small className="tm-muted">{t("Tham gia chuyến đi không tự thêm bạn vào nhóm chat.")} {t("Chấp nhận trước")} {new Date(detail.expiresAt).toLocaleString(document.documentElement.lang, {dateStyle:'short',timeStyle:'short'})}</small>
              <div className="tm-invite-decision">
                <button className="tm-button" type="button" disabled={accept.pending || decline.pending} onClick={() => setConfirm(true)}>{t("Từ chối")}</button>
                <button className="tm-button tm-primary" type="button" disabled={accept.pending || decline.pending} onClick={async () => {
                  const result = await accept.run(undefined);
                  if (result && screen.current?.isConnected && !document.hidden) {
                    navigate(`/trips/${result.id}/planner`, { replace: true });
                  }
                }}>{t("Chấp nhận")}</button>
              </div>
              {confirm && <ConfirmRemoval sheet title={t("Từ chối lời mời?")} label={t("Từ chối")} keep={t("Hủy")} progress={t("Đang xử lý…")}
                pending={decline.pending} error={decline.error} cancel={() => setConfirm(false)} confirm={async () => {
                  if (await decline.run(undefined)) setDeclined(true);
                }}>{t("Nếu đổi ý, bạn cần nhờ trưởng chuyến mời lại.")}</ConfirmRemoval>}
            </>}
          </div>
        </div>}
      </>}
      <Link className="tm-inline-action" to="/trips"><ArrowLeft size={17}/>{t("Về Chuyến đi")}</Link>
    </div>
  </section>;
}

// Catalog labels are presentation only. Key by the attachment object that
// survives text edits and retries, without adding fields to the wire payload.
const venueLabels = new WeakMap<NonNullable<ChatDraft['attachment']>, Pick<CatalogPlace, 'name' | 'destination'>>();

function newMessage(trip?: string): ChatDraft {
  return { text: '', attachment: trip ? { type: 'trip', id: trip } : null,
    operationId: operationKey(), messageId: operationKey() };
}

function uncertainSend(error?: Error) {
  return !!error && (!(error instanceof TripMateError) || error.status >= 500 || error.status === 408);
}

function chatArrival(el: HTMLElement | null, duration = motion.standardMs) {
  if (!el?.animate || !canMove()) return;
  const animation = el.animate([{ opacity: .55, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }],
    { id:'tm-message', duration, easing:motion.easing });
  return () => animation.cancel();
}

function confirmMessage(threadId: string, draft: ChatDraft, items: ChatMessage[]) {
  const state = useWorkspace.getState();
  if (state.deliveries.get(threadId)?.draft !== draft ||
    !items.some(item => item.mine && item.clientMessageId === draft.messageId)) return;
  const deliveries = new Map(state.deliveries);
  deliveries.delete(threadId);
  // An edit made while waiting belongs to the next message.
  useWorkspace.setState({ deliveries, ...(state.messages[threadId] === draft &&
    { messages: { ...state.messages, [threadId]: newMessage() } }) });
}

// Keep the exact receipt and body together across route changes. Only one
// attempt per room can await acknowledgement, independently of the next draft.
async function sendMessage(threadId: string, draft: ChatDraft, preserveDraft = false) {
  const state = useWorkspace.getState();
  const previous = state.deliveries.get(threadId);
  if (previous && (!previous.error || previous.draft !== draft)) return;
  const generation = useSession.getState().generation;
  const sending = { draft };
  const replace = !preserveDraft && (!previous || state.messages[threadId] === draft);
  useWorkspace.setState({
    deliveries: new Map(state.deliveries).set(threadId, sending),
    ...(replace && { messages: { ...state.messages, [threadId]: newMessage() } }),
  });
  let error: Error | undefined;
  try {
    await api('/v1/inbox/' + threadId + '/messages', { method: 'POST', body: draft, generation });
  } catch (cause) {
    error = cause instanceof Error ? cause : new Error('Chưa gửi được tin nhắn.');
  }
  const live = useWorkspace.getState();
  if (live.deliveries.get(threadId) !== sending) return;
  const deliveries = new Map(live.deliveries);
  deliveries.delete(threadId);
  if (generation !== useSession.getState().generation || live.actor !== state.actor) {
    live.update('deliveries', deliveries);
    return;
  }
  if (error) {
    const recheck = error instanceof TripMateError && ([401,404,410].includes(error.status) ||
      (error.status === 403 && error.code !== 'message-request-pending'));
    deliveries.set(threadId, { draft, error, recheck });
    const next = live.messages[threadId];
    useWorkspace.setState({ deliveries, ...(!next?.text && !next?.attachment && !next?.placeName &&
      { messages: { ...live.messages, [threadId]: draft } }) });
    // A lost response can follow a committed write. Only reload the active
    // room, and never infer receipt from matching text or an address.
    if (uncertainSend(error)) window.dispatchEvent(new CustomEvent('tripmate:check-delivery', { detail: threadId }));
    return;
  }
  live.update('deliveries', deliveries);
  window.dispatchEvent(new CustomEvent('tripmate:message-sent', { detail: threadId }));
}

type ChatPinRef = { current: { threadId: string; query: string } | null };

function ChatComposer({ threadId, trip, recheck, pinRef, starter }: {
  pinRef: ChatPinRef;
  starter: boolean;
  threadId: string; trip: string; recheck: () => void;
}) {
  const t = useTranslate();
  const en = useLanguage(s=>s.language==='en');
  const stored = useWorkspace(state => state.messages[threadId]);
  const delivery = useWorkspace(state => state.deliveries.get(threadId));
  const navigate = useNavigate();
  const location = useLocation();
  const [initial] = useState(() => newMessage());
  const draft = stored ?? initial;
  const [picker, showPicker] = useState<Attachment['type'] | null>(null);
  const [resumeQuery, setResumeQuery] = useState<string>();
  function setPicker(type: Attachment['type'] | null) {
    if (type !== 'place') pinRef.current = null;
    setResumeQuery(pinRef.current?.threadId === threadId ? pinRef.current.query : undefined);
    showPicker(type);
  }
  const offline=useDisconnected();
  const pending = !!delivery && !delivery.error;
  const sendingLabel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (pending) return chatArrival(sendingLabel.current, motion.fastMs);
  }, [pending]);
  const separate = !!delivery && delivery.draft !== draft;
  const occupied = Boolean(draft.text || draft.attachment || draft.placeName || delivery);
  const consumeTrip = useCallback(() => {
    const query = new URLSearchParams(location.search);
    query.delete('trip');
    navigate({ pathname: location.pathname, search: query.toString() }, { replace: true, state: location.state });
  }, [location, navigate]);
  // A route is a one-time share intent, never a default for subsequent rooms.
  // A populated draft (including an uncertain receipt) belongs to its author.
  useLayoutEffect(() => {
    if (!trip || occupied) return;
    const store = useWorkspace.getState();
    store.update('messages', { ...store.messages, [threadId]: newMessage(trip) });
    consumeTrip();
  }, [trip, occupied, threadId, consumeTrip]);
  const attachedTrip = draft.attachment?.type === 'trip' ? draft.attachment.id : '';
  // Session storage keeps only the ID. Resolve a restored draft against
  // the public directory without writing resolved titles to the draft.
  const venueId = draft.attachment?.type === 'place' ? draft.attachment.id : undefined;
  const chosen = draft.attachment && venueLabels.get(draft.attachment);
  const restored = useResource<CatalogPlace>(venueId && !chosen ? '/v1/places/' + venueId : null);
  const venue = chosen || (venueId && restored.data?.id === venueId ? restored.data : undefined);
  const venueLabel = venue && [venue.name, venue.destination].filter(Boolean).join(' · ');
  const meeting = draft.placeName || venueLabel;
  const unknownVenue = !!venueId && !venueLabel;
  const target = trip || attachedTrip;
  const title = useResource<{trip: { title: string }}>(target ? '/v1/trips/' + target : null);
  const shareOnly = trip && occupied;

  function dismiss() {
    const store = useWorkspace.getState();
    if (!delivery?.error || store.deliveries.get(threadId) !== delivery) return;
    const deliveries = new Map(store.deliveries);
    deliveries.delete(threadId);
    store.update('deliveries', deliveries);
  }
  const change = (patch: Partial<ChatDraft>) => {
    if ('attachment' in patch || 'placeName' in patch) pinRef.current = null;
    if (!separate && !uncertainSend(delivery?.error)) dismiss();
    const store = useWorkspace.getState();
    store.update('messages', { ...store.messages, [threadId]: { ...draft, ...patch, operationId: operationKey(), messageId: operationKey() } });
  };
  useLayoutEffect(() => {
    const state = useWorkspace.getState();
    if (!delivery?.recheck || state.deliveries.get(threadId) !== delivery) return;
    state.update('deliveries', new Map(state.deliveries).set(threadId, { ...delivery, recheck: false }));
    recheck();
  }, [delivery, recheck, threadId]);
  return <form className="tm-form tm-chat-composer" onSubmit={event => {
    event.preventDefault();
    pinRef.current = null;
    if (!offline && !unknownVenue && !trip && !delivery?.recheck && !separate && (draft.text.trim() || draft.attachment || draft.placeName)) void sendMessage(threadId, draft);
  }}>
    {offline && <small className="tm-chat-sending" role="status">{t('Đang ngoại tuyến. Bản nháp sẽ không tự gửi.')}</small>}
    {pending && <small ref={sendingLabel} role="status" className="tm-chat-sending">{t("Đang gửi…")} {delivery.draft.text || delivery.draft.placeName || t("Đính kèm")}</small>}
    {delivery?.error && !delivery.recheck && <div className="tm-send-failure" role="alert">
      <span>{separate && <strong className="tm-chat-sending">{delivery.draft.placeName || delivery.draft.text || t("Đính kèm")}</strong>}
        {uncertainSend(delivery.error)
          ? separate ? t("Tin trước có thể đã gửi. Kiểm tra trước khi gửi tin mới.") : t("Chưa xác nhận được tin nhắn.")
          : delivery.error instanceof TripMateError && [403,404,410].includes(delivery.error.status) && delivery.draft.attachment
            ? t("Chưa gửi được. Kiểm tra hoặc bỏ đính kèm.") : t(delivery.error.message)}</span>
      <button type="button" disabled={offline || (!separate && unknownVenue)} onClick={() => void sendMessage(threadId, delivery.draft)} className="tm-text-button">{t("Thử lại")}</button>
      {separate && <button type="button" className="tm-icon-button" aria-label={uncertainSend(delivery.error) ? t("Ngừng thử lại tin trước") : t("Bỏ tin chưa gửi")} onClick={dismiss}><X size={16}/></button>}
    </div>}
    {shareOnly && <div className="tm-chat-draft-attachment tm-share-intent">
      <Route size={17} aria-hidden="true"/>
      <span>{title.data?.trip?.title || t("Chuyến đi")}<small>{t("Giữ lại bản nháp")}</small></span>
      <button type="button" className="tm-text-button tm-share-alone" disabled={offline || !!delivery || !title.data?.trip}
        onClick={() => {
          void sendMessage(threadId, newMessage(trip), true);
          consumeTrip();
        }}>{t("Chỉ gửi chuyến đi")}</button>
      <button type="button" className="tm-icon-button" aria-label={t("Bỏ đính kèm")} onClick={consumeTrip}><X size={16}/></button>
    </div>}
    {shareOnly && title.error && <Message error={title.error} retry={title.refresh}/>}
    {(meeting || venueId) && <p className="tm-chat-draft-attachment">
      {unknownVenue ? restored.loading ? <span role="status">{t("Đang tải…")}</span>
        : <button type="button" className="tm-edit-meeting" onClick={restored.refresh}>
          <MapPin size={16}/><span>{t("Tải lại tên địa điểm")}</span>
        </button>
        : <button type="button" className="tm-edit-meeting" aria-label={t("Sửa địa điểm") + ' ' + meeting}
        onClick={() => setPicker('place')}>
        <MapPin size={16}/><span>{meeting}</span><Pencil size={15}/>
      </button>}
      <button type="button" className="tm-icon-button" aria-label={t("Bỏ đính kèm")} onClick={() => change({attachment:null,placeName:undefined})}><X size={16}/></button>
    </p>}
    {draft.attachment && !venueId && <p className="tm-chat-draft-attachment">
      <Paperclip size={16} /> <span>{!trip && attachedTrip && title.data?.trip?.title || <>{t("Đã đính kèm")} {t(attachmentOptions[draft.attachment.type].label, 1).toLowerCase()}</>}</span>
      <button type="button" className="tm-icon-button" aria-label={t("Bỏ đính kèm")} onClick={() => change({ attachment: null })}><X size={16} /></button>
    </p>}
    {starter && !occupied && !offline && !trip && <div className="tm-chat-intro">
      <button type="button" aria-haspopup="dialog" onClick={()=>setPicker('place')}>
        <MapPin size={17} aria-hidden/>{en?'Meeting place':'Chọn điểm hẹn'}
      </button>
      <button type="button" aria-haspopup="dialog" onClick={()=>setPicker('trip')}>
        <Route size={17} aria-hidden/>{en?'Share a trip':'Chia sẻ chuyến đi'}
      </button>
    </div>}
    <div className="tm-chat-input">
      <div className="tm-chat-tools">
      <button type="button" className="tm-icon-button" aria-label={t("Gắn địa điểm")} onClick={() => setPicker('place')}><MapPin size={22} /></button>
      <button type="button" className="tm-icon-button" aria-label={t("Gắn chuyến đi")} onClick={() => setPicker('trip')}><Route size={22} /></button>
      <ActionMenu label={t("Đính kèm vào tin nhắn")} trigger={<Plus size={22} aria-hidden/>} className="tm-chat-picker">
        {Object.entries(attachmentOptions).filter(([key])=>key!=='post').map(([type, { label, Icon }]) => <button key={type} type="button"
          onClick={() => setPicker(type as Attachment['type'])}><Icon size={17} />{t(label, 1)}</button>)}
      </ActionMenu>
      </div>
      <label><span className="sr-only">{t("Tin nhắn")}</span><textarea rows={1} placeholder={t("Nhắn tin…")} value={draft.text}
        onKeyDown={event => {
          // Return stays a line break on touch devices and while accepting IME suggestions.
          if(event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey ||
            event.nativeEvent.isComposing || event.keyCode === 229 ||
            !matchMedia('(min-width:1024px) and (pointer:fine)').matches)return;
          event.preventDefault();
          const send = event.currentTarget.form?.querySelector<HTMLButtonElement>('.tm-attachment-trigger');
          if (!event.repeat && !pending && send && !send.disabled) send.click();
        }}
        onChange={event => change({ text: event.target.value })} maxLength={4000} /></label>
      <button className="tm-button tm-primary tm-attachment-trigger" aria-label={delivery?.error && !separate ? t("Gửi lại") : t("Gửi")}
        disabled={offline || unknownVenue || !!trip || separate || delivery?.recheck || (!draft.text.trim() && !draft.attachment && !draft.placeName)}><ArrowUp size={20} strokeWidth={2.8} aria-hidden /></button>
    </div>
    {picker && <ChatAttachmentPicker type={picker} resumeQuery={resumeQuery}
      remember={query => { pinRef.current = { threadId, query }; }} initialPlace={picker === 'place' ? draft.placeName || venue?.name : undefined} close={() => setPicker(null)} select={(id, placeName, venue, version) => {
      const attachment = id ? { type: picker, id, ...(version && { version }) } : null;
      if (attachment && venue) venueLabels.set(attachment, { name: venue.name, destination: venue.destination });
      change({ attachment, placeName }); setPicker(null);
    }} />}
  </form>;
}

const attachmentOptions = {
  post: { label: 'Bài viết', view: 'Xem bài', attach: 'Gắn bài viết', Icon: Paperclip },
  place: { label: 'Địa điểm', view: 'Xem địa điểm', attach: 'Gắn địa điểm', Icon: MapPin },
  guide: { label: 'Cẩm nang', view: 'Xem cẩm nang', attach: 'Gắn cẩm nang', Icon: NotebookPen },
  trip: { label: 'Chuyến đi', view: 'Xem chuyến đi', attach: 'Gắn chuyến đi', Icon: Route },
};

function ChatAttachmentPicker({ type, initialPlace, resumeQuery, remember, close, select }: {
  resumeQuery?: string; remember: (query: string) => void;
  initialPlace?: string; type: Attachment['type']; close: () => void; select: (id: string | null, placeName?: string, venue?: CatalogPlace, version?: number) => void }) {
  const t = useTranslate();
  const meeting = useMeetingSearch(resumeQuery ?? initialPlace);
  const { query, setQuery, suggest, label, term } = meeting;
  const [browse, setBrowse] = useState(false);
  // Browse one page at a time. Search all public names locally so a typed
  // meeting address never enters a URL, even when it matches a later page.
  const searching = type === 'place' && !!term;
  const directory = useCatalog<CatalogPlace>(searching);
  const { lookup, matchingVenues, nearby, catalog: matches } = useHeldDirectory(meeting, searching, directory);
  const places = usePaged<CatalogPlace>(type === 'place' && browse && !searching ? '/v1/places' : null);
  const guides = usePaged<Guide>(type === 'guide' ? '/v1/guides' : null);
  const trips = usePaged<TripEntry>(type === 'trip' ? '/v1/trips' : null);
  const pages = type === 'place' ? places : type === 'guide' ? guides : trips;
  const request = searching ? matches : pages;
  const venues = searching ? matches.data?.items ?? [] : places.items;
  // A late directory response must not replace the manual address button.
  const custom = type === 'place' && !!label;
  const items = type === 'place' ? matchingVenues(venues).map(place => ({
    id: place.id,
    title: <span>{place.name}{(needsDestination(place, venues) || term === searchText(place.name)) && place.destination &&
      <span className="tm-muted"> · {place.destination}</span>}{nearby.has(place.id) && <small className="tm-near-venue">{t("Gần bạn")}</small>}</span>,
  }))
    : type === 'guide' ? guides.items : trips.items.flatMap(item => item.available ? [{ id: item.id, title: item.trip.title }] : []);
  const { Icon, attach } = attachmentOptions[type];
  return <Modal title={initialPlace ? t("Sửa địa điểm") : t(attach)} close={close} sheet className="tm-attachment-sheet">
    <div className="tm-stack">
      {type === 'place' && <>
        <MeetingSearchField meeting={meeting} chat initialFocus={!!initialPlace}
          change={value => { remember(value); setBrowse(false); setQuery(value); }} />
        {!query && <NearbySearch key={browse ? 'directory' : 'search'} suggest={suggest}/>}
        {custom && <button type="button" className="tm-button tm-meeting-add" disabled={label === initialPlace} onClick={() => select(null,label)}>
          {initialPlace ? <MapPin size={17}/> : <Plus size={17}/>}<span><small>{initialPlace ? t("Cập nhật địa điểm") : t("Gắn tên hoặc địa chỉ")}</small>{label}</span>
        </button>}
        <AreaMatches venues={venues} lookup={lookup} query={label} hasPlaces={items.length>0} suggest={suggest}/>
        {!meeting.excess && !term && <button type="button" className="tm-button tm-browse-places" aria-expanded={browse}
          onClick={() => setBrowse(!browse)}>
          <ChevronDown size={17} aria-hidden="true"/>{browse ? t("Thu gọn danh mục") : t("Xem danh mục địa điểm")}
        </button>}
      </>}
      <Message loading={request.loading} error={request.error ?? (!searching ? pages.more.error : undefined)} retry={request.refresh} />
      {request.data && !items.length && !custom && <Empty>{t("Chưa có mục để đính kèm.")}</Empty>}
      {items.map(item => <button key={item.id} type="button" data-meeting-venue={type === 'place' || undefined} className="tm-button" onClick={() => select(item.id, undefined, type === 'place' ? venues.find(place => place.id === item.id) : undefined,
        type === 'guide' ? guides.items.find(guide => guide.id === item.id)?.version : undefined)}>
        <Icon size={17} />{item.title}
      </button>)}
      {!searching && <More cursor={pages.cursor} pending={pages.more.pending} onMore={() => void pages.more.run(undefined)} />}
    </div>
  </Modal>;
}

function searchText(value: string) {
  return value.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replace(/\s+/g, ' ');
}

function RoomPortrait({thread}: {thread: Thread}) {
  if(thread.kind === 'direct') return <Avatar handle={thread.participant.handle} name={thread.participant.displayName} />;
  return <span className="tm-group-portrait" aria-hidden="true">
    {thread.members.slice(0,3).map(member => <Avatar key={member.handle} handle={member.handle} name={member.displayName} />)}
    {!thread.members.length && <Users size={20} />}
  </span>;
}

// Keep an unsent message discoverable without previewing private draft text
// or rerendering the directory on every keystroke.
function DraftFlag({id}:{id:string}) {
  const en = useLanguage(state=>state.language==='en');
  const draft = useWorkspace(state=>{
    const row = state.messages[id];
    return !!row && !state.deliveries.has(id) && Boolean(row.attachment || row.placeName || row.text.trim());
  });
  return draft ? <span className="tm-thread-draft">{en?'Draft':'Nháp'} · </span> : null;
}

function sameDay(a:number,b:number) {
  return new Date(a).toDateString()===new Date(b).toDateString();
}

function chatDate(time:number, today:string, yesterday:string) {
  const now=new Date();
  if(sameDay(time,now.getTime())) return today;
  if(sameDay(time,now.setDate(now.getDate()-1))) return yesterday;
  return new Date(time).toLocaleDateString(document.documentElement.lang,{day:'numeric',month:'short',year:'numeric'});
}

function useInboxControls() {
  const [query] = useSearchParams();
  const [to, setTo] = useState(query.get('to') ?? '');
  const [newChat, setNewChat] = useState(Boolean(query.get('to')));
  const [info, setInfo] = useState(false);
  const [mobileInfo, setMobileInfo] = useState(false);
  return { to, setTo, newChat, setNewChat, info, setInfo, mobileInfo, setMobileInfo };
}

import {useOpeningTail} from '@/lib/useOpeningTail';
import {offerPortraits} from '@/lib/portraits';

async function readNextRooms(path:string,options?:Parameters<typeof api>[1]){
  const offer=offerPortraits();
  const tail=path.includes('pinOrder=1') && path.includes('cursor=') && !options?.signal;
  const {portraits,...page}=await api<Page<Thread> & {
    portraits?:{items:{handle:string;avatar:string|null}[]};
  }>(path+'&unread=1'+(tail?'&head=12':''),options);
  if(!options?.signal?.aborted)offer(portraits);
  return page;
}

export function InboxPage() {
  // VisibleInbox unmounts while hidden. Keep only typed search text,
  // separate from messages and attachments, for the current visit.
  const pinRef = useRef<ChatPinRef['current']>(null);
  const generation = useSession(state => state.generation);
  const { key } = useLocation();
  useLayoutEffect(() => { pinRef.current = null; }, [generation, key]);
  const hint = useContext(InboxHint);
  const controls = useInboxControls();
  return hint === null ? null : <VisibleInbox pinRef={pinRef} hint={hint} controls={controls}/>;
}

function VisibleInbox({hint, controls, pinRef}: {pinRef: ChatPinRef; hint?: string; controls: ReturnType<typeof useInboxControls>}) {
  const { to, setTo, newChat, setNewChat, info, setInfo, mobileInfo, setMobileInfo } = controls;
  const t = useTranslate();
  const en = useLanguage(state=>state.language==='en');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const threadPane = useRef<HTMLElement>(null);
  useViewportSpace(threadPane);
  const { state, key: inboxKey } = useLocation();
  const { threadId: routeThreadId } = useParams();
  const [query] = useSearchParams();
  const trip = query.get('trip')?.match(/^[A-Za-z0-9_-]{1,128}$/)?.[0] ?? '';
  const selecting = !!trip && !routeThreadId;
  const navigate = useNavigate();
  // In-memory, cleared by setActor. Never put search terms in the URL.
  const list = useRef<HTMLElement>(null);
  const directory = useWorkspace(state => state.inboxList);
  const { box, query: search } = directory;
  const boxes = useRef<HTMLDivElement>(null);
  useSelectionSlide(boxes, box);
  usePanelMotion(list, box, 'mailbox');
  const updateList = (patch: Partial<typeof directory>) => {
    const state = useWorkspace.getState();
    state.update('inboxList', { ...state.inboxList, ...patch });
  };
  const setSearch = (query: string) => {
    updateList({ query, top: 0 });
    if (routeThreadId && box === 'waiting' && query.trim()) {
      navigate(endpoint('/inbox', { trip }), { replace: true });
    }
  };
  const setBox = (box: typeof directory.box) => {
    setUnreadOnly(false);
    updateList({ box, query: '', top: 0, depth: 0 });
  };
  const chooseBox = (next: 'main' | 'waiting') => {
    setBox(next);
    if (routeThreadId) navigate(endpoint('/inbox', { trip: query.get('trip') ?? '' }));
  };
  const desktop = useDesktop();
  const RoomHeading = desktop ? 'h2' : 'h1';
  const [coldDesktop] = useState(() => desktop && !routeThreadId && !hint && !newChat && !search.trim());
  const views = useWorkspace(state => state.chatViews);
  const [resume] = useState(() => desktop && routeThreadId && routeThreadId === hint &&
    box === 'main' && !directory.depth && !views.some(view => view.thread === routeThreadId && view.depth)
    ? { key: inboxKey, thread: routeThreadId } : undefined);
  const returning = resume?.key === inboxKey && resume.thread === routeThreadId && box === 'main';
  const requestedRoom = useRef(resume?.thread);
  const handoff = useRef<{ path: string; messages: Page<ChatMessage>; signal: AbortSignal } | null>(null);
  useLayoutEffect(() => {
    if (!resume || returning) return;
    requestedRoom.current = undefined;
    handoff.current = null;
  }, [resume, returning]);
  const [offers,setOffers]=useState(false);
  const [roomHead]=useState(()=>{
    const rows=Math.ceil((window.innerHeight-(desktop?220:270))/76);
    return rows<=8?8:rows<=9?9:rows<=12?12:rows<=16?16:20;
  });
  const loadThreads = useCallback(async (path: string, signal: AbortSignal) => {
    const started = performance.now();
    const room = requestedRoom.current;
    const source = room && path === '/v1/inbox?box=main&pinOrder=1' ? path + '&openThread=' + encodeURIComponent(room) : path;
    const offer=offerPortraits();
    const { opening, placeOffers, portraits, ...page } = await api<Page<Thread> & {
      portraits?:{items:{handle:string;avatar:string|null}[]};
      placeOffers?:true;
      opening?: { threadId: string; messages: Page<ChatMessage> };
    }>(source + '&unread=1' + (roomHead<20 && !selecting && !room && path.includes('pinOrder=1') ? '&head='+roomHead : ''), { signal });
    if (signal.aborted) return page;
    setOffers(!!placeOffers);
    if (room !== requestedRoom.current) return page;
    offer(portraits);
    requestedRoom.current = undefined;
    if (opening && opening.threadId === (room ?? page.items[0]?.id) && page.items.some(row => row.id === opening.threadId)) {
      handoff.current = { path: `/v1/inbox/${opening.threadId}/messages`, messages: recordPreviewChecks(opening.messages, started), signal };
      signal.addEventListener('abort', () => {
        if (handoff.current?.signal === signal) handoff.current = null;
      }, { once: true });
    }
    return page;
  }, [roomHead,selecting]);
  const loadHistory = useCallback(async (path: string, signal: AbortSignal, restore?: number) => {
    // Consume exactly once. A send, realtime event, retry or room switch
    // always reads fresh history, even if the list hasn't changed.
    const initial = handoff.current;
    handoff.current = null;
    if (!restore && initial?.path === path && !initial.signal.aborted) return initial.messages;
    const started = performance.now();
    const source = restore ? endpoint(path, { restore }) : path;
    return recordPreviewChecks(await api<Page<ChatMessage> & { restoredPages?: number }>(source, { signal }), started);
  }, []);
  const combine = !selecting && !views.some(entry => entry.depth) && coldDesktop && desktop && !routeThreadId && box === 'main' && !newChat;
  const threads = usePaged<Thread>(endpoint('/v1/inbox', { box, pinOrder: box==='main' ? 1 : undefined, openFirst: combine ? 1 : undefined }), false, directory.depth, loadThreads,undefined,undefined,readNextRooms);
  const loadedList = useRef(0);
  useLayoutEffect(() => {
    if (threads.data) loadedList.current = threads.depth;
  }, [threads.data, threads.depth]);
  useLayoutEffect(() => {
    const pane = list.current;
    const actor = useWorkspace.getState().actor;
    let top = useWorkspace.getState().inboxList.top;
    const remember = () => {
      if (pane?.clientHeight && pane.querySelector('.tm-thread-link')) top = pane.scrollHeight > pane.clientHeight ? pane.scrollTop : window.scrollY;
    };
    pane?.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('scroll', remember, { passive: true });
    return () => {
      pane?.removeEventListener('scroll', remember);
      window.removeEventListener('scroll', remember);
      const state = useWorkspace.getState();
      if (state.actor !== actor || state.inboxList.box !== box || !pane?.querySelector('.tm-thread-link')) return;
      state.update('inboxList', { ...state.inboxList, depth: loadedList.current, top });
    };
  }, [box]);
  const showingList = desktop || !routeThreadId;
  useLayoutEffect(() => {
    const pane = list.current;
    if (!pane || !threads.data || !showingList || !directory.top) return;
    if (pane.scrollHeight > pane.clientHeight) pane.scrollTop = directory.top;
    else if (!desktop) window.scrollTo(0, directory.top);
  }, [showingList, desktop, directory.top, threads.data]);
  // The list endpoint already returns the authorized threadView for every row.
  // Explicit links can point beyond page one and still require a direct read.
  // Keep the same room on Back even when new messages reorder the inbox.
  // Resolve the bookmark only against the current account's authorized rows.
  const selection = useWorkspace(state => state.inboxSelection);
  const preferred = selection.key === inboxKey && box === 'main' ? selection.thread : undefined;
  const [showDeclined, setShowDeclined] = useState(false);
  const directoryVersions = threads.data as (Page<Thread> & {pinRevision?:number;activityRevision?:number}) | undefined;
  const revision = directoryVersions?.pinRevision;
  const waitingRows = threads.items.filter(item => item.requestState !== 'declined' || showDeclined);
  // Filtering the list must not open an unrelated room or acknowledge
  // its messages, including after resizing from the mobile inbox.
  const browsing = !!search.trim() || (box==='main' && unreadOnly);
  const automatic = !selecting && !routeThreadId && desktop && !browsing
    ? (preferred && threads.items.find(row => row.id === preferred)) || waitingRows[0] : undefined;
  const threadId = routeThreadId ?? automatic?.id;
  // Only the directory requested on this arrival can replace the explicit
  // header read. A later room switch must not trust a previously rendered row.
  const [arrival, setArrival] = useState(() =>
    desktop && routeThreadId && routeThreadId === hint && box === 'main' && !directory.depth
      ? inboxKey : null);
  if (arrival !== null && (arrival !== inboxKey || box !== 'main')) setArrival(null);
  const joining = arrival === inboxKey && box === 'main';
  const listed = joining ? threads.data?.items.find(row => row.id === routeThreadId) : undefined;
  // A missing row can be displaced by a newer conversation. Fall back to
  // the direct endpoint on pagination or directory failure, never another row.
  const direct = useResource<Thread>(routeThreadId && !listed && !(joining && threads.loading)
    ? `/v1/inbox/${routeThreadId}?unread=1${box==='main'?'&pinOrder=1':''}` : null);
  const selected = automatic ?? listed;
  const current = selected ? { ...direct, data: selected, refresh: threads.refresh }
    : joining && threads.loading ? { ...direct, loading: true } : direct;
  // Overlap the history request with a fresh list. Never render the hinted room
  // until selected by that list. usePaged drops mismatched results by path.
  const [revoked, setRevoked] = useState<{ thread: string; error: TripMateError }>();
  const historyId = (returning && joining && threads.loading) || (revoked && revoked.thread === threadId) ? undefined : threadId ?? (!selecting && !browsing && !combine && desktop && box === 'main' && threads.loading ? hint : undefined);
  const view = views.find(entry => entry.thread === historyId);
  const messages = usePaged<ChatMessage>(historyId ? `/v1/inbox/${historyId}/messages` : null, true,
    view?.depth ?? 0, loadHistory, view);
  const accessError = threadId ? [revoked?.thread === threadId ? revoked.error : undefined, current.error, messages.error, messages.more.error].find(error =>
    error instanceof TripMateError && [401,403,404,410].includes(error.status)) : undefined;
  useLayoutEffect(() => {
    if (accessError || (threadId && pinRef.current?.threadId !== threadId)) pinRef.current = null;
  }, [accessError, threadId, pinRef]);
  const denied = Boolean(accessError);
  useDisconnected(()=>{
    if(document.hidden || denied)return;
    if(threads.error)threads.refresh();
    if(direct.error && !selected)direct.refresh();
    if(messages.error)messages.refresh();
  });
  // Drop the history before clearing its bookmark. Otherwise the changed
  // restore depth starts another read of a room that just denied access.
  if (threadId && accessError instanceof TripMateError && revoked?.thread !== threadId) {
    messages.discard();
    setRevoked({ thread: threadId, error: accessError });
  }
  useEffect(() => {
    const state = useWorkspace.getState();
    if (denied && state.inboxSelection.thread === threadId)
      state.update('inboxSelection', { key: '', thread: '' });
    else if (!denied && automatic && box === 'main' && !automatic.pending && preferred !== automatic.id)
      state.update('inboxSelection', { key: inboxKey, thread: automatic.id });
    if (denied && state.chatViews.some(entry => entry.thread === threadId))
      state.update('chatViews', state.chatViews.filter(entry => entry.thread !== threadId));
    if (denied && state.lastChat === threadId) state.update('lastChat', '');
    else if (!denied && current.data && current.data.id === threadId && threadId && box === 'main' && !current.data.pending)
      state.update('lastChat', threadId);
  }, [threadId, current.data, denied, box, automatic, preferred, inboxKey]);
  const log = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ height: number; top: number; thread?: string } | null>(null);
  const [pending, setPending] = useState<{ thread: string; since: string }>();
  const probe = useRef<AbortController | null>(null);
  const loadedHistory = useRef({depth: 0, atEnd: false});
  const activeLog = useRef('');
  const reading = useRef<typeof view>(undefined);
  const trackRead = useEffectEvent((point: NonNullable<typeof view>) => {
    if (point.thread !== threadId || denied) return;
    reading.current = point.id ? point : undefined;
    if (!messages.refreshing || !point.id || view?.latest === point.latest) return;
    // The reader moved after the refresh began. Adopt a bookmark once for
    // this head so usePaged can recover a row pushed past the page boundary.
    // Later scrolls only update the pixel offset, with no extra requests.
    const state = useWorkspace.getState();
    const others = state.chatViews.filter(entry => entry.thread !== point.thread);
    state.update('chatViews', [point, ...others].slice(0, 12));
  });
  const newest = current.data ? messages.items[0]?.id : undefined;
  const oldest = messages.items.at(-1)?.id;
  const resumedEarlier = view && view.thread === threadId && view.id && view.latest !== newest &&
    messages.items.some(message => message.id === view.id);
  const ready = Boolean(!denied && newest);
  useLayoutEffect(() => { loadedHistory.current = {depth: messages.depth, atEnd: !messages.cursor}; }, [messages.depth, messages.cursor]);
  useLayoutEffect(() => {
    const el = log.current;
    if (!el || !ready || !threadId) return;
    const actor = useWorkspace.getState().actor;
    const lines = () => Array.from(el.querySelectorAll<HTMLElement>('[data-message-id]'));
    const capture = () => {
      const rows = lines();
      const top = el.getBoundingClientRect().top;
      const line = el.scrollHeight - el.scrollTop - el.clientHeight > 80
        ? rows.find(item => item.getBoundingClientRect().bottom > top) : undefined;
      return { thread: threadId, id: line?.dataset.messageId ?? '',
        top: line ? line.getBoundingClientRect().top - top : 0,
        latest: rows.at(-1)?.dataset.messageId ?? '', ...loadedHistory.current };
    };
    // The mobile back link removes the conversation before the page unmounts.
    let last: ReturnType<typeof capture> | undefined;
    const remember = () => {
      if (!el.clientHeight) return;
      last = capture();
      trackRead(last);
    };
    el.addEventListener('scroll', remember, { passive: true });
    return () => {
      el.removeEventListener('scroll', remember);
      activeLog.current = '';
      reading.current = undefined;
      const state = useWorkspace.getState();
      if (state.actor !== actor) return;
      if (el.isConnected && el.clientHeight && el.querySelector('[data-message-id]')) last = capture();
      if (!last) return;
      // A pinned conversation opens at the latest message without a bookmark.
      const others = state.chatViews.filter(entry => entry.thread !== threadId);
      if (last.id) state.update('chatViews', [last, ...others].slice(0, 12));
      else if (others.length !== state.chatViews.length) state.update('chatViews', others);
    };
  }, [ready, threadId]);
  useLayoutEffect(() => {
    const el = log.current;
    if (!el || !newest) return;
    const prior = anchor.current;
    const point = reading.current;
    const saved = !activeLog.current
      ? useWorkspace.getState().chatViews.find(entry => entry.thread === threadId)
      : !prior && point && point.thread === threadId && point.latest !== newest ? point : undefined;
    const line = saved?.id
      ? Array.from(el.querySelectorAll<HTMLElement>('[data-message-id]')).find(item => item.dataset.messageId === saved.id)
      : undefined;
    activeLog.current = threadId ?? '';
    if (line && saved) {
      el.scrollTop += line.getBoundingClientRect().top - el.getBoundingClientRect().top - saved.top;
    } else {
      el.scrollTop = prior?.thread === threadId && prior ? prior.top + el.scrollHeight - prior.height : el.scrollHeight;
    }
    anchor.current = null;
    // A location can gain a second line after the catalog returns. Follow
    // layout changes only while the reader is already at the latest message.
    let pinned = el.scrollHeight - el.scrollTop - el.clientHeight < 8;
    const track = () => { pinned = el.scrollHeight - el.scrollTop - el.clientHeight < 8; };
    const observer = new ResizeObserver(() => {
      if (pinned && !anchor.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    el.addEventListener('scroll', track, { passive: true });
    return () => { observer.disconnect(); el.removeEventListener('scroll', track); };
  }, [newest, oldest, threadId]);
  // A realtime update or reconnect may bring a new message without a
  // directory load. Resolve the receipt for that room once per new head,
  // never on a prefetch, polling tick with no change or outgoing draft.
  const head = useRef<{ id: string; latest?: string }>(undefined);
  const [live, setLive] = useState<{ source: Thread; notice: Thread['unreadNotice'] }>();
  const source = current.data;
  const hasHistory = Boolean(messages.data);
  const opened = !denied && current.data?.id === threadId && hasHistory;
  useLayoutEffect(() => {
    if (opened) return chatArrival(log.current);
  }, [opened, threadId]);
  const received = messages.items[0]?.mine === false;
  const checkingRoom = useRef<AbortController | null>(null);
  // A local reply changes the head, but it cannot certify trip access.
  // Keep the in-flight room check until it is superseded or we leave.
  useEffect(() => () => {
    checkingRoom.current?.abort();
    checkingRoom.current = null;
  }, [source, denied, historyId, hasHistory]);
  const reconcileRoom = useEffectEvent((previous: Thread, room: Thread) => {
    if (previous !== current.data || previous.id !== room.id || denied) return;
    // Room membership survives removal from a trip. The unread check can
    // be the first authorized projection without that trip. Invalidate both
    // the heading and the searchable row only when this boundary changes.
    if (previous.kind === 'trip' && previous.tripId && room.kind === 'trip' && !room.tripId) {
      threads.refresh();
      if (!selected) direct.refresh();
      return;
    }
    setLive({ source: previous, notice: room.unreadNotice });
  });
  useEffect(() => {
    if (!source || denied || !hasHistory || historyId !== source.id) {
      head.current = undefined;
      return;
    }
    const previous = head.current;
    head.current = { id: source.id, latest: newest };
    if (!received || previous?.id !== source.id || previous.latest === newest) return;
    checkingRoom.current?.abort();
    const controller = new AbortController();
    checkingRoom.current = controller;
    void api<Thread>('/v1/inbox/' + source.id + '?unread=1', { signal: controller.signal }).then(room => {
      if (!controller.signal.aborted) reconcileRoom(source, room);
    }).catch(error => {
      if (!controller.signal.aborted && error instanceof TripMateError && [401,403,404,410].includes(error.status))
        setRevoked({ thread: source.id, error });
    }).finally(() => {
      if (checkingRoom.current === controller) checkingRoom.current = null;
    });
  }, [source, denied, historyId, newest, received, hasHistory]);
  const [readVersions, setReadVersions] = useState(() => new Set<string>());
  const remembered = useCallback(({ id, version }: NonNullable<Thread['unreadNotice']>) => {
    setReadVersions(previous => new Set([...previous, id + ':' + version].slice(-200)));
  }, []);
  useReadSignal(remembered);
  const receiptFor = (row?: Thread) => {
    const notice = live && live.source === row ? live.notice : row?.unreadNotice;
    return notice && !readVersions.has(notice.id + ':' + notice.version) ? notice : undefined;
  };
  const activeReceipt = receiptFor(current.data);
  const mark = useMutation(readNotice, activeReceipt);
  const [updated, setUpdated] = useState<string>();
  const acknowledge = async (seenMessage?:string) => {
    if (!activeReceipt || denied || !newest || document.hidden) return;
    const outcome = await mark.run({...activeReceipt,seenMessage});
    if (outcome === 'read') {
      remembered(activeReceipt);
      setUpdated(undefined);
    } else if (outcome === 'changed') {
      setUpdated(threadId);
      threads.refresh();
      if (!selected) direct.refresh();
      messages.refresh();
    }
  };
  // A receipt is eligible only while its newest incoming bubble is visible
  // in the explicitly opened room. The server also checks the exact message.
  const incoming=messages.items.find(item=>!item.mine)?.id;
  const receiptVersion=activeReceipt?.version;
  const autoRead=useEffectEvent((id:string,version:string)=>{
    if(!mark.pending && activeReceipt?.version===version && incoming===id && !document.querySelector('dialog[open]'))
      void acknowledge(id);
  });
  useEffect(()=>{
    if(!opened || !routeThreadId || source?.pending || !incoming || !receiptVersion || !log.current ||
      typeof IntersectionObserver==='undefined')return;
    const node=Array.from(log.current.querySelectorAll<HTMLElement>('[data-message-id]')).find(el=>el.dataset.messageId===incoming);
    if(!node)return;
    let timer:number|undefined,visible=false;
    const schedule=()=>{
      window.clearTimeout(timer);
      if(!visible || document.hidden || !document.hasFocus())return;
      timer=window.setTimeout(()=>{
        if(!visible || document.hidden || !document.hasFocus() || !node.isConnected)return;
        const rect=node.getBoundingClientRect();
        const top=document.elementFromPoint(rect.left+rect.width/2,Math.min(innerHeight-1,rect.bottom-8));
        if(node.contains(top))autoRead(incoming,receiptVersion);
      },800);
    };
    const observer=new IntersectionObserver(entries=>{
      const entry=entries.at(-1);
      visible=!!entry?.isIntersecting && entry.intersectionRatio>=.5;
      schedule();
    },{threshold:[0,.5,1]});
    observer.observe(node);
    document.addEventListener('visibilitychange',schedule);
    window.addEventListener('focus',schedule);
    window.addEventListener('blur',schedule);
    return ()=>{observer.disconnect();window.clearTimeout(timer);document.removeEventListener('visibilitychange',schedule);
      window.removeEventListener('focus',schedule);window.removeEventListener('blur',schedule)};
  },[opened,routeThreadId,source?.pending,incoming,receiptVersion]);
  const recipient = useMemo(() => ({ to, newChat }), [to, newChat]);
  const handle=to.trim().replace(/^@/,'');
  const create = useMutation(async () => api<{ id: string }>('/v1/inbox', { method: 'POST', body: { handle } }), recipient);
  const accept = useMutation(async () => api(`/v1/inbox/${threadId}/accept`, { method: 'POST' }), source);
  const decide = useMutation((declined: boolean) => api(`/v1/inbox/${threadId}/request`, {
    method: 'PUT', body: { declined },
  }), source);
  const refreshRequest = () => {
    threads.refresh();
    if (!selected) direct.refresh();
  };
  async function decideRequest(declined: boolean) {
    if (await decide.run(declined)) {
      if (declined) setShowDeclined(true);
      refreshRequest();
    }
  }
  const delivery = useWorkspace(state => threadId ? state.deliveries.get(threadId) : undefined);
  const outgoing = useRef<string | undefined>(undefined);
  useLayoutEffect(() => () => { outgoing.current = undefined; }, [threadId, denied]);
  useLayoutEffect(() => {
    if (!threadId || historyId !== threadId || denied || current.data?.id !== threadId) return;
    if (delivery) {
      outgoing.current = delivery.draft.messageId;
      confirmMessage(threadId, delivery.draft, messages.items);
    }
    const receipt = outgoing.current && messages.items.find(item => item.mine && item.clientMessageId === outgoing.current);
    if (receipt) {
      outgoing.current = undefined;
      const bubble = Array.from(log.current?.querySelectorAll<HTMLElement>('[data-message-id]') ?? [])
        .find(el => el.dataset.messageId === receipt.id);
      if (bubble) chatArrival(bubble);
    }
  }, [threadId, historyId, current.data, denied, delivery, messages.items]);
  const revalidateMessages = messages.refresh;
  const verifying = useRef<AbortController | null>(null);
  const uid = useSession(state => state.user?.uid);
  const pinned = !!(threads.items.find(room => room.id===threadId) ?? current.data)?.pinned;
  const pinKey = JSON.stringify([threadId,box]);
  const pinScope = useMemo(() => ({pinKey}), [pinKey]);
  const changePin = useMutation(async (desired:boolean) => {
    const result = await api<{revision:number; pinned:boolean}>(`/v1/inbox/${threadId}/pin`, {
      method: 'PUT', body: { pinned:desired, revision },
    });
    return result.revision;
  }, pinScope);
  const refreshPins = () => {
    threads.refresh();
    if (routeThreadId && !listed) direct.refresh();
  };
  useInboxPinSignal(box==='main'?uid:undefined, revision, refreshPins, directoryVersions?.activityRevision);
  const togglePin = async () => {
    if (revision === undefined || !threadId || changePin.pending) return;
    const next = await changePin.run(!pinned);
    // An interrupted response may already have committed. Read back the
    // canonical directory before allowing another change.
    if (useSession.getState().user?.uid===uid && next!==revision) refreshPins();
  };
  const headRetry = useRef({ failures: 0, after: 0 });
  useLayoutEffect(() => () => {
    headRetry.current = { failures: 0, after: 0 };
    probe.current?.abort();
    probe.current = null;
  }, [uid, threadId, newest, denied]);
  const updateChat = async (latest?: string, check?: ChatDraft) => {
    const el = log.current;
    if (!threadId || !el || !newest || el.scrollHeight - el.scrollTop - el.clientHeight <= 80) {
      probe.current?.abort();
      probe.current = null;
      revalidateMessages();
      return;
    }
    // Reconnection and fallback ticks aren't proof of a new message. Check
    // the authorized head without replacing the pages currently being read.
    if (!check && verifying.current === probe.current && probe.current) return;
    if (!check && !latest && (probe.current || Date.now() < headRetry.current.after)) return;
    // A newer realtime signal can overtake a slower polling response.
    probe.current?.abort();
    const controller = new AbortController();
    probe.current = controller;
    try {
      const path = '/v1/inbox/' + threadId + '/messages';
      // Only a lost receipt requires a page with sender-private IDs. Read it
      // separately so the reader keeps the exact window of older messages.
      if (check) verifying.current = controller;
      const page = check && await api<Page<ChatMessage>>(path, { signal: controller.signal });
      const head = page ?? await api<z.infer<typeof messageHead>>(path, { signal: controller.signal, messageHead: true });
      if (controller.signal.aborted) return;
      if (check && page) confirmMessage(threadId, check, page.items);
      if (document.hidden) return;
      headRetry.current = { failures: 0, after: 0 };
      const first = head.items[0];
      if (!first || first.createdAt < messages.items[0].createdAt || messages.items.some(item => item.id === first.id)) {
        setPending(undefined);
      } else if (el.scrollHeight - el.scrollTop - el.clientHeight <= 80) {
        revalidateMessages();
      } else {
        setPending({ thread: threadId, since: newest });
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof TripMateError && [429,503].includes(error.status)) {
        const failures = Math.min(4, headRetry.current.failures + 1);
        const delay = Math.max(error.retryAfterSeconds ?? 0, Math.min(60, 5 * 2 ** failures));
        headRetry.current = { failures, after: Date.now() + delay * 1000 };
      }
      if (error instanceof TripMateError && [401,403,404,410].includes(error.status)) {
        setPending(undefined);
        messages.discard();
        setRevoked({ thread: threadId, error });
      }
    } finally {
      if (probe.current === controller) probe.current = null;
      if (verifying.current === controller) verifying.current = null;
    }
  };
  const afterSend = useEffectEvent((event: Event) => {
    if (!threadId || denied || (event as CustomEvent<string>).detail !== threadId) return;
    const el = log.current;
    if (event.type === 'tripmate:message-sent' && el && newest &&
      el.scrollHeight - el.scrollTop - el.clientHeight > 80) {
      probe.current?.abort();
      probe.current = null;
      setPending({ thread: threadId, since: newest });
      return;
    }
    void updateChat(undefined, event.type === 'tripmate:check-delivery'
      ? useWorkspace.getState().deliveries.get(threadId)?.draft : undefined);
  });
  useLayoutEffect(() => {
    const sent = (event: Event) => afterSend(event);
    window.addEventListener('tripmate:message-sent', sent);
    window.addEventListener('tripmate:check-delivery', sent);
    return () => {
      window.removeEventListener('tripmate:message-sent', sent);
      window.removeEventListener('tripmate:check-delivery', sent);
    };
  }, []);
  useGroupSignal(uid, !denied && current.data?.kind === 'trip' ? current.data.id : undefined, () => {
    probe.current?.abort();
    setPending(undefined);
    messages.discard();
    messages.refresh();
    threads.refresh();
    if (!selected) direct.refresh();
  });
  useChatSignal(uid, denied ? undefined : threadId, updateChat, messages);
  const term = searchText(search);
  const onlyUnread = unreadOnly && box==='main' && !selecting;
  const hasUnread = (thread:Thread) => !!receiptFor(current.data?.id===thread.id ? current.data : thread);
  const filtered = waitingRows.filter(thread => !(denied && thread.id===threadId) && (!onlyUnread || hasUnread(thread)));
  const matching = !term ? filtered : filtered.filter(thread => {
    const includes = (name:string,username:string)=>searchText(name+' @'+username).includes(term);
    return thread.kind==='trip'
      ? searchText(thread.title).includes(term) || thread.members.some(person=>includes(person.displayName,person.handle))
      : includes(thread.participant.displayName,thread.participant.handle);
  });
  const split = !selecting && box==='main' && roomHead<20 && threads.depth===0 && threads.items.length<=roomHead;
  const tail=useOpeningTail(Boolean(split && showingList && threads.cursor && !threads.loading && !threads.more.pending && !threads.more.error && !threads.error),
    !!term || onlyUnread || !matching.length,()=>void threads.more.run(undefined));
  const scan = showingList && term.length >= 2 && !matching.length && threads.cursor && threads.depth < 4 && !threads.more.error;
  const nextPage = threads.more.run;
  useEffect(() => {
    if (split || !scan || threads.more.pending) return;
    const timer = window.setTimeout(() => void nextPage(undefined), 300);
    return () => window.clearTimeout(timer);
  }, [scan, term, nextPage, threads.more.pending,split]);
  const meetings = [...new Set(messages.items.flatMap(m => m.placeName ? [m.placeName] : []))];
  const shared = [...new Map(messages.items.flatMap(message => message.attachment?.available
    ? [[message.attachment.type + message.attachment.id + ':' + (message.attachment.version ?? ''), message.attachment] as const] : [])).values()];
  const threadInfo = !denied && current.data && <>
    {current.data.kind === 'trip' ? <GroupMembers key={current.data.id} thread={current.data}
      onLeft={() => {
        probe.current?.abort();
        setMobileInfo(false);
        setInfo(false);
        setPending(undefined);
        messages.discard();
        threads.refresh();
        navigate('/inbox', { replace: true });
      }}
      refresh={() => { current.refresh(); threads.refresh(); messages.refresh(); }} /> :
      <Link className="tm-inbox-member tm-contact-profile" to={`/u/${current.data.participant.handle}`}>
        <Avatar handle={current.data.participant.handle} name={current.data.participant.displayName} />
        <span><strong>{current.data.participant.displayName}</strong><small>@{current.data.participant.handle}</small></span>
      </Link>}
    {threadId && box==='main' && !current.data.pending && <>
      <button type="button" className="tm-button tm-pin-chat" aria-pressed={pinned} disabled={revision===undefined || changePin.pending}
        onClick={()=>void togglePin()}>
        <Pin size={17} fill={pinned?'currentColor':'none'}/>{t(changePin.pending?'Đang lưu…':pinned?'Bỏ ghim hội thoại':'Ghim hội thoại')}
      </button>
      {changePin.error instanceof TripMateError && changePin.error.code==='inbox-pins-changed' ?
        <p role="status">{t('Danh sách ghim vừa thay đổi trên thiết bị khác. Vui lòng kiểm tra lại.')}</p> :
        <Message error={changePin.error}/>}
    </>}
    {threadId && <MuteConversation key={'mute-' + threadId} threadId={threadId} />}
    {(shared.length > 0 || meetings.length > 0) && <section className="tm-stack tm-shared-attachments">
      <h3>{t("Đã chia sẻ")}</h3>
      {meetings.map(name => <MeetingPointLink key={name} name={name}/>)}
      {shared.map(item => <ChatAttachment key={item.type + item.id + ':' + (item.version ?? '')} item={item} thread={current.data} />)}
    </section>}
    {current.data.kind === 'direct' && <DirectSafety key={current.data.id + current.data.participant.handle}
      handle={current.data.participant.handle} blocked={() => { setMobileInfo(false); setInfo(false); threads.refresh(); }}/>}
  </>;
  // Use only active, authorized conversations already in this directory.
  // No account lookup or extra fetch when the user types.
  const suggestions = newChat && box==='main' && !threads.error ? threads.items.flatMap(thread=>{
    if(thread.kind!=='direct' || thread.pending || (denied && thread.id===threadId))return [];
    const person=thread.participant;
    return searchText(person.displayName+' '+person.handle).includes(searchText(handle)) &&
      person.handle!==handle ? [person] : [];
  }).slice(0,4) : [];
  return <section className="tm-screen tm-messages-screen">
    <div className="tm-inbox" data-conversation={Boolean(threadId)} data-info={info}>
      <section ref={list} className="tm-inbox-list tm-stack">
        <div className="tm-actions tm-page-with-actions"><h1>{selecting ? t("Chọn người nhận") : t("Tin nhắn")}</h1>
          <button type="button" className="tm-icon-button" aria-label={t("Tin nhắn mới")} title={t("Tin nhắn mới")} onClick={() => {setTo('');setNewChat(true)}}><SquarePen size={21} strokeWidth={1.85} aria-hidden /></button>
        </div>
        <div className="tm-directory-search">
          <label className="tm-search-field"><Search size={18} aria-hidden="true"/><input type="search" placeholder={t("Tìm hội thoại…")} aria-label={t("Tìm hội thoại")}
            value={search} onChange={event => setSearch(event.target.value)} /></label>
          {box==='main' && !selecting && <button type="button" className="tm-icon-button tm-unread-filter" aria-pressed={onlyUnread}
            aria-label={en?'Unread conversations':'Hội thoại chưa đọc'} title={en?'Unread conversations':'Hội thoại chưa đọc'}
            onClick={()=>{setUnreadOnly(!onlyUnread);updateList({top:0})}}>
            <ListFilter size={20} aria-hidden="true"/>
          </button>}
        </div>
        <div ref={boxes} className="tm-segments tm-theme-options" role="group" aria-label={t("Hộp thư")}>
          <button type="button" aria-pressed={box === 'main'} onClick={() => chooseBox('main')}>{t("Chính")}</button>
          <button type="button" aria-pressed={box === 'waiting'} onClick={() => chooseBox('waiting')}>{t("Tin nhắn chờ")}</button>
        </div>
        {box === 'waiting' && threads.items.some(item => item.requestState === 'declined') &&
          <button type="button" className="tm-inline-action tm-declined-toggle" aria-pressed={showDeclined}
            onClick={() => setShowDeclined(!showDeclined)}>{showDeclined ? t("Ẩn tin đã từ chối") : t("Hiện tin đã từ chối")}</button>}
        {onlyUnread && <div className="tm-directory-filter">
          <span role="status">{t('Chưa đọc')}{threads.data && !threads.loading && !scan &&
            ' · '+matching.length+(threads.cursor?(en?' in loaded chats':' trong danh sách đã tải'):'')}</span>
          <button type="button" className="tm-inline-action" onClick={()=>setUnreadOnly(false)}>{t('Bỏ lọc')}</button>
        </div>}
        {offers && box==='main' && !selecting && !onlyUnread && <OfferInbox/>}
        <Message error={threads.error} loading={threads.loading} retry={threads.refresh} />
        {matching.map(thread => {
          const latest = current.data && thread.id === threadId && !denied ? messages.items[0] : undefined;
          const receipt=hasUnread(thread) && !thread.pending && !threads.error && !threads.refreshing &&
            !(thread.id===threadId && denied)?thread.unreadPreview:undefined;
          const at=latest?.createdAt??receipt?.at;
          const sharedPlace=latest?(latest.attachment?.available && latest.attachment.type==='place'?latest.attachment.title:undefined):receipt?.place;
          return <Link className="tm-thread-link" key={thread.id} aria-current={threadId === thread.id ? 'page' : undefined}
          data-unread={hasUnread(thread)} replace={selecting || !!routeThreadId} state={{fromInbox:!selecting && (!routeThreadId || !!state?.fromInbox)}} to={endpoint(`/inbox/${thread.id}`, { trip: selecting ? trip : undefined })}>
          <RoomPortrait thread={thread}/>
          {hasUnread(thread) && <span className="sr-only">{t("Chưa đọc")}</span>}
          <div className="tm-inbox-name"><div className="tm-thread-title">
            <strong>{thread.kind === 'trip' ? thread.title : thread.participant.displayName}</strong>
            {at!==undefined && <time dateTime={new Date(at).toISOString()} title={new Date(at).toLocaleString(document.documentElement.lang)}>
              {chatDate(at,new Date(at).toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' }),t("Hôm qua"))}
            </time>}
          </div>
            <small>{box==='main' && !thread.pending && !latest && <DraftFlag id={thread.id}/>}
              {thread.requestState === 'declined' ? t("Đã từ chối") : sharedPlace?(en?'Shared ':'Vừa gửi ')+sharedPlace:latest?.text || latest?.placeName ||
              (latest?.attachment?.available ? t(attachmentOptions[latest.attachment.type].label,1) :
                thread.kind === 'trip' ? thread.members.length + ' ' + t("người trong chat") : '@' + thread.participant.handle)}</small>
          </div>
          {box==='main' && thread.pinned?<Pin size={15} aria-label={t('Đã ghim')}/>:<ChevronRight className="tm-room-chevron" size={16} aria-hidden />}
        </Link>; })}
        {split && threads.cursor && <div ref={tail} aria-hidden="true"/>}
        {scan && <span className="tm-muted" role="status">{t("Đang tìm hội thoại…")}</span>}
        {threads.more.error instanceof TripMateError && threads.more.error.code==='inbox-pins-changed'
          ? <button type="button" className="tm-link" onClick={threads.refresh}>
            {en?'Conversations changed. Refresh inbox':'Thứ tự hội thoại đã đổi. Tải lại hộp thư'}
          </button>
          : <Message error={threads.more.error} retry={() => void threads.more.run(undefined)} />}
        {!threads.cursor && !threads.loading && threads.data && !matching.length && !denied && (!desktop || threadId || selecting) && <div className="tm-chat-empty">
          <MessageCircle aria-hidden size={35} strokeWidth={1.5}/>
          {search.trim() ? <><p>{t("Không tìm thấy hội thoại.")}</p><button type="button" onClick={() => setSearch('')}>{t("Xóa tìm kiếm")}</button></>
            : onlyUnread ? <p>{en?'No unread conversations.':'Không có hội thoại chưa đọc.'}</p>
            : box === 'waiting' ? <><p>{t("Không có tin nhắn chờ.")}</p><button type="button" onClick={()=>chooseBox('main')}>{t('Về hộp thư')}</button></>
            : <><p>{t("Chưa có cuộc trò chuyện.")}</p><button type="button" onClick={() => setNewChat(true)}>{t("Bắt đầu trò chuyện")}</button></>}
        </div>}
        {!scan && !threads.more.error && <More cursor={threads.cursor} pending={threads.more.pending} onMore={() => void threads.more.run(undefined)} />}
      </section>
      <section ref={threadPane} className="tm-inbox-thread tm-stack">
        {threadId && ((state?.fromNotices || state?.fromInbox) && window.history.state?.idx>0 ? <button type="button" className="tm-icon-button tm-inbox-back"
          aria-label={t(state?.fromNotices ? "Thông báo" : "Về hộp thư")} onClick={() => navigate(-1)}><ChevronLeft size={26}/></button>
          : <Link className="tm-icon-button tm-inbox-back" replace aria-label={t("Về hộp thư")} to={endpoint('/inbox', { trip })}><ChevronLeft size={26}/></Link>)}
        {threadId && <Message error={accessError ?? current.error ?? messages.error} loading={!denied && (current.loading || messages.loading)} retry={() => { setRevoked(undefined); current.refresh(); messages.refresh(); }} />}
        {desktop && !threadId && !threads.loading && !threads.error && <div className="tm-room-welcome">
          <MessageCircle size={42} strokeWidth={1.45} aria-hidden/>
          <Empty>{selecting ? t("Người nhận chỉ mở được chuyến đi khi có quyền truy cập.")
            : matching.length || threads.cursor ? t("Chọn cuộc trò chuyện để xem tin nhắn.")
            : onlyUnread && !search.trim() ? (en?'No unread conversations.':'Không có hội thoại chưa đọc.')
            : search.trim()?t("Không tìm thấy hội thoại."):box==='waiting'?t("Không có tin nhắn chờ."):t("Chưa có cuộc trò chuyện.")}</Empty>
          {(!onlyUnread || !!search.trim()) && !selecting && !matching.length && !threads.cursor && (search.trim()?<button className="tm-text-button" type="button" onClick={()=>setSearch('')}>{t('Xóa tìm kiếm')}</button>:
            box==='waiting'?<button type="button" className="tm-button" onClick={()=>chooseBox('main')}>{t('Về hộp thư')}</button>:
            <button className="tm-button tm-primary" type="button" onClick={()=>{setTo('');setNewChat(true)}}>{t('Tin nhắn mới')}</button>)}
        </div>}
        {!denied && current.data && <>
          <div className="tm-actions tm-page-with-actions tm-inbox-conversation-heading" data-room={current.data.kind}>
            <div className="tm-room-contact">
              <RoomPortrait thread={current.data} />
              <RoomHeading>{current.data.kind === 'trip' ? current.data.title :
                <Link to={'/u/'+current.data.participant.handle}>{current.data.participant.displayName}</Link>}</RoomHeading>
              {current.data.kind === 'direct' && <small>@{current.data.participant.handle}</small>}
              {current.data.kind === 'trip' && <p className="tm-muted"><span className="tm-room-count">{current.data.members.length} {t("người trong chat")}</span> <Link className="tm-group-posts-link" to={'/community?groupId=' + current.data.id}>{t("Bài viết nhóm")}</Link>{current.data.tripId && <GroupIdeas key={current.data.id} tripId={current.data.tripId}/>}</p>}
            </div>
            {activeReceipt && newest && <button type="button" className="tm-icon-button tm-thread-read"
              title={t("Đánh dấu đã đọc")} aria-label={t("Đánh dấu đã đọc")} disabled={mark.pending}
              onClick={()=>void acknowledge()}><MailOpen size={20}/></button>}
            <button className="tm-icon-button tm-inbox-info-toggle" type="button" aria-label={info ? t("Ẩn thông tin") : t("Mở thông tin")}
              title={info ? t("Ẩn thông tin") : t("Mở thông tin")}
              aria-pressed={info} onClick={() => setInfo(!info)}>{info ? <PanelRightClose size={20} /> : <Info size={22} />}</button>
            <button className="tm-icon-button tm-inbox-info-popup" type="button" aria-label={t("Thông tin hội thoại")}
              onClick={() => setMobileInfo(true)}><Info size={22} /></button>
          </div>
          {updated === threadId && activeReceipt && <small role="status">{t("Có cập nhật mới nên thông báo này vẫn chưa đọc.")}</small>}
          <Message error={mark.error} retry={()=>void acknowledge()} />
          {current.data.requestState === 'declined' ? <div className="tm-chat-request">
            <p>{t("Bạn đã từ chối. Người gửi chưa thể nhắn thêm.")}</p>
            <button className="tm-inline-action" type="button" disabled={decide.pending} onClick={() => void decideRequest(false)}>{t("Đưa về tin chờ")}</button>
          </div> : current.data.canAccept ? <div className="tm-chat-request">
            <p>{current.data.kind === 'direct' ? current.data.participant.displayName : t("Thành viên")} {t("muốn nhắn tin với bạn.")} <small>{t('Chấp nhận để trả lời.')}</small></p>
            {current.data.requestState === 'waiting' && newest && <button type="button" className="tm-text-button" disabled={decide.pending || accept.pending}
              onClick={() => void decideRequest(true)}>{t("Từ chối")}</button>}
            <button type="button" className="tm-button tm-primary" disabled={accept.pending || decide.pending} onClick={async () => {
              if (await accept.run(undefined)) {
                if (!routeThreadId) navigate(endpoint('/inbox/' + threadId, { trip }),{state:{fromInbox:true}});
                setBox('main'); current.refresh(); threads.refresh();
              }
            }}>{t("Chấp nhận")}</button>
          </div> : current.data.pending && messages.items.length > 0 && <p className="tm-chat-request">
            {t("Đang chờ")} {current.data.kind === 'direct' ? current.data.participant.displayName : t("người nhận")} {t("chấp nhận.")} <small>{t('Bạn có thể nhắn tiếp khi được chấp nhận.')}</small>
          </p>}
          <Message error={accept.error ?? decide.error} retry={refreshRequest} />
          <div ref={log} className="tm-chat-list" role="region" aria-label={t("Tin nhắn")} data-scroll-region>
            {messages.data && !messages.items.length && !current.data.pending && !messages.error && !messages.loading &&
              <div className="tm-chat-hello">
                <RoomPortrait thread={current.data}/>
                <strong>{current.data.kind==='direct'?current.data.participant.displayName:current.data.title}</strong>
                <p>{t("Gửi lời chào để bắt đầu trò chuyện.")}</p>
              </div>}
            {messages.cursor && <div className="tm-result-next" role={messages.more.error ? 'alert' : undefined}>
              {messages.more.error && <span>{t("Chưa tải được tin nhắn cũ.")}</span>}
              <button className="tm-inline-action" type="button" aria-disabled={messages.more.pending} onClick={() => {
                if (messages.more.pending) return;
                const el = log.current;
                if (el) anchor.current = { height: el.scrollHeight, top: el.scrollTop, thread: threadId };
                void messages.more.run(undefined);
              }}>{messages.more.pending ? t("Đang tải…") : messages.more.error ? t("Thử lại") : t("Tin nhắn cũ hơn")}</button>
            </div>}
            {[...messages.items].reverse().map((message, i, ordered) => {
              const previous = ordered[i - 1];
              const nextDay=!previous || !sameDay(previous.createdAt,message.createdAt);
              const grouped = !nextDay && message.mine === previous.mine &&
                (message.mine || Boolean(message.sender && message.sender.handle === previous.sender?.handle)) &&
                Math.abs(message.createdAt - previous.createdAt) < 300000;
              return <ChatEntry key={message.id} message={message} thread={current.data!} grouped={Boolean(grouped)}
                showTime={nextDay || message.createdAt-previous.createdAt>=300000}
                day={nextDay ? chatDate(message.createdAt,t('Hôm nay'),t('Hôm qua')) : undefined}/>;
            })}
          </div>
          {threadId && ((pending?.thread === threadId && pending.since === newest) || resumedEarlier) && <button type="button" className="tm-button tm-chat-catchup" onClick={() => {
            setPending(undefined);
            // A pending signal may arrive before the new head is rendered.
            // Consume the old bookmark now so that the refresh cannot revive it.
            if (view) useWorkspace.getState().update('chatViews', views.filter(entry => entry.thread !== threadId));
            reading.current = undefined;
            if (log.current) log.current.scrollTop = log.current.scrollHeight;
            revalidateMessages();
          }}>{t("Xem tin nhắn mới ↓")}</button>}
          {current.data.requestState !== 'declined' && !current.data.canAccept && !(current.data.pending && (messages.items.length || messages.loading || messages.error)) &&
            <ChatComposer pinRef={pinRef} key={threadId} threadId={threadId!} trip={trip} recheck={current.refresh}
              starter={!!messages.data && !messages.items.length && !current.data.pending && !messages.error && !messages.loading}/>}
        </>}
      </section>
      {info && !denied && current.data && <aside className="tm-inbox-person tm-stack">
        <div className="tm-room-tools"><h2>{t("Thông tin hội thoại")}</h2>
          <button type="button" className="tm-icon-button" aria-label={t('Đóng thông tin hội thoại')} onClick={()=>{
            setInfo(false);threadPane.current?.querySelector<HTMLButtonElement>('.tm-inbox-info-toggle')?.focus();
          }}><X size={18}/></button></div>
        {!mobileInfo && threadInfo}
      </aside>}
    </div>
    {mobileInfo && !denied && current.data && <Modal title={t("Thông tin hội thoại")} close={() => setMobileInfo(false)} sheet className="tm-room-sheet">
      <div className="tm-stack">{threadInfo}</div>
    </Modal>}
    {newChat && <Modal title={t("Tin nhắn mới")} close={() => setNewChat(false)} className="tm-start-chat">
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const result = await create.run(undefined);
        const dialog = form.closest('dialog');
        // The user can edit the recipient or dismiss the dialog during the request.
        if (!result || !form.isConnected || !dialog?.open || dialog.dataset.closing ||
            new FormData(form).get('recipient') !== to) return;
        setNewChat(false);
        setBox('main');
        navigate(endpoint('/inbox/' + result.id, { trip }));
        threads.refresh();
      }}>
        <label>{t("Tên người nhận")}<input name="recipient" data-initial-focus value={to} placeholder="@"
          onChange={event => setTo(event.target.value)} required autoCapitalize="off" autoComplete="off" spellCheck={false} /></label>
        {suggestions.length>0 && <div className="tm-room-suggestions">
          {suggestions.map(person=><button key={person.handle} type="button" onClick={event=>{
            setTo(person.handle);
            event.currentTarget.form?.querySelector<HTMLInputElement>('[name=recipient]')?.focus();
          }}>
            <Avatar handle={person.handle} name={person.displayName}/>
            <span><strong>{person.displayName}</strong><small>@{person.handle}</small></span>
          </button>)}
        </div>}
        <Message error={create.error} />
        <button className="tm-button tm-primary" disabled={create.pending || !handle}>{t("Mở cuộc trò chuyện")}</button>
      </form>
    </Modal>}
  </section>;
}

function DirectSafety({ handle, blocked }: {handle: string; blocked: () => void}) {
  const t = useTranslate();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const block = useMutation(() => api('/v1/profiles/' + handle + '/block', { method: 'PUT', body: {enabled:true} }));
  const [writing, setWriting] = useState(false);
  const [sent, setSent] = useState<ReportResult>();
  const [operationId] = useState(operationKey);
  const report = useMutation((reason: string) => api<ReportResult>('/v1/account/reports', {
    method: 'POST', body: { type: 'profile', targetId: handle, reason, operationId },
  }));
  return <div className="tm-actions tm-direct-safety">
    {sent ? <ReportConfirmation receipt={sent.receipt}/> :
      <button type="button" aria-expanded={writing} onClick={() => setWriting(!writing)}>{t("Báo cáo tài khoản")}</button>}
    <button type="button" className="tm-danger-action" onClick={() => setConfirm(true)}>{t("Chặn")}</button>
    {writing && !sent && <form className="tm-form" onSubmit={async event => {
      event.preventDefault();
      const reason = String(new FormData(event.currentTarget).get('reason')).trim();
      setSent(await report.run(reason));
    }}>
      <strong>@{handle}</strong>
      <p className="tm-muted">{t("Chỉ gửi tên tài khoản và lý do bạn nhập. Nội dung trò chuyện không được đính kèm.")}</p>
      <label>{t("Lý do")}<textarea name="reason" required minLength={10} maxLength={1000} rows={3} disabled={report.pending}/></label>
      <Message error={report.error}/>
      <button className="tm-button tm-primary" disabled={report.pending}>{t("Gửi báo cáo")}</button>
    </form>}
    {confirm && <ConfirmRemoval title={t("Chặn người dùng?")} label={t("Chặn")} keep={t("Hủy")} progress={t("Đang chặn…")}
      pending={block.pending} error={block.error} cancel={() => setConfirm(false)} confirm={async () => {
        if (await block.run(undefined)) { updateSocialAccess('block', handle); blocked(); navigate('/inbox', { replace: true }); }
      }}>@{handle} · {t("Người này sẽ không thể nhắn tin trực tiếp cho bạn. Bạn có thể bỏ chặn trong cài đặt.")}</ConfirmRemoval>}
  </div>;
}

function ChatEntry({ message, grouped, thread, day, showTime }: { showTime:boolean; message: ChatMessage; grouped: boolean; thread: Thread; day?: string }) {
  const t = useTranslate();
  const [details,toggleTime]=useState(false);
  const { mine, createdAt, attachment: item } = message;
  const sender = mine ? undefined : message.sender ?? (thread.kind === 'direct' ? thread.participant : undefined);
  const ambiguous = sender && thread.kind === 'trip' && thread.members.some(member =>
    member.displayName === sender.displayName && member.handle !== sender.handle);
  const date = new Date(createdAt);
  return <>
  {day && <time className="tm-chat-day" dateTime={date.toISOString()}>{day}</time>}
  <article className="tm-chat-bubble" data-time={details || showTime} data-message-id={message.id}
    title={date.toLocaleString(document.documentElement.lang)}
    onClick={event=>{
      if(!(event.target as HTMLElement).closest('button,a,input,summary') && !window.getSelection()?.toString())toggleTime(value=>!value);
    }} data-mine={mine} data-grouped={grouped} data-room={thread.kind}>
    <header className={grouped && !details ? 'sr-only' : 'tm-chat-author'}>
      {sender && thread.kind === 'trip' && (grouped
        ? <span>{sender.displayName}{ambiguous && ' @' + sender.handle}</span>
        : <Link to={'/u/' + sender.handle}>
          <Avatar handle={sender.handle} name={sender.displayName} />
          <strong>{sender.displayName}</strong>{ambiguous && <span> @{sender.handle}</span>}
        </Link>)}
      <time className={!showTime && !details?'sr-only':undefined} title={date.toLocaleString(document.documentElement.lang)} dateTime={date.toISOString()}>{date.toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' })}</time>
      {details && !mine && <ContentReport target={{type:'message',threadId:thread.id,targetId:message.id}}/>}
    </header>
    <div className="tm-chat-content">
      {message.text && <p>{message.text}</p>}
      {message.placeName && <>
        <MeetingPointLink name={message.placeName}/>
        {thread.kind === 'trip' && thread.tripId && <GroupIdeas tripId={thread.tripId} meeting={message.placeName}/>}
      </>}
      {item && (item.available ? <ChatAttachment thread={thread} item={item} rich /> :
        <span className="tm-muted"><LockKeyhole size={15} /> {t("Nội dung này hiện không khả dụng.")} {t('Nhờ người gửi kiểm tra quyền chia sẻ.')}</span>)}
    </div>
  </article></>;
}

function ChatAttachment({ item, thread, rich = false }: { thread?: Thread | null; item: Extract<NonNullable<ChatMessage['attachment']>, { available: true }>; rich?: boolean }) {
  const place = useResource<CatalogPlace>(item.type === 'place' ? '/v1/places/' + item.id : null);
  const guide = useResource<Guide>(item.type === 'guide' ? endpoint('/v1/guides/' + item.id, {version:item.version?.toString()}) : null);
  const t = useTranslate();
  const navigate = useNavigate();
  const location = useLocation();
  const post = item.type === 'post';
  const preview = post && item.previewId;
  const [adding,setAdding]=useState(false);
  const { tile, visible } = useNearTile(Boolean(preview));
  const access = useWorkspace(state => !post ? 'visible'
    : state.withdrawnPosts.includes(item.id) ? 'removed'
    : state.checkingPosts.includes(item.id) ? 'checking'
    : state.pausedPosts.includes(item.id) ? 'retry' : 'visible');
  const [denied, setDenied] = useState(false);
  const [background, setBackground] = useState(document.hidden);
  useEffect(() => {
    if (!preview) return;
    const update = () => setBackground(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [preview]);
  if (!denied && (access === 'checking' || access === 'retry')) {
    // A failed read says nothing about the next one. Preserve the slot and
    // reauthorize through the detail route before requesting any media.
    const style = 'tm-chat-attachment tm-chat-link tm-chat-preview';
    const icon = <span className={preview ? 'tm-chat-post-photo' : 'tm-attachment-icon'} style={{placeItems:'center'}}><LockKeyhole size={16} aria-hidden="true"/></span>;
    if (access === 'checking') return <span role="status" className={style}>{icon}<span>{t("Đang kiểm tra…")}</span></span>;
    return <Link className={style} to={'/posts/'+item.id}
      state={{from:location.pathname+location.search,background:location,photoId:retryPhoto(item.id, item.previewId)}}>
      {icon}<span>{t("Mở lại bài viết")}</span><ChevronRight size={17} aria-hidden="true"/>
    </Link>;
  }
  if (access === 'removed' || denied || (guide.error instanceof TripMateError && [403,404,410].includes(guide.error.status))) return <span className="tm-muted"><LockKeyhole size={15}/> {t("Nội dung này hiện không khả dụng.")} {t('Nhờ người gửi kiểm tra quyền chia sẻ.')}</span>;
  const cover = place.data?.photo ?? guide.data?.cover;
  const { Icon, label, view } = attachmentOptions[item.type];
  const media = preview ? <span className="tm-chat-post-photo">
    {visible && !background && <PrivatePhoto path={`/v1/posts/${item.id}/media/${preview}`} publicPost chatCheck={previewChecks.get(item)} alt="" onDenied={()=>setDenied(true)} />}
  </span> : cover ? <img src={cover} alt="" /> : <span className="tm-attachment-icon"><Icon size={20} /></span>;
  const title = post ? item.title.replace(/^Bài viết của /, '') : item.title;
  const summary = <><strong>{title}</strong><small>{place.data ? [place.data.destination, t(place.data.category)].filter(Boolean).join(' · ') : preview ? t("Ảnh bài viết") : t(label, 1)}{item.version && " · V" + item.version}</small></>;
  const target = post ? postLink(navigate, location, item.id, item.previewId) : {
    to: item.href, state: item.type === 'place' || item.type === 'guide'
      ? { fromChat: true, groupTrip: thread?.kind === 'trip' ? thread.tripId ?? null : undefined }
      : item.type === 'trip' ? { tripOrigin: 'chat' } : undefined,
  };
  const link = <Link ref={tile} {...target} className="tm-chat-attachment tm-chat-link tm-chat-preview"
    data-component="chat-attachment" data-kind={item.type}>
    {media}<span><span className="sr-only">{t(view)} </span>{summary}</span><ChevronRight size={17} aria-hidden="true" />
  </Link>;
  return rich && item.type !== 'trip' ? <>
    <div className="tm-chat-saveable">
      {link}<SaveButton kind={item.type} id={item.id} compact />
    </div>
    {item.type==='place' && place.data && !place.error && !background && <div className="tm-chat-plan">
      <button type="button" className="tm-inline-action" aria-haspopup="dialog" onClick={()=>setAdding(true)}><CalendarPlus size={17} aria-hidden/>{t('Thêm vào lịch')}</button>
      {adding && <AddPlaceToTrip place={place.data} close={()=>setAdding(false)}/>}
    </div>}
    {item.type === 'place' && thread?.kind === 'trip' && thread.tripId &&
      <GroupIdeas tripId={thread.tripId} venueId={item.id} meeting={[title, place.data?.destination].filter(Boolean).join(' · ')} />}
  </> : link;
}


function MuteConversation({ threadId }: { threadId: string }) {
  const t = useTranslate();
  const uid = useSession(state => state.user?.uid ?? '');
  const key = muteKey(uid, threadId);
  const [muted, setMuted] = useState(() => isMuted(key));
  return <label className="tm-mute-option"><span>{t("Tắt thông báo")}</span>
    <input type="checkbox" role="switch" checked={muted} onChange={event => {
      setMute(key, event.target.checked);
      setMuted(event.target.checked);
    }} />
  </label>;
}

function GroupMembers({ thread, refresh, onLeft }: { onLeft: () => void; thread: Extract<Thread, { kind: 'trip' }>; refresh: () => void }) {
  const t = useTranslate();
  const [handle, setHandle] = useState('');
  const [adding, setAdding] = useState<{version?:string}>();
  const [removing, setRemoving] = useState<{ handle: string; version?: string }>();
  const removeMember = removing?.handle;
  const write = useMutation(async ({ target, enabled }: { target: string; enabled: boolean }) => api(
    `/v1/inbox/${thread.id}/members/${encodeURIComponent(target.trim())}`, { method: 'PUT', body: { enabled, grantVersion: enabled ? adding?.version : removing?.version } },
  ), removing ?? adding);
  const stale = write.error instanceof TripMateError && write.error.status === 409;
  return <>
    <h3>{t("Thành viên chat")}</h3>
    <p className="tm-muted">{t("Nhóm chat và bài viết nhóm dùng chung danh sách này. Quyền mở chuyến đi được cấp riêng.")}</p>
    {thread.members.map((person, index) => <div className="tm-actions" key={person.handle}>
      <Link to={`/u/${person.handle}`} className="tm-inbox-member"><Avatar handle={person.handle} name={person.displayName} />
        <span><strong>{person.displayName}</strong><small>@{person.handle}</small></span>
      </Link>
      {thread.canManage && index > 0 && <ActionMenu label={t('Quản lý')+' ' + person.handle} trigger={<Ellipsis size={17} />}>
        <button type="button" className="tm-danger-action" disabled={write.pending}
          onClick={() => setRemoving({ handle: person.handle, version: thread.grantVersion })}>{t("Xóa khỏi nhóm chat")}</button></ActionMenu>}
    </div>)}
    {!thread.canManage && thread.grantVersion && <LeaveMembership type="chat" title={thread.title} id={thread.id}
      version={thread.grantVersion} recheck={refresh} onLeft={onLeft} />}
    {thread.canManage && removeMember && thread.members.slice(1).some(person => person.handle === removeMember) &&
      <ConfirmRemoval title={t("Xóa khỏi nhóm chat?")} pending={write.pending} error={write.error}
        label={stale ? 'Kiểm tra lại' : 'Xác nhận xóa'} cancel={() => { setRemoving(undefined); if (stale) refresh(); }} confirm={async () => {
          if (stale) { setRemoving(undefined); refresh(); return; }
          if (await write.run({ target: removeMember, enabled: false })) { setRemoving(undefined); refresh(); }
        }}>@{removeMember} {t("sẽ mất quyền vào nhóm chat. Quyền truy cập chuyến đi không thay đổi.")}</ConfirmRemoval>}
    {thread.canManage && <button type="button" className="tm-button" onClick={() => setAdding({version:thread.grantVersion})}><Plus size={17} />{t("Thêm thành viên")}</button>}
    {adding && <Modal title={t("Thêm thành viên vào nhóm chat")} close={() => setAdding(undefined)} sheet>
      <form className="tm-form" onSubmit={async event => {
      event.preventDefault();
      if (stale){setAdding(undefined);refresh();return;}
      if (await write.run({ target: handle, enabled: true })) { setHandle(''); setAdding(undefined); refresh(); }
    }}>
      <label>{t("Tên người dùng")}<input value={handle} onChange={event => setHandle(event.target.value)} autoCapitalize="off" maxLength={30} required /></label>
      <p className="tm-muted">{t("Quyền vào nhóm chat và quyền mở chuyến đi được cấp riêng.")}</p>
      <button className="tm-button" disabled={write.pending || !handle.trim()}>{t(stale?"Kiểm tra lại":"Thêm vào nhóm chat")}</button>
      <Message error={write.error} />
      </form>
    </Modal>}
    {!adding && !removing && <Message error={write.error} />}
  </>;
}
