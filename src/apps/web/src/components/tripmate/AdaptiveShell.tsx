import { SavedNotice } from './SavedNotice';
import { expandGlass, foldGlass } from './glassMotion';
import { usePageVisibility } from '@/lib/pageVisibility';
import { useCommunityRail, useDesktop } from '@/lib/useDesktop';
import { InboxHint } from '@/lib/inboxHint';
import { useTranslate } from '@/lib/language';
import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { Bell, Bookmark, Compass, Ellipsis, House, Luggage, Plus, Send, MessageCircle, NotebookPen, PanelLeftClose, PanelLeftOpen, Route, SquarePen, UserRound } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import type { z } from 'zod';
import type { chatThread, inboxShortcut } from '@tripmate/api-contract/connection';
import { Brand } from './Brand';
import { Modal } from './Controls';
import { Avatar } from './Avatar';

import { useWorkspace } from '@/state/workspace';
import { useSession } from '@/lib/session';
import { api, TripMateError, useResource, type Page } from '@/lib/api';

export const navigation = [
  { label: 'Cộng đồng', href: '/community', Icon: House },
  { label: 'Hôm nay', href: '/today', Icon: Route },
  { label: 'Khám phá', href: '/explore', Icon: Compass },
  { label: 'Chuyến đi', href: '/trips', Icon: Luggage },
  { label: 'Đã lưu', href: '/saved', Icon: Bookmark },
  { label: 'Tin nhắn', href: '/inbox', Icon: Send },
  { label: 'Thông báo', href: '/notifications', Icon: Bell },
  { label: 'Tạo', href: '/create', Icon: Plus },
  { label: 'Hồ sơ', href: '/profile', Icon: UserRound },
  { label: 'Xem thêm', href: '/settings', Icon: Ellipsis },
] as const;

type Entry = typeof navigation[number];

function useChatLink() {
  const { pathname } = useLocation();
  const last = useWorkspace(state => state.lastChat);
  return last && !pathname.startsWith('/inbox') ? '/inbox/' + encodeURIComponent(last) : '/inbox';
}

function NavItem({ item, tooltip, onClick, expanded }: {
  item: Entry; tooltip?: boolean; onClick?: (event: MouseEvent<HTMLButtonElement>) => void; expanded?: boolean;
}) {
  const t = useTranslate();
  const location = useLocation();
  const chat = useChatLink();
  const feed = useWorkspace(state => state.feedViews[0]?.key);
  const profileTab = useWorkspace(state => state.profileTab);
  const target = item.href === '/inbox' ? chat
    : item.href === '/profile' && profileTab && location.pathname !== '/profile' ? '/profile?tab=' + profileTab
    : item.href === '/community' && location.pathname !== '/community' && feed ? feed : item.href;
  if (item.href === '/create' && onClick) return (
    <button type="button" className="tm-nav-link" aria-label={t(item.label)} aria-expanded={expanded} onClick={onClick}>
      <Plus aria-hidden="true" size={23} />
      <span className="tm-nav-label">{t(item.label)}</span>
      {tooltip && !expanded && <span className="tm-nav-tooltip tm-static-panel" aria-hidden="true">{t(item.label)}</span>}
    </button>
  );
  return (
    <NavLink className="tm-nav-link" to={target} aria-label={t(item.label)}
      state={item.href === '/notifications' && location.pathname !== '/notifications'
        ? { from: location.pathname + location.search, background: location } : undefined}>
      {({ isActive }) => <>
        {tooltip && isActive && <div className="tm-desktop-active" aria-hidden="true" />}
        <item.Icon size={23} strokeWidth={isActive ? 2.35 : 1.85} aria-hidden="true" />
        <span className="tm-nav-label">{t(item.label)}</span>
        {tooltip && <span className="tm-nav-tooltip tm-static-panel" aria-hidden="true">{t(item.label)}</span>}
      </>}
    </NavLink>
  );
}

const createActions = [
  { label: 'Viết bài', description: 'Chia sẻ trải nghiệm hoặc hỏi kinh nghiệm', href: '/community?create=post', Icon: SquarePen },
  { label: 'Tạo chuyến đi mới', description: 'Lên lịch trình và mời bạn đồng hành', href: '/trips/new', Icon: Route },
  { label: 'Viết cẩm nang', description: 'Chia sẻ cẩm nang từ trải nghiệm của bạn', href: '/guides/new', Icon: NotebookPen },
];

export function CreateLinks({ dismiss }: { dismiss?: () => void }) {
  const t = useTranslate();
  return createActions.map(({ label, description, href, Icon }) => <Link to={href} key={href} aria-label={t(label)}
    onClick={dismiss}>
    <Icon size={19} aria-hidden="true" /><span><strong>{t(label)}</strong><small>{t(description)}</small></span>
  </Link>);
}

