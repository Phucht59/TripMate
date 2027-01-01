import {useReadingReturn} from './useReadingReturn';
import {comparableTrip,nearestTrip,usePlanComparison} from './tripPreview';
import './saved-comparison.css';
import type {TripEntry} from './journey';
import { usePanelMotion } from '@/components/tripmate/useNavigationMotion';
import '../saved-polish.css';
import './profileCover.css';
import './profile-studio.css';
import './profile-gallery.css';
import {useWorldPlaces} from '@/lib/world';
import {GridOrder,ProfileNetwork,ProfilePortrait,SharedVisits,type Display} from './ProfileStudio';
import {lazy as loadPart,Suspense as WhileLoading} from 'react';
const PostcardShelf=loadPart(()=>import('./PostcardShelf').then(m=>({default:m.PostcardShelf})));
import {ProfileHighlights} from './ProfileHighlights';
import {useSelectionMotion} from './useSelectionMotion';
import {AlignLeft,Grid3X3,Heart,Maximize2,X} from 'lucide-react';
import {Avatar} from '@/components/tripmate/Avatar';
import {SavedPlan} from './SavedPlan';
import {savedGroups} from '@/lib/savedRoute';
import {discoveryEnabled} from './Distribution';
import {PersonalIdeas} from './PersonalIdeas';
import {Footprints as ProfileMap} from './Footprints';
import { updateSocialAccess } from '@/lib/socialAccess';
import { matchesSearch } from '@tripmate/api-contract/search';
import { AddPlaceToTrip } from './AddPlaceToTrip';
import { useFollow } from './useFollow';
import { useDisconnected, usePageHidden, usePageVisibility } from '@/lib/pageVisibility';
import { notifySavedTabs, useSavedSignal } from '@/lib/savedSignal';
import { observeSaveChanges, writeBookmark } from '@/lib/useSharedAction';
import { useSavedData } from './SavedRoute';
import { ReadingPosition } from './ReadingPosition';
import { useLanguage, useTranslate } from '@/lib/language';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Share2, ArrowLeft, ChevronRight, Pin, Images, MapPin, BookOpen, PenLine, Camera, Coffee, Footprints, Landmark, Plane, TreePine, Umbrella, Utensils, Bookmark, Check, Ellipsis, Folder, FolderPlus, LockKeyhole, Pencil, Search } from 'lucide-react';
import type { z } from 'zod';
import { handle as profileHandle, travelTastes, type guideDetail, type profile, type savedCollection, type savedItem } from '@tripmate/api-contract/social';
import { More, ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { ChooseInviteTrip } from './TripInvitations';
import { ActionMenu } from '@/components/tripmate/ActionMenu';

import { TripMateError, useCatalog, api, endpoint, operationKey, readFeedPage, useVisiblePages, useMutation, usePaged, useResource } from '@/lib/api';
import { ProfilePostOverlay, useEntryAccount } from '@/lib/openingProfile';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import { GuideTile, MoreResults } from './DiscoveryTiles';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { retryPhoto } from '@/lib/postReading';
import { postLink } from '@/lib/postOpen';
import { observeApproach, useNearTile } from '@/lib/useNearTile';
import {useOpeningTail} from '@/lib/useOpeningTail';
import { elapsed, PostActions, ReopenPost, audienceIcons, audiences, describePhoto, photoLabel, type Post } from './PostCard';
import { MemoryAlbum } from './TripMemories';

type Profile = z.infer<typeof profile> & { following?: boolean; groupId?: string };
type Guide = z.infer<typeof guideDetail>;
type SavedItem = z.infer<typeof savedItem>;
type SavedCollection = z.infer<typeof savedCollection>;
// A denied detail can be a block. Revalidate only when a new withdrawal
// affects the mounted library, never when revisiting old tombstones.
function usePostWithdrawal(check: (id: string) => void) {
  useLayoutEffect(() => useWorkspace.subscribe((state, previous) => {
    if (state.withdrawnPosts === previous.withdrawnPosts) return;
    for (const id of state.withdrawnPosts) {
      if (!previous.withdrawnPosts.includes(id)) check(id);
    }
  }), [check]);
}

// Modal normally focuses its opener. A withdrawal removes that node,
// possibly before the replacement list or the dialog has finished.
function useLibraryFocus(saved: boolean, ready: boolean) {
  const root = useRef<HTMLElement>(null);
  const overlay = useContext(ProfilePostOverlay);
  const { key } = useLocation();
  const pending = useRef<{ id: string; key: string; index: number } | undefined>(undefined);
  const viewport = useRef<{ id: string; key: string; width: number; height: number } | undefined>(undefined);
  const withdrawn = useWorkspace(state => state.withdrawnPosts);
  useLayoutEffect(() => {
    if (!overlay) {
      const before = viewport.current;
      viewport.current = undefined;
      if (!before || before.key !== key || (before.width === innerWidth && before.height === innerHeight)) return;
      // The grid may reflow behind the viewer. Keep an already visible
      // card in place and never recreate a link that lost access.
      const link = root.current?.querySelector<HTMLElement>('a[href="/posts/' + CSS.escape(before.id) + '"]');
      if (!link) return;
      // Back may restore the old pixel offset after React commits.
      const frame = requestAnimationFrame(() => {
        if (!link.isConnected || !link.getClientRects().length) return;
        const box = link.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        if (!link.contains(hit)) link.scrollIntoView({ block: 'center', behavior: 'instant' });
      });
      return () => cancelAnimationFrame(frame);
    }
    viewport.current = { id: overlay, key, width: innerWidth, height: innerHeight };
    const opener = document.activeElement;
    const tiles = root.current?.querySelectorAll<HTMLAnchorElement>('a[href^="/posts/"]');
    const index = Array.from(tiles ?? []).findIndex(link => link === opener && link.pathname === '/posts/' + overlay);
    pending.current = index < 0 ? undefined : { id: overlay, key, index };
  }, [overlay, key]);
  useEffect(() => {
    const target = pending.current;
    if (overlay || !target) return;
    if (key !== target.key || !withdrawn.includes(target.id) || document.activeElement !== document.body) {
      pending.current = undefined;
      return;
    }
    if (!ready || !root.current) return;
    pending.current = undefined;
    const tiles = root.current.querySelectorAll<HTMLElement>('.tm-profile-grid a[data-feed-id]');
    const next = saved
      ? root.current.querySelector<HTMLElement>('[data-saved-post="' + CSS.escape(target.id) + '"] .tm-saved-tombstone')
      : tiles[Math.min(target.index, tiles.length - 1)];
    const fallback = root.current.querySelector<HTMLElement>('[role=alert] button, [role=alert] a, .tm-profile-tabs [aria-pressed=true]');
    (next ?? fallback)?.focus({ preventScroll: true });
  }, [key, overlay, ready, saved, withdrawn]);
  return root;
}

const savedPath = (row: Pick<SavedItem,'kind'|'id'>) => '/v1/saved/' + row.kind + '/' + row.id;
const savedLabels = { place: 'Địa điểm', guide: 'Cẩm nang', post: 'Bài viết' };
const savedRoutes = { place: '/places', guide: '/guides', post: '/posts' };


// Collection, guide and place covers use public assets. Observe the card
// itself so focus on the link or its checkbox also reveals the image.
function SavedCover({ src }: { src: string }) {
  const image = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const card = image.current?.parentElement;
    if (!ready && card) return observeApproach(card, () => setReady(true), '240px', true);
  }, [ready]);
  return <img ref={image} src={ready ? src : undefined} alt="" />;
}

// Remounting a filtered tile must not grant another cache read from an old list.
const presented = new WeakSet<SavedItem>();

function SavedPreview({ row, places, selecting, checked, limitReached, change, denyPhoto, planned }: { planned?:string;
  denyPhoto: (id:string)=>void;
  row: Extract<SavedItem, { available: true }>; places: CatalogPlace[]; selecting: boolean; checked: boolean; limitReached: boolean; change: (value: boolean) => void;
}) {
  const t = useTranslate();
  const location = useLocation();
  const navigate = useNavigate();
  const { tile, visible, initiallyVisible } = useNearTile(row.kind === 'post', true,'saved');
  const [firstPresentation] = useState(() => !presented.has(row));
  useEffect(() => { presented.add(row); }, [row]);
  // A later tile can use the media ID as an address, never as a grant.
  // The binary endpoint checks the post, viewer and attachment together.
  const direct = visible && !(initiallyVisible && firstPresentation) && !!row.postPreview?.photo;
  const [confirmed, setConfirmed] = useState<string>();
  // A text card already has its title, author and place in the saved page.
  // Only a photo needs a second authorization when it comes into view.
  // Remounts after a filter or account change keep the normal recheck.
  const summary = (firstPresentation && (initiallyVisible || !row.postPreview?.photo)) ||
    (direct && confirmed === row.postPreview?.photo?.id) ? row.postPreview : undefined;
  const guide = useResource<Guide>(row.kind === 'guide' && !row.guidePreview ? '/v1/guides/' + row.id : null);
  // Keep the detail fallback for older APIs. The new list only supplies
  // metadata. Image bytes still come from the authorized media reader.
  const post = useResource<Post>(row.kind === 'post' && visible && !direct && !summary ? '/v1/posts/' + row.id : null);
  const placeId = row.kind === 'place' ? row.id : summary?.placeId ?? post.data?.placeIds[0];
  const place = places.find(item => item.id === placeId);
  const media = direct ? row.postPreview?.photo?.id : summary?.photo?.id ?? post.data?.mediaIds[0];
  const version = row.guidePreview?.version ?? guide.data?.version;
  const cover = row.guidePreview?.cover ?? guide.data?.cover ?? summary?.cover ?? post.data?.trip?.cover ?? place?.photo;
  const author = summary?.author ?? post.data?.author;
  const source = version ? t('Bản') + ' ' + version + ' · @' + (row.guidePreview?.handle ?? guide.data?.author.handle)
    : author ? '@' + author.handle : place?.destination;
  const alt = summary?.photo ? describePhoto(summary.author.displayName, 0, summary.photo.count, t,
    summary.photo.description, summary.photo.location) : post.data ? photoLabel(post.data, 0, t) : '';
  const publicPhoto = summary?.photo?.publicPost ?? (post.data?.visibility === 'public' && !post.data.groupId);
  const KindIcon = row.kind === 'guide' ? BookOpen : row.kind === 'post' ? PenLine : MapPin;
  const preview = <>{media && visible
    ? <PrivatePhoto path={`/v1/posts/${row.id}/media/${media}`} alt={alt}
        key={direct ? 'fresh' : 'listed'} savedGrid publicPost={!direct && publicPhoto}
        onFreshRead={direct ? () => setConfirmed(media) : undefined}
        onDenied={() => denyPhoto(row.id)} />
    : cover ? <SavedCover src={cover} /> : <Bookmark aria-hidden="true" />}
    <div className="tm-saved-caption">
      <strong>{row.title}</strong>
      {planned && <small className="tm-in-plan"><Check size={14} aria-hidden/>{planned}</small>}
      <small><KindIcon size={14} aria-hidden="true"/><span>{t(savedLabels[row.kind], 1)}{source && ' · ' + source}</span></small>
  </div></>;
  if (selecting && row.kind === 'place') return <label className="tm-saved-image-card tm-saved-check">
    <input type="checkbox" aria-label={row.title} checked={checked} disabled={limitReached && !checked} onChange={event => change(event.target.checked)} />
    <span className="tm-saved-tick" aria-hidden="true">{checked && <Check size={16} />}</span>
    {preview}
  </label>;
  const route = savedRoutes[row.kind] + '/' + row.id;
  const link = row.kind === 'post' ? postLink(navigate, location, row.id, media ?? row.postPreview?.photo?.id, direct || !publicPhoto)
    : { state: { savedKey: location.key }, to: version ? route + '?version=' + version : route };
  return <Link ref={tile} className="tm-saved-image-card" {...link}>{preview}</Link>;
}

