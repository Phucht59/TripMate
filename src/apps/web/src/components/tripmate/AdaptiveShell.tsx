import { noticeLink } from '@/lib/noticeReturn';
import { companionEnabled } from '@/lib/companion';
import { HelpMenu } from '@/features/assistant/HelpMenu';
import { LedgerHelpProvider } from '@/features/assistant/ledgerHelp';
import { useGlassControls } from './useGlassControls';
import '../../create-menu.css';
import './dock.css';
import './companionNav.css';
import {useComposeLink} from './composeMotion';
import {DockHost,useDock} from './useDock';
import { canMove, motion } from '@/lib/motion';
import {useSelectionSlide} from './useSelectionSlide';
import { SavedNotice } from './SavedNotice';
import { usePageVisibility } from '@/lib/pageVisibility';
import { useDesktop } from '@/lib/useDesktop';
import { InboxHint } from '@/lib/inboxHint';
import { useTranslate } from '@/lib/language';
import { memo, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { Bell, Bookmark, Compass, Settings, House, Luggage, PanelLeftClose, PanelLeftOpen, Plus, Send, MessageCircle, Route, UserRound } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import type { z } from 'zod';
import type { chatThread, inboxShortcut } from '@tripmate/api-contract/connection';
import { Brand } from './Brand';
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
  { label: 'Cài đặt', href: '/settings', Icon: Settings },
] as const;

type Entry = typeof navigation[number];

const sidebarKey='tripmate:sidebar';
function initialCompact(){
  try { return localStorage.getItem(sidebarKey)==='compact'; }
  catch { return false; }
}

function useChatLink() {
  const { pathname } = useLocation();
  const last = useWorkspace(state => state.lastChat);
  const desktop=useDesktop();
  return desktop && last && !pathname.startsWith('/inbox') ? '/inbox/' + encodeURIComponent(last) : '/inbox';
}

// Opening Quick Create leaves the other links alone. Each still subscribes
// to location, workspace and language changes.
const NavItem = memo(function NavItem({ item, tooltip, onClick, expanded }: {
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
    <button type="button" data-create-trigger className="tm-nav-link" aria-label={t(item.label)} aria-expanded={expanded} aria-controls={expanded ? "tm-create-actions" : undefined} onClick={onClick}>
      <Plus aria-hidden="true" size={23} />
      <span className="tm-nav-label">{t(item.label)}</span>
      {tooltip && !expanded && <span className="tm-nav-tooltip tm-static-panel" aria-hidden="true">{t(item.label)}</span>}
    </button>
  );
  if(item.href==='/explore' && /^\/(places|guides|search)(\/|$)/.test(location.pathname))return (
    <Link className="tm-nav-link" to={target} aria-label={t(item.label)} aria-current="location">
      <item.Icon size={23} strokeWidth={2.35} aria-hidden="true" />
      <span className="tm-nav-label">{t(item.label)}</span>
      {tooltip && <span className="tm-nav-tooltip tm-static-panel" aria-hidden="true">{t(item.label)}</span>}
    </Link>
  );
  return (
    <NavLink className="tm-nav-link" to={target} aria-label={t(item.label)}
      onClick={item.href==='/community' && location.pathname==='/community' ? event=>{
        if(event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented)return;
        if(!window.dispatchEvent(new Event('tripmate:renew-feed',{cancelable:true})))event.preventDefault();
      }:undefined}
      {...(item.href === '/notifications' ? noticeLink(location,'bell') : {})}>
      {({ isActive }) => <>
        <item.Icon size={23} strokeWidth={isActive ? 2.35 : 1.85} aria-hidden="true" />
        <span className="tm-nav-label">{t(item.label)}</span>
        {tooltip && <span className="tm-nav-tooltip tm-static-panel" aria-hidden="true">{t(item.label)}</span>}
      </>}
    </NavLink>
  );
});

const createActions = [
  { label: 'Viết bài', description: 'Chia sẻ trải nghiệm hoặc hỏi kinh nghiệm', href: '/community?create=post', art: 'post' },
  { label: 'Khoảnh khắc', description: 'Chia sẻ ảnh trong 24 giờ', href: '/community?create=story', art: 'story' },
  { label: 'Tạo chuyến đi', description: 'Lên lịch trình và mời bạn đồng hành', href: '/trips/new', art: 'route' },
  { label: 'Viết cẩm nang', description: 'Chia sẻ cẩm nang từ trải nghiệm của bạn', href: '/guides/new', art: 'guide' },
] as const;

