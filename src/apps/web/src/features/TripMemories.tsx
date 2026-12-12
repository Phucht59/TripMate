import { useId, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, LockKeyhole, MapPin } from 'lucide-react';
import type { z } from 'zod';
import type { guidePreview, memory } from '@tripmate/api-contract/journey';
import { More, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { useCatalog, api, endpoint, operationKey, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { uploadPhoto } from '@/lib/media';
import { useSession } from '@/lib/session';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { useTrip } from './Trips';
import { localDate, mapEmbed, type TripEntry, type TripResult } from './journey';

type Memory = z.infer<typeof memory>;
type Preview = z.infer<typeof guidePreview>;
type Pin = CatalogPlace & { coordinates?: [number, number] | null };

function EditMemory({ item, close, saved }: { item: Memory; close: () => void; saved: () => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [note, setNote] = useState(item.note);
  const write = useMutation(async () => {
    const generation = useSession.getState().generation;
    const mediaIds = [...item.mediaIds];
    for (const file of files) {
      const id = await uploadPhoto(file, 'trip', item.tripId, 0, generation);
      if (!mediaIds.includes(id)) mediaIds.push(id);
    }
    return api<Memory>(`/v1/memories/${item.id}`, { method: 'PUT', generation, body: { note, mediaIds } });
  });
  return <Modal title="Lưu kỷ niệm" close={() => { if (!write.pending) close(); }}>
    <form className="tm-form" onSubmit={async event => {
      event.preventDefault();
      if (await write.run(undefined)) { close(); saved(); }
    }}>
      <p>{item.title}</p>
      <label>Ghi chú riêng<textarea value={note} onChange={event => setNote(event.target.value)} maxLength={2000} rows={4} /></label>
      <label>Ảnh<input type="file" multiple accept="image/*" disabled={write.pending}
        onChange={event => setFiles(Array.from(event.target.files ?? []).slice(0, 20 - item.mediaIds.length))} /></label>
      <Message error={write.error} />
      <button className="tm-button tm-primary" disabled={write.pending}>Lưu kỷ niệm</button>
    </form>
  </Modal>;
}

function TripAlbum({ title, date, cover, count, photos, partial, open, guidePath }: {
  title: string; date: string; cover?: string; count: number; photos: number; partial: boolean; open: () => void; guidePath?: string;
}) {
  const suffix = partial ? '+' : '';
  return <article className="tm-trip-album">
    {cover && <img src={cover} alt="" loading="lazy" />}
    <div className="tm-trip-album-caption">
      <button type="button" className="tm-album-open" onClick={open} aria-label={'Mở album ' + title}>
        <strong>{title} · <time>Th{date.slice(5, 7)}/{date.slice(0, 4)}</time></strong>
      </button>
      <small>{count}{suffix} điểm đã ghé · {photos}{suffix} ảnh · <span className="tm-album-private">
        <LockKeyhole size={13} aria-hidden="true" /> Riêng tư</span></small>
    </div>
    {guidePath && <div className="tm-trip-album-actions tm-actions">
      <Link className="tm-button" to={guidePath}>Biến thành Living Guide</Link>
    </div>}
  </article>;
}

export function MemoryAlbum({ tripId, footprint = false, showMap }: { tripId?: string; footprint?: boolean; showMap?: () => void }) {
  const entries = usePaged<Memory>(endpoint('/v1/memories', { tripId }));
  const places = useCatalog<Pin>();
  const trips = useResource<Page<TripEntry>>(!tripId && !footprint ? '/v1/trips' : null);
  const [editing, setEditing] = useState<Memory | null>(null);
  const [openAlbum, setOpenAlbum] = useState<{ id: string; title: string } | null>(null);
  const [selectedPin, setSelectedPin] = useState('');
  const catalog = new Map(places.data?.items.map(place => [place.id, place]));
  const visited = new Set(entries.items.map(item => item.placeId));
  const pins = [...catalog.values()].filter((place): place is Pin & { coordinates: [number, number] } => (
    visited.has(place.id) && Boolean(place.coordinates?.some(value => value !== 0))
  ));
  const pin = pins.find(place => place.id === selectedPin) ?? pins[0];
  const grouped = new Map<string, Memory[]>();
  for (const item of entries.items) {
    const group = grouped.get(item.tripId) ?? [];
    group.push(item);
    grouped.set(item.tripId, group);
  }
  return <div className="tm-stack">
    <Message error={entries.error ?? entries.more.error} loading={entries.loading} retry={entries.refresh} />
    {entries.data && !entries.items.length && <Empty>Chưa có kỷ niệm. Đánh dấu Đã ghé trong Hôm nay để tạo album.</Empty>}
    {showMap && !footprint && entries.items.length > 0 && <div className="tm-footprint-summary tm-static-panel">
      <strong><MapPin size={17} /> Dấu chân hành trình</strong>
      <span className="tm-muted">{visited.size - Number(visited.has(null))}{entries.cursor ? '+' : ''} địa điểm đã ghé</span>
      <button type="button" className="tm-button" onClick={showMap}>Mở bản đồ dấu chân</button>
    </div>}
    {footprint && pin && <div className="tm-card tm-stack">
      <label>Điểm đã ghé <select value={pin.id} onChange={event => setSelectedPin(event.target.value)}>
        {pins.map(place => <option key={place.id} value={place.id}>{place.name}</option>)}
      </select></label>
      <iframe className="tm-map" title={`Bản đồ dấu chân tại ${pin.name}`} referrerPolicy="no-referrer" loading="lazy" src={mapEmbed(pin.coordinates)} />
    </div>}
    <div className="tm-memory-grid" data-journal={tripId && !footprint ? true : undefined}>{!tripId && !footprint ? [...grouped].map(([id, group]) => {
      const trip = trips.data?.items.find(entry => entry.id === id);
      const summary = trip?.available ? trip.trip : null;
      const title = summary?.title ?? 'Kỷ niệm chuyến đi';
      const placesVisited = new Set(group.flatMap(item => item.placeId ? [item.placeId] : []));
      const photos = group.reduce((count, item) => count + item.mediaIds.length, 0);
      const latest = group.reduce((a, b) => a.visitedAt > b.visitedAt ? a : b);
      const date = summary?.startDate ?? localDate(latest.timezone, new Date(latest.visitedAt));
      const cover = [...placesVisited].map(placeId => catalog.get(placeId)?.photo).find(Boolean);
      return <TripAlbum key={id} title={title} date={date} cover={cover} count={placesVisited.size}
        photos={photos} partial={Boolean(entries.cursor)} open={() => setOpenAlbum({ id, title })}
        guidePath={trip?.available && trip.role === 'OWNER' ? '/trips/' + id + '/memories' : undefined} />;
    }) : entries.items.map(item => {
      const place = item.placeId ? catalog.get(item.placeId) : undefined;
      return <article className="tm-card tm-stack tm-memory-card" key={item.id}>
        {!footprint && place && item.mediaIds.length === 0 && <figure>
          <img src={place.photo} alt="" /><figcaption>Ảnh địa điểm · {place.name}</figcaption>
        </figure>}
        <div className="tm-actions tm-page-with-actions"><h3>{item.title}</h3><span className="tm-muted"><LockKeyhole size={15} /> Chỉ mình tôi</span></div>
        <time className="tm-muted" dateTime={new Date(item.visitedAt).toISOString()}>{new Date(item.visitedAt).toLocaleDateString('vi', { timeZone: item.timezone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time>
        {footprint ? <>
          {place && <Link className="tm-inline-action" to={`/places/${place.id}`}><MapPin size={17} /> {place.name}</Link>}
          {place?.coordinates?.some(value => value !== 0) ? <a className="tm-button" href={`https://www.openstreetmap.org/?mlat=${place.coordinates[0]}&mlon=${place.coordinates[1]}`}>Xem bản đồ</a>
            : <span className="tm-muted">Chưa có tọa độ.</span>}
        </> : <>
          {place && <Link className="tm-inline-action" to={`/places/${place.id}`}><MapPin size={16} /> {place.name}</Link>}
          {item.note && <p className="tm-journal-note">{item.note}</p>}
          {item.mediaIds.length > 0 && <div className="tm-media-grid">
            {item.mediaIds.map(id => <PrivatePhoto key={id} path={`/v1/memories/${item.id}/media/${id}`} alt={`Kỷ niệm tại ${item.title}`} />)}
          </div>}
          <button className="tm-button" type="button" onClick={() => setEditing(item)}>Thêm ảnh hoặc ghi chú</button>
        </>}
      </article>;
    })}</div>
    <More cursor={entries.cursor} pending={entries.more.pending} onMore={() => void entries.more.run(undefined)} />
    {editing && <EditMemory item={editing} close={() => setEditing(null)} saved={entries.refresh} />}
    {openAlbum && <Modal title={openAlbum.title} close={() => setOpenAlbum(null)} sheet wide>
      <MemoryAlbum tripId={openAlbum.id} />
    </Modal>}
  </div>;
}

export function MemoriesPage() {
  const { data, share } = useTrip();
  const [map, setMap] = useState(false);
  if (data.role === 'VIEWER') return <Empty>Kỷ niệm không khả dụng trong chế độ Chỉ xem.</Empty>;
  return <div className="tm-stack">
    <header className="tm-actions tm-page-with-actions">
      <h2>Kỷ niệm</h2>
      {data.role === 'OWNER' && <button type="button" className="tm-button tm-primary" onClick={share}>Biến thành Living Guide</button>}
    </header>
    <div className="tm-page-tabs" role="group" aria-label="Chế độ xem kỷ niệm">
      <button type="button" aria-pressed={!map} onClick={() => setMap(false)}>Album</button>
      <button type="button" aria-pressed={map} onClick={() => setMap(true)}>Bản đồ dấu chân</button>
    </div>
    <MemoryAlbum tripId={data.trip.id} footprint={map} />
  </div>;
}

export function ShareTrip({ data, close, initialTab }: { data: TripResult; close: () => void; initialTab: 'dm' | 'guide' }) {
  const navigate = useNavigate();
  const publishForm = useId();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'dm' | 'invite' | 'guide'>(data.role === 'OWNER' ? initialTab : 'dm');
  const [monthOverride, setTravelMonth] = useState<string | null>(null);
  const [operationId, setOperationId] = useState(operationKey);
  const [description, setDescription] = useState({ summary: '', tips: '', visibility: 'members' });
  const preview = useResource<Preview>(data.role === 'OWNER' && tab === 'guide' ? `/v1/trips/${data.trip.id}/share/preview?schedule=1` : null);
  const travelMonth = monthOverride ?? preview.data?.travelMonth ?? '';
  const places = useCatalog<CatalogPlace>();
  const names = new Map(places.data?.items.map(place => [place.id, place.name]));
  const group = useMutation(async () => api<{ id: string }>('/v1/inbox', { method: 'POST', body: { tripId: data.trip.id } }));
  const publish = useMutation(async (form: FormData) => api<{ id: string }>(`/v1/trips/${data.trip.id}/share/guide`, {
    method: 'POST', body: {
      operationId, includeSchedule: true, baseRevision: preview.data?.revision, summary: form.get('summary'), tips: form.get('tips'), visibility: form.get('visibility'),
      travelMonth: travelMonth || undefined,
    },
  }));
  return <Modal title="Chia sẻ chuyến đi" close={close} wide sheet className="tm-dialog-publish" footer={tab === 'guide' && preview.data && <>
    <button className="tm-button" onClick={close} type="button">Hủy</button>
    <button className="tm-button tm-primary" form={publishForm} type="submit"
      disabled={publish.pending || !preview.data.itinerary.length}>Xác nhận xuất bản</button>
  </>}>
    <div className="tm-segments tm-theme-options" role="group" aria-label="Cách chia sẻ">
      {([['dm', 'Gửi tin nhắn', 'Gửi tin'], ['invite', 'Mời thành viên', 'Mời nhóm'], ['guide', 'Xuất bản Living Guide', 'Xuất bản']] as const)
        .map(([id, label, short]) => <button type="button" key={id} aria-label={label} aria-pressed={tab === id}
          disabled={id !== 'dm' && data.role !== 'OWNER'} onClick={() => setTab(id)}>
          <span className="tm-share-label">{label}</span><span className="tm-share-label-short">{short}</span>
        </button>)}
    </div>
    {tab === 'dm' && <div className="tm-stack"><p>Người nhận chỉ mở được chuyến đi khi có quyền truy cập.</p>
      <Link className="tm-button tm-primary" to={`/inbox?trip=${data.trip.id}`}>Chọn cuộc trò chuyện</Link>
      {data.role === 'OWNER' && <button type="button" className="tm-button" disabled={group.pending} onClick={async () => {
        const result = await group.run(undefined);
        if (result) { close(); navigate(`/inbox/${result.id}?trip=${data.trip.id}`); }
      }}>Mở nhóm chuyến đi</button>}
      <Message error={group.error} />
    </div>}
    {tab === 'invite' && <div className="tm-stack"><p>Chọn người nhận và vai trò dành cho chuyến đi này.</p>
      <Link className="tm-button tm-primary" to={`/trips/${data.trip.id}/members?${params}`} onClick={close}>Mời thành viên</Link>
    </div>}
    {tab === 'guide' && <>
      <Message error={preview.error} loading={preview.loading} retry={preview.refresh} />
      {preview.data && <form className="tm-form tm-share-preview" id={publishForm} onSubmit={async event => {
        event.preventDefault();
        const result = await publish.run(new FormData(event.currentTarget));
        if (result) { close(); navigate(`/guides/${result.id}`); }
      }}>
        <h3>Xem trước: Người khác sẽ thấy gì</h3>
        <div className="tm-conflict-columns">
          <section className="tm-card tm-stack tm-publish-guide">
            <p className="tm-preview-heading">Bản xem trước</p>
            <div className="tm-publish-preview-intro">
              {preview.data.cover && <img className="tm-preview-cover" src={preview.data.cover} alt="" />}
              <div><h4>{preview.data.title}</h4><p className="tm-muted">{preview.data.destination}</p>
                <GuideFacts travelMonth={travelMonth || undefined} costRange={preview.data.costRange} /></div>
            </div>
            {preview.data.itinerary.map(day => <p key={day.label}><strong>{day.label}</strong> · {day.stops ? day.stops.map(stop => [stop.time, stop.title].filter(Boolean).join(' ')).join(' · ') || 'Ngày tự do' : day.placeIds.map(id => names.get(id) ?? id).join(' · ')}</p>)}
            {!preview.data.itinerary.length && <Empty>Hãy xếp ít nhất một địa điểm vào lịch trình.</Empty>}
          </section>
          <section className="tm-card tm-stack tm-publish-allowlist">
            <h4>Thông tin sẽ xuất bản</h4>
            <p className="tm-muted">{description.visibility === 'public' ? 'Ai cũng có thể xem khi tính năng duyệt công khai được bật.' : 'Thành viên đã đăng nhập có thể xem.'}</p>
            <p><Check size={15} /> {preview.data.itinerary.length} ngày · {preview.data.itinerary.reduce((n,d) => n + (d.stops?.length ?? d.placeIds.length), 0)} hoạt động, gồm tên và giờ</p>
            {!!preview.data.unscheduled && <p>{preview.data.unscheduled} ý tưởng chưa xếp lịch sẽ không được chia sẻ.</p>}
            <p className="tm-muted">Kiểm tra tên hoạt động để tránh chia sẻ số điện thoại hoặc mã đặt chỗ.</p>
            {travelMonth && <p><Check size={15} /> Tháng trải nghiệm đã chọn</p>}
            {preview.data.costRange && <p><Check size={15} /> Khoảng chi phí tham khảo ẩn danh</p>}
            <h4>Dữ liệu được giữ riêng tư</h4>
            <p><LockKeyhole size={15} /> Ghi chú riêng</p>
            <p><LockKeyhole size={15} /> Sổ chi phí chi tiết và bảng nợ nhóm</p>
            <p><LockKeyhole size={15} /> Ngày đi cụ thể và ghi chú chung</p>
          </section>
        </div>
        <label>Tháng trải nghiệm (tùy chọn)<input type="month" value={travelMonth} min="1000-01" max="9999-12"
          onChange={event => setTravelMonth(event.target.value)} /></label>
        <details className="tm-publish-details">
          <summary>Tóm tắt, kinh nghiệm và phạm vi xem</summary>
          <div className="tm-form-grid">
            <label>Tóm tắt công khai<textarea rows={2} name="summary" maxLength={1200}
              value={description.summary} onChange={event => setDescription({ ...description, summary: event.target.value })} /></label>
            <label>Kinh nghiệm công khai<textarea rows={2} name="tips" maxLength={1200}
              value={description.tips} onChange={event => setDescription({ ...description, tips: event.target.value })} /></label>
          </div>
          <label>Ai có thể xem<select name="visibility" value={description.visibility} onChange={event => setDescription({ ...description, visibility: event.target.value })}>
            <option value="members">Thành viên</option><option value="public">Công khai</option>
          </select></label>
        </details>
        {description.summary.trim() && <p><strong>Tóm tắt</strong> · {description.summary}</p>}
        {description.tips.trim() && <p><strong>Kinh nghiệm</strong> · {description.tips}</p>}
        <Message error={publish.error} retry={() => { setOperationId(operationKey()); preview.refresh(); }} />
      </form>}
    </>}
  </Modal>;
}
