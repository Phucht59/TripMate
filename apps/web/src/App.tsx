import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AdaptiveShell, navigation } from '@/components/tripmate/AdaptiveShell';
import { LiquidGlassSurface } from '@/components/tripmate/LiquidGlassSurface';
import { usePreferences } from '@/state/workspace';

const themes = [['dark', 'Tối'], ['light', 'Sáng'], ['system', 'Theo hệ thống']] as const;

function ThemeSync() {
  const theme = usePreferences(state => state.theme);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: light)');
    const apply = () => { document.documentElement.dataset.theme = theme === 'system' ? (media.matches ? 'light' : 'dark') : theme; };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  return null;
}

export function Screen({ title, children }: { title: string; children?: ReactNode }) {
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>{title}</h1></header>
    <div className="tm-screen-body">{children}</div>
  </section>;
}

function Settings() {
  const theme = usePreferences(state => state.theme);
  const setTheme = usePreferences(state => state.setTheme);
  return <Screen title="Cài đặt">
    <section className="tm-card">
      <h2>Giao diện</h2>
      <LiquidGlassSurface preset="segmented-bar" className="tm-theme-options" role="group" aria-label="Chế độ giao diện">
        {themes.map(([choice, label]) =>
          <button type="button" key={choice} aria-pressed={theme === choice} onClick={() => setTheme(choice)}>{label}</button>)}
      </LiquidGlassSurface>
    </section>
  </Screen>;
}

export function WorkspaceRoutes() {
  return <Routes>
    <Route element={<AdaptiveShell />}>
      <Route index element={<Navigate to="/community" replace />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/create" element={<Screen title="Tạo">
        <div className="tm-card tm-create-links">
          <Link to="/community?create=post">Viết bài</Link>
          <Link to="/trips/new">Tạo chuyến đi</Link>
          <Link to="/guides/new">Tạo Living Guide</Link>
        </div>
      </Screen>} />
      {navigation.filter(item => item.href !== '/settings' && item.href !== '/create').map(({ href, label }) =>
        <Route key={href} path={`${href}/*`} element={<Screen title={label} />} />)}
      <Route path="*" element={<Screen title="Không tìm thấy trang"><Link to="/community">Về Cộng đồng</Link></Screen>} />
    </Route>
  </Routes>;
}

export function App() {
  return (
    <BrowserRouter>
      <ThemeSync />
      <WorkspaceRoutes />
    </BrowserRouter>
  );
}
