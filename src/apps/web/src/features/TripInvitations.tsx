import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Check, ChevronRight, Clock3, MapPin, Users, PencilLine, Eye, MessageCircle, RefreshCw, Send, UserPlus, AtSign, X, CircleAlert } from 'lucide-react';
import type { z } from 'zod';
import { handle as profileHandle, type profileView } from '@tripmate/api-contract/social';
import type { inboxShortcut, pendingInvite, tripMember } from '@tripmate/api-contract/connection';
import { Avatar } from '@/components/tripmate/Avatar';
import { ConfirmRemoval, Message, Modal, More } from '@/components/tripmate/Controls';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { api, operationKey, TripMateError, useCatalog, useMutation, usePaged, useResource } from '@/lib/api';
import { useTranslate } from '@/lib/language';
import { usePageHidden } from '@/lib/pageVisibility';
import { tripPhoto, useTrip } from './Trips';
import type { TripEntry } from './journey';
import { useTripDenial } from './useTripDenial';

type Pending = z.infer<typeof pendingInvite>;
type Member = z.infer<typeof tripMember>;
type Dates = { destination?: string; startDate?: string | null; endDate?: string | null };
const options = [
  ['COMPANION', 'Bạn đồng hành'],
  ['EDITOR', 'Chỉnh sửa'],
  ['VIEWER', 'Chỉ xem'],
] as const;
export const permissions = {
  COMPANION: 'Xem lịch trình, đề xuất địa điểm và ghi chi phí.',
  EDITOR: 'Có thể thêm, sửa và xóa hoạt động trong lịch trình chung.',
  VIEWER: 'Chỉ xem lịch trình. Không xem được thành viên hay chi phí nhóm.',
};

function itinerary({destination, startDate, endDate}: Dates, title?: string) {
  if (title === destination) destination = undefined;
  if (!startDate) return destination;
  const format = new Intl.DateTimeFormat(document.documentElement.lang, {day:'2-digit', month:'2-digit', year:'numeric', timeZone:'UTC'});
  return [destination, format.formatRange(new Date(startDate), new Date(endDate || startDate))].filter(Boolean).join(' · ');
}

export function InviteCover({trip, title, children}: {trip: Dates; title?: string; children?: ReactNode}) {
  const places = useCatalog<CatalogPlace>(!!trip.destination);
  const photo = tripPhoto(places.data?.items ?? [], trip.destination ?? '')?.photo;
  const route = itinerary(trip,title);
  return <div className="tm-invite-cover">
    {photo && <img alt="" src={photo} />}
    <svg aria-hidden="true" viewBox="0 0 174 72">
      <path d="M3 68C40 69 95 8 78 8S58 64 145 22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 5" strokeLinecap="round" />
      <Send x="141" y="1" width="26" height="26" />
    </svg>
    {title && <h2>{title}</h2>}
    {route && <span><MapPin size={15}/>{route}</span>}
    {children}
  </div>;
}

export function ChooseInviteTrip({handle, close}: {handle: string; close: () => void}) {
  const t = useTranslate();
  const trips = usePaged<TripEntry>('/v1/trips');
  const choices = trips.items.flatMap(item => item.available && item.role === 'OWNER' && item.trip.state === 'OPEN' ? [item.trip] : []);
  return <Modal sheet title={t("Mời vào chuyến đi")} close={close}>
    <p className="tm-muted">{t("Chọn chuyến bạn làm trưởng chuyến để mời @")}{handle}</p>
    <Message loading={trips.loading} error={trips.error ?? trips.more.error} retry={trips.refresh} />
    {choices.map(trip => <Link className="tm-choose-trip" key={trip.id} to={'/trips/' + trip.id + '/members'} state={{inviteHandle:handle}} onClick={close}>
      <span><strong>{trip.title}</strong><small>{itinerary(trip,trip.title) || t('Chưa chốt ngày')}</small></span><ChevronRight size={18}/>
    </Link>)}
    <More cursor={trips.cursor} pending={trips.more.pending} onMore={() => void trips.more.run(undefined)} />
    {trips.data && !choices.length && !trips.cursor && <div className="tm-stack">
      <p>{t("Bạn chưa có chuyến đang mở để mời.")}</p><Link className="tm-button" to="/trips/new">{t("Tạo chuyến đi")}</Link>
    </div>}
  </Modal>;
}