function RetrySavedPost({ id, missing }: { id:string; missing:boolean }) {
  const location = useLocation();
  const t = useTranslate();
  const photoId = retryPhoto(id);
  // Resume the selected slide only after the detail route has read the post again.
  return <Link className="tm-card tm-saved-tombstone" to={'/posts/'+id}
    state={{ from:location.pathname+location.search, background:location, photoId }}>
    {missing ? <small role="status">{t("Ảnh không còn khả dụng.")}</small> : <Images size={22} aria-hidden="true"/>}
    <span className="tm-inline-action">{t("Mở lại bài viết")}</span>
  </Link>;
}

import {usePageLayer} from '@/lib/pageLayer';
export function SavedPage() {
  const t = useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const { entryKey, collectionId, view, depth, places, entries, collections, recheck } = useSavedData();
  const selected = useWorkspace(state => state.savedSelection);
  const update = useWorkspace(state => state.update);
  const {open:selecting,change:setSelecting}=usePageLayer('stops');
  const [collection, setCollection] = useState(false);
  const [renaming,rename] = useState<SavedCollection>();
  const [deleting,confirmDelete]=useState<SavedCollection>();
  const [moved,countMoved]=useState(0);
  const [removed,setRemoved] = useState<Pick<SavedItem,'kind'|'id'|'collectionId'>>();
  const [title, setTitle] = useState('');
  const [query, search] = useState(view?.query ?? '');
  const [kind, setKind] = useState<SavedItem['kind'] | ''>(view?.kind ?? '');
  // Stop selection is temporary. Keep the library's filter intact even when
  // the traveller refines their selection and returns from a trip preview.
  const [stopQuery, searchStops] = useState(() => selecting ? useWorkspace.getState().savedView.stopQuery ?? query : '');
  const filterQuery = selecting ? stopQuery : query;
  const [compareId,compare]=useState('');
  const [hideExisting,hide]=useState(false);
  const hidden=usePageHidden(),offline=useDisconnected();
  const checkingTrips=selecting && !hidden && !offline;
  const plans=usePaged<TripEntry>(checkingTrips?'/v1/trips?totals=shared':null);
  const choices=checkingTrips?plans.items.filter(comparableTrip):[];
  const target=choices.find(item=>item.id===compareId) ?? nearestTrip(choices,new Date()) ?? choices[0];
  const comparison=usePlanComparison(target);
  const scheduled=new Map(comparison.data?.activities.flatMap(a=>a.placeId?[[a.placeId,
    a.date?a.date.slice(5).split('-').reverse().join('/'):a.dayIndex?t('Ngày')+' '+a.dayIndex:''] as const]:[]));
  // A filter applies only to the trip the visitor selected. A different
  // permission set or a failed recheck must never silently hide anything.
  const filtering=!!comparison.data && hideExisting && compareId===target?.id;
  const savedGrid = useRef<HTMLDivElement>(null);
  usePanelMotion(savedGrid, kind, 'library');
  const filterKind = selecting ? 'place' : kind;
  const changeQuery = selecting ? searchStops : search;
  const [missingPhotos, setMissingPhotos] = useState<Set<string>>(() => new Set());
  function denyPhoto(id:string) {
    setMissingPhotos(previous => new Set(previous).add(id));
    useWorkspace.setState(state => state.pausedPosts.includes(id) ? state : { pausedPosts:[...state.pausedPosts,id] });
  }
  const [opened, setOpened] = useState<{key:string; id:string; query:string; kind:string}>();
  const restore = useRef(view?.scrollTop || undefined);
  const rechecking = useRef(false);
  const snapshot = useRef({ query, kind, depth: entries.depth });
  useLayoutEffect(() => {
    snapshot.current = { query, kind, depth: entries.data ? entries.depth : depth };
  }, [query, kind, entries.depth, entries.data, depth]);
  useLayoutEffect(() => {
    const actor = useWorkspace.getState().actor;
    return () => {
      if (!collectionId && actor === useWorkspace.getState().actor)
        update('savedRoot', { ...snapshot.current, scrollTop: restore.current ?? window.scrollY });
    };
  }, [collectionId, update]);
  useLayoutEffect(() => {
    if (!restore.current || !entries.data || collections.loading || places.loading) return;
    const frame = requestAnimationFrame(() => {
      if (!rechecking.current || document.activeElement === document.body ||
          document.activeElement?.closest('dialog, .tm-saved-tombstone')) window.scrollTo(0, restore.current ?? 0);
      rechecking.current = false;
      restore.current = undefined;
    });
    return () => cancelAnimationFrame(frame);
  }, [entries.data, collections.loading, places.loading]);
  const navigate = useNavigate();
  const [operationId, setOperationId] = useState(operationKey);
  const create = useMutation(async () => renaming
    ? api<SavedCollection>('/v1/saved-collections/'+renaming.id,{method:'PUT',body:{title,operationId,previous:renaming.title}})
    : api<SavedCollection>('/v1/saved-collections', { method: 'POST', body: { title, operationId } }));
  const generation = useSession(state => state.generation);
  const removeCollection=useMutation(async()=>{
    if(!deleting)return;
    while(generation===useSession.getState().generation){
      const result=await api<{done:boolean;moved:number}>('/v1/saved-collections/'+deleting.id+'/remove',{
        method:'POST',generation,body:{previous:deleting.title},
      });
      if(generation!==useSession.getState().generation)return;
      countMoved(n=>n+result.moved);
      if(result.done){
        notifySavedTabs(generation,'/v1/saved-collections');
        confirmDelete(undefined);
        if(location.pathname==='/saved/'+deleting.id)navigate('/saved/default',{replace:true});
        return;
      }
      if(!result.moved)throw new TripMateError(503,'authority-unavailable');
    }
  },deleting);
  const change = useMutation(async ({ row, destination }: { row: SavedItem; destination?: string }) => {
    await writeBookmark(savedPath(row), generation, Boolean(destination), destination);
    setRemoved(!destination && row.available ? {id:row.id,kind:row.kind,collectionId:row.collectionId} : undefined);
  });
  const undo = useMutation(async ()=>{
    if(!removed)return;
    await writeBookmark(savedPath(removed),generation,true,removed.collectionId,true);
    setRemoved(undefined);
    recheck();
  },removed);
  const refreshCollections = collections.refresh;
  useEffect(() => {
    if (change.error instanceof TripMateError && change.error.code === 'collection-unavailable') refreshCollections();
  }, [change.error, refreshCollections]);
  const byId = new Map(places.data?.items.map(place => [place.id, place]));
  const checking = useWorkspace(state => state.checkingPosts);
  const paused = useWorkspace(state => state.pausedPosts);
  const withdrawn = useWorkspace(state => state.withdrawnPosts);
  // The photo viewer overlays this route. Patch confirmed removals without
  // throwing away already loaded pages, the search, or unrelated thumbnails.
  const [edits, setEdits] = useState<{
    generation: number;
    destinations: Map<string, string | null>;
    pending: Set<string>;
  }>();
  usePageVisibility(hidden => {
    if (!hidden) return;
    if (entries.data && !restore.current) restore.current = window.scrollY || undefined;
    // The next read includes acknowledged moves. Keep outstanding writes
    // locked, but never override a newer collection chosen on another device.
    setEdits(previous => previous?.pending.size ? { ...previous, destinations: new Map() } : undefined);
  });
  useSavedSignal(true, path => {
    if (path === '/v1/saved-collections'){
      refreshCollections();
      if(!document.hidden)recheck();
      return;
    }
    if (document.hidden) return; // The visibility handler already replays these pages.
    restore.current = window.scrollY || undefined;
    rechecking.current = Boolean(restore.current);
    setEdits(previous => {
      if (!previous?.destinations.has(path)) return previous;
      const destinations = new Map(previous.destinations);
      destinations.delete(path);
      return { ...previous, destinations };
    });
    recheck();
  });
  const { refresh } = entries;
  usePostWithdrawal(id => {
    const denied = entries.items.find(item => item.kind === 'post' && item.id === id);
    if (!denied?.available) return;
    const handle = denied.postPreview?.author.handle;
    const related = entries.items.some(item => {
      if (!item.available || item.kind === 'place' || (item.kind === 'post' && item.id === id)) return false;
      const author = item.postPreview?.author.handle ?? item.guidePreview?.handle;
      return !handle || !author || author === handle;
    });
    if (related) {
      restore.current = window.scrollY || undefined;
      rechecking.current = Boolean(restore.current);
      recheck();
    }
  });
  useLayoutEffect(() => observeSaveChanges(({ path, generation: actor, status, destination }) => {
    if (actor !== generation) return;
    if (status === 'uncertain') {
      // A failed response can follow a successful commit.
      setEdits(undefined);
      refresh();
      return;
    }
    setEdits(previous => {
      const current = previous?.generation === actor ? previous : undefined;
      const destinations = new Map(current?.destinations);
      const pending = new Set(current?.pending);
      if (status === 'pending') pending.add(path);
      else pending.delete(path);
      if (status === 'removed') destinations.set(path, null);
      if (status === 'saved') destinations.set(path, destination ?? 'default');
      return { generation, pending, destinations };
    });
  }), [generation, refresh]);
  const changes = edits?.generation === generation ? edits : undefined;
  const items = entries.items.flatMap<SavedItem>(row => {
    const destination = changes?.destinations.get(savedPath(row));
    if (destination === undefined) return [row];
    if (destination === null || (collectionId && destination !== collectionId)) return [];
    return [{ ...row, collectionId: destination }];
  });
  const undoAvailable = removed && !(undo.error instanceof TripMateError && undo.error.code === 'bookmark-changed') &&
    !items.some(row => row.kind === removed.kind && row.id === removed.id);
  const busy = (row: SavedItem) => undo.pending || change.pending || changes?.pending.has(savedPath(row));
  // A search must never consult hidden titles. Preserve only the retry link
  // for the actual tile opened from this exact collection and filter.
  const resume = opened?.key === entryKey && opened.query === query && opened.kind === kind ? opened.id : undefined;
  const displayed = items.map<SavedItem>(row =>
    row.kind === 'post' && (withdrawn.includes(row.id) || paused.includes(row.id) || checking.includes(row.id))
      ? { kind: row.kind, id: row.id, collectionId: row.collectionId, available: false }
      : row
  ).filter(row => (!filterKind || row.kind === filterKind) &&
    !(filtering && row.available && row.kind==='place' && scheduled.has(row.id) && !selected.includes(row.id)) &&
    (!filterQuery ||
    (row.kind === 'post' && row.id === resume && paused.includes(row.id) && !withdrawn.includes(row.id)) ||
    row.available && matchesSearch(filterQuery,row.title, row.kind==='place'?byId.get(row.id)?.destination:undefined)));
  const split=entries.depth===0 && !!entries.cursor && entries.items.length<20;
  const tail=useOpeningTail(split && !entries.loading && !entries.error && !entries.more.pending && !entries.more.error,
    Boolean(filterQuery || filterKind || filtering || selecting || !displayed.length),()=>void entries.more.run(undefined));
  const searching = !split && !displayed.length && entries.cursor && entries.depth < 3 &&
    !entries.loading && !entries.error && !entries.more.error;
  useEffect(() => {
    if (searching && !entries.more.pending) void entries.more.run(undefined);
  }, [searching, entries.more]);
  const groups = [{ id: 'default', title: t('Chưa phân loại') }, ...collections.items];
  const photos = places.data?.items ?? [];
  const [planning,plan] = useState<string>();
  const selectedPlace = planning && byId.get(planning);
  const choose = () => {
    compare('');
    hide(false);
    if (selecting) {
      update('savedSelection', []);
      update('savedView',{key:entryKey,query,kind,depth:entries.depth,scrollTop:window.scrollY});
    } else searchStops(query);
    setSelecting(!selecting);
  };
  const groupsToPlan=discoveryEnabled && selecting && !stopQuery && !selected.length && !entries.loading && !entries.error
    ? savedGroups(displayed.flatMap(row=>row.available && row.kind==='place' && !busy(row)?byId.get(row.id)??[]:[])):[];
  const currentCollection=collections.items.find(group=>group.id===collectionId);
  const collectionAction=renaming?t('Đổi tên bộ sưu tập'):t('Tạo bộ sưu tập');
  const root = useLibraryFocus(true, Boolean(entries.data || entries.error));
  return <section ref={root} className="tm-screen tm-library">
    <header className="tm-page-header tm-actions tm-page-with-actions">
      <h1>{t("Đã lưu")}</h1>
      <div className="tm-actions">
        {!selecting && <button className="tm-button tm-collection-create" type="button" aria-label={t('Tạo bộ sưu tập')} title={t('Tạo bộ sưu tập')} onClick={() => {rename(undefined);setTitle('');setOperationId(operationKey());setCollection(true);}}><FolderPlus size={19} aria-hidden="true"/><span>{t("Tạo bộ sưu tập")}</span></button>}
        <button className="tm-button tm-choose-stops" type="button" aria-pressed={selecting} onClick={choose}>{!selecting && <MapPin size={17} aria-hidden="true"/>}{selecting ? t("Hủy") : t("Chọn điểm dừng")}</button>
      </div>
    </header>
    <div className="tm-screen-body tm-stack tm-saved-body">
      {!selecting && <section className="tm-stack tm-album-index">
        {!collectionId && <PersonalIdeas/>}
        <div className="tm-actions tm-page-with-actions tm-albums-title"><h2 className="tm-saved-heading">{t("Bộ sưu tập của tôi")}</h2>
          <Link className="tm-inline-action" to={collectionId ? '/saved' : '/saved/default'}>
            {collectionId ? t("Tất cả bộ sưu tập") : t("Chưa phân loại")}
          </Link></div>
        {currentCollection && <div className="tm-actions"><button type="button" className="tm-inline-action" onClick={()=>{
          rename(currentCollection);setTitle(currentCollection.title);setOperationId(operationKey());setCollection(true);
        }}>{t('Đổi tên bộ sưu tập')} · {currentCollection.title}</button>
          <button className="tm-inline-action" type="button" onClick={()=>{countMoved(0);confirmDelete(currentCollection)}}>{t('Xóa bộ sưu tập')}</button>
        </div>}
        <Message error={collections.error} retry={collections.refresh} />
        <nav aria-label={t("Bộ sưu tập")} className="tm-place-grid tm-saved-grid">
          {collections.items.map(group => {
            const member = items.find(row => row.collectionId === group.id && row.kind === 'place' && row.available);
            const photo = member && byId.get(member.id)?.photo;
            const size = items.filter(row => row.collectionId === group.id).length;
            return <Link className="tm-saved-collection-card" aria-current={collectionId === group.id ? 'page' : undefined}
              data-vacant={!!entries.data && !entries.cursor && size === 0} key={group.id} to={'/saved/' + group.id}>
              {photo ? <SavedCover src={photo} /> : <Images aria-hidden="true" />}
              <div><strong title={group.title}>{group.title}</strong>
                {(!collectionId || collectionId === group.id) && entries.data && (!entries.cursor || size > 0) && <small>{size}{entries.cursor ? '+' : ''} {t("mục")}</small>}</div>
            </Link>;
          })}
        </nav>
        <MoreResults page={collections} />
      </section>}
      <div className="tm-stack tm-saved-catalog">
      <div className="tm-library-tools">
        <label className="tm-search-field"><Search size={18} /><input type="search" value={filterQuery} onChange={event => changeQuery(event.target.value)}
          aria-label={t("Tìm trong Đã lưu")} placeholder={selecting ? t("Tìm địa điểm đã lưu…") : t("Tìm trong Đã lưu…")} /></label>
        {!selecting && <div className="tm-actions" role="group" aria-label={t("Loại nội dung đã lưu")}>
          {([['', 'Tất cả'], ...Object.entries(savedLabels)] as [typeof kind, string][]).map(([value, label]) =>
            <button key={value} type="button" className="tm-chip" aria-pressed={kind === value} onClick={() => setKind(value)}>{t(label)}</button>)}
        </div>}
      </div>
      {selecting && selected.length>0 && <div className="tm-saved-picked" role="group" aria-label={en?'Selected places':'Điểm đã chọn'}>
        {selected.map((id,i)=>{
          const title=byId.get(id)?.name??(en?'Stop ':'Điểm ')+(i+1);
          return <button type="button" key={id} aria-label={(en?'Deselect ':'Bỏ chọn ')+title}
            onClick={()=>update('savedSelection',selected.filter(key=>key!==id))}>
            <span>{title}</span><X size={15} aria-hidden/>
          </button>;
        })}
      </div>}
      {selecting && target && <div className="tm-compare-plan">
        <label>
          <span>{en?'Compare with':'Đối chiếu với'}</span>
          <select value={target.id} onChange={e=>{compare(e.currentTarget.value);hide(false);}}>
            {choices.map(item=><option key={item.id} value={item.id}>{item.trip.title}</option>)}
          </select>
        </label>
        {comparison.loading ? <small role="status">{en?'Checking stops…':'Đang đối chiếu…'}</small>
          : comparison.failed ? <button type="button" className="tm-inline-action" onClick={plans.refresh}>
            {en?'Check again':'Đối chiếu lại'}</button>
          : <button type="button" className="tm-compare-filter" aria-pressed={filtering}
              onClick={()=>{compare(target.id);hide(!filtering);}}>
              {filtering && <Check size={15} aria-hidden/>}
              {en?'Hide stops in trip':'Ẩn điểm đã có'}
            </button>}
      </div>}
      {selecting && (plans.cursor || plans.more.error) && <div className="tm-compare-more">
        <button type="button" className="tm-inline-action" disabled={plans.more.pending}
          onClick={()=>void plans.more.run(undefined)}>{en?'Load more trips':'Xem thêm chuyến đi'}</button>
      </div>}
      {selecting && plans.error && <button type="button" className="tm-inline-action" onClick={plans.refresh}>
        {en?'Retry trip comparison':'Thử đối chiếu chuyến đi lại'}</button>}
      {groupsToPlan.slice(0,2).map(group=><SavedPlan key={group.ids[0]} group={group} origin="saved"
        onPreview={()=>update('savedView',{key:entryKey,query,kind,stopQuery,depth:entries.depth,scrollTop:window.scrollY,selecting:true})}/>)}
      <h2 className="tm-saved-title">{selecting ? t("Chọn địa điểm cho chuyến đi") :
        currentCollection?.title ?? (collectionId === 'default' ? t('Chưa phân loại') : t("Mục đã lưu"))}
        {entries.data && displayed.length>0 && <small className="tm-saved-count">{displayed.length}{entries.cursor?'+':''}</small>}
      </h2>
      {selecting && <small className="tm-muted">{en?'Review the order and choose a trip in the next step.':'Bước sau, bạn xem lại thứ tự và chọn chuyến để thêm.'}</small>}
      <Message loading={entries.loading} error={entries.error} retry={entries.refresh} />
      <Message error={places.error} retry={places.refresh} />
      <Message error={change.error ?? undo.error} />
      {undoAvailable && <div className="tm-saved-notice" role="status"><button type="button" className="tm-button"
        disabled={undo.pending || change.pending} onClick={()=>void undo.run(undefined)}>{t('Đã bỏ lưu')} · {t('Hoàn tác')}</button></div>}
      {entries.data && !entries.cursor && !items.length && <Empty>{collectionId ? t("Bộ sưu tập này chưa có nội dung.") : t("Bạn chưa lưu địa điểm, cẩm nang hay bài viết nào.")}{' '}
        <Link className="tm-inline-action" to={collectionId ? '/saved' : '/explore'}>
          {collectionId ? t("Xem tất cả mục đã lưu") : t("Khám phá địa điểm")}
        </Link></Empty>}
      {entries.data && !entries.cursor && items.length > 0 && displayed.length === 0 && <Empty>
        {t("Không có mục phù hợp.")}{' '}
        {filtering ? <button className="tm-inline-action" type="button" onClick={()=>hide(false)}>
          {en?'Show stops already in trip':'Hiện cả điểm đã có'}</button>
          : (filterQuery || (!selecting && kind)) ? <button className="tm-inline-action" type="button"
          onClick={() => { changeQuery(''); if (!selecting) setKind(''); }}>{t("Xóa tìm kiếm")}</button>
          : selecting && <Link className="tm-inline-action" to="/explore">{t("Khám phá địa điểm")}</Link>}
      </Empty>}
      <div ref={savedGrid} className="tm-place-grid tm-saved-grid" onClickCapture={event => {
        if (!selecting && event.target instanceof Element && event.target.closest('a.tm-saved-image-card')) {
          const postId = event.target.closest<HTMLElement>('[data-saved-post]')?.dataset.savedPost;
          if (postId && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey)
            setOpened({key:entryKey,id:postId,query,kind});
          update('savedView', { key: entryKey, query, kind, depth: entries.depth, scrollTop: window.scrollY });
        }
      }}>
        {displayed.map(row => <article className="tm-library-item" data-saved-post={row.kind==='post' ? row.id : undefined} key={row.kind + '/' + row.id}>
          {row.available ? <SavedPreview planned={row.kind==='place' && scheduled.has(row.id)?[(en?'Already in trip':'Đã có trong chuyến'),scheduled.get(row.id)].filter(Boolean).join(' · '):undefined} denyPhoto={denyPhoto} row={row} places={photos} selecting={selecting} checked={selected.includes(row.id)} limitReached={selected.length >= 20}
            change={checked => update('savedSelection', checked ? [...new Set([...selected, row.id])].slice(0,20) : selected.filter(id => id !== row.id))} />
            : row.kind === 'post' && paused.includes(row.id) && !withdrawn.includes(row.id)
              ? <RetrySavedPost id={row.id} missing={missingPhotos.has(row.id)} />
              : <div tabIndex={-1} className="tm-card tm-saved-tombstone"><LockKeyhole size={23} /><p>{t("Nội dung không còn khả dụng.")}</p></div>}
          {!selecting && row.available && row.kind === 'place' && byId.has(row.id) &&
            <button type="button" className="tm-inline-action tm-plan-saved" onClick={()=>plan(row.id)}>
              <MapPin size={15}/>{t('Thêm vào chuyến đi')}
            </button>}
          {!selecting && <ActionMenu className="tm-saved-item-menu" label={t('Thao tác với')+' ' + (row.available ? row.title : t(savedLabels[row.kind]))}
            trigger={<Ellipsis size={19} />}>
            {row.available && groups.length > 0 && <small>{t("Chuyển vào")}</small>}
            {row.available && groups.map(group => <button key={group.id} type="button"
              aria-label={t('Chuyển vào')+' '+group.title} data-current={row.collectionId === group.id}
              disabled={busy(row) || row.collectionId === group.id} onClick={async () => {
                await change.run({ row, destination: group.id });
              }}>{row.collectionId === group.id ? <Check aria-hidden="true" size={17}/> : <Folder aria-hidden="true" size={17}/>}
              <span>{group.title}</span></button>)}
            <button type="button" disabled={busy(row)} onClick={async () => {
              await change.run({ row });
            }}><Bookmark size={16} /> {t("Bỏ lưu")}</button>
          </ActionMenu>}
        </article>)}
      </div>
      {selectedPlace && <AddPlaceToTrip place={selectedPlace} close={()=>plan(undefined)}/>}
      {split && <div ref={tail} aria-hidden="true"/>}
      <MoreResults page={entries} />
      </div>
    </div>
    {selecting && <div className="tm-selection-bar">
      <span role="status">{t("Đã chọn")} {selected.length}/20</span>
      <button type="button" className="tm-button tm-primary" disabled={!selected.length || selected.length > 20}
        onClick={() => {
          update('savedView', {key:entryKey, query, kind, stopQuery, depth:entries.depth, scrollTop:window.scrollY});
          navigate('/trips/new?from=saved', { state: { selected, savedOrigin:true, previewPair:selected.length===2,
            comparedId:comparison.data?.trip.id===compareId ? compareId : undefined } });
        }}>{selected.length===2?(en?'Preview day':'Xem lịch nháp'):t("Thêm vào chuyến đi")}</button>
      <button type="button" className="tm-button" onClick={() => update('savedSelection', [])}>{t("Bỏ chọn")}</button>
    </div>}
    {deleting && <Modal title={t('Xóa bộ sưu tập?')} busy={removeCollection.pending} close={()=>confirmDelete(undefined)}>
      <div className="tm-stack">
        <strong>{deleting.title}</strong>
        <p>{t('Tất cả mục trong bộ này sẽ chuyển sang Chưa phân loại và vẫn ở trong Đã lưu.')}</p>
        {moved>0 && <span role="status">{t('Đã chuyển')} {moved} {t('mục')}</span>}
        <Message error={removeCollection.error}/>
        <div className="tm-actions">
          <button className="tm-button" type="button" disabled={removeCollection.pending} onClick={()=>confirmDelete(undefined)}>{t('Hủy')}</button>
          <button className="tm-button tm-primary" type="button" disabled={removeCollection.pending} onClick={()=>void removeCollection.run(undefined)}>
            {t(moved?'Tiếp tục chuyển':'Xóa bộ, giữ các mục')}</button>
        </div>
      </div>
    </Modal>}
    {collection && <Modal busy={create.pending} title={collectionAction} close={() => setCollection(false)}>
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        const result = await create.run(undefined);
        if (result) {
          notifySavedTabs(generation, '/v1/saved-collections');
          setCollection(false); setTitle(''); setOperationId(operationKey()); collections.refresh();
          if (!renaming) navigate(`/saved/${result.id}`);
        }
      }}>
        <label>{t("Tên bộ sưu tập")}<input value={title} onChange={event => setTitle(event.target.value)} maxLength={80} required /></label>
        <Message error={create.error} />
        <button className="tm-button tm-primary" disabled={create.pending || !title.trim() || title.trim()===renaming?.title}>{collectionAction}</button>
      </form>
    </Modal>}
  </section>;
}

