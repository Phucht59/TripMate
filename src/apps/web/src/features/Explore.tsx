import {OfferPlace} from './PlaceOffers';
import { useFeedVisibilitySignal } from '@/lib/feedVisibility';
import { announceGuideWithdrawal, useGuideRecheck } from '@/lib/guideAccess';
import { TravelMap, useSideMap } from './TravelMap';
import type { ReviewDraft } from '@/state/reviewRecovery';
import { useDisconnected, usePageVisibility } from '@/lib/pageVisibility';
import { ShareDiscovery } from './ShareDiscovery';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { useTranslate } from '@/lib/language';
import { DestinationMatches } from '@/components/tripmate/DestinationMatches';
import { pendingCopies } from '@/lib/copyIntent';
import { GuideCopyDialog } from '@/components/tripmate/GuideCopyDialog';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowLeft, Map as MapIcon, SlidersHorizontal, Clock3, MapPin, Plus, Search, Star, Ticket } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { z } from 'zod';
import { visitLengths, type guideDetail, type placeReview, type ownReview } from '@tripmate/api-contract/social';
import { ConfirmRemoval, Empty, Message } from '@/components/tripmate/Controls';
import { GuideArticle } from './GuideArticle';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { TripMateError, useCatalog, api, endpoint, useMutation, usePaged, readFeedPage, useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { PostCard, type Post } from './PostCard';
import { mapPin, parseIdeaLink, type MapPinDraft } from './ideaLink';
import { MapImport } from './MapImport';
import { AddPlaceToTrip } from './AddPlaceToTrip';

type Guide = z.infer<typeof guideDetail>;
type Review = z.infer<typeof placeReview>;

function useVisitLabels() {
  const t = useTranslate();
  return {
    under30m: t('Dưới 30 phút'), '30mTo1h': t('30 phút – 1 giờ'),
    '1to2h': t('1–2 giờ'), '2to4h': t('2–4 giờ'), over4h: t('Trên 4 giờ'),
  };
}
type Place = CatalogPlace & {
  placeOffers?:true;
  notes?: {subject:string; text:string; source:string; checkedAt:string}[];
  sameArea?: Pick<CatalogPlace,'id'|'name'>[];
  photoCredit: { title: string; url: string; license: string; author: string };
  hours: string | null; admission: string | null; checkedAt: string | null; visitorSource?: string; coordinates: [number, number] | null; coordinatesSource?: string;
};
import { DiscoveryGrid } from './DiscoveryGrid';
import { matchesSearch, searchText } from '@tripmate/api-contract/search';
function revealFilter(row: HTMLElement, item: Element | null) {
  if (!item || row.scrollWidth <= row.clientWidth) return;
  const bounds = row.getBoundingClientRect();
  const chip = item.getBoundingClientRect();
  if (chip.left < bounds.left) row.scrollLeft += chip.left - bounds.left;
  else if (chip.right > bounds.right) row.scrollLeft += chip.right - bounds.right;
}

const filters = ['Tất cả', 'Cẩm nang', 'Địa điểm', 'Bài viết', 'Ẩm thực', 'Thiên nhiên', 'Cà phê & Chill', 'Đi tự túc', 'Tiết kiệm', 'Văn hóa', 'Lưu trú', 'Săn mây'];
const interests: Record<string, RegExp> = {
  'Ẩm thực': /ẩm thực|quán ăn|món ăn|ăn uống/iu, 'Cà phê & Chill': /cà phê|cafe|café/iu,
  'Đi tự túc': /tự túc|đi bộ/iu, 'Tiết kiệm': /tiết kiệm|miễn phí/iu, 'Lưu trú': /lưu trú|khách sạn|homestay/iu, 'Săn mây': /săn mây/iu,
  'Thiên nhiên': /thiên nhiên|săn mây/iu, 'Văn hóa': /văn hóa/iu,
};
const regions = ['Miền Bắc', 'Miền Trung', 'Miền Nam', 'Quốc tế'];

export function PlaceTile({ place, focusPin, active }: { place: CatalogPlace; focusPin?:(id:string)=>void;active?:boolean }) {
  const t = useTranslate();
  const [failed, setFailed] = useState('');
  const tile=<Link className="tm-place-card" to={`/places/${place.id}`}>
    {place.photo && failed !== place.photo ? <img src={place.photo} alt="" loading="lazy" onError={() => setFailed(place.photo)} /> : <span className="tm-place-placeholder" aria-hidden="true"><MapPin size={28} /></span>}
    <div data-photo-caption><strong>{place.name}</strong><span>{place.destination} · {t(place.category)}</span></div>
  </Link>;
  return focusPin && hasCoordinates(place.coordinates) ? <div className="tm-atlas-row">
    {tile}
    <button type="button" title={t("Xem trên bản đồ")} aria-label={t("Xem trên bản đồ")+' · '+place.name} aria-pressed={active}
      onClick={()=>focusPin(place.id)}><MapPin size={18}/></button>
  </div> : tile;
}

export function GuideTile({ guide, featured = false, placeKey }: { guide: Guide; featured?: boolean; placeKey?: string }) {
  const t = useTranslate();
  const [copy, setCopy] = useState(false);
  const user = useSession(state => state.verified ? state.user : null);
  const [denied, setDenied] = useState<Guide>();
  if (denied === guide) return <Empty>{t("Lịch trình này hiện không khả dụng.")}</Empty>;
  if (featured && guide.cover) return <article className="tm-guide-card tm-card tm-guide-featured">
    <img src={guide.cover} alt="" fetchPriority="high" />
    <div data-photo-caption>
      <p className="tm-photo-eyebrow">{t("Cẩm nang nổi bật")}{guide.travelMonth && ' · ' + t('Đi tháng') + ' ' + guide.travelMonth.slice(5) + '/' + guide.travelMonth.slice(0, 4)}</p>
      <h3>{guide.title}</h3>
      <div className="tm-guide-facts-line">
        <GuideFacts compact costRange={guide.costRange} />
        <p className="tm-guide-byline">{guide.itinerary.length} {t("ngày", guide.itinerary.length)} · @{guide.author.handle}</p>
      </div>
      <div className="tm-actions">
        {user ? <button type="button" className="tm-button tm-primary" onClick={() => setCopy(true)}>{t("Tạo chuyến riêng")}</button>
          : <Link className="tm-button tm-primary" to="/auth" state={{ returnTo: '/guides/' + guide.id }}>{t("Tạo chuyến riêng")}</Link>}
        <Link className="tm-button tm-photo-action" to={'/guides/' + guide.id}>{t("Xem cẩm nang")}</Link>
      </div>
    </div>
    {copy && <GuideCopyDialog guide={guide} onUnavailable={() => { setDenied(guide); setCopy(false); }} close={() => setCopy(false)} />}
  </article>;
  return <Link state={placeKey ? { placeKey } : undefined} className={`tm-guide-card tm-card ${featured && guide.cover ? 'tm-guide-featured' : ''}`} to={`/guides/${guide.id}`}>
    {guide.cover && <img src={guide.cover} alt="" loading="lazy" />}
    <div>
      <p className="tm-muted">{guide.destination} · {guide.itinerary.length} {t("ngày", guide.itinerary.length)}</p>
      <h3>{guide.title}</h3>
      <GuideFacts travelMonth={guide.travelMonth} costRange={guide.costRange} />
      <p className="tm-clamped">{guide.summary}</p>
      <span className="tm-muted">@{guide.author.handle}</span>
    </div>
  </Link>;
}

// Interests are applied to the returned page. Look ahead once before
// requiring a manual request, even when the server has many more pages.
function useInterestPage<T>(page: ReturnType<typeof usePaged<T>>, needed: boolean) {
  const { cursor, depth, loading, error, more } = page;
  useEffect(() => {
    if (needed && cursor && depth === 0 && !loading && !error && !more.pending && !more.error) {
      void more.run(undefined);
    }
  }, [needed, cursor, depth, loading, error, more]);
}

// Keep a pagination failure next to the last result. Retrying the first
// request would discard earlier pages and move the reader back to the top.
export function MoreResults<T>({ page, run, label }: { label?: string; page: ReturnType<typeof usePaged<T>>; run?: () => void }) {
  const t = useTranslate();
  const next = run ?? (() => void page.more.run(undefined));
  if (!page.cursor) return null;
  const { error, pending } = page.more;
  if (error instanceof TripMateError && error.status === 401) return <Message error={error} />;
  return <div className="tm-result-next">
    {error && <span role="alert">{error instanceof TripMateError && error.status === 503
      ? t("Chưa tải thêm được kết quả.") : t(error.message)}</span>}
    <button type="button" className="tm-inline-action" aria-disabled={pending}
      onClick={() => { if (!pending) next(); }}>
      {pending ? t("Đang tải…") : error ? t("Thử lại") : label ?? t("Tải thêm")}
    </button>
  </div>;
}

// A post may move while the tab is hidden. Save only its ID and geometry.
// Always resolve it against the newly authorized cards, never the old DOM.
function postAnchor() {
  const row = Array.from(document.querySelectorAll<HTMLElement>('.tm-discovery-content [data-feed-id], .tm-place-post-grid [data-feed-id]'))
    .find(item => item.getBoundingClientRect().bottom > 120 && item.getBoundingClientRect().top < innerHeight);
  return row && { id: row.dataset.feedId, top: row.getBoundingClientRect().top };
}

function returnToResults(top: number, anchor?: ReturnType<typeof postAnchor>) {
  const row = anchor && Array.from(document.querySelectorAll<HTMLElement>('[data-feed-id]'))
    .find(item => item.dataset.feedId === anchor.id);
  if (row && anchor) window.scrollBy(0, row.getBoundingClientRect().top - anchor.top);
  else window.scrollTo(0, top);
}

export function ExplorePage() {
  const t = useTranslate();
  const draft = useWorkspace(state => state.explore);
  const set = useWorkspace(state => state.update);
  const restore = useRef(draft.scrollTop);
  const anchor = useRef<ReturnType<typeof postAnchor>>(undefined);
  const [hidden, setHidden] = useState(() => globalThis.document?.hidden ?? false);
  const savedLeft = useRef(draft.placesLeft);
  const [expanded, setExpanded] = useState(false);
  const filtersRow = useRef<HTMLDivElement>(null);
  const areas = useResource<{items: Pick<CatalogPlace, 'destination'|'region'>[]}>(expanded ? '/v1/place-areas' : null);
  const { state } = useLocation();
  const filter = draft.filter || filters[0];
  const interest = interests[draft.interest];
  const budget = filter==='Cẩm nang' ? draft.guideBudget : 0;
  const activeFilter = !!(draft.destination || interest || budget || filter!=='Tất cả');
  const [query, setQuery] = useState(draft.query.trim());
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(draft.query.trim()), 240);
    return () => window.clearTimeout(timer);
  }, [draft.query]);
  const depthKey = JSON.stringify([filter, draft.interest, budget, query, draft.destination]);
  const [depth, setDepth] = useState(() => {
    const previous = useWorkspace.getState().exploreDepth;
    return previous.key === depthKey ? previous : null;
  });
  // Wait for the debounced query to change before dropping the old page depth.
  if (depth && depth.key !== depthKey) setDepth(null);
  const criteria = { query, destination: draft.destination };
  const showPosts = filter === 'Bài viết' || filter === 'Tất cả';
  const result = usePaged<CatalogPlace>(filter === 'Cẩm nang' || filter === 'Bài viết' ? null : endpoint('/v1/places', criteria), false, depth?.places);
  const guides = usePaged<Guide>(hidden || filter === 'Địa điểm' || filter === 'Bài viết' ? null : endpoint('/v1/guides', criteria), false, depth?.guides);
  const posts = usePaged<Post>(!hidden && showPosts ? '/v1/community?mode=for-you' : null, false, depth?.posts, readFeedPage<Post>);
  useFeedVisibilitySignal(!hidden && showPosts,()=>{posts.discard();posts.refresh();});
  usePageVisibility(background => {
    setHidden(background);
    if (!background) return;
    if (!restore.current && window.scrollY > 0) {
      restore.current = window.scrollY;
      anchor.current = postAnchor();
    }
    setDepth({
      key: depthKey, places: depth?.places ?? 0,
      guides: guides.data ? guides.depth : depth?.guides ?? 0,
      posts: posts.data ? posts.depth : depth?.posts ?? 0,
    });
  });
  useLayoutEffect(() => {
    if (hidden || result.loading || guides.loading || posts.loading || result.error || guides.error || posts.error) return;
    set('exploreDepth', { key: depthKey, places: result.depth, guides: guides.depth, posts: posts.depth });
  }, [hidden, depthKey, result.depth, guides.depth, posts.depth, result.loading, guides.loading, posts.loading, result.error, guides.error, posts.error, set]);
  const searching = Boolean(query || draft.destination || interest || budget);
  const settling = draft.query.trim() !== query;
  const matchingGuides = guides.items.filter(guide => {
    const upper = guide.costRange?.max ?? Infinity;
    return (!budget || upper<=budget) && (!interest ||
      interest.test([guide.title, guide.summary, guide.tips].join(' ')) ||
      (draft.interest==='Tiết kiệm' && upper<=2_000_000));
  });
  const showGuides = filter === 'Tất cả' || filter === 'Cẩm nang';
  // Older servers do not project place labels on the feed. Keep the catalog fallback
  // only for those responses, so a search never crawls every page on upgraded servers.
  const legacy = Boolean((query || draft.destination) && posts.items.some(item => item.placeIds.length && !item.placeHints));
  const places = useCatalog<CatalogPlace>(legacy || (expanded && !!areas.error));
  const destinations = areas.data?.items ?? places.data?.items ?? [];
  const destinationPresent = regions.includes(draft.destination) ||
    destinations.some(place => place.destination === draft.destination);
  const changeFilter = (value: Partial<typeof draft>) => {
    restore.current = 0;
    anchor.current = undefined;
    savedLeft.current = 0;
    setListTop(0);
    setZoom(0);
    set('explore', { ...useWorkspace.getState().explore, placesLeft: 0, scrollTop: 0, ...value });
  };
  const wide=useSideMap();
  const signedIn = useSession(session=>session.verified && !!session.user);
  const entry = useLocation().key;
  const position = useWorkspace.getState().explorePin;
  const [mapOpen,setMapOpen]=useState(position?.entry===entry && position.open);
  const [pin, setPin]=useState(position?.entry===entry ? position.id : undefined);
  // A detail page can unmount the atlas. The grid position is distinct
  // from the current map scroll and belongs to this history entry.
  const [listTop,setListTop] = useState(position?.entry===entry && position.open ? position.listTop : 0);
  const [zoom,setZoom] = useState(position?.entry===entry && position.open ? position.zoom : 0);
  const navigate=useNavigate();
  const generation=useSession(state=>state.generation);
  const [importing,previewPin]=useState<{generation:number;pin:MapPinDraft|null}>();
  const pasted=importing?.generation===generation ? importing.pin : undefined;
  const allowPins=signedIn && import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation' && import.meta.env.VITE_TRIPMATE_MAP_LINKS!=='off';
  function interceptLink(value:string){
    if(!/^(?:[a-z][a-z0-9+.-]*:\/\/|(?:www\.|maps\.|heytripmate\.me\/))/i.test(value.trim()))return false;
    const target=parseIdeaLink(value,location.origin);
    if(target)navigate((target.kind==='place'?'/places/':'/posts/')+target.id,{state:{fromExplore:true}});
    else previewPin({generation,pin:allowPins ? mapPin(value):null});
    return true;
  }
  const [planningPin,planPin] = useState<CatalogPlace>();
  const matches = result.items.filter(place => !interest || interest.test(place.name + ' ' + place.category) ||
    (draft.interest==='Ẩm thực' && place.category==='Ăn sáng'));
  useInterestPage(result, Boolean(interest && !settling && !matches.length));
  useInterestPage(guides, Boolean((interest || budget) && !settling && !matchingGuides.length));
  const catalog = new Map((places.data?.items ?? result.items).map(place => [place.id, place]));
  const term = searchText(query);
  const matchingPosts = posts.items.filter(item => {
    const tagged = item.placeHints ?? item.placeIds.map(id => catalog.get(id));
    const text = [item.body, item.location, item.trip?.destination, item.author.displayName, item.author.handle,
      ...tagged.flatMap(place => place ? [place.name, place.destination, place.region,
        place.name+' '+place.destination, ...place.aliases ?? []] : [])];
    return (!interest || interest.test([item.body,item.location,item.trip?.title].join(' ')) ||
      (draft.interest==='Tiết kiệm' && (item.trip?.costRange?.max ?? Infinity)<=2_000_000)) &&
      (!term || matchesSearch(term,...text)) &&
      (!draft.destination || item.trip?.destination === draft.destination || item.location === draft.destination ||
        tagged.some(place => place?.destination === draft.destination || place?.region === draft.destination));
  });
  // Empty pages are possible even in the middle of the feed after visibility checks.
  // Follow cursors automatically, but bound reads for very broad or fruitless searches.
  const scan = useRef({ key: '', seen: new Set<string>() });
  const scanKey = JSON.stringify([term, draft.destination, draft.interest, showPosts]);
  const [paused, setPaused] = useState('');
  const canScan = showPosts && searching && !settling && !places.loading && !places.error &&
    !posts.more.error && !matchingPosts.length && Boolean(posts.cursor);
  useEffect(() => {
    if (scan.current.key !== scanKey || !posts.data) {
      scan.current = { key: scanKey, seen: new Set() };
      setPaused('');
    }
    if (!canScan || !posts.cursor || posts.more.pending || paused === scanKey) return;
    const seen = scan.current.seen;
    if (seen.size >= 4 || seen.has(posts.cursor)) {
      setPaused(scanKey);
      return;
    }
    seen.add(posts.cursor);
    void posts.more.run(undefined);
  }, [scanKey, canScan, paused, posts.cursor, posts.more, posts.data]);
  const scanning = canScan && paused !== scanKey;
  // A guide or post title isn't a new destination. Keep a way to remove
  // an interest on empty place results without turning the title into a stop.
  const noStories = !matchingGuides.length && !matchingPosts.length && !guides.loading && !posts.loading && !scanning;
  const offerManual = filter === 'Địa điểm' || noStories;
  useLayoutEffect(() => {
    if (!hidden && !places.loading && !result.loading && !guides.loading && !posts.loading && !result.error && !guides.error && !posts.error && restore.current > 0) {
      returnToResults(restore.current, anchor.current);
      anchor.current = undefined;
      restore.current = 0;
    }
  }, [hidden, places.loading, result.loading, guides.loading, posts.loading, result.error, guides.error, posts.error]);
  useLayoutEffect(() => {
    const filters = filtersRow.current;
    if (filters) filters.scrollLeft = useWorkspace.getState().explore.filtersLeft;
    const remember = () => {
      if (document.hidden || restore.current) return;
      const state = useWorkspace.getState();
      state.update('explore', { ...state.explore, scrollTop: window.scrollY });
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => {
      window.removeEventListener('scroll', remember);
      const state = useWorkspace.getState();
      state.update('explore', { ...state.explore, filtersLeft: filters?.scrollLeft ?? 0, placesLeft: savedLeft.current });
    };
  }, []);

  useLayoutEffect(() => {
    const row = filtersRow.current;
    if (!row || expanded) return;
    const revealSelection = () => revealFilter(row, row.querySelector('[aria-pressed="true"]'));
    revealSelection();
    const observer = new ResizeObserver(revealSelection);
    observer.observe(row);
    for (const chip of row.children) observer.observe(chip);
    window.addEventListener('resize', revealSelection);
    return () => {
      window.removeEventListener('resize', revealSelection);
      observer.disconnect();
    };
  }, [expanded, filter]);

  const ranked=term ? [...matches].sort((a,b)=>Number(searchText(b.name)===term)-Number(searchText(a.name)===term)) : matches;
  const selectedPin=matches.find(place=>place.id===pin && hasCoordinates(place.coordinates))?.id ?? ranked.find(place=>hasCoordinates(place.coordinates))?.id;
  // Match the history entry, so Back from a save, detail or planner restores the same pin.
  useEffect(() => {
    if (!hidden && selectedPin && !settling) set('explorePin', {entry, id:selectedPin, open:mapOpen, listTop, zoom});
  }, [hidden, entry, selectedPin, mapOpen, settling, listTop, zoom, set]);
  const mapped=filter!=='Cẩm nang' && filter!=='Bài viết' && !!selectedPin;
  const closingAtlas = useRef(false);
  useLayoutEffect(()=>{
    if(mapOpen || !closingAtlas.current)return;
    closingAtlas.current=false;
    // The map and the grid can have different column widths. Let the
    // masonry ResizeObservers recompute row spans before final alignment.
    window.scrollTo({top:listTop,behavior:'instant'});
    let frame=requestAnimationFrame(()=>{
      frame=requestAnimationFrame(()=>window.scrollTo({top:listTop,behavior:'instant'}));
    });
    const cancel=()=>cancelAnimationFrame(frame);
    window.addEventListener('wheel',cancel,{once:true});
    window.addEventListener('touchstart',cancel,{once:true});
    return ()=>{
      cancel();
      window.removeEventListener('wheel',cancel);
      window.removeEventListener('touchstart',cancel);
    };
  },[mapOpen,listTop]);
  function toggleMap(open:boolean) {
    if(open && !mapOpen) setListTop(window.scrollY);
    closingAtlas.current=!open;
    if(!open) setZoom(0);
    setMapOpen(open);
    if(open)requestAnimationFrame(()=>window.scrollTo(0,0));
  }
  function focusPlace(id:string){
    setPin(id);
    toggleMap(true);
    requestAnimationFrame(()=>document.querySelector('.tm-discover-page .tm-atlas')?.scrollIntoView({block:'nearest'}));
  }
  return <section className="tm-screen tm-discover-page" data-atlas={mapped && mapOpen}>
    <header className="tm-page-header tm-explore-header"><h1>{t("Khám phá")}</h1>
      {filter!=='Bài viết' && filter!=='Cẩm nang' && <button disabled={!mapped} type="button" className="tm-atlas-toggle" aria-expanded={mapOpen} onClick={()=>toggleMap(!mapOpen)}>
        <MapIcon size={18}/>{t(mapOpen?'Ẩn bản đồ':'Xem bản đồ')}
      </button>}
      <button type="button" className="tm-filter-toggle" aria-expanded={expanded} aria-controls="explore-filters"
          aria-label={expanded ? t("Thu gọn bộ lọc") : t("Xem tất cả bộ lọc")} onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal size={18} aria-hidden="true"/>{wide && t("Bộ lọc")}
        </button>
      {state?.withdrawn && <p role="status">{t("Đã thu hồi hướng dẫn.")}</p>}
      <div className="tm-explore-search">
        <label className="tm-search-field"><Search size={20} aria-hidden="true" />
          <input type="search" spellCheck={false} aria-label={t("Tìm kiếm trên TripMate")} placeholder={allowPins && filter==='Tất cả' ? t('Tìm kiếm hoặc dán liên kết…') : filter === 'Bài viết' ? t("Tìm trong bài viết…") : filter === 'Cẩm nang' ? t("Tìm cẩm nang…") : filter === 'Tất cả' ? t("Tìm kiếm…") : t("Tìm địa điểm…")} maxLength={100}
            value={draft.query} onPaste={event=>{if(interceptLink(event.clipboardData.getData('text/plain')))event.preventDefault();}}
            onChange={event=>{if(!interceptLink(event.target.value)){previewPin(undefined);changeFilter({query:event.target.value});}}} />
        </label>
        {expanded && <select aria-label={t("Điểm đến")} value={draft.destination} onChange={event => changeFilter({ destination: event.target.value })}>
          <option value="">{t("Mọi điểm đến")}</option>
          {draft.destination && !destinationPresent && <option value={draft.destination}>{draft.destination}</option>}
          {regions.map(region => <optgroup key={region} label={t(region)}>
            <option value={region}>{t(region)}</option>
            {destinations.filter((place, i, all) => place.region === region && all.findIndex(p => p.region === region && p.destination === place.destination) === i).map(place =>
              <option key={place.destination} value={place.destination}>{place.destination}</option>)}
          </optgroup>)}
        </select>}
        {!expanded && draft.destination && <button className="tm-clear-area" type="button" onClick={()=>changeFilter({destination:''})}
          aria-label={t("Bỏ lọc")+' · '+draft.destination}>{t(draft.destination)} ×</button>}
      </div>
    </header>
    {mapped && mapOpen && <TravelMap places={ranked} selected={selectedPin} choose={setPin} zoomLevel={zoom} onZoom={setZoom}
      actions={signedIn && !hidden && selectedPin && <div className="tm-pin-actions">
        <SaveButton key={selectedPin} compact onMap kind="place" id={selectedPin}/>
        <button type="button" className="tm-icon-button tm-add-pin" aria-haspopup="dialog" aria-label={t("Thêm vào chuyến đi")} title={t("Thêm vào chuyến đi")}
          onClick={()=>{
            const point=ranked.find(item=>item.id===selectedPin);
            if (!point) return;
            planPin(point);
          }}><Plus size={19}/></button>
      </div>}/>}
    {pasted!==undefined && (allowPins ? <MapImport pin={pasted} close={()=>previewPin(undefined)}/> :
      <p role="alert">{t('Hãy tìm theo tên nơi hoặc dán liên kết bài viết, địa điểm TripMate.')}</p>)}
    {signedIn && planningPin && <AddPlaceToTrip place={planningPin} close={()=>planPin(undefined)}/>}
    <div className="tm-screen-body tm-discovery-content tm-stack">
      <div className="tm-filter-bar" data-expanded={expanded}>
        <div id="explore-filters" ref={filtersRow} className="tm-actions tm-explore-filters" role="group"
          onFocus={event => revealFilter(event.currentTarget, event.target)} aria-label={t("Loại nội dung và gu du lịch")}>
          {filters.map(name => <button type="button" key={name} className="tm-chip" aria-pressed={interests[name] ? draft.interest===name : filter===name}
            onClick={event => {
              if (filtersRow.current) revealFilter(filtersRow.current, event.currentTarget);
              setExpanded(false);
              changeFilter(interests[name] ? {interest:draft.interest===name?'':name} : {
                filter:name, guideBudget:name==='Cẩm nang' ? budget : 0,
              });
            }}>{t(name)}{interests[name] && name===draft.interest && ' ×'}</button>)}
        </div>
        {filter==='Cẩm nang' && <label className="tm-guide-budget">{t('Chi phí tối đa mỗi chuyến')}
          <select value={budget} onChange={event=>changeFilter({guideBudget:Number(event.target.value)})}>
            <option value="0">{t("Không giới hạn")}</option>
            {[1000000,2000000,5000000,10000000].map(limit=><option key={limit} value={limit}>{limit.toLocaleString('vi-VN')} ₫</option>)}
          </select>
          {!!budget && <small>{t('Chỉ hiện cẩm nang có khoảng chi nằm trong ngân sách.')}</small>}
        </label>}
        {activeFilter && <button className="tm-inline-action tm-reset-discovery" type="button"
          onClick={()=>{changeFilter({filter:'Tất cả',destination:'',interest:'',guideBudget:0});setExpanded(false)}}>
          {t('Xóa mọi bộ lọc')}
        </button>}
      </div>
      {settling || result.loading || guides.loading || posts.loading || (searching && places.loading)
        ? <div className="tm-discovery-wait" aria-label={t("Đang tải…")} role="status">{Array.from({length:10},(_,i)=><span key={i}/>)}</div>
        : <DiscoveryGrid places={ranked} guides={matchingGuides} posts={matchingPosts} pin={mapOpen ? selectedPin : undefined}
            focusPin={focusPlace} add={signedIn ? planPin : undefined} searching={searching} reloadPosts={posts.refresh}/>}
      {filter !== 'Cẩm nang' && filter !== 'Bài viết' && <section className="tm-stack">
        <Message error={result.error} retry={result.refresh} />
        {result.data && !settling && !matches.length && !result.cursor && <DestinationMatches query={interest ? '' : query} area={draft.destination} fallback={
          <div className="tm-manual-destination">
            {(interest || offerManual) && <p>{t("Chưa tìm thấy địa điểm phù hợp.")}</p>}
            {interest && <button type="button" className="tm-inline-action" onClick={()=>changeFilter({interest:''})}>{t('Bỏ lọc')} · {t(draft.interest)}</button>}
            {query && offerManual && <><Link className="tm-inline-action" state={{ fromExplore: true }} to={endpoint('/trips/new', { destination: query, manual: '1' })}>
              <Plus size={17} aria-hidden="true" /> <span>{t("Thêm điểm tự nhập")} “{query}”</span>
            </Link><small>{t("Chỉ dùng tên để tạo chuyến đi. Chưa có tọa độ để chỉ đường.")}</small></>}
          </div>
        }/>}
        <MoreResults page={result} label={t("Tìm thêm địa điểm")} />
      </section>}
      {showGuides && <section className="tm-stack">
        <Message error={guides.error} retry={guides.refresh} />
        {filter === 'Cẩm nang' && guides.data && !matchingGuides.length && !guides.cursor && !guides.error && <Empty>{t("Chưa có cẩm nang phù hợp.")}</Empty>}
        <MoreResults page={guides} label={t("Tìm thêm cẩm nang")} />
      </section>}
      {showPosts && <section className="tm-stack">
        <Message error={posts.error ?? places.error}
          retry={places.error ? places.refresh : posts.refresh} />
        {scanning && <p role="status" className="tm-muted">{t("Đang tìm trong các bài viết cũ hơn…")}</p>}
        {(filter === "Bài viết" || (posts.cursor && !matches.length && !matchingGuides.length)) && posts.data && !settling && !scanning && !places.loading && !places.error && !posts.more.error && !matchingPosts.length && <Empty>{posts.cursor ? t("Chưa có kết quả trong các bài đã tải.") : t("Chưa tìm thấy bài viết phù hợp.")}
          {!posts.cursor && searching && <button className="tm-button" onClick={() => changeFilter({ query: '', destination: '', filter: 'Bài viết',interest:'',guideBudget:0 })}>{t("Xem mọi bài viết")}</button>}
        </Empty>}
        {posts.cursor && searching && !scanning && matchingPosts.length>0 && <small>{t('Chỉ tìm trong các bài đã tải.')}</small>}
        {!scanning && !settling && <MoreResults page={posts} label={t('Tìm thêm bài viết')} run={() => {
          scan.current.seen.clear();
          setPaused('');
          void posts.more.run(undefined);
        }} />}
      </section>}
    </div>
  </section>;
}

