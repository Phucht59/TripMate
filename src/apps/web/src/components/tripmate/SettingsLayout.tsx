import { useTranslate } from '@/lib/language';
import type { ReactNode } from 'react';
import { ArrowLeft, Bell, Flag, Palette, ShieldCheck } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useSession } from '@/lib/session';
import { usePreferences } from '@/state/workspace';

const themes = [['dark', 'Tối'], ['light', 'Sáng'], ['system', 'Theo hệ thống']] as const;

export function ThemePicker() {
  const t = useTranslate();
  const theme = usePreferences(state => state.theme);
  const setTheme = usePreferences(state => state.setTheme);
  return <div className="tm-segments tm-theme-options tm-appearance" role="group" aria-label={t("Chế độ giao diện")}>
    {themes.map(([choice, label]) => <button type="button" key={choice} aria-pressed={theme === choice} onClick={() => setTheme(choice)}>{t(label)}</button>)}
  </div>;
}

export function SettingsLayout({ title, children }: { title: string; children: ReactNode }) {
  const t = useTranslate();
  const user = useSession(state => state.verified ? state.user : null);
  const detail = useLocation().pathname !== '/settings';
  return <section className="tm-screen tm-settings-shell" data-detail={detail}>
    <aside className="tm-settings-nav">
      {!detail && <h1 className="tm-settings-nav-title">{title}</h1>}
      <nav aria-label={t("Mục cài đặt")}>
        <NavLink to="/settings" end><Palette size={19} />{t("Giao diện và tài khoản")}</NavLink>
        <NavLink to="/settings/privacy"><ShieldCheck size={19} />{t("Quyền riêng tư và dữ liệu")}</NavLink>
        {user && <><Link to="/notifications"><Bell size={19} />{t("Thông báo")}</Link>
        <Link to="/settings/privacy#reports"><Flag size={19} />{t("Báo cáo vi phạm")}</Link></>}
      </nav>
    </aside>
    <div className="tm-screen-body tm-settings-content tm-stack">
      {detail && <header><Link className="tm-inline-action tm-settings-back" to="/settings"><ArrowLeft size={16} />{t("Cài đặt")}</Link><h1>{title}</h1></header>}
      {children}
      {!detail && <details><summary>{t("Thông tin bản quyền")}</summary>    <small>{t("Địa danh từ")} <a href="https://www.geonames.org/export/" rel="noreferrer" target="_blank">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer" target="_blank">CC BY 4.0</a> {t("· Đã chọn lọc và chuẩn hóa")}</small></details>}
    </div>
  </section>;
}