const tasteIcons = { 'Ẩm thực': Utensils, 'Cà phê': Coffee, 'Đi tự túc': Plane, 'Thiên nhiên': TreePine,
  'Văn hóa': Landmark, 'Nghỉ dưỡng': Umbrella, 'Nhiếp ảnh': Camera, 'Đi bộ': Footprints };

function TravelTastes({ tastes }: { tastes: (typeof travelTastes)[number][] }) {
  const t = useTranslate();
  return <ul className="tm-taste-list" aria-label={t("Gu du lịch")}>
    {tastes.map(taste => {
      const Icon = tasteIcons[taste];
      return <li key={taste}><Icon size={18} aria-hidden="true" />{t(taste)}</li>;
    })}
  </ul>;
}

function ProfileStory({ post, places, pinned, cover=0, singlePhoto }: { post: Post; places: CatalogPlace[]; pinned?:boolean; cover?:number; singlePhoto?:boolean }) {
  const t = useTranslate();
  const location = useLocation();
  const navigate = useNavigate();
  const index=post.mediaIds[cover]?cover:0;
  const media = post.mediaIds[index];
  const overlay = useContext(ProfilePostOverlay);
  const paused = useWorkspace(state => state.pausedPosts.includes(post.id) || state.checkingPosts.includes(post.id));
  const [failedPhoto, setFailedPhoto] = useState<string>();
  // Don't retry an inaccessible file underneath a dialog already checking
  // the same post. Ordinary healthy tiles stay mounted for instant Back.
  const missing = !!media && failedPhoto === media;
  const hidden = paused || (missing && overlay === post.id);
  const { tile, visible, initiallyVisible } = useNearTile(!!media && !hidden);
  function denyPhoto() {
    // A missing thumbnail may mean the whole post has become private.
    // Hide the caption, location and accessible name until a fresh read.
    useWorkspace.setState(state => state.pausedPosts.includes(post.id) || state.withdrawnPosts.includes(post.id)
      ? state : { pausedPosts: [...state.pausedPosts, post.id] });
    // A sibling may be open in the dialog. A permanently missing first
    // photo must not keep restarting that dialog's access check.
    if (failedPhoto === media) return;
    setFailedPhoto(media);
    window.dispatchEvent(new CustomEvent('tripmate:post-media-denied', { detail: { postId: post.id, mediaId: media } }));
  }
  if (hidden) return <ReopenPost id={post.id} missing={missing} className="tm-profile-story tm-saved-tombstone" />;
  const title = post.location || places.find(place => place.id === post.placeIds[0])?.name || post.trip?.title;
  const label = title || post.body || t('Ảnh chuyến đi');
  const Audience = audienceIcons[post.visibility];
  if (post.kind==='trip' && !post.groupId && post.visibility!=='private') {
    return <Link ref={tile} data-feed-id={post.id} className="tm-guide-reshare"
      {...postLink(navigate,location,post.id,undefined,post.visibility!=='public')}>
      {post.trip?.cover ? <img loading="lazy" src={post.trip.cover} alt=""/> : <span><BookOpen aria-hidden size={22}/></span>}
      <div>
        <small>{post.trip?.destination && post.trip.destination+' · '}<time dateTime={new Date(post.createdAt).toISOString()}>{elapsed(post.createdAt)}</time>
          {post.visibility!=='public' && <Audience size={14} aria-label={t(audiences[post.visibility])}/>}
        </small>
        <strong>{post.trip?.title || t('Bài chia sẻ cẩm nang')}</strong>
        {post.body && <p>{post.body}</p>}
      </div>
      <ChevronRight size={17} aria-hidden/>
    </Link>;
  }
  if(!media && !post.trip?.cover && !post.groupId){
    return <article className="tm-log-entry">
      <div className="tm-log-portrait"><Avatar name={post.author.displayName} handle={post.author.handle}/></div>
      <div className="tm-log-body">
        <Link ref={tile} data-feed-id={post.id} className="tm-profile-story" data-text-only="true"
          {...postLink(navigate,location,post.id,undefined,post.visibility!=='public')}>
          <span className="tm-profile-byline">
            <strong>{post.author.displayName}</strong>
            <time dateTime={new Date(post.createdAt).toISOString()}>{elapsed(post.createdAt)}</time>
            {post.visibility!=='public' && <Audience aria-label={t(audiences[post.visibility])} size={14}/>}
          </span>
          {post.body && <span className="tm-log-copy">{post.body}</span>}
          {title && <span className="tm-log-place"><MapPin size={14}/>{title}</span>}
        </Link>
        <PostActions item={post} detail={false}/>
      </div>
    </article>;
  }
  return <Link ref={tile} data-feed-id={post.id} data-slide-id={media} className="tm-profile-story" data-text-only={!media && !post.trip?.cover} data-group-post={!!post.groupId || undefined} {...postLink(navigate, location, post.id, media, post.visibility !== 'public' || !!post.groupId)}
    >
    <span className="tm-story-a11y">{[singlePhoto && t('Ảnh')+' '+(index+1),post.photoDescriptions?.[index],!title && !post.body?label:'',post.groupId?'':t(audiences[post.visibility])].filter(Boolean).join(' · ')}</span>
    {media ? visible && <PrivatePhoto tile feedPriority={initiallyVisible?'high':'low'} onDenied={denyPhoto} onReady={() => setFailedPhoto(undefined)}
        publicPost={post.visibility === 'public' && !post.groupId} path={'/v1/posts/' + post.id + '/media/' + media} alt="" />
      : post.trip?.cover && <img loading="lazy" src={post.trip.cover} alt=""/>}
    {media && <span className="tm-grid-peek" aria-hidden>
      <span><Heart size={19} fill={post.hearted?'currentColor':'none'}/>{post.heartCount}</span>
      {post.mediaIds.length>1 && !singlePhoto && <span><Images size={19}/>{post.mediaIds.length}</span>}
      <Maximize2 size={19}/>
    </span>}
    {!media && !post.trip?.cover && <span className="tm-profile-byline">
      {post.groupId && <><Avatar handle={post.author.handle} name={post.author.displayName}/><strong>{post.author.displayName}</strong></>}
      <time dateTime={new Date(post.createdAt).toISOString()}>{elapsed(post.createdAt)}</time>
    </span>}
    <span className="tm-story-flags">
      {pinned && <Pin aria-label={t('Đã ghim')} size={16}/>}
      {post.groupId ? <><LockKeyhole size={15}/> {t("Nhóm kín")}</> : post.visibility !== 'public' && <Audience size={15}/>}
      {!singlePhoto && post.mediaIds.length > 1 && <Images size={17}/>}
      {post.trip && <BookOpen size={16}/>}
    </span>
    {(title || post.body) && <span className="tm-story-caption">
      {title && !post.trip && <MapPin size={14}/>}<span>{label}</span>
      {title && post.body && <small>{post.body}</small>}
    </span>}
    {!media && !post.trip?.cover && <span className="tm-profile-thread-count">
      {post.heartCount>0 && <span>{post.heartCount} {t('lượt thích',post.heartCount)}</span>}
      <span className="tm-profile-discuss">{t('Thảo luận')}<ChevronRight aria-hidden size={15}/></span>
    </span>}
  </Link>;
}

