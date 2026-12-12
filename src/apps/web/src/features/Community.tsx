import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Camera, ChevronLeft, ChevronRight, ChevronDown, MapPin, Plus, Route as RouteIcon, Send, X } from 'lucide-react';
import type { z } from 'zod';
import type { account as accountSchema, comment, guideDetail, profileView } from '@tripmate/api-contract/social';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { Avatar } from '@/components/tripmate/Avatar';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { More, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { useCatalog, api, endpoint, operationKey, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { uploadPhoto } from '@/lib/media';
import { useSession } from '@/lib/session';
import { useWorkspace, type PostKind } from '@/state/workspace';
import { GuideCopyDialog } from '@/components/tripmate/GuideCopyDialog';
import { StoryStrip } from './Stories';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { PostCard, GuideAttachment, PlaceTags, audiences, audienceIcons, elapsed, type Post } from './PostCard';

type Comment = z.infer<typeof comment>;
type Guide = z.infer<typeof guideDetail>;

const postKinds = [
  ['status', 'Trạng thái'], ['photo', 'Ảnh & Trải nghiệm'], ['trip', 'Chia sẻ chuyến đi'],
] as const;

function GuideTeaser({ guide }: { guide: Guide }) {
  return <Link to={`/guides/${guide.id}`} className="tm-guide-teaser">
    {guide.cover && <img alt="" src={guide.cover} loading="lazy" />}
    <div><strong>{guide.title}</strong>
      <small>{guide.itinerary.length} ngày · @{guide.author.handle}</small>
    </div>
  </Link>;
}

function SimilarTraveler({ handle, tastes }: { handle: string; tastes: string[] }) {
  const person = useResource<z.infer<typeof profileView>>('/v1/profiles/' + handle);
  const follow = useMutation(async () => api('/v1/profiles/' + handle + '/follow', { method: 'PUT', body: { enabled: !person.data?.following } }));
  const sharedTaste = person.data?.tastes.find(taste => tastes.includes(taste));
  if (!person.data || !sharedTaste) return null;
  return <div className="tm-rail-person">
    <Link to={'/u/' + handle}><Avatar handle={handle} name={person.data.displayName} />
      <div><strong>@{handle}</strong><small>Cùng gu: {sharedTaste}</small></div>
    </Link>
    <button type="button" className="tm-button" disabled={follow.pending} onClick={async () => {
      if (await follow.run(undefined)) person.refresh();
    }}>{person.data.following ? 'Đang theo dõi' : 'Theo dõi'}</button>
  </div>;
}

function Composer({ places, close, posted, pickPlace }: { pickPlace: boolean; places: CatalogPlace[]; close: () => void; posted: () => void }) {
  const composeForm = useId();
  useEffect(() => {
    if (!pickPlace) return;
    const frame = requestAnimationFrame(() => {
      const menu = document.getElementById(composeForm)?.querySelector<HTMLDetailsElement>('.tm-compose-places');
      if (menu) {
        menu.open = true;
        menu.querySelector<HTMLElement>('button:enabled, summary')?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [composeForm, pickPlace]);
  const draft = useWorkspace(state => state.composer);
  const update = useWorkspace(state => state.update);
  const user = useResource<z.infer<typeof accountSchema>>('/v1/account');
  const guides = useResource<Page<Guide>>(user.data?.profile ? endpoint('/v1/guides', { handle: user.data.profile.handle }) : null);
  const guide = guides.data?.items.find(item => item.id === draft.tripId);
  const AudienceIcon = audienceIcons[draft.visibility];
  const [confirmClose, setConfirmClose] = useState(false);
  const edit = (value: Partial<typeof draft>) => update('composer', { ...draft, operationId: '', ...value });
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
    if (draft.body || draft.files.length || draft.placeIds.length || draft.tripId) setConfirmClose(true);
    else close();
  }
  return <Modal title="Tạo bài viết mới" busy={write.pending} close={requestClose} className="tm-dialog-composer" sheet footer={!confirmClose && <>
    <button type="button" className="tm-button" disabled={write.pending} onClick={close}>Lưu nháp</button>
    <button className="tm-button tm-primary" aria-busy={write.pending} type="submit" form={composeForm} disabled={write.pending || !draft.body.trim() ||
      (draft.kind === 'photo' && !draft.files.length) || (draft.kind === 'trip' && !draft.tripId)}>
      {write.pending ? 'Đang đăng…' : 'Đăng bài'}
    </button>
  </>}>
    {confirmClose ? <div className="tm-stack">
      <p>Giữ bản nháp bài viết này?</p>
      <div className="tm-actions">
        <button type="button" className="tm-button tm-primary" onClick={close}>Lưu nháp</button>
        <button type="button" className="tm-button tm-danger-action" onClick={() => {
          update('composer', { kind: 'status', body: '', placeIds: [], tripId: '', files: [], visibility: 'followers', operationId: '' });
          close();
        }}>Hủy bỏ</button>
        <button type="button" className="tm-text-button" onClick={() => setConfirmClose(false)}>Viết tiếp</button>
      </div>
    </div> : <form className="tm-form tm-composer-form" id={composeForm} onSubmit={submit}>
      <fieldset disabled={write.pending} className="tm-form">
        <div className="tm-segments tm-theme-options" role="group" aria-label="Loại bài viết">
          {postKinds.map(([kind, label]) => <button key={kind} type="button" aria-pressed={draft.kind === kind}
            onClick={() => edit({ kind })}>
            <span className="tm-kind-long">{label}</span>
            <span className="tm-kind-short">{kind === 'status' ? 'Chữ' : kind === 'photo' ? 'Ảnh' : 'Lịch trình'}</span>
          </button>)}
        </div>
        {user.data?.profile && <div className="tm-composer-author">
          <Avatar handle={user.data.profile.handle} name={user.data.profile.displayName} />
          <div><strong>{user.data.profile.displayName}</strong>
            <ActionMenu label={'Ai có thể xem · ' + audiences[draft.visibility]} trigger={<><AudienceIcon size={14} />{audiences[draft.visibility]}<ChevronDown size={14} /></>}>
              {Object.entries(audiences).map(([value, label]) => <button type="button" key={value}
                aria-pressed={draft.visibility === value} onClick={() => edit({ visibility: value as Post['visibility'] })}>{label}</button>)}
            </ActionMenu>
          </div>
        </div>}
        <label><span className="sr-only" id="tm-post-composer-body">Nội dung</span><textarea aria-labelledby="tm-post-composer-body"
          value={draft.body} onChange={event => edit({ body: event.target.value })} rows={3}
          placeholder="Chia sẻ trải nghiệm, lịch trình hoặc hỏi kinh nghiệm du lịch…" maxLength={4000} required /></label>
        <small className="tm-muted">Bản nháp lưu trên thiết bị này tối đa 7 ngày. Khi tải lại, hãy chọn lại ảnh.</small>
        {draft.kind === 'photo' && <label>Ảnh (tối đa 5)
          <input type="file" accept="image/*" multiple onChange={event => edit({ files: Array.from(event.target.files ?? []).slice(0, 5) })} />
          {draft.files.length > 0 && <span className="tm-muted">{draft.files.map(file => file.name).join(', ')}</span>}
        </label>}
        {draft.kind === 'trip' && <div className="tm-stack">
          <ActionMenu label={'Lịch trình Living Guide của bạn · ' + (guide?.title ?? 'Chọn lịch trình')} trigger={<><RouteIcon size={16} />{guide?.title ?? 'Chọn lịch trình'}<ChevronDown size={14} /></>}>
            {guides.data?.items.map(item => <button type="button" key={item.id} onClick={() => edit({ tripId: item.id })}>{item.title}</button>)}
          </ActionMenu>
          {guide && <GuideAttachment className="tm-composer-attachment" title={guide.title} cover={guide.cover} facts={<>
            <p className="tm-muted">{guide.itinerary.length} ngày · {guide.destination}</p>
            <GuideFacts compact travelMonth={guide.travelMonth} costRange={guide.costRange} />
          </>}>
            <button type="button" aria-label="Bỏ đính kèm Living Guide" className="tm-icon-button" onClick={() => edit({ tripId: '' })}><X size={16} /></button>
          </GuideAttachment>}
          {!guides.loading && !guides.data?.items.length && <Link to="/guides/new">Tạo Living Guide</Link>}
        </div>}
        <div className="tm-actions">
          {places.filter(place => draft.placeIds.includes(place.id)).map(place => <button className="tm-chip" type="button" key={place.id}
            aria-label={'Bỏ địa điểm ' + place.name} onClick={() => edit({ placeIds: draft.placeIds.filter(id => id !== place.id) })}>
            <MapPin size={15} />{place.name}<X size={13} />
          </button>)}
          <ActionMenu className="tm-compose-places" label="Gắn địa điểm" trigger={<><Plus size={16} />Gắn địa điểm</>}>
            {places.map(place => <button key={place.id} type="button" aria-pressed={draft.placeIds.includes(place.id)}
              disabled={draft.placeIds.length >= 8 && !draft.placeIds.includes(place.id)}
              onClick={() => edit({ placeIds: draft.placeIds.includes(place.id) ? draft.placeIds.filter(id => id !== place.id) : [...draft.placeIds, place.id] })}>
              <MapPin size={16} />{place.name}
            </button>)}
          </ActionMenu>
        </div>
      </fieldset>
      <Message error={write.error} />
    </form>}
  </Modal>;
}

export function CommunityPage() {
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const groupId = params.get('groupId');
  const user = useSession(state => state.verified ? state.user : null);
  const mode = user && params.get('feed') === 'following' ? 'following' : 'for-you';
  const places = useCatalog<CatalogPlace>();
  const guides = useResource<Page<Guide>>('/v1/guides');
  const account = useResource<z.infer<typeof accountSchema>>(user ? '/v1/account' : null);
  const feed = usePaged<Post>(endpoint('/v1/community', groupId ? { groupId } : { mode }));
  const update = useWorkspace(state => state.update);
  const composer = useWorkspace(state => state.composer);
  const navigate = useNavigate();
  const guideId = params.get('guide');
  const own = account.data?.profile;
  const hasDraft = Boolean(composer.body || composer.placeIds.length || composer.files.length || composer.tripId);
  const people = [...new Set(feed.items.map(item => item.author.handle))].filter(handle => handle !== own?.handle).slice(0, 3);

  function open(kind: PostKind, pickPlace = false) {
    if (!user) return navigate('/auth', { state: { returnTo: '/community?create=post' } });
    update('composer', { ...composer, kind });
    setParams(current => { current.set('create', 'post'); if (pickPlace) current.set('pick', 'place'); return current; });
  }
  const close = () => setParams(current => { current.delete('create'); current.delete('guide'); current.delete('pick'); return current; }, { replace: true });
  useEffect(() => {
    if (params.get('create') === 'post' && guideId) {
      const state = useWorkspace.getState();
      state.update('composer', { ...state.composer, kind: 'trip', tripId: guideId });
    }
  }, [guideId, params]);

  if (groupId) return <section className="tm-screen">
    <div className="tm-feed tm-stack" style={{ maxWidth: '44rem', marginInline: 'auto' }}>
      <Link className="tm-inline-action" to={'/inbox/' + encodeURIComponent(groupId)}>← Hội thoại</Link>
      <h1>Bài viết nhóm</h1>
      <Message loading={feed.loading} error={feed.error ?? feed.more.error} retry={feed.refresh} />
      {feed.data && !feed.items.length && <Empty>Nhóm chưa có bài viết.</Empty>}
      {feed.items.map(item => <PostCard key={item.id} item={item} places={places.data?.items ?? []} />)}
      <More cursor={feed.cursor} pending={feed.more.pending} onMore={() => void feed.more.run(undefined)} />
    </div>
  </section>;
  return <section className="tm-screen">
    <header className="tm-page-header tm-community-header">
      <h1>Cộng đồng</h1>{state?.blocked && <p role="status">Đã chặn người dùng.</p>}
      <div className="tm-page-tabs" role="group" aria-label="Nguồn bài viết">
        {([['for-you', 'Dành cho bạn'], ['following', 'Đang theo dõi']] as const).map(([id, label]) =>
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => !user && id === 'following' ? navigate('/auth', { state: { returnTo: '/community?feed=following' } }) : setParams({ feed: id })}>{label}</button>)}
      </div>
    </header>
    <div className="tm-community">
      <div className="tm-feed tm-stack">
        <StoryStrip />
        <div className="tm-composer-trigger tm-card">
          <button type="button" onClick={() => open(hasDraft ? composer.kind : 'status')}>
            {hasDraft ? 'Viết tiếp bản nháp' : 'Bạn vừa đi đâu?'}
          </button>
          <button type="button" className="tm-icon-button" aria-label="Chia sẻ ảnh" onClick={() => open('photo')}><Camera size={21} /></button>
          <button type="button" className="tm-icon-button" aria-label="Chia sẻ chuyến đi" onClick={() => open('trip')}><RouteIcon size={21} /></button>
          <button type="button" className="tm-icon-button" aria-label="Gắn địa điểm" onClick={() => open('status', true)}><MapPin size={21} /></button>
        </div>
        <Message loading={feed.loading} error={feed.error ?? feed.more.error} retry={feed.refresh} />
        {feed.data && !feed.items.length && <Empty>{feed.cursor ? 'Chưa có bài phù hợp trên trang này.' :
          mode === 'following' ? 'Chưa có bài viết từ người bạn theo dõi.' : 'Chưa có bài viết để hiển thị.'}
          {!feed.cursor && <><br/><Link className="tm-inline-action" to="/explore">Khám phá địa điểm</Link></>}</Empty>}
        {feed.items.map((item, index) => <div key={item.id} className="tm-feed-entry">
          <PostCard item={item} places={places.data?.items ?? []} />
          {index === 1 && mode === 'for-you' && !!guides.data?.items.length &&
            <section className="tm-pocket-guides" aria-label="Gợi ý cẩm nang">
              <Link className="tm-guide-more" to="/explore">Khám phá cẩm nang <ChevronRight size={18} /></Link>
              <div>{guides.data.items.slice(0, 4).map(guide => <GuideTeaser key={guide.id} guide={guide} />)}</div>
            </section>}
        </div>)}
        <More cursor={feed.cursor} pending={feed.more.pending} onMore={() => void feed.more.run(undefined)} />
      </div>
      <aside className="tm-community-rail">
        {guides.data?.items.length ? <section>
          <h2>Cẩm nang truyền cảm hứng</h2>
          {guides.data.items.slice(0, 3).map(guide => <GuideTeaser key={guide.id} guide={guide} />)}
          <Link className="tm-guide-more" to="/explore">Khám phá thêm <ChevronRight size={16} /></Link>
        </section> : null}
        {own?.tastes.length && people.length ? <section><h2>Người cùng gu du lịch</h2>
          {people.map(handle => <SimilarTraveler key={handle} handle={handle} tastes={own.tastes} />)}
        </section> : places.data?.items.length ? <section><h2>Khám phá điểm đến</h2>
          {places.data.items.map(place => <Link to={`/places/${place.id}`} key={place.id}>
            <img className="tm-rail-thumb" src={place.photo} alt="" /><div><strong>{place.name}</strong><small>{place.destination} · {place.category}</small></div>
          </Link>)}
        </section> : null}
      </aside>
    </div>
    {user && params.get('create') === 'post' && <Composer pickPlace={params.get('pick') === 'place'} places={places.data?.items ?? []} close={close} posted={() => { close(); feed.refresh(); }} />}
  </section>;
}

function PostMediaViewer({ post, children }: { post: Post; children: ReactNode }) {
  const [index, select] = useState(0);
  const count = post.mediaIds.length;
  const current = Math.min(index, count - 1);
  return <section className="tm-detail-photo" aria-label="Ảnh bài viết">
    <div className="tm-media-grid">
      <PrivatePhoto key={post.mediaIds[current]} path={`/v1/posts/${post.id}/media/${post.mediaIds[current]}`} alt="Ảnh chuyến đi" />
    </div>
    {count > 1 && <div className="tm-gallery-nav">
      <button type="button" className="tm-icon-button" aria-label="Ảnh trước" onClick={() => select((current + count - 1) % count)}><ChevronLeft /></button>
      <span aria-live="polite">{current + 1} / {count}</span>
      <button type="button" className="tm-icon-button" aria-label="Ảnh tiếp theo" onClick={() => select((current + 1) % count)}><ChevronRight /></button>
    </div>}
    {children}
  </section>;
}

export function PostDetailPage() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const post = useResource<Post>(`/v1/posts/${postId}`);
  const replies = usePaged<Comment>(`/v1/posts/${postId}/comments`);
  const places = useCatalog<CatalogPlace>();
  const user = useSession(state => state.verified ? state.user : null);
  const [body, setBody] = useState('');
  const [placeIds, setPlaces] = useState<string[]>([]);
  const [operationId, setOperationId] = useState(operationKey);
  const [copy, setCopy] = useState(false);
  const photo = Boolean(post.data?.mediaIds.length);
  const send = useMutation(async () => api<{ id: string }>(`/v1/posts/${postId}/comments`, {
    method: 'POST', body: { body, placeIds, operationId },
  }));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await send.run(undefined)) { setBody(''); setPlaces([]); setOperationId(operationKey()); replies.refresh(); }
  }
  return <Modal title="Chi tiết bài viết" wide sheet className="tm-dialog-post-detail" close={() => navigate(location.state?.from ?? '/community', { replace: true })}>
    <Message error={post.error} loading={post.loading} retry={post.refresh} />
    {post.data && <div className="tm-post-detail" data-photo={photo}>
      {photo && <PostMediaViewer post={post.data} key={post.data.id}>
        {(post.data.placeIds.length > 0 || post.data.trip) && <div className="tm-detail-media-meta">
          {post.data.placeIds.map(id => {
            const place = places.data?.items.find(entry => entry.id === id);
            return place && <Link key={id} className="tm-photo-place" to={'/places/' + id} state={{ fromPostId: postId }}>
              <MapPin size={21} aria-hidden="true" />{place.name}<span>· Xem địa điểm</span><ChevronRight size={18} aria-hidden="true" />
            </Link>;
          })}
          {post.data.trip && user && <button className="tm-button tm-primary" type="button" onClick={() => setCopy(true)}>Dùng làm chuyến đi</button>}
        </div>}
      </PostMediaViewer>}
      <section className="tm-detail-discussion">
        <PostCard item={post.data} places={places.data?.items ?? []} detail hideMedia={photo} />
        <div className="tm-detail-thread-list" aria-label="Danh sách bình luận" data-scroll-region>
        <h3 className="sr-only">Thảo luận</h3>
        <Message error={replies.error ?? replies.more.error} loading={replies.loading} retry={replies.refresh} />
        {replies.data && !replies.items.length && <Empty>Chưa có bình luận.</Empty>}
        {replies.items.map(reply => <article className="tm-reply" key={reply.id}>
          <Avatar handle={reply.author.handle} name={reply.author.displayName} />
          <div className="tm-reply-copy">
            <header><Link to={`/u/${reply.author.handle}`}><strong>@{reply.author.handle}</strong></Link>
              <time dateTime={new Date(reply.createdAt).toISOString()}>· {elapsed(reply.createdAt)}</time>
              {reply.author.handle === post.data?.author.handle && <span className="tm-author-tag">Tác giả</span>}</header>
            <p>{reply.body}</p><PlaceTags ids={reply.placeIds} places={places.data?.items ?? []} postId={postId} />
          </div>
        </article>)}
        <More cursor={replies.cursor} pending={replies.more.pending} onMore={() => void replies.more.run(undefined)} />
        </div>
        {user ? <form aria-busy={send.pending} className="tm-form tm-discussion-compose" onSubmit={submit}>
          <ActionMenu label="Gắn địa điểm vào bình luận" trigger={<MapPin size={19} />} className="tm-discussion-picker">
            {places.data?.items.map(place => <button type="button" key={place.id} aria-pressed={placeIds.includes(place.id)}
              disabled={placeIds.length >= 4 && !placeIds.includes(place.id)}
              onClick={() => setPlaces(placeIds.includes(place.id) ? placeIds.filter(id => id !== place.id) : [...placeIds, place.id])}>
              {place.name}
            </button>)}
          </ActionMenu>
          <div className="tm-comment-field"><label><span className="sr-only">Bình luận</span><textarea required maxLength={1500} rows={1}
            placeholder="Bình luận…" value={body} onChange={event => setBody(event.target.value)} /></label>
          <button className="tm-button tm-primary tm-attachment-trigger" aria-label="Gửi bình luận" disabled={send.pending || !body.trim()}><Send size={20} /></button></div>
          {placeIds.length > 0 && <div className="tm-actions tm-comment-chips">
            {places.data?.items.filter(place => placeIds.includes(place.id)).map(place => <button className="tm-chip" type="button" key={place.id}
              onClick={() => setPlaces(placeIds.filter(id => id !== place.id))}>{place.name}<X size={13} /></button>)}
          </div>}
          <Message error={send.error} />
        </form> : <Link to="/auth" state={{ returnTo: location.pathname }}>Đăng nhập để bình luận</Link>}
      </section>
    </div>}
    {copy && post.data?.trip && <GuideCopyDialog guide={post.data.trip} close={() => setCopy(false)} />}
  </Modal>;
}
