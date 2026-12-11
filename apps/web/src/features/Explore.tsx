import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, MapPin, Search } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { z } from 'zod';
import type { guideDetail, placeReview } from '@tripmate/api-contract/social';
import { Empty, Message, Modal } from '@/components/tripmate/Controls';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { api, endpoint, operationKey, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import { More, PlacePicker, PostCard, type CatalogPlace, type Post } from './Community';

type Guide = z.infer<typeof guideDetail>;
type Review = z.infer<typeof placeReview>;
type Place = CatalogPlace & {
  photoCredit: { title: string; url: string; license: string; author: string };
  hours: string | null; admission: string | null; checkedAt: string | null; coordinates: [number, number] | null; coordinatesSource?: string;
};
const filters = ['Tất cả', 'Địa điểm', 'Living Guide', 'Bài viết', 'Thiên nhiên', 'Văn hóa'];
const regions = ['Miền Bắc', 'Miền Trung', 'Miền Nam', 'Quốc tế'];

export function PlaceTile({ place }: { place: CatalogPlace }) {
  return <Link className="tm-place-card" to={`/places/${place.id}`}>
    <img src={place.photo} alt="" loading="lazy" />
    <div><strong>{place.name}</strong><span>{place.destination} · {place.category}</span></div>
  </Link>;
}

export function GuideTile({ guide, featured = false }: { guide: Guide; featured?: boolean }) {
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
  const destinationPresent = regions.includes(draft.destination) ||
    places.data?.items.some(place => place.destination === draft.destination);
  const changeFilter = (value: Partial<typeof draft>) =>
    set('explore', { ...useWorkspace.getState().explore, ...value });
  const matches = result.items.filter(place => !['Thiên nhiên', 'Văn hóa'].includes(filter) || place.category === filter);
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
    <header className="tm-page-header"><h1>Khám phá</h1></header>
    <div className="tm-screen-body tm-explore tm-stack">
      <div className="tm-explore-search">
        <label className="tm-search-field"><Search size={20} aria-hidden="true" />
          <input type="search" aria-label="Tìm kiếm trên TripMate" placeholder="Tìm địa điểm, bài viết, cẩm nang…"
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
      <div className="tm-actions" role="group" aria-label="Loại nội dung và gu du lịch">
        {filters.map(name => <button type="button" key={name} className="tm-chip" aria-pressed={filter === name}
          onClick={() => changeFilter({ filter: name })}>{name}</button>)}
      </div>
      {(filter === 'Tất cả' || filter === 'Living Guide') && <section className="tm-stack">
        <h2>Living Guide</h2>
        <Message loading={guides.loading} error={guides.error ?? guides.more.error} retry={guides.refresh} />
        {guides.data && !guides.items.length && <Empty>Chưa có cẩm nang phù hợp.</Empty>}
        {guides.items.map((guide, index) => <GuideTile key={guide.id} guide={guide} featured={index === 0} />)}
        <More cursor={guides.cursor} pending={guides.more.pending} onMore={() => void guides.more.run(undefined)} />
      </section>}
      {filter !== 'Living Guide' && filter !== 'Bài viết' && <section className="tm-stack">
        <h2>Điểm đến</h2>
        <Message loading={result.loading} error={result.error} retry={result.refresh} />
        {result.data && !matches.length && <Empty>Chưa tìm thấy địa điểm phù hợp.</Empty>}
        <div className="tm-place-grid">{matches.map(place => <PlaceTile key={place.id} place={place} />)}</div>
        <More cursor={result.cursor} pending={result.more.pending} onMore={() => void result.more.run(undefined)} />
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
  const review = useMutation(async (data: FormData) => api(`/v1/places/${placeId}/review`, {
    method: 'PUT', body: { stars: Number(data.get('stars')), text: data.get('text') },
  }));
  return <section className="tm-screen">
    <header className="tm-page-header">
      <Link className="tm-inline-action" to={comesFromPost ? `/posts/${comesFromPost}` : '/explore'}>
        <ArrowLeft size={18} /> {comesFromPost ? 'Quay lại bài viết' : 'Quay lại Khám phá'}
      </Link>
      <h1>{place.data?.name ?? 'Địa điểm'}</h1>
    </header>
    <div className="tm-screen-body tm-explore tm-stack">
      <Message error={place.error} loading={place.loading} retry={place.refresh} />
      {place.data && <>
        <figure className="tm-place-hero">
          <img src={place.data.photo} alt={place.data.name} />
          <figcaption><a href={place.data.photoCredit.url}>{place.data.photoCredit.author} · {place.data.photoCredit.license}</a></figcaption>
        </figure>
        <section className="tm-card tm-stack">
          <h2>{place.data.destination} · {place.data.category}</h2>
          <dl className="tm-facts">
            <dt>Giờ mở cửa</dt><dd>{place.data.hours ?? 'Chưa có thông tin'}</dd>
            <dt>Giá tham quan</dt><dd>{place.data.admission ?? 'Chưa có thông tin'}</dd>
            <dt>Cập nhật dữ liệu</dt><dd>{place.data.checkedAt ?? 'Chưa có thông tin'}</dd>
            <dt>Nguồn ảnh</dt><dd><a href={place.data.photoCredit.url}>{place.data.photoCredit.title}</a></dd>
            {place.data.coordinatesSource && <><dt>Nguồn tọa độ</dt><dd><a href={place.data.coordinatesSource}>UNESCO</a></dd></>}
          </dl>
          {place.data.coordinates?.some(value => value !== 0) && <a className="tm-button" href={`https://www.openstreetmap.org/?mlat=${place.data.coordinates[0]}&mlon=${place.data.coordinates[1]}`}>
            <MapPin size={17} /> Mở bản đồ
          </a>}
          {user ? <SaveButton kind="place" id={place.data.id} />
            : <Link to="/auth" className="tm-button tm-primary" state={{ returnTo: pathname }}>Đăng nhập để lưu</Link>}
        </section>
        <section className="tm-stack"><h2>Bài viết về địa điểm</h2>
          <Message error={posts.error} loading={posts.loading} retry={posts.refresh} />
          {posts.data && !posts.items.length && <Empty>Chưa có bài viết về địa điểm này.</Empty>}
          {posts.items.map(post => <PostCard key={post.id} item={post} places={[place.data!]} />)}
          <More cursor={posts.cursor} pending={posts.more.pending} onMore={() => void posts.more.run(undefined)} />
        </section>
        <section className="tm-stack"><h2>Living Guide có địa điểm này</h2>
          <Message error={guides.error} loading={guides.loading} retry={guides.refresh} />
          {guides.data && !guides.items.length && <Empty>Chưa có Living Guide về địa điểm này.</Empty>}
          {guides.items.map(guide => <GuideTile key={guide.id} guide={guide} />)}
          <More cursor={guides.cursor} pending={guides.more.pending} onMore={() => void guides.more.run(undefined)} />
        </section>
        <section className="tm-stack"><h2>Đánh giá địa điểm</h2>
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
        </section>
      </>}
    </div>
  </section>;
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
