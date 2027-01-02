import {ServiceDelay} from '@/components/tripmate/ServiceDelay';
import {ChevronLeft} from 'lucide-react';
import {useNavigate} from 'react-router-dom';
import { noticeBackground, useNoticeReturn, closeNotices } from '@/lib/noticeReturn';
import { LanguagePicker } from '@/components/tripmate/LanguagePicker';
import { useTranslate } from '@/lib/language';
import { prepareWorkspaceStyle, workspaceStyleLink } from '@/lib/workspaceStyle';
import { prepareExploreAfterCover, prepareNavigation, routeCode } from '@/lib/routeCode';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState, type ComponentType, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation, useMatch } from 'react-router-dom';
import { PostOutbox } from '@/components/tripmate/PostOutbox';
import { CommunityRoute, OpeningFeed, createFeedEntry, type FirstFeed } from '@/features/CommunityRoute';
import { SavedRoute } from '@/features/SavedRoute';
import { useNavigationMotion } from '@/components/tripmate/useNavigationMotion';
import { AdaptiveShell, CreateLinks } from '@/components/tripmate/AdaptiveShell';
import { SettingsLayout, ThemePicker, NotificationSettings } from '@/components/tripmate/SettingsLayout';
import { usePreferences, useWorkspace } from '@/state/workspace';
import { Message, Modal } from '@/components/tripmate/Controls';
import { api, useResource, TripMateError } from '@/lib/api';
import { prepareDirectPost } from '@/lib/postOpen';
import { useSocialAccessSignals } from '@/lib/socialAccess';
import { useSession } from '@/lib/session';
import { OpeningProfile, ProfilePostOverlay, FirstAccount, type EntryAccount, type DisplayProfile } from '@/lib/openingProfile';
import {companionEnabled} from '@/lib/companion';
import { useDesktop } from '@/lib/useDesktop';
import { AuthPage, OTPPage, ResetPage, signOutAccount } from '@/features/Account';

function PageLoadError() {
  const t = useTranslate();
  return <div role="alert" className="tm-message">{t("Không tải được trang.")}
    <button type="button" className="tm-button" onClick={() => window.location.reload()}>{t("Tải lại")}</button>
  </div>;
}
// Resolve each code chunk once. A sibling route can render immediately
// without retaining the previous component, actor data or permission state.
function routeGroup<K extends string>(load: () => Promise<Record<K, ComponentType>>) {
  const code = routeCode(load);
  function route(name: K) {
    const Boundary = lazy(async () => {
      try {
        return { default: (await code.prepare())[name] as ComponentType };
      } catch {
        return { default: PageLoadError };
      }
    });
    return function DeferredPage({pending}:{pending?:ReactNode}={}) {
      // Keep the same component identity throughout edits and shell rerenders.
      const [Page] = useState<ComponentType>(() => code.current()?.[name] ?? Boundary);
      return <Suspense fallback={pending ?? <Message loading />}><Page /></Suspense>;
    };
  }
  return Object.assign(route, { prepare: code.prepare, current: code.current });
}

