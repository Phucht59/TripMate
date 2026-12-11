import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { z } from 'zod';
import type { account, guideDetail, profile, savedCollection, savedItem } from '@tripmate/api-contract/social';
import { Empty, Message, Modal } from '@/components/tripmate/Controls';
import { LiquidGlassSurface } from '@/components/tripmate/LiquidGlassSurface';
import { api, endpoint, operationKey, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import { GuideTile, PlaceTile } from './Explore';
import { More, PostCard, type CatalogPlace, type Post } from './Community';
import { MemoryAlbum } from './TripMemories';

type Profile = z.infer<typeof profile> & { following?: boolean };
type Account = z.infer<typeof account>;
type Guide = z.infer<typeof guideDetail>;
type SavedItem = z.infer<typeof savedItem>;
type SavedCollection = z.infer<typeof savedCollection>;
const savedLabels = { place: 'Địa điểm', guide: 'Living Guide', post: 'Bài viết' };
const savedRoutes = { place: '/places', guide: '/guides', post: '/posts' };

export function SavedPage() {
  const { collectionId } = useParams();
  const places = useResource<Page<CatalogPlace>>('/v1/places');
  const entries = usePaged<SavedItem>(endpoint('/v1/saved', { collectionId }));
  const collections = usePaged<SavedCollection>('/v1/saved-collections');
  const selected = useWorkspace(state => state.savedSelection);
  const update = useWorkspace(state => state.update);
  const [selecting, setSelecting] = useState(false);
  const [collection, setCollection] = useState(false);
  const [title, setTitle] = useState('');
  const navigate = useNavigate();
  const [operationId, setOperationId] = useState(operationKey);
  const create = useMutation(async () => api<SavedCollection>('/v1/saved-collections', { method: 'POST', body: { title, operationId } }));
  const change = useMutation(async ({ row, destination }: { row: SavedItem; destination?: string }) =>
    api(`/v1/saved/${row.kind}/${row.id}`, { method: 'PUT', body: { enabled: Boolean(destination), collectionId: destination } }));
  const byId = new Map(places.data?.items.map(place => [place.id, place]));
  const displayed = entries.items.map(row => ({ row, place: row.kind === 'place' && row.available ? byId.get(row.id) : undefined }));
  const choose = () => {
    if (selecting) update('savedSelection', []);
    setSelecting(!selecting);
  };
  return <section className="tm-screen">
    <header className="tm-page-header tm-actions tm-page-with-actions">
      <h1>Đã lưu</h1>
      <div className="tm-actions">
        <button className="tm-button" type="button" onClick={() => setCollection(true)}>Tạo bộ sưu tập</button>
        <button className="tm-button" type="button" aria-pressed={selecting} onClick={choose}>{selecting ? 'Xong' : 'Chọn nhiều'}</button>
      </div>
    </header>
    <div className="tm-screen-body tm-explore tm-stack tm-saved-body">
      <nav aria-label="Bộ sưu tập" className="tm-actions">
        <Link className="tm-chip" aria-current={!collectionId ? 'page' : undefined} to="/saved">Tất cả</Link>
        <Link className="tm-chip" aria-current={collectionId === 'default' ? 'page' : undefined} to="/saved/default">Chưa phân loại</Link>
        {collections.items.map(group => <Link className="tm-chip" aria-current={collectionId === group.id ? 'page' : undefined}
          to={`/saved/${group.id}`} key={group.id}>{group.title}</Link>)}
        <More cursor={collections.cursor} pending={collections.more.pending} onMore={() => void collections.more.run(undefined)} />
      </nav>
      <Message loading={entries.loading || places.loading} error={entries.error ?? places.error ?? change.error} retry={entries.refresh} />
      {entries.data && !entries.items.length && <Empty>Chưa có nội dung đã lưu. <Link to="/explore">Khám phá</Link></Empty>}
      <div className="tm-place-grid">
        {displayed.map(({ row, place }) => <article className="tm-stack" key={`${row.kind}/${row.id}`}>
          {row.available && row.kind === 'place' && selecting ? <label className="tm-saved-check">
            <input type="checkbox" checked={selected.includes(row.id)} onChange={event => update('savedSelection',
              event.target.checked ? [...selected, row.id] : selected.filter(id => id !== row.id))} />
            {place && <img src={place.photo} alt="" />}<span>{row.title}</span>
          </label> : place ? <PlaceTile place={place} /> : row.available ?
            <Link className="tm-card tm-stack" to={`${savedRoutes[row.kind]}/${row.id}`}>
              <span className="tm-muted">{savedLabels[row.kind]}</span><strong>{row.title}</strong>
            </Link> : <Empty>Nội dung không còn khả dụng.</Empty>}
          {!selecting && <div className="tm-actions">
            <select aria-label={`Bộ sưu tập của ${row.available ? row.title : savedLabels[row.kind]}`} value={row.collectionId}
              onChange={async event => { if (await change.run({ row, destination: event.target.value })) entries.refresh(); }} disabled={change.pending || !row.available}>
              <option value="default">Chưa phân loại</option>
              {collections.items.map(group => <option key={group.id} value={group.id}>{group.title}</option>)}
            </select>
            <button className="tm-text-button" type="button" disabled={change.pending} onClick={async () => {
              if (await change.run({ row })) entries.refresh();
            }}>Bỏ lưu</button>
          </div>}
        </article>)}
      </div>
      <More cursor={entries.cursor} pending={entries.more.pending} onMore={() => void entries.more.run(undefined)} />
    </div>
    {selecting && <LiquidGlassSurface preset="floating-dock" className="tm-selection-bar">
      <span role="status">Đã chọn {selected.length}</span>
      <button type="button" className="tm-button tm-primary" disabled={!selected.length}
        onClick={() => navigate('/trips/new?from=saved', { state: { selected } })}>Thêm vào chuyến đi</button>
      <button type="button" className="tm-button" onClick={choose}>Hủy</button>
    </LiquidGlassSurface>}
    {collection && <Modal title="Tạo bộ sưu tập" close={() => setCollection(false)}>
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        const result = await create.run(undefined);
        if (result) {
          setCollection(false); setTitle(''); setOperationId(operationKey()); collections.refresh();
          navigate(`/saved/${result.id}`);
        }
      }}>
        <label>Tên bộ sưu tập<input value={title} onChange={event => setTitle(event.target.value)} maxLength={80} required /></label>
        <Message error={create.error} />
        <button className="tm-button tm-primary" disabled={create.pending}>Tạo bộ sưu tập</button>
      </form>
    </Modal>}
  </section>;
}

