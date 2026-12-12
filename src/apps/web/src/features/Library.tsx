import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Camera, Coffee, Footprints, Landmark, Plane, TreePine, Umbrella, Utensils, Bookmark, Check, Ellipsis, FolderPlus, LockKeyhole, Pencil, Search } from 'lucide-react';
import type { z } from 'zod';
import { travelTastes, type account, type guideDetail, type profile, type savedCollection, type savedItem } from '@tripmate/api-contract/social';
import { More, ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { Avatar } from '@/components/tripmate/Avatar';
import { LiquidGlassSurface } from '@/components/tripmate/LiquidGlassSurface';
import { useCatalog, api, endpoint, operationKey, useMutation, usePaged, useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import { GuideTile } from './Explore';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { PostCard, type Post } from './PostCard';
import { MemoryAlbum } from './TripMemories';

type Profile = z.infer<typeof profile> & { following?: boolean; groupId?: string };
type Account = z.infer<typeof account>;
type Guide = z.infer<typeof guideDetail>;
type SavedItem = z.infer<typeof savedItem>;
type SavedCollection = z.infer<typeof savedCollection>;
const savedLabels = { place: 'Địa điểm', guide: 'Living Guide', post: 'Bài viết' };
const savedRoutes = { place: '/places', guide: '/guides', post: '/posts' };


function SavedPreview({ row, places, selecting, checked, change }: {
  row: Extract<SavedItem, { available: true }>; places: CatalogPlace[]; selecting: boolean; checked: boolean; change: (value: boolean) => void;
}) {
  const guide = useResource<Guide>(row.kind === 'guide' ? '/v1/guides/' + row.id : null);
  const post = useResource<Post>(row.kind === 'post' ? '/v1/posts/' + row.id : null);
  const place = places.find(item => item.id === (row.kind === 'place' ? row.id : post.data?.placeIds[0]));
  const cover = guide.data?.cover ?? post.data?.trip?.cover ?? place?.photo;
  const source = guide.data ? 'Guide V' + guide.data.version + ' · @' + guide.data.author.handle
    : post.data ? 'Từ bài @' + post.data.author.handle : place?.destination ?? savedLabels[row.kind];
  const preview = <>{cover ? <img src={cover} alt="" /> : <Bookmark aria-hidden="true" />}
    <div data-photo-caption={cover ? true : undefined}>
    <strong>{row.title}</strong><small>{savedLabels[row.kind]} · {source}</small>
  </div></>;
  if (selecting && row.kind === 'place') return <label className="tm-saved-image-card tm-saved-check">
    <input type="checkbox" aria-label={row.title} checked={checked} onChange={event => change(event.target.checked)} />
    <span className="tm-saved-tick" aria-hidden="true">{checked && <Check size={16} />}</span>
    {preview}
  </label>;
  return <Link className="tm-saved-image-card" to={savedRoutes[row.kind] + '/' + row.id}>{preview}</Link>;
}

export function SavedPage() {
  const { collectionId } = useParams();
  const places = useCatalog<CatalogPlace>();
  const entries = usePaged<SavedItem>(endpoint('/v1/saved', { collectionId }));
  const collections = usePaged<SavedCollection>('/v1/saved-collections');
  const selected = useWorkspace(state => state.savedSelection);
  const update = useWorkspace(state => state.update);
  const [selecting, setSelecting] = useState(false);
  const [collection, setCollection] = useState(false);
  const [title, setTitle] = useState('');
  const [query, search] = useState('');
  const [kind, setKind] = useState<SavedItem['kind'] | ''>('');
  const navigate = useNavigate();
  const [operationId, setOperationId] = useState(operationKey);
  const create = useMutation(async () => api<SavedCollection>('/v1/saved-collections', { method: 'POST', body: { title, operationId } }));
  const change = useMutation(async ({ row, destination }: { row: SavedItem; destination?: string }) =>
    api(`/v1/saved/${row.kind}/${row.id}`, { method: 'PUT', body: { enabled: Boolean(destination), collectionId: destination } }));
  const byId = new Map(places.data?.items.map(place => [place.id, place]));
  const displayed = entries.items.filter(row => (!kind || row.kind === kind) && (!query ||
    row.available && row.title.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))));
  const groups = [{ id: 'default', title: 'Chưa phân loại' }, ...collections.items];
  const photos = places.data?.items ?? [];
  const choose = () => {
    setKind(selecting ? '' : 'place');
    if (selecting) update('savedSelection', []);
    setSelecting(!selecting);
  };
  return <section className="tm-screen">
    <header className="tm-page-header tm-actions tm-page-with-actions">
      <h1>Đã lưu</h1>
      <div className="tm-actions">
        <button className="tm-button" type="button" onClick={() => setCollection(true)}><FolderPlus size={17} /> Tạo bộ sưu tập</button>
        <button className="tm-button" type="button" aria-pressed={selecting} onClick={choose}>{selecting ? 'Xong' : 'Chọn nhiều'}</button>
      </div>
    </header>
    <div className="tm-screen-body tm-stack tm-saved-body">
      <div className="tm-library-tools">
        <label className="tm-search-field"><Search size={18} /><input type="search" value={query} onChange={event => search(event.target.value)}
          aria-label="Tìm trong Đã lưu" placeholder="Tìm địa điểm, cẩm nang đã lưu…" /></label>
        <div className="tm-actions" role="group" aria-label="Loại nội dung đã lưu">
          {([['', 'Tất cả'], ...Object.entries(savedLabels)] as [typeof kind, string][]).map(([value, label]) =>
            <button key={value} type="button" className="tm-chip" aria-pressed={kind === value} onClick={() => setKind(value)}>{label}</button>)}
        </div>
      </div>
      <section className="tm-stack">
        <div className="tm-actions tm-page-with-actions"><h2>Bộ sưu tập của tôi</h2>
          <Link className="tm-inline-action" to={collectionId ? '/saved' : '/saved/default'}>
            {collectionId ? 'Tất cả bộ sưu tập' : 'Chưa phân loại'}
          </Link></div>
        <nav aria-label="Bộ sưu tập" className="tm-place-grid tm-saved-grid">
          {collections.items.map(group => {
            const member = entries.items.find(row => row.collectionId === group.id && row.kind === 'place' && row.available);
            const photo = member && byId.get(member.id)?.photo;
            const size = entries.items.filter(row => row.collectionId === group.id).length;
            return <Link className="tm-saved-collection-card" aria-current={collectionId === group.id ? 'page' : undefined}
              key={group.id} to={'/saved/' + group.id}>
              {photo ? <img src={photo} alt="" /> : <Bookmark aria-hidden="true" />}
              <div data-photo-caption={photo ? true : undefined}><strong>{group.title}</strong>
                {(!collectionId || collectionId === group.id) && <small>{size}{entries.cursor ? '+' : ''} mục</small>}</div>
            </Link>;
          })}
        </nav>
        <More cursor={collections.cursor} pending={collections.more.pending} onMore={() => void collections.more.run(undefined)} />
      </section>
      <h2>Mục đã lưu</h2>
      <Message loading={entries.loading || places.loading} error={entries.error ?? places.error ?? change.error} retry={entries.refresh} />
      {entries.data && !entries.items.length && <Empty>{collectionId ? 'Bộ sưu tập này chưa có nội dung.' : 'Bạn chưa lưu địa điểm, cẩm nang hay bài viết nào.'}{' '}
        <Link className="tm-inline-action" to={collectionId ? '/saved' : '/explore'}>
          {collectionId ? 'Xem tất cả mục đã lưu' : 'Khám phá địa điểm'}
        </Link></Empty>}
      {entries.data && entries.items.length > 0 && displayed.length === 0 && <Empty>Không có mục phù hợp.</Empty>}
      <div className="tm-place-grid tm-saved-grid">
        {displayed.map(row => <article className="tm-library-item" key={row.kind + '/' + row.id}>
          {row.available ? <SavedPreview row={row} places={photos} selecting={selecting} checked={selected.includes(row.id)}
            change={checked => update('savedSelection', checked ? [...selected, row.id] : selected.filter(id => id !== row.id))} />
            : <div className="tm-card tm-saved-tombstone"><LockKeyhole size={23} /><p>Nội dung không còn khả dụng.</p></div>}
          {!selecting && <ActionMenu className="tm-saved-item-menu" label={'Thao tác với ' + (row.available ? row.title : savedLabels[row.kind])}
            trigger={<Ellipsis size={19} />}>
            {row.available && groups.map(group => <button key={group.id} type="button"
              disabled={change.pending || row.collectionId === group.id} onClick={async () => {
                if (await change.run({ row, destination: group.id })) entries.refresh();
              }}>Chuyển vào {group.title}</button>)}
            <button type="button" disabled={change.pending} onClick={async () => {
              if (await change.run({ row })) entries.refresh();
            }}><Bookmark size={16} /> Bỏ lưu</button>
          </ActionMenu>}
        </article>)}
      </div>
      <More cursor={entries.cursor} pending={entries.more.pending} onMore={() => void entries.more.run(undefined)} />
    </div>
    {selecting && <LiquidGlassSurface preset="floating-dock" className="tm-selection-bar">
      <span role="status">Đã chọn {selected.length}</span>
      <button type="button" className="tm-button tm-primary" disabled={!selected.length}
        onClick={() => navigate('/trips/new?from=saved', { state: { selected } })}>Thêm vào chuyến đi</button>
      <button type="button" className="tm-button" onClick={() => update('savedSelection', [])}>Bỏ chọn</button>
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

const tasteIcons = { 'Ẩm thực': Utensils, 'Cà phê': Coffee, 'Đi tự túc': Plane, 'Thiên nhiên': TreePine,
  'Văn hóa': Landmark, 'Nghỉ dưỡng': Umbrella, 'Nhiếp ảnh': Camera, 'Đi bộ': Footprints };

function TravelTastes({ tastes }: { tastes: (typeof travelTastes)[number][] }) {
  return <ul className="tm-taste-list" aria-label="Gu du lịch">
    {tastes.map(taste => {
      const Icon = tasteIcons[taste];
      return <li key={taste}><Icon size={18} aria-hidden="true" />{taste}</li>;
    })}
  </ul>;
}

export function ProfilePage() {
  const { handle } = useParams();
  const user = useSession(state => state.verified ? state.user : null);
  const self = useResource<Account>(user ? '/v1/account' : null);
  const other = useResource<Profile>(handle ? `/v1/profiles/${handle}` : null);
  const current = handle ? other.data : self.data?.profile;
  const isSelf = Boolean(current && self.data?.profile?.handle === current.handle);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState('Bài viết');
  const following = other.data?.following ?? false;
  const tabs = other.data?.groupId ? ['Bài viết'] : ['Bài viết', 'Living Guides', 'Kỷ niệm', 'Bản đồ dấu chân', ...(isSelf ? ['Riêng tư', 'Đã lưu'] : [])];
  const tab = tabs.includes(selected) ? selected : tabs[0];
  const posts = usePaged<Post>(current ? endpoint('/v1/community', { handle: current.handle }) : null);
  const guides = usePaged<Guide>(current && !other.data?.groupId ? endpoint('/v1/guides', { handle: current.handle }) : null);
  const places = useCatalog<CatalogPlace>();
  const follow = useMutation(async () => api(`/v1/profiles/${current!.handle}/follow`, { method: 'PUT', body: { enabled: !following } }));
  const navigate = useNavigate();
  const direct = useMutation(async (handle: string) => api<{ id: string }>('/v1/inbox', { method: 'POST', body: { handle } }));
  const [blockTarget, setBlockTarget] = useState('');
  const block = useMutation(async () => api(`/v1/profiles/${current!.handle}/block`, { method: 'PUT', body: { enabled: true } }));
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>Hồ sơ</h1></header>
    <div className="tm-screen-body tm-profile-content tm-stack">
      <Message error={other.error ?? self.error} loading={handle ? other.loading : self.loading} retry={handle ? other.refresh : self.refresh} />
      {current && <>
        <header className="tm-profile-heading">
          <Avatar handle={current.handle} name={current.displayName} className="tm-profile-avatar" />
          <div className="tm-profile-identity">
            <div className="tm-actions tm-travel-name"><h2>{current.displayName}</h2>
              {isSelf && <button type="button" className="tm-button" onClick={() => setEditing(true)}><Pencil size={16} />Chỉnh sửa hồ sơ</button>}
            </div>
            <p className="tm-muted">@{current.handle}</p>
            <div className="tm-profile-counts">
              {posts.data && <span><strong>{posts.items.length}{posts.cursor ? '+' : ''}</strong> bài viết</span>}
              {guides.data && <span><strong>{guides.items.length}{guides.cursor ? '+' : ''}</strong> Living Guide{guides.items.length === 1 && !guides.cursor ? '' : 's'}</span>}
            </div>
            {current.tastes.length > 0 && <TravelTastes tastes={current.tastes} />}
          </div>
          {other.data?.groupId && <Link className="tm-button" to={'/inbox/' + other.data.groupId}>Mở nhóm kín</Link>}
          {user && !isSelf && !other.data?.groupId && <div className="tm-actions">
            <button type="button" className="tm-button" disabled={direct.pending} onClick={async () => {
              const thread = await direct.run(current.handle);
              if (thread) navigate('/inbox/' + thread.id);
            }}>Nhắn tin</button>
            <button className="tm-button tm-primary" type="button" disabled={follow.pending} onClick={async () => {
              if (await follow.run(undefined)) other.refresh();
            }}>{following ? 'Bỏ theo dõi' : 'Theo dõi'}</button>
            <button className="tm-button tm-danger-action" type="button" onClick={() => setBlockTarget(current.handle)}>Chặn</button>
            {blockTarget === current.handle && <ConfirmRemoval title="Chặn người dùng?" label="Chặn" keep="Hủy" progress="Đang chặn…"
              pending={block.pending} error={block.error} cancel={() => setBlockTarget('')} confirm={async () => {
                if (await block.run(undefined)) { navigate('/community', { replace: true, state: { blocked: true } }); }
              }}>Bạn sẽ không còn thấy bài viết của @{current.handle}.</ConfirmRemoval>}
          </div>}
        </header>
        <Message error={follow.error ?? block.error ?? direct.error} />
        <div className="tm-page-tabs tm-profile-tabs" role="group" aria-label="Nội dung hồ sơ">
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
          (isSelf ? <MemoryAlbum footprint={tab === 'Bản đồ dấu chân'} showMap={() => setSelected('Bản đồ dấu chân')} /> : <Empty>Chưa có {tab.toLocaleLowerCase('vi')} công khai.</Empty>)}
        {tab === 'Riêng tư' && <Link className="tm-button" to="/settings/privacy">Quyền riêng tư</Link>}
        {tab === 'Đã lưu' && <Link className="tm-button" to="/saved">Mở bộ sưu tập</Link>}
        {editing && isSelf && <EditTravelProfile canChooseHandle={!!self.data?.canChooseHandle} profile={current} close={() => setEditing(false)} saved={next => {
          setEditing(false); self.refresh();
          if (handle && next !== handle) navigate('/profile', { replace: true });
          else if (handle) other.refresh();
        }} />}
      </>}
    </div>
  </section>;
}

function EditTravelProfile({ profile, canChooseHandle, close, saved }: { profile: Profile; canChooseHandle: boolean; close: () => void; saved: (handle: string) => void }) {
  const [tastes, setTastes] = useState(profile.tastes);
  const write = useMutation(async (form: FormData) => api<Profile>('/v1/account/onboarding', {
    method: 'POST', body: { handle: form.get('handle') ?? profile.handle, displayName: form.get('displayName'), tastes },
  }));
  return <Modal title="Chỉnh sửa hồ sơ du lịch" close={close} sheet>
    <form className="tm-form" onSubmit={async event => { event.preventDefault(); const result = await write.run(new FormData(event.currentTarget)); if (result) saved(result.handle); }}>
      <label>Tên hiển thị<input name="displayName" defaultValue={profile.displayName} required maxLength={80} /></label>
      {canChooseHandle && <label>Tên người dùng
        <input name="handle" defaultValue={profile.handle} autoCapitalize="off" required minLength={3} maxLength={30}
          pattern="[A-Za-z0-9][A-Za-z0-9_\-]{1,28}[A-Za-z0-9]" />
        <small className="tm-muted">Bạn có thể đổi tên tự động một lần. Dùng 3–30 chữ cái không dấu, chữ số, dấu gạch dưới hoặc gạch ngang.</small>
      </label>}
      <fieldset className="tm-stack">
        <legend>Gu du lịch</legend>
        <p className="tm-muted">Chọn 3–5 gu du lịch hoặc để trống.</p>
        <div className="tm-actions">{travelTastes.map(taste => <button type="button" className="tm-chip" key={taste}
          aria-pressed={tastes.includes(taste)} disabled={tastes.length === 5 && !tastes.includes(taste)}
          onClick={() => setTastes(tastes.includes(taste) ? tastes.filter(item => item !== taste) : [...tastes, taste])}>
          {taste}
        </button>)}</div>
      </fieldset>
      <Message error={write.error} />
      <button className="tm-button tm-primary" disabled={write.pending || tastes.length > 0 && tastes.length < 3}>Lưu hồ sơ</button>
    </form>
  </Modal>;
}
