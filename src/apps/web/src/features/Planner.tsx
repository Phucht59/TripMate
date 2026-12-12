import { createPortal } from 'react-dom';
import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lightbulb, Pencil, Trash2, TriangleAlert, CalendarDays, Ellipsis, LockKeyhole, Map as MapIcon, Plus, Wallet, X } from 'lucide-react';
import type { z } from 'zod';
import type { expensesOverview, suggestion } from '@tripmate/api-contract/journey';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { More, ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { useCatalog, api, operationKey, TripMateError, useMutation, usePaged, useResource } from '@/lib/api';
import { useWorkspace } from '@/state/workspace';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { applyTrip, mapEmbed, type PersonalTrip, type Stop, type TripMutation, type TripResult } from './journey';
import { useTrip } from './Trips';
import { money } from './Expenses';

type Suggestion = z.infer<typeof suggestion>;
type MapPlace = CatalogPlace & { coordinates?: [number, number] | null };
const periods = ['Sáng', 'Trưa', 'Chiều', 'Tối', 'Chưa xếp giờ'];
const displayDay = new Intl.DateTimeFormat('vi', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const dayLabel = (day: string) => day.startsWith('Ngày') ? day : displayDay.format(new Date(day));
const inspectorQuery = '(min-width: 1200px)';
function subscribeInspector(callback: () => void) {
  const media = matchMedia(inspectorQuery);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function period(time: string | null) {
  if (time === null) return 'Chưa xếp giờ';
  const hour = Number(time.slice(0, 2));
  if (hour < 11) return 'Sáng';
  if (hour < 14) return 'Trưa';
  if (hour < 18) return 'Chiều';
  return 'Tối';
}
function StopRow({ stop, open, active, photo, idea, metadata }: { stop: Stop; open?: () => void; active?: boolean; photo?: string; idea?: boolean; metadata?: string }) {
  const content = idea ? <>
    {photo ? <img className="tm-plan-thumb" src={photo} alt="" /> :
      <span className="tm-idea-icon"><Lightbulb aria-hidden="true" /></span>}
    <span><strong>{stop.title}</strong><small>{metadata || stop.sharedNote || 'Chưa chọn ngày'}</small></span>
  </> : <>
    <time className="tm-tabular-nums">{stop.time ?? 'Chưa xếp giờ'}</time>
    {photo && <img className="tm-plan-thumb" src={photo} alt="" />}
    <strong>{stop.title}</strong>
    {stop.sharedNote && (open ? <span className="sr-only">{stop.sharedNote}</span> : <small>{stop.sharedNote}</small>)}
  </>;
  const props = { className: 'tm-plan-row', 'data-current': active, 'data-idea': idea, 'data-untimed': !idea && !stop.time };
  return open ? <button {...props} type="button" aria-pressed={Boolean(active)}
    onClick={open}><span className="sr-only">Chi tiết </span>{content}</button> : stop.placeId ? <Link {...props} to={`/places/${stop.placeId}`}>{content}</Link> : <div {...props}>{content}</div>;
}

type ConflictField = { label: string; server: string; draft: string };
function ConflictVersion({ title, fields, version }: { title: string; fields: ConflictField[]; version: 'server' | 'draft' }) {
  return <section className="tm-conflict-version tm-card tm-stack">
    <h3>{title}</h3>
    {fields.length ? <dl>{fields.map(field => <div key={field.label} data-changed={field.server !== field.draft}>
      <dt>{field.label}{field.server !== field.draft && <span className="sr-only"> · Có thay đổi</span>}</dt>
      <dd>{field[version] || '—'}</dd>
    </div>)}</dl> : <p className="tm-muted">Không có hoạt động này trong bản hiện tại.</p>}
  </section>;
}

function Inspector({ data, places, finished }: { data: TripResult; places: MapPlace[]; finished: (day: string | null) => void }) {
  const desktop = useSyncExternalStore(subscribeInspector, () => matchMedia(inspectorQuery).matches, () => false);
  const editorForm = useId();
  const draft = useWorkspace(state => state.inspector)!;
  const update = useWorkspace(state => state.update);
  const [conflict, setConflict] = useState(false);
  const [personal, setPersonal] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(!draft.date && !draft.dayIndex);
  const [removing, setRemoving] = useState(false);
  const panel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const node = panel.current;
    const grid = node?.parentElement;
    if (!desktop || conflict || !node || !grid) return;
    const fit = () => {
      const top = Math.max(12, grid.getBoundingClientRect().top);
      node.style.setProperty('--tm-inspector-room', Math.max(220, window.innerHeight - top - 12) + 'px');
    };
    fit();
    const observer = new ResizeObserver(fit);
    for (const landmark of grid.closest('#main-content')?.querySelectorAll('.tm-trip-header, .tm-plan-toolbar') ?? []) observer.observe(landmark);
    window.addEventListener('resize', fit);
    window.addEventListener('scroll', fit, { passive: true });
    return () => { observer.disconnect(); window.removeEventListener('resize', fit); window.removeEventListener('scroll', fit); };
  }, [desktop, conflict]);
  const remote = useResource<TripResult>(conflict ? `/v1/trips/${draft.tripId}` : null);
  const newer: Stop | undefined = remote.data?.activities.find(stop => stop.id === draft.activityId);
  const change = (fields: Partial<typeof draft>) => update('inspector', { ...draft, ...fields });
  const apply = useMutation(async (action: 'save-stop' | 'remove-stop') => {
    const base = { stopId: draft.activityId, operationId: draft.operationId, baseRevision: draft.baseRevision };
    const input: TripMutation = action === 'remove-stop' ? { action, ...base } : {
      action, ...base, privateNote: draft.privateNote,
      fields: {
        title: draft.title, time: draft.time || null, date: draft.date || null, placeId: draft.placeId || null,
        dayIndex: Number(draft.dayIndex) || null, sharedNote: draft.sharedNote,
      },
    };
    try { return await applyTrip(draft.tripId, input, true); }
    catch (error) {
      if (error instanceof TripMateError && error.status === 409) { setRemoving(false); setConflict(true); }
      throw error;
    }
  });
  const close = () => update('inspector', null);
  async function submit(action: 'save-stop' | 'remove-stop') {
    if (await apply.run(action)) { close(); finished(action === 'remove-stop' ? null : draft.date || (draft.dayIndex ? 'Ngày ' + draft.dayIndex : '')); }
  }
  if (conflict) {
    const placeName = (id: string | null | undefined) => id ? places.find(place => place.id === id)?.name ?? id : '';
    const day = (date: string | null | undefined, index: string | number | null | undefined) => date || (index ? `Ngày ${index}` : '');
    const fields: ConflictField[] = [
      { label: 'Hoạt động', server: newer?.title ?? '', draft: draft.title },
      { label: 'Ngày', server: day(newer?.date, newer?.dayIndex), draft: day(draft.date, draft.dayIndex) },
      { label: 'Giờ', server: newer?.time ?? '', draft: draft.time },
      { label: 'Địa điểm', server: placeName(newer?.placeId), draft: placeName(draft.placeId) },
      { label: 'Ghi chú chung', server: newer?.sharedNote ?? '', draft: draft.sharedNote },
    ];
    return <Modal title="Lịch trình đã thay đổi" emblem={<TriangleAlert size={30} aria-hidden="true" />} className="tm-dialog-conflict" sheet close={() => setConflict(false)} footer={<>
      <button type="button" className="tm-button" onClick={() => setConflict(false)}>Giữ bản nháp</button>
      <button type="button" className="tm-button tm-primary" disabled={!remote.data} onClick={() => {
        if (remote.data) change({ baseRevision: remote.data.trip.revision, operationId: operationKey() });
        setConflict(false);
      }}>Dùng bản mới làm mốc</button>
    </>}>
      <div className="tm-stack">
        <p className="tm-muted tm-conflict-intro">Giữ bản nháp để tiếp tục sửa. Dùng bản mới làm mốc để áp dụng lại khi bạn bấm Áp dụng.</p>
        <Message error={remote.error} loading={remote.loading} retry={remote.refresh} />
        <div className="tm-conflict-columns">
          {remote.data && <ConflictVersion title={`Bản hiện tại · #${remote.data.trip.revision}`} fields={newer ? fields : []} version="server" />}
          <ConflictVersion title={`Bản nháp · #${draft.baseRevision}`} fields={fields} version="draft" />
        </div>
        {draft.privateNote && <p className="tm-muted">Ghi chú chỉ mình tôi được giữ trong bản nháp.</p>}
      </div>
    </Modal>;
  }
  const cover = places.find(place => place.id === draft.placeId);
  const titleField = (
      <label className="tm-stop-field"><Pencil size={21} aria-hidden="true" /><span className="sr-only">Tên hoạt động</span><input placeholder="Tên hoạt động" title={draft.title} value={draft.title} onChange={event => change({ title: event.target.value })} maxLength={120} required /></label>
  );
  const clash = draft.time && data.activities.find(stop => stop.id !== draft.activityId && stop.time === draft.time &&
    (draft.date ? stop.date === draft.date : !!draft.dayIndex && stop.dayIndex === Number(draft.dayIndex)));
  const editor =
    <form className="tm-form" id={editorForm} onSubmit={event => { event.preventDefault(); void submit('save-stop'); }}>
      {cover ? <figure className="tm-plan-cover"><img src={cover.photo} alt="" />
        <figcaption>{titleField}</figcaption>
      </figure> : titleField}
      <label className="tm-activity-time">
        <span className="sr-only">Giờ</span>
        <input type="time" value={draft.time} onChange={event => change({ time: event.target.value })} />
      </label>
      {clash && <p role="status" className="tm-overlap">Trùng giờ với “{clash.title}”. Bạn vẫn có thể lưu.</p>}
      <details className="tm-plan-schedule" open={scheduleOpen} onToggle={event => setScheduleOpen(event.currentTarget.open)}>
        <summary><CalendarDays size={21} aria-hidden="true" /><span className="sr-only">Ngày và địa điểm</span><small>{draft.date ? dayLabel(draft.date) : (draft.dayIndex ? 'Ngày ' + draft.dayIndex : 'Chọn ngày và địa điểm')}{cover && ` · ${cover.name}`}</small></summary>
        <div className="tm-form">
          <label>Địa điểm<select value={draft.placeId} onChange={event => change({ placeId: event.target.value })}>
            <option value="">Không gắn địa điểm</option>{places.map(place => <option value={place.id} key={place.id}>{place.name}</option>)}
          </select></label>

            {data.trip.startDate ? <label>Ngày<input type="date" value={draft.date} min={data.trip.startDate} max={data.trip.endDate ?? undefined}
              onChange={event => change({ date: event.target.value, dayIndex: '' })} /></label> :
              <label>Ngày thứ mấy<input type="number" min={1} max={365} value={draft.dayIndex} onChange={event => change({ dayIndex: event.target.value })} /></label>}
        </div>
        {data.activities.some(stop => stop.id === draft.activityId) &&
          <button className="tm-text-button tm-remove-stop tm-danger-action" type="button" disabled={apply.pending} onClick={() => setRemoving(true)}>
            <Trash2 size={16} aria-hidden="true" /> Xóa hoạt động
          </button>}
      </details>
      <div className="tm-plan-notes">
        <div className="tm-segments tm-theme-options" role="group" aria-label="Phạm vi ghi chú">
          <button type="button" aria-pressed={!personal} onClick={() => setPersonal(false)}>Chung</button>
          <button type="button" aria-pressed={personal} onClick={() => setPersonal(true)}><LockKeyhole size={14} aria-hidden="true" /> Chỉ mình tôi</button>
        </div>
        {personal ? <textarea key="private" aria-label="Chỉ mình tôi" placeholder="Ghi chú riêng tư" value={draft.privateNote}
          onChange={event => change({ privateNote: event.target.value })} maxLength={2000} rows={3} /> :
          <textarea key="shared" aria-label="Ghi chú chung" placeholder="Ghi chú cho cả chuyến đi" value={draft.sharedNote}
            onChange={event => change({ sharedNote: event.target.value })} maxLength={2000} rows={3} />}
      </div>
      <Message error={apply.error} />
    </form>;
  const footer = <div className="tm-actions tm-plan-save">
    <button className="tm-button tm-primary" type="submit" form={editorForm} disabled={apply.pending || !draft.title.trim()}>
      {apply.error instanceof TripMateError && apply.error.status === 503 ? 'Kiểm tra & thử lại' : 'Áp dụng'}
    </button>
  </div>;
  return <>
    {desktop ? <aside className="tm-card tm-planner-inspector" ref={panel}>
    <header className="tm-actions tm-page-with-actions"><h3>Chi tiết hoạt động</h3>
      <button className="tm-icon-button" type="button" aria-label="Đóng chi tiết" disabled={apply.pending} onClick={close}><X size={18} /></button>
    </header>
    <div className="tm-plan-form-area" data-scroll-region>{editor}</div>
    <footer>{footer}</footer>
  </aside> : <Modal title="Chi tiết hoạt động" close={() => { if (!apply.pending) close(); }} sheet
    className="tm-plan-inspector-sheet" footer={footer}>{editor}</Modal>}
      {removing && <ConfirmRemoval key={desktop ? "center" : "sheet"} sheet title="Xóa hoạt động?" pending={apply.pending} error={apply.error}
          cancel={() => setRemoving(false)} confirm={() => void submit('remove-stop')}>
          Hoạt động “{draft.title}” sẽ bị xóa khỏi lịch trình chung. Nếu giữ lại, bạn có thể tiếp tục sửa bản nháp.
      </ConfirmRemoval>}
  </>;
}

export function PlannerPage() {
  const { data, refresh, readerTools } = useTrip();
  const { trip, role, activities } = data;
  const places = useCatalog<MapPlace>();
  const finance = useResource<z.infer<typeof expensesOverview>>(role !== 'VIEWER' ? `/v1/trips/${trip.id}/expenses/overview` : null);
  const own = useResource<PersonalTrip>(role === 'VIEWER' ? null : `/v1/trips/${trip.id}/private`);
  const suggestions = usePaged<Suggestion>(role === 'VIEWER' ? null : `/v1/trips/${trip.id}/suggestions`);
  const update = useWorkspace(state => state.update);
  const inspector = useWorkspace(state => state.inspector);
  const [map, setMap] = useState(false);
  const [focusPin, setFocusPin] = useState('');
  const [suggest, setSuggest] = useState('');
  const [showDates, setShowDates] = useState(false);
  const [removeTrip, setRemoveTrip] = useState(false);
  const [operationId, setOperationId] = useState(operationKey);
  const [dayFocus, setDayFocus] = useState<string | null>(null);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const ideasId = useId();
  const canEdit = (role === 'OWNER' || role === 'EDITOR') && trip.state === 'OPEN';
  const plan = new Map<string, Stop[]>();
  const idea = activities.filter(stop => !stop.date && !stop.dayIndex);
  for (const stop of activities) {
    const day = stop.date ?? (stop.dayIndex ? `Ngày ${stop.dayIndex}` : '');
    if (day) plan.set(day, [...(plan.get(day) ?? []), stop]);
  }
  if (trip.startDate && trip.endDate) {
    const start = Date.parse(trip.startDate);
    const span = Math.min(365, 1 + (Date.parse(trip.endDate) - start) / 86400000);
    for (let i = 0; i < span; i++) {
      const date = new Date(start + i * 86400000).toISOString().slice(0, 10);
      if (!plan.has(date)) plan.set(date, []);
    }
  }
  const days = [...plan].sort(([a], [b]) => a.localeCompare(b, 'vi', { numeric: true }));
  const focused = dayFocus && plan.has(dayFocus) ? dayFocus : days[0]?.[0];
  const inspectorOpen = inspector?.tripId === trip.id && canEdit;
  const photos = new Map(places.data?.items.map(place => [place.id, place]));
  const pins = places.data?.items.filter((place): place is MapPlace & { coordinates: [number, number] } =>
    Boolean(place.coordinates?.some(value => value !== 0) && activities.some(stop => stop.placeId === place.id))) ?? [];
  const send = useMutation(async (value: TripMutation) => applyTrip(trip.id, value, true));
  const navigate = useNavigate();
  const copy = useMutation(async () => api<{ id: string }>(`/v1/trips/${trip.id}/copy`, {
    method: 'POST', body: { operationId },
  }));
  const remove = useMutation(async () => api(`/v1/trips/${trip.id}`, {
    method: 'DELETE', body: { operationId, baseRevision: trip.revision },
  }));
  const marker = pins.find(place => place.id === focusPin) ?? pins[0];
  const write = async (value: TripMutation) => {
    if (await send.run(value)) { setOperationId(operationKey()); refresh(); }
  };
  const edit = (stop?: Stop, day?: string) => {
    update('inspector', {
      tripId: trip.id, activityId: stop?.id ?? crypto.randomUUID(), operationId: operationKey(), baseRevision: trip.revision,
      title: stop?.title ?? '', time: stop?.time ?? '', date: stop?.date ?? (day && trip.startDate ? day : ''), dayIndex: stop?.dayIndex?.toString() ?? (day?.startsWith('Ngày ') ? day.slice(5) : ''),
      placeId: stop?.placeId ?? '', privateNote: stop ? own.data?.stopNotes[stop.id] ?? '' : '', sharedNote: stop?.sharedNote ?? '',
    });
  };
  if (role === 'VIEWER') {
    const sections: [string, Stop[]][] = [...days];
    if (idea.length) sections.push(['Ý tưởng chưa xếp lịch', idea]);
    return <section className="tm-stack tm-reader">
      {readerTools && createPortal(
        <button className="tm-button tm-primary" type="button" disabled={copy.pending} onClick={async () => {
            const created = await copy.run(undefined);
            if (created) navigate(`/trips/${created.id}/planner`);
      }}>Sao chép thành chuyến của tôi</button>, readerTools)}
      <div className="tm-viewer-notice tm-card tm-inline-meta"><LockKeyhole size={21} />
        Bạn chỉ có quyền xem lịch trình. Ghi chú riêng và sổ chi phí nhóm được ẩn.
      </div>
      <div className="tm-reader-grid">
        <div className="tm-stack tm-plan-timeline">
          {!sections.length && <Empty>Chưa có hoạt động.</Empty>}
          {sections.map(([day, items], i) => <section key={day} className="tm-card tm-reader-day">
            <h2><CalendarDays aria-hidden="true" />{day === 'Ý tưởng chưa xếp lịch' || day.startsWith('Ngày') ? day : `Ngày ${i + 1} — ${dayLabel(day)}`}</h2>
            <div className="tm-plan-line">{[...items].sort((a,b) => (a.time || '99').localeCompare(b.time || '99')).map(stop => {
              const place = places.data?.items.find(entry => entry.id === stop.placeId);
              return <article key={stop.id} className="tm-plan-node">
                <h3>{stop.time && <time>{stop.time} · </time>}{stop.title}</h3>
                {place && <div className="tm-plan-row">
                  <Link to={'/places/' + place.id}>
                    <img src={place.photo} alt="" loading="lazy" />
                    <span><strong>{place.name}</strong><small>{place.destination} · {place.category}</small></span>
                  </Link>
                  <SaveButton kind="place" id={place.id} compact />
                </div>}
                {stop.placeId && !place && <p className="tm-muted">{places.loading ? 'Đang tìm địa điểm…' : 'Chưa có thông tin địa điểm trong danh sách.'}</p>}
                {stop.sharedNote && <p>{stop.sharedNote}</p>}
              </article>;
            })}</div>
          </section>)}
        </div>
        <aside className="tm-card tm-stack tm-reader-rights">
          <span className="tm-access-seal"><LockKeyhole size={34} aria-hidden="true" /></span>
          <h2>Bản chia sẻ chỉ xem</h2>
          <p className="tm-muted">Bạn có thể lưu từng địa điểm hoặc tạo bản sao để chỉnh sửa lịch trình của mình.</p>
          {trip.source && <Link to={`/guides/${trip.source.guideId}?version=${trip.source.version}`}>{trip.source.title} · @{trip.source.author}</Link>}
          <Message error={copy.error ?? places.error} />
          <button type="button" className="tm-button" aria-pressed={map} disabled={!pins.length} onClick={() => setMap(!map)}><MapIcon size={18} /> Bản đồ</button>
          {map && marker && <>
            <label>Điểm trên bản đồ ({pins.length}) <select value={marker.id} onChange={event => setFocusPin(event.target.value)}>
              {pins.map(place => <option key={place.id} value={place.id}>{place.name}</option>)}
            </select></label>
            <iframe className="tm-map" title={`Bản đồ ${marker.name}`} referrerPolicy="no-referrer" loading="lazy" src={mapEmbed(marker.coordinates)} />
          </>}
          <Link className="tm-inline-action" to="/trips">Quay lại Chuyến đi của tôi</Link>
        </aside>
      </div>
    </section>;
  }
  return <div className="tm-stack">
    {trip.source && <p className="tm-muted">Từ Living Guide <Link to={`/guides/${trip.source.guideId}?version=${trip.source.version}`}>{trip.source.title}</Link> · @{trip.source.author} · V{trip.source.version}</p>}
    <div className="tm-actions tm-plan-toolbar">
      {trip.startDate && <span className="tm-inline-meta"><CalendarDays size={17} />{dayLabel(trip.startDate).split(', ').pop()}
        {trip.endDate && ' – ' + dayLabel(trip.endDate).split(', ').pop()}</span>}
      {finance.data?.budget && <span className="tm-inline-meta"><Wallet size={16} />
        Dự kiến {money(finance.data.budget.amount, finance.data.budget.currency)}</span>}
      {Object.entries(finance.data?.sharedActual ?? finance.data?.actual ?? {}).map(([currency, amount]) =>
        <span className="tm-inline-meta" key={currency}>Thực chi {money(amount, currency, true)}</span>)}
      {pins.length ? <button type="button" className="tm-button" aria-pressed={map} onClick={() => setMap(!map)}><MapIcon size={18} /> Bản đồ</button> :
        <span className="tm-muted">Chưa có điểm trên bản đồ</span>}
      {(canEdit || role === 'OWNER') && <ActionMenu label="Quản lý chuyến đi" trigger={<Ellipsis size={20} />}>
        {canEdit && <button type="button" onClick={() => setShowDates(true)}>Sửa ngày đi</button>}
        {role === 'OWNER' && <>
          <button type="button" disabled={send.pending}
            onClick={() => void write({ action: 'state', state: trip.state === 'OPEN' ? 'CLOSED' : 'OPEN', operationId, baseRevision: trip.revision })}>
            {trip.state === 'OPEN' ? 'Đóng chuyến đi' : 'Mở lại chuyến đi'}
          </button>
          <button type="button" className="tm-danger-action" onClick={() => setRemoveTrip(true)}>Xóa chuyến đi</button>
        </>}
      </ActionMenu>}
    </div>
    <Message error={send.error ?? own.error ?? copy.error} retry={refresh} />
    {map && marker && <div className="tm-card tm-stack">
      <label>Điểm trên bản đồ ({pins.length}) <select value={marker.id} onChange={event => setFocusPin(event.target.value)}>
        {pins.map(place => <option key={place.id} value={place.id}>{place.name}</option>)}
      </select></label>
      <iframe className="tm-map" title={`Bản đồ ${marker.name}`} referrerPolicy="no-referrer" loading="lazy"
        src={mapEmbed(marker.coordinates)} />
    </div>}
    <div className="tm-planner-columns" data-inspector={Boolean(inspectorOpen)}><section className="tm-stack tm-plan-days">
      {days.length > 0 && <nav data-many={days.length > 4} className="tm-plan-day-list" aria-label="Ngày trong chuyến đi">
        {days.map(([day, stops], index) => <button key={day} type="button" aria-current={focused === day ? 'date' : undefined}
          onClick={() => setDayFocus(day)}>
            {day.startsWith('Ngày') ? day : 'Ngày ' + (index + 1)}
            <small>{stops.length} hoạt động</small>
          </button>)}
      </nav>}
      <button type="button" className="tm-button tm-plan-ideas-trigger" aria-controls={ideasId}
        aria-expanded={ideasOpen} onClick={() => setIdeasOpen(!ideasOpen)}>
        Ý tưởng chưa xếp lịch{idea.length > 0 && ` (${idea.length})`}
      </button>
      <div id={ideasId} className="tm-stack tm-plan-ideas" data-open={ideasOpen}>
      <div className="tm-actions tm-page-with-actions"><h2>Ý tưởng chưa xếp lịch ({idea.length})</h2>
        {canEdit && <button type="button" className="tm-icon-button" title="Thêm ý tưởng" aria-label="Thêm ý tưởng" onClick={() => edit()}><Plus size={23} /></button>}
      </div>
      {idea.map(stop => <StopRow key={stop.id} stop={stop} idea photo={stop.placeId ? photos.get(stop.placeId)?.photo : undefined}
        metadata={stop.placeId ? [photos.get(stop.placeId)?.category, photos.get(stop.placeId)?.destination].filter(Boolean).join(' · ') : undefined}
        active={inspector?.activityId === stop.id} open={canEdit ? () => edit(stop) : undefined} />)}
      {!idea.length && <Empty>Chưa có ý tưởng.</Empty>}
      {trip.state === 'OPEN' && <details className="tm-suggest-place">
        <summary>Đề xuất địa điểm</summary>
        <form className="tm-actions" onSubmit={event => {
        event.preventDefault();
        if (suggest) void write({ action: 'suggest', operationId, baseRevision: trip.revision, placeId: suggest });
      }}>
        <select aria-label="Địa điểm đề xuất" value={suggest} onChange={event => setSuggest(event.target.value)}>
          <option value="">Chọn địa điểm đề xuất</option>
          {places.data?.items.map(place => <option key={place.id} value={place.id}>{place.name}</option>)}
        </select>
        <button className="tm-button" disabled={!suggest || send.pending}>Gửi đề xuất</button>
        </form>
      </details>}
      {suggestions.items.filter(row => row.status === 'pending').map(row => <div className="tm-actions" key={row.id}>
        <span>{row.title} · Đề xuất</span>
        {canEdit && <button className="tm-button" type="button" disabled={send.pending}
          onClick={() => void write({ action: 'accept-suggestion', suggestionId: row.id, operationId, baseRevision: trip.revision })}>Đưa vào lịch trình</button>}
      </div>)}
      <More cursor={suggestions.cursor} pending={suggestions.more.pending} onMore={() => void suggestions.more.run(undefined)} />
      </div>
    </section>
    <section className="tm-stack tm-plan-timeline">
      <h2>{focused && !focused.startsWith('Ngày') && `Ngày ${days.findIndex(([day]) => day === focused) + 1} — `}{focused ? dayLabel(focused) : 'Lịch trình'}{days.length > 4 && <small className="tm-day-count">{days.findIndex(([d]) => d === focused)+1}/{days.length}</small>}</h2>
      {canEdit && <button type="button" className="tm-button tm-add-day-stop" onClick={() => edit(undefined, focused)}><Plus size={17}/>Thêm hoạt động</button>}
      {!plan.get(focused)?.length && <Empty>{idea.length ? 'Chọn một ý tưởng để xếp vào lịch.' : 'Chưa có hoạt động được xếp lịch.'}</Empty>}
      {days.filter(([day]) => day === focused).map(([day, stops]) => <section className="tm-stack" key={day}>
        {[...new Set(stops.filter((x,i) => x.time && stops.slice(0,i).some(y => y.time === x.time)).map(x => x.time))].map(time =>
          <p className="tm-overlap" key={time} role="status">{time} · Có hoạt động trùng giờ</p>)}
        {periods.map(label => {
          const items = stops.filter(stop => period(stop.time) === label).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
          return items.length > 0 && <div className="tm-stack" key={label}><h4 className="tm-muted">{label}</h4>
            <div className="tm-plan-line">{items.map(stop => <div key={stop.id} className="tm-plan-node"><StopRow stop={stop}
              active={inspector?.activityId === stop.id} open={canEdit ? () => edit(stop) : undefined} /></div>)}</div>
          </div>;
        })}
      </section>)}
    </section>
    {inspectorOpen && <Inspector key={inspector?.activityId} data={data} places={places.data?.items ?? []} finished={day => {
      if (day === '') setIdeasOpen(true);
      else if (day) setDayFocus(day);
      refresh();
    }} />}
    </div>
    {showDates && <Modal title="Ngày chuyến đi" close={() => setShowDates(false)}>
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        await write({ action: 'dates', startDate: String(form.get('start')) || null, endDate: String(form.get('end')) || null,
          operationId, baseRevision: trip.revision });
      }}>
        <label>Ngày bắt đầu<input name="start" type="date" defaultValue={trip.startDate ?? ''} /></label>
        <label>Ngày kết thúc<input name="end" type="date" defaultValue={trip.endDate ?? ''} /></label>
        <Message error={send.error} />
        <button className="tm-button tm-primary" disabled={send.pending}>Áp dụng</button>
      </form>
    </Modal>}
    {removeTrip && <ConfirmRemoval title="Xóa chuyến đi" pending={remove.pending} error={remove.error}
      label="Xác nhận xóa" keep="Hủy" progress="Đang xử lý…" cancel={() => setRemoveTrip(false)} confirm={async () => {
        if (await remove.run(undefined)) navigate('/trips');
      }}>Mọi thành viên sẽ mất quyền truy cập chuyến đi này.</ConfirmRemoval>}
  </div>;
}