export function TripInvitations({members, refreshMembers}: {members: Member[]; refreshMembers: () => void}) {
  const t = useTranslate();
  const { data, recheck } = useTrip();
  const location = useLocation();
  const navigate = useNavigate();
  const requested = location.state?.inviteHandle;
  const hidden = usePageHidden();
  const [opened, setOpened] = useState(false);
  // Consume the profile or share shortcut on dismissal or successful send.
  // A late response may not replace a different history entry.
  const fromLink = typeof requested === 'string';
  function closePicker() {
    setOpened(false);
    if (fromLink && window.history.state?.key === location.key) {
      navigate(location, {replace:true, preventScrollReset:true, state:{...location.state, inviteHandle:undefined}});
    }
  }
  const [feedback, setFeedback] = useState('');
  const [cancel, setCancel] = useState<Pending | null>(null);
  const pending = usePaged<Pending>(hidden ? null : '/v1/trips/' + data.trip.id + '/pending-invites');
  const deadline = Math.min(...pending.items.map(item => item.expiresAt));
  const reload = pending.refresh;
  useEffect(() => {
    // Revalidate once when the first invitation expires, without polling.
    const delay = deadline - Date.now();
    if (!Number.isFinite(delay) || delay <= 0) return;
    const timer = window.setTimeout(reload, delay + 100);
    return () => window.clearTimeout(timer);
  }, [deadline, reload]);
  const revoke = useMutation(async (id: string) => api<{ok:true}>('/v1/invites/' + id + '/cancel', {method:'POST'}), cancel ?? undefined);
  useTripDenial(recheck, pending.error ?? pending.more.error, pending.loading);
  useTripDenial(recheck, revoke.error);
  function refresh() {
    pending.refresh();
    refreshMembers();
  }
  const noPending = pending.data && !pending.cursor && !pending.items.length;
  return <section className="tm-host-invitations">
    <button type="button" className="tm-invite-launch" aria-label={t("Mời bạn đồng hành")} aria-describedby="invite-route" onClick={() => {setOpened(true); setFeedback('');}}>
      {members.length > 0 && <span className="tm-travel-party" aria-hidden="true">
        {members.slice(0, 4).map(member => <Avatar key={member.uid} name={member.name} handle={member.handle ?? ''}/>)}
      </span>}
      <span><strong>{t("Mời bạn đồng hành")}</strong><small id="invite-route">{itinerary(data.trip, data.trip.title) || t("Chưa chốt ngày")}</small></span>
      <UserPlus size={20} aria-hidden="true"/>
    </button>
    {feedback && <p className="tm-invite-result" role="status"><Check size={18}/>{feedback}</p>}
    <div className="tm-invite-queue">
      {noPending ? <p className="tm-muted">{t("Không có lời mời đang chờ.")}</p> :
        <h2>{t("Đang chờ phản hồi")}{!pending.cursor && pending.items.length > 0 && ' · ' + pending.items.length}</h2>}
      <button className="tm-icon-button" type="button" aria-label={t("Làm mới danh sách")} disabled={pending.loading} onClick={() => {setFeedback(''); refresh();}}><RefreshCw size={16}/></button>
    </div>
    <Message loading={pending.loading} error={pending.error ?? pending.more.error} retry={refresh} />
    {[...pending.items].sort((a,b) => b.expiresAt - a.expiresAt).map(item => <div className="tm-member" key={item.id}>
      <Avatar handle={item.recipient.handle} name={item.recipient.displayName}/>
      <div><strong>{item.recipient.displayName}</strong> <small>@{item.recipient.handle}</small>
        <p className="tm-muted">{t(options.find(([role]) => role === item.role)![1])} · {t("Đến")} {new Date(item.expiresAt).toLocaleString(document.documentElement.lang, {day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})}</p>
      </div>
      <button type="button" className="tm-inline-action" aria-label={t("Thu hồi lời mời") + ' @' + item.recipient.handle} onClick={() => setCancel(item)}>{t("Thu hồi")}</button>
    </div>)}
    <More cursor={pending.cursor} pending={pending.more.pending} onMore={() => void pending.more.run(undefined)} />
    {cancel && !hidden && <ConfirmRemoval sheet title={t("Thu hồi lời mời?")} keep={t("Hủy")} label={t("Xác nhận thu hồi")} progress={t("Đang xử lý…")}
      pending={revoke.pending} error={revoke.error} cancel={() => {setCancel(null); if (revoke.error) refresh();}} confirm={async () => {
        if (await revoke.run(cancel.id)) {
          setFeedback(t("Đã thu hồi lời mời đến @") + cancel.recipient.handle);
          setCancel(null);
          refresh();
        }
      }}>@{cancel.recipient.handle} {t("sẽ không thể dùng lời mời này để tham gia.")}</ConfirmRemoval>}
    {(opened || fromLink) && <InviteForm initial={fromLink ? requested : ''} members={members} pending={pending.items} close={closePicker} sent={handle => {
      closePicker();
      setFeedback(t("Đã gửi lời mời đến @") + handle);
      pending.refresh();
    }}/>}
  </section>;
}

