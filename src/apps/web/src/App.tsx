import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { NotificationsPage } from '@/features/Notifications';
import { AdaptiveShell } from '@/components/tripmate/AdaptiveShell';
import { SettingsLayout, ThemePicker } from '@/components/tripmate/SettingsLayout';
import { usePreferences } from '@/state/workspace';
import { Message } from '@/components/tripmate/Controls';
import { api, useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useDesktop } from '@/lib/useDesktop';
import { AuthPage, OTPPage, ResetPage, signOutAccount } from '@/features/Account';

const CommunityPage = routePage(() => import('@/features/Community').then(m => m.CommunityPage));
const PostDetailPage = routePage(() => import('@/features/Community').then(m => m.PostDetailPage));
const ExplorePage = routePage(() => import('@/features/Explore').then(m => m.ExplorePage));
const GuideEditorPage = routePage(() => import('@/features/Explore').then(m => m.GuideEditorPage));
const GuidePage = routePage(() => import('@/features/Explore').then(m => m.GuidePage));
const PlacePage = routePage(() => import('@/features/Explore').then(m => m.PlacePage));
function routePage(load: () => Promise<ComponentType>) {
  const Page = lazy<ComponentType>(() => load().then(component => ({ default: component }), () => ({
    default: () => <div role="alert" className="tm-message">Không tải được trang.
      <button type="button" className="tm-button" onClick={() => window.location.reload()}>Tải lại</button>
    </div>,
  })));
  return function DeferredPage() {
    return <Suspense fallback={<Message loading />}><Page /></Suspense>;
  };
}

const ProfilePage = routePage(() => import('@/features/Library').then(m => m.ProfilePage));
const SavedPage = routePage(() => import('@/features/Library').then(m => m.SavedPage));
const PrivacyPage = routePage(() => import('@/features/Privacy').then(m => m.PrivacyPage));
const TodayPage = routePage(() => import('@/features/Trips').then(m => m.TodayPage));
const TripCreatePage = routePage(() => import('@/features/Trips').then(m => m.TripCreatePage));
const TripsPage = routePage(() => import('@/features/Trips').then(m => m.TripsPage));
const TripWorkspace = routePage(() => import('@/features/Trips').then(m => m.TripWorkspace));
const PlannerPage = routePage(() => import('@/features/Planner').then(m => m.PlannerPage));
const ExpensesPage = routePage(() => import('@/features/Expenses').then(m => m.ExpensesPage));
const MemoriesPage = routePage(() => import('@/features/TripMemories').then(m => m.MemoriesPage));
const InboxPage = routePage(() => import('@/features/Connections').then(m => m.InboxPage));
const InvitePage = routePage(() => import('@/features/Connections').then(m => m.InvitePage));
const MembersPage = routePage(() => import('@/features/Connections').then(m => m.MembersPage));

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
  const user = useSession(state => state.verified ? state.user : null);
  return <SettingsLayout title="Cài đặt">
    <div className="tm-settings-grid">
      <section className="tm-card">
        <h2>Giao diện</h2>
        <ThemePicker />
      </section>
      <section className="tm-card tm-stack">
        <h2>Tài khoản và quyền riêng tư</h2>
        <Link to="/settings/privacy" className="tm-button">Quyền riêng tư</Link>
        {user ? <button className="tm-button" type="button" onClick={() => void signOutAccount()}>Đăng xuất</button>
          : <Link to="/auth" className="tm-button">Đăng nhập</Link>}
      </section>
    </div>
  </SettingsLayout>;
}

async function loadAccount(path: string, signal: AbortSignal) {
  const account = await api<{ profile: unknown }>(path, { signal });
  if (account.profile !== null) return account;
  const profile = await api('/v1/account/onboarding', { method: 'POST', body: { automatic: true }, signal });
  return { profile };
}

