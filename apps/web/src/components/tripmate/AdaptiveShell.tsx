import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { Bell, Ellipsis, MessageCircle, NotebookPen, PanelLeftClose, PanelLeftOpen, Route, SquarePen, UserRound } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import type { z } from 'zod';
import type { chatThread } from '@tripmate/api-contract/connection';
import { Brand, BrandIcon } from './Brand';
import { Modal } from './Controls';
import { Avatar } from './Avatar';
import { ActionMenu } from './ActionMenu';
import { useSession } from '@/lib/session';
import { useResource, type Page } from '@/lib/api';

export const navigation = [
  { label: 'Cộng đồng', href: '/community', icon: 'community' },
  { label: 'Hôm nay', href: '/today', icon: 'home' },
  { label: 'Khám phá', href: '/explore', icon: 'explore' },
  { label: 'Chuyến đi', href: '/trips', icon: 'journey' },
  { label: 'Đã lưu', href: '/saved', icon: 'bookmark' },
  { label: 'Tin nhắn', href: '/inbox', icon: 'message' },
  { label: 'Thông báo', href: '/notifications', Icon: Bell },
  { label: 'Tạo', href: '/create', icon: 'compose' },
  { label: 'Hồ sơ', href: '/profile', Icon: UserRound },
  { label: 'Xem thêm', href: '/settings', Icon: Ellipsis },
] as const;

type Entry = typeof navigation[number];

function NavItem({ item, tooltip, onClick, expanded }: {
  item: Entry; tooltip?: boolean; onClick?: (event: MouseEvent<HTMLButtonElement>) => void; expanded?: boolean;
}) {
  const location = useLocation();
  const prepare = item.href === '/notifications'
    ? () => { void import('@/features/Connections').catch(() => undefined); }
    : undefined;
  if (item.href === '/create' && onClick) return (
    <button type="button" className="tm-nav-link" aria-label={item.label} aria-expanded={expanded} onClick={onClick}>
      <BrandIcon name="compose" selected={!!expanded} />
      <span className="tm-nav-label">{item.label}</span>
      {tooltip && !expanded && <span className="tm-nav-tooltip tm-static-panel" aria-hidden="true">{item.label}</span>}
    </button>
  );
  return (
    <NavLink onFocus={prepare} onPointerEnter={prepare} className="tm-nav-link" to={item.href} aria-label={item.label}
      state={item.href === '/notifications' && location.pathname !== '/notifications'
        ? { from: location.pathname + location.search, background: location } : undefined}>
      {({ isActive }) => <>
        {tooltip && isActive && <div className="tm-desktop-active" aria-hidden="true" />}
        {'icon' in item ? <BrandIcon name={item.icon} selected={isActive} />
          : <item.Icon size={21} strokeWidth={1.75} aria-hidden="true" />}
        <span className="tm-nav-label">{item.label}</span>
        {tooltip && <span className="tm-nav-tooltip tm-static-panel" aria-hidden="true">{item.label}</span>}
      </>}
    </NavLink>
  );
}

const createActions = [
  { label: 'Viết bài', description: 'Chia sẻ trải nghiệm hoặc hỏi kinh nghiệm', href: '/community?create=post', Icon: SquarePen },
  { label: 'Tạo chuyến đi mới', description: 'Lên lịch trình và mời bạn đồng hành', href: '/trips/new', Icon: Route },
  { label: 'Tạo Living Guide', description: 'Chia sẻ cẩm nang từ trải nghiệm của bạn', href: '/guides/new', Icon: NotebookPen },
];