export function ProfilePage() {
  const { handle } = useParams();
  const user = useSession(state => state.user);
  const self = useResource<Account>(user ? '/v1/account' : null);
  const other = useResource<Profile>(handle ? `/v1/profiles/${handle}` : null);
  const current = handle ? other.data : self.data?.profile;
  const isSelf = Boolean(current && self.data?.profile?.handle === current.handle);
  const [selected, setSelected] = useState('Bài viết');
  const following = other.data?.following ?? false;
  const tabs = ['Bài viết', 'Living Guides', 'Kỷ niệm', 'Bản đồ dấu chân', ...(isSelf ? ['Riêng tư', 'Đã lưu'] : [])];
  const tab = tabs.includes(selected) ? selected : tabs[0];
  const posts = usePaged<Post>(current && tab === 'Bài viết' ? endpoint('/v1/community', { handle: current.handle }) : null);
  const guides = usePaged<Guide>(current && tab === 'Living Guides' ? endpoint('/v1/guides', { handle: current.handle }) : null);
  const places = useResource<Page<CatalogPlace>>('/v1/places');
  const follow = useMutation(async () => api(`/v1/profiles/${current!.handle}/follow`, { method: 'PUT', body: { enabled: !following } }));
  const block = useMutation(async () => api(`/v1/profiles/${current!.handle}/block`, { method: 'PUT', body: { enabled: true } }));
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>Hồ sơ du lịch</h1></header>
    <div className="tm-screen-body tm-explore tm-stack">
      <Message error={other.error ?? self.error} loading={handle ? other.loading : self.loading} retry={handle ? other.refresh : self.refresh} />
      {current && <>
        <header className="tm-card tm-profile-heading">
          <span className="tm-avatar" aria-hidden="true">{current.displayName.slice(0, 1).toLocaleUpperCase('vi')}</span>
          <div><h2>{current.displayName}</h2><p className="tm-muted">@{current.handle}</p></div>
          {user && !isSelf && <div className="tm-actions">
            <Link className="tm-button" to={endpoint('/inbox', { to: current.handle })}>Nhắn tin</Link>
            <button className="tm-button tm-primary" type="button" disabled={follow.pending} onClick={async () => {
              if (await follow.run(undefined)) other.refresh();
            }}>{following ? 'Bỏ theo dõi' : 'Theo dõi'}</button>
            <button className="tm-button" type="button" disabled={block.pending} onClick={async () => {
              if (await block.run(undefined)) other.refresh();
            }}>Chặn</button>
          </div>}
        </header>
        <Message error={follow.error ?? block.error} />
        {current.tastes.length > 0 && <section className="tm-stack">
          <h2>Gu du lịch</h2>
          <div className="tm-actions">{current.tastes.map(taste => <span className="tm-chip" key={taste}>{taste}</span>)}</div>
        </section>}
        <div className="tm-page-tabs" role="group" aria-label="Nội dung hồ sơ">
          {tabs.map(name => <button key={name} type="button" aria-pressed={tab === name} onClick={() => setSelected(name)}>{name}</button>)}
        </div>
        {tab === 'Bài viết' && <>
          <Message error={posts.error} loading={posts.loading} retry={posts.refresh} />
          {posts.data && !posts.items.length && <Empty>Chưa có bài viết.</Empty>}
          {posts.items.map(post => <PostCard key={post.id} item={post} places={places.data?.items ?? []} />)}
          <More cursor={posts.cursor} pending={posts.more.pending} onMore={() => void posts.more.run(undefined)} />
        </>}
        {tab === 'Living Guides' && <>
          <Message error={guides.error} loading={guides.loading} retry={guides.refresh} />
          {guides.data && !guides.items.length && <Empty>Chưa có Living Guide. {isSelf && <Link to="/guides/new">Tạo Living Guide</Link>}</Empty>}
          {guides.items.map(guide => <GuideTile key={guide.id} guide={guide} />)}
          <More cursor={guides.cursor} pending={guides.more.pending} onMore={() => void guides.more.run(undefined)} />
        </>}
        {(tab === 'Kỷ niệm' || tab === 'Bản đồ dấu chân') &&
          (isSelf ? <MemoryAlbum footprint={tab === 'Bản đồ dấu chân'} /> : <Empty>Chưa có {tab.toLocaleLowerCase('vi')} công khai.</Empty>)}
        {tab === 'Riêng tư' && <Link className="tm-button" to="/settings/privacy">Quyền riêng tư</Link>}
        {tab === 'Đã lưu' && <Link className="tm-button" to="/saved">Mở bộ sưu tập</Link>}
      </>}
    </div>
  </section>;
}
