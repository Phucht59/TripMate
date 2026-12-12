import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Clock3, MapPin, Plus, Search, Ticket } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { z } from 'zod';
import type { guideDetail, placeReview } from '@tripmate/api-contract/social';
import { Empty, Message, Modal } from '@/components/tripmate/Controls';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { api, endpoint, operationKey, TripMateError, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import { More, PlacePicker, PostCard, type CatalogPlace, type Post } from './Community';
import { applyTrip, type TripEntry, type TripResult } from './journey';

type Guide = z.infer<typeof guideDetail>;
type Review = z.infer<typeof placeReview>;
type Place = CatalogPlace & {
  photoCredit: { title: string; url: string; license: string; author: string };
  hours: string | null; admission: string | null; checkedAt: string | null; coordinates: [number, number] | null; coordinatesSource?: string;
};
const filters = ['Tất cả', 'Living Guide', 'Địa điểm', 'Ẩm thực', 'Thiên nhiên', 'Cà phê & Chill', 'Đi tự túc', 'Tiết kiệm', 'Văn hóa', 'Bài viết'];
const interests: Record<string, RegExp> = {
  'Ẩm thực': /ẩm thực|quán ăn|món ăn|ăn uống/iu, 'Cà phê & Chill': /cà phê|cafe|café/iu,
  'Đi tự túc': /tự túc|đi bộ/iu, 'Tiết kiệm': /tiết kiệm|miễn phí/iu, 'Thiên nhiên': /thiên nhiên/iu, 'Văn hóa': /văn hóa/iu,
};
const regions = ['Miền Bắc', 'Miền Trung', 'Miền Nam', 'Quốc tế'];

export function PlaceTile({ place }: { place: CatalogPlace }) {
  return <Link className="tm-place-card" to={`/places/${place.id}`}>
    <img src={place.photo} alt="" loading="lazy" />
    <div data-photo-caption><strong>{place.name}</strong><span>{place.destination} · {place.category}</span></div>
  </Link>;
}

export function GuideTile({ guide, featured = false }: { guide: Guide; featured?: boolean }) {
  const [copy, setCopy] = useState(false);
  const user = useSession(state => state.user);
  if (featured && guide.cover) return <article className="tm-guide-card tm-card tm-guide-featured">
    <img src={guide.cover} alt="" />
    <div data-photo-caption>
      <p className="tm-photo-eyebrow">Living Guide nổi bật{guide.travelMonth && ' · Đi tháng ' + guide.travelMonth.slice(5) + '/' + guide.travelMonth.slice(0, 4)}</p>
      <h3>{guide.title}</h3>
      <div className="tm-guide-facts-line">
        <GuideFacts compact costRange={guide.costRange} />
        <p className="tm-guide-byline">{guide.itinerary.length} ngày · @{guide.author.handle}</p>
      </div>
      <div className="tm-actions">
        {user ? <button type="button" className="tm-button tm-primary" onClick={() => setCopy(true)}>Dùng làm chuyến đi</button>
          : <Link className="tm-button tm-primary" to="/auth" state={{ returnTo: '/guides/' + guide.id }}>Dùng làm chuyến đi</Link>}
        <Link className="tm-button tm-photo-action" to={'/guides/' + guide.id}>Xem cẩm nang</Link>
      </div>
    </div>
    {copy && <GuideCopyDialog guide={guide} close={() => setCopy(false)} />}
  </article>;
  return <Link className={`tm-guide-card tm-card ${featured && guide.cover ? 'tm-guide-featured' : ''}`} to={`/guides/${guide.id}`}>
    {guide.cover && <img src={guide.cover} alt="" loading="lazy" />}
    <div>
      <p className="tm-muted">{guide.destination} · {guide.itinerary.length} ngày</p>
      <h3>{guide.title}</h3>
      <GuideFacts travelMonth={guide.travelMonth} costRange={guide.costRange} />
      <p className="tm-clamped">{guide.summary}</p>
      <span className="tm-muted">@{guide.author.handle}</span>
    </div>
  </Link>;
}

export function ExplorePage() {
  const draft = useWorkspace(state => state.explore);
  const set = useWorkspace(state => state.update);
  const restore = useRef(draft.scrollTop);
  const places = useResource<Page<CatalogPlace>>('/v1/places');
  const result = usePaged<CatalogPlace>(endpoint('/v1/places', { query: draft.query, destination: draft.destination }));
  const guides = usePaged<Guide>(endpoint('/v1/guides', { query: draft.query, destination: draft.destination }));
  const posts = usePaged<Post>(draft.filter === 'Bài viết' ? '/v1/community' : null);
  const filter = draft.filter || filters[0];
  const interest = interests[filter];
  const matchingGuides = interest ? guides.items.filter(guide =>
    interest.test([guide.title, guide.summary, guide.tips].join(' ')) ||
    filter === 'Tiết kiệm' && (guide.costRange?.max ?? Infinity) <= 2_000_000) : guides.items;
  const showGuides = filter === 'Tất cả' || filter === 'Living Guide' || Boolean(interest && matchingGuides.length);
  const featured = matchingGuides.find(guide => guide.costRange && guide.travelMonth) ?? matchingGuides[0];
  const destinationPresent = regions.includes(draft.destination) ||
    places.data?.items.some(place => place.destination === draft.destination);
  const changeFilter = (value: Partial<typeof draft>) =>
    set('explore', { ...useWorkspace.getState().explore, ...value });
  const matches = result.items.filter(place => !interest || interest.test(place.name + ' ' + place.category));
  const matchingPosts = posts.items.filter(item => (
    (!draft.query || item.body.toLocaleLowerCase('vi').includes(draft.query.toLocaleLowerCase('vi'))) &&
    (!draft.destination || (places.data?.items ?? []).some(place =>
      (place.destination === draft.destination || place.region === draft.destination) && item.placeIds.includes(place.id)))
  ));
  useLayoutEffect(() => {
    if (!result.loading && restore.current > 0) {
      window.scrollTo(0, restore.current);
      restore.current = 0;
    }
  }, [result.loading]);
  useLayoutEffect(() => {
    const remember = () => {
      const state = useWorkspace.getState();
      state.update('explore', { ...state.explore, scrollTop: window.scrollY });
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, []);

  return <section className="tm-screen">
    <header className="tm-page-header tm-explore-header"><h1>Khám phá</h1>
      <div className="tm-explore-search">
        <label className="tm-search-field"><Search size={20} aria-hidden="true" />
          <input type="search" aria-label="Tìm kiếm trên TripMate" placeholder="Tìm địa điểm…"
            value={draft.query} onChange={event => changeFilter({ query: event.target.value })} />
        </label>
        <select aria-label="Điểm đến" value={draft.destination} onChange={event => changeFilter({ destination: event.target.value })}>
          <option value="">Mọi điểm đến</option>
          {draft.destination && !destinationPresent && <option value={draft.destination}>{draft.destination}</option>}
          {regions.map(region => <optgroup key={region} label={region}>
            <option value={region}>{region}</option>
            {(places.data?.items ?? []).filter(place => place.region === region).map(place =>
              <option key={place.id} value={place.destination}>{place.destination}</option>)}
          </optgroup>)}
        </select>
      </div>
    </header>
    <div className="tm-screen-body tm-discovery-content tm-stack">
      <div className="tm-actions tm-explore-filters" role="group" aria-label="Loại nội dung và gu du lịch">
        {filters.map(name => <button type="button" key={name} className="tm-chip" aria-pressed={filter === name}
          onClick={() => changeFilter({ filter: name })}>{name}</button>)}
      </div>
      {showGuides && <section className="tm-stack">
        <Message loading={guides.loading} error={guides.error ?? guides.more.error} retry={guides.refresh} />
        {guides.data && !guides.items.length && <Empty>Chưa có cẩm nang phù hợp.</Empty>}
        {featured && <GuideTile guide={featured} featured />}
      </section>}
      {filter !== 'Living Guide' && filter !== 'Bài viết' && <section className="tm-stack">
        <h2>Điểm đến đang xu hướng</h2>
        <Message loading={result.loading} error={result.error} retry={result.refresh} />
        {result.data && !matches.length && <Empty>Chưa tìm thấy địa điểm phù hợp.</Empty>}
        <div className="tm-place-grid tm-discovery-grid">{matches.map(place => <PlaceTile key={place.id} place={place} />)}</div>
        <More cursor={result.cursor} pending={result.more.pending} onMore={() => void result.more.run(undefined)} />
      </section>}
      {showGuides && matchingGuides.length > 1 && <section className="tm-stack">
        <h2>Cẩm nang cộng đồng mới nhất</h2>
        <div className="tm-guide-grid">{matchingGuides.filter(guide => guide.id !== featured?.id).map(guide => <GuideTile key={guide.id} guide={guide} />)}</div>
        <More cursor={guides.cursor} pending={guides.more.pending} onMore={() => void guides.more.run(undefined)} />
      </section>}
      {filter === 'Bài viết' && <section className="tm-stack">
        <h2>Bài viết</h2>
        <Message loading={posts.loading} error={posts.error} retry={posts.refresh} />
        {posts.data && !matchingPosts.length && <Empty>Chưa tìm thấy bài viết phù hợp.</Empty>}
        {matchingPosts.map(post => <PostCard key={post.id} item={post} places={places.data?.items ?? []} />)}
        <More cursor={posts.cursor} pending={posts.more.pending} onMore={() => void posts.more.run(undefined)} />
      </section>}
    </div>
  </section>;
}

export function PlacePage() {
  const { placeId } = useParams();
  const { state, pathname } = useLocation();
  const comesFromPost = state?.fromPostId as string | undefined;
  const place = useResource<Place>(`/v1/places/${placeId}`);
  const user = useSession(state => state.user);
  const posts = usePaged<Post>(endpoint('/v1/community', { placeId }));
  const guides = usePaged<Guide>(endpoint('/v1/guides', { placeId }));
  const reviews = usePaged<Review>(`/v1/places/${placeId}/reviews`);
  const account = useResource<{ profile: { handle: string } | null }>(user ? '/v1/account' : null);
  const own = reviews.items.find(review => review.author.handle === account.data?.profile?.handle);
  const [tab, setTab] = useState('Bài viết');
  const [adding, setAdding] = useState(false);
  const review = useMutation(async (data: FormData) => api(`/v1/places/${placeId}/review`, {
    method: 'PUT', body: { stars: Number(data.get('stars')), text: data.get('text') },
  }));
  return <section className="tm-screen">
    <header className="tm-page-header">
      <Link className="tm-inline-action" to={comesFromPost ? `/posts/${comesFromPost}` : '/explore'}>
        <ArrowLeft size={18} /> {comesFromPost ? 'Quay lại bài viết' : 'Quay lại Khám phá'}
      </Link>
      {!place.data && <h1>Địa điểm</h1>}
    </header>
    <div className="tm-screen-body tm-place-content tm-stack">
      <Message error={place.error} loading={place.loading} retry={place.refresh} />
      {place.data && <>
        <div className="tm-place-intro">
          <figure className="tm-place-hero">
            <img src={place.data.photo} alt={place.data.name} />
            <figcaption><a href={place.data.photoCredit.url}>{place.data.photoCredit.author} · {place.data.photoCredit.license}</a></figcaption>
          </figure>
          <div className="tm-stack">
            <h1>{place.data.name}</h1>
            <p className="tm-inline-meta"><MapPin size={18} />{place.data.destination} · {place.data.category}</p>
            <p className="tm-muted">Nguồn catalog TripMate{place.data.checkedAt && ' · ' + place.data.checkedAt}</p>
            {reviews.items.length > 0 && <p>{(reviews.items.reduce((sum, item) => sum + item.stars, 0) / reviews.items.length).toLocaleString('vi', { maximumFractionDigits: 1 })} / 5 · {reviews.items.length}{reviews.cursor ? '+' : ''} đánh giá</p>}
            <div className="tm-actions">
              {user ? <><button className="tm-button tm-primary" type="button" onClick={() => setAdding(true)}>
                <Plus size={17} /> Thêm vào chuyến đi</button><SaveButton kind="place" id={place.data.id} /></>
                : <Link to="/auth" className="tm-button tm-primary" state={{ returnTo: pathname }}>Đăng nhập để lưu</Link>}
            </div>
          </div>
        </div>
        <section className="tm-place-information tm-card">
          <h2>Thông tin thực tế</h2>
          <dl>
            <div><dt><Clock3 size={17} />Giờ mở cửa</dt><dd>{place.data.hours ?? 'Chưa có thông tin'}</dd></div>
            <div><dt><Ticket size={17} />Giá tham quan</dt><dd>{place.data.admission ?? 'Chưa có thông tin'}</dd></div>
            <div><dt><MapPin size={17} />Vị trí bản đồ</dt><dd>{place.data.coordinates?.some(value => value !== 0)
              ? <a href={`https://www.openstreetmap.org/?mlat=${place.data.coordinates[0]}&mlon=${place.data.coordinates[1]}`}>
                Mở bản đồ
              </a> : 'Chưa có tọa độ'}{place.data.coordinatesSource && <> · <a href={place.data.coordinatesSource}>Nguồn tọa độ</a></>}</dd></div>
          </dl>
        </section>
        <div className="tm-page-tabs" role="group" aria-label="Nội dung địa điểm">
          {['Bài viết', 'Living Guide', 'Đánh giá'].map(label => <button key={label} type="button" aria-pressed={tab === label}
            onClick={() => setTab(label)}>{label}</button>)}
        </div>
        {tab === 'Bài viết' && <section className="tm-stack"><h2>Bài viết về địa điểm</h2>
          <Message error={posts.error} loading={posts.loading} retry={posts.refresh} />
          {posts.data && !posts.items.length && <Empty>Chưa có bài viết về địa điểm này.</Empty>}
          <div className="tm-place-post-grid">{posts.items.map(post => <PostCard key={post.id} item={post} places={[place.data!]} />)}</div>
          <More cursor={posts.cursor} pending={posts.more.pending} onMore={() => void posts.more.run(undefined)} />
        </section>}
        {tab === 'Living Guide' && <section className="tm-stack"><h2>Living Guide có địa điểm này</h2>
          <Message error={guides.error} loading={guides.loading} retry={guides.refresh} />
          {guides.data && !guides.items.length && <Empty>Chưa có Living Guide về địa điểm này.</Empty>}
          {guides.items.map(guide => <GuideTile key={guide.id} guide={guide} />)}
          <More cursor={guides.cursor} pending={guides.more.pending} onMore={() => void guides.more.run(undefined)} />
        </section>}
        {tab === 'Đánh giá' && <section className="tm-stack"><h2>Đánh giá địa điểm</h2>
          <Message loading={reviews.loading} error={reviews.error ?? review.error} retry={reviews.refresh} />
          {reviews.items.map(item => <article className="tm-card tm-stack" key={item.id}>
            <Link to={`/u/${item.author.handle}`}>@{item.author.handle}</Link>
            <span aria-label={`${item.stars} trên 5 sao`}>{item.stars}/5 sao</span><p>{item.text}</p>
          </article>)}
          <More cursor={reviews.cursor} pending={reviews.more.pending} onMore={() => void reviews.more.run(undefined)} />
          {user && !reviews.loading && !account.loading && <form className="tm-card tm-form" key={own?.updatedAt ?? 'new'}
            onSubmit={async event => {
              event.preventDefault();
              if (await review.run(new FormData(event.currentTarget))) reviews.refresh();
            }}>
            <label>Điểm đánh giá<select name="stars" defaultValue={own?.stars ?? 5}>
              {[5, 4, 3, 2, 1].map(score => <option key={score} value={score}>{score} sao</option>)}
            </select></label>
            <label>Nhận xét<textarea name="text" rows={3} maxLength={1500} defaultValue={own?.text ?? ''} required /></label>
            <button className="tm-button" disabled={review.pending}>{own ? 'Cập nhật đánh giá' : 'Gửi đánh giá'}</button>
          </form>}
        </section>}
        {adding && <AddPlaceToTrip place={place.data} close={() => setAdding(false)} />}
      </>}
    </div>
  </section>;
}

function AddPlaceToTrip({ place, close }: { place: Place; close: () => void }) {
  const trips = usePaged<TripEntry>('/v1/trips');
  const [tripId, select] = useState('');
  const attempt = useRef<{ tripId: string; baseRevision: number; operationId: string } | null>(null);
  const [stopId] = useState(() => crypto.randomUUID());
  const navigate = useNavigate();
  const add = useMutation(async () => {
    if (!attempt.current || attempt.current.tripId !== tripId) {
      const { trip } = await api<TripResult>('/v1/trips/' + tripId);
      attempt.current = { tripId, baseRevision: trip.revision, operationId: operationKey() };
    }
    const { operationId, baseRevision } = attempt.current;
    try {
      return await applyTrip(tripId, { action: 'save-stop', operationId, baseRevision, stopId,
        fields: { title: place.name, placeId: place.id, time: null, date: null, dayIndex: null, sharedNote: '' }, privateNote: '' }, true);
    } catch (error) {
      if (error instanceof TripMateError && error.status === 409) attempt.current = null;
      throw error;
    }
  });
  const editable = trips.items.filter(item => item.available && item.trip.state === 'OPEN' && ['OWNER', 'EDITOR'].includes(item.role));
  return <Modal title="Thêm vào chuyến đi" close={close}>
    <form className="tm-form" onSubmit={async event => {
      event.preventDefault();
      if (await add.run(undefined)) navigate('/trips/' + tripId + '/planner');
    }}>
      <label>Chuyến đi<select value={tripId} onChange={event => select(event.target.value)} disabled={add.pending} required>
        <option value="">Chọn chuyến đi</option>
        {editable.map(item => item.available && <option key={item.id} value={item.id}>{item.trip.title}</option>)}
      </select></label>
      <More cursor={trips.cursor} pending={trips.more.pending} onMore={() => void trips.more.run(undefined)} />
      <Message error={trips.error ?? add.error} loading={trips.loading} />
      <button type="submit" className="tm-button tm-primary" disabled={!tripId || add.pending}>Thêm địa điểm</button>
    </form>
  </Modal>;
}

export function GuideCopyDialog({ guide, close }: { guide: { id: string; title: string; version: number }; close: () => void }) {
  const navigate = useNavigate();
  const [operationId] = useState(operationKey);
  const copy = useMutation(async (startDate: string | null) => api<{ id: string }>('/v1/trips/copy', {
    method: 'POST', body: { operationId, guideId: guide.id, version: guide.version, startDate },
  }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const startDate = String(new FormData(event.currentTarget).get('startDate')) || null;
    const saved = await copy.run(startDate);
    if (saved) { close(); navigate(`/trips/${saved.id}/planner`); }
  }
  return <Modal title="Dùng làm chuyến đi" close={() => { if (!copy.pending) close(); }}>
    <form className="tm-form" onSubmit={submit}>
      <p>{guide.title} · V{guide.version}</p>
      <label>Ngày bắt đầu<input name="startDate" type="date" disabled={copy.pending} /></label>
      <p className="tm-muted">Để trống nếu chưa chốt ngày.</p>
      <Message error={copy.error} />
      <button className="tm-button tm-primary" disabled={copy.pending}>Tạo chuyến đi</button>
    </form>
  </Modal>;
}

export function GuidePage() {
  const { guideId } = useParams();
  const [params] = useSearchParams();
  const guide = useResource<Guide>(endpoint(`/v1/guides/${guideId}`, { version: params.get('version') ?? undefined }));
  const places = useResource<Page<CatalogPlace>>('/v1/places');
  const names = new Map(places.data?.items.map(item => [item.id, item.name]));
  const [copy, setCopy] = useState(false);
  const [withdraw, setWithdraw] = useState(false);
  const user = useSession(state => state.user);
  const account = useResource<{ profile: { handle: string } | null }>(user ? '/v1/account' : null);
  const deletion = useMutation(async () => api(`/v1/guides/${guideId}`, { method: 'DELETE' }));
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>{guide.data?.title ?? 'Living Guide'}</h1></header>
    <div className="tm-screen-body tm-explore tm-stack">
      <Message error={guide.error} loading={guide.loading} retry={guide.refresh} />
      {guide.data && <>
        {guide.data.cover && <figure className="tm-place-hero"><img src={guide.data.cover} alt="" /></figure>}
        <p className="tm-muted">{guide.data.destination} · V{guide.data.version} · <Link to={`/u/${guide.data.author.handle}`}>@{guide.data.author.handle}</Link></p>
        <GuideFacts travelMonth={guide.data.travelMonth} costRange={guide.data.costRange} />
        <p>{guide.data.summary}</p>
        <p className="tm-muted">{guide.data.tier === 'explore' ? 'Living Guide trên Khám phá' : 'Living Guide cá nhân'}</p>
        {guide.data.itinerary.map((day, index) => <section className="tm-card tm-stack" key={index}>
          <h2>{day.label}</h2>
          <ol className="tm-itinerary">{day.placeIds.map((placeId, index) => <li key={placeId + index}>
            <Link to={`/places/${placeId}`}>{names.get(placeId) ?? placeId}</Link>
          </li>)}</ol>
        </section>)}
        {guide.data.tips && <section className="tm-card"><h2>Kinh nghiệm</h2><p>{guide.data.tips}</p></section>}
        {user ? <div className="tm-actions"><button className="tm-button tm-primary" type="button" onClick={() => setCopy(true)}>Dùng làm chuyến đi</button>
          <SaveButton kind="guide" id={guide.data.id} /></div>
          : <Link to="/auth" className="tm-button tm-primary" state={{ returnTo: `/guides/${guideId}?${params}` }}>Dùng làm chuyến đi</Link>}
        {copy && <GuideCopyDialog guide={guide.data} close={() => setCopy(false)} />}
        {guide.data.author.handle === account.data?.profile?.handle && <div className="tm-actions">
          <Link className="tm-button" to={endpoint('/community', { create: 'post', guide: guide.data.id })}>Chia sẻ lên Cộng đồng</Link>
          <button className="tm-button" type="button" onClick={() => setWithdraw(true)}>Thu hồi Living Guide</button>
        </div>}
      </>}
    </div>
    {withdraw && <Modal title="Thu hồi Living Guide" close={() => setWithdraw(false)}>
      <div className="tm-stack"><p>Người khác sẽ không thể mở liên kết cẩm nang này. Các chuyến đi đã tạo từ cẩm nang vẫn tồn tại.</p>
        <Message error={deletion.error} />
        <button className="tm-button tm-primary" type="button" disabled={deletion.pending} onClick={async () => {
          if (await deletion.run(undefined)) { setWithdraw(false); guide.refresh(); }
        }}>Xác nhận thu hồi</button>
      </div>
    </Modal>}
  </section>;
}

export function GuideEditorPage() {
  const places = useResource<Page<CatalogPlace>>('/v1/places');
  const [days, setDays] = useState([[] as string[]]);
  const [operationId] = useState(operationKey);
  const navigate = useNavigate();
  const save = useMutation(async (form: FormData) => api<{ id: string }>('/v1/guides', {
    method: 'POST', body: {
      operationId, title: form.get('title'), destination: form.get('destination'), summary: form.get('summary'), tips: form.get('tips'),
      itinerary: days.map((placeIds, index) => ({ label: `Ngày ${index + 1}`, placeIds })), visibility: form.get('visibility'),
      travelMonth: form.get('travelMonth') || undefined,
    },
  }));
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>Tạo Living Guide</h1></header>
    <form className="tm-screen-body tm-form tm-explore" onSubmit={async event => {
      event.preventDefault();
      const result = await save.run(new FormData(event.currentTarget));
      if (result) navigate(`/guides/${result.id}`);
    }}>
      <label>Tên cẩm nang<input name="title" maxLength={120} required /></label>
      <label>Điểm đến<input name="destination" maxLength={100} required /></label>
      <label>Tháng trải nghiệm (tùy chọn)<input type="month" name="travelMonth" min="1000-01" max="9999-12" /></label>
      <label>Tóm tắt<textarea name="summary" maxLength={1200} rows={3} /></label>
      <label>Kinh nghiệm công khai<textarea name="tips" maxLength={1200} rows={3} /></label>
      {days.map((selected, index) => <div className="tm-card" key={index}>
        <h2>Ngày {index + 1}</h2>
        <PlacePicker choices={places.data?.items ?? []} selected={selected} change={ids =>
          setDays(days.map((day, current) => current === index ? ids : day))} />
      </div>)}
      <button type="button" className="tm-button" onClick={() => setDays([...days, []])} disabled={days.length >= 14}>Thêm ngày</button>
      <label>Ai có thể xem<select name="visibility"><option value="members">Thành viên</option><option value="public">Công khai</option></select></label>
      <Message error={save.error} />
      <button className="tm-button tm-primary" disabled={save.pending || days.some(day => !day.length)}>Xuất bản Living Guide</button>
    </form>
  </section>;
}
