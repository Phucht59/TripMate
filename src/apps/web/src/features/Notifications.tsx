import { usePanelMotion } from '@/components/tripmate/useNavigationMotion';
import { useSelectionSlide } from '@/components/tripmate/useSelectionSlide';
import { AtSign, Bell, BookOpen, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ListFilter, MessageCircle, Send, UserPlus } from 'lucide-react';
import { useLanguage, useTranslate } from '@/lib/language';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { z } from 'zod';
import type { notification } from '@tripmate/api-contract/connection';
import { More, Empty, Message } from '@/components/tripmate/Controls';
import { TripMateError, api, endpoint, useMutation, usePaged } from '@/lib/api';
import { useDesktop } from '@/lib/useDesktop';
import { useSession } from '@/lib/session';
import { useDisconnected, usePageVisibility } from '@/lib/pageVisibility';
import { readNotice, useReadSignal } from '@/lib/noticeRead';
import { postLink } from '@/lib/postOpen';
import { closeNotices } from '@/lib/noticeReturn';
import { muteKey, isMuted } from '@/lib/muteKey';
import { useTripClock } from './useTripClock';
import { orderNotices,quietNow } from '@/lib/noticePriority';
import { companionEnabled } from '@/lib/companion';
import './noticePriority.css';
import { useTaskNotices } from '@/lib/useTaskNotices';

type Notice = z.infer<typeof notification>;

// Back restores one visit, not another visit with the same filters. Only
// remember geometry and row IDs, never a notification, link or old cursor.
type Position = { id:string; nextId?:string; previousId?:string; offset:number; depth:number; atEnd:boolean; focus:boolean };
const positions = new Map<string,Position>();
useSession.subscribe((state, prior) => {
  if (state.generation !== prior.generation) positions.clear();
});

const noticeIcons = {comment:MessageCircle, schedule:CalendarDays, mention:AtSign, message:Send, invite:UserPlus, guide:BookOpen};
const categories = { comment: 'Bình luận', schedule: 'Lịch trình', mention: 'Nhắc đến bạn', message: 'Tin nhắn', invite: 'Lời mời', guide: 'Cẩm nang' } as const;

// Translate only server-generated templates. Names and titles are user content.
function noticeLabel(item: Notice, english: boolean) {
  if(item.href && !english && item.type==='schedule' && (item.taskId || item.schedule?.date)){
    return item.label.replace(/ · (\d{4})-(\d{2})-(\d{2})(?= · \d\d:\d\d$|$)/,' · $3/$2/$1');
  }
  if (item.type==='schedule' && item.label==='Hoạt động này không còn trong lịch trình.')
    return english ? 'This activity is no longer on the itinerary.' : item.label;
  if (item.type==='schedule' && item.href && english)
    return item.label.replace(/^Đề nghị bàn giao · /,'Handoff request · ').replace(/^Việc nhóm · /,'Task · ').replace(/^Nhóm đã chốt lịch · /,'Group decision · ').replace(/^Lịch đã đổi · /,'Schedule changed · ').replace(/ · Ngày (\d+)(?= · \d\d:\d\d$|$)/,' · Day $1');
  if (item.type === 'invite' && !item.href)
    return english ? 'This invitation has expired or is no longer available.' : 'Lời mời đã hết hạn hoặc không còn khả dụng.';
  if (!item.href) return english ? 'This content is unavailable.' : 'Nội dung này hiện không khả dụng.';
  const { type, label } = item;
  if (type === 'guide') {
    const copies=/^(\d+) lượt tạo chuyến · Bản (\d+) · ([\s\S]+)$/.exec(label);
    if(copies)return english
      ? copies[1]+' '+(copies[1]==='1'?'trip':'trips')+' created · Version '+copies[2]+' · '+copies[3]
      : label;
    const count = /^(\d+) người vừa dùng Living Guide của bạn\.$/.exec(label)?.[1];
    if (count) return english
      ? `${count} ${count === '1' ? 'trip' : 'trips'} created from your guide.`
      : `${count} lượt tạo chuyến từ cẩm nang của bạn.`;
  }
  if (!english) return label;
  if(type==='message' && label==='Tin nhắn nhóm')return 'Group message';
  if(type==='message' && label==='Tin nhắn riêng')return 'Direct message';
  if (type === 'message' && label === 'Bạn có tin nhắn mới.') return 'You have a new message.';
  if (type === 'invite' && item.href.startsWith('/trips/')) return label.replace(/^Đã tham gia · /,'Joined · ');
  const prefix = 'Bạn được mời vào chuyến ';
  if (type === 'invite' && label.startsWith(prefix)) return 'You’re invited to join ' + label.slice(prefix.length);
  if (type === 'comment') return label.replace(/ đã bình luận về bài viết của bạn\.$/, ' commented on your post.');
  const suffix = ' đã nhắc đến bạn trong bài viết.';
  if (type === 'mention' && label.endsWith(suffix)) {
    const author = label.slice(0, -suffix.length);
    return (author === 'Một người bạn' ? 'A friend' : author) + ' mentioned you in a post.';
  }
  return label;
}
function noticeTime(english:boolean,today:string) {
  const locale=english?'en':'vi-VN';
  const time=new Intl.DateTimeFormat(locale,{timeStyle:'short'});
  const date=new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short'});
  const day=new Date();
  day.setDate(day.getDate()-1);
  const yesterday=day.toDateString();
  return (at:number)=>{
    const when=new Date(at).toDateString();
    if(when===today) return time.format(at);
    if(when===yesterday) return (english?'Yesterday':'Hôm qua')+' '+time.format(at);
    return date.format(at);
  };
}

