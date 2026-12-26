import { noticeLink } from '@/lib/noticeReturn';
import '../../create-menu.css';
import { SavedNotice } from './SavedNotice';
import { usePageVisibility } from '@/lib/pageVisibility';
import { useDesktop } from '@/lib/useDesktop';
import { InboxHint } from '@/lib/inboxHint';
import { useTranslate } from '@/lib/language';
import { memo, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { Bell, Bookmark, Compass, Ellipsis, House, Luggage, Plus, Send, MessageCircle, NotebookPen, MapPin, Route, SquarePen, UserRound } from 'lucide-react';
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
  { label: 'Xem thêm', href: '/settings', Icon: Ellipsis },
] as const;

type Entry = typeof navigation[number];

function useChatLink() {
  const { pathname } = useLocation();
  const last = useWorkspace(state => state.lastChat);
  return last && !pathname.startsWith('/inbox') ? '/inbox/' + encodeURIComponent(last) : '/inbox';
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
  { label: 'Viết bài', description: 'Chia sẻ trải nghiệm hoặc hỏi kinh nghiệm', href: '/community?create=post', Icon: SquarePen, stamp: 'postcard' },
  { label: 'Bài viết gắn địa điểm', description: 'Chọn nơi bạn muốn kể', href: '/community?create=post&pick=place', Icon: MapPin, stamp: 'map' },
  { label: 'Tạo chuyến đi mới', description: 'Lên lịch trình và mời bạn đồng hành', href: '/trips/new', Icon: Route, stamp: 'case' },
  { label: 'Viết cẩm nang', description: 'Chia sẻ cẩm nang từ trải nghiệm của bạn', href: '/guides/new', Icon: NotebookPen, stamp: 'book' },
] as const;

// The four small drawings are decorative. The label remains the entire link
// name, also on devices where there is only room for compact text rows.
function CreateStamp({kind}: {kind: typeof createActions[number]['stamp']}) {
  return <svg className="tm-create-stamp" aria-hidden="true" viewBox="0 0 56 56" strokeLinejoin="round" strokeLinecap="round">
    {kind === 'postcard' && <g transform="rotate(-9 28 28)">
      <rect x="5" y="9" width="40" height="38" rx="5" fill="#fff8e9" stroke="#e8c7aa"/>
      <rect x="9" y="13" width="32" height="24" rx="2" fill="#ffc29b"/>
      <circle cx="30" cy="22" r="6" fill="#fff5ca"/>
      <path d="M9 26q6-5 13 1t19-2v10q0 2-2 2H11q-2 0-2-2Z" fill="#df6b45"/>
      <path d="M9 34q10-8 19-4t13 0v5q0 2-2 2H11q-2 0-2-2Z" fill="#733c49"/>
      <g transform="rotate(43 43 31)">
        <rect x="39" y="14" width="8" height="30" rx="2" fill="#ef8538"/>
        <path d="M39 20h8v4h-8Z" fill="#fcddb7"/>
        <path d="M39 43h8l-4 8Z" fill="#efc79b"/><path d="M41 47h4l-2 4Z" fill="#453341"/>
        <path d="M44 25v17" stroke="#c35027" strokeWidth="2"/>
      </g>
    </g>}
    {kind === 'map' && <g transform="rotate(6 28 28)">
      <path d="M5 18l15-5 15 5 15-5v31l-15 5-15-5-15 5Z" fill="#83cebd"/>
      <path d="M20 13l15 5v31l-15-5Z" fill="#439e97"/>
      <path d="M5 42l14-13 19 9 12-10M11 16l6 13m12 5-3 12" fill="none" stroke="#fff2cb" strokeWidth="3.4"/>
      <ellipse cx="33" cy="35" rx="7" ry="2.3" fill="#204857" opacity=".35"/>
      <path d="M33 35c-3-4-11-11-11-18a11 11 0 0 1 22 0c0 7-8 14-11 18Z" fill="#ed633f" stroke="#fff4df" strokeWidth="1.3"/>
      <circle cx="33" cy="17" r="4.5" fill="#fff6de"/>
    </g>}
    {kind === 'case' && <g transform="rotate(-7 28 28)">
      <path d="M22 17V7h12v10M17 45v4m22-4v4" stroke="var(--tm-ink-secondary)" strokeWidth="4" fill="none"/>
      <rect x="9" y="14" width="38" height="33" rx="7" fill="#cb4b25"/>
      <rect x="9" y="14" width="38" height="29" rx="7" fill="#ff9054"/>
      <path d="M17 19v19m7-19v19m7-19v19m7-19v19" stroke="#de5a2e" strokeWidth="2.4"/>
      <path d="M33 9l5 13" stroke="#714943" strokeWidth="2"/>
      <path d="M30 23l4-5h7l6 12-12 5Z" fill="#ffebac"/>
      <circle cx="37" cy="22" r="1.6" fill="#95502c"/>
    </g>}
    {kind === 'book' && <g transform="rotate(9 28 28)">
      <rect x="11" y="8" width="36" height="42" rx="5" fill="#434a83"/>
      <rect x="13" y="9" width="33" height="39" rx="3" fill="#ffedc4"/>
      <path d="M34 40v13l4-3 4 3V40Z" fill="#f87e48"/>
      <rect x="9" y="6" width="36" height="39" rx="4" fill="#8489d6"/>
      <path d="M15 6v39" stroke="#525c9e" strokeWidth="2"/>
      <circle cx="30" cy="22" r="8" fill="#e0e5ff"/>
      <path d="M35 16l-3 8-7 4 3-8Z" fill="#475284"/>
      <path d="M23 36h14" stroke="#e8ebff" strokeWidth="2.4"/>
    </g>}
  </svg>;
}