async function readShortcut(path: string, signal: AbortSignal): Promise<z.infer<typeof inboxShortcut>> {
  const response = await api<z.infer<typeof inboxShortcut> | Page<z.infer<typeof chatThread>>>(path, { signal, inboxPreview: true });
  // Older servers ignore Accept and send the full directory.
  if (!('nextCursor' in response)) return response;
  const people = response.items.flatMap(thread =>
    thread.kind === 'trip' ? thread.members.slice(1) : [thread.participant]);
  return { firstId: response.items[0]?.id, items: [...new Map(people.map(person => [person.handle, person])).values()].slice(0, 3) };
}

// Only mount the directory while the desktop shortcut is present. Leaving
// it drops every avatar. The next inbox can use the ID to overlap its own
// fresh reads, never as authority to display a conversation.
function InboxShortcut({ chat, generation, epoch, publish }: {
  chat: string; generation: number; epoch: number;
  publish: (hint: { generation: number; epoch: number; id?: string }) => void;
}) {
  const t = useTranslate();
  const preview = useResource('/v1/inbox', readShortcut);
  const { error, refreshing, refresh } = preview;
  useLayoutEffect(() => {
    if (refreshing || !(error instanceof TripMateError) || error.status !== 503) return;
    let requested = false;
    const retry = () => {
      if (requested || document.hidden) return;
      requested = true;
      refresh();
    };
    window.addEventListener('online', retry);
    window.addEventListener('tripmate:retry-feed', retry);
    return () => {
      window.removeEventListener('online', retry);
      window.removeEventListener('tripmate:retry-feed', retry);
    };
  }, [error, refreshing, refresh]);
  const id = preview.data?.firstId;
  useLayoutEffect(() => { publish({ generation, epoch, id }); }, [generation, epoch, id, publish]);
  const people = preview.data?.items ?? [];
  return <div className="tm-floating-inbox tm-static-panel">
    <Link to={chat}><MessageCircle size={19} /> {t("Tin nhắn")}
      {people.length > 0 && <span className="tm-inbox-avatars">{people.map(person => <Avatar key={person.handle} handle={person.handle} name={person.displayName} />)}</span>}
    </Link>
  </div>;
}