export function AdaptiveShell({ overlay }: { overlay?: 'notifications' }) {
  const { pathname } = useLocation();
  const user = useSession(state => state.user);
  const threads = useResource<Page<z.infer<typeof chatThread>>>(user ? '/v1/inbox' : null);
  const people = [...new Map(threads.data?.items.flatMap(thread =>
    (thread.kind === 'trip' ? thread.members.slice(1) : [thread.participant]).map(person => [person.handle, person] as const))).values()].slice(0, 3);
  const tripWorkspace = /^\/trips\/[^/]+\/(planner|expenses|memories|members)(\/|$)/.test(pathname);
  const autoCompact = Boolean(overlay) || tripWorkspace || /^\/(inbox|notifications)(\/|$)/.test(pathname);
  const [userCompact, setUserCompact] = useState(false);
  const [expandedOnRoute, setExpandedOnRoute] = useState('');
  const [mobileCreate, setMobileCreate] = useState(false);
  const [createAt, setCreateAt] = useState<{ left: number; top: number } | null>(null);
  const createRegion = useRef<HTMLDivElement>(null);
  const createOpen = createAt !== null;
  const compact = Boolean(overlay) || (autoCompact ? expandedOnRoute !== pathname : userCompact);
  const CollapseIcon = compact ? PanelLeftOpen : PanelLeftClose;
  const toggle = () => autoCompact ? setExpandedOnRoute(compact ? pathname : '') : setUserCompact(!userCompact);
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
    panel?.querySelector('a')?.focus({ preventScroll: true });
    window.addEventListener('resize', align);
    region?.parentElement?.addEventListener('scroll', align);
    const dismiss = (event: PointerEvent | FocusEvent) => {
      if (!createRegion.current?.contains(event.target as Node)) setCreateAt(null);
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
        setCreateAt(null);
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

  const choices = createActions.map(({ label, description, href, Icon }) => <Link to={href} key={href} aria-label={label}
    onClick={() => { setCreateAt(null); setMobileCreate(false); }}>
    <Icon size={19} aria-hidden="true" /><span><strong>{label}</strong><small>{description}</small></span>
  </Link>);
  return (
    <div className="tm-shell" data-compact={compact} data-overlay={overlay} data-trip-workspace={tripWorkspace}>
      <a className="tm-skip-link" href="#main-content">Đến nội dung chính</a>
      <aside className="tm-sidebar">
        <div className="tm-sidebar-brand">
          <Link to="/community" aria-label="TripMate"><Brand /></Link>
          <button type="button" className="tm-icon-button tm-collapse" aria-label={compact ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            aria-expanded={!compact} onClick={toggle}><CollapseIcon size={20} strokeWidth={1.75} /></button>
        </div>
        <nav className="tm-desktop-nav" aria-label="Điều hướng chính">
          {navigation.map(item => item.href === '/create' && user ? <div key={item.href} ref={createRegion} className="tm-create-anchor">
            <NavItem item={item} tooltip expanded={createOpen} onClick={event => {
              event.preventDefault();
              const anchor = event.currentTarget.getBoundingClientRect();
              setCreateAt(createOpen ? null : { left: anchor.right + 15, top: Math.max(12, Math.min(anchor.top, innerHeight - 250)) });
            }} />
            {createAt && <div className="tm-create-popover tm-static-panel" role="region" aria-label="Tạo nội dung" style={createAt}>
              {choices}
            </div>}
          </div> : <NavItem key={item.href} item={item} tooltip />)}
        </nav>
      </aside>
      <header className="tm-mobile-utility">
        <Link to="/community" aria-label="TripMate"><Brand /></Link>
        <nav aria-label="Truy cập nhanh">
          <NavItem item={navigation[7]} expanded={mobileCreate} onClick={user ? event => {
            event.preventDefault();
            setMobileCreate(true);
          } : undefined} />
          {([5, 6] as const).map(index => <NavItem key={index} item={navigation[index]} />)}
          <ActionMenu label="Xem thêm" trigger={<Ellipsis size={20} />} className="tm-mobile-overflow">
            <Link to="/profile"><UserRound size={17} />Hồ sơ</Link>
            <Link to="/settings">Cài đặt</Link>
          </ActionMenu>
        </nav>
      </header>
      {mobileCreate && <Modal title="Tạo nội dung" sheet className="tm-create-sheet" close={() => setMobileCreate(false)}>
        <div className="tm-create-options">{choices}</div>
      </Modal>}
      <main className="tm-main" id="main-content" tabIndex={-1}><Outlet /></main>
      {user && !pathname.startsWith('/inbox') && !overlay && <div className="tm-floating-inbox tm-static-panel">
        <Link to="/inbox"><MessageCircle size={19} /> Tin nhắn
          {people.length > 0 && <span className="tm-inbox-avatars">{people.map(person => <Avatar key={person.handle} handle={person.handle} name={person.displayName} />)}</span>}
        </Link>
      </div>}
      <div className="tm-mobile-bottom tm-glass tm-glass-fallback tm-glass--nav-pill">
        <nav aria-label="Điều hướng chính">
          {navigation.slice(0, 5).map(item => <NavItem key={item.href} item={item} />)}
        </nav>
      </div>
    </div>
  );
}