// A previously denied detail can become available again after a new follow.
// Only a fresh, successfully authorized page can release those exact IDs.
// Ignore reads superseded by a newer denial or an account change.
async function readProfilePosts(path: string, signal: AbortSignal, restore?: number) {
  const before = useWorkspace.getState().withdrawnPosts;
  const generation = useSession.getState().generation;
  const page = await readFeedPage<Post>(path, signal, restore);
  signal.throwIfAborted();
  if (before.length && generation === useSession.getState().generation) {
    const granted = new Set(page.items.map(post => post.id));
    if (before.some(id => granted.has(id))) {
      useWorkspace.setState(state => state.withdrawnPosts === before
        ? { withdrawnPosts: before.filter(id => !granted.has(id)) } : state);
    }
  }
  return page;
}

const sections = { 'Bài viết': '', 'Cẩm nang': 'guides', 'Kỷ niệm': 'memories', 'Bản đồ dấu chân': 'map', 'Riêng tư':'private' } as const;
const formats = [
  {key:'photos',name:'Ảnh',Icon:Grid3X3},
  {key:'text',name:'Bài chữ',Icon:AlignLeft},
  {key:'visits',name:'Check-in đã chia sẻ',Icon:MapPin},
] as const;

async function readOlderPins(key:string,signal:AbortSignal){
  const ids=key.slice(key.lastIndexOf('/')+1).split(',');
  const rows=await Promise.all(ids.map(id=>api<Post>('/v1/posts/'+id,{signal,priority:'low'}).catch(()=>null)));
  signal.throwIfAborted();
  return rows.flatMap(row=>row && row.visibility==='public' && !row.groupId && row.kind==='photo'?[row]:[]);
}

