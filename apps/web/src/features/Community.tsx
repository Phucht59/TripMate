import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Camera, ChevronLeft, ChevronRight, ChevronDown, Ellipsis, Globe2, LockKeyhole, MapPin, MessageCircle, Plus, Route as RouteIcon, Send, Share2, Trash2, Users, X } from 'lucide-react';
import type { z } from 'zod';
import type { account as accountSchema, comment, guideDetail, post, profileView } from '@tripmate/api-contract/social';
import { BrandIcon } from '@/components/tripmate/Brand';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { Avatar } from '@/components/tripmate/Avatar';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { api, endpoint, operationKey, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { uploadPhoto } from '@/lib/media';
import { useSession } from '@/lib/session';
import { useWorkspace, type PostKind } from '@/state/workspace';
import { GuideCopyDialog } from '@/components/tripmate/GuideCopyDialog';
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
const audienceIcons = { public: Globe2, followers: Users, private: LockKeyhole };

function elapsed(createdAt: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - createdAt) / 60_000));
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return minutes + ' phút trước';
  if (minutes < 1440) return Math.floor(minutes / 60) + ' giờ trước';
  return dateTime.format(createdAt);
}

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
  return ids.length > 0 && <div className="tm-actions tm-post-locations">{ids.map(id => {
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

function GuideAttachment({ title, cover, facts, children, className = '' }: {
  title: string; cover?: string | null; facts: ReactNode; children: ReactNode; className?: string;
}) {
  return <aside className={`tm-trip-card tm-post-guide ${className}`} aria-label="Living Guide đính kèm" data-component="guide-attachment">
    {cover && <img src={cover} alt="" loading="lazy" />}
    <div className="tm-post-guide-copy">
      {(className || facts) && <span className="tm-guide-kind"><RouteIcon size={14} aria-hidden="true" /> Living Guide</span>}
      <h3>{title}</h3>{facts}{children}
    </div>
  </aside>;
}

function PostByline({ item, destination }: { item: Post; destination?: string }) {
  const { handle, displayName } = item.author;
  const Audience = audienceIcons[item.visibility];
  return <>
    <Avatar handle={handle} name={displayName} />
    <div className="tm-post-identity">
      <Link to={`/u/${handle}`} title={displayName || handle}><strong>@{handle}</strong></Link>
      <div className="tm-post-meta">
        <time dateTime={new Date(item.createdAt).toISOString()}>{elapsed(item.createdAt)}</time>
        {destination && <span>· {destination}</span>}
        <span role="img" title={audiences[item.visibility]} aria-label={audiences[item.visibility]}><Audience size={13} /></span>
      </div>
    </div>
  </>;
}

function PostActions({ item, detail }: { item: Post; detail: boolean }) {
  const [shareResult, setShareResult] = useState<'copied' | 'failed'>();
  const location = useLocation();
  const postUrl = `/posts/${item.id}`;
  const navigation = { from: location.pathname + location.search, background: location };
  return (
    <footer className="tm-actions tm-post-actions" aria-label="Tương tác bài viết">
      {!detail && <Link className="tm-icon-button tm-post-action-icon" to={postUrl} aria-label="Thảo luận" title="Thảo luận" state={navigation}>
        <MessageCircle size={20} /><span>Thảo luận</span>
      </Link>}
      {detail && <button type="button" className="tm-icon-button tm-post-action-icon" aria-label="Viết bình luận"
        onClick={event => event.currentTarget.closest('.tm-detail-discussion')?.querySelector<HTMLElement>('.tm-discussion-compose textarea, a[href="/auth"]')?.focus()}>
        <MessageCircle size={20} />
      </button>}
      <SaveButton kind="post" id={item.id} compact />
      {item.visibility === 'public' && <button className="tm-icon-button tm-post-action-icon" type="button" aria-label="Chia sẻ bài viết" title="Chia sẻ bài viết" onClick={async () => {
        const url = new URL('/posts/' + item.id, window.location.origin).href;
        try {
          await navigator.clipboard.writeText(url);
          setShareResult('copied');
        } catch {
          setShareResult('failed');
        }
      }}><Share2 size={19} /></button>}
      {shareResult === 'failed' && <label className="tm-copy-link">Sao chép liên kết thủ công
        <input readOnly value={new URL(postUrl, window.location.origin).href} onFocus={event => event.currentTarget.select()} />
      </label>}
      {shareResult === 'copied' && <span className="tm-muted" role="status">Đã sao chép liên kết</span>}
    </footer>
  );
}

function GuideItinerary({ trip }: { trip: NonNullable<Post['trip']> }) {
  const { days, placeCount, costRange } = trip;
  return <>
    <div className="tm-itinerary-summary">
      <span>{placeCount} địa điểm</span>
      {costRange && <><span aria-hidden="true">·</span><GuideFacts costRange={costRange} compact /></>}
    </div>
    <p className="tm-itinerary-days">{days > 0 && days <= 4
      ? Array.from({ length: days }, (_, day) => `Ngày ${day + 1}`).join('  ·  ')
      : `${days} ngày`}</p>
  </>;
}

export function PostCard({ item, places, detail = false, hideMedia = false }: { item: Post; places: CatalogPlace[]; detail?: boolean; hideMedia?: boolean }) {
  const [copy, setCopy] = useState(false);
  const [expanded, setExpanded] = useState(detail);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const removed = useWorkspace(state => state.withdrawnPosts.includes(item.id));
  const navigate = useNavigate();
  const deletion = useMutation(async () => {
    const receipt = await api<{ ok: boolean }>('/v1/posts/' + item.id, { method: 'DELETE' });
    if (receipt?.ok !== true) throw new Error('Không thể xác minh kết quả xóa bài.');
    return receipt;
  });
  const user = useSession(state => state.user);
  const location = useLocation();
  const account = useResource<z.infer<typeof accountSchema>>(detail && user ? '/v1/account' : null);
  const person = useResource<z.infer<typeof profileView>>(detail && account.data?.profile &&
    account.data.profile.handle !== item.author.handle ? '/v1/profiles/' + item.author.handle : null);
  const follow = useMutation(async () => api('/v1/profiles/' + item.author.handle + '/follow',
    { method: 'PUT', body: { enabled: !person.data?.following } }));

  const postUrl = `/posts/${item.id}`;
  const navigation = { from: location.pathname + location.search, background: location };
  if (removed) return <p role="status" className="tm-muted">Đã xóa bài viết.</p>;
  async function remove() {
    if (!item.canDelete || !user || !(await deletion.run(undefined))) return;
    useWorkspace.setState(state => ({ withdrawnPosts: [...state.withdrawnPosts, item.id] }));
    if (detail) navigate(location.state?.from ?? '/community', { replace: true });
  }
  return <article className={detail ? 'tm-post-content' : 'tm-card tm-post'} data-component="social-post" data-kind={item.kind}>
    <header className="tm-post-heading">
      <PostByline item={item} destination={places.find(place => item.placeIds.includes(place.id))?.destination} />
      {person.data && <button type="button" className="tm-button tm-post-follow" disabled={follow.pending}
        onClick={async () => { if (await follow.run(undefined)) person.refresh(); }}>{person.data.following ? 'Đang theo dõi' : 'Theo dõi'}</button>}
      <ActionMenu className="tm-post-menu" label="Tùy chọn bài viết" trigger={<Ellipsis size={19} />}>
        {!detail && <Link to={postUrl} state={navigation}>Mở bài viết</Link>}
        <Link to={`/u/${item.author.handle}`}>Xem hồ sơ</Link>
        {user && item.canDelete && <button type="button" className="tm-danger-action" onClick={() => setConfirmDelete(true)}>
          <Trash2 size={17} aria-hidden="true" />Xóa bài viết
        </button>}
      </ActionMenu>
      {confirmDelete && item.canDelete && user && <ConfirmRemoval title="Xóa bài viết?" keep="Hủy" label="Xóa bài viết"
        pending={deletion.pending} error={deletion.error} cancel={() => setConfirmDelete(false)} confirm={remove}>
        Mọi người sẽ không còn thấy bài viết, ảnh và bình luận. Không thể hoàn tác.
      </ConfirmRemoval>}
    </header>
    <Message error={follow.error} />
    <p className={expanded ? 'tm-post-body' : 'tm-post-body tm-clamped'}>{item.body}</p>
    {!expanded && item.body.length > 250 && <button className="tm-text-button" type="button" onClick={() => setExpanded(true)}>Xem thêm</button>}
    {!hideMedia && item.mediaIds.length > 0 && <Link className="tm-media-grid tm-photo-story"
      to={postUrl} state={navigation} aria-label={`Xem ảnh và thảo luận của @${item.author.handle}`}>
      {item.mediaIds.map(id => <PrivatePhoto key={id} path={`/v1/posts/${item.id}/media/${id}`} alt="Ảnh chuyến đi" />)}
    </Link>}
    {item.trip && <GuideAttachment title={item.trip.title} cover={item.trip.cover} facts={<GuideItinerary trip={item.trip} />}>
        <div className="tm-actions">
          <Link className="tm-button" to={`/guides/${item.trip.id}?version=${item.trip.version}`}>Xem lịch trình</Link>
          {user ? <button className="tm-button tm-primary" type="button" onClick={() => setCopy(true)}>Dùng làm chuyến đi</button>
            : <Link className="tm-button tm-primary" to="/auth" state={{ returnTo: location.pathname }}>Dùng làm chuyến đi</Link>}
        </div>
    </GuideAttachment>}
    {item.kind === 'trip' && !item.trip && <Empty>Lịch trình này hiện không khả dụng.</Empty>}
    {!hideMedia && <PlaceTags ids={item.placeIds} places={places} postId={item.id} />}
    <PostActions item={item} detail={detail} />
    {copy && item.trip && <GuideCopyDialog guide={item.trip} close={() => setCopy(false)} />}
  </article>;
}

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
  const [params, setParams] = useSearchParams();
  const mode = params.get('feed') === 'following' ? 'following' : 'for-you';
  const user = useSession(state => state.user);
  const places = useResource<Page<CatalogPlace>>('/v1/places');
  const guides = useResource<Page<Guide>>('/v1/guides');
  const account = useResource<z.infer<typeof accountSchema>>(user ? '/v1/account' : null);
  const feed = usePaged<Post>(endpoint('/v1/community', { mode }));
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

  return <section className="tm-screen">
    <header className="tm-page-header tm-community-header">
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
          <button type="button" onClick={() => open(hasDraft ? composer.kind : 'status')}>
            {hasDraft ? 'Viết tiếp bản nháp' : 'Bạn vừa đi đâu?'}
          </button>
          <button type="button" className="tm-icon-button" aria-label="Chia sẻ ảnh" onClick={() => open('photo')}><Camera size={21} /></button>
          <button type="button" className="tm-icon-button" aria-label="Chia sẻ chuyến đi" onClick={() => open('trip')}><RouteIcon size={21} /></button>
          <button type="button" className="tm-icon-button" aria-label="Gắn địa điểm" onClick={() => open('status', true)}><MapPin size={21} /></button>
        </div>
        <Message loading={feed.loading} error={feed.error ?? feed.more.error} retry={feed.refresh} />
        {feed.data && feed.items.length === 0 && <Empty>{mode === 'following' ? 'Chưa có bài viết từ người bạn theo dõi.' : 'Chưa có bài viết để hiển thị.'}</Empty>}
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
  const places = useResource<Page<CatalogPlace>>('/v1/places');
  const user = useSession(state => state.user);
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
            placeholder="Viết bình luận hoặc gắn địa điểm…" value={body} onChange={event => setBody(event.target.value)} /></label>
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