async function recentPeople(path: string, signal: AbortSignal) {
  const preview = await api<z.infer<typeof inboxShortcut>>(path, {signal, inboxPreview:true});
  // Older servers may send threads instead of the compact list of authors.
  return preview.items.filter(person => !!person.handle && !!person.displayName);
}

function recipientValue(raw: string) {
  const trimmed = raw.trim();
  const value = /^heytripmate\.me\//i.test(trimmed) ? 'https://' + trimmed : trimmed;
  if (!/^https?:\/\//i.test(value)) return raw.replace(/^@/, '');
  try {
    const url = new URL(value);
    const trusted = url.origin === window.location.origin || url.origin === 'https://heytripmate.me';
    const match = /^\/u\/([^/]+)\/?$/.exec(url.pathname);
    if (trusted && !url.username && !url.password && match) {
      return profileHandle.safeParse(match[1]).data ?? raw;
    }
  } catch {
    // Let an incomplete URL stay editable. Never fetch it.
  }
  return raw;
}

function InviteForm({initial, members, pending, sent, close}: {
  initial: string; members: Member[]; pending: Pending[]; sent: (handle:string) => void; close: () => void;
}) {
  const t = useTranslate();
  const { data, recheck } = useTrip();
  const hidden = usePageHidden();
  const [value, setValue] = useState(initial);
  const contacts = useResource(hidden ? null : '/v1/inbox', recentPeople);
  const query = value.trim().toLowerCase();
  const suggested = contacts.data?.filter(person =>
    (!query || person.handle.startsWith(query) || person.displayName.toLowerCase().includes(query)) &&
    !members.some(member => member.handle === person.handle) &&
    !pending.some(item => item.recipient.handle === person.handle)
  );
  const [role, setRole] = useState<Pending['role']>('COMPANION');
  const [note, setNote] = useState('');
  const [intent, setIntent] = useState(() => ({operationId:operationKey()}));
  const reset = () => setIntent({operationId:operationKey()});
  const handle = profileHandle.safeParse(value.trim().replace(/^@/, '')).data;
  const duplicate = handle && (members.some(person => person.handle === handle) ? t("Người này đã tham gia chuyến đi.") :
    pending.some(item => item.recipient.handle === handle) ? t("Đã có lời mời đang chờ. Hãy thu hồi trước khi đổi vai trò.") : '');
  const [lookup, setLookup] = useState(initial);
  useEffect(() => {
    const timer = window.setTimeout(() => setLookup(handle ?? ''), 350);
    return () => window.clearTimeout(timer);
  }, [handle]);
  const profile = useResource<z.infer<typeof profileView>>(!hidden && handle && !duplicate && lookup === handle ? '/v1/profiles/' + handle : null);
  const create = useMutation(async (recipient: string) => api<{id:string}>('/v1/trips/' + data.trip.id + '/invites', {
    method:'POST', body:{...intent, handle:recipient, role, ...(note.trim() && {note:note.trim()})},
  }), intent);
  const unknown = (error?: Error) => error instanceof TripMateError && error.status === 404;
  useTripDenial(recheck, unknown(create.error) ? undefined : create.error);
  const person = profile.data;
  const art = useCatalog<CatalogPlace>(!!data.trip.destination);
  const stamp = tripPhoto(art.data?.items ?? [], data.trip.destination)?.photo;
  const unavailable = unknown(profile.error) || unknown(create.error) || person?.groupId;
  const ready = handle && !duplicate && !unavailable && person?.handle === handle;
  const RoleIcon = {COMPANION:Users, EDITOR:PencilLine, VIEWER:Eye}[role];
  const groupOnly = person?.groupId && person.handle===handle;
  return <Modal sheet title={t("Mời bạn đồng hành")} className="tm-invite-sheet" busy={create.pending} close={close}>
    <form className="tm-form tm-invite-form" onSubmit={async event => {
      event.preventDefault();
      if (ready && handle && await create.run(handle)) sent(handle);
    }}>
      <div className="tm-invitation-art">
        <div className="tm-postage" aria-hidden="true">
          <div>{stamp && <img alt="" src={stamp} onError={event=>event.currentTarget.hidden=true}/>}</div>
          <svg viewBox="0 0 65 36" fill="none" stroke="currentColor" strokeWidth="1.3">
            <circle cx="18" cy="18" r="16"/><circle cx="18" cy="18" r="13"/>
            <Send x="11" y="11" width="14" height="14"/>
            {[11,16,21,26].map(y=><path key={y} d={'M33 '+y+'q8 -4 16 0t15 0'}/>)}
          </svg>
        </div>
        <div className="tm-postcard-title">
          <strong data-long={data.trip.title.length>45}>{data.trip.title}</strong>
          <small>{(data.trip.startDate ? itinerary({...data.trip, destination:undefined}) : itinerary(data.trip, data.trip.title)) || t('Chưa chốt ngày')}</small>
        </div>
      </div>
      <div className="tm-invite-recipient" data-verified={!!ready}
        data-long={!!ready && !!person && person.displayName.length + person.handle.length > 19}>
        {ready && person && <div id="invite-person" className="tm-invite-match" aria-live="polite">
          <Avatar name={person.displayName} handle={person.handle}/><strong>{person.displayName}</strong><Check size={15} aria-hidden="true"/>
        </div>}
        <label><span className="sr-only">{t("Tên người dùng")}</span><AtSign aria-hidden="true" size={ready ? 14 : 18}/>
          <input aria-describedby={ready ? 'invite-person' : 'invite-lookup'} onBlur={()=>{if (ready && handle) setValue(handle);}} aria-invalid={!!(duplicate || unavailable || (value.trim() && !handle))} placeholder={t("Tên hoặc link hồ sơ TripMate")} value={value} autoCapitalize="off" autoComplete="off"
            spellCheck={false} disabled={create.pending} required onChange={event => {reset();setValue(recipientValue(event.target.value));}}/>
        </label>
        {value && <button type="button" className="tm-icon-button" aria-label={t("Xóa người nhận")} disabled={create.pending}
          onClick={event=>{event.currentTarget.parentElement?.querySelector('input')?.focus();reset();setValue('');}}><X size={16}/></button>}
      </div>
      {!ready && !duplicate && !!suggested?.length && <div className="tm-invite-people" role="group" aria-label={t("Từ tin nhắn")}>
        {suggested.map(person=><button key={person.handle} type="button" disabled={create.pending} aria-label={person.displayName+' @'+person.handle}
          onClick={()=>{reset();setLookup(person.handle);setValue(person.handle);}}>
          <Avatar handle={person.handle} name={person.displayName}/><span>{person.displayName}</span>
        </button>)}
      </div>}
      <div id="invite-lookup" aria-live="polite" className="tm-invite-match">
        {duplicate ? <p role="alert">{duplicate}</p> : unavailable ? <p role="alert"><CircleAlert size={17} aria-hidden="true"/>{groupOnly
          ? t("Hồ sơ này chỉ dùng trong nhóm. Hãy chọn tài khoản khác.")
          : t("Không thể mời tài khoản này. Kiểm tra lại tên người dùng.")}</p> :
          !handle && /^https?:\/\//i.test(value.trim()) ? <p role="alert">{t('Hãy dán link hồ sơ TripMate dạng heytripmate.me/u/tên hoặc nhập tên người dùng.')}</p> :
          !handle && value.trim() ? <p>{t("Dùng 3–30 ký tự a–z, số, gạch dưới hoặc gạch ngang. Bắt đầu và kết thúc bằng chữ hoặc số.")}</p> :
          ready ? null :
          <Message error={profile.error} loading={profile.loading} retry={profile.refresh}/>}
      </div>
      <div role="group" aria-label={t("Vai trò")} className="tm-invite-roles" data-role={role}>
        <span aria-hidden="true"/>
        {options.map(([id, label]) => <button type="button" key={id} aria-pressed={role === id} disabled={create.pending} onClick={() => {
          if (role !== id) {reset(); setRole(id);}
        }}>{t(label)}</button>)}
      </div>
      <p className="tm-muted tm-role-copy" aria-live="polite"><RoleIcon size={17} aria-hidden="true"/><span key={role}>{t(permissions[role])}</span></p>
      <label className="tm-invite-letter"><MessageCircle size={17} aria-hidden="true"/>
        <textarea rows={1} maxLength={160} aria-label={t("Lời nhắn (tùy chọn)")} placeholder={t("Lời nhắn (tùy chọn)")} disabled={create.pending} value={note} onChange={event => {reset(); setNote(event.target.value);}}/>
        <small>{note.length}/160</small>
      </label>
      <small className="tm-muted"><Clock3 size={15}/>{t("Hiệu lực 48 giờ. Không tự thêm vào nhóm chat.")}</small>
      {!unknown(create.error) && <Message error={create.error}/>}
      <button type="submit" className="tm-button tm-primary" disabled={!ready || create.pending}><Send aria-hidden="true" size={17}/>{create.pending ? t("Đang gửi…") : t("Gửi lời mời")}</button>
    </form>
  </Modal>;
}
