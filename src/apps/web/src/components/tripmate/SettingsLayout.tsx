import {useBeta} from '@/lib/useBeta';
import { noticeLink } from '@/lib/noticeReturn';
import { useTaskNotices } from '@/lib/useTaskNotices';
import { useLanguage,useTranslate } from '@/lib/language';
import type { ReactNode } from 'react';
import { ArrowLeft, Bell, BellRing, Flag, MessageSquareHeart, Palette, ShieldCheck } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useSession } from '@/lib/session';
import { usePreferences } from '@/state/workspace';

const themes = [['dark', 'Tối'], ['light', 'Sáng'], ['system', 'Hệ thống']] as const;

export function ThemePicker() {
  const t = useTranslate();
  const theme = usePreferences(state => state.theme);
  const setTheme = usePreferences(state => state.setTheme);
  return <div className="tm-segments tm-theme-options tm-appearance" role="group" aria-label={t("Chế độ giao diện")}>
    {themes.map(([choice, label]) => <button type="button" key={choice} aria-pressed={theme === choice} onClick={() => setTheme(choice)}>
      <span className="tm-theme-example" data-palette={choice} aria-hidden="true"><i/><i/><i/></span>
      <span>{t(label)}</span>
    </button>)}
  </div>;
}

export function SettingsLayout({ title, children }: { title: string; children: ReactNode }) {
  const t = useTranslate();
  const user = useSession(state => state.verified ? state.user : null);
  const location=useLocation();
  const detail = location.pathname !== '/settings';
  const invitation = location.pathname==='/settings/privacy' && location.hash==='#beta';
  const PrivacyLink=invitation?Link:NavLink;
  const tasks=useTaskNotices();
  const ineligible=useBeta(s=>s.data?.ineligible);
  const lang=useLanguage(s=>s.language);
  const theme=usePreferences(s=>s.theme);
  return <section className="tm-screen tm-settings-shell" data-detail={detail}>
    <aside className="tm-settings-nav">
      {!detail && <h1 className="tm-settings-nav-title">{title}</h1>}
      <nav aria-label={t("Mục cài đặt")}>
        <NavLink to="/settings" end><Palette size={19} /><span>{t("Giao diện và tài khoản")}<small aria-hidden>{t(themes.find(([id])=>id===theme)?.[1]??'Hệ thống')} · {lang==='vi'?'Tiếng Việt':'English'}</small></span></NavLink>
        <PrivacyLink to="/settings/privacy"><ShieldCheck size={19} /><span>{t("Quyền riêng tư và dữ liệu")}<small aria-hidden>{t('Kỷ niệm riêng tư mặc định')}</small></span></PrivacyLink>
        {user && <NavLink to="/settings/notifications"><BellRing size={19}/><span>{t("Chọn thông báo muốn nhận")}<small aria-hidden>{tasks.enabled?t('Nhắc việc nhóm')+' · '+tasks.time:t('Đã tắt nhắc việc nhóm')}</small></span></NavLink>}
        {(!user || !ineligible) && <Link to="/settings/privacy#beta" aria-current={invitation?'page':undefined}><MessageSquareHeart size={19}/><span>{lang==='en'?'TripMate public beta':'Trải nghiệm thử TripMate'}<small>{lang==='en'?'Opt in and rate features':'Tham gia và góp ý từng tính năng'}</small></span></Link>}
        {user && <Link to="/settings/privacy#reports"><Flag size={19} />{t("Báo cáo vi phạm")}</Link>}
      </nav>
    </aside>
    {/* Native fragment navigation must keep the invitation title in view. */}
    <div id={invitation?'beta':undefined} className="tm-screen-body tm-settings-content tm-stack">
      {detail && <header><Link className="tm-inline-action tm-settings-back" to="/settings"><ArrowLeft size={16} />{t("Cài đặt")}</Link><h1>{title}</h1></header>}
      {location.pathname==='/settings/notifications' && user && <Link className="tm-inline-action" to="/notifications" {...noticeLink(location,'settings')}><Bell size={19}/>{t("Mở hộp thông báo")}</Link>}
      {children}
      {!detail && <details><summary>{t("Thông tin bản quyền")}</summary>    <small>{t("Địa danh từ")} <a href="https://www.geonames.org/export/" rel="noreferrer" target="_blank">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer" target="_blank">CC BY 4.0</a> {t("· Đã chọn lọc và chuẩn hóa")}</small></details>}
    </div>
  </section>;
}

export function NotificationSettings(){
  const t=useTranslate();
  const tasks=useTaskNotices();
  return <SettingsLayout title={t("Chọn thông báo muốn nhận")}>
    <div className="tm-stack">
      <label className="tm-check tm-task-notices">
        <input type="checkbox" checked={tasks.enabled} onChange={event=>tasks.change(event.target.checked)}/>
        {t('Hiện nhắc việc nhóm trên thiết bị này')}
      </label>
      <label className="tm-form">{t('Giờ ưu tiên việc đến hạn')}
        <input type="time" name="taskReminderTime" value={tasks.time} disabled={!tasks.enabled}
          onChange={event=>tasks.reschedule(event.target.value)}/>
      </label>
      <p className="tm-muted">{t('Theo múi giờ chuyến đi. Việc đến hạn được đưa lên đầu khi mở hộp thông báo. Không cần quyền thông báo của trình duyệt.')}</p>
      <p className="tm-muted">{t('Chỉ áp dụng cho hộp thông báo của tài khoản này trên trình duyệt đang dùng.')}</p>
    </div>
  </SettingsLayout>;
}
