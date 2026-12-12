import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Bookmark, CalendarDays, Check, ChevronDown, Images, LockKeyhole, MapPin, NotebookPen, Plus, Share2, Wallet } from 'lucide-react';
import type { z } from 'zod';
import type { expensesOverview } from '@tripmate/api-contract/journey';
import type { account } from '@tripmate/api-contract/social';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { Avatar } from '@/components/tripmate/Avatar';
import { More, Empty, Message } from '@/components/tripmate/Controls';
import { LiquidGlassSurface } from '@/components/tripmate/LiquidGlassSurface';
import { useCatalog, api, operationKey, TripMateError, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { useWorkspace } from '@/state/workspace';
import { useDesktop } from '@/lib/useDesktop';
import { PlacePicker, type CatalogPlace } from '@/components/tripmate/PlacePicker';
import { applyTrip, localDate, phase, phaseLabels, type PersonalTrip, type TripEntry, type TripResult } from './journey';
import { QuickExpense, money } from './Expenses';
import { ShareTrip } from './TripMemories';

const roleLabels = { OWNER: 'Trưởng chuyến', EDITOR: 'Biên tập viên', COMPANION: 'Bạn đồng hành', VIEWER: 'Chỉ xem' };
const phases = ['active', 'upcoming', 'undated', 'past'] as const;
const compactDate = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const formatDate = (value: string) => compactDate.format(new Date(value));

function tripPhoto(places: CatalogPlace[], destination: string) {
  return places.find(place => destination.includes(place.destination));
}

function TripHubCard({ entry, photo }: { entry: Extract<TripEntry, { available: true }>; photo?: string }) {
  const path = '/v1/trips/' + entry.id;
  const plan = useResource<TripResult>(path);
  const finances = useResource<z.infer<typeof expensesOverview>>(entry.role === 'VIEWER' ? null : path + '/expenses/overview');
  const budget = finances.data?.budget;
  const actual = Object.entries(finances.data?.sharedActual ?? finances.data?.actual ?? {}).map(([currency, amount]) => money(amount, currency, true));
  return <article className="tm-card tm-trip-hub-card">
    {photo && <img src={photo} alt="" />}
    <div className="tm-stack">
      <p className="tm-trip-role">{roleLabels[entry.role]}</p>
      <h3>{entry.trip.title}</h3>
      <p className="tm-muted">{entry.trip.destination}</p>
      <p className="tm-inline-meta"><CalendarDays size={15} />{entry.trip.startDate ? formatDate(entry.trip.startDate) : 'Chưa chốt ngày'}
        {entry.trip.endDate ? ' – ' + formatDate(entry.trip.endDate) : ''}
        {plan.data && ' · ' + plan.data.activities.length + ' hoạt động'}</p>
      {finances.data && <p className="tm-inline-meta"><Wallet size={15} />
        {budget ? 'Dự kiến ' + money(budget.amount, budget.currency) : 'Chưa đặt ngân sách'}
        {actual.length > 0 && ' · Thực chi ' + actual.join(' · ')}
      </p>}
      <div className="tm-actions">
        <Link className="tm-button tm-primary" to={`/trips/${entry.id}/planner`}>Lịch trình <ArrowRight size={16} /></Link>
        {entry.role !== 'VIEWER' && <Link className="tm-button" to={`/trips/${entry.id}/expenses`}>Chi phí</Link>}
      </div>
    </div>
  </article>;
}

export function TripsPage() {
  const trips = usePaged<TripEntry>('/v1/trips');
  const places = useCatalog<CatalogPlace>();
  const available = trips.items.filter(entry => entry.available);
  return <section className="tm-screen">
    <header className="tm-page-header tm-actions tm-page-with-actions">
      <h1>Chuyến đi</h1><Link className="tm-button tm-primary" to="/trips/new"><Plus size={18} /> Tạo chuyến đi</Link>
    </header>
    <div className="tm-screen-body tm-explore tm-stack">
      <Message loading={trips.loading} error={trips.error ?? trips.more.error} retry={trips.refresh} />
      {trips.data && !trips.items.length && <Empty>Chưa có chuyến đi. Tạo chuyến đi từ cẩm nang, địa điểm đã lưu hoặc bắt đầu từ đầu.</Empty>}
      <div className="tm-trip-groups">{phases.map(state => {
        const entries = available.filter(entry => phase(entry.trip) === state);
        return entries.length > 0 && <section className="tm-stack tm-trip-group" key={state}>
          <h2>{phaseLabels[state]}</h2>
          <div className="tm-trip-hub-grid">{entries.map(entry => <TripHubCard entry={entry} key={entry.id}
            photo={tripPhoto(places.data?.items ?? [], entry.trip.destination)?.photo} />)}</div>
        </section>;
      })}</div>
      {trips.items.filter(entry => !entry.available).map(entry => <div className="tm-card tm-trip-row" key={entry.id}>
        <LockKeyhole size={18} /> Chuyến đi không còn khả dụng
      </div>)}
      <More cursor={trips.cursor} pending={trips.more.pending} onMore={() => void trips.more.run(undefined)} />
    </div>
  </section>;
}

export function TripCreatePage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const mode = params.get('from') === 'saved' ? 'saved' : 'blank';
  const [selection, setSelection] = useState<string[]>(state?.selected ?? []);
  const [target, setTarget] = useState('');
  const [operationId] = useState(operationKey);
  const [undated, setUndated] = useState(true);
  const saved = useResource<Page<{ id: string; available: boolean }>>(mode === 'saved' ? '/v1/saved?kind=place' : null);
  const places = useResource<Page<CatalogPlace>>(mode === 'saved' ? '/v1/places' : null);
  const existing = useResource<Page<TripEntry>>(mode === 'saved' ? '/v1/trips' : null);
  const update = useWorkspace(state => state.update);
  const available = places.data?.items.filter(place => saved.data?.items.some(entry => entry.available && entry.id === place.id)) ?? [];
  const write = useMutation(async (form: FormData) => {
    if (target && mode === 'saved') {
      const trip = existing.data?.items.find(entry => entry.available && entry.id === target);
      if (!trip?.available) throw new Error('Chuyến đi hiện không khả dụng.');
      await applyTrip(target, { action: 'append-saved', placeIds: selection, operationId, baseRevision: trip.trip.revision }, true);
      return { id: target };
    }
    return api<{ id: string }>('/v1/trips', { method: 'POST', body: {
      title: form.get('title'), destination: form.get('destination'), timezone: form.get('timezone'),
      startDate: undated ? null : form.get('startDate') || null, endDate: undated ? null : form.get('endDate') || null,
      savedPlaceIds: mode === 'saved' ? selection : [], operationId,
    } });
  });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await write.run(new FormData(event.currentTarget));
    if (result) { update('savedSelection', []); navigate(`/trips/${result.id}/planner`); }
  }
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>Tạo chuyến đi</h1></header>
    <div className="tm-screen-body tm-explore tm-stack tm-trip-create">
      <div className="tm-create-modes" role="group" aria-label="Cách tạo chuyến đi">
        <button type="button" aria-pressed={mode === 'blank'} onClick={() => setParams({})}><Plus size={21} />Chuyến đi trắng</button>
        <button type="button" aria-pressed={mode === 'saved'} onClick={() => setParams({ from: 'saved' })}><Bookmark size={21} />Từ Đã lưu</button>
        <Link to="/explore" onClick={() => {
          const state = useWorkspace.getState(); state.update('explore', { ...state.explore, filter: 'Living Guide' });
        }}><NotebookPen size={21} />Từ Living Guide</Link>
      </div>
      <form className="tm-card tm-form" onSubmit={submit}>
        {mode === 'saved' && <>
          <PlacePicker choices={available} selected={selection} change={setSelection} max={20} />
          {!available.length && <Empty>Chưa có địa điểm đã lưu. <Link to="/saved">Mở Đã lưu</Link></Empty>}
          <label>Đích thêm địa điểm
            <select value={target} onChange={event => setTarget(event.target.value)}>
              <option value="">Chuyến đi mới</option>
              {existing.data?.items.filter(entry => entry.available).map(entry => entry.available && <option key={entry.id} value={entry.id}
                disabled={entry.role === 'VIEWER' || entry.role === 'COMPANION' || entry.trip.state === 'CLOSED'}>
                {entry.trip.title}{entry.role === 'VIEWER' ? ' · Chỉ xem' : ''}
              </option>)}
            </select>
          </label>
        </>}
        {(mode === 'blank' || !target) && <>
          <label>Tên chuyến đi<input name="title" maxLength={120} required /></label>
          <label>Điểm đến<input name="destination" maxLength={120} required /></label>
          <label>Múi giờ điểm đến<input name="timezone" defaultValue="Asia/Ho_Chi_Minh" required /></label>
          <label className="tm-check"><input type="checkbox" checked={undated} onChange={event => setUndated(event.target.checked)} /> Chưa chốt ngày</label>
          {!undated && <div className="tm-form-grid">
            <label>Ngày bắt đầu<input type="date" name="startDate" required /></label>
            <label>Ngày kết thúc<input type="date" name="endDate" /></label>
          </div>}
        </>}
        <Message error={write.error} />
        <button className="tm-button tm-primary" disabled={write.pending || (mode === 'saved' && !selection.length)}>
          {mode === 'saved' && target ? 'Thêm vào chuyến đi' : 'Tạo chuyến đi'}
        </button>
      </form>
    </div>
  </section>;
}