const noticesRoute = routeGroup<'NotificationsPage'>(() => import('@/features/Notifications'));
const NoticeContent=noticesRoute('NotificationsPage');
function NotificationsPage(){
  const t=useTranslate();
  const desktop=useDesktop();
  const navigate=useNavigate();
  const {state}=useLocation();
  const close=()=>closeNotices(navigate,state);
  // Mount the desktop dialog once, independently of the data and code download.
  if(desktop)return <Modal title={t("Thông báo")} className="tm-notice-drawer" preset="inspector-panel" drawer close={close}><NoticeContent/></Modal>;
  return <NoticeContent pending={<section className="tm-screen tm-notice-page">
    <header className="tm-page-header tm-notifications-heading">
      <button type="button" className="tm-icon-button" aria-label={t('Đóng thông báo')} onClick={close}><ChevronLeft size={21}/></button>
      <h1>{t("Thông báo")}</h1>
    </header><Message loading/>
  </section>}/>;
}
const communityRoute = routeGroup<'CommunityPage' | 'PostDetailPage'>(() => import('@/features/Community'));
const CommunityPage = communityRoute('CommunityPage');
const PostDetailPage = communityRoute('PostDetailPage');
const ReviewRoute=routeGroup<'DiscoveryReview'>(()=>import('@/features/DiscoveryReview'))('DiscoveryReview');
const exploreRoute = routeCode(() => import('@/features/Explore'));
const placeRoute = routeGroup<'PlacePage'>(() => import('@/features/PlaceDetail'));
const guideRoute = routeGroup<'GuidePage'>(() => import('@/features/GuideDetail'));
// An immediate tap or a metered connection may skip preparation. Reveal the
// search controls as soon as the chunk resolves, without waiting for a lazy
// fallback's minimum display time. Only a mounted route may start data reads.
function ExplorePage() {
  const [Page, setPage] = useState<ComponentType | undefined>(() => exploreRoute.current()?.ExplorePage);
  useEffect(() => {
    if (Page) return;
    let active = true;
    void exploreRoute.prepare().then(
      module => { if (active) setPage(() => module.ExplorePage); },
      () => { if (active) setPage(() => PageLoadError); },
    );
    return () => { active = false; };
  }, [Page]);
  if (!Page) return <Message loading />;
  return <Suspense fallback={<Message loading />}><Page /></Suspense>;
}
const GuideEditorPage = routeGroup<'GuideEditorPage'>(() => import('@/features/GuideEditor'))('GuideEditorPage');
const GuidePage = guideRoute('GuidePage');
const StandaloneStory = routeGroup<'StandaloneStory'>(() => import('@/features/PlaceStory'))('StandaloneStory');
const PlacePage = placeRoute('PlacePage');
const libraryRoute = routeGroup<'ProfilePage' | 'SavedPage'>(() => import('@/features/Library'));
const ProfilePage = libraryRoute('ProfilePage');
const SavedPage = libraryRoute('SavedPage');
const adminRoute = routeGroup<'AdminPage'>(() => import('@/features/admin/AdminPage'));
const AdminPage = adminRoute('AdminPage');
const privacyRoute = routeGroup<'PrivacyPage'>(() => import('@/features/Privacy'));
const PrivacyPage = privacyRoute('PrivacyPage');
const tripsRoute = routeGroup<'TodayPage' | 'TripCreatePage' | 'TripsPage' | 'TripWorkspace'>(() => import('@/features/Trips'));
const TodayPage = tripsRoute('TodayPage');
const TripCreatePage = tripsRoute('TripCreatePage');
const TripsPage = tripsRoute('TripsPage');
const TripWorkspace = tripsRoute('TripWorkspace');
const plannerRoute = routeGroup<'PlannerPage'>(() => import('@/features/Planner'));
const PlannerPage = plannerRoute('PlannerPage');

// Trip creation always leads to the planner. Fetch only its code during
// form entry so that even a cached module needn't suspend after confirmation.
function TripCreationRoute() {
  useEffect(() => prepareNavigation([plannerRoute.prepare]), []);
  return <TripCreatePage />;
}

const expensesRoute = routeGroup<'ExpensesPage'>(() => import('@/features/Expenses'));
const ExpensesPage = expensesRoute('ExpensesPage');
const tripmemoriesRoute = routeGroup<'MemoriesPage'>(() => import('@/features/TripMemories'));
const MemoriesPage = tripmemoriesRoute('MemoriesPage');
const connectionsRoute = routeGroup<'InboxPage' | 'InvitePage' | 'MembersPage'>(() => import('@/features/Connections'));
const InboxPage = connectionsRoute('InboxPage');
const InvitePage = connectionsRoute('InvitePage');
const MembersPage = connectionsRoute('MembersPage');