// Small travel keepsakes for the full-page chooser. Keep the popover text-only.
function CreateIllustration({art}:{art:typeof createActions[number]['art']}) {
  return <svg className="tm-create-art" viewBox="0 0 96 80" aria-hidden="true" fill="none" strokeLinejoin="round" strokeLinecap="round">
    {art==='post' && <g transform="rotate(-9 48 40)">
      <rect x="12" y="17" width="72" height="50" rx="5" fill="#bb653a" opacity=".2"/>
      <rect x="12" y="13" width="72" height="50" rx="5" fill="#fffaf0"/>
      <path d="M19 33h23M19 40h18M19 47h20M49 23v31" stroke="#c67e5d" strokeWidth="1.7"/>
      <path d="M59 20h18v21H59z" fill="#f9c59b" stroke="#a25436" strokeDasharray="1 3"/>
      <circle cx="71" cy="26" r="3" fill="#fff8c9"/>
      <path d="m60 36 6-8 10 10v2H60z" fill="#296368"/>
      <path d="m22 59 6-9 32-20 4 6-32 20z" fill="#203f46"/>
      <path d="m22 59 6-9 4 6z" fill="#ddb077"/>
    </g>}
    {art==='story' && <g transform="rotate(8 48 40)">
      <rect x="25" y="9" width="46" height="64" rx="5" fill="#53334f" opacity=".18"/>
      <rect x="25" y="6" width="46" height="64" rx="5" fill="#fffaf0"/>
      <rect x="29" y="10" width="38" height="49" rx="2" fill="#f5b7a8"/>
      <circle cx="44" cy="29" r="10" fill="#ffe9b7"/>
      <path d="M29 41q11-13 22-3t16-6v27H29z" fill="#98617e"/>
      <path d="M29 51q12-12 22-6t16-3v17H29z" fill="#363b5d"/>
      <path d="M18 17v10m-5-5h10m53 26v14m-7-7h14" stroke="#a46377" strokeWidth="2"/>
    </g>}
    {art==='route' && <g>
      <path d="M10 18 35 12l26 7 25-6v49l-25 6-26-7-25 6z" fill="#fff9e6"/>
      <path d="m35 12 26 7v49l-26-7z" fill="#93bdac"/>
      <path d="M10 48q16-12 34 1t42-21v34l-25 6-26-7-25 6z" fill="#5499a1" opacity=".54"/>
      <path d="M20 52q23 6 21-15t29 4" stroke="#174c51" strokeWidth="2.2" strokeDasharray="3 5"/>
      <circle cx="20" cy="52" r="4" fill="#114348"/>
      <path d="M70 42q-10-10-10-17a10 10 0 0 1 20 0q0 7-10 17" fill="#d85a37"/>
      <circle cx="70" cy="25" r="4" fill="#fff9e6"/>
    </g>}
    {art==='guide' && <g transform="rotate(-7 48 40)">
      <rect x="19" y="12" width="58" height="58" rx="5" fill="#28405c"/>
      <rect x="22" y="14" width="53" height="53" rx="3" fill="#fff9e6"/>
      <rect x="19" y="8" width="58" height="55" rx="5" fill="#376186"/>
      <path d="M28 9v53" stroke="#28405c" strokeWidth="2"/>
      <circle cx="59" cy="25" r="7" fill="#f3bf7a"/>
      <path d="m35 42 12-17 9 11 4-5 10 11z" fill="#fff2d4"/>
      <path d="M38 49h21" stroke="#f5d49e" strokeWidth="2"/>
      <path d="M60 55h9v19l-4.5-4-4.5 4z" fill="#e67948"/>
    </g>}
  </svg>;
}

