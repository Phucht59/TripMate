import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Camera, MapPin, MessageCircle, Route as RouteIcon } from 'lucide-react';
import type { z } from 'zod';
import type { comment, guideDetail, post } from '@tripmate/api-contract/social';
import { BrandIcon } from '@/components/tripmate/Brand';
import { Empty, Message, Modal } from '@/components/tripmate/Controls';
import { LiquidGlassSurface } from '@/components/tripmate/LiquidGlassSurface';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { api, endpoint, operationKey, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { uploadPhoto } from '@/lib/media';
import { useSession } from '@/lib/session';
import { useWorkspace, type PostKind } from '@/state/workspace';
import { GuideCopyDialog } from './Explore';
import { StoryStrip } from './Stories';

export type Post = z.infer<typeof post>;
type Comment = z.infer<typeof comment>;
type Guide = z.infer<typeof guideDetail>;
export type CatalogPlace = { id: string; name: string; destination: string; category: string; region: string; photo: string };

const dateTime = new Intl.DateTimeFormat('vi', { dateStyle: 'medium', timeStyle: 'short' });
const postKinds = [
  ['status', 'Trạng thái'], ['photo', 'Ảnh & Trải nghiệm'], ['trip', 'Chia sẻ chuyến đi'],
] as const;
const audiences = { public: 'Công khai', followers: 'Người theo dõi', private: 'Chỉ mình tôi' };

function authorName(name: string) { return name.trim().slice(0, 1).toLocaleUpperCase('vi'); }

export function More({ cursor, pending, onMore }: { cursor?: string | null; pending?: boolean; onMore: () => void }) {
  return cursor && <button type="button" className="tm-button" disabled={pending} onClick={onMore}>Tải thêm</button>;
}

export function PlaceChip({ place, postId }: { place: CatalogPlace; postId?: string }) {
  return <Link to={`/places/${place.id}`} state={postId ? { fromPostId: postId } : undefined} className="tm-chip">
    <BrandIcon name="pin" />{place.name}
  </Link>;
}

function PlaceTags({ ids, places, postId }: { ids: string[]; places: CatalogPlace[]; postId?: string }) {
  const byId = new Map(places.map(place => [place.id, place]));
  return ids.length > 0 && <div className="tm-actions">{ids.map(id => {
    const place = byId.get(id);
    return place && <PlaceChip key={id} place={place} postId={postId} />;
  })}</div>;
}

export function PlacePicker({ choices, selected, change, max = 8 }: {
  choices: CatalogPlace[]; selected: string[]; change: (ids: string[]) => void; max?: number;
}) {
  return <fieldset className="tm-placement">
    <legend>Gắn địa điểm</legend>
    <div className="tm-actions">{choices.map(place => (
      <button key={place.id} className="tm-chip" type="button" aria-pressed={selected.includes(place.id)}
        onClick={() => change(selected.includes(place.id) ? selected.filter(id => id !== place.id) : [...selected, place.id])}
        disabled={selected.length >= max && !selected.includes(place.id)}>
        <MapPin size={15} />{place.name}
      </button>
    ))}</div>
  </fieldset>;
}

export function PostCard({ item, places, detail = false }: { item: Post; places: CatalogPlace[]; detail?: boolean }) {
  const [copy, setCopy] = useState(false);
  const [expanded, setExpanded] = useState(detail);
  const user = useSession(state => state.user);
  const location = useLocation();

  return <article className={detail ? 'tm-post-content' : 'tm-card tm-post'}>
    <div className="tm-post-heading">
      <span className="tm-avatar" aria-hidden="true">{authorName(item.author.displayName)}</span>
      <div><Link to={`/u/${item.author.handle}`}><strong>@{item.author.handle}</strong></Link>
        <time dateTime={new Date(item.createdAt).toISOString()}>{dateTime.format(item.createdAt)}</time>
        <span className="tm-muted">{audiences[item.visibility]}</span></div>
    </div>
    <p className={expanded ? 'tm-post-body' : 'tm-post-body tm-clamped'}>{item.body}</p>
    {!expanded && item.body.length > 250 && <button className="tm-text-button" type="button" onClick={() => setExpanded(true)}>Xem thêm</button>}
    {item.mediaIds.length > 0 && <div className="tm-media-grid">
      {item.mediaIds.map(id => <PrivatePhoto key={id} path={`/v1/posts/${item.id}/media/${id}`} alt="Ảnh chuyến đi" />)}
    </div>}
    {item.trip && <div className="tm-trip-card">
      {item.trip.cover && <img src={item.trip.cover} alt="" loading="lazy" />}
      <div>
        <h3>{item.trip.title}</h3>
        <p className="tm-muted">{item.trip.days} ngày · {item.trip.placeCount} địa điểm</p>
        <div className="tm-actions">
          <Link className="tm-button" to={`/guides/${item.trip.id}?version=${item.trip.version}`}>Xem lịch trình</Link>
          {user ? <button className="tm-button tm-primary" type="button" onClick={() => setCopy(true)}>Dùng làm chuyến đi</button>
            : <Link className="tm-button tm-primary" to="/auth" state={{ returnTo: location.pathname }}>Dùng làm chuyến đi</Link>}
        </div>
      </div>
    </div>}
    {item.kind === 'trip' && !item.trip && <Empty>Lịch trình này hiện không khả dụng.</Empty>}
    <PlaceTags ids={item.placeIds} places={places} postId={item.id} />
    <div className="tm-actions">
      {!detail && <Link className="tm-inline-action" to={`/posts/${item.id}`} state={{ from: location.pathname + location.search }}>
        <MessageCircle size={19} /> Thảo luận
      </Link>}
      <SaveButton kind="post" id={item.id} />
    </div>
    {copy && item.trip && <GuideCopyDialog guide={item.trip} close={() => setCopy(false)} />}
  </article>;
}

function Composer({ places, close, posted }: { places: CatalogPlace[]; close: () => void; posted: () => void }) {
  const draft = useWorkspace(state => state.composer);
  const update = useWorkspace(state => state.update);
  const user = useResource<{ profile: { handle: string } | null }>('/v1/account');
  const guides = useResource<Page<Guide>>(user.data?.profile ? endpoint('/v1/guides', { handle: user.data.profile.handle }) : null);
  const [confirmClose, setConfirmClose] = useState(false);
  const edit = (value: Partial<typeof draft>) => update('composer', { ...draft, ...value });
  const write = useMutation(async () => {
    const generation = useSession.getState().generation;
    const operationId = draft.operationId || operationKey();
    edit({ operationId });
    const mediaIds = draft.kind === 'photo' ? await Promise.all(draft.files.map((file, index) => uploadPhoto(file, 'post', operationId, index, generation))) : [];
    return api<{ id: string }>('/v1/community', { method: 'POST', generation, body: {
      operationId, kind: draft.kind, body: draft.body, visibility: draft.visibility, placeIds: draft.placeIds,
      guideId: draft.kind === 'trip' ? draft.tripId : null, mediaIds,
    } });
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await write.run(undefined)) {
      update('composer', { kind: 'status', body: '', placeIds: [], tripId: '', files: [], visibility: 'followers', operationId: '' });
      posted();
    }
  }
  function requestClose() {
    if (write.pending) return;
    if (draft.body || draft.files.length || draft.placeIds.length) setConfirmClose(true);
    else close();
  }
  return <Modal title="Tạo bài viết mới" close={requestClose}>
    {confirmClose ? <div className="tm-stack">
      <p>Giữ bản nháp bài viết này?</p>
      <div className="tm-actions">
        <button type="button" className="tm-button tm-primary" onClick={close}>Lưu nháp</button>
        <button type="button" className="tm-button" onClick={() => {
          update('composer', { kind: 'status', body: '', placeIds: [], tripId: '', files: [], visibility: 'followers', operationId: '' });
          close();
        }}>Hủy bỏ</button>
        <button type="button" className="tm-text-button" onClick={() => setConfirmClose(false)}>Viết tiếp</button>
      </div>
    </div> : <form className="tm-form" onSubmit={submit}>
      <fieldset disabled={write.pending} className="tm-form">
        <LiquidGlassSurface preset="segmented-bar" className="tm-theme-options" role="group" aria-label="Loại bài viết">
          {postKinds.map(([kind, label]) => <button key={kind} type="button" aria-pressed={draft.kind === kind}
            onClick={() => edit({ kind })}>{label}</button>)}
        </LiquidGlassSurface>
        <label><span id="tm-post-composer-body">Nội dung</span><textarea aria-labelledby="tm-post-composer-body"
          value={draft.body} onChange={event => edit({ body: event.target.value })} rows={5}
          placeholder="Chia sẻ trải nghiệm, lịch trình hoặc hỏi kinh nghiệm du lịch…" maxLength={4000} required /></label>
        {draft.kind === 'photo' && <label>Ảnh (tối đa 5)
          <input type="file" accept="image/*" multiple onChange={event => edit({ files: Array.from(event.target.files ?? []).slice(0, 5) })} />
          {draft.files.length > 0 && <span className="tm-muted">{draft.files.map(file => file.name).join(', ')}</span>}
        </label>}
        {draft.kind === 'trip' && <label>Lịch trình Living Guide của bạn
          <select value={draft.tripId} onChange={event => edit({ tripId: event.target.value })} required>
            <option value="">Chọn lịch trình</option>
            {guides.data?.items.map(guide => <option key={guide.id} value={guide.id}>{guide.title}</option>)}
          </select>
          {!guides.loading && !guides.data?.items.length && <Link to="/guides/new">Tạo Living Guide</Link>}
        </label>}
        <PlacePicker choices={places} selected={draft.placeIds} change={placeIds => edit({ placeIds })} />
        <label>Ai có thể xem
          <select value={draft.visibility} onChange={event => edit({ visibility: event.target.value as Post['visibility'] })}>
            {Object.entries(audiences).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </fieldset>
      <Message error={write.error} />
      <button className="tm-button tm-primary" disabled={write.pending || !draft.body.trim() || (draft.kind === 'photo' && !draft.files.length)}>
        {write.pending ? 'Đang đăng…' : 'Đăng bài'}
      </button>
    </form>}
  </Modal>;
}

export function CommunityPage() {
  const [params, setParams] = useSearchParams();
  const mode = params.get('feed') === 'following' ? 'following' : 'for-you';
  const user = useSession(state => state.user);
  const places = useResource<Page<CatalogPlace>>('/v1/places');
  const guides = useResource<Page<Guide>>('/v1/guides');
  const feed = usePaged<Post>(endpoint('/v1/community', { mode }));
  const update = useWorkspace(state => state.update);
  const composer = useWorkspace(state => state.composer);
  const navigate = useNavigate();
  const guideId = params.get('guide');

  function open(kind: PostKind) {
    if (!user) return navigate('/auth', { state: { returnTo: '/community?create=post' } });
    update('composer', { ...composer, kind });
    setParams(current => { current.set('create', 'post'); return current; });
  }
  const close = () => setParams(current => { current.delete('create'); current.delete('guide'); return current; }, { replace: true });
  useEffect(() => {
    if (params.get('create') === 'post' && guideId) {
      const state = useWorkspace.getState();
      state.update('composer', { ...state.composer, kind: 'trip', tripId: guideId });
    }
  }, [guideId, params]);

  return <section className="tm-screen">
    <header className="tm-page-header">
      <h1>Cộng đồng</h1>
      <div className="tm-page-tabs" role="group" aria-label="Nguồn bài viết">
        {([['for-you', 'Dành cho bạn'], ['following', 'Đang theo dõi']] as const).map(([id, label]) =>
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => setParams({ feed: id })}>{label}</button>)}
      </div>
    </header>
    <div className="tm-community">
      <div className="tm-feed tm-stack">
        <StoryStrip />
        <div className="tm-composer-trigger tm-card">
          <button type="button" onClick={() => open('status')}>Chia sẻ trải nghiệm, lịch trình hoặc hỏi kinh nghiệm du lịch…</button>
          <button type="button" className="tm-icon-button" aria-label="Chia sẻ ảnh" onClick={() => open('photo')}><Camera size={21} /></button>
          <button type="button" className="tm-icon-button" aria-label="Chia sẻ chuyến đi" onClick={() => open('trip')}><RouteIcon size={21} /></button>
          <button type="button" className="tm-icon-button" aria-label="Gắn địa điểm" onClick={() => open('status')}><MapPin size={21} /></button>
        </div>
        <Message loading={feed.loading} error={feed.error ?? feed.more.error} retry={feed.refresh} />
        {feed.data && feed.items.length === 0 && <Empty>{mode === 'following' ? 'Chưa có bài viết từ người bạn theo dõi.' : 'Chưa có bài viết để hiển thị.'}</Empty>}
        {feed.items.map(item => <PostCard key={item.id} item={item} places={places.data?.items ?? []} />)}
        <More cursor={feed.cursor} pending={feed.more.pending} onMore={() => void feed.more.run(undefined)} />
      </div>
      <aside className="tm-community-rail">
        {guides.data?.items.length ? <section>
          <h2>Cẩm nang truyền cảm hứng</h2>
          {guides.data.items.slice(0, 3).map(guide => <Link to={`/guides/${guide.id}`} key={guide.id}>{guide.title}<ArrowUpRight size={15} /></Link>)}
        </section> : null}
        {places.data?.items.length ? <section><h2>Khám phá điểm đến</h2>
          {places.data.items.map(place => <Link to={`/places/${place.id}`} key={place.id}>{place.name}<ArrowUpRight size={15} /></Link>)}
        </section> : null}
      </aside>
    </div>
    {user && params.get('create') === 'post' && <Composer places={places.data?.items ?? []} close={close} posted={() => { close(); feed.refresh(); }} />}
  </section>;
}

export function PostDetailPage() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const post = useResource<Post>(`/v1/posts/${postId}`);
  const replies = usePaged<Comment>(`/v1/posts/${postId}/comments`);
  const places = useResource<Page<CatalogPlace>>('/v1/places');
  const user = useSession(state => state.user);
  const [body, setBody] = useState('');
  const [placeIds, setPlaces] = useState<string[]>([]);
  const [operationId, setOperationId] = useState(operationKey);
  const send = useMutation(async () => api<{ id: string }>(`/v1/posts/${postId}/comments`, {
    method: 'POST', body: { body, placeIds, operationId },
  }));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await send.run(undefined)) { setBody(''); setPlaces([]); setOperationId(operationKey()); replies.refresh(); }
  }
  return <Modal title="Chi tiết bài viết" wide close={() => navigate(location.state?.from ?? '/community', { replace: true })}>
    <Message error={post.error} loading={post.loading} retry={post.refresh} />
    {post.data && <div className="tm-post-detail">
      <PostCard item={post.data} places={places.data?.items ?? []} detail />
      <section className="tm-stack">
        <h3>Thảo luận</h3>
        <Message error={replies.error ?? replies.more.error} loading={replies.loading} retry={replies.refresh} />
        {replies.data && !replies.items.length && <Empty>Chưa có bình luận.</Empty>}
        {replies.items.map(reply => <div className="tm-reply" key={reply.id}>
          <Link to={`/u/${reply.author.handle}`}><strong>@{reply.author.handle}</strong></Link>
          <p>{reply.body}</p>
          <PlaceTags ids={reply.placeIds} places={places.data?.items ?? []} postId={postId} />
        </div>)}
        <More cursor={replies.cursor} pending={replies.more.pending} onMore={() => void replies.more.run(undefined)} />
        {user ? <form className="tm-form" onSubmit={submit}>
          <label>Bình luận<textarea required maxLength={1500} rows={2} value={body} onChange={event => setBody(event.target.value)} /></label>
          <PlacePicker choices={places.data?.items ?? []} selected={placeIds} change={setPlaces} max={4} />
          <Message error={send.error} />
          <button className="tm-button tm-primary" disabled={send.pending || !body.trim()}>Gửi bình luận</button>
        </form> : <Link to="/auth" state={{ returnTo: location.pathname }}>Đăng nhập để bình luận</Link>}
      </section>
    </div>}
  </Modal>;
}