export function ProfilePage() {
  const rememberWriting=useReadingReturn();
  const english=useLanguage(s=>s.language==='en');
  const t = useTranslate();
  const { handle } = useParams();
  const user = useSession(state => state.verified ? state.user : null);
  const self = useEntryAccount(!!user);
  const hidden = usePageHidden();
  // Keep the owner's editor alive when switching apps. Other authors and
  // their group profiles can become unavailable during the absence.
  const ownHandle = handle && handle === self.data?.profile?.handle;
  const other = useResource<Profile>(handle && (!hidden || ownHandle) ? `/v1/profiles/${handle}` : null, undefined, true);
  const current = handle ? other.data : self.data?.profile;
  const owner = Boolean(current && self.data?.profile?.handle === current.handle);
  const location = useLocation();
  const [preview,setPreview]=useState(()=>location.state?.guestPreview===true);
  const [archive,setArchive]=useState(false);
  const isSelf=owner && !preview;
  const publicOnly=owner && preview;
  const [inviteTarget, setInviteTarget] = useState('');
  const [editing, setEditing] = useState(false);
  const [params, setParams] = useSearchParams();
  const withdrawn = useWorkspace(state => state.withdrawnPosts);
  useEffect(() => {
    const value = params.get('tab');
    if (!handle) useWorkspace.getState().update('profileTab', value && Object.values(sections).some(section => section === value) ? value : '');
  }, [params, handle]);
  const focusMap=useRef(false);
  const profileFilters=useRef<HTMLDivElement>(null);
  function setSelected(name: keyof typeof sections) {
    focusMap.current=name==='Bản đồ dấu chân';
    setParams(sections[name] ? { tab: sections[name] } : {}, { replace: true, preventScrollReset: true });
  }
  const following = other.data?.following ?? false;
  const tabs: (keyof typeof sections)[] = ['Bài viết'];
  if (!other.data?.groupId) tabs.push('Cẩm nang');
  if (isSelf) tabs.push('Kỷ niệm', 'Bản đồ dấu chân', 'Riêng tư');
  const tab = tabs.find(name => sections[name] === params.get('tab')) ?? tabs[0];
  useLayoutEffect(()=>{
    if (tab!=='Bản đồ dấu chân' || !focusMap.current) return;
    focusMap.current=false;
    profileFilters.current?.scrollIntoView({block:'start',behavior:'instant'});
  },[tab]);
  // Bind a reading position to a history entry, never to the author's handle alone.
  const viewKey = location.key + ':' + location.pathname + ':' + tab;
  const view = useWorkspace(state => state.profileViews.find(item => item.key === viewKey));
  const publicSection = tab==='Bài viết' || tab==='Cẩm nang';
  const publicView = publicSection ? view : undefined;
  const privateView = tab === 'Riêng tư' ? view : undefined;
  // Both endpoints authorize the viewer independently. Render only when
  // the profile has also resolved, even if the posts finish first.
  const author = handle ? profileHandle.safeParse(handle).data : current?.handle;
  const [replay, setReplay] = useState<{ key: string; depth: number }>();
  const scroll = useRef<{ key: string; y: number } | undefined>(undefined);
  // Opening the mobile photo picker can hide the page. Preserve only the owner's visit editor.
  const ownVisits=isSelf && tab==='Bài viết' && (!params.has('view') || params.get('view')==='visits');
  const posts = usePaged<Post>((!hidden || ownVisits) && author ? endpoint('/v1/community', { handle: author }) : null, true,
    replay?.key === viewKey ? replay.depth : publicView?.depth, readProfilePosts, publicView);
  useLayoutEffect(() => {
    if (!scroll.current || scroll.current.key !== viewKey || !current || !posts.data) return;
    if (document.activeElement === document.body || document.activeElement?.closest('dialog'))
      window.scrollTo(0, scroll.current.y);
    scroll.current = undefined;
  }, [current, posts.data, viewKey]);
  usePostWithdrawal(id => {
    if (!handle || isSelf || !posts.items.some(item => item.id === id && !item.canDelete)) return;
    if (publicSection) {
      scroll.current = { key: viewKey, y: window.scrollY };
      setReplay({ key: viewKey, depth: posts.depth });
    }
    other.discard();
    posts.discard();
    other.refresh();
    posts.refresh();
  });
  const personal = usePaged<Post>(!hidden && isSelf && tab==='Riêng tư' ? '/v1/community?mode=private' : null, false,
    privateView?.depth, readFeedPage<Post>, privateView);
  const personalPosts = personal.items.filter(item=>item.visibility==='private' && !item.groupId && !withdrawn.includes(item.id));
  const guides = usePaged<Guide>(!hidden && current && !other.data?.groupId ? endpoint('/v1/guides', { handle: current.handle }) : null);
  const places = useCatalog<CatalogPlace>();
  const featured = useResource<{guide:Guide|null}>(!hidden && current && !other.data?.groupId ? `/v1/profiles/${current.handle}/featured-guide` : null);
  // The display endpoint independently checks visibility. Start alongside
  // the public profile, while keeping pinned content gated by the profile.
  const displayPath=(!hidden || ownVisits) && author && !other.error && !other.data?.groupId ? '/v1/profiles/'+author+'/display' : null;
  const display=useResource<Display>(displayPath,undefined,false,0,()=>displayPath!);
  const requested = formats.find(style=>style.key===params.get('view'))?.key;
  const opening = params.get('view')==='all' ? 'all' : display.data?.defaultView??'all';
  const grid=display.data?.grid??[];
  // A pin can predate the first page. Fetch only missing IDs, through
  // the normal post permission check, and replace them as pages arrive.
  const missingPins=current && posts.data && posts.cursor && !hidden
    ? grid.filter(id=>!withdrawn.includes(id) && !posts.items.some(item=>item.id===id)):[];
  const pins=useResource<Post[]>(missingPins.length?'/v1/profiles/'+author+'/pins/'+missingPins.join(','):null,readOlderPins);
  const pin = useMutation(async (guideId:string|null) => api('/v1/account/featured-guide',{method:'PUT',body:{guideId}}));
  const chosen = featured.data?.guide;
  const olderPins=pins.data?.filter(p=>p.author.handle===current?.handle && missingPins.includes(p.id))??[];
  const stories = [...posts.items,...olderPins].filter(item => !withdrawn.includes(item.id) && (!publicOnly || (item.visibility==='public' && !item.groupId)));
  const paused=useWorkspace(state=>state.pausedPosts);
  const checking=useWorkspace(state=>state.checkingPosts);
  const available=stories.filter(p=>!paused.includes(p.id) && !checking.includes(p.id));
  // Preserve old links and the saved "all" setting. Pick a useful opening
  // section from the first page, never mix text into the photo grid.
  // Covers from shared guides are not the traveller's own photographs.
  const firstIds=new Set(posts.data?.items.map(item=>item.id));
  const initial=stories.filter(post=>firstIds.has(post.id) || grid.includes(post.id));
  const automatic=!initial.length || initial.some(post=>post.kind==='photo') ? 'photos' :
    initial.some(post=>post.kind==='status') ? 'text' : 'guides';
  // Keep the controls usable during the initial reads. An explicit choice
  // always wins, even if the preference or the first page arrives later.
  const openingPending=tab==='Bài viết' && !other.data?.groupId && !requested &&
    (display.loading || (opening==='all' && (posts.loading || (pins.loading && automatic!=='photos'))));
  const format=other.data?.groupId ? 'group' : tab==='Cẩm nang' ? 'guides' :
    openingPending ? undefined : requested ?? (opening==='all' ? automatic : opening);
  const guideSection=publicSection && format==='guides';
  const profileView=publicSection ? format : tab;
  useSelectionMotion(profileFilters,current && !hidden ? profileView : undefined);
  const rank=(p:Post)=>grid.includes(p.id)?grid.indexOf(p.id):grid.length;
  const arranged=(format==='visits'?available:stories).filter(p=>{
    switch(format) {
      case 'visits': return !p.groupId && p.visibility!=='private' && p.sharedVisit &&
        p.placeIds.length===1 && p.placeIds[0]===p.sharedVisit;
      case 'photos': return p.kind==='photo';
      case 'text': return p.kind==='status';
      case 'guides': return p.kind==='trip';
      default: return true;
    }
  }).sort((left,right)=>rank(left)-rank(right));
  const world=useWorldPlaces([...available,...personalPosts].flatMap(post=>post.placeIds));
  const shownPlaces=[...places.data?.items??[],...world];
  const renderPost=(post:Post,photo?:number)=><ProfileStory key={photo===undefined?post.id:post.id+':'+photo} post={post}
    places={shownPlaces} cover={photo??display.data?.covers?.find(c=>c.postId===post.id)?.index}
    pinned={photo===undefined && grid.includes(post.id)} singlePhoto={photo!==undefined}/>;
  const selected = tab === 'Riêng tư' ? personal : posts;
  const visible = tab === 'Riêng tư' ? personalPosts : arranged;
  const published=new Set(guides.items.map(guide=>guide.id));
  const shares=arranged.filter(p=>!p.trip || !published.has(p.trip.id));
  const gridTab = publicSection || tab === 'Riêng tư';
  const pages = useVisiblePages(selected, gridTab && !openingPending && !visible.length && !(guideSection && guides.items.length));
  const firstVisit = isSelf && tab==='Bài viết' && format==='visits' && import.meta.env.VITE_TRIPMATE_SHARED_VISIT!=='off';
  // Keep explicit tabs and saved opening preferences intact. Only offer
  // another section when the visitor already has access to its content.
  const alternateView = format==='photos' && available.some(p=>p.kind==='status') ? 'text' :
    format==='text' && available.some(p=>p.kind==='photo') ? 'photos' : undefined;
  const follow = useFollow(current?.handle, following);
  const navigate = useNavigate();
  const direct = useMutation(async (handle: string) => api<{ id: string }>('/v1/inbox', { method: 'POST', body: { handle } }));
  const [blockTarget, setBlockTarget] = useState('');
  const block = useMutation(async () => api(`/v1/profiles/${current!.handle}/block`, { method: 'PUT', body: { enabled: true } }));
  const root = useLibraryFocus(false, Boolean(other.error || posts.error || (current && posts.data && !pages.searching)));
  return <section ref={root} className="tm-screen tm-studio">
    <header className="tm-page-header tm-actions tm-page-with-actions tm-passport-nav">
      {handle && <button className="tm-icon-button" type="button" aria-label={t("Quay lại")} onClick={() => {
        if (location.key !== 'default' && window.history.state?.idx > 0) navigate(-1);
        else navigate('/community', { replace: true });
      }}><ArrowLeft size={20}/></button>}
      <h1>{t(publicOnly?'Xem như khách':'Hồ sơ')}</h1>
      {publicOnly && <button type="button" className="tm-text-button" onClick={()=>setPreview(false)}>{t('Đóng xem trước')}</button>}
      {current && !publicOnly && <ProfileShare handle={current.handle}/>}
      {isSelf && <ActionMenu label={t('Quản lý hồ sơ')} trigger={<Ellipsis size={22}/>}>
        <button type="button" onClick={()=>setEditing(true)}>{t('Chỉnh sửa hồ sơ')}</button>
        <button type="button" onClick={()=>{setSelected('Bài viết');setPreview(true)}}>{t('Xem như khách')}</button>
        <button type="button" onClick={()=>{setSelected('Bài viết');setArchive(true)}}>{t('Kho riêng')}</button>
        <button type="button" onClick={()=>setSelected('Bản đồ dấu chân')}>{t('Bản đồ riêng')}</button>
        <button type="button" onClick={()=>setSelected('Kỷ niệm')}>{t('Kỷ niệm')}</button>
        <button type="button" onClick={()=>setSelected('Riêng tư')}>{t('Bài riêng')}</button>
        <Link to="/settings/privacy">{t('Quyền riêng tư và dữ liệu')}</Link>
        <Link to="/today">{t('Hôm nay')}</Link>
        <Link to="/saved">{t('Đã lưu')}</Link>
        <Link to="/settings">{t('Cài đặt')}</Link>
      </ActionMenu>}
    </header>
    <div className="tm-screen-body tm-profile-content tm-stack">
      {handle && other.error instanceof TripMateError && other.error.status === 404 ? <Empty>
        {t('Hồ sơ này hiện không khả dụng.')}
        <span className="tm-actions">
          <Link className="tm-button" to="/community">{t('Cộng đồng')}</Link>
          {user && <Link className="tm-inline-action" to="/settings/privacy#blocks">{t('Danh sách đã chặn')}</Link>}
        </span>
      </Empty> : <Message error={other.error ?? self.error} loading={handle ? other.loading : self.loading} retry={handle ? other.refresh : self.refresh} />}
      {!hidden && gridTab && <ReadingPosition scope="profileViews" key={viewKey} feedKey={viewKey}
        ready={Boolean(current && selected.data) && !openingPending && !pages.searching && !pages.denied} depth={selected.depth} atEnd={!selected.cursor} />}
      {current && <>
        {current.coverId && places.data?.items.some(place => place.id === current.coverId) &&
          <img className="tm-profile-landscape" key={current.coverId} onError={event=>{event.currentTarget.hidden=true}} src={places.data.items.find(place => place.id === current.coverId)?.photo} alt=""/>}
        <header className="tm-profile-heading">
          <ProfilePortrait key={current.handle} handle={current.handle} name={current.displayName} isSelf={isSelf} display={display.data} refresh={display.refresh}/>
          <div className="tm-profile-identity">
            <h2>{current.displayName}</h2>
            <p className="tm-muted">@{current.handle}</p>
            {isSelf && !hidden && <ProfileNetwork posts={posts.data && !pages.denied ? stories.length:undefined} more={!!posts.cursor}/>}
          </div>
          {current.bio && <p className="tm-bio">{current.bio}</p>}
          {current.tastes.length > 0 && <TravelTastes tastes={current.tastes} />}
          {isSelf && self.data?.canChooseHandle && <button className="tm-set-identity" type="button" onClick={()=>setEditing(true)}><Pencil size={16}/>{english?'Choose your name and @handle':'Đặt tên và @tên người dùng'}<ChevronRight size={16}/></button>}
          {isSelf && !self.data?.canChooseHandle && !current.tastes.length && <button type="button" className="tm-inline-action tm-add-tastes" onClick={()=>setEditing(true)}><Pencil size={15}/>{t("Thêm gu du lịch")}</button>}
          {other.data?.groupId && <div className="tm-profile-group">
            <Link to={'/community?groupId=' + encodeURIComponent(other.data.groupId)}><LockKeyhole size={16}/>{t("Bài viết nhóm")}</Link>
            <small>{t("Chỉ thành viên thấy bài nhóm. Theo dõi tác giả không đưa bài nhóm lên bảng tin.")}</small>
          </div>}
          {!user && handle && !other.data?.groupId && <Link className="tm-inline-action tm-add-tastes" to="/auth" state={{returnTo:location.pathname+location.search,followHandle:handle}}>{t("Đăng nhập để theo dõi")}</Link>}
        {isSelf && <div className="tm-self-tools">
          <button type="button" onClick={()=>setEditing(true)}>{t('Chỉnh sửa hồ sơ')}</button>
          {display.data && <GridOrder display={display.data} posts={available} refresh={display.refresh}
            loading={posts.more.pending} more={posts.cursor && !pages.denied?()=>void posts.more.run(undefined):undefined}/>}
        </div>}
          {user && self.data && !owner && <div className="tm-actions tm-profile-connect">
            {other.data?.groupId ? <Link className="tm-button" to={'/inbox/' + encodeURIComponent(other.data.groupId)}>{t("Mở nhóm kín")}</Link> : <button type="button" className="tm-button" disabled={direct.pending} onClick={async event => {
              const button = event.currentTarget;
              const thread = await direct.run(current.handle);
              if (thread && button.isConnected) navigate('/inbox/' + thread.id);
            }}>{t("Nhắn tin")}</button>}
            <button className={following ? 'tm-button' : 'tm-button tm-primary'} type="button" disabled={follow.pending} onClick={() => void follow.run(undefined)}>{following ? t("Bỏ theo dõi") : t("Theo dõi")}</button>
            {inviteTarget === current.handle && !other.data?.groupId && <ChooseInviteTrip handle={current.handle} close={() => setInviteTarget('')} />}
            <ActionMenu label={t("Tùy chọn hồ sơ")} trigger={<Ellipsis size={20} />}>
              {!other.data?.groupId && <button type="button" onClick={() => setInviteTarget(current.handle)}>{t("Mời vào chuyến đi")}</button>}
              {!other.data?.groupId && <Link to={'/settings/privacy?profile='+encodeURIComponent(current.handle)+'#reports'}>{t("Báo cáo tài khoản")}</Link>}
              <button className="tm-danger-action" type="button" onClick={() => setBlockTarget(current.handle)}>{t("Chặn")}</button>
            </ActionMenu>
            {blockTarget === current.handle && <ConfirmRemoval title={t("Chặn người dùng?")} label={t("Chặn")} keep={t("Hủy")} progress={t("Đang chặn…")}
              pending={block.pending} error={block.error} cancel={() => setBlockTarget('')} confirm={async () => {
                if (await block.run(undefined)) { updateSocialAccess('block', current.handle); navigate('/community', { replace: true, state: { blocked: true } }); }
              }}>{t("Bạn sẽ không còn thấy bài viết của @")}{current.handle}.</ConfirmRemoval>}
          </div>}
        </header>
        <Message error={follow.error ?? block.error ?? direct.error} />
        {isSelf && display.error && <Message error={display.error} retry={display.refresh}/>}
        {!hidden && user && !publicOnly && !other.data?.groupId && publicSection && <ProfileHighlights key={current.handle} handle={current.handle} isSelf={isSelf} library={archive && isSelf} show={setArchive}/>}
        {tab==='Bài viết' && !guideSection && <Message error={featured.error} retry={featured.refresh}/>}
        {!other.data?.groupId && <div ref={profileFilters} className="tm-page-tabs tm-profile-tabs" role="group" aria-label={t("Nội dung hồ sơ")} aria-busy={openingPending || undefined}>
          {formats.map(({key,name,Icon})=>
            <button key={key} type="button" aria-pressed={profileView===key} title={key==='visits'?(english?'Postcards':'Bưu thiếp'):t(name)} aria-label={key==='visits'?(english?'Postcards · Shared check-ins':'Bưu thiếp · Check-in đã chia sẻ'):t(name)}
              onClick={()=>{if(profileView!==key)setParams({view:key},{replace:true,preventScrollReset:true})}}>
              <Icon size={18} aria-hidden/><span>{key==='visits'?(english?'Postcards':'Bưu thiếp'):t(name)}</span>
              <i aria-hidden="true" className="tm-selection"/>
            </button>)}
          <button type="button" aria-pressed={guideSection} aria-label={t('Cẩm nang')} title={t('Cẩm nang')} onClick={()=>{if(!guideSection)setSelected('Cẩm nang')}}>
            <BookOpen size={18} aria-hidden/><span>{t('Cẩm nang')}</span><i aria-hidden="true" className="tm-selection"/></button>
        </div>}
        {publicSection && chosen && !(guideSection && published.has(chosen.id)) && <Link className="tm-profile-feature" state={{fromProfile:true}} to={`/guides/${chosen.id}?version=${chosen.version}`}>
          {chosen.cover && <img className="tm-pinned-cover" src={chosen.cover} alt=""/>}
          <span>
            <small><Pin size={14}/>{t("Đã ghim")}</small>
            <strong>{chosen.title}</strong>
            <small>{chosen.destination} · {chosen.itinerary.length} {t("ngày", chosen.itinerary.length)}</small>
            {(chosen.tips || chosen.summary) && <span>{chosen.tips || chosen.summary}</span>}
          </span>
          <ChevronRight size={19}/>
        </Link>}
        {tab!=='Bài viết' && tab!=='Cẩm nang' && !(tab==='Bản đồ dấu chân' && isSelf && self.data?.profileMap) && <div className="tm-private-title"><LockKeyhole size={16}/>{t(tab==='Bản đồ dấu chân'?'Bản đồ riêng':tab)}</div>}
        {openingPending && <Message loading />}
        {tab === 'Bài viết' && !openingPending && !guideSection && <>
          <Message error={posts.error} loading={posts.loading || pages.searching} retry={posts.refresh} />
          {format==='visits' && (!hidden || ownVisits) &&
            <WhileLoading fallback={<Message loading/>}>
              <PostcardShelf handle={current.handle} key={current.handle+':'+(isSelf?'owner':publicOnly?'preview':'guest')} postsMore={!!posts.cursor} theme={display.data?.passportTheme} owner={isSelf} preview={publicOnly} privateMap={isSelf && !!self.data?.profileMap} posts={arranged} places={shownPlaces}/>
            </WhileLoading>}
          {format==='visits' && !places.data && <Message error={places.error} loading={places.loading} retry={places.refresh}/>}
          {firstVisit && posts.data && !posts.error && !posts.loading && !pages.denied && !posts.cursor && !arranged.length && <div className="tm-profile-start tm-first-visit">
            <Link className="tm-text-button" to="/community?create=post&pick=place" state={{quickCreate:true}}>{t('Viết bài check-in')}</Link>
            <button type="button" className="tm-text-button" onClick={()=>setSelected('Bản đồ dấu chân')}>{t('Bản đồ riêng')}</button>
          </div>}
          {format!=='visits' && !firstVisit && posts.data && !posts.loading && !posts.error && !pages.denied && !posts.cursor && !stories.length && (isSelf || !requested) && (isSelf
            ? <div className="tm-profile-start">
              {format==='photos'?<><Grid3X3 size={24} aria-hidden/><h3>{english?'Your first photo':'Bức ảnh đầu tiên'}</h3>
                <Link className="tm-button tm-primary" to="/community?create=post&pick=photo" state={{quickCreate:true}}>{english?'Choose a photo':'Chọn ảnh'}</Link></>:<>
              <PenLine size={24} aria-hidden="true" />
              <h3>{t("Nơi nào khiến bạn muốn quay lại?")}</h3>
              <p className="tm-muted">{t("Bạn có thể viết vài dòng mà không cần thêm ảnh.")}</p>
              <Link className="tm-button tm-primary" to="/community?create=post" state={{quickCreate:true}}>{t("Viết bài đầu tiên")}</Link></>}
            </div> : <div className="tm-profile-start"><p>{t("Chưa có bài viết để xem.")}</p>
              {guides.items.length>0 && <button className="tm-text-button" onClick={()=>setSelected('Cẩm nang')}>{t("Đọc cẩm nang")}</button>}
            </div>)}
          {format!=='visits' && !firstVisit && posts.data && !posts.error && !pages.denied && !posts.cursor && !arranged.length && (stories.length>0 || (!isSelf && requested)) && <div className="tm-profile-start tm-profile-gap">
            {format==='photos'?<Grid3X3 aria-hidden size={25} strokeWidth={1.5}/>:<AlignLeft aria-hidden size={25} strokeWidth={1.5}/>}
            <p>{t(format==='photos'?'Chưa có bài ảnh.':'Chưa có bài chữ.')}</p>
            <div>
              {alternateView ? <button type="button" onClick={()=>setParams({view:alternateView},{replace:true,preventScrollReset:true})}>
                {alternateView==='photos'?t('Xem ảnh'):(english?'View text posts':'Xem bài chữ')}<ChevronRight size={16} aria-hidden/>
              </button> : (guides.items.length>0 || available.some(p=>p.kind==='trip')) &&
                <button type="button" onClick={()=>setSelected('Cẩm nang')}>{t('Đọc cẩm nang')}<ChevronRight size={16} aria-hidden/></button>}
              {isSelf && <Link to={format==='photos'?'/community?create=post&pick=photo':'/community?create=post'} state={{quickCreate:true}} className="tm-inline-action">
                {format==='photos'?<><Grid3X3 size={16} aria-hidden/>{english?'Choose a photo':'Chọn ảnh'}</>:<><PenLine size={16} aria-hidden/>{t('Viết bài chữ')}</>}
              </Link>}
            </div>
          </div>}
          {!pages.denied && arranged.length>0 && (format==='visits' ?
            <><Message error={places.error} retry={places.refresh}/>
              <SharedVisits posts={arranged} places={shownPlaces} render={renderPost} more={!!posts.cursor}
                openPrivate={isSelf?()=>setSelected('Bản đồ dấu chân'):undefined}/></> :
            <div className="tm-profile-grid" data-content={format}>{arranged.map(post=>renderPost(post))}</div>)}
          <Message error={posts.more.error} retry={pages.retry} />
          <More cursor={pages.searching || pages.denied ? null : posts.cursor} pending={posts.more.pending} onMore={() => void posts.more.run(undefined)} />
        </>}
        {guideSection && <>
          {isSelf && guides.data && (guides.items.length>0 || guides.cursor || arranged.length>0 || posts.cursor) &&
            <Link className="tm-inline-action" onClick={rememberWriting} to="/guides/new" state={{writerFrom:'profile'}}>{t("Viết cẩm nang")}</Link>}
          <Message error={guides.error} loading={guides.loading} retry={guides.refresh} />
          {guides.data && !guides.cursor && !guides.items.length && posts.data && !posts.cursor && !arranged.length && (isSelf
            ? <div className="tm-profile-start">
              <BookOpen size={28} aria-hidden="true" />
              <h3>{t("Nếu chỉ có một ngày, bạn sẽ dẫn bạn bè đi đâu?")}</h3>
              <Link className="tm-button tm-primary" onClick={rememberWriting} to="/guides/new" state={{writerFrom:'profile'}}>{t("Viết cẩm nang")}</Link>
            </div> : <div className="tm-profile-start"><p>{t("Chưa có cẩm nang công khai.")}</p></div>)}
          <Message error={pin.error ?? featured.error} retry={featured.error ? featured.refresh : undefined}/>
          {guides.items.length>0 && <h3 className="tm-profile-subheading">{t("Cẩm nang đã xuất bản")}</h3>}
          {guides.items.map(guide => <article className="tm-authored-guide" key={guide.id}>
            <GuideTile guide={guide} />
            {!pages.denied && !posts.error && arranged.filter(p=>p.trip?.id===guide.id).map(p=><Link className="tm-guide-note-link" key={p.id} data-feed-id={p.id}
              {...postLink(navigate,location,p.id,undefined,p.visibility!=='public')}>
              <span>{p.body.trim() || t('Bài chia sẻ')}</span><small>{elapsed(p.createdAt)}</small><ChevronRight size={15}/>
            </Link>)}
            {isSelf && guide.visibility==='public' && <button className="tm-inline-action" type="button"
              disabled={pin.pending || !featured.data} onClick={async ()=>{
                if(await pin.run(chosen?.id===guide.id ? null : guide.id)) featured.refresh();
              }}><Pin size={15}/>{chosen?.id===guide.id ? t("Bỏ ghim") : t("Ghim lên hồ sơ")}</button>}
          </article>)}
          <Message error={guides.more.error}/>
          <More cursor={guides.cursor} pending={guides.more.pending} onMore={() => void guides.more.run(undefined)} />
          <Message error={posts.error} loading={posts.loading || pages.searching} retry={posts.refresh}/>
          {!pages.denied && shares.length>0 && <>
            <h3 className="tm-profile-subheading">{t('Bài chia sẻ cẩm nang')}</h3>
            <div className="tm-profile-grid" data-content="guides">{shares.map(post=>renderPost(post))}</div>
          </>}
          <Message error={posts.more.error} retry={pages.retry}/>
          {!pages.searching && !pages.denied && posts.cursor && <button type="button" className="tm-text-button"
            disabled={posts.more.pending} onClick={pages.next}>{t('Xem thêm bài chia sẻ')}</button>}
        </>}
        {isSelf && tab==='Riêng tư' && <>
          <Message error={personal.error} loading={personal.loading || pages.searching} retry={personal.refresh}/>
          {personal.data && !personal.cursor && !personalPosts.length && <Empty>{t("Chưa có bài riêng tư. Khi viết bài, chọn “Chỉ mình tôi” để lưu ở đây.")}</Empty>}
          {!pages.denied && personalPosts.length>0 && <div className="tm-profile-grid">
            {personalPosts.map(post=><ProfileStory key={post.id} post={post} places={shownPlaces}/>)}
          </div>}
          <Message error={personal.more.error} retry={pages.retry}/>
          <More cursor={pages.searching || pages.denied ? null : personal.cursor} pending={personal.more.pending} onMore={()=>void personal.more.run(undefined)}/>
        </>}
        {(tab === 'Kỷ niệm' || tab === 'Bản đồ dấu chân') &&
          (isSelf && self.data?.profileMap && tab==='Bản đồ dấu chân' ? <ProfileMap/> : isSelf ? <MemoryAlbum footprint={tab === 'Bản đồ dấu chân'} showMap={() => setSelected('Bản đồ dấu chân')} /> : <Empty>{t("Chưa có")} {t(tab).toLowerCase()} {t("công khai.")}</Empty>)}
        {editing && isSelf && <EditTravelProfile canChooseHandle={!!self.data?.canChooseHandle} profile={current} close={() => setEditing(false)} saved={next => {
          setEditing(false); self.refresh();
          if (handle && next !== handle) navigate('/profile', { replace: true });
          else if (handle) other.refresh();
        }} />}
      </>}
    </div>
  </section>;
}