export function PlacePage() {
  const { placeId } = useParams();
  const generation = useSession(state => state.generation);
  return placeId ? <PlaceDetail key={generation + ':' + placeId} placeId={placeId} /> : null;
}

function PlaceDetail({ placeId }: {placeId: string}) {
  const t = useTranslate();
  const { state, pathname, key } = useLocation();
  const navigate = useNavigate();
  const savedKey = useWorkspace(store => store.savedView.key);
  const fromSaved = !!savedKey && state?.savedKey === savedKey;
  const [view] = useState(() => {
    const previous = useWorkspace.getState().placeView;
    return previous.key === key ? previous : undefined;
  });
  const [notesOpen, setNotesOpen] = useState(view?.notesOpen ?? false);
  const [failedPhoto, setFailedPhoto] = useState('');
  const comesFromPost = state?.fromPostId as string | undefined;
  const place = useResource<Place>(`/v1/places/${placeId}`);
  const user = useSession(state => state.verified ? state.user : null);
  const [visit, setVisit] = useState(() => ({
    hidden: globalThis.document?.hidden ?? false, postDepth: view?.postDepth, guideDepth: view?.guideDepth, reviewDepth: view?.reviewDepth,
  }));
  const posts = usePaged<Post>(visit.hidden ? null : endpoint('/v1/community', { placeId }), false, visit.postDepth, readFeedPage<Post>);
  const guides = usePaged<Guide>(visit.hidden ? null : endpoint('/v1/guides', { placeId }), false, visit.guideDepth);
  const reviews = usePaged<Review>(visit.hidden ? null : `/v1/places/${placeId}/reviews`, false, visit.reviewDepth, readFeedPage<Review>);
  const tip = guides.items.find(item => item.tips?.trim()) ?? guides.items.find(item=>item.summary?.trim() && item.itinerary.some(day=>day.placeIds.includes(placeId)));
  const sample = reviews.items.find(item => item.text.trim());
  const duration = reviews.items.find(item => item.visitLength);
  const wide=useSideMap();
  const coords = place.data?.coordinates;
  const hasMap = hasCoordinates(coords);
  const [detailMap,showDetailMap]=useState(false);
  const own = (reviews.data as { ownReview?: z.infer<typeof ownReview> | null } | undefined)?.ownReview;
  const currentVersion = own?.updatedAt ?? null;
  const [tab, setTab] = useState(view?.tab ?? 'Bài viết');
  const restore = useRef(view?.scrollTop || undefined);
  const anchor = useRef<ReturnType<typeof postAnchor>>(undefined);
  usePageVisibility(hidden => {
    if (hidden && !restore.current && window.scrollY > 0) {
      restore.current = window.scrollY;
      anchor.current = postAnchor();
    }
    setVisit({
      hidden,
      postDepth: posts.data ? posts.depth : visit.postDepth,
      guideDepth: guides.data ? guides.depth : visit.guideDepth,
      reviewDepth: reviews.data ? reviews.depth : visit.reviewDepth,
    });
  });
  useLayoutEffect(() => {
    if (visit.hidden || !restore.current || !place.data || guides.loading || posts.loading || reviews.loading) return;
    const frame = requestAnimationFrame(() => {
      returnToResults(restore.current ?? 0, anchor.current);
      anchor.current = undefined;
      restore.current = undefined;
    });
    return () => cancelAnimationFrame(frame);
  }, [visit.hidden, place.data, guides.loading, posts.loading, reviews.loading]);
  const [adding, setAdding] = useState(false);
  const lengths = useVisitLabels();
  const draft = useWorkspace(state => state.reviewDrafts.get(placeId));
  const [discarded, setDiscarded] = useState<ReviewDraft>();
  function setDraft(next: ReviewDraft | undefined) {
    setDiscarded(undefined);
    useWorkspace.setState(state => {
      // A late save must not clear edits made after leaving and reopening this place.
      if (!next && state.reviewDrafts.get(placeId) !== draft) return state;
      const reviewDrafts = new Map(state.reviewDrafts);
      if (next) reviewDrafts.set(placeId, next);
      else reviewDrafts.delete(placeId);
      return { reviewDrafts };
    });
  }
  function discardDraft() {
    setDraft(undefined);
    setDiscarded(draft);
  }
  const [saved, setSaved] = useState(false);
  // Capture only navigation metadata. The returning page
  // must fetch all reviews, author visibility and posts again for this actor.
  const snapshot = useRef(view);
  useLayoutEffect(() => {
    snapshot.current = {
      key, tab, notesOpen, scrollTop: 0,
      guideDepth: guides.data ? guides.depth : visit.guideDepth ?? 0,
      postDepth: posts.data ? posts.depth : visit.postDepth ?? 0,
      reviewDepth: reviews.data ? reviews.depth : visit.reviewDepth ?? 0,
    };
  });
  useLayoutEffect(() => {
    const actor = useWorkspace.getState().actor;
    return () => {
      const workspace = useWorkspace.getState();
      if (actor === workspace.actor && snapshot.current) {
        workspace.update('placeView', { ...snapshot.current, scrollTop: restore.current ?? window.scrollY });
      }
    };
  }, [key]);
  const reviewsPanel = useRef<HTMLElement>(null);
  const focusReviews = useRef(false);
  useLayoutEffect(() => {
    if (tab === 'Đánh giá' && focusReviews.current && reviewsPanel.current) {
      focusReviews.current = false;
      reviewsPanel.current.focus({ preventScroll: true });
      reviewsPanel.current.scrollIntoView({ block: 'center' });
    }
  }, [tab]);
  const rating: ReviewDraft = draft ?? {
    stars: own?.stars ?? 0, text: own?.text ?? '', visitLength: own?.visitLength, baseUpdatedAt: currentVersion,
  };
  const conflictNotice = useRef<HTMLDivElement>(null);
  const fromSubmit = useRef(false);
  const conflict = !!reviews.data && rating.baseUpdatedAt !== currentVersion;
  useLayoutEffect(() => {
    if (!conflict || !fromSubmit.current || !conflictNotice.current) return;
    fromSubmit.current = false;
    conflictNotice.current.focus({ preventScroll: true });
    conflictNotice.current.scrollIntoView({ block: 'center' });
  }, [conflict]);
  const review = useMutation(async (data: FormData) => {
    try {
      return await api<{ ok: true }>(`/v1/places/${placeId}/review`, {
        method: 'PUT', body: { stars: Number(data.get('stars')), text: data.get('text'),
          visitLength: rating.visitLength, baseUpdatedAt: rating.baseUpdatedAt },
      });
    } catch (error) {
      if (!(error instanceof TripMateError && error.status === 409)) throw error;
      fromSubmit.current = true;
      reviews.refresh();
    }
  }, draft);
  return <section className="tm-screen tm-place-page">
    <header className="tm-page-header tm-guide-nav">
      {state?.nearbyId && window.history.state?.idx>0 ? <button className="tm-inline-action" type="button" onClick={()=>navigate(-1)}>
        <ArrowLeft size={18}/>{t("Quay lại")} · {state.nearbyName}
      </button> : state?.fromExplore && window.history.state?.idx>0 ? <button type="button" className="tm-inline-action" onClick={()=>navigate(-1)}>
        <ArrowLeft size={18}/>{t("Quay lại Khám phá")}
      </button> : state?.fromGuide && window.history.state?.idx>0 ? <button className="tm-inline-action" type="button" onClick={()=>navigate(-1)}>
        <ArrowLeft size={18}/>{t("Cẩm nang",1)}
      </button> : comesFromPost && window.history.state?.idx > 0 ?
        <button className="tm-inline-action" type="button" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} /> {t("Quay lại bài viết")}
        </button> : fromSaved || state?.fromChat ? <button className="tm-inline-action" type="button" onClick={() => navigate(-1)}>
        <ArrowLeft size={18} /> {state?.fromChat ? t("Tin nhắn") : t("Đã lưu")}
      </button> : <Link className="tm-inline-action" to={comesFromPost ? `/posts/${comesFromPost}` : '/explore'}>
        <ArrowLeft size={18} /> {comesFromPost ? t("Quay lại bài viết") : t("Quay lại Khám phá")}
      </Link>}
      {user && place.data && <ShareDiscovery type="place" id={place.data.id} title={place.data.name} detail={place.data.destination} photo={place.data.photo} />}
      {!place.data && <h1>{t("Địa điểm")}</h1>}
    </header>
    {detailMap && wide && place.data && hasMap && <TravelMap key={placeId} places={[place.data]} detail/>}
    <div className="tm-screen-body tm-place-content tm-stack" data-mapped={hasMap}>
      <Message error={place.error} loading={place.loading} retry={place.refresh} />
      {place.data && <>
        <div className="tm-place-intro">
          {place.data.photo && place.data.photo !== failedPhoto && <figure className="tm-place-hero">
            <img src={place.data.photo} alt={place.data.name} fetchPriority="high" onError={e => setFailedPhoto(e.currentTarget.getAttribute('src') ?? '')} />

          </figure>}
          <div className="tm-stack">
            <h1>{place.data.name}</h1>
            <p className="tm-inline-meta"><MapPin size={18} />{place.data.destination} · {t(place.data.region)} · {t(place.data.category)}</p>
            {!!place.data.notes?.length && <p className="tm-place-summary">{place.data.notes[0].text}</p>}
            {hasMap && <button type="button" className="tm-inline-action tm-place-map-toggle" aria-expanded={detailMap}
              onClick={()=>showDetailMap(!detailMap)}><MapIcon size={17}/>{t(detailMap?'Ẩn bản đồ':'Xem bản đồ')}</button>}
            <div className="tm-actions">
              {user ? <><button className="tm-button tm-primary" type="button" onClick={() => setAdding(true)}>
                <Plus size={17} /> {t("Thêm vào chuyến đi")}</button><SaveButton short kind="place" id={place.data.id} />
                {place.data.placeOffers && <OfferPlace place={place.data}/>}</>
                : <Link to="/auth" className="tm-button tm-primary" state={{ returnTo: pathname }}>{t("Đăng nhập để lưu")}</Link>}
            </div>
          </div>
        </div>
        {detailMap && !wide && hasMap && <TravelMap key={placeId} places={[place.data]} detail/>}
        {place.data.photo && place.data.photo!==failedPhoto && <a className="tm-photo-source" href={place.data.photoCredit.url}>{t('Ảnh')} · {place.data.photoCredit.author} · {place.data.photoCredit.license}</a>}
        <section className="tm-place-information tm-card">
          <h2>{t("Trước khi đi")}</h2>
          <dl>
            {!place.data.hours?.trim() && !place.data.admission?.trim() ?
              <div><dt><Clock3 size={17}/>{t(place.data.category==='Lưu trú' ? "Giờ nhận phòng và giá phòng" :
                place.data.category==='Cà phê' ? "Giờ mở cửa và giá đồ uống" : "Giờ mở cửa và giá vé")}</dt><dd>{t("Chưa xác nhận")}</dd></div> :
              <>
                <div><dt><Clock3 size={17}/>{t("Giờ mở cửa")}</dt><dd>{place.data.hours?.trim() || t("Chưa xác nhận")}</dd></div>
                <div><dt><Ticket size={17}/>{t("Giá tham quan")}</dt><dd>{place.data.admission?.trim() || t("Chưa xác nhận")}</dd></div>
              </>}
            <div className="tm-visit-length"><dt><Clock3 size={17}/>{t("Thời gian ghé")}</dt>
              <dd>{duration?.visitLength ? <button className="tm-inline-action" type="button" onClick={() => {
                if (tab === 'Đánh giá') {
                  reviewsPanel.current?.focus({ preventScroll: true });
                  reviewsPanel.current?.scrollIntoView({block:'center'});
                } else {
                  focusReviews.current = true;
                  setTab('Đánh giá');
                }
              }}>{lengths[duration.visitLength]} · @{duration.author.handle}</button> : reviews.loading ? '…' : t('Chưa xác nhận')}</dd>
            </div>
            {hasMap && coords && <div><dt><MapPin size={17}/>{t("Vị trí bản đồ")}</dt>
              <dd>{place.data.coordinatesSource ? <a href={place.data.coordinatesSource} target="_blank" rel="noopener noreferrer">
                {coords.join(', ')} ↗</a> : coords.join(', ')}</dd>
            </div>}
            {!hasMap && <div><dt><MapPin size={17} />{t("Vị trí bản đồ")}</dt><dd>{t("Chưa có tọa độ")}</dd></div>}
          </dl>
          {place.data.visitorSource && <a className="tm-inline-action" target="_blank" rel="noopener noreferrer" href={place.data.visitorSource}>
            {place.data.checkedAt ? t('Nguồn thông tin tham quan') + ' · ' + place.data.checkedAt.split('-').reverse().join('/') : t('Thông tin du lịch chính thức')}
          </a>}
          {(!place.data.hours?.trim() || !place.data.admission?.trim()) &&
            <a className="tm-inline-action" target="_blank" rel="noopener noreferrer"
              href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place.data.name+' '+place.data.destination)}>
              <MapPin size={16}/>{t('Kiểm tra trên Google Maps')}
            </a>}
        </section>
        {!!place.data.notes?.length && <details className="tm-city-notes" open={notesOpen}
          onToggle={event=>setNotesOpen(event.currentTarget.open)}>
          <summary>{t("Gợi ý và nguồn")} · {place.data.destination}</summary>
          <div>{place.data.notes.map(note=><article key={note.subject}>
            <strong>{note.subject}</strong>
            <p>{note.text}</p>
            <a target="_blank" rel="noopener noreferrer" href={note.source}>
              {new URL(note.source).hostname} · {note.checkedAt.split('-').reverse().join('/')} ↗
            </a>
          </article>)}</div>
          <small>{t("Gợi ý trong thành phố. Hãy kiểm tra địa chỉ và giờ mở cửa trước khi đi.")}</small>
        </details>}
        {!state?.nearbyId && !!place.data.sameArea?.length && <nav className="tm-actions tm-local-places" aria-label={t('Cùng điểm đến')}>
          <span>{t('Cùng điểm đến')}</span>
          {place.data.sameArea.map(other=><Link key={other.id} to={'/places/'+other.id}
            state={{nearbyId:placeId, nearbyName:place.data?.name}}><MapPin size={16}/>{other.name}</Link>)}
        </nav>}
        <div className="tm-page-tabs" role="group" aria-label={t("Nội dung địa điểm")}>
          {['Bài viết', 'Cẩm nang', 'Đánh giá'].map(label => <button key={label} type="button" aria-pressed={tab === label}
            onClick={() => setTab(label)}>{t(label)}</button>)}
        </div>
        {sample && tab !== 'Đánh giá' ? <aside className="tm-place-insight">
          <Link to={'/u/' + sample.author.handle}>@{sample.author.handle}</Link>
          <span aria-label={sample.stars + ' ' + t('trên 5 sao')}><Star size={14} fill="currentColor" /> {sample.stars}/5</span>
           {sample.visitLength && <span><Clock3 size={14} />{t('Đã ở lại')} {lengths[sample.visitLength]}</span>}
          <blockquote>{sample.text}</blockquote>
          <button type="button" onClick={() => { focusReviews.current = true; setTab('Đánh giá'); }}>{t("Đọc đánh giá")}</button>
        </aside> : tip && tab !== 'Cẩm nang' && <aside className="tm-place-insight">
          <Link to={'/u/' + tip.author.handle}>@{tip.author.handle}</Link>
          <span>{t("Kinh nghiệm từ cẩm nang")}</span>
          <blockquote>{tip.tips?.trim() || tip.summary}</blockquote>
          <Link state={{ placeKey: key, fromPlace: place.data.id, fromPostId: comesFromPost }} to={'/guides/' + tip.id+'?place='+encodeURIComponent(placeId)}>{tip.title}</Link>
        </aside>}
        {tab === 'Bài viết' && (posts.loading || posts.error || posts.cursor || posts.items.length > 0 || (!sample && !tip)) && <section className="tm-stack">{!!posts.items.length && <h2>{t("Bài viết về địa điểm")}</h2>}
          <Message error={posts.error} loading={posts.loading} retry={posts.refresh} />
          {posts.data && !posts.items.length && !sample && !tip && !guides.loading && !reviews.loading && <Empty>{t("Chưa có bài viết về địa điểm này.")}</Empty>}
          <div className="tm-place-post-grid">{posts.items.map(post => <PostCard key={post.id} item={post} places={[place.data!]} />)}</div>
          <MoreResults page={posts} />
        </section>}
        {tab === 'Cẩm nang' && <section className="tm-stack"><h2>{t("Cẩm nang có địa điểm này")}</h2>
          <Message error={guides.error} loading={guides.loading} retry={guides.refresh} />
          {guides.data && !guides.items.length && <Empty>{t("Chưa có cẩm nang về địa điểm này.")}</Empty>}
          {guides.items.map(guide => <GuideTile placeKey={key} key={guide.id} guide={guide} />)}
          <MoreResults page={guides} />
        </section>}
        {tab === 'Đánh giá' && <section className="tm-stack" ref={reviewsPanel} tabIndex={-1} aria-label={t("Đánh giá")}>{reviews.items.length > 0 && <h2>{t("Nhận xét từ người đã ghé")}</h2>}
          <Message loading={reviews.loading} error={reviews.error} retry={reviews.refresh} />
          {reviews.items.map(item => <article className="tm-place-review" key={item.id}>
            <Link to={`/u/${item.author.handle}`}>@{item.author.handle}</Link>
            <span aria-label={`${item.stars} ${t('trên 5 sao')}`}>{item.stars}{t("/5 sao")}</span>
            {item.visitLength && <span>{t('Đã ở lại')} {lengths[item.visitLength]}</span>}
            <p>{item.text}</p>
          </article>)}
          <MoreResults page={reviews} />
          {saved && <p role="status">{t("Đã lưu đánh giá của bạn.")}</p>}
          {user && (reviews.data || draft) && <form className="tm-form tm-review-editor"
            onSubmit={async event => {
              event.preventDefault();
              if (!rating.text.trim() || conflict || !reviews.data) return;
              if (await review.run(new FormData(event.currentTarget))) {
                setSaved(true);
                setDraft(undefined);
                reviews.refresh();
              }
            }}>
            <fieldset className="tm-rating"><legend>{t("Trải nghiệm của bạn thế nào?")}</legend>
              {[1,2,3,4,5].map(score => <label key={score}>
                <input type="radio" name="stars" value={score} required disabled={review.pending} checked={rating.stars === score}
                  onChange={() => { setSaved(false); setDraft({ ...rating, stars: score }); }} aria-label={score+' '+t('trên 5 sao')}/>
                <Star size={29}/>
              </label>)}
            </fieldset>
            <label className="tm-visit-length">{t('Bạn ở lại bao lâu?')}
              <select name="visitLength" value={rating.visitLength ?? ''} disabled={review.pending}
                onChange={event => {
                  const visitLength = visitLengths.find(value => value === event.target.value) ?? null;
                  setSaved(false);
                  setDraft({ ...rating, visitLength });
                }}>
                <option value="">{t('Không chia sẻ')}</option>
                {visitLengths.map(value => <option key={value} value={value}>{lengths[value]}</option>)}
              </select>
            </label>
            <label>{t("Nhận xét")}<textarea name="text" placeholder={t("Bạn ghé lúc nào? Có điều gì nên biết trước khi đến?")} rows={3} maxLength={1500} value={rating.text} disabled={review.pending} required
              onChange={event => { setSaved(false); setDraft({ ...rating, text: event.target.value }); }} /></label>
            {conflict && <div className="tm-stack tm-review-conflict" ref={conflictNotice} tabIndex={-1} role="alert">
              <strong>{t("Đánh giá đã thay đổi ở nơi khác.")}</strong>
              {own ? <>
                <span>{t("Bản đã đăng")} · {own.stars}{t("/5 sao")}{own.visitLength && ' · ' + lengths[own.visitLength]}</span>
                <p>{own.text}</p>
              </> : <p>{t("Đánh giá cũ đã bị xóa.")}</p>}
              <div className="tm-actions">
                <button className="tm-inline-action" type="button" onClick={discardDraft}>{t("Bỏ nháp")}</button>
                <button className="tm-inline-action" type="button" onClick={() => setDraft({ ...rating, baseUpdatedAt: currentVersion })}>{t("Sửa tiếp bản nháp")}</button>
              </div>
            </div>}
            <Message error={review.error} />
            <div className="tm-actions">
              <button className="tm-button tm-primary" disabled={review.pending || conflict || !reviews.data || !rating.stars || !rating.text.trim()}>{own ? t("Cập nhật đánh giá") : t("Gửi đánh giá")}</button>
              {!conflict && !review.pending && (draft || discarded) && <button type="button" className="tm-inline-action"
                onClick={draft ? discardDraft : () => setDraft(discarded)}>{draft ? t("Bỏ nháp") : t("Hoàn tác")}</button>}
            </div>
          </form>}
        </section>}
        {/* A delayed review or guide must never move the trip, map or tab targets. */}
        {adding && <AddPlaceToTrip placeOrigin={comesFromPost ? {postId:comesFromPost,commentId:state?.fromCommentId}:undefined} groupTrip={state?.groupTrip} place={place.data} close={() => setAdding(false)} />}
      </>}
    </div>
  </section>;
}

