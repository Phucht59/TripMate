import { useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, LockKeyhole, Plus, Share2 } from 'lucide-react';
import { Empty, Message } from '@/components/tripmate/Controls';
import { LiquidGlassSurface } from '@/components/tripmate/LiquidGlassSurface';
import { api, operationKey, TripMateError, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { useWorkspace } from '@/state/workspace';
import { More, PlacePicker, type CatalogPlace } from './Community';
import { applyTrip, localDate, phase, phaseLabels, type PersonalTrip, type TripEntry, type TripResult } from './journey';
import { ExpenseSheet } from './Expenses';
import { ShareTrip } from './TripMemories';

export function TripsPage() {
  const trips = usePaged<TripEntry>('/v1/trips');
  return <section className="tm-screen">
    <header className="tm-page-header tm-actions tm-page-with-actions">
      <h1>Chuyến đi</h1><Link className="tm-button tm-primary" to="/trips/new"><Plus size={18} /> Tạo chuyến đi</Link>
    </header>
    <div className="tm-screen-body tm-explore tm-stack">
      <Message loading={trips.loading} error={trips.error ?? trips.more.error} retry={trips.refresh} />
      {trips.data && !trips.items.length && <Empty>Chưa có chuyến đi. Tạo chuyến đi từ cẩm nang, địa điểm đã lưu hoặc bắt đầu từ đầu.</Empty>}
      {trips.items.map(entry => entry.available ? <Link className="tm-card tm-trip-row" key={entry.id} to={`/trips/${entry.id}/planner`}>
        <div><h2>{entry.trip.title}</h2><p className="tm-muted">{entry.trip.destination} · {phaseLabels[phase(entry.trip)]}
          {entry.trip.state === 'CLOSED' ? ' · Đã đóng' : ''}{entry.role === 'VIEWER' ? ' · Chỉ xem' : ''}</p></div>
        <ArrowRight size={21} />
      </Link> : <div className="tm-card tm-trip-row" key={entry.id}><LockKeyhole size={18} /> Chuyến đi không còn khả dụng</div>)}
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
    <div className="tm-screen-body tm-explore tm-stack">
      <div className="tm-page-tabs" role="group" aria-label="Cách tạo chuyến đi">
        <button type="button" aria-pressed={mode === 'blank'} onClick={() => setParams({})}>Chuyến đi trắng</button>
        <button type="button" aria-pressed={mode === 'saved'} onClick={() => setParams({ from: 'saved' })}>Từ Đã lưu</button>
        <Link className="tm-inline-action" to="/explore" onClick={() => {
          const state = useWorkspace.getState(); state.update('explore', { ...state.explore, filter: 'Living Guide' });
        }}>Từ Living Guide</Link>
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

type TripContext = { data: TripResult; refresh: () => void; share: () => void };
export const useTrip = () => useOutletContext<TripContext>();

export function TripWorkspace() {
  const { tripId } = useParams();
  const current = useResource<TripResult>(`/v1/trips/${tripId}`);
  const [share, setShare] = useState(false);
  const data = current.data;
  // Deliberately drop an old result when a fresh response denies access.
  const retired = current.error instanceof TripMateError && [403, 404, 410].includes(current.error.status);
  return <section className="tm-screen">
    <header className="tm-page-header">
      <Link className="tm-inline-action" to="/trips">← Chuyến đi</Link>
      <div className="tm-actions tm-page-with-actions">
        <h1>{data?.trip.title ?? 'Chuyến đi'}</h1>
        {data && data.role !== 'VIEWER' && <button className="tm-button" type="button" onClick={() => setShare(true)}><Share2 size={17} /> Chia sẻ</button>}
      </div>
      {data && <>
        <p className="tm-muted">
          {data.trip.destination} · {phaseLabels[phase(data.trip)]}{data.trip.state === 'CLOSED' ? ' · Đã đóng' : ''}
          {data.role === 'VIEWER' ? ' · Chỉ xem (Viewer)' : ''}
        </p>
        <LiquidGlassSurface preset="segmented-bar" className="tm-trip-tabs">
          <nav aria-label="Các mục của chuyến đi" className="tm-page-tabs">
            <NavLink to="planner">Lịch trình</NavLink>
            {data.role !== 'VIEWER' && <><NavLink to="expenses">Chi phí</NavLink><NavLink to="memories">Kỷ niệm</NavLink><NavLink to="members">Thành viên</NavLink></>}
          </nav>
        </LiquidGlassSurface>
      </>}
    </header>
    {retired ? <div className="tm-screen-body"><Empty>Chuyến đi không còn khả dụng.</Empty></div>
      : <div className="tm-screen-body tm-explore">
        <Message error={current.error} loading={current.loading} retry={current.refresh} />
        {data && <Outlet context={{ data, refresh: current.refresh, share: () => setShare(true) } satisfies TripContext} />}
      </div>}
    {share && data && <ShareTrip data={data} close={() => setShare(false)} />}
  </section>;
}

export function TodayPage() {
  const trips = usePaged<TripEntry>('/v1/trips');
  const options = trips.items.filter(entry => entry.available && entry.role !== 'VIEWER');
  const active = options.find(entry => entry.available && phase(entry.trip) === 'active');
  const upcoming = options.filter(entry => entry.available && phase(entry.trip) === 'upcoming').sort((a, b) => (
    a.available && b.available ? a.trip.startDate!.localeCompare(b.trip.startDate!) : 0
  ))[0];
  const past = options.filter(entry => entry.available && phase(entry.trip) === 'past').sort((a, b) => (
    a.available && b.available ? (b.trip.endDate ?? b.trip.startDate!).localeCompare(a.trip.endDate ?? a.trip.startDate!) : 0
  ))[0];
  const selected = active ?? upcoming ?? past;
  const current = useResource<TripResult>(selected ? `/v1/trips/${selected.id}` : null);
  const personal = useResource<PersonalTrip>(selected ? `/v1/trips/${selected.id}/private` : null);
  const [checked, setChecked] = useState(false);
  const [operationId, setOperationId] = useState(operationKey);
  const [expense, setExpense] = useState(false);
  const plan = current.data;
  const next = active && plan?.activities.filter(stop => stop.date === localDate(plan.trip.timezone) && !personal.data?.visited.includes(stop.id))
    .sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99'))[0];
  const check = useMutation(async () => {
    if (!plan || !next) return;
    return applyTrip(plan.trip.id, { action: 'check-in', operationId, baseRevision: plan.trip.revision, stopId: next.id }, true);
  });
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>Hôm nay</h1></header>
    <div className="tm-screen-body tm-explore tm-stack">
      <Message error={trips.error ?? current.error ?? personal.error} loading={trips.loading || current.loading} retry={trips.refresh} />
      {trips.data && !selected && <div className="tm-card tm-stack"><h2>Chưa có hành trình</h2>
        <Link to="/trips/new" className="tm-button tm-primary">Tạo chuyến đi</Link></div>}
      {plan && <div className="tm-card tm-stack">
        <p className="tm-muted">{active ? 'Đang đi' : upcoming ? 'Sắp đi' : 'Sau chuyến đi'}</p>
        <h2>{plan.trip.title}</h2>
        {next && <>
          <p>Hoạt động tiếp theo</p><strong>{next.title}</strong>
          <span>{next.time ?? 'Chưa xếp giờ'}</span>
          <button type="button" className="tm-button tm-primary" disabled={check.pending || plan.trip.state === 'CLOSED'} onClick={async () => {
            if (await check.run(undefined)) { setChecked(true); setOperationId(operationKey()); personal.refresh(); }
          }}>Đã ghé</button>
        </>}
        {active && !next && <p>Chưa có hoạt động tiếp theo hôm nay.</p>}
        {upcoming && !active && <p>{plan.trip.startDate}</p>}
        <Message error={check.error} />
        <div className="tm-actions">
          <Link className="tm-button" to={`/trips/${plan.trip.id}/planner`}>Xem lịch trình</Link>
          {(checked || (!active && !upcoming)) && <Link className="tm-button" to={`/trips/${plan.trip.id}/memories`}>Thêm ảnh kỷ niệm</Link>}
          {checked && <button type="button" className="tm-button" onClick={() => setExpense(true)}>Ghi nhanh chi phí</button>}
        </div>
      </div>}
      <More cursor={trips.cursor} pending={trips.more.pending} onMore={() => void trips.more.run(undefined)} />
      {expense && plan && <ExpenseSheet data={plan} close={() => setExpense(false)} afterSave={current.refresh} />}
    </div>
  </section>;
}
