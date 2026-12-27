import { AtSign, Bell, BookOpen, CalendarDays, ChevronLeft, ChevronRight, MessageCircle, Send, UserPlus } from 'lucide-react';
import { useLanguage, useTranslate } from '@/lib/language';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { z } from 'zod';
import type { notification } from '@tripmate/api-contract/connection';
import { More, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { TripMateError, api, endpoint, useMutation, usePaged } from '@/lib/api';
import { useDesktop } from '@/lib/useDesktop';
import { useSession } from '@/lib/session';
import { useDisconnected, usePageVisibility } from '@/lib/pageVisibility';
import { readNotice, useReadSignal } from '@/lib/noticeRead';
import { postLink } from '@/lib/postOpen';
import { closeNotices } from '@/lib/noticeReturn';
import { muteKey, isMuted } from '@/lib/muteKey';
import { useTripClock } from './useTripClock';
import { orderNotices } from '@/lib/noticePriority';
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
const timestamp = () => new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'short', timeStyle: 'short' });

export function NotificationsPage() {
  const t = useTranslate();
  const navigate = useNavigate();
  const { state, key } = useLocation();
  const english = useLanguage(store => store.language === 'en');
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'all' ? 'all' : 'unread';
  const type = params.get('type') ?? '';
  const filter = Object.hasOwn(categories, type) ? type : 'all';
  const desktop = useDesktop();
  const filters = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const moveFilters = (direction: number) => {
    const strip = filters.current;
    if (strip) strip.scrollBy({ left: direction * Math.max(96, strip.clientWidth - 80) });
  };
  useLayoutEffect(() => {
    const strip = filters.current;
    const active = strip?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!strip || !active) return;
    const reveal = () => {
      const rect = active.getBoundingClientRect();
      const bounds = strip.getBoundingClientRect();
      if (rect.right > bounds.right) strip.scrollLeft += rect.right - bounds.right + 8;
      if (rect.left < bounds.left) strip.scrollLeft += rect.left - bounds.left - 8;
    };
    const measure = () => {
      const left = strip.scrollLeft > 1;
      const right = strip.scrollWidth - strip.clientWidth - strip.scrollLeft > 1;
      setEdges(previous => previous.left === left && previous.right === right ? previous : { left, right });
    };
    const align = () => { reveal(); measure(); };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(strip);
    strip.addEventListener('scroll', measure, { passive: true });
    return () => { observer.disconnect(); strip.removeEventListener('scroll', measure); };
  }, [filter, english, desktop]);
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
  const ordered=orderNotices(visible.filter(item => filter === 'all' || filter === item.type),clock,tasks.time);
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
      if (resume.focus) filters.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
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
  const content = <div className="tm-notice-list tm-stack">
    <div className="tm-actions tm-page-with-actions">
      <div className="tm-segments tm-theme-options tm-notice-mode" role="group" aria-label={t("Trạng thái thông báo")}>
        <button type="button" aria-pressed={mode === 'unread'} onClick={() => change('mode','unread')}>{t("Chưa đọc")}
          {mode === 'unread' && notices.data && visible.length > 0 && <span> ({visible.length}{notices.cursor ? '+' : ''})</span>}
        </button>
        <button type="button" aria-pressed={mode === 'all'} onClick={() => change('mode','all')}>{t("Tất cả")}</button>
      </div>
    </div>
    <div className="tm-notice-strip" data-overflow={edges.left || edges.right}
      hidden={mode === 'unread' && filter === 'all' && !!notices.data && !notices.items.length && !notices.cursor}>
      <button className="tm-icon-button" type="button" aria-label={t("Nhóm trước")} disabled={!edges.left} onClick={() => moveFilters(-1)}><ChevronLeft size={18}/></button>
      <div ref={filters} className="tm-actions tm-notice-filters" role="group" aria-label={t("Nhóm thông báo")}>
        {([['all', 'Mọi loại'], ['comment', 'Bình luận'], ['mention', 'Nhắc đến bạn'], ['invite', 'Lời mời'], ['guide', 'Cẩm nang'], ['message', 'Tin nhắn'], ['schedule', 'Lịch trình']] as const).map(([value, label]) =>
          <button key={value} className="tm-chip" type="button" aria-pressed={filter === value} onClick={() => change('type',value)}>{t(label)}</button>)}
      </div>
      <button className="tm-icon-button" type="button" aria-label={t("Nhóm tiếp theo")} disabled={!edges.right} onClick={() => moveFilters(1)}><ChevronRight size={18}/></button>
    </div>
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
    {!disconnected && notices.data && !notices.loading && !notices.error && !more.error && !cursor && !rows.length && <Empty>{t(
      notices.items.some(item=>filter==='all'||item.type===filter) ? 'Chỉ còn thông báo đã tắt trên thiết bị này.' :
      filter !== 'all' ? "Chưa có thông báo trong nhóm này." :
      mode === 'unread' ? 'Bạn đã đọc hết thông báo.' : 'Bạn chưa có thông báo.')}</Empty>}
    {rows.length > 0 && <div ref={list} className="tm-notice-items">
      {rows.map((item,index) => {
        const key = JSON.stringify([generation,item.id,item.version]);
        return <NotificationRow group={ordered[index].title} priority={ordered[index].priority} position={index+1} remember={row=>remember(index,row)} key={key}
          item={retired.includes(key) ? {...item, href:null} : item}
          retire={() => setRetired(ids => ids.includes(key) ? ids : [...ids,key])}
          changed={changed===item.id} refresh={refresh} />;
      })}
    </div>}
    <Message error={more.error} retry={() => void more.run(undefined)} />
    <More cursor={more.error ? null : notices.cursor} pending={notices.more.pending} onMore={() => void notices.more.run(undefined)} />
  </div>;
  if (desktop) return <Modal title={t("Thông báo")} className="tm-notice-drawer" preset="inspector-panel" drawer close={() => closeNotices(navigate,state)}>{content}</Modal>;
  return <section className="tm-screen tm-notice-page"><header className="tm-page-header tm-notifications-heading">
    <button type="button" className="tm-icon-button" aria-label={t('Đóng thông báo')} onClick={()=>closeNotices(navigate,state)}><ChevronLeft size={21}/></button>
    <h1>{t("Thông báo")}</h1></header><div className="tm-screen-body">{content}</div></section>;
}

