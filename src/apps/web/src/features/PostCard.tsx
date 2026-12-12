import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Ellipsis, Globe2, LockKeyhole, MessageCircle, Route as RouteIcon, Share2, Trash2, Users } from 'lucide-react';
import type { z } from 'zod';
import type { account as accountSchema, post, profileView } from '@tripmate/api-contract/social';
import { BrandIcon } from '@/components/tripmate/Brand';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { Avatar } from '@/components/tripmate/Avatar';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { ConfirmRemoval, Empty, Message } from '@/components/tripmate/Controls';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { api, useMutation, useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import { GuideCopyDialog } from '@/components/tripmate/GuideCopyDialog';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

export type Post = z.infer<typeof post>;

const dateTime = new Intl.DateTimeFormat('vi', { dateStyle: 'medium', timeStyle: 'short' });
export const audiences = { public: 'Công khai', followers: 'Người theo dõi', private: 'Chỉ mình tôi' };
export const audienceIcons = { public: Globe2, followers: Users, private: LockKeyhole };

export function elapsed(createdAt: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - createdAt) / 60_000));
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return minutes + ' phút trước';
  if (minutes < 1440) return Math.floor(minutes / 60) + ' giờ trước';
  return dateTime.format(createdAt);
}

export function PlaceChip({ place, postId }: { place: CatalogPlace; postId?: string }) {
  return <Link to={`/places/${place.id}`} state={postId ? { fromPostId: postId } : undefined} className="tm-chip">
    <BrandIcon name="pin" />{place.name}
  </Link>;
}

export function PlaceTags({ ids, places, postId }: { ids: string[]; places: CatalogPlace[]; postId?: string }) {
  const byId = new Map(places.map(place => [place.id, place]));
  return ids.length > 0 && <div className="tm-actions tm-post-locations">{ids.map(id => {
    const place = byId.get(id);
    return place && <PlaceChip key={id} place={place} postId={postId} />;
  })}</div>;
}

export function GuideAttachment({ title, cover, facts, children, className = '' }: {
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
  const Audience = item.groupId ? Users : audienceIcons[item.visibility];
  const audience = item.groupId ? 'Nhóm kín' : audiences[item.visibility];
  return <>
    <Avatar handle={handle} name={displayName} />
    <div className="tm-post-identity">
      <Link to={`/u/${handle}`} title={displayName || handle}><strong>@{handle}</strong></Link>
      <div className="tm-post-meta">
        <time dateTime={new Date(item.createdAt).toISOString()}>{elapsed(item.createdAt)}</time>
        {destination && <span>· {destination}</span>}
        <span role="img" title={audience} aria-label={audience}><Audience size={13} /></span>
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
      <span>{placeCount} điểm dừng</span>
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
  const user = useSession(state => state.verified ? state.user : null);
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
      {person.data && !person.data.groupId && <button type="button" className="tm-button tm-post-follow" disabled={follow.pending}
        onClick={async () => { if (await follow.run(undefined)) person.refresh(); }}>{person.data.following ? 'Đang theo dõi' : 'Theo dõi'}</button>}
      <ActionMenu className="tm-post-menu" label="Tùy chọn bài viết" trigger={<Ellipsis size={19} />}>
        {!detail && <Link to={postUrl} state={navigation}>Mở bài viết</Link>}
        <Link to={`/u/${item.author.handle}`}>Xem hồ sơ</Link>
        <Link to={'/settings/privacy?post=' + encodeURIComponent(item.id) + '#reports'}>Báo cáo bài viết</Link>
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