function SessionGate({ requireUser = false }: { requireUser?: boolean }) {
  const { user, ready, verified, generation } = useSession();
  const { pathname, search } = useLocation();
  const account = useResource<{ profile: unknown }>(ready && user && verified && !requireUser ? '/v1/account' : null, loadAccount);
  const state = { returnTo: pathname + search };
  if (!ready) return <Screen title="TripMate"><Message loading /></Screen>;
  if (requireUser && user && !verified) return <Navigate to="/auth/otp" state={state} replace />;
  if (requireUser && !user) return <Navigate to="/auth" state={state} replace />;
  if (account.loading) return <Screen title="TripMate"><Message loading /></Screen>;
  if (account.error && pathname !== '/settings/privacy') return <Screen title="TripMate">
    <Message error={account.error} retry={account.refresh} />
    <button type="button" className="tm-button" onClick={() => void signOutAccount()}>Đổi tài khoản</button>
  </Screen>;
  return <Outlet key={generation} />;
}

export function WorkspaceRoutes() {
  const location = useLocation();
  const desktop = useDesktop();
  const user = useSession(state => state.verified ? state.user : null);
  const verified = useSession(state => state.verified);
  const notices = desktop && location.pathname === '/notifications' && user && verified;
  const detail = /^\/posts\/[^/]+$/.test(location.pathname);
  const background = notices || detail ? location.state?.background : undefined;
  const underlay = (notices || detail) && (background?.pathname?.startsWith('/') && !/^\/(notifications|posts)(\/|$)/.test(background.pathname)
    ? background : '/community');
  return <>
  <Routes location={underlay || location}>
    <Route path="/auth" element={<AuthPage />} />
    <Route path="/auth/otp" element={<OTPPage />} />
    <Route path="/auth/reset" element={<ResetPage />} />
    <Route path="/onboarding" element={<Navigate to="/" replace />} />
    <Route element={<SessionGate />}>
      <Route element={<AdaptiveShell overlay={notices ? 'notifications' : undefined} />}>
        <Route index element={<Navigate to={user && verified ? "/community" : "/auth"} replace />} />
        <Route path="/community" element={<CommunityPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/search" element={<ExplorePage />} />
        <Route path="/places/:placeId" element={<PlacePage />} />
        <Route path="/guides/:guideId" element={<GuidePage />} />
        <Route path="/posts/:postId" element={<PostDetailPage />} />
        <Route path="/u/:handle" element={<ProfilePage />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/privacy" element={<PrivacyPage />} />
        <Route element={<SessionGate requireUser />}>
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/saved/:collectionId?" element={<SavedPage />} />
          <Route path="/today" element={<TodayPage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/trips/new" element={<TripCreatePage />} />
          <Route path="/trips/:tripId" element={<TripWorkspace />}>
            <Route index element={<Navigate to="planner" replace />} />
            <Route path="planner" element={<PlannerPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="memories" element={<MemoriesPage />} />
            <Route path="members" element={<MembersPage />} />
          </Route>
          <Route path="/guides/new" element={<GuideEditorPage />} />
          <Route path="/create" element={<Screen title="Tạo">
            <div className="tm-card tm-create-links">
              <Link to="/community?create=post">Viết bài</Link>
              <Link to="/trips/new">Tạo chuyến đi</Link>
              <Link to="/guides/new">Tạo Living Guide</Link>
            </div>
          </Screen>} />
          <Route path="/inbox/:threadId?" element={<InboxPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/invites/:token" element={<InvitePage />} />
        </Route>
        <Route path="*" element={<Screen title="Không tìm thấy trang"><Link to="/community">Về Cộng đồng</Link></Screen>} />
      </Route>
    </Route>
  </Routes>
  {(notices || detail) && <Routes>
    <Route path="/notifications" element={<NotificationsPage />} />
    <Route path="/posts/:postId" element={<PostDetailPage />} />
  </Routes>}
  </>;
}

export function App() {
  return (
    <BrowserRouter>
      <ThemeSync />
      <WorkspaceRoutes />
    </BrowserRouter>
  );
}