type TripContext = { expenseTools: HTMLDivElement | null; readerTools: HTMLDivElement | null; data: TripResult; refresh: () => void; share: () => void };
export const useTrip = () => useOutletContext<TripContext>();

export function TripWorkspace() {
  const { tripId } = useParams();
  const [readerTools, setReaderTools] = useState<HTMLDivElement | null>(null);
  const [expenseTools, setExpenseTools] = useState<HTMLDivElement | null>(null);
  const { pathname } = useLocation();
  const readerRoute = pathname.endsWith('/planner');

  const current = useResource<TripResult>(`/v1/trips/${tripId}`, undefined, true);
  const [share, setShare] = useState<'dm' | 'guide' | null>(null);
  // Deliberately drop an old result when a fresh response denies access.
  const retired = current.error instanceof TripMateError && [403, 404, 410].includes(current.error.status);
  const data = retired ? undefined : current.data;
  const expenseRoute = pathname.endsWith('/expenses') && data?.trip.state === 'OPEN';
  return <section className="tm-screen tm-trip-workspace" data-reader={data?.role === 'VIEWER'}>
    <header className="tm-page-header tm-trip-header">
      <div className="tm-trip-title">
        <Link className="tm-icon-button" to="/trips" aria-label="Quay lại Chuyến đi"><ArrowLeft size={19} /></Link>
        <div><div className="tm-actions"><h1>{data?.trip.title ?? 'Chuyến đi'}</h1>{data && <span className="tm-trip-badge">
          {data.role === 'VIEWER' ? 'Chỉ xem (Viewer)' : roleLabels[data.role]}
        </span>}</div>
          {data && <p className="tm-muted">{data.trip.destination} · {phaseLabels[phase(data.trip)]}</p>}
        </div>
      </div>
      {data && <>
        {data.role === 'VIEWER' && readerRoute ? <div className="tm-reader-tools tm-actions" ref={setReaderTools} /> :
        <div className="tm-segments tm-trip-tabs">
          <nav aria-label="Các mục của chuyến đi" className="tm-page-tabs">
            <NavLink to="planner">Lịch trình</NavLink>
            {data.role !== 'VIEWER' && <><NavLink to="expenses">Chi phí</NavLink><NavLink to="memories">Kỷ niệm</NavLink><NavLink to="members">Thành viên</NavLink></>}
          </nav>
        </div>}
        {data.role !== 'VIEWER' && <div className="tm-actions tm-trip-share">
          <button className="tm-button" type="button" onClick={() => setShare('dm')}><Share2 size={17} /><span>Chia sẻ</span></button>
          {expenseRoute ? <div ref={setExpenseTools} className="tm-expense-tools" /> :
          data.role === 'OWNER' && <button className="tm-button tm-primary tm-trip-publish" type="button" onClick={() => setShare('guide')}>
            Xuất bản Guide
          </button>}
        </div>}
      </>}
    </header>
    {retired ? <div className="tm-screen-body"><section className="tm-card tm-stack tm-trip-unavailable">
      <span className="tm-access-seal"><LockKeyhole size={32} /></span>
      <h2>Chuyến đi không còn khả dụng</h2>
      <p className="tm-muted">Quyền truy cập có thể đã hết hạn hoặc được thu hồi.</p>
      <Link className="tm-button" to="/trips"><ArrowLeft size={17} />Quay lại Chuyến đi của tôi</Link>
    </section></div>
      : <div className="tm-screen-body tm-trip-content">
        <Message error={current.error} loading={current.loading} retry={current.refresh} />
        {data && <Outlet context={{ data, readerTools, expenseTools, refresh: current.refresh, share: () => setShare('guide') } satisfies TripContext} />}
      </div>}
    {share && data && <ShareTrip data={data} initialTab={share} close={() => setShare(null)} />}
  </section>;
}