export function CreateLinks({ floating=false }: { floating?: boolean }) {
  const t = useTranslate();
  const open=useComposeLink();
  return createActions.map(({ label, description, href, art }) => <Link to={href} key={href} aria-label={t(label)}
    state={floating?undefined:{quickCreate:true}}
    data-art={floating?undefined:art}
    onClick={floating?event=>open(event,href):undefined}>
    {!floating && <CreateIllustration art={art}/>}
    <span><strong>{t(label)}</strong>{!floating && <small>{t(description)}</small>}</span>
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
  const { pathname, key:locationKey } = useLocation();
  const user = useSession(state => state.verified ? state.user : null);
  const chat = useChatLink();
  // Unmount authorized chat content before a tab or back/forward snapshot
  // can be restored. A fast hide/show pair must not collapse into one render.
  const [visit, setVisit] = useState(() => ({hidden: typeof document !== 'undefined' && document.hidden, epoch: 0}));
  usePageVisibility(hidden => {
    setVisit(last => ({ hidden, epoch: last.epoch + (hidden ? 1 : 0) }));
  });
  const desktop = useDesktop();
  const generation = useSession(state => state.generation);
  const [shortcut, setShortcut] = useState<{ generation: number; epoch: number; id?: string }>();
  const hint = user && desktop && shortcut?.generation === generation && shortcut.epoch === visit.epoch
    ? shortcut.id : undefined;
  const planner = /^\/trips\/[^/]+\/planner(?:\/|$)/.test(pathname);
  const community = /^\/community\/?$/.test(pathname);
  const tripWorkspace = /^\/trips\/[^/]+\/(planner|expenses|memories|members)(\/|$)/.test(pathname);
  const [compact,setCompact]=useState(initialCompact);
  const toggleLabel=t(compact ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên');
  const ToggleIcon=compact ? PanelLeftOpen : PanelLeftClose;
  function toggleSidebar(){
    setCompact(!compact);
    try { localStorage.setItem(sidebarKey,compact?'full':'compact'); } catch { /* Storage is optional. */ }
  }
  const [menu,setMenu] = useState<{button:HTMLButtonElement; visit:string; generation:number; closing?:boolean} | null>(null);
  const trigger = menu?.button;
  const sameVisit = !!menu && menu.generation===generation && menu.visit===locationKey && !!user;
  if (menu && !sameVisit) setMenu(null);
  const createOpen = sameVisit && !menu.closing;
  const glass=useGlassControls(!desktop,'.tm-mobile-bottom');
  const DockSurface=glass?.GlassProvider ?? 'div';
  const dock=useDock(locationKey,createOpen,desktop,!!glass);
  const [shellHost,setShellHost]=useState<HTMLDivElement|null>(null);
  const sections=useRef<HTMLElement>(null);
  useSelectionSlide(sections, pathname);
  function fold() {
    const reduce = !canMove();
    setMenu(previous => !previous || reduce ? null : { ...previous, closing: true });
  }
  useLayoutEffect(() => {
    if (!menu?.closing) return;
    // Also release a panel closed before it painted or while the tab was hidden.
    const timeout = window.setTimeout(() => setMenu(null), motion.fastMs + 60);
    return () => window.clearTimeout(timeout);
  }, [menu]);
  const panelRef = useRef<HTMLDivElement>(null);
  const action = useNavigationType();
  const opener = useRef<typeof menu>(null);
  useLayoutEffect(() => {
    // A history traversal can commit the new route before popstate reaches
    // the panel. Restore only the opener from the previous committed visit.
    const last = opener.current;
    opener.current = createOpen ? menu : null;
    if (action !== 'POP' || !last || last.visit === locationKey || last.generation !== generation) return;
    const frame = requestAnimationFrame(() => {
      if (last.button.offsetWidth && (document.activeElement === document.body || document.activeElement?.id === 'main-content'))
        last.button.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [action, locationKey, generation, createOpen, menu]);
  function toggleCreate(event:MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (createOpen) {
      event.currentTarget.focus({ preventScroll: true });
      fold();
    } else setMenu({button:event.currentTarget,visit:locationKey,generation});
  }
  useLayoutEffect(() => {
    if (!createOpen) return;
    const panel = panelRef.current;
    function align() {
      if (!panel || !trigger) return;
      if (!trigger.offsetWidth) {
        // Crossing the dock/topbar breakpoint replaces the opener.
        setMenu(null);
        const visible = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-create-trigger]'))
          .find(button => button.offsetWidth);
        visible?.focus({ preventScroll:true });
        return;
      }
      const anchor = trigger.getBoundingClientRect();
      // The visible viewport can be smaller than the layout viewport
      // (classic scrollbars, pinch zoom and the on-screen keyboard).
      const view = window.visualViewport;
      const root = document.documentElement;
      const style = getComputedStyle(panel);
      const inset = (side: string) => parseFloat(style.getPropertyValue('--safe-'+side)) || 0;
      const x = view?.offsetLeft ?? 0;
      const y = view?.offsetTop ?? 0;
      const start = x + inset('left') + 12;
      const end = Math.min(root.clientWidth, document.body.clientWidth, x+(view?.width ?? innerWidth)) - inset('right') - 12;
      const top = y + inset('top');
      const bottom = Math.min(root.clientHeight, y+(view?.height ?? innerHeight)) - inset('bottom');
      const high = Math.min(bottom,anchor.top);
      const low = Math.max(top,anchor.bottom);
      const above = high-top > bottom-low;
      const available = above ? high-top : bottom-low;
      const gap = available < 244 ? 4 : 10;
      const cap = Math.max(0,end-start);
      const rem = parseFloat(getComputedStyle(root).fontSize);
      const width = Math.min(cap,rem*14.25);
      // In the desktop feed the opener is halfway down a fixed sidebar.
      // Let the menu grow beside it, including in short landscape windows.
      const side = trigger.closest('.tm-shell[data-side] > .tm-topbar');
      if (side && anchor.right+gap+width <= end) {
        panel.dataset.compact = String(bottom-top < 15*rem);
        panel.style.width = width+'px';
        panel.style.maxHeight = Math.max(0,bottom-top-2*gap)+'px';
        panel.style.left = anchor.right+gap+'px';
        panel.style.bottom = 'auto';
        const middle = anchor.top+anchor.height/2;
        const y = Math.max(top+gap, Math.min(bottom-gap-panel.offsetHeight,middle-panel.offsetHeight/2));
        panel.style.top = y+'px';
        panel.style.setProperty('--origin-shift','0px');
        panel.style.transformOrigin = 'left '+(middle-y)+'px';
        return;
      }
      // Use the actual visible space, including when zoomed or in landscape.
      panel.dataset.compact = String(available < 15*rem);
      const center = anchor.left + anchor.width/2;
      const left = Math.max(start, Math.min(end-width,center-width/2));
      panel.style.width = width+'px';
      panel.style.maxHeight = Math.max(0,available-gap*2)+'px';
      panel.style.top = above ? 'auto' : low+gap+'px';
      panel.style.bottom = above ? root.clientHeight-high+gap+'px' : 'auto';
      panel.style.left = left+'px';
      panel.style.setProperty('--origin-shift',(above?gap:-gap)+'px');
      panel.style.transformOrigin = Math.max(0, Math.min(width,center-left))+'px '+(above ? 'bottom' : 'top');
    }
    align();
    const back = () => {
      trigger?.focus({ preventScroll: true });
      fold();
    };
    panel?.querySelector('a')?.focus({ preventScroll: true });
    // Rotation can clip the focused link without firing another focus
    // event. Scroll only this menu, leaving the feed at its current item.
    const reveal = () => {
      const link = document.activeElement;
      if (!panel || !(link instanceof HTMLAnchorElement) || !panel.contains(link)) return;
      const top = link.offsetTop;
      const bottom = top + link.offsetHeight;
      if (top - 4 < panel.scrollTop) panel.scrollTop = top - 4;
      else if (bottom + 4 > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom + 4 - panel.clientHeight;
    };
    const reflow = new ResizeObserver(reveal);
    if (panel) reflow.observe(panel);
    panel?.addEventListener('focusin', reveal);
    window.addEventListener('resize', align);
    window.addEventListener('scroll',align,{passive:true});
    const sidebar=trigger?.closest('.tm-topbar');
    sidebar?.addEventListener('scroll',align,{passive:true});
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize',align);
    viewport?.addEventListener('scroll',align);
    const outside = (event: Event) =>
      !trigger?.contains(event.target as Node) && !panel?.contains(event.target as Node);
    const dismiss = (event: FocusEvent) => {
      if (outside(event)) fold();
    };
    // Keep the first outside click from submitting, following a link or
    // focusing a field underneath. Keyboard Tab still moves focus normally.
    const hold = (event: PointerEvent) => {
      if (event.button !== 0 || !outside(event)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const cancel = (event: globalThis.MouseEvent) => {
      if (!outside(event)) return;
      event.preventDefault();
      event.stopPropagation();
      back();
    };
    const escape = (event: KeyboardEvent) => {
      if (panel && ['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const links = Array.from(panel.querySelectorAll('a'));
        const index = links.findIndex(link => link === document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 :
          (index + (event.key === 'ArrowUp' ? -1 : 1) + links.length) % links.length;
        links[next]?.focus({ preventScroll: true });
      }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); back(); }
    };
    document.addEventListener('pointerdown', hold, true);
    document.addEventListener('click', cancel, true);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      reflow.disconnect();
      panel?.removeEventListener('focusin', reveal);
      window.removeEventListener('resize', align);
      window.removeEventListener('scroll',align);
      sidebar?.removeEventListener('scroll',align);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('pointerdown', hold, true);
      document.removeEventListener('click', cancel, true);
      viewport?.removeEventListener('resize',align);
      viewport?.removeEventListener('scroll',align);
      document.removeEventListener('keydown', escape);
    };
  }, [createOpen,trigger]);
  const tabs = !desktop && <nav aria-label={t("Điều hướng chính")}>
    {([0,2,3,8] as const).map(index => <NavItem key={index} item={navigation[index]} />)}
  </nav>;
  const shell = (
    <div ref={setShellHost} className="tm-shell" data-overlay={overlay} data-community={community || undefined}
      data-companion={companionEnabled || undefined}
      data-side={compact ? 'compact' : 'full'}>
      <a className="tm-skip-link" href="#main-content">{t("Đến nội dung chính")}</a>
      <header className="tm-topbar">
        <section className="tm-side-head">
          <Link to="/community" aria-label="TripMate"><Brand compact={compact}/></Link>
          <button type="button" className="tm-icon-button tm-side-toggle" aria-label={toggleLabel}
            aria-expanded={!compact} aria-controls="tm-sections tm-shortcuts" title={toggleLabel}
            onClick={toggleSidebar}><ToggleIcon size={20} strokeWidth={1.8} aria-hidden/></button>
        </section>
        <nav id="tm-sections" ref={sections} aria-label={t("Điều hướng chính")}>
          {[0,2,3,1,4].map(i=><NavItem tooltip={compact} key={i} item={navigation[i]}/>)}
        </nav>
        <div id="tm-shortcuts">
          <NavItem tooltip item={navigation[7]} expanded={createOpen} onClick={user ? toggleCreate : undefined}/>
          {[5,6,8].map(i=><NavItem tooltip key={i} item={navigation[i]}/>)}
          {companionEnabled && desktop && !overlay && <HelpMenu sidebar/>}
          <NavItem tooltip item={navigation[9]}/>
        </div>
      </header>
      {!tripWorkspace && !/^\/(places|guides|u)\/[^/]+$/.test(pathname) && <header className="tm-mobile-utility">
        <Link to="/community" aria-label="TripMate"><Brand /></Link>
        <nav aria-label={t("Truy cập nhanh")}>
          {user && <NavLink to="/today" className="tm-nav-link tm-today-shortcut">{t("Hôm nay")}</NavLink>}
          {([4, 6, 5] as const).map(index => <NavItem key={index} item={navigation[index]} />)}
          {companionEnabled && !desktop && !overlay && <HelpMenu/>}
        </nav>
      </header>}
      {sameVisit && <div ref={panelRef} id="tm-create-actions" className="tm-create-popover tm-static-panel" role="region" aria-label={t("Tạo nội dung")}
        inert={!createOpen} onTransitionEnd={event => {
          if (!createOpen && event.target === event.currentTarget && event.propertyName === 'opacity') setMenu(null);
        }}>
        <CreateLinks floating/>
      </div>}
      {user && !visit.hidden && !overlay && !pathname.startsWith('/saved') &&
        <SavedNotice key={generation+':'+pathname} generation={generation}/>}
      <main className="tm-main" id="main-content" tabIndex={-1}>
        <DockHost.Provider value={desktop?null:shellHost}>
          <InboxHint.Provider value={visit.hidden ? null : hint}><Outlet /></InboxHint.Provider>
        </DockHost.Provider>
      </main>
      {desktop && user && !visit.hidden && tripWorkspace && !overlay &&
        <InboxShortcut chat={chat} generation={generation} epoch={visit.epoch} publish={setShortcut} />}
      {!desktop && <DockSurface ref={dock} data-planner={planner || undefined} data-glass-host="" className="tm-glass tm-glass-fallback tm-glass--floating-dock tm-mobile-bottom">
        {/* Keep real route links and a single gesture owner. The glass sits below them. */}
        {glass ? <glass.ToolbarGroup className="tm-dock-plate">{tabs}</glass.ToolbarGroup> : tabs}
        {!planner && (glass && user ? <glass.Button shape="circle" variant="prominent"
          tint={createOpen ? 'var(--tm-panel)' : 'var(--tm-accent)'} type="button" data-create-trigger
          className="tm-nav-link" aria-label={t(navigation[7].label)} aria-expanded={createOpen}
          aria-controls={createOpen ? 'tm-create-actions' : undefined} onClick={toggleCreate}>
          <Plus aria-hidden="true" size={24} />
        </glass.Button> : <NavItem item={navigation[7]} expanded={createOpen} onClick={user ? toggleCreate : undefined}/>)}
      </DockSurface>}
    </div>
  );
  return companionEnabled ? <LedgerHelpProvider>{shell}</LedgerHelpProvider> : shell;
}