function NotificationRow({ item, changed, refresh, remember, retire, position, group, priority }: { group?:string; priority?:'schedule'|'task'; position:number; item: Notice; retire:()=>void; changed:boolean; refresh: (changedId?:string, read?:boolean) => void; remember:(row:HTMLElement)=>void }) {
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
  return <article ref={row} tabIndex={-1} onClickCapture={event=>{
    if ((event.target as Element).closest('a,button')) remember(event.currentTarget);
  }} className="tm-notice-row" data-unread={!item.read} data-kind={item.href ? item.type : undefined}>
        <span className="tm-notice-symbol" aria-hidden="true"><Icon size={19}/></span>
        <div>
          {item.href && group && <strong className="tm-notice-trip">{group}</strong>}
          {item.href && priority && <span className="tm-notice-priority" data-priority={priority}>{t(priority==='schedule'?'Đổi lịch hôm nay':'Việc đến hạn')}</span>}
          {item.href ? <Link className="tm-inline-action" to={item.href} state={{ fromNotices: true,...(item.taskId && {taskId:item.taskId}) }} onClick={event => {
            if (!item.read) void mark.run(item);
            post?.onClick(event);
          }}><span>{noticeLabel(item, english)}
            {item.href.startsWith('/invites/') && <strong className="tm-open-invited-trip">{t("Xem lời mời")} →</strong>}
            {item.type === 'invite' && item.href.startsWith('/trips/') &&
              <strong className="tm-open-invited-trip">{t('Mở chuyến đi')} →</strong>}</span></Link> : <p className="tm-muted">{acceptInvite.error ? t("Lời mời chuyến đi") : noticeLabel(item, english)}</p>}
          <div className="tm-notice-meta tm-muted">
            {!item.read && <span className="sr-only">{t("Chưa đọc")}</span>}
            {item.href && <span>{t(categories[item.type])} · </span>}
            <time dateTime={new Date(item.createdAt).toISOString()}>{timestamp().format(item.createdAt)}</time>
          </div>
          {item.href?.startsWith('/invites/') && !acceptInvite.error && <div className="tm-actions">
            <button className="tm-button tm-primary" type="button" disabled={acceptInvite.pending}
              onClick={accept}>{t("Chấp nhận")}</button>
          </div>}
          <Message error={acceptInvite.error} retry={item.href ? accept : () => refresh()} />
          {changed && !item.read && <small role="status">{t("Có cập nhật mới nên thông báo này vẫn chưa đọc.")}</small>}
          <Message error={mark.error} retry={markRead} />
        </div>
        {!item.read && <button type="button" className="tm-icon-button tm-mark-read" aria-label={t("Đánh dấu đã đọc")+' · '+noticeLabel(item, english)+' · '+position} title={t("Đánh dấu đã đọc")}
          disabled={mark.pending} onClick={markRead} />}
      </article>;
}