function TodayDock({ photo, children }: { photo: boolean; children: React.ReactNode }) {
  return photo ? <LiquidGlassSurface preset="photo-dock" className="tm-today-dock" data-photo-caption>{children}</LiquidGlassSurface>
    : <div className="tm-stack tm-plain-today">{children}</div>;
}

export function TodayPage() {
  const desktop = useDesktop();
  const [selectedTripId, selectTrip] = useState('');
  const trips = usePaged<TripEntry>('/v1/trips');
  const options = trips.items.filter(entry => entry.available && entry.role !== 'VIEWER');
  const activeTrip = options.find(entry => entry.available && phase(entry.trip) === 'active');
  const upcoming = options.filter(entry => entry.available && phase(entry.trip) === 'upcoming').sort((a, b) => (
    a.available && b.available ? a.trip.startDate!.localeCompare(b.trip.startDate!) : 0
  ))[0];
  const past = options.filter(entry => entry.available && phase(entry.trip) === 'past').sort((a, b) => (
    a.available && b.available ? (b.trip.endDate ?? b.trip.startDate!).localeCompare(a.trip.endDate ?? a.trip.startDate!) : 0
  ))[0];
  const selected = options.find(entry => entry.id === selectedTripId) ?? activeTrip ?? upcoming ?? past ?? options[0];
  const active = selected?.available && phase(selected.trip) === 'active';
  const current = useResource<TripResult>(selected ? `/v1/trips/${selected.id}` : null);
  const personal = useResource<PersonalTrip>(selected ? `/v1/trips/${selected.id}/private` : null);
  const places = useCatalog<CatalogPlace>();
  const finances = useResource<z.infer<typeof expensesOverview>>(selected ? `/v1/trips/${selected.id}/expenses/overview` : null);
  const profile = useResource<z.infer<typeof account>>('/v1/account').data?.profile;
  const [checked, setChecked] = useState(false);
  const [operationId, setOperationId] = useState(operationKey);
  const plan = current.data;
  const today = plan ? localDate(plan.trip.timezone) : '';
  const stops = plan?.activities.filter(stop => stop.date === today)
    .sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99')) ?? [];
  const visited = new Set(personal.data?.visited);
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    const tick = () => setClock(Date.now());
    const timer = window.setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, []);
  const now = new Intl.DateTimeFormat('en-GB', { timeZone: plan?.trip.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(clock);
  const remaining = active ? stops.filter(stop => !visited.has(stop.id)) : [];
  const upcomingStop = remaining.find(stop => !stop.time || stop.time >= now);
  const next = upcomingStop ?? remaining.at(-1);
  const place = next ? places.data?.items.find(item => item.id === next.placeId) : tripPhoto(places.data?.items ?? [], plan?.trip.destination ?? '');
  const stage = plan ? phaseLabels[phase(plan.trip)] : '';
  const dayNumber = plan?.trip.startDate && active ? (Date.parse(today) - Date.parse(plan.trip.startDate)) / 86_400_000 + 1 : null;
  const checkedCount = stops.filter(stop => visited.has(stop.id)).length;
  const checklist = stops.length ? <ul>{stops.map(stop => <li key={stop.id}><span className="tm-check-indicator" data-visited={visited.has(stop.id)}>
    {visited.has(stop.id) && <Check size={13} />}</span>{stop.title}</li>)}</ul> : <p className="tm-muted">Lịch hôm nay đang trống.</p>;
  const check = useMutation(async () => {
    if (!plan || !next) return;
    return applyTrip(plan.trip.id, { action: 'check-in', operationId, baseRevision: plan.trip.revision, stopId: next.id }, true);
  });
  return <section className="tm-screen">
    <header className="tm-page-header tm-today-header"><h1>Hôm nay</h1>
      {plan && <div className="tm-actions">
        <ActionMenu label={`Chuyến đi đang xem · ${stage} · ${plan.trip.title}${dayNumber ? ' · Ngày ' + dayNumber : ''}`} trigger={<>{stage} · {plan.trip.title}{dayNumber && ' · Ngày ' + dayNumber} <ChevronDown size={16} /></>}>
          {options.map(entry => entry.available && <button type="button" key={entry.id} aria-pressed={entry.id === selected?.id}
            onClick={() => { selectTrip(entry.id); setChecked(false); setOperationId(operationKey()); }}>{entry.trip.title}</button>)}
        </ActionMenu>
        <p className="tm-sync-state"><span />Đã đồng bộ</p>
      </div>}
    </header>
    <div className="tm-screen-body tm-today-content tm-stack">
      <Message error={trips.error ?? current.error ?? personal.error} loading={trips.loading || current.loading} retry={trips.refresh} />
      {trips.data && !selected && <div className="tm-card tm-stack"><h2>Chưa có hành trình</h2>
        <Link to="/trips/new" className="tm-button tm-primary">Tạo chuyến đi</Link></div>}
      {plan && <div className="tm-today-layout">
        <div className="tm-stack">
          <article className={place ? 'tm-today-hero' : 'tm-card tm-stack'} data-today-backdrop>
            {place && <img src={place.photo} alt="" />}
            <TodayDock photo={Boolean(place)}>
              <p className="tm-photo-eyebrow">{next ? (upcomingStop ? 'Hoạt động tiếp theo' : 'Đã qua giờ') + (next.time ? ' · ' + next.time : '') : stage}</p>
              <h2>{next?.title ?? plan.trip.title}</h2>
              <p>{next ? [place?.destination, 'Giờ địa phương'].filter(Boolean).join(' · ') : plan.trip.destination}</p>
              {stops.length > 0 && <div className="tm-day-progress" aria-hidden="true">
                {stops.map(stop => <span key={stop.id} data-visited={visited.has(stop.id)} />)}
              </div>}
              <div className="tm-actions">
                {next && <button type="button" className="tm-button tm-primary" disabled={check.pending || plan.trip.state === 'CLOSED'} onClick={async () => {
                  if (await check.run(undefined)) { setChecked(true); setOperationId(operationKey()); personal.refresh(); }
                }}><Check size={16} /> Đã ghé</button>}
                {next?.placeId && <Link className="tm-button tm-photo-action" to={'/places/' + next.placeId}><MapPin size={16} /> Địa điểm</Link>}
                {plan.trip.state === 'OPEN' && <QuickExpense className="tm-button tm-photo-action" data={plan} overview={finances.data}
                  afterSave={() => { current.refresh(); finances.refresh(); }}>
                  <Wallet size={16} /> Ghi chi phí
                </QuickExpense>}
                {!next && <Link className="tm-button tm-photo-action" to={`/trips/${plan.trip.id}/planner`}>Xem lịch trình</Link>}
              </div>
            </TodayDock>
          </article>
          {checked && <p role="status" className="tm-checkin-receipt">Đã ghi lại điểm ghé.
            <Link to={`/trips/${plan.trip.id}/memories`}>Mở kỷ niệm</Link></p>}
          <Message error={check.error} />
          <section className="tm-stack">
            <h2>Lịch trình hôm nay</h2>
            {stops.length ? <ol className="tm-today-timeline">{stops.map(stop => <li key={stop.id}
              data-stop={visited.has(stop.id) ? 'visited' : stop.id === next?.id ? 'next' : 'later'}>
              <time>{stop.time ?? 'Chưa xếp giờ'}</time><span>{stop.title}</span>{visited.has(stop.id) && <Check size={16} />}
            </li>)}</ol> : <p className="tm-muted">Chưa có hoạt động trong ngày.</p>}
          </section>
        </div>
        <aside className="tm-today-rail tm-stack">
          {desktop && profile && <Link className="tm-today-identity" to="/profile">
            <Avatar handle={profile.handle} name={profile.displayName} />
            <span><strong>{profile.displayName}</strong><small className="tm-muted">@{profile.handle}</small></span>
          </Link>}
          {desktop ? <section className="tm-stack"><h2>Checklist hôm nay</h2>{checklist}</section> :
            <details className="tm-today-checklist"><summary>Checklist hôm nay · {checkedCount}/{stops.length}</summary>{checklist}</details>}
          <section className="tm-stack">
            <h2>Tiến độ &amp; Kỷ niệm</h2>
            <p className="tm-inline-meta"><MapPin size={16} />{checkedCount}/{stops.length} điểm đã ghé hôm nay</p>
            {finances.data && <p className="tm-inline-meta"><Wallet size={16} />Thực chi {Object.entries(finances.data.sharedActual ?? finances.data.actual).map(([currency, amount]) =>
              money(amount, currency, true)).join(' · ') || '—'}</p>}
            <Link className="tm-inline-action" to={`/trips/${plan.trip.id}/memories`}><Images size={16} />{checked ? 'Thêm ảnh kỷ niệm' : 'Xem kỷ niệm'}</Link>
          </section>
        </aside>
      </div>}
      <More cursor={trips.cursor} pending={trips.more.pending} onMore={() => void trips.more.run(undefined)} />
    </div>
  </section>;
}