function ThemeSync() {
  const theme = usePreferences(state => state.theme);
  // Apply the palette before paint. Otherwise text can still be transitioning
  // from dark mode when the light canvas is already visible.
  useLayoutEffect(() => {
    const media = matchMedia('(prefers-color-scheme: light)');
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const apply = () => {
      const current = theme === 'system' ? (media.matches ? 'light' : 'dark') : theme;
      document.documentElement.dataset.theme = current;
      if (bar) bar.content = current === 'light' ? '#ffffff' : '#192233';
    };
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
  const t = useTranslate();
  const user = useSession(state => state.verified ? state.user : null);
  return <SettingsLayout title={t("Cài đặt")}>
    <div className="tm-settings-grid">
      <section className="tm-stack">
        <h2>{t("Giao diện")}</h2>
        <ThemePicker />
        <h2>{t("Ngôn ngữ")}</h2>
        <LanguagePicker />
      </section>
      <section className="tm-stack">
        <h2>{t("Tài khoản")}</h2>
        {user ? <button className="tm-button" type="button" onClick={() => void signOutAccount()}>{t("Đăng xuất")}</button>
          : <Link to="/auth" className="tm-button">{t("Đăng nhập")}</Link>}
      </section>
    </div>
  </SettingsLayout>;
}

async function loadAccount(path: string, signal: AbortSignal, entry?: ReturnType<typeof createFeedEntry>) {
  const generation = useSession.getState().generation;
  const offer = entry?.start();
  const initial = window.location.pathname;
  const { profile: current, openingFeed, openingFeedBusy, canChooseHandle, profileMap } = await api<EntryAccount & { openingFeed?: FirstFeed; openingFeedBusy?: true }>(
    entry ? path + '?feed=for-you' : path, { signal, generation });
  if (current !== null) {
    if (!signal.aborted) offer?.(openingFeed,openingFeedBusy);
    const firstAccount = /^\/(?:profile$|u\/|guides\/)/.test(initial) && initial === window.location.pathname
      ? {profile:current, canChooseHandle, profileMap} : null;
    return { profile: current, firstAccount };
  }
  const profile = await api<DisplayProfile>('/v1/account/onboarding', { method: 'POST', body: { automatic: true }, signal });
  return { profile, firstVisit: companionEnabled };
}

// Once the reader leaves the feed, profile edits or a later Back visit must
// not reuse this identity. No email, permissions or media enter the provider.
type GateAccount = {profile: DisplayProfile | null; firstVisit?: boolean; firstAccount?: EntryAccount | null};
function AccountOutlet({ profile, firstVisit, firstAccount }: GateAccount) {
  const { pathname } = useLocation();
  const [firstPath, setFirstPath] = useState(firstAccount ? pathname : null);
  if (firstPath && firstPath !== pathname) setFirstPath(null);
  const [opening, setOpening] = useState(() => profile && {
    handle: profile.handle, displayName: profile.displayName, tastes: profile.tastes, firstVisit,
  });
  if (opening && pathname !== '/' && pathname !== '/community') setOpening(null);
  return <OpeningProfile.Provider value={opening}>
    <FirstAccount.Provider value={firstPath === pathname && firstAccount ? firstAccount : null}>
      <Outlet />
    </FirstAccount.Provider>
  </OpeningProfile.Provider>;
}

function prepareEntry(path: string) {
  if (path === '/' || path === '/community' || path.startsWith('/posts/')) return communityRoute.prepare();
  if (/^\/(inbox|invites)(\/|$)/.test(path)) return connectionsRoute.prepare();
  if (/^\/(profile|saved|u)(\/|$)/.test(path)) return libraryRoute.prepare();
  if (path === '/notifications') return noticesRoute.prepare();
  if (path.startsWith('/places/')) return placeRoute.prepare();
  if (path.startsWith('/guides/')) return guideRoute.prepare();
  if (/^\/(explore|search)(\/|$)/.test(path)) return exploreRoute.prepare();
  if (path === '/today' || path === '/trips' || path.startsWith('/trips/')) {
    const child = path.split('/')[3];
    const module = child === 'planner' ? plannerRoute : child === 'expenses' ? expensesRoute
      : child === 'members' ? connectionsRoute : child === 'memories' ? tripmemoriesRoute : null;
    return Promise.all([tripsRoute.prepare(), module?.prepare()]);
  }
}

// Start direct visits before React mounts and auth resolves. Only route code is
// shared with SessionGate. No location parameters or account data are fetched.
if (typeof window !== 'undefined' && /^\/(explore|search)(\/|$)/.test(window.location.pathname)) {
  void exploreRoute.prepare().catch(() => {});
}

// The request and the route's code can run concurrently. The user gate
// still decides whether that code is allowed to mount or fetch data.
const StyledShell = lazy(async () => {
  try {
    await prepareWorkspaceStyle();
    return { default: AdaptiveShell };
  } catch {
    return { default: PageLoadError };
  }
});

function WorkspaceShell({ overlay }: { overlay?: 'notifications' }) {
  const [Shell] = useState(() => workspaceStyleLink() ? StyledShell : AdaptiveShell);
  return <Suspense fallback={<Message loading />}><Shell overlay={overlay}/></Suspense>;
}

function SessionGate({ requireUser = false }: { requireUser?: boolean }) {
  const t = useTranslate();
  const { user, ready, verified, generation } = useSession();
  const { pathname, search, key: visit } = useLocation();
  const [entry] = useState(createFeedEntry);
  const load = useCallback((path: string, signal: AbortSignal) => {
    // A multi-page restore needs its own authorized batch. It cannot use
    // the first page supplied with the account.
    const start = window.location.pathname === '/community' && !window.location.search && !document.hidden
      && !useWorkspace.getState().feedViews.some(view => view.key === '/community' && view.depth > 0);
    entry.discard();
    return loadAccount(path, signal, start ? entry : undefined);
  }, [entry]);
  useLayoutEffect(() => {
    const { discard } = entry;
    document.addEventListener('visibilitychange', discard);
    window.addEventListener('pagehide', discard);
    window.addEventListener('tripmate:following', discard);
    window.addEventListener('popstate', discard);
    return () => {
      discard();
      document.removeEventListener('visibilitychange', discard);
      window.removeEventListener('pagehide', discard);
      window.removeEventListener('tripmate:following', discard);
      window.removeEventListener('popstate', discard);
    };
  }, [entry, visit]);
  const account = useResource<GateAccount>(ready && user && verified && !requireUser ? '/v1/account' : null, load);
  // Only download the requested code. Keep data hooks behind the gate.
  useEffect(() => {
    if (requireUser) return;
    if (account.loading || !ready || workspaceStyleLink()) {
      void prepareWorkspaceStyle()?.catch(() => {});
      void prepareEntry(pathname)?.catch(() => {});
    }
  }, [ready, account.loading, pathname, requireUser]);
  const warm = !requireUser && ready && user && verified && !!account.data && !account.error;
  useEffect(() => {
    if (!warm) return;
    return prepareNavigation([communityRoute.prepare, connectionsRoute.prepare,
      tripsRoute.prepare, exploreRoute.prepare, libraryRoute.prepare]);
  }, [warm, generation]);
  useEffect(() => {
    // A feed photo can finish well before the signed-in queue reaches Explore.
    // Both paths share one module request. Text-only feeds keep the normal queue.
    if (!ready || (user && !warm) || requireUser || pathname !== '/community' || exploreRoute.current()) return;
    return prepareExploreAfterCover(exploreRoute.prepare);
  }, [ready, user, warm, requireUser, pathname]);
  const state = { returnTo: pathname + search };
  if (!ready) return <Screen title="TripMate"><Message loading /></Screen>;
  if (requireUser && user && !verified) return <Navigate to="/auth/otp" state={state} replace />;
  if (requireUser && !user) return <Navigate to="/auth" state={state} replace />;
  if (account.loading) return <Screen title="TripMate"><Message loading /><ServiceDelay member/></Screen>;
  if (account.error && pathname !== '/settings/privacy') return <Screen title="TripMate">
    <Message error={account.error} retry={account.refresh} />
    {account.error instanceof TripMateError && account.error.status===503 &&
      <ServiceDelay member failed/>}
    <button type="button" className="tm-button" onClick={() => void signOutAccount()}>{t("Đổi tài khoản")}</button>
  </Screen>;
  return requireUser ? <Outlet key={generation} />
    : <OpeningFeed value={entry}><AccountOutlet key={generation} profile={account.data?.profile ?? null} firstVisit={account.data?.firstVisit} firstAccount={account.data?.firstAccount} /></OpeningFeed>;
}

export function WorkspaceRoutes() {
  const t = useTranslate();
  const location = useLocation();
  useNoticeReturn(location);
  useEffect(()=>{
    // Never expose a message, search, invitation key or private trip name in the tab.
    const [,root,,leaf]=location.pathname.split('/');
    const routes:Record<string,string>={community:'Cộng đồng',explore:'Khám phá',search:'Khám phá',places:'Địa điểm',guides:'Cẩm nang',posts:'Bài viết',profile:'Hồ sơ',u:'Hồ sơ',inbox:'Tin nhắn',notifications:'Thông báo',settings:'Cài đặt',today:'Hôm nay',saved:'Đã lưu',trips:'Chuyến đi',planner:'Lịch trình',members:'Thành viên',expenses:'Chi phí',memories:'Kỷ niệm',invites:'Lời mời',create:'Tạo nội dung',auth:'Đăng nhập'};
    const label=location.pathname==='/trips/new'?'Tạo chuyến đi':location.pathname==='/settings/privacy'?'Quyền riêng tư':
      location.pathname==='/settings/notifications'?'Cài đặt thông báo':routes[root==='trips' && leaf?leaf:root];
    document.title=typeof label==='string'?t(label)+' · TripMate':'TripMate';
  },[location.pathname,t]);
  const desktop = useDesktop();
  const user = useSession(state => state.verified ? state.user : null);
  const verified = useSession(state => state.verified);
  useEffect(() => {
    // Start the requested public module on press, not on hover or idle.
    // No session, feed or location data is read speculatively.
    function onPress(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if(event.target instanceof Element && event.target.closest('[data-create-trigger][aria-expanded="false"]')){
        void communityRoute.prepare().catch(()=>{});
        return;
      }
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href]');
      if (!link || link.origin !== window.location.origin || link.target || link.hasAttribute('download')) return;
      if (!/^\/(community|explore|search|places|guides|notifications|inbox|profile|saved|u|trips|today)(\/|$)/.test(link.pathname)) return;
      void prepareWorkspaceStyle()?.catch(() => {});
      void prepareEntry(link.pathname)?.catch(() => {});
    }
    document.addEventListener('pointerdown', onPress, { passive:true });
    return () => document.removeEventListener('pointerdown', onPress);
  }, []);
  const notices = desktop && location.pathname === '/notifications' && user && verified;
  const sessionReady = useSession(state => state.ready);
  const detail = useMatch('/posts/:postId');
  // A cold direct link has no originating click. Once the session is
  // resolved, overlap its reads with the remaining route download.
  // On reload the router restores the background (e.g. Saved) and click
  // metadata, but the original in-memory request no longer exists.
  const [initialKey] = useState(location.key);
  const direct = !location.state || initialKey === location.key ? detail?.params.postId : undefined;
  const opening = location.state?.opening;
  const photoOnly = Boolean(location.state?.photoId);
  useEffect(() => {
    if (!direct || communityRoute.current()) return;
    if (!sessionReady) {
      void communityRoute.prepare().catch(() => {});
      return;
    }
    return prepareDirectPost(direct, location.key, opening, photoOnly);
  }, [direct, location.key, opening, photoOnly, sessionReady]);
  const profile = <ProfilePostOverlay value={detail?.params.postId}><ProfilePage /></ProfilePostOverlay>;
  // Only a desktop notice drawer has a mounted page to keep behind the post.
  const keepPage = notices || (detail && (!location.state?.fromNotices || desktop));
  const background = notices ? noticeBackground(location.state) : keepPage ? location.state?.background : undefined;
  // Preserve the real source of an overlay. A standalone post link has
  // no feed to restore. Keep the shell while the dialog reads the post
  // independently of the profile, once the active session is known.
  const underlay = (notices || detail) && (background?.pathname?.startsWith('/') && !/^\/(notifications|posts)(\/|$)/.test(background.pathname)
    ? background : notices ? '/community' : undefined);
  useNavigationMotion(location.pathname, location.search, Boolean(detail || notices));
  return <>
  {user && <PostOutbox />}
  <Routes location={underlay || location}>
    {import.meta.env.VITE_TRIPMATE_ADMIN==='on' && import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation' &&
      <Route element={<SessionGate requireUser/>}><Route path="/admin/*" element={<AdminPage/>}/></Route>}
    <Route path="/auth" element={<AuthPage />} />
    <Route path="/auth/otp" element={<OTPPage />} />
    <Route path="/auth/reset" element={<ResetPage />} />
    <Route path="/onboarding" element={<Navigate to="/" replace />} />
    {/* Resolve the destination before asking its gate for the signed-in first page. */}
    <Route index element={sessionReady
      ? <Navigate to={user && verified ? "/community" : "/auth"} replace />
      : <Screen title="TripMate"><Message loading /></Screen>} />
    <Route element={<SessionGate />}>
      <Route element={<WorkspaceShell overlay={notices ? 'notifications' : undefined} />}>
        <Route path="/community" element={<CommunityRoute photoPost={location.state?.photoId ? detail?.params.postId : undefined}><CommunityPage /></CommunityRoute>} />
        <Route path="/explore/read" element={<StandaloneStory />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/search" element={<ExplorePage />} />
        <Route path="/places/:placeId" element={<PlacePage />} />
        <Route path="/guides/:guideId" element={<GuidePage />} />
        <Route path="/posts/:postId" element={null} />
        <Route path="/u/:handle" element={profile} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/privacy" element={<PrivacyPage />} />
        <Route element={<SessionGate requireUser />}>
          <Route path="/profile" element={profile} />
          <Route path="/saved/:collectionId?" element={<SavedRoute><ProfilePostOverlay value={detail?.params.postId}><SavedPage /></ProfilePostOverlay></SavedRoute>} />
          <Route path="/today" element={<TodayPage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/trips/new" element={<TripCreationRoute />} />
          <Route path="/trips/:tripId" element={<TripWorkspace />}>
            <Route index element={<Navigate to="planner" replace />} />
            <Route path="planner" element={<PlannerPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="memories" element={<MemoriesPage />} />
            <Route path="members" element={<MembersPage />} />
          </Route>
          {((import.meta.env.VITE_TRIPMATE_DISC==='on' && import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation') ||
            (import.meta.env.VITE_TRIPMATE_DISC==='smart' && import.meta.env.VITE_FIREBASE_PROJECT_ID==='tripmate-518b6')) &&
            <Route path="/settings/discovery-review" element={<ReviewRoute/>}/>}
          <Route path="/guides/new" element={<GuideEditorPage />} />
          <Route path="/create" element={<Screen title={t("Tạo nội dung")}>
            <nav className="tm-create-options" aria-label={t("Tạo nội dung")}><CreateLinks /></nav>
          </Screen>} />
          <Route path="/inbox/:threadId?" element={<InboxPage />} />
          <Route path="/settings/notifications" element={<NotificationSettings />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/invites/:token" element={<InvitePage />} />
        </Route>
        <Route path="*" element={<Screen title={t("Không tìm thấy trang")}><Link to="/community">{t("Về Cộng đồng")}</Link></Screen>} />
      </Route>
    </Route>
  </Routes>
  {(notices || (detail && sessionReady)) && <Routes>
    <Route path="/notifications" element={<NotificationsPage />} />
    <Route path="/posts/:postId" element={<PostDetailPage />} />
  </Routes>}
  </>;
}

export function App() {
  useSocialAccessSignals();
  return (
    // Commit navigation on the click. Deferring a loaded route also delays
    // mounting the photo dialog and attaching to its in-flight permission check.
    <BrowserRouter useTransitions={false}>
      <ThemeSync />
      <WorkspaceRoutes />
    </BrowserRouter>
  );
}