function PreviousCopy({ intent, removed }: {
  intent: NonNullable<ReturnType<typeof pendingCopies.previous>>;
  removed: boolean;
}) {
  const t = useTranslate();
  const {operationId,guideId,version,startDate,remix} = intent;
  const check = useCallback((path: string, signal: AbortSignal) =>
    api<{id:string} | null>(path, {method:'POST', signal, body:{operationId,guideId,version,startDate:startDate || null,remix}}),
  [operationId,guideId,version,startDate,remix]);
  const result = useResource('/v1/trips/copy/status', check);
  if (result.loading) return <p className="tm-muted" role="status">{t("Đang kiểm tra chuyến đi đã tạo…")}</p>;
  if (result.error) return <Message error={result.error} retry={result.refresh} />;
  return <div className="tm-copy-result">
    <strong>{result.data ? t("Chuyến đi của bạn đã được tạo") : t("Chưa tìm thấy chuyến đi đã tạo")}</strong>
    <small className="tm-muted">{t("Cẩm nang")} {t("· Bản")} {version}{startDate && ' · '+startDate.split('-').reverse().join('/')}</small>
    {result.data
      ? <Link className="tm-inline-action" to={`/trips/${result.data.id}/planner`}
          onClick={()=>pendingCopies.finish(operationId)}>{t("Mở lịch trình của tôi")} <ArrowRight size={17}/></Link>
      : <div className="tm-actions">
          <button className="tm-text-button" type="button" onClick={result.refresh}>{t("Kiểm tra lại")}</button>
          {!removed && <Link className="tm-inline-action" to={`/guides/${guideId}?version=${version}`}>{t("Xem lại bản đã chọn")}</Link>}
        </div>}
  </div>;
}

