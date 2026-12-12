import type { ReactNode } from 'react';
import { ArrowLeft, Bell, Flag, Palette, ShieldCheck } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useSession } from '@/lib/session';
import { usePreferences } from '@/state/workspace';
import { LiquidGlassSurface } from './LiquidGlassSurface';

const themes = [['dark', 'Tối'], ['light', 'Sáng'], ['system', 'Theo hệ thống']] as const;

export function ThemePicker() {
  const theme = usePreferences(state => state.theme);
  const setTheme = usePreferences(state => state.setTheme);
  return <LiquidGlassSurface preset="segmented-bar" className="tm-theme-options" role="group" aria-label="Chế độ giao diện">
    {themes.map(([choice, label]) => <button type="button" key={choice} aria-pressed={theme === choice} onClick={() => setTheme(choice)}>{label}</button>)}
  </LiquidGlassSurface>;
}

export function SettingsLayout({ title, children }: { title: string; children: ReactNode }) {
  const user = useSession(state => state.user);
  const detail = useLocation().pathname !== '/settings';
  return <section className="tm-screen tm-settings-shell" data-detail={detail}>
    <aside className="tm-settings-nav">
      <p className="tm-settings-nav-title">Cài đặt &amp; Quyền riêng tư</p>
      <nav aria-label="Mục cài đặt">
        <NavLink to="/settings" end><Palette size={19} />Giao diện &amp; Tài khoản</NavLink>
        <NavLink to="/settings/privacy"><ShieldCheck size={19} />Quyền riêng tư &amp; Dữ liệu</NavLink>
        {user && <><Link to="/notifications"><Bell size={19} />Thông báo</Link>
        <Link to="/settings/privacy#reports"><Flag size={19} />Báo cáo vi phạm</Link></>}
      </nav>
    </aside>
    <div className="tm-screen-body tm-settings-content tm-stack">
      <header>{detail && <Link className="tm-inline-action tm-settings-back" to="/settings"><ArrowLeft size={16} />Cài đặt</Link>}<h1>{title}</h1></header>
      {children}
    </div>
  </section>;
}