export function NotificationsPage() {
  const t = useTranslate();
  const navigate = useNavigate();
  const { state, key } = useLocation();
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'all' ? 'all' : 'unread';
  const type = params.get('type') ?? '';
  const filter = Object.hasOwn(categories, type) ? type : 'all';
  const desktop = useDesktop();
  const filters=useRef<HTMLSelectElement>(null);
  const change = (key: string, value: string) => {
    setChanged(undefined);
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true, state });
  };
  const uid=useSession(state=>state.user?.uid ?? '');
  const tasks=useTaskNotices();
  const muteTasks=!tasks.enabled;
  const generation = useSession(state => state.generation);
  const visit = JSON.stringify([generation,key,mode,filter]);
  const [bookmark, setBookmark] = useState(() => ({ visit, position: positions.get(visit) }));
  if (bookmark.visit !== visit) setBookmark({ visit, position: positions.get(visit) });
  const resume = bookmark.visit === visit ? bookmark.position : undefined;
  const [hidden, setHidden] = useState(() => document.hidden);
  const disconnected=useDisconnected();
  const notices = usePaged<Notice>(hidden || disconnected ? null : endpoint('/v1/notifications', { mode }),false,resume?.depth,undefined,resume);
  // Category filters reuse the loaded list. A refused invitation must
  // stay redacted until that list is fetched again, even across filters.
  const [retired, setRetired] = useState<string[]>([]);
  if (!notices.data && retired.length) setRetired([]);
  const [changed, setChanged] = useState<string>();
  const [confirmation, setConfirmation] = useState<{visit:string; sequence:number}>();
  const refresh = (changedId?: string, read = false) => {
    setConfirmation(previous => read ? {visit, sequence:(previous?.sequence ?? 0)+1} : undefined);
    setChanged(changedId);
    setBookmark({ visit, position: positions.get(visit) });
    notices.refresh();
  };
  useReadSignal(({ id, version }) => {
    if (notices.items.some(item => item.id === id && item.version === version && !item.read)) notices.refresh();
  });
  const visible = notices.items.filter(item => {
    if (muteTasks && item.type==='schedule' && item.href?.endsWith('/planner?tasks=1')) return false;
    if (item.type === 'message' && item.href?.startsWith('/inbox/') && isMuted(muteKey(uid, item.href.slice(7)))) return false;
    return true;
  });
  const clock=useTripClock();
  const quiet=companionEnabled && tasks.quiet && quietNow(clock,tasks.start,tasks.end);
  const wasQuiet=useRef(quiet);
  // Revalidate the current list before showing anything deferred. An
  // assignment might have been completed or revoked while the page was open.
  const refreshNotices=notices.refresh;
  useLayoutEffect(()=>{
    const ended=wasQuiet.current && !quiet;
    wasQuiet.current=quiet;
    if(ended)refreshNotices();
  },[refreshNotices,quiet]);
  const english=useLanguage(store=>store.language==='en');
  const localDay=new Date().toDateString();
  const stamp=useMemo(()=>noticeTime(english,localDay),[english,localDay]);
  const ordered=orderNotices(visible.filter(item => filter === 'all' || filter === item.type)
    .map(item=>retired.includes(JSON.stringify([generation,item.id,item.version]))?{...item,href:null}:item),clock,tasks.time,
    companionEnabled?{quiet,history:mode==='all'}:undefined);
  const rows=ordered.map(row=>row.item);
  const { cursor, more, depth } = notices;
  useEffect(() => {
    if (!rows.length && cursor && depth < 3 && !more.pending && !more.error) void more.run(undefined);
  }, [rows.length, cursor, depth, more]);
  const list = useRef<HTMLDivElement>(null);
  const restored = useRef<Position | undefined>(undefined);
  function remember(index:number, row:HTMLElement, focus = true) {
    const panel = row.closest('.tm-dialog-body');
    const offset = row.getBoundingClientRect().top - (panel?.getBoundingClientRect().top ?? 0);
    positions.delete(visit);
    positions.set(visit,{id:rows[index].id,nextId:rows[index+1]?.id,previousId:rows[index-1]?.id,offset,depth,atEnd:!cursor,focus});
    if (positions.size > 16) positions.delete(positions.keys().next().value!);
  }
  usePageVisibility(suspended => {
    setHidden(suspended);
    if (suspended) setChanged(undefined);
    if (!suspended || !list.current) return;
    // Save geometry before the private rows are removed. The active link
    // may have scrolled out of view while the reader used the wheel.
    const panel = list.current.closest('.tm-dialog-body')?.getBoundingClientRect();
    const top = panel?.top ?? 0;
    const bottom = panel?.bottom ?? window.innerHeight;
    const candidates = Array.from(list.current.children, (node,index) => ({
      row: node as HTMLElement, index, rect: node.getBoundingClientRect(),
    })).filter(({rect}) => rect.bottom > top && rect.top < bottom);
    const focused = candidates.find(({row}) => row.contains(document.activeElement));
    const anchor = focused ?? candidates.find(({rect}) => rect.top >= top) ?? candidates[0];
    if (anchor) remember(anchor.index, anchor.row, !!focused);
    else positions.delete(visit);
    setBookmark({ visit, position: positions.get(visit) });
  });
  useLayoutEffect(()=>{
    if (!resume || restored.current === resume) return;
    if (notices.data && !rows.length && !cursor) {
      restored.current = resume;
      if (resume.focus) filters.current?.focus();
      return;
    }
    if (!list.current) return;
    // In Unread, opening the notice removes it. Prefer the next visible
    // row, then its predecessor if the removed row was the last one.
    const index = [resume.id,resume.nextId,resume.previousId]
      .map(id=>rows.findIndex(row=>row.id===id)).find(i=>i>=0);
    if (index===undefined) return;
    const row = list.current.children[index] as HTMLElement;
    const panel = row.closest('.tm-dialog-body');
    const top = row.getBoundingClientRect().top - (panel?.getBoundingClientRect().top ?? 0);
    (panel ?? window).scrollBy({top:top-resume.offset,behavior:'instant'});
    // A redacted row may have only a mark-read button. Repeated Enter
    // must never mark another notice or accept its invitation.
    if (resume.focus) (row.querySelector<HTMLElement>('a') ?? row).focus({preventScroll:true});
    restored.current=resume;
  },[resume, rows, notices.data, cursor]);
  const picker=<label className="tm-notice-picker" data-active={filter!=='all'}>
    {desktop ? <span>{t('Nhóm thông báo')}</span> : <span aria-hidden="true">
      <ListFilter size={17}/><span>{filter==='all'?t('Mọi loại'):t(categories[filter as Notice['type']])}</span><ChevronDown size={14}/>
    </span>}
    <select ref={filters} className="tm-notice-filters" aria-label={t('Nhóm thông báo')} value={filter} onChange={e=>change('type',e.target.value)}>
      <option value="all">{t('Mọi loại')}</option>
      {Object.entries(categories).map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}
    </select>
  </label>;
  const modes = useRef<HTMLDivElement>(null);
  useSelectionSlide(modes, mode);
  usePanelMotion(list, mode + ':' + filter, 'notices');
  const tasksInHistory=companionEnabled && mode==='unread' && !rows.length &&
    visible.some(item=>item.taskId && (filter==='all'||item.type===filter));
  const content = <div className="tm-notice-list tm-stack">
    <div className="tm-actions tm-page-with-actions">
      <div ref={modes} className="tm-segments tm-theme-options tm-notice-mode" role="group" aria-label={t("Trạng thái thông báo")}>
        <button type="button" aria-pressed={mode === 'unread'} onClick={() => change('mode','unread')}>{t("Chưa đọc")}
          {mode === 'unread' && notices.data && rows.length > 0 && <span> ({rows.length}{notices.cursor ? '+' : ''})</span>}
        </button>
        <button type="button" aria-pressed={mode === 'all'} onClick={() => change('mode','all')}>{t("Tất cả")}</button>
      </div>
    </div>
    {desktop && picker}
    {(filter==='schedule' || (filter==='all' && muteTasks)) &&
      <label className="tm-check tm-task-notices">
        <input type="checkbox" checked={!muteTasks} onChange={event=>{
          tasks.change(event.target.checked);
        }}/>
        {t('Hiện nhắc việc nhóm trên thiết bị này')}
      </label>}
    <div className="sr-only" role="status" aria-atomic="true">
      {confirmation?.visit === visit && <span key={confirmation.sequence}>{t('Đã đánh dấu thông báo là đã đọc.')}</span>}
    </div>
    {disconnected && <p role="status">{t('Mất kết nối')}</p>}
    <Message loading={notices.loading} error={notices.error} retry={notices.refresh} />
    {!disconnected && notices.data && !notices.loading && !notices.error && !more.error && !cursor && !rows.length &&
      (tasksInHistory ? <div className="tm-resting-notices">
        <div role="status">
          {quiet ? <svg aria-hidden="true" width="46" height="46" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            <path d="M26 6A17 17 0 1 0 42 29 17 17 0 0 1 26 6Z" fill="currentColor" fillOpacity=".12" strokeWidth="1.8"/>
            <path d="m34 9 1.4 4.6L40 15l-4.6 1.4L34 21l-1.4-4.6L28 15l4.6-1.4L34 9Z" fill="currentColor"/>
            <path d="M14 39h18M19 43h8" strokeWidth="1.6"/>
          </svg> : <CalendarDays aria-hidden="true" size={28}/>}
          <strong>{t(quiet?'Giờ yên lặng':'Việc đã quá hạn')}</strong>
          {quiet && <span><time>{tasks.start}</time> – <time>{tasks.end}</time></span>}
        </div>
        <button type="button" onClick={()=>change('mode','all')}>{t('Xem lịch sử nhắc việc')}<ChevronLeft size={16} aria-hidden="true"/></button>
      </div> : <Empty><span>{t(
      notices.items.some(item=>filter==='all'||item.type===filter) ? 'Chỉ còn thông báo đã tắt trên thiết bị này.' :
      filter !== 'all' ? "Chưa có thông báo trong nhóm này." :
      mode === 'unread' ? 'Bạn đã đọc hết thông báo.' : 'Bạn chưa có thông báo.')}</span>
      {filter!=='all' ? <button type="button" className="tm-text-button" onClick={()=>change('type','all')}>{t('Xem mọi loại thông báo')}</button> :
        mode==='unread' && <button type="button" className="tm-text-button" onClick={()=>change('mode','all')}>{t('Xem lịch sử thông báo')}</button>}
    </Empty>)}
    {rows.length > 0 && <div ref={list} className="tm-notice-items">
      {rows.map((item,index) => {
        const key = JSON.stringify([generation,item.id,item.version]);
        return <NotificationRow stamp={stamp} group={ordered[index].title} priority={ordered[index].priority} position={index+1} remember={row=>remember(index,row)} key={key}
          item={retired.includes(key) ? {...item, href:null} : item}
          retire={() => setRetired(ids => ids.includes(key) ? ids : [...ids,key])}
          changed={changed===item.id} refresh={refresh} />;
      })}
    </div>}
    <Message error={more.error} retry={() => void more.run(undefined)} />
    <More cursor={more.error ? null : notices.cursor} pending={notices.more.pending} onMore={() => void notices.more.run(undefined)} />
  </div>;
  if (desktop) return content;
  return <section className="tm-screen tm-notice-page"><header className="tm-page-header tm-notifications-heading">
    <button type="button" className="tm-icon-button" aria-label={t('Đóng thông báo')} onClick={()=>closeNotices(navigate,state)}><ChevronLeft size={21}/></button>
    <h1>{t("Thông báo")}</h1>{picker}</header><div className="tm-screen-body">{content}</div></section>;
}