export function CreateLinks({ dismiss }: { dismiss?: () => void }) {
  const t = useTranslate();
  return createActions.map(({ label, description, href, Icon, stamp }) => <Link to={href} key={href} aria-label={t(label)}
    onClick={dismiss}>
    {dismiss ? <CreateStamp kind={stamp}/> : <Icon size={19} aria-hidden="true"/>}
    <span><strong>{t(label)}</strong><small>{t(description)}</small></span>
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
  const tripWorkspace = /^\/trips\/[^/]+\/(planner|expenses|memories|members)(\/|$)/.test(pathname);
  const [menu,setMenu] = useState<{button:HTMLButtonElement; visit:string; generation:number; closing?:boolean} | null>(null);
  const trigger = menu?.button;
  const sameVisit = !!menu && menu.generation===generation && menu.visit===locationKey && !!user;
  if (menu && !sameVisit) setMenu(null);
  const createOpen = sameVisit && !menu.closing;
  function fold() {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setMenu(previous => !previous || reduce ? null : { ...previous, closing: true });
  }
  useLayoutEffect(() => {
    if (!menu?.closing) return;
    // Also release a panel closed before it painted or while the tab was hidden.
    const timeout = window.setTimeout(() => setMenu(null), 200);
    return () => window.clearTimeout(timeout);
  }, [menu]);
  const panelRef = useRef<HTMLDivElement>(null);
  const action = useNavigationType();
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  useLayoutEffect(() => {
    const prior = previousPath.current;
    previousPath.current = pathname;
    const node = main.current;
    if (!node || prior === pathname || overlay || action === 'REPLACE' ||
        matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    // Scope motion to a route change. Typing, filters and delayed refreshes
    // must never replay it. Leave fixed chrome and scroll restoration alone.
    const tabs = ['/community', '/explore', '/trips', '/profile', '/today', '/saved'];
    node.dataset.arrival = tabs.includes(prior) && tabs.includes(pathname) ? 'tab'
      : action === 'POP' ? 'back' : 'forward';
    const clear = () => { delete node.dataset.arrival; };
    const timer = window.setTimeout(clear, 550);
    return () => { window.clearTimeout(timer); clear(); };
  }, [action, pathname, overlay]);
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
      const width = Math.min(cap,rem*22);
      // Use the actual visible space, including when zoomed or in landscape.
      panel.dataset.compact = String(available < 22*rem || width < 21.5*rem);
      panel.dataset.narrow = String(width < 14*rem);
      const center = anchor.left + anchor.width/2;
      const left = Math.max(start, Math.min(end-width,center-width/2));
      panel.style.width = width+'px';
      panel.style.maxHeight = Math.max(0,available-gap*2)+'px';
      panel.style.top = above ? 'auto' : low+gap+'px';
      panel.style.bottom = above ? root.clientHeight-high+gap+'px' : 'auto';
      panel.style.left = left+'px';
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
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('pointerdown', hold, true);
      document.removeEventListener('click', cancel, true);
      viewport?.removeEventListener('resize',align);
      viewport?.removeEventListener('scroll',align);
      document.removeEventListener('keydown', escape);
    };
  }, [createOpen,trigger]);
  return (
    <div className="tm-shell" data-overlay={overlay} data-trip-workspace={tripWorkspace}>
      <a className="tm-skip-link" href="#main-content">{t("Đến nội dung chính")}</a>
      <header className="tm-topbar">
        <Link to="/community" aria-label="TripMate"><Brand /></Link>
        <nav aria-label={t("Điều hướng chính")}>
          {[0,2,3,1,4].map(i=><NavItem key={i} item={navigation[i]}/>)}
        </nav>
        <div>
          <NavItem tooltip item={navigation[7]} expanded={createOpen} onClick={user ? toggleCreate : undefined}/>
          {[5,6,8,9].map(i=><NavItem tooltip key={i} item={navigation[i]}/>)}
        </div>
      </header>
      {!tripWorkspace && !/^\/(places|guides|u)\/[^/]+$/.test(pathname) && <header className="tm-mobile-utility">
        <Link to="/community" aria-label="TripMate"><Brand /></Link>
        <nav aria-label={t("Truy cập nhanh")}>
          {user && <NavLink to="/today" className="tm-nav-link tm-today-shortcut">{t("Hôm nay")}</NavLink>}
          {([4, 6, 5] as const).map(index => <NavItem key={index} item={navigation[index]} />)}
        </nav>
      </header>}
      {sameVisit && <div className="tm-create-veil" aria-hidden="true" data-closing={!createOpen}/>}
      {sameVisit && <div ref={panelRef} id="tm-create-actions" className="tm-create-popover tm-static-panel" role="region" aria-label={t("Tạo nội dung")}
        inert={!createOpen} onTransitionEnd={event => {
          if (!createOpen && event.target === event.currentTarget && event.propertyName === 'opacity') setMenu(null);
        }}>
        <CreateLinks dismiss={()=>setMenu(null)}/>
      </div>}
      {user && !visit.hidden && !overlay && !pathname.startsWith('/saved') &&
        <SavedNotice key={generation+':'+pathname} generation={generation}/>}
      <main ref={main} className="tm-main" id="main-content" tabIndex={-1}>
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
          <NavItem item={navigation[3]} />
          <NavItem item={navigation[8]} />
        </nav>
        <NavItem item={navigation[7]} expanded={createOpen} onClick={user ? toggleCreate : undefined}/>
      </div>
    </div>
  );
}