export function AdaptiveShell({ overlay }: { overlay?: 'notifications' }) {
  const t = useTranslate();
  const { pathname } = useLocation();
  const user = useSession(state => state.verified ? state.user : null);
  const chat = useChatLink();
  // Unmount authorized chat content before a tab or back/forward snapshot
  // can be restored. A fast hide/show pair must not collapse into one render.
  const [visit, setVisit] = useState(() => ({hidden: typeof document !== 'undefined' && document.hidden, epoch: 0}));
  usePageVisibility(hidden => {
    setVisit(last => ({ hidden, epoch: last.epoch + (hidden ? 1 : 0) }));
  });
  const desktop = useDesktop();
  const roomy = useCommunityRail();
  const generation = useSession(state => state.generation);
  const [shortcut, setShortcut] = useState<{ generation: number; epoch: number; id?: string }>();
  const hint = user && desktop && shortcut?.generation === generation && shortcut.epoch === visit.epoch
    ? shortcut.id : undefined;
  const tripWorkspace = /^\/trips\/[^/]+\/(planner|expenses|memories|members)(\/|$)/.test(pathname);
  const autoCompact = tripWorkspace || /^\/(inbox|notifications)(\/|$)/.test(pathname);
  const [preference,setPreference]=useState<boolean|undefined>(()=>{
    try {
      const saved=localStorage.getItem('tripmate.sidebar');
      return saved===null?undefined:saved==='compact';
    } catch {return undefined;}
  });
  const [mobileCreate, setMobileCreate] = useState(false);
  const [createAt, setCreateAt] = useState<{ left: number; top: number } | null>(null);
  const createRegion = useRef<HTMLDivElement>(null);
  const createOpen = createAt !== null;
  const routeCompact = preference ?? (autoCompact || !roomy);
  const compact = Boolean(overlay) || routeCompact;
  const CollapseIcon = compact ? PanelLeftOpen : PanelLeftClose;
  const toggle=()=>{
    setPreference(!compact);
    try {localStorage.setItem('tripmate.sidebar',compact?'expanded':'compact');} catch { /* Use this session. */ }
  };
  useLayoutEffect(() => {
    if (!createOpen) return;
    const region = createRegion.current;
    const trigger = region?.querySelector('button');
    const panel = region?.querySelector<HTMLElement>('.tm-create-popover');
    function align() {
      if (!panel || !trigger || !trigger.offsetWidth) return setCreateAt(null);
      const anchor = trigger.getBoundingClientRect();
      const above = anchor.width >= 180 && anchor.top >= panel.offsetHeight + 18;
      const y = above ? anchor.top - panel.offsetHeight - 6 : anchor.top + (anchor.height - panel.offsetHeight) / 2;
      const top = Math.max(10, Math.min(y, innerHeight - panel.offsetHeight - 10));
      panel.style.top = top + 'px';
      panel.style.left = Math.max(10, Math.min(innerWidth - panel.offsetWidth - 10, above ? anchor.left : anchor.right + 6)) + 'px';
      panel.style.transformOrigin = above ? 'left bottom' : 'left ' + (anchor.top + anchor.height / 2 - top) + 'px';
    }
    align();
    if (panel && trigger) expandGlass(panel, trigger);
    const fold = () => panel ? foldGlass(panel, () => setCreateAt(null)) : setCreateAt(null);
    panel?.querySelector('a')?.focus({ preventScroll: true });
    window.addEventListener('resize', align);
    region?.parentElement?.addEventListener('scroll', align);
    const dismiss = (event: PointerEvent | FocusEvent) => {
      if (!createRegion.current?.contains(event.target as Node)) fold();
    };
    const escape = (event: KeyboardEvent) => {
      if (panel && ['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const links = Array.from(panel.querySelectorAll('a'));
        const index = links.findIndex(link => link === document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 :
          (index + (event.key === 'ArrowUp' ? -1 : 1) + links.length) % links.length;
        links[next]?.focus();
      }
      if (event.key === 'Escape') {
        fold();
        trigger?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('resize', align);
      region?.parentElement?.removeEventListener('scroll', align);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [createOpen]);

  const choices = <CreateLinks dismiss={() => { setCreateAt(null); setMobileCreate(false); }} />;
  return (
    <div className="tm-shell" data-compact={compact} data-overlay={overlay} data-keep-column={Boolean(overlay) && !routeCompact} data-trip-workspace={tripWorkspace}>
      <a className="tm-skip-link" href="#main-content">{t("Đến nội dung chính")}</a>
      <aside className="tm-sidebar">
        <div className="tm-sidebar-brand">
          <Link to="/community" aria-label="TripMate"><Brand /></Link>
          <button type="button" className="tm-icon-button tm-collapse" aria-label={compact ? t("Mở rộng thanh bên") : t("Thu gọn thanh bên")}
            aria-expanded={!compact} disabled={Boolean(overlay)} onClick={toggle}><CollapseIcon size={20} strokeWidth={1.75} /></button>
        </div>
        <nav className="tm-desktop-nav" aria-label={t("Điều hướng chính")}>
          {navigation.map(item => item.href === '/create' && user ? <div key={item.href} ref={createRegion} className="tm-create-anchor">
            <NavItem item={item} tooltip expanded={createOpen} onClick={event => {
              event.preventDefault();
              const anchor = event.currentTarget.getBoundingClientRect();
              const panel = createRegion.current?.querySelector<HTMLElement>('.tm-create-popover');
              if (createOpen && panel) return foldGlass(panel, () => setCreateAt(null));
              setCreateAt({ left: anchor.right + 15, top: Math.max(12, Math.min(anchor.top, innerHeight - 250)) });
            }} />
            {createAt && <div className="tm-create-popover tm-static-panel" role="region" aria-label={t("Tạo nội dung")} style={createAt}>
              {choices}
            </div>}
          </div> : <NavItem key={item.href} item={item} tooltip />)}
        </nav>
      </aside>
      {!tripWorkspace && !/^\/(places|guides|u)\/[^/]+$/.test(pathname) && <header className="tm-mobile-utility">
        <Link to="/community" aria-label="TripMate"><Brand /></Link>
        <nav aria-label={t("Truy cập nhanh")}>
          {user && <NavLink to="/today" className="tm-nav-link tm-today-shortcut">{t("Hôm nay")}</NavLink>}
          {([4, 6, 5] as const).map(index => <NavItem key={index} item={navigation[index]} />)}
        </nav>
      </header>}
      {mobileCreate && <Modal title={t("Tạo nội dung")} sheet className="tm-create-sheet" close={() => setMobileCreate(false)}>
        <div className="tm-create-options">{choices}</div>
      </Modal>}
      {user && !visit.hidden && !overlay && !pathname.startsWith('/saved') &&
        <SavedNotice key={generation+':'+pathname} generation={generation}/>}
      <main className="tm-main" id="main-content" tabIndex={-1}>
        <InboxHint.Provider value={visit.hidden ? null : hint}><Outlet /></InboxHint.Provider>
      </main>
      {desktop && user && !visit.hidden && !pathname.startsWith('/inbox') && !overlay &&
        <InboxShortcut chat={chat} generation={generation} epoch={visit.epoch} publish={setShortcut} />}
      {/* Keep the touch layout's CSS glass on narrow desktop windows too.
          Compiling the optical shader here can block the first feed frame. */}
      <div data-glass-host="" className="tm-glass tm-glass-fallback tm-glass--floating-dock tm-mobile-bottom">
        <nav aria-label={t("Điều hướng chính")}>
          <NavItem item={navigation[0]} />
          <NavItem item={navigation[2]} />
          <NavItem item={navigation[7]} expanded={mobileCreate} onClick={user ? event => {
            event.preventDefault();
            setMobileCreate(true);
          } : undefined} />
          <NavItem item={navigation[3]} />
          <NavItem item={navigation[8]} />
        </nav>
      </div>
    </div>
  );
}