function revealCover(button:HTMLElement){
  const list=button.parentElement;
  if(!list)return;
  const frame=list.getBoundingClientRect(),tile=button.getBoundingClientRect();
  // Keep the focus ring and selection tick visible, without moving the
  // enclosing sheet or disturbing a pointer press before its click.
  if(tile.left<frame.left+6 || tile.right>frame.right-6){
    list.scrollTo({left:list.scrollLeft+tile.left-frame.left+(tile.width-frame.width)/2,behavior:'instant'});
  }
}

function ProfileCoverChoice({place, label, selected, choose}:{
  place:CatalogPlace;label:string;selected:boolean;choose:()=>void;
}){
  const t=useTranslate();
  const [failure,failed]=useState(false);
  const [attempt,retry]=useState(0);
  return <button type="button" aria-label={(failure?t('Tải lại')+' · ':'')+label} aria-pressed={selected}
    onFocus={event=>{if(event.currentTarget.matches(':focus-visible'))revealCover(event.currentTarget)}}
    onClick={event=>{
      revealCover(event.currentTarget);
      if(!failure){choose();return;}
      retry(attempt+1);failed(false);
    }}>
    {!failure && <img key={attempt} src={place.photo} loading="lazy" onError={()=>failed(true)} alt=""/>}
    {selected && <Check className="tm-cover-tick" size={21} aria-hidden="true"/>}
    <span>{failure ? t('Tải lại') : place.destination}<small>{place.name}</small></span>
  </button>;
}

