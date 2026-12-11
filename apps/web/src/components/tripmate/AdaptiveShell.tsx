import { useState } from 'react';
import { Bell, Ellipsis, PanelLeftClose, PanelLeftOpen, UserRound } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Brand, BrandIcon } from './Brand';
import { LiquidGlassSurface } from './LiquidGlassSurface';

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

function NavItem({ item, tooltip }: { item: Entry; tooltip?: boolean }) {
  const location = useLocation();
  return (
    <NavLink className="tm-nav-link" to={item.href} aria-label={item.label} state={item.href === '/notifications' && location.pathname !== '/notifications'
      ? { from: location.pathname + location.search } : undefined}>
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

export function AdaptiveShell() {
  const { pathname } = useLocation();
  const autoCompact = /^\/(inbox|notifications)(\/|$)|^\/trips\/[^/]+\/(planner|expenses)(\/|$)/.test(pathname);
  const [userCompact, setUserCompact] = useState(false);
  const [expandedOnRoute, setExpandedOnRoute] = useState('');
  const compact = autoCompact ? expandedOnRoute !== pathname : userCompact;
  const CollapseIcon = compact ? PanelLeftOpen : PanelLeftClose;
  const toggle = () => autoCompact ? setExpandedOnRoute(compact ? pathname : '') : setUserCompact(!userCompact);

  return (
    <div className="tm-shell" data-compact={compact}>
      <a className="tm-skip-link" href="#main-content">Đến nội dung chính</a>
      <aside className="tm-sidebar">
        <div className="tm-sidebar-brand">
          <Link to="/community" aria-label="TripMate"><Brand /></Link>
          <button type="button" className="tm-icon-button tm-collapse" aria-label={compact ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            aria-expanded={!compact} onClick={toggle}><CollapseIcon size={20} strokeWidth={1.75} /></button>
        </div>
        <nav className="tm-desktop-nav" aria-label="Điều hướng chính">
          {navigation.map(item => <NavItem key={item.href} item={item} tooltip />)}
        </nav>
      </aside>
      <header className="tm-mobile-utility">
        <Link to="/community" aria-label="TripMate"><Brand /></Link>
        <nav aria-label="Truy cập nhanh">
          {([7, 5, 6, 8, 9] as const).map(index => <NavItem key={index} item={navigation[index]} />)}
        </nav>
      </header>
      <main className="tm-main" id="main-content" tabIndex={-1}><Outlet /></main>
      <LiquidGlassSurface className="tm-mobile-bottom" preset="nav-pill">
        <nav aria-label="Điều hướng chính">
          {navigation.slice(0, 5).map(item => <NavItem key={item.href} item={item} />)}
        </nav>
      </LiquidGlassSurface>
    </div>
  );
}