function NotificationRow({ stamp, item, changed, refresh, remember, retire, position, group, priority }: { stamp:(at:number)=>string; group?:string; priority?:'schedule'|'task'|'invite'; position:number; item: Notice; retire:()=>void; changed:boolean; refresh: (changedId?:string, read?:boolean) => void; remember:(row:HTMLElement)=>void }) {
  const t = useTranslate();
  const english = useLanguage(store => store.language === 'en');
  const navigate = useNavigate();
  const location = useLocation();
  const postId = (item.type === 'mention' || item.type === 'comment') && item.href?.match(/^\/posts\/([a-zA-Z0-9_-]+)$/)?.[1];
  const post = postId ? postLink(navigate, location, postId) : undefined;
  const mark = useMutation(readNotice);
  const acceptInvite = useMutation(async (href: string) => {
    try {
      return await api<{ id: string }>('/v1' + href + '/accept', { method: 'POST' });
    } catch (error) {
      if (error instanceof TripMateError && [403,404,410].includes(error.status)) retire();
      throw error;
    }
  });
  const row = useRef<HTMLElement>(null);
  function currentVisit() {
    return row.current?.isConnected && !document.hidden && (window.history.state?.key ?? 'default') === location.key;
  }
  async function markRead() {
    const result = await mark.run(item);
    if (result && currentVisit()) refresh(result === 'changed' ? item.id : undefined, result === 'read');
  }
  async function accept() {
    if (!item.href?.startsWith('/invites/')) return;
    const result = await acceptInvite.run(item.href);
    if (!result) return;
    if (!item.read) void mark.run(item);
    // Complete the versioned read receipt even after navigation, but never
    // pull the reader away from a newer destination or a restored list.
    if (currentVisit()) navigate('/trips/' + result.id + '/planner');
  }
  const Icon = item.href ? noticeIcons[item.type] : Bell;
  const invitePath=item.href?.startsWith('/invites/') && !acceptInvite.error ? item.href : undefined;
  const title=noticeLabel(item, english);
  const stampTime=<time dateTime={new Date(item.createdAt).toISOString()}>{stamp(item.createdAt)}</time>;
  return <article ref={row} tabIndex={-1} onClickCapture={event=>{
    if ((event.target as Element).closest('a,button')) remember(event.currentTarget);
  }} className="tm-notice-row" data-unread={!item.read} data-kind={item.href ? item.type : undefined}>
        <span className="tm-notice-symbol" aria-hidden="true"><Icon size={19}/></span>
        <div>
          {item.href && group && <strong className="tm-notice-trip">{group}</strong>}
          {item.href && priority && <span className="tm-notice-priority" data-priority={priority}>{t(priority==='schedule'?'Đổi lịch hôm nay':priority==='invite'?'Chờ bạn trả lời':'Việc đến hạn')}{invitePath && stampTime}</span>}
          {invitePath ? <p className="tm-invite-title">{title}</p> : item.href ? <Link className="tm-inline-action" to={item.href} state={{ fromNotices: true,...(item.taskId && {taskId:item.taskId}) }} onClick={event => {
            if (!item.read) void mark.run(item);
            post?.onClick(event);
          }}><span>{title}
            {item.type === 'invite' && item.href.startsWith('/trips/') &&
              <strong className="tm-open-invited-trip">{t('Mở chuyến đi')} <ChevronRight size={15} aria-hidden/></strong>}</span></Link> : <p className="tm-muted">{acceptInvite.error ? t("Lời mời chuyến đi") : title}</p>}
          <div className={invitePath && priority?'sr-only':'tm-notice-meta tm-muted'}>
            {!item.read && <span className="sr-only">{t("Chưa đọc")}</span>}
            {item.href && !invitePath && <span>{t(categories[item.type])} · </span>}
            {(!invitePath || !priority) && stampTime}
          </div>
          {invitePath && item.invitation && <div className="tm-invitation-terms">
            <strong>{item.invitation.role==='VIEWER'?(english?'View only · No shared ledger':'Chỉ xem · Không xem sổ nhóm'):
              item.invitation.role==='EDITOR'?(english?'Editor':'Biên tập viên'):(english?'Travel companion':'Bạn đồng hành')}</strong>
            <small>{item.invitation.sender && item.invitation.sender+' · '}{english?'Expires ':'Hạn '}
              {new Date(item.invitation.expiresAt).toLocaleString(english?'en-GB':'vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
            </small>
          </div>}
          <Message error={acceptInvite.error} retry={item.href ? accept : () => refresh()} />
          {changed && !item.read && <small role="status">{t("Có cập nhật mới nên thông báo này vẫn chưa đọc.")}</small>}
          <Message error={mark.error} retry={markRead} />
        </div>
        {!item.read && <button type="button" className="tm-icon-button tm-mark-read" data-action={t("Đánh dấu đã đọc")} aria-label={t("Đánh dấu đã đọc")+' · '+noticeLabel(item, english)+' · '+position} title={t("Đánh dấu đã đọc")}
          disabled={mark.pending} onClick={markRead} />}
        {invitePath && <div className="tm-actions tm-invite-options">
          <button className="tm-button tm-primary" type="button" disabled={acceptInvite.pending}
            onClick={accept}>{t("Chấp nhận")}</button>
          <Link className="tm-inline-action" to={invitePath} state={{fromNotices:true}}
            aria-label={t("Xem lời mời")+' · '+title} onClick={()=>{if(!item.read)void mark.run(item)}}>
            {t("Xem lời mời")}
          </Link>
        </div>}
      </article>;
}
