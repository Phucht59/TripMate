import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LockKeyhole, MapPin } from 'lucide-react';
import type { z } from 'zod';
import type { guidePreview, memory } from '@tripmate/api-contract/journey';
import { Empty, Message, Modal } from '@/components/tripmate/Controls';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { LiquidGlassSurface } from '@/components/tripmate/LiquidGlassSurface';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { api, endpoint, operationKey, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { uploadPhoto } from '@/lib/media';
import { useSession } from '@/lib/session';
import { More, type CatalogPlace } from './Community';
import { useTrip } from './Trips';
import { mapEmbed, type TripResult } from './journey';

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

export function MemoryAlbum({ tripId, footprint = false }: { tripId?: string; footprint?: boolean }) {
  const entries = usePaged<Memory>(endpoint('/v1/memories', { tripId }));
  const places = useResource<Page<Pin>>('/v1/places');
  const [editing, setEditing] = useState<Memory | null>(null);
  const [selectedPin, setSelectedPin] = useState('');
  const catalog = new Map(places.data?.items.map(place => [place.id, place]));
  const visited = new Set(entries.items.map(item => item.placeId));
  const pins = [...catalog.values()].filter((place): place is Pin & { coordinates: [number, number] } => (
    visited.has(place.id) && Boolean(place.coordinates?.some(value => value !== 0))
  ));
  const pin = pins.find(place => place.id === selectedPin) ?? pins[0];
  return <div className="tm-stack">
    <Message error={entries.error ?? entries.more.error} loading={entries.loading} retry={entries.refresh} />
    {entries.data && !entries.items.length && <Empty>Chưa có kỷ niệm. Đánh dấu Đã ghé trong Hôm nay để tạo album.</Empty>}
    {footprint && pin && <div className="tm-card tm-stack">
      <label>Điểm đã ghé <select value={pin.id} onChange={event => setSelectedPin(event.target.value)}>
        {pins.map(place => <option key={place.id} value={place.id}>{place.name}</option>)}
      </select></label>
      <iframe className="tm-map" title={`Bản đồ dấu chân tại ${pin.name}`} referrerPolicy="no-referrer" loading="lazy" src={mapEmbed(pin.coordinates)} />
    </div>}
    {entries.items.map(item => {
      const place = item.placeId ? catalog.get(item.placeId) : undefined;
      return <article className="tm-card tm-stack" key={item.id}>
        <div className="tm-actions tm-page-with-actions"><h3>{item.title}</h3><span className="tm-muted"><LockKeyhole size={15} /> Chỉ mình tôi</span></div>
        <time className="tm-muted" dateTime={new Date(item.visitedAt).toISOString()}>{new Date(item.visitedAt).toLocaleDateString('vi')}</time>
        {footprint ? <>
          {place && <Link className="tm-inline-action" to={`/places/${place.id}`}><MapPin size={17} /> {place.name}</Link>}
          {place?.coordinates?.some(value => value !== 0) ? <a className="tm-button" href={`https://www.openstreetmap.org/?mlat=${place.coordinates[0]}&mlon=${place.coordinates[1]}`}>Xem bản đồ</a>
            : <span className="tm-muted">Chưa có tọa độ.</span>}
        </> : <>
          {item.note && <p>{item.note}</p>}
          {item.mediaIds.length > 0 && <div className="tm-media-grid">
            {item.mediaIds.map(id => <PrivatePhoto key={id} path={`/v1/memories/${item.id}/media/${id}`} alt={`Kỷ niệm tại ${item.title}`} />)}
          </div>}
          <button className="tm-button" type="button" onClick={() => setEditing(item)}>Thêm ảnh hoặc ghi chú</button>
        </>}
      </article>;
    })}
    <More cursor={entries.cursor} pending={entries.more.pending} onMore={() => void entries.more.run(undefined)} />
    {editing && <EditMemory item={editing} close={() => setEditing(null)} saved={entries.refresh} />}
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

export function ShareTrip({ data, close }: { data: TripResult; close: () => void }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [tab, setTab] = useState(data.role === 'OWNER' ? 'guide' : 'dm');
  const [monthOverride, setTravelMonth] = useState<string | null>(null);
  const [operationId, setOperationId] = useState(operationKey);
  const preview = useResource<Preview>(data.role === 'OWNER' && tab === 'guide' ? `/v1/trips/${data.trip.id}/share/preview` : null);
  const travelMonth = monthOverride ?? preview.data?.travelMonth ?? '';
  const places = useResource<Page<CatalogPlace>>('/v1/places');
  const names = new Map(places.data?.items.map(place => [place.id, place.name]));
  const group = useMutation(async () => api<{ id: string }>('/v1/inbox', { method: 'POST', body: { tripId: data.trip.id } }));
  const publish = useMutation(async (form: FormData) => api<{ id: string }>(`/v1/trips/${data.trip.id}/share/guide`, {
    method: 'POST', body: {
      operationId, baseRevision: preview.data?.revision, summary: form.get('summary'), tips: form.get('tips'), visibility: form.get('visibility'),
      travelMonth: travelMonth || undefined,
    },
  }));
  return <Modal title="Chia sẻ chuyến đi" close={close} wide>
    <LiquidGlassSurface preset="segmented-bar" className="tm-theme-options" role="group" aria-label="Cách chia sẻ">
      {([['dm', 'Gửi tin nhắn'], ['invite', 'Mời thành viên'], ['guide', 'Xuất bản Living Guide']] as const).map(([id, label]) =>
        <button type="button" key={id} aria-pressed={tab === id} disabled={id !== 'dm' && data.role !== 'OWNER'}
          onClick={() => setTab(id)}>{label}</button>)}
    </LiquidGlassSurface>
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
      {preview.data && <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        const result = await publish.run(new FormData(event.currentTarget));
        if (result) { close(); navigate(`/guides/${result.id}`); }
      }}>
        <h3>Người khác sẽ thấy gì</h3>
        <div className="tm-conflict-columns">
          <section className="tm-card tm-stack">
            {preview.data.cover && <img className="tm-preview-cover" src={preview.data.cover} alt="" />}
            <h4>{preview.data.title}</h4>
            <p className="tm-muted">{preview.data.destination}</p>
            <GuideFacts travelMonth={travelMonth || undefined} costRange={preview.data.costRange} />
            {preview.data.itinerary.map(day => <p key={day.label}><strong>{day.label}</strong> · {day.placeIds.map(id => names.get(id) ?? id).join(' · ')}</p>)}
            {!preview.data.itinerary.length && <Empty>Hãy xếp ít nhất một địa điểm vào lịch trình.</Empty>}
          </section>
          <section className="tm-card tm-stack">
            <h4>Dữ liệu được giữ riêng tư</h4>
            <p><LockKeyhole size={15} /> Ghi chú riêng</p>
            <p><LockKeyhole size={15} /> Sổ chi phí chi tiết và bảng nợ nhóm</p>
            <p><LockKeyhole size={15} /> Liên hệ cá nhân và mã đặt chỗ</p>
          </section>
        </div>
        <label>Tháng trải nghiệm (tùy chọn)<input type="month" value={travelMonth} min="1000-01" max="9999-12"
          onChange={event => setTravelMonth(event.target.value)} /></label>
        <label>Tóm tắt công khai<textarea rows={2} name="summary" maxLength={1200} /></label>
        <label>Kinh nghiệm công khai<textarea rows={2} name="tips" maxLength={1200} /></label>
        <label>Ai có thể xem<select name="visibility"><option value="members">Thành viên</option><option value="public">Công khai</option></select></label>
        <Message error={publish.error} retry={() => { setOperationId(operationKey()); preview.refresh(); }} />
        <button className="tm-button tm-primary" disabled={publish.pending || !preview.data.itinerary.length}>Xác nhận xuất bản</button>
      </form>}
    </>}
  </Modal>;
}
