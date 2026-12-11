import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Bell, Ellipsis, MessageCircle, NotebookPen, PanelLeftClose, PanelLeftOpen, Route, SquarePen, UserRound } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import type { z } from 'zod';
import type { chatThread } from '@tripmate/api-contract/connection';
import { Brand, BrandIcon } from './Brand';
import { Avatar } from './Avatar';
import { ActionMenu } from './ActionMenu';
import { LiquidGlassSurface } from './LiquidGlassSurface';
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
  item: Entry; tooltip?: boolean; onClick?: (event: MouseEvent<HTMLAnchorElement>) => void; expanded?: boolean;
}) {
  const location = useLocation();
  return (
    <NavLink className="tm-nav-link" to={item.href} aria-label={item.label} aria-expanded={expanded} onClick={onClick}
      state={item.href === '/notifications' && location.pathname !== '/notifications'
        ? { from: location.pathname + location.search, background: location } : undefined}>
      {({ isActive }) => <>
        {tooltip && isActive && <LiquidGlassSurface className="tm-desktop-active" preset="nav-pill" aria-hidden="true" />}
        {'icon' in item ? <BrandIcon name={item.icon} selected={isActive} />
          : <item.Icon size={21} strokeWidth={1.75} aria-hidden="true" />}
        <span className="tm-nav-label">{item.label}</span>
        {tooltip && <span className="tm-nav-tooltip tm-glass-fallback" aria-hidden="true">{item.label}</span>}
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
  const [createAt, setCreateAt] = useState<{ left: number; top: number } | null>(null);
  const createRegion = useRef<HTMLDivElement>(null);
  const createOpen = createAt !== null;
  const compact = Boolean(overlay) || (autoCompact ? expandedOnRoute !== pathname : userCompact);
  const CollapseIcon = compact ? PanelLeftOpen : PanelLeftClose;
  const toggle = () => autoCompact ? setExpandedOnRoute(compact ? pathname : '') : setUserCompact(!userCompact);
  useEffect(() => {
    if (!createOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (!createRegion.current?.contains(event.target as Node)) setCreateAt(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCreateAt(null);
        createRegion.current?.querySelector('a')?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [createOpen]);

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
            {createAt && <LiquidGlassSurface preset="modal-surface" className="tm-create-popover" role="region" aria-label="Tạo nội dung" style={createAt}>
              {createActions.map(({ label, description, href, Icon }) => <Link to={href} key={href} aria-label={label} onClick={() => setCreateAt(null)}>
                <Icon size={19} aria-hidden="true" /><span><strong>{label}</strong><small>{description}</small></span>
              </Link>)}
            </LiquidGlassSurface>}
          </div> : <NavItem key={item.href} item={item} tooltip />)}
        </nav>
      </aside>
      <header className="tm-mobile-utility">
        <Link to="/community" aria-label="TripMate"><Brand /></Link>
        <nav aria-label="Truy cập nhanh">
          {([7, 5, 6] as const).map(index => <NavItem key={index} item={navigation[index]} />)}
          <ActionMenu label="Xem thêm" trigger={<Ellipsis size={20} />} className="tm-mobile-overflow">
            <Link to="/profile"><UserRound size={17} />Hồ sơ</Link>
            <Link to="/settings">Cài đặt</Link>
          </ActionMenu>
        </nav>
      </header>
      <main className="tm-main" id="main-content" tabIndex={-1}><Outlet /></main>
      {user && !pathname.startsWith('/inbox') && !overlay && <LiquidGlassSurface preset="floating-dock" className="tm-floating-inbox">
        <Link to="/inbox"><MessageCircle size={19} /> Tin nhắn
          {people.length > 0 && <span className="tm-inbox-avatars">{people.map(person => <Avatar key={person.handle} handle={person.handle} name={person.displayName} />)}</span>}
        </Link>
      </LiquidGlassSurface>}
      <LiquidGlassSurface className="tm-mobile-bottom" preset="nav-pill">
        <nav aria-label="Điều hướng chính">
          {navigation.slice(0, 5).map(item => <NavItem key={item.href} item={item} />)}
        </nav>
      </LiquidGlassSurface>
    </div>
  );
}