function EditTravelProfile({ profile, canChooseHandle, close, saved }: { profile: Profile; canChooseHandle: boolean; close: () => void; saved: (handle: string) => void }) {
  const t = useTranslate();
  const covers = useCatalog<CatalogPlace>();
  const [coverId,setCover] = useState(profile.coverId ?? '');
  const labels=new Map<string,number>();
  const selectedCover=covers.data?.items.find(place=>place.id===coverId);
  const coverList=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const list=coverList.current;
    if(!list || !covers.data)return;
    const observer=new ResizeObserver(()=>{
      const active=list.querySelector<HTMLElement>('button:focus-visible') ?? list.querySelector<HTMLElement>('button[aria-pressed=true]');
      if(active)revealCover(active);
    });
    observer.observe(list);
    return ()=>observer.disconnect();
  },[covers.data]);
  const [tastes, setTastes] = useState(profile.tastes);
  const write = useMutation(async (form: FormData) => api<Profile>('/v1/account/onboarding', {
    method: 'POST', body: { handle: form.get('handle') ?? profile.handle, displayName: form.get('displayName'), bio: form.get('bio'), coverId: coverId || null, tastes },
  }));
  return <Modal title={t("Chỉnh sửa hồ sơ du lịch")} close={close} sheet>
    <form className="tm-form tm-edit-travel" onSubmit={async event => { event.preventDefault(); const result = await write.run(new FormData(event.currentTarget)); if (result) saved(result.handle); }}>
      <fieldset><legend>{t("Ảnh bìa")}</legend>
        <Message error={covers.error} loading={covers.loading} retry={covers.refresh}/>
        <div ref={coverList} className="tm-cover-picker">
          {covers.data?.items.map(place=>{
            const name=place.destination+' · '+place.name;
            const index=(labels.get(name)??0)+1;
            labels.set(name,index);
            return <ProfileCoverChoice key={place.id} place={place}
              label={index===1?name:name+' · '+index} selected={coverId===place.id}
              choose={()=>setCover(coverId===place.id?'':place.id)}/>;
          })}
        </div>
        {selectedCover && <div className="tm-cover-summary">
          <small role="status">{t('Đã chọn')} · {selectedCover.name}</small>
          <button type="button" className="tm-inline-action" onClick={()=>setCover('')}>{t('Bỏ chọn')}</button>
        </div>}
      </fieldset>
      <label>{t("Tên hiển thị")}<input name="displayName" defaultValue={profile.displayName} required maxLength={80} /></label>
      <label>{t("Giới thiệu")}<textarea rows={2} maxLength={160} name="bio" defaultValue={profile.bio} placeholder={t("Mê đi tàu, thích ngắm biển lúc bình minh…")}/></label>
      {canChooseHandle && <label>{t("Tên người dùng")}
        <input name="handle" defaultValue={profile.handle} autoCapitalize="off" required minLength={3} maxLength={30}
          pattern="[A-Za-z0-9][A-Za-z0-9_\-]{1,28}[A-Za-z0-9]" />
        <small className="tm-muted">{t("Bạn có thể đổi tên tự động một lần. Dùng 3–30 chữ cái không dấu, chữ số, dấu gạch dưới hoặc gạch ngang.")}</small>
      </label>}
      <fieldset className="tm-stack">
        <legend>{t("Gu du lịch")}</legend>
        <p className="tm-muted">{t("Chọn tối đa 5 sở thích.")}</p>
        <div className="tm-actions">{travelTastes.map(taste => <button type="button" className="tm-chip" key={taste}
          aria-pressed={tastes.includes(taste)} disabled={tastes.length === 5 && !tastes.includes(taste)}
          onClick={() => setTastes(tastes.includes(taste) ? tastes.filter(item => item !== taste) : [...tastes, taste])}>
          {t(taste)}
        </button>)}</div>
      </fieldset>
      <Message error={write.error} />
      <button className="tm-button tm-primary" disabled={write.pending}>{t("Lưu hồ sơ")}</button>
    </form>
  </Modal>;
}

function ProfileShare({handle}:{handle:string}){
  const t=useTranslate();
  const [show,setShow]=useState(false);
  const url=new URL('/u/'+handle,window.location.origin).href;
  return <>
    <button className="tm-icon-button" type="button" aria-label={t("Chia sẻ hồ sơ")} onClick={async()=>{
      if(navigator.share){
        try{await navigator.share({url});return;}
        catch(error){if(error instanceof Error && error.name==='AbortError')return;}
      }
      setShow(true);
    }}><Share2 size={19}/></button>
    {show && <Modal title={t("Chia sẻ hồ sơ")} close={()=>setShow(false)}>
      <label className="tm-form">{t("Liên kết")}<input readOnly value={url} onFocus={e=>e.currentTarget.select()}/></label>
    </Modal>}
  </>;
}