export function GuidePage() {
  const { guideId } = useParams();
  const generation = useSession(state => state.generation);
  const { key } = useLocation();
  return guideId ? <GuideVisit key={generation + ':' + key + ':' + guideId} guideId={guideId} /> : null;
}

function GuideVisit({ guideId }: { guideId: string }) {
  const t = useTranslate();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { state } = useLocation();
  const savedKey = useWorkspace(store => store.savedView.key);
  const fromSaved = !!savedKey && state?.savedKey === savedKey;
  const placeKey = useWorkspace(store => store.placeView.key);
  const viaPlace = !!placeKey && state?.placeKey === placeKey;
  const fromToday = state?.fromToday === true;
  const fromPlace = typeof state?.fromPlace === 'string' ? state.fromPlace : '';
  const [copyVersion, setCopyVersion] = useState<number>();
  const [visit, setVisit] = useState(() => ({
    hidden: globalThis.document?.hidden ?? false, version: params.get('version') ?? undefined,
  }));
  const restore = useRef(0);
  usePageVisibility(hidden => {
    if (hidden && !restore.current) restore.current = window.scrollY;
    // Do not silently switch the selected itinerary if a new edition is
    // published while the date picker is open on an unversioned link.
    setVisit({ hidden, version: copyVersion?.toString() ?? visit.version });
  });
  const disconnected=useDisconnected(()=>{
    if(copyVersion!==undefined)setVisit(previous=>({...previous,version:String(copyVersion)}));
  });
  const guide = useResource<Guide>(visit.hidden || disconnected ? null : endpoint(`/v1/guides/${guideId}`, {
    version:visit.version,
  }),undefined,false,0,edition=>endpoint(`/v1/guides/${guideId}`,{version:String(edition.version)}));
  useGuideRecheck(!!guide.data, () => {
    restore.current = window.scrollY;
    if (copyVersion !== undefined && visit.version !== String(copyVersion))
      setVisit({ hidden: false, version: String(copyVersion) });
    else guide.refresh();
  });
  const taggedId=params.get('place');
  const daysWithTag=taggedId?guide.data?.itinerary.flatMap((day,i)=>day.placeIds.includes(taggedId)?[i]:[]):[];
  const linkedDay=daysWithTag?.length===1?daysWithTag[0]:undefined;
  useLayoutEffect(() => {
    if (!guide.data || !restore.current) return;
    window.scrollTo(0, restore.current);
    restore.current = 0;
  }, [guide.data]);
  const places = useCatalog<CatalogPlace>();
  const catalog = new Map(places.data?.items.map(place => [place.id, place]));
  const [withdraw, setWithdraw] = useState(false);
  const user = useSession(state => state.verified ? state.user : null);
  const account = useResource<{ profile: { handle: string } | null }>(user ? '/v1/account' : null);
  const unavailable = guide.error instanceof TripMateError && [401,403,404,410].includes(guide.error.status);
  const previous = user && guideId && (guide.data || unavailable)
    ? pendingCopies.previous(guideId, guide.data?.version) : undefined;
  const deletion = useMutation(async () => api(`/v1/guides/${guideId}`, { method: 'DELETE' }));
  return <section className="tm-screen">
    <header className="tm-page-header tm-guide-nav">
      {fromSaved || viaPlace || state?.fromPost || state?.fromProfile || state?.fromChat || state?.fromNotices || state?.fromExplore ? <button type="button" className="tm-inline-action" onClick={() => navigate(-1)}>
        <ArrowLeft size={17} />{state?.fromExplore ? t("Khám phá") : state?.fromPost ? t("Quay lại bài viết") : state?.fromProfile ? t("Hồ sơ") : state?.fromChat ? t("Tin nhắn") : state?.fromNotices ? t("Thông báo") : viaPlace ? t("Địa điểm", 1) : t("Đã lưu")}
      </button> : <Link className="tm-inline-action" to={fromPlace ? '/places/' + encodeURIComponent(fromPlace) : fromToday ? '/today' : '/explore'} state={fromPlace ? { fromPostId: state?.fromPostId } : null} replace={fromToday || !!fromPlace}><ArrowLeft size={17} />{fromPlace ? t("Địa điểm") : fromToday ? t("Hôm nay") : t("Khám phá")}</Link>}
      {user && <ShareDiscovery type="guide" id={guideId} version={guide.data?.version} title={guide.data?.title}
        detail={guide.data && '@' + guide.data.author.handle} photo={guide.data?.cover} />}
      {(!user || !guide.data) && <span>{t("Cẩm nang", 1)}</span>}
    </header>
    <div className="tm-screen-body tm-guide-story">
      {disconnected && <p role="status">{t('Mất kết nối')}</p>}
      {previous && <PreviousCopy key={previous.operationId} intent={previous} removed={unavailable} />}
      {previous && unavailable
        ? <p className="tm-muted">{t("Cẩm nang gốc không còn khả dụng. Chuyến đi đã tạo vẫn thuộc về bạn.")}</p>
        : <Message error={guide.error} loading={guide.loading} retry={guide.refresh} />}
      {guide.data && <>
        <GuideArticle initialDay={linkedDay} highlight={linkedDay!==undefined?taggedId:null} guide={guide.data} catalog={catalog} author={guide.data.author.handle}>
            {user ? <div className="tm-actions"><button className="tm-button tm-primary" type="button" onClick={() => setCopyVersion(guide.data?.version)}>{t("Tạo chuyến riêng")}</button>
              <SaveButton short kind="guide" id={guide.data.id} /></div>
              : <Link to="/auth" className="tm-button tm-primary" state={{ returnTo: `/guides/${guideId}?${params}` }}>{t("Tạo chuyến riêng")}</Link>}
        </GuideArticle>
        {guide.data.author.handle === account.data?.profile?.handle && <>
          <p className="tm-guide-published">{t('Đã xuất bản')} · {t(guide.data.tier==='explore' ? 'Đủ điều kiện vào Khám phá' : 'Chưa đủ điều kiện vào Khám phá')}</p>
          <div className="tm-actions">
          <Link className="tm-button" to={endpoint('/community', { create: 'post', guide: guide.data.id })}>{t("Chia sẻ lên Cộng đồng")}</Link>
          <button className="tm-button" type="button" onClick={() => setWithdraw(true)}>{t("Thu hồi cẩm nang")}</button>
          </div>
        </>}
      </>}
    </div>
    {user && copyVersion !== undefined && !unavailable && <GuideCopyDialog
      context={linkedDay!==undefined && taggedId && catalog.has(taggedId)?t('Ngày')+' '+(linkedDay+1)+' · '+catalog.get(taggedId)?.name:undefined}
      guide={{ id: guideId, version: copyVersion, days: guide.data?.itinerary.length, title: guide.data?.version === copyVersion ? guide.data.title : undefined }}
      onUnavailable={() => {
        setCopyVersion(undefined);
        if (visit.version === String(copyVersion)) guide.refresh();
        else setVisit({ hidden: document.hidden, version: String(copyVersion) });
      }} close={() => setCopyVersion(undefined)} />}
    {withdraw && guide.data && guide.data.author.handle === account.data?.profile?.handle && <ConfirmRemoval title={t("Thu hồi cẩm nang")} pending={deletion.pending} error={deletion.error}
      label={t("Xác nhận thu hồi")} keep={t("Hủy")} progress={t("Đang xử lý…")} cancel={() => setWithdraw(false)} confirm={async () => {
        if (await deletion.run(undefined)) { announceGuideWithdrawal(); setWithdraw(false); navigate('/explore', { replace: true, state: { withdrawn: true } }); }
      }}>{t("Người khác sẽ không thể mở liên kết cẩm nang này. Các chuyến đi đã tạo từ cẩm nang vẫn tồn tại.")}</ConfirmRemoval>}
  </section>;
}

export { GuideEditorPage } from './GuideEditor';
