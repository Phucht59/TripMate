import {SampleCard,sampleFor} from './TripSamples';
import {editionUI} from './DiscoveryGrid';
import {PlaceDiscovery} from './PlaceDiscovery';
import {discoveryEnabled,discoveryLab,discoveryCloud,DistributionStatus} from './Distribution';
import {useDiscoveryFeedback} from './discoveryFeedback';
import {DataSuggestions} from './DataSuggestions';
import {PlaceTopics,matchesTopic} from './PlaceTopics';
import {DiscoveryChoices,useDiscoveryChoices} from './DiscoveryChoices';
import {NoteActions} from './PersonalIdeas';
import {useReadingReturn} from './useReadingReturn';
import {enterCover} from './placeMotion';
import catalogImages from './catalog-images.json';
import {type EditorialPhoto,PlaceShortcuts,PlaceChapters, PlacePhoto, revealChapter} from './PlaceChapters';
import {StoryReader, StoryLink, useStory} from './PlaceStory';
export {StandaloneStory} from './PlaceStory';
import './place-reader.css';
import './travel-search.css';
import {ComparePlaces,MapCredits} from './ComparePlaces';
import {ReportPost} from './FeedSafety';
import {OfferPlace} from './PlaceOffers';
import { useFeedVisibilitySignal } from '@/lib/feedVisibility';
import { announceGuideWithdrawal, useGuideRecheck } from '@/lib/guideAccess';
import { TravelMap, useSideMap, inMapArea, type MapArea } from './TravelMap';
import type { ReviewDraft } from '@/state/reviewRecovery';
import { useDisconnected, usePageVisibility } from '@/lib/pageVisibility';
import { ShareDiscovery } from './ShareDiscovery';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { useTranslate } from '@/lib/language';
import { DestinationMatches } from '@/components/tripmate/DestinationMatches';
import { pendingCopies } from '@/lib/copyIntent';
import { GuideCopyDialog } from '@/components/tripmate/GuideCopyDialog';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RefreshCw, ArrowRight, ArrowLeft, Expand, Compass, Map as MapIcon, SlidersHorizontal, Clock3, MapPin, Plus, Search, Star, Ticket } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { z } from 'zod';
import { visitLengths, type guideDetail, type placeReview, type ownReview } from '@tripmate/api-contract/social';
import { ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { GuideArticle } from './GuideArticle';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { TripMateError, useCatalog, api, endpoint, useMutation, usePaged, readFeedPage, useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { type Post } from './PostCard';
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
  gallery?:EditorialPhoto[];
  placeOffers?:true;
  notes?: import('@/components/tripmate/PlacePicker').PlaceNote[];
  sameArea?: Pick<CatalogPlace,'id'|'name'>[];
  photoCredit: { title: string; url: string; license: string; author: string };
  hours: string | null; admission: string | null; checkedAt: string | null; visitorSource?: string; coordinates: [number, number] | null; coordinatesSource?: string;
};
import {DiscoveryActions} from './DiscoveryActions';
import { DiscoveryGrid,type Suggestion } from './DiscoveryGrid';
import { matchesSearch, searchText, tripIntent } from '@tripmate/api-contract/search';
function revealFilter(row: HTMLElement, item: Element | null) {
  if (!item || row.scrollWidth <= row.clientWidth) return;
  const bounds = row.getBoundingClientRect();
  const chip = item.getBoundingClientRect();
  if (chip.left < bounds.left) row.scrollLeft += chip.left - bounds.left;
  else if (chip.right > bounds.right) row.scrollLeft += chip.right - bounds.right;
}

const filters = ['Tất cả', 'Cẩm nang', 'Địa điểm', 'Bài viết', 'Ẩm thực', 'Thiên nhiên', 'Cà phê & Chill', 'Đi tự túc', 'Tiết kiệm', 'Văn hóa', 'Lưu trú', 'Săn mây'];
const interests: Record<string, RegExp> = {
  'Ẩm thực': /ẩm thực|quán ăn|món ăn|ăn uống|ăn sáng|bánh căn|cao lầu|bánh cuốn/iu, 'Cà phê & Chill': /cà phê|cafe|café/iu,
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

// History entries survive a hard reload. Only reuse their feed order within this document.
const discoveryVisit=crypto.randomUUID();
export function ExplorePage() {
  const rememberLink=useReadingReturn();
  const t = useTranslate();
  const draft = useWorkspace(state => state.explore);
  const set = useWorkspace(state => state.update);
  const restore = useRef(draft.scrollTop);
  const anchor = useRef<ReturnType<typeof postAnchor>>(undefined);
  const [hidden, setHidden] = useState(() => globalThis.document?.hidden ?? false);
  const savedLeft = useRef(draft.placesLeft);
  const [expanded, setExpanded] = useState(false);
  const [showChoices,setShowChoices]=useState(false);
  const filtersRow = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(draft.query.trim());
  const areas = useResource<{items: Pick<CatalogPlace, 'destination'|'region'>[]}>(expanded || query ? '/v1/place-areas' : null);
  const { state } = useLocation();
  const filter = draft.filter || filters[0];
  const interest = interests[draft.interest];
  const budget = filter==='Cẩm nang' ? draft.guideBudget : 0;
  const entry = useLocation().key;
  const position = useWorkspace.getState().explorePin;
  const [bounds,setBounds]=useState<MapArea|undefined>(position?.entry===entry?position.area:undefined);
  const area=filter==='Tất cả'||filter==='Địa điểm'?bounds:undefined;
  const filterCount = [draft.destination, interest, budget,area].filter(Boolean).length;
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(draft.query.trim()), draft.query.trim().length>=4?155:240);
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
  const signedIn = useSession(session=>session.verified && !!session.user);
  const choices=useDiscoveryChoices(signedIn && !hidden);
  const [mapOpen,setMapOpen]=useState(position?.entry===entry && position.open);
  // The public catalog only has parent places. A topic-only request must
  // include the separately approved, permission-filtered editorial cards.
  const feedTopic=editionUI && interest && !['Tiết kiệm','Săn mây'].includes(draft.interest)
    ? (draft.interest==='Cà phê & Chill'?'Cà phê':draft.interest):undefined;
  const dynamic=discoveryEnabled
    && !query && !draft.destination && (!interest || !!feedTopic) && !mapOpen && !area && filter==='Tất cả';
  const rounds=useWorkspace.getState().discoveryRounds;
  const [epoch,refreshOrder]=useState(()=>rounds.get(entry)?.index??0);
  const [why,explain]=useState<string>();
  const [undo,setUndo]=useState<{run:()=>Promise<unknown>}>();
  const restoreChoice=useMutation(async()=>undo?.run(),undo);
  const needConsent=editionUI || import.meta.env.VITE_TRIPMATE_DISC_CONSENT==='on';
  useDiscoveryFeedback(((discoveryLab && (!needConsent || !!choices.value?.personalized)) || (discoveryCloud && !!choices.value?.adaptive)) && dynamic && signedIn && !hidden && !!choices.value);
  const stream=usePaged<Suggestion>(dynamic && !hidden && (!signedIn || !!choices.value)?endpoint('/v1/discovery',
    {...editionUI?{round:feedTopic?0:epoch,...(feedTopic?{topic:feedTopic}:{}),...(discoveryCloud?{limit:12}:{})}:{leading:matchMedia('(max-width:767px)').matches?'2':'4'},
      session:discoveryVisit+'_'+entry+'_'+(editionUI?'v2':epoch)+'_'+(choices.value?.version??0)}):null,'checked',depth?.posts);
  const placesPage = usePaged<CatalogPlace>(dynamic || filter === 'Cẩm nang' || filter === 'Bài viết' ? null : endpoint('/v1/places', {...criteria,discovery:filter==='Tất cả'?1:'places'}), false, depth?.places);
  const guides = usePaged<Guide>(dynamic || hidden || filter === 'Địa điểm' || filter === 'Bài viết' ? null : endpoint('/v1/guides', {...criteria,discovery:1}), 'checked', depth?.guides);
  const legacyPosts = usePaged<Post>(!dynamic && !hidden && showPosts ? endpoint('/v1/community',{mode:'discovery',...criteria}) : null, 'checked', depth?.posts, readFeedPage<Post>);
  const posts=dynamic?{...legacyPosts,depth:stream.depth,loading:stream.loading,error:stream.error,refresh:stream.refresh,
    discard:stream.discard,items:stream.items.flatMap(c=>c.kind==='post'?[c.value]:[])}:legacyPosts;
  const result=dynamic?{...placesPage,items:stream.items.flatMap(c=>c.kind==='place'?[c.value]:[])}:placesPage;
  const current=dynamic && !hidden?stream.items.find(item=>item.display===why):undefined;
  const refreshStream=()=>{
    if(stream.loading || stream.more.pending)return;
    const history = new Set(rounds.get(entry)?.shown);
    for(const item of stream.items)history.add(item.kind+'_'+item.id);
    if(editionUI){
      rounds.set(entry,{index:epoch+1,shown:[...history].slice(-100)});
      if(rounds.size>24)rounds.delete(rounds.keys().next().value!);
    }
    setDepth(null);stream.resetDepth();explain(undefined);stream.discard();refreshOrder(value=>value+1);
  };
  const shown=new Set(rounds.get(entry)?.shown);
  const exhausted=editionUI && !feedTopic && epoch>0 && !!stream.data && stream.items.length>0 &&
    stream.items.every(item=>shown.has(item.kind+'_'+item.id));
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
  const [typing,setTyping]=useState(false);
  const searching = Boolean(query || draft.destination || interest || budget);
  const settling = draft.query.trim() !== query;
  const matchingGuides = (dynamic?stream.items.flatMap(c=>c.kind==='guide'?[c.value]:[]):guides.items).filter(guide => {
    const upper = guide.costRange?.max ?? Infinity;
    return (!budget || upper<=budget) && (dynamic || !interest ||
      interest.test([guide.title, guide.summary, guide.tips].join(' ')) ||
      (draft.interest==='Tiết kiệm' && upper<=2_000_000));
  });
  const showGuides = filter === 'Tất cả' || filter === 'Cẩm nang';
  // Older servers do not project place labels on the feed. Keep the catalog fallback
  // only for those responses, so a search never crawls every page on upgraded servers.
  const legacy = Boolean((query || draft.destination) && posts.items.some(item => item.placeIds.length && !item.placeHints));
  const places = useCatalog<CatalogPlace>(legacy || (expanded && !!areas.error));
  const destinations = areas.data?.items ?? places.data?.items ?? [];
  const intent=tripIntent(query,destinations.map(p=>p.destination));
  const sample=!hidden && !settling && !area && !mapOpen && !interest && !draft.destination && filter==='Tất cả' && query ? sampleFor(query):undefined;
  const showSample=sample && !choices.value?.hidden?.some(topic=>sample.topics.includes(topic)) &&
    !choices.value?.dismissed?.some(key=>key.startsWith('place:') && key.slice(6).split('__').some(id=>sample.places.includes(id)));
  const needsEvidence=intent.days!==undefined || intent.max!==undefined || intent.rain || intent.near;
  const intentSearch=needsEvidence || intent.parts.length>1 ||
    /(?:^| )(?:an sang|an toi|cafe|kayak|san may|di dau|du lich|duoi|gan)(?: |$)/.test(intent.subject);
  const destinationPresent = regions.includes(draft.destination) ||
    destinations.some(place => place.destination === draft.destination);
  const changeFilter = (value: Partial<typeof draft>) => {
    restore.current = 0;
    anchor.current = undefined;
    savedLeft.current = 0;
    setListTop(0);
    setZoom(0);setOffset(undefined);
    set('explore', { ...useWorkspace.getState().explore, placesLeft: 0, scrollTop: 0, ...value });
  };
  const wide=useSideMap();
  const [temporaryCatalog,allowCatalog]=useState<Error>();
  // Only this failed read, and only the public place tab. Do not persist
  // the exception across a retry, account change or a new visit.
  const preferencesFailed=choices.query.error;
  const catalogOnly=!!preferencesFailed && preferencesFailed===temporaryCatalog && filter==='Địa điểm';
  const choicesBlocked=!!preferencesFailed && !catalogOnly;
  const [pin, setPin]=useState(position?.entry===entry ? position.id : undefined);
  // A detail page can unmount the atlas. The grid position is distinct
  // from the current map scroll and belongs to this history entry.
  const [listTop,setListTop] = useState(position?.entry===entry && position.open ? position.listTop : 0);
  const [offset,setOffset]=useState(position?.entry===entry?position.offset:undefined);
  const [compactMap,shrinkMap]=useState(position?.entry===entry && !!position.compactMap);
  const dragStart=useRef<number|undefined>(undefined);
  const [zoom,setZoom] = useState(position?.entry===entry ? position.zoom : 0);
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
  const matches = result.items.filter(place => dynamic || !interest || interest.test(place.match?[place.match.subject,place.match.text].join(' '):place.name + ' ' + place.category) ||
    (draft.interest==='Ẩm thực' && place.category==='Ăn sáng'));
  useInterestPage(result, Boolean(interest && !settling && !matches.length));
  useInterestPage(guides, Boolean((interest || budget) && !settling && !matchingGuides.length));
  const catalog = new Map((places.data?.items ?? result.items).map(place => [place.id, place]));
  const term = searchText(query);
  const matchingPosts = posts.items.filter(item => {
    const tagged = item.placeHints ?? item.placeIds.map(id => catalog.get(id));
    const text = [item.body, ...item.photoDescriptions??[], item.location, item.trip?.title, item.trip?.destination, item.author.displayName, item.author.handle,
      ...tagged.flatMap(place => place ? [place.name, place.destination, place.region,
        place.name+' '+place.destination, ...place.aliases ?? []] : [])];
    return (dynamic || !interest || interest.test([item.body,item.location,item.trip?.title].join(' ')) ||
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
  const noStories = !matchingGuides.length && !matchingPosts.length && !guides.loading && !posts.loading && !scanning && !guides.cursor && !posts.cursor && !guides.error && !posts.error;
  const offerManual = !intentSearch && (filter === 'Địa điểm' || noStories);
  const refine = <span className="tm-actions">
    {query && <button type="button" className="tm-inline-action" onClick={()=>{changeFilter({query:''});document.querySelector<HTMLInputElement>('.tm-explore-search input')?.focus()}}>{t('Đổi từ khóa')}</button>}
    {!!filterCount && <button type="button" className="tm-inline-action" onClick={()=>changeFilter({destination:'',interest:'',guideBudget:0})}>{t('Bỏ điều kiện phụ')}</button>}
    {!query && !filterCount && <button type="button" className="tm-inline-action" onClick={()=>changeFilter({filter:'Tất cả'})}>{t('Xem gợi ý của TripMate')}</button>}
  </span>;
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

  // Preferences can only demote or remove items that passed normal access
  // checks. Do not rank by tastes during an explicit search.
  const personalized=!!choices.value?.personalized && !searching && !dynamic;
  const reasons=new Map<string,string>();
  function arrange<T extends {id:string}>(items:T[],kind:string,describe:(item:T)=>[string,string?]){
    const visible=items.flatMap(item=>{
      const score=choices.evaluate(...describe(item));
      if(score.hidden || choices.value?.dismissed?.includes(kind+':'+item.id))return [];
      if(personalized && score.prefer)reasons.set(kind+'-'+item.id,score.prefer);
      return [{item,score:score.score}];
    });
    if(personalized)visible.sort((a,b)=>b.score-a.score);
    return visible.map(row=>row.item);
  }
  // Search results use their parent place ID. Respect the same note-level
  // dismissal as the feed without hiding the other notes or the parent.
  const visibleMatches=matches.filter(place=>!place.match ||
    !choices.value?.dismissed?.includes('place:'+place.id+'__'+place.match.id));
  const ordered=arrange(visibleMatches,'place',place=>[[place.name,place.category,place.feature?.topic,place.match?.subject].join(' ')]);
  if(term)ordered.sort((a,b)=>Number(searchText(b.name)===term)-Number(searchText(a.name)===term));
  const readablePosts=arrange(matchingPosts,'post',post=>[post.body,post.author.handle]);
  const readableGuides=arrange(matchingGuides,'guide',guide=>[[guide.title,guide.summary].join(' '),guide.author.handle]);
  const authors=[...matchingPosts,...matchingGuides].map(item=>item.author.handle);
  const suppressed=matches.length+matchingPosts.length+matchingGuides.length-ordered.length-readablePosts.length-readableGuides.length;
  const ranked=hidden || choices.query.loading || choicesBlocked?[]:ordered.filter(place=>!place.match);
  // Keep the complete set of pins for a stable camera. Re-evaluate only the
  // permitted items we have loaded as more pages arrive or access changes.
  const scoped=area?ranked.filter(place=>inMapArea(place.coordinates,area)):ordered;
  const included=new Set(scoped.map(place=>place.id));
  const localPosts=area?readablePosts.filter(post=>post.placeIds.some(id=>included.has(id))):readablePosts;
  const localGuides=area?readableGuides.filter(guide=>guide.itinerary.some(day=>day.placeIds.some(id=>included.has(id)))):readableGuides;
  const applyBounds=(value?:MapArea)=>{
    setBounds(value);
    setListTop(0);
    restore.current=0;
    anchor.current=undefined;
    window.scrollTo({top:0,behavior:'instant'});
  };
  const selectedPin=ranked.find(place=>place.id===pin && hasCoordinates(place.coordinates))?.id ?? ranked.find(place=>hasCoordinates(place.coordinates))?.id;
  // Match the history entry, so Back from a save, detail or planner restores the same pin.
  useEffect(() => {
    if (!hidden && !settling && (selectedPin || pin || bounds || position?.entry===entry)) set('explorePin', {entry, id:selectedPin??pin??'', open:mapOpen, listTop, zoom,offset,compactMap,area:bounds});
  }, [hidden, entry, selectedPin, mapOpen, settling, listTop, zoom,offset,compactMap, bounds,pin,position?.entry,set]);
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
    setMapOpen(open);
    if(open)requestAnimationFrame(()=>window.scrollTo(0,0));
  }
  function focusPlace(id:string){
    setPin(id);setOffset(undefined);
    toggleMap(true);
    requestAnimationFrame(()=>document.querySelector('.tm-discover-page .tm-atlas')?.scrollIntoView({block:'nearest'}));
  }
  return <section onClickCapture={rememberLink} className="tm-screen tm-discover-page" data-atlas={mapped && mapOpen} data-compact-map={compactMap}>
    <header className="tm-page-header tm-explore-header"><h1>{t("Khám phá")}</h1>
      {filter!=='Bài viết' && filter!=='Cẩm nang' && <button disabled={!mapped} type="button" className="tm-atlas-toggle" aria-label={t(mapOpen?'Ẩn bản đồ':'Xem bản đồ')} aria-expanded={mapOpen} onClick={()=>toggleMap(!mapOpen)}>
        <MapIcon size={18}/><span>{t(mapOpen?'Ẩn bản đồ':'Xem bản đồ')}</span>
      </button>}
      <button type="button" className="tm-filter-toggle" aria-expanded={expanded} aria-haspopup="dialog"
          aria-label={expanded ? t("Thu gọn bộ lọc") : t("Xem tất cả bộ lọc")} aria-description={filterCount?t("Đã chọn")+" "+filterCount:undefined} onClick={() => {setShowChoices(false);setExpanded(!expanded)}}>
          <SlidersHorizontal size={18} aria-hidden="true"/>{wide && t("Bộ lọc")}{filterCount>0 && <span className="tm-condition-count">{filterCount}</span>}
        </button>
      {dynamic && !hidden && !choicesBlocked && <DataSuggestions query={draft.query}/>}
      {state?.withdrawn && <p role="status">{t("Đã thu hồi hướng dẫn.")}</p>}
      <div className="tm-explore-search">
        <label className="tm-search-field"><Search size={20} aria-hidden="true" />
          <input type="search" spellCheck={false} aria-label={t("Tìm kiếm trên TripMate")} placeholder={filter === 'Bài viết' ? t("Tìm trong bài viết…") : filter === 'Cẩm nang' ? t("Tìm cẩm nang…") : filter === 'Tất cả' ? t(wide && !mapOpen?'Tìm điểm đến, món ăn, trải nghiệm':'Tìm nơi, món ăn…') : t("Tìm địa điểm…")} maxLength={100}
            enterKeyHint="search" autoComplete="off" onFocus={()=>setTyping(true)}
            onBlur={event=>{if(!event.relatedTarget?.closest('.tm-search-ideas'))setTyping(false)}}
            onKeyDown={event=>{
              if(event.key==='Enter' && !event.nativeEvent.isComposing)event.currentTarget.blur();
              if(event.key==='Escape' && !event.currentTarget.value)event.currentTarget.blur();
            }}
            value={draft.query} onPaste={event=>{if(interceptLink(event.clipboardData.getData('text/plain')))event.preventDefault();}}
            onChange={event=>{if(!interceptLink(event.target.value)){previewPin(undefined);changeFilter({query:event.target.value});}}} />
        </label>
        {draft.destination && <button className="tm-clear-area" type="button" onClick={()=>changeFilter({destination:''})}
          aria-label={t("Bỏ lọc")+' · '+draft.destination}>{t(draft.destination)} ×</button>}
      </div>
    </header>
    {mapped && mapOpen && <TravelMap searchArea={applyBounds} appliedArea={area} places={ranked} selected={selectedPin} choose={id=>{
        if(area && !included.has(id))setBounds(undefined);
        setPin(id);setOffset(undefined);
      }} offsetView={offset} onOffset={setOffset} zoomLevel={zoom} onZoom={setZoom}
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
      {mapped && mapOpen && !wide && <button type="button" className="tm-resize-map" aria-expanded={!compactMap}
        onPointerDown={event=>{
          if(!event.isPrimary)return;
          dragStart.current=event.clientY;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={event=>{
          if(!event.isPrimary || dragStart.current==null)return;
          const distance=event.clientY-dragStart.current;
          dragStart.current=undefined;
          if(Math.abs(distance)>26)shrinkMap(distance<0);
          else shrinkMap(value=>!value);
        }}
        onPointerCancel={()=>{dragStart.current=undefined}}
        onClick={event=>{if(!event.detail)shrinkMap(value=>!value)}}>
        {t(compactMap?'Mở rộng bản đồ':'Mở rộng danh sách')}
      </button>}
      <div id="explore-filters" className="tm-filter-bar" data-expanded={expanded}>
        <div className="tm-filter-line">
        <div ref={filtersRow} className="tm-actions tm-explore-filters" role="group"
          onFocus={event => revealFilter(event.currentTarget, event.target)} aria-label={t("Loại nội dung")}>
          {filters.slice(0,4).map(name=><button key={name} type="button" className="tm-chip" aria-pressed={filter===name}
            onClick={event=>{
              if(filtersRow.current)revealFilter(filtersRow.current,event.currentTarget);
              const next=filter===name?'Tất cả':name;
              changeFilter({filter:next,guideBudget:next==='Cẩm nang'?budget:0});
            }}>{t(name)}</button>)}
        </div>
        {dynamic && !feedTopic && !hidden && !choicesBlocked && <button className="tm-refresh-order" type="button"
          aria-label={t(stream.loading?'Đang tải…':'Làm mới gợi ý')} title={t('Làm mới gợi ý')}
          disabled={stream.loading || stream.more.pending} aria-busy={stream.loading} onClick={refreshStream}>
          <RefreshCw size={17} aria-hidden="true"/><span>{t(stream.loading?'Đang tải…':'Làm mới gợi ý')}</span>
        </button>}
        </div>
        {expanded && <Modal sheet title={t('Bộ lọc')} className="tm-filter-sheet" close={()=>setExpanded(false)}>
          <div className="tm-explore-search"><label>{t('Điểm đến')}
            <select aria-label={t("Điểm đến")} value={draft.destination} onChange={event => changeFilter({ destination: event.target.value })}>
          <option value="">{t("Mọi điểm đến")}</option>
          {draft.destination && !destinationPresent && <option value={draft.destination}>{draft.destination}</option>}
          {regions.map(region => <optgroup key={region} label={t(region)}>
            <option value={region}>{t(region)}</option>
            {destinations.filter((place, i, all) => place.region === region && all.findIndex(p => p.region === region && p.destination === place.destination) === i).map(place =>
              <option key={place.destination} value={place.destination}>{place.destination}</option>)}
          </optgroup>)}
        </select>
          </label></div>
          <div role="group" aria-label={t('Gu du lịch')} className="tm-interest-row">
          <strong>{t('Bạn muốn thử gì?')}</strong>
          {filters.slice(4).map(name=>
            <button key={name} type="button" className="tm-chip" aria-pressed={draft.interest===name}
              onClick={()=>{changeFilter({interest:draft.interest===name?'':name});setExpanded(false)}}>
              {t(name)}{name===draft.interest && ' ×'}
            </button>)}
          </div>
          <DiscoveryChoices expanded={showChoices} choices={choices} authors={authors}/>
          <button type="button" className="tm-button tm-primary" onClick={()=>setExpanded(false)}>{t('Xem kết quả')}</button>
        </Modal>}
        {interest && <div className="tm-interest-row"><button type="button" aria-pressed="true" onClick={()=>changeFilter({interest:''})}>{t(draft.interest)} ×</button></div>}
        {filter==='Cẩm nang' && <label className="tm-guide-budget">{t('Chi phí tối đa mỗi chuyến')}
          <select value={budget} onChange={event=>changeFilter({guideBudget:Number(event.target.value)})}>
            <option value="0">{t("Không giới hạn")}</option>
            {[1000000,2000000,5000000,10000000].map(limit=><option key={limit} value={limit}>{limit.toLocaleString('vi-VN')} ₫</option>)}
          </select>
          {!!budget && <small>{t('Chỉ hiện cẩm nang có khoảng chi nằm trong ngân sách.')}</small>}
        </label>}
        {filterCount>0 && <button className="tm-inline-action tm-reset-discovery" type="button"
          onClick={()=>{setBounds(undefined);changeFilter({filter:'Tất cả',destination:'',interest:'',guideBudget:0});setExpanded(false)}}>
          {t('Xóa mọi bộ lọc')}
        </button>}
      </div>
      {typing && !draft.query && filter==='Tất cả' && !interest && !mapOpen && !draft.destination && !choicesBlocked && !hidden &&
        <div className="tm-search-ideas" role="group" aria-label={t('Thử tìm')}
          onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setTyping(false)}}>
          {['Cà phê ven hồ Đà Lạt','Đà Nẵng 2 ngày','Bún bò Huế','Mưa ở Hội An'].map(q=>
            <button key={q} type="button" onMouseDown={e=>e.preventDefault()}
              onClick={()=>{setTyping(false);changeFilter({query:q})}}><Search size={15} aria-hidden="true"/>{q}</button>)}
        </div>}
      {!mapOpen && !choicesBlocked && (filter==='Tất cả' || filter==='Địa điểm') && !dynamic && <DataSuggestions query={draft.query}/>}
      {preferencesFailed && <section className="tm-choice-outage">
        <p role="alert">{t(catalogOnly?'Đang xem địa điểm, kể cả chủ đề đã ẩn.':'Chưa tải được tùy chọn Khám phá. Danh sách tạm có thể hiện chủ đề bạn đã ẩn.')}</p>
        <div className="tm-actions">
          <button type="button" className="tm-button" onClick={()=>{allowCatalog(undefined);choices.query.refresh()}}>{t('Tải lại tùy chọn')}</button>
          {!catalogOnly && <button type="button" className="tm-inline-action" onClick={()=>{
            allowCatalog(preferencesFailed);changeFilter({filter:'Địa điểm'});
          }}>{t('Chỉ xem địa điểm')}</button>}
        </div>
      </section>}
      {suppressed>0 && !settling && <button className="tm-inline-action tm-muted-notice" type="button" onClick={()=>{setShowChoices(true);setExpanded(true)}}>
        {t('Đã ẩn theo lựa chọn của bạn')} · {suppressed} · {t('Điều chỉnh')}
      </button>}
      {area && <div className="tm-area-results">
        <button type="button" className="tm-chip" onClick={()=>applyBounds()} aria-label={t('Bỏ lọc vùng bản đồ')}>{t('Vùng đã chọn')} ×</button>
        {!settling && !result.loading && <small role="status">{scoped.length
          ?scoped.length+' '+t('địa điểm trong vùng')
          :t('Chưa có điểm đã tải trong vùng này. Di chuyển bản đồ hoặc bỏ lọc vùng.')}
          {result.cursor && ' '+t('Chỉ tính các điểm đã tải.')}</small>}
      </div>}
      {!settling && query && !!intent.parts.length && <div className="tm-understood" role="group" aria-label={t('Điều kiện tìm kiếm')}>
        {intent.parts.map(({kind,label,remove},i)=><button type="button" className="tm-chip" key={i}
          aria-label={t('Bỏ điều kiện')+' · '+label}
          onClick={()=>changeFilter({query:remove})}>{kind==='area' && <MapPin size={15}/>}{label} ×</button>)}
        {intent.locations.length>1 ? <p>{t('Chọn một khu vực để tìm đúng trải nghiệm.')}</p> :
        intent.near ? <p>{t(ranked.length?'Trong 2 km tính từ ghim, theo đường thẳng.':'Chưa có khoảng cách đường đi từ điểm này. Bỏ điều kiện gần để xem thêm gợi ý.')}</p> :
        intent.rain ? <p>{t(showSample || ranked.length?'Đây là gợi ý trong nhà. Hãy kiểm tra thời tiết trước khi đi.':'Chưa có thông tin xác nhận nơi phù hợp khi mưa. Bạn có thể bỏ điều kiện thời tiết.')}</p> :
        intent.perPerson ? <p>{t('Cẩm nang ghi chi phí cả chuyến. Chưa đủ dữ liệu để tính cho mỗi người.')}</p> :
        intent.max!==undefined ? <p>{t('Chỉ xét cẩm nang có mức chi cả chuyến được khai báo bằng VND.')}</p> :
        intent.days!==undefined && <p>{t('Đối chiếu số ngày trong lịch mẫu. Số đêm và chỗ ở cần kiểm tra riêng.')}</p>}
      </div>}
      {showSample && !choicesBlocked && !choices.query.loading &&
        <SampleCard key={'sample:'+query} sample={sample} budget={intent.max}/>}
      {dynamic && !hidden && !choicesBlocked && <>
        {undo && <div className="tm-actions tm-disc-refresh" role="status">
          <span>{t('Đã cập nhật gợi ý')}</span>
          <button className="tm-inline-action" disabled={restoreChoice.pending} type="button" onClick={async()=>{
            if(await restoreChoice.run(undefined)){setUndo(undefined);refreshStream()}
          }}>{t('Hoàn tác')}</button>
        </div>}
        {exhausted && !stream.loading && !stream.error && <div role="status" className="tm-actions">
          {t('Bạn đã xem hết gợi ý mới trong lượt này.')} {!choices.value?.hidden.includes('Ẩm thực') && <button type="button" className="tm-chip" onClick={()=>changeFilter({interest:'Ẩm thực'})}>{t('Thử ẩm thực')}</button>}
        </div>}
        <Message error={restoreChoice.error??choices.save.error}/>
        {current && <DiscoveryActions key={current.display} choices={choices} item={current} close={()=>explain(undefined)}
          changed={run=>{setUndo(run?{run}:undefined);refreshStream()}}/>}
      </>}
      {!hidden && !choicesBlocked && !dynamic && !settling && !choices.query.loading &&
        (scoped.length>0 || localGuides.length>0 || localPosts.length>0) &&
        (result.loading || guides.loading || posts.loading || (searching && places.loading)) &&
        <small role="status" className="tm-muted">{t('Đang tìm thêm kết quả…')}</small>}
      {searching && !dynamic && !settling && !hidden && !choicesBlocked && !choices.query.loading &&
        <ComparePlaces key={'compare:'+query} places={scoped} focus={focusPlace} add={signedIn?planPin:undefined}/>}
      {hidden || choicesBlocked ? null : settling || choices.query.loading || ((result.loading || guides.loading || posts.loading || (searching && places.loading)) &&
          (dynamic || (!scoped.length && !localGuides.length && !localPosts.length)))
        ? <div className="tm-discovery-wait" aria-label={t("Đang tải…")} role="status">{Array.from({length:10},(_,i)=><span key={i}/>)}</div>
        : <DiscoveryGrid suggestions={dynamic?stream.items.filter(c=>c.kind==='post'?localPosts.includes(c.value):
            c.kind==='guide'?localGuides.includes(c.value):scoped.includes(c.value)):undefined} explain={c=>explain(c.display)} reasons={reasons} places={scoped} guides={localGuides} posts={localPosts} pin={mapOpen ? selectedPin : undefined}
            focusPin={focusPlace} add={signedIn ? planPin : undefined} searching={!!area || searching || mapOpen || filter!=='Tất cả'} query={query} reloadPosts={posts.refresh}/>}
      {!hidden && !choicesBlocked && !settling && ranked.some(p=>p.id.startsWith("vn-")) && <MapCredits/>}
      {filter !== 'Cẩm nang' && filter !== 'Bài viết' && <section className="tm-stack">
        <Message error={result.error} retry={result.refresh} />
        {!area && result.data && !settling && !matches.length && !result.cursor && <DestinationMatches query={interest || intentSearch ? '' : query} area={draft.destination} fallback={
          <div className="tm-manual-destination">
            {intentSearch && !showSample && (filter==='Địa điểm' || noStories) && <>
              <p>{t(filter==='Địa điểm'?'Chưa có địa điểm xác minh phù hợp.':'Chưa tìm thấy kết quả đáp ứng đủ điều kiện.')}</p>
              {filter==='Địa điểm' && <button type="button" className="tm-inline-action" onClick={()=>changeFilter({filter:'Tất cả'})}>{t('Tìm cả gợi ý và bài viết')}</button>}
              {refine}
            </>}
            {(!intentSearch && (interest || offerManual)) && <p>{t("Chưa tìm thấy địa điểm phù hợp.")}</p>}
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
        {filter === 'Cẩm nang' && guides.data && !matchingGuides.length && !guides.cursor && !guides.error && !guides.loading && !settling && <Empty>
          {t(filterCount?'Chưa có cẩm nang thỏa các điều kiện này.':query?'Chưa có cẩm nang phù hợp.':'Chưa có cẩm nang để bạn đọc tại đây.')}{refine}
        </Empty>}
        <MoreResults page={guides} label={t("Tìm thêm cẩm nang")} />
      </section>}
      {dynamic && !hidden && !choicesBlocked && <>
        <MoreResults page={stream} label={t('Xem thêm gợi ý')}/>
        {stream.data && !stream.cursor && !stream.loading && !stream.error &&
          <p className="tm-muted" role="status">{t('Bạn đã xem hết gợi ý. Thử tìm một điểm đến khác.')}</p>}
      </>}
      {showPosts && <section className="tm-stack">
        <Message error={posts.error ?? places.error}
          retry={places.error ? places.refresh : posts.refresh} />
        {scanning && <p role="status" className="tm-muted">{t("Đang tìm trong các bài viết cũ hơn…")}</p>}
        {(filter === "Bài viết" || (posts.cursor && !matches.length && !matchingGuides.length)) && posts.data && !settling && !scanning && !places.loading && !places.error && !posts.error && !posts.loading && !posts.more.error && !matchingPosts.length && <Empty>{posts.cursor ? t("Chưa có kết quả trong các bài đã tải.") : t(filterCount?'Chưa có bài viết thỏa các điều kiện này.':query?'Chưa tìm thấy bài viết phù hợp.':'Chưa có bài viết để bạn đọc tại đây.')}
          {!posts.cursor && refine}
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
  const [params]=useSearchParams();
  return placeId ? <PlaceDetail key={JSON.stringify([generation,placeId,params.get('post'),params.get('note'),params.get('chapter')])} placeId={placeId} /> : null;
}

function PlaceDetail({ placeId }: {placeId: string}) {
  const rememberLink=useReadingReturn();
  const t = useTranslate();
  const {state,pathname,key,search}=useLocation();
  const params=new URLSearchParams(search);
  const storyId=params.get('post');
  // Start the selected, server-bound story alongside the public place.
  const story=useStory(storyId,params.get('photo')??undefined,placeId);
  const requestedNote=params.get('note');
  const requestedChapter=params.get('chapter');
  const navigate = useNavigate();
  const savedKey = useWorkspace(store => store.savedView.key);
  const fromSaved = !!savedKey && state?.savedKey === savedKey;
  const [view] = useState(() => {
    return useWorkspace.getState().placeHistory.get(key);
  });

  const [panel,setPanel]=useState(view?.panel);
  const [failedPhoto, setFailedPhoto] = useState('');
  const comesFromPost = storyId || state?.fromPostId as string | undefined;
  const place = useResource<Place>(`/v1/places/${placeId}`);
  const user = useSession(state => state.verified ? state.user : null);
  const [visit, setVisit] = useState(() => ({
    hidden: globalThis.document?.hidden ?? false, postDepth: view?.postDepth, guideDepth: view?.guideDepth, reviewDepth: view?.reviewDepth,
  }));
  // A detailed story is the first viewport. Start the secondary requests
  // after the first frame rather than re-rendering three lists over that frame.
  const [chaptersReady,enableChapters]=useState(!storyId || !!view);
  useEffect(()=>{
    if(chaptersReady || story.loading || visit.hidden)return;
    let frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>enableChapters(true))});
    return ()=>cancelAnimationFrame(frame);
  },[chaptersReady,story.loading,visit.hidden]);
  const suspended=visit.hidden || !chaptersReady;
  const posts = usePaged<Post>(suspended ? null : endpoint('/v1/community', {placeId,mode:'discovery'}), 'checked', visit.postDepth, readFeedPage<Post>);
  const guides = usePaged<Guide>(suspended ? null : endpoint('/v1/guides', { placeId, discovery:1 }), 'checked', visit.guideDepth);
  const reviews = usePaged<Review>(suspended ? null : `/v1/places/${placeId}/reviews`, 'checked', visit.reviewDepth, readFeedPage<Review>);
  // Keep the intro interactive. Do not paint a later chapter in the first
  // story's slot and displace it when that request settles a frame later.
  const [previewReady,showPreview]=useState(false);
  if(!previewReady && chaptersReady && !posts.loading)showPreview(true);
  useEffect(()=>{
    if(previewReady)return;
    const deadline=window.setTimeout(()=>showPreview(true),650);
    return ()=>window.clearTimeout(deadline);
  },[previewReady]);
  const byDate=[...reviews.items].sort((a,b)=>b.updatedAt-a.updatedAt);
  const duration = byDate.find(item => item.visitLength);
  const coords = place.data?.coordinates;
  const hasMap = hasCoordinates(coords);
  const [detailMap,showDetailMap]=useState(view?.detailMap??false);
  const allStories=params.get('chapter')==='stories';
  const photosOnly=allStories && params.get('photos')==='1';
  // A busy place can have a page full of stories ahead of its first question.
  // Only pay for the separate index when the first read is incomplete.
  const inbox=usePaged<Post>(!visit.hidden && posts.cursor
    ? endpoint('/v1/community',{placeId,mode:'discovery',questions:1}):null,'checked',view?.questionDepth,readFeedPage<Post>);
  const [reported,reportReview]=useState<string>();
  const [reviewTopic,setReviewTopic]=useState(view?.reviewTopic??'');
  const [questionTopic,setQuestionTopic]=useState(view?.questionTopic??'');
  const visibleReviews=byDate.filter(row=>matchesTopic(row.text,reviewTopic));
  const [expandedReviews,showAllReviews]=useState(view?.expandedReviews??false);
  const [expandedQuestions,showQuestions]=useState(view?.expandedQuestions??false);
  const [allGuides,setAllGuides]=useState(view?.allGuides??false);
  useLayoutEffect(()=>{if(!view)window.scrollTo({top:0,behavior:'instant'})},[view]);
  const own = (reviews.data as { ownReview?: z.infer<typeof ownReview> | null } | undefined)?.ownReview;
  const currentVersion = own?.updatedAt ?? null;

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
      key, allGuides, allStories, detailMap, panel, scrollTop: 0,
      reviewTopic,questionTopic,expandedReviews,expandedQuestions,questionDepth:inbox.data?inbox.depth:view?.questionDepth,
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
        const next = new Map(workspace.placeHistory);
        next.delete(key);
        next.set(key,{ ...snapshot.current, scrollTop:restore.current??window.scrollY });
        if(next.size>24)next.delete(next.keys().next().value!);
        useWorkspace.setState({placeView:{key},placeHistory:next});
      }
    };
  }, [key]);
  const [writingReview,writeReview]=useState(false);
  const album=state?.readingAlbum===placeId;
  const [slide,choose]=useState('main');
  // Only adopt a frame for the page cover after it has actually loaded.
  // A failed network request in the album must keep its own Retry action.
  const [coverId,setCoverId]=useState('main');
  // A numeric scroll position no longer identifies the same paragraph after
  // rotation, zoom, or a change of hero aspect ratio. Remember only this note.
  const albumAnchor=useRef<{id:string;y:number;width:number;height:number}|null>(null);
  function openNoteImage(button:HTMLButtonElement,id:string){
    const article=button.closest('article');
    const heading=article?.querySelector('h3');
    if(article && heading)albumAnchor.current={id:article.id,y:heading.getBoundingClientRect().top,
      width:innerWidth,height:innerHeight};
    choose(id);
    openAlbum();
  }
  useLayoutEffect(()=>{
    if(album || !albumAnchor.current)return;
    const saved=albumAnchor.current;
    const frame=requestAnimationFrame(()=>{
      albumAnchor.current=null;
      const article=document.getElementById(saved.id);
      const heading=article?.querySelector('h3');
      const button=article?.querySelector<HTMLButtonElement>('.tm-note-photo');
      const bar=document.querySelector<HTMLElement>('.tm-place-index');
      if(!button || !heading){
        bar?.querySelector('button')?.focus({preventScroll:true});
        return;
      }
      if(document.querySelector('dialog[open]'))return;
      const gap=(bar?.getBoundingClientRect().height??0)+16;
      const resized=saved.width!==innerWidth || saved.height!==innerHeight;
      const next=heading.getBoundingClientRect();
      const target=resized?Math.max(gap,Math.min(saved.y,innerHeight-next.height-100)):saved.y;
      if(Math.abs(next.top-target)>1)window.scrollBy({top:next.top-target,behavior:'instant'});
      button.focus({preventScroll:true});
    });
    return ()=>cancelAnimationFrame(frame);
  },[album]);
  function openAlbum(){
    navigate(pathname+search,{state:{...state,readingAlbum:placeId},preventScrollReset:true});
  }
  function closeAlbum(){navigate(-1)}


  const [draftNotice,showNotice]=useState(false);
  function compose(question:boolean){
    const store=useWorkspace.getState(),current=store.composer;
    if(store.restoringPosts || current.experience || current.costDraft || current.groupId || current.body || current.files.length || current.placeIds.length || current.tripId || current.location){
      showNotice(true);return;
    }
    store.update('composer',{...current,kind:'status',purpose:question?'question':undefined,placeIds:[placeId]});
    navigate('/community?create=post',{state:{fromPlaceComposer:true}});
  }
  const stories=posts.items.filter(item=>item.id!==storyId && item.purpose!=='question')
    .sort((a,b)=>Number(b.placeIds.length===1)-Number(a.placeIds.length===1));
  const questions=(inbox.data?inbox.items:posts.items).filter(item=>item.id!==storyId && item.purpose==='question');
  const visibleQuestions=questions.filter(row=>matchesTopic(row.body,questionTopic));
  const editions=guides.items.filter(item=>item.itinerary.some(day=>day.placeIds.includes(placeId)));
  const names=useCatalog<CatalogPlace>(editions.some(guide=>guide.itinerary.some(day=>day.placeIds.includes(placeId) && !day.stops?.length)));
  const dayNames=new Map(names.data?.items.map(item=>[item.id,item.name]));
  const related=!state?.nearbyId && !!place.data?.sameArea?.length;
  const drawing=place.data?.photo?.startsWith('/assets/pins/');
  const photo=!drawing && place.data?.photo!==failedPhoto?place.data?.photo:undefined;
  const photos:EditorialPhoto[]=place.data?[
    ...photo?[{id:'main',src:photo,thumb:photo.replace('.webp','-thumb.webp'),caption:place.data.name,credit:place.data.photoCredit,scope:'here' as const}]:[],
    ...(place.data.gallery??[]),
  ]:[];
  const onSite=photos.filter(p=>p.scope==='here');
  const albumAction=photos.length>1?t('Xem')+' '+photos.length+' '+t('ảnh'):t('Xem ảnh');
  const current=onSite.find(p=>p.id===coverId)??onSite[0];
  const leadSource=!place.data?.lead && !requestedNote && !place.data?.notes?.[0]?.revision?place.data?.notes?.[0]:undefined;
  const lead=place.data?.lead ?? leadSource?.text;
  const notes=(place.data?.notes??[]).filter(item=>item.revision || item.text!==lead)
    .sort((a,b)=>Number(b.id===requestedNote)-Number(a.id===requestedNote));
  const experienceTitle=!notes.length?'Trong khu vực':place.data?.category==='Cà phê'?'Ở quán':place.data?.category==='Văn hóa'?'Góc khám phá':'Ăn & chơi';
  const note=requestedNote?notes.find(item=>item.id===requestedNote):notes[0];
  const [missingChapter,setMissingChapter]=useState(false);
  const focused=useRef(!!view);
  useLayoutEffect(()=>{
    if((!requestedNote && !requestedChapter) || focused.current || !place.data || !previewReady || posts.loading || guides.loading || reviews.loading || inbox.loading || restore.current)return;
    const frame=requestAnimationFrame(()=>{const id=requestedNote?'note-'+requestedNote:requestedChapter;
      const found=id==='intro' || (id && [...document.querySelectorAll('.tm-place-sections [id]')].some(el=>el.id===id));
      if(found && id){focused.current=true;setMissingChapter(false);revealChapter(id)}
      else if(requestedChapter && !requestedNote)setMissingChapter(true);
    });
    return ()=>cancelAnimationFrame(frame);
  },[requestedChapter,requestedNote,place.data,previewReady,posts.loading,guides.loading,reviews.loading,inbox.loading]);
  useFeedVisibilitySignal(!visit.hidden,()=>{posts.discard();posts.refresh();inbox.discard();inbox.refresh()});
  useGuideRecheck(!visit.hidden && !!guides.data,()=>{guides.discard();guides.refresh()});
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
  const cover=!storyId && !missingChapter && !(requestedNote && !note) && !place.error && !place.loading && place.data && current;
  return <section onClickCapture={rememberLink} className="tm-screen tm-place-page" data-cover={!!cover}>
    <header className="tm-page-header tm-guide-nav">
      {(state?.viaStory || state?.viaOverview) && window.history.state?.idx>0 ? <button className="tm-inline-action" type="button" onClick={()=>navigate(-1)}><ArrowLeft size={18}/>{t('Quay lại')}</button> :
       state?.nearbyId && window.history.state?.idx>0 ? <button className="tm-inline-action" type="button" onClick={()=>navigate(-1)}>
        <ArrowLeft size={18}/>{t("Quay lại")} · {state.nearbyName}
      </button> : state?.fromExplore && window.history.state?.idx>0 ? <button type="button" className="tm-inline-action" onClick={()=>navigate(-1)}>
        <ArrowLeft size={18}/>{t("Quay lại Khám phá")}
      </button> : state?.fromGuide && window.history.state?.idx>0 ? <button className="tm-inline-action" type="button" onClick={()=>navigate(-1)}>
        <ArrowLeft size={18}/>{t("Cẩm nang",1)}
      </button> : !storyId && comesFromPost && window.history.state?.idx > 0 ?
        <button className="tm-inline-action" type="button" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} /> {t("Quay lại bài viết")}
        </button> : fromSaved || state?.fromChat ? <button className="tm-inline-action" type="button" onClick={() => navigate(-1)}>
        <ArrowLeft size={18} /> {state?.fromChat ? t("Tin nhắn") : t("Đã lưu")}
      </button> : <Link className="tm-inline-action" to={storyId?pathname:comesFromPost ? `/posts/${comesFromPost}` : '/explore'}>
        <ArrowLeft size={18} /> {storyId?t('Tổng quan'):comesFromPost ? t("Quay lại bài viết") : t("Quay lại Khám phá")}
      </Link>}
      {storyId && place.data && <Link className="tm-story-context" to={pathname} state={{viaStory:true,fromPostId:storyId}}>{place.data.name}</Link>}
      {!storyId && user && place.data && <ShareDiscovery type="place" id={place.data.id} title={place.data.name} detail={place.data.destination} photo={place.data.photo} />}
      {cover && place.data && <PlaceShortcuts name={place.data.name} thumb={cover.thumb}
        album={()=>{choose(cover.id);openAlbum()}} experiences={notes.length || related ? experienceTitle : undefined}/>}
      {!place.data && <h1>{t("Địa điểm")}</h1>}
    </header>

    <div className="tm-screen-body tm-place-content tm-reading-body" data-mapped={false}>
      <Message error={place.error} loading={place.loading} retry={place.refresh} />
      {place.data && <>
        {!storyId && ((requestedNote && !note) || missingChapter) && <div role="status" className="tm-missing-chapter">
          <span>{t(requestedNote?'Gợi ý này không còn hiển thị.':'Mục này hiện chưa có nội dung.')}</span>
          <Link to={pathname} replace state={state} className="tm-inline-action">{t('Xem tổng quan')} · {place.data.name}</Link>
        </div>}
        <div id="intro" tabIndex={-1}>
          {storyId ? <StoryReader source={story} album={photos.length?openAlbum:undefined} key={storyId} postId={storyId} photoId={params.get('photo')??undefined} place={place.data}/> :
          <div className="tm-place-intro">
            {drawing && <figure className="tm-pin-banner"><img src={place.data.photo} alt=""/>
              <figcaption>{t('Minh họa')} · {t(place.data.category)}</figcaption></figure>}
            {current && <figure className="tm-place-hero">
              <button className="tm-photo-launch" aria-label={albumAction+' · '+place.data.name} type="button" onClick={()=>{choose(current.id);openAlbum()}}>
                <img src={current.src} alt={current.caption} fetchPriority="high" onLoad={event=>enterCover(event.currentTarget)} onError={()=>current.id==='main'?setFailedPhoto(current.src):setCoverId('main')}/>
                <span><Expand size={18}/>{albumAction}</span>
              </button>
              {onSite.length>1 && <figcaption className="tm-angle-switch">
                {onSite.slice(0,3).map(image=><button key={image.id} type="button" onClick={()=>{choose(image.id);setCoverId(image.id)}}
                  aria-pressed={current.id===image.id} aria-label={image.caption}>
                  <img src={image.thumb} alt=""/>
                </button>)}
                <span aria-live="polite">{current.id==='main'?t('Toàn cảnh'):current.caption}</span>
              </figcaption>}
            </figure>}
            <div className="tm-story-head">
              <p className="tm-story-area"><MapPin size={17}/>{place.data.destination} · {t(place.data.region)}</p>
              <h1>{place.data.name}</h1>
              {lead && <p className="tm-place-summary">{lead}</p>}
              {leadSource && <a className="tm-note-source" target="_blank" rel="noopener noreferrer" href={leadSource.source}>
                {new URL(leadSource.source).hostname} · {leadSource.checkedAt.split('-').reverse().join('/')} ↗</a>}
              {note && <button type="button" className="tm-note-prompt" onClick={()=>revealChapter('note-'+note.id)}>
                <Compass size={20}/>{note.subject}<ArrowRight size={17}/></button>}
              <div className="tm-place-tasks">
                {user ? <><button className="tm-button tm-primary" type="button" onClick={()=>setAdding(true)}>
                  <Plus size={17}/>{t('Thêm vào chuyến đi')}</button>
                  <SaveButton short kind="place" id={place.data.id}/></> :
                  <Link to="/auth" className="tm-button tm-primary" state={{returnTo:pathname+search,saveName:requestedNote && note ? note.subject+' · '+place.data.destination:place.data.name}}>{t('Đăng nhập để lưu')}</Link>}
                {hasMap && <button type="button" className="tm-button tm-place-map-toggle" aria-expanded={detailMap}
                  aria-label={t(detailMap?'Ẩn bản đồ':'Xem bản đồ')} title={t('Xem bản đồ')}
                  onClick={()=>showDetailMap(!detailMap)}><MapIcon size={19}/></button>}
              </div>
            </div>
          </div>}
        </div>
        {album && !!photos.length && <PlacePhoto name={place.data.name} photos={photos} selected={slide} choose={choose} loaded={setCoverId} close={closeAlbum}/>}
        {detailMap && hasMap && <TravelMap key={placeId} places={[place.data]} detail/>}
        <DataSuggestions place={place.data}/>
        {discoveryEnabled && !storyId && !suspended && <PlaceDiscovery key={placeId} place={place.data} signedIn={!!user} panel={panel} select={setPanel}/>}
        <PlaceChapters name={place.data.name} experienceTitle={experienceTitle} album={photos.length?openAlbum:undefined}
          ready={previewReady} checking={suspended || guides.loading || posts.loading || reviews.loading || inbox.loading} sparse={!questions.length && !reviews.items.length && !inbox.cursor}>
          {(allStories || stories.length>0 || posts.error || posts.cursor) && <section id="stories" tabIndex={-1}>
            <h2>{t('Bài viết về nơi này')}</h2>
            <Message error={posts.error} retry={posts.refresh}/>
            {allStories && <div className="tm-actions">
              <button type="button" className="tm-chip" aria-pressed={photosOnly}
                onClick={()=>{
                  const next=new URLSearchParams(search);
                  if(photosOnly)next.delete('photos');else next.set('photos','1');
                  navigate(pathname+'?'+next,{replace:true,state,preventScrollReset:true});
                }}>{t('Có ảnh')}{photosOnly?' ×':''}</button>
              <Link to={pathname} replace className="tm-inline-action">{t('Tổng quan')}</Link>
            </div>}
            {allStories && photosOnly && !stories.some(item=>item.mediaIds.length) &&
              <p role="status">{t(posts.cursor?'Chưa thấy ảnh trong các bài đã tải.':'Chưa có bài kèm ảnh.')}</p>}
            {stories.filter(item=>!photosOnly || !!item.mediaIds.length).slice(0,allStories?undefined:2).map((item,index)=>
              <StoryLink key={item.id} item={item} placeId={placeId} frames={allStories?5:index===0?1:0} denied={posts.refresh}/>)}
            {!allStories && (stories.length>2 || posts.cursor) ?
              <Link className="tm-inline-action" state={{viaOverview:true}} to={endpoint(pathname,{chapter:'stories'})}>{t('Xem tất cả bài viết')}</Link>:<MoreResults page={posts}/>}
          </section>}
          {(!!notes.length || related) && <section id="experiences" tabIndex={-1}>
            <h2>{t(experienceTitle)}</h2>
            <div className="tm-experience-list">
              {notes.map(entry=><article key={entry.id} tabIndex={-1} id={'note-'+entry.id} data-match={requestedNote===entry.id}>
                {photos.filter(pic=>pic.noteId===entry.id).map(pic=>{
                  const [width,height,thumb]=(catalogImages as Record<string,number[]>)[pic.src]??[];
                  return <button key={pic.id} type="button" data-portrait={height>width*1.25}
                  aria-label={t('Xem ảnh')+' · '+pic.caption}
                  className="tm-note-photo" onClick={event=>openNoteImage(event.currentTarget,pic.id)}>
                  <img src={pic.thumb} alt={pic.caption} loading="lazy" width={width} height={height}
                    srcSet={thumb?pic.thumb+' '+thumb+'w, '+pic.src+' '+width+'w':undefined}
                    sizes={height>width?'(max-width: 650px) 34vw, 180px':'(max-width: 650px) 90vw, 355px'}/>
                  <span><Expand size={16}/>{t('Xem ảnh')}</span>
                </button>})}
                <div className="tm-note-detail">
                {requestedNote===entry.id ? <small className="tm-note-area"><MapPin size={14} aria-hidden="true"/>
                  {entry.scope==='area' ? t('Trong khu vực')+' · '+place.data!.destination : place.data!.name}
                </small> : (entry.scope==='area' || photos.some(pic=>pic.noteId===entry.id && pic.scope==='area')) && <small>{t('Trong khu vực')}</small>}
                <h3>{entry.subject}</h3>
                <p>{entry.text}</p>
                {entry.idea && user && <NoteActions note={entry} place={placeId} destination={place.data!.destination}/>}
                {entry.idea && (entry.options?.length?entry.options.map(option=>option.name):[entry.idea]).map(location=>
                  <a className="tm-find-address" key={location} target="_blank" rel="noopener noreferrer"
                    href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(location+' '+place.data!.destination)}>
                    <MapPin size={15}/>{t('Tìm vị trí trên bản đồ')}{!!entry.options?.length && ' · '+location} ↗</a>)}
                <a target="_blank" rel="noopener noreferrer" href={entry.source}>
                  <span>{new URL(entry.source).hostname} · <time dateTime={entry.checkedAt}>{entry.checkedAt.split('-').reverse().join('/')}&nbsp;↗</time></span>
                </a>
                </div>
              </article>)}
            </div>
            {!!place.data.sameArea?.length && !state?.nearbyId && <nav className="tm-actions tm-local-places" aria-label={t('Cùng điểm đến')}>
              {!!notes.length && <span>{t('Trong khu vực')}</span>}
              {place.data.sameArea.map(other=><Link key={other.id} to={'/places/'+other.id}
                state={{nearbyId:placeId,nearbyName:place.data?.name}}><MapPin size={16}/>{other.name}</Link>)}
            </nav>}
          </section>}
          {(editions.length>0 || guides.error || guides.cursor) && <section id="guide" tabIndex={-1}>
            <h2>{t('Cẩm nang có địa điểm này')}</h2>
            <Message error={guides.error} retry={guides.refresh}/>
            {editions.slice(0,allGuides?undefined:2).map(guide=><article key={guide.id} className="tm-guide-mention">
              {guide.cover && guide.cover!==photo && <img src={guide.cover} alt="" loading="lazy"/>}
              <div>
                <small>@{guide.author.handle} · {guide.itinerary.length} {t('ngày',guide.itinerary.length)}</small>
                <h3>{guide.title}</h3>
                {guide.itinerary.map((day,i)=>day.placeIds.includes(placeId) && <Link key={i}
                  state={{placeKey:key,fromPlace:placeId,fromPostId:comesFromPost}}
                  to={endpoint('/guides/'+guide.id,{place:placeId,version:guide.version,day:i+1})}>
                  <span>{t('Ngày')} {i+1}</span>
                  <span>{(day.stops?.length ? day.stops:day.placeIds.flatMap(id=>{
                    const title=id===placeId?place.data?.name:dayNames.get(id);
                    return title?[{placeId:id,title}]:[];
                  })).map((stop,n)=><span key={n}>{n>0?' → ':''}{stop.placeId===placeId?<strong>{stop.title}</strong>:stop.title}</span>)}</span>
                  <ArrowRight size={18}/>
                </Link>)}
              </div>
            </article>)}
            {!allGuides && editions.length>2 ? <button className="tm-inline-action" onClick={()=>setAllGuides(true)}>{t('Xem tất cả cẩm nang')}</button>:<MoreResults page={guides}/>}
          </section>}
          {(questions.length>0 || user || inbox.error || inbox.cursor) && <section id="questions" tabIndex={-1}>
            <h2>{t('Hỏi đáp')}</h2>
            {!questions.length && !inbox.loading && !inbox.cursor && !inbox.error && !posts.error && notes.some(n=>n.id==='tren-vinh') &&
              <p>{t('Gợi ý hỏi trước khi đặt tàu')} · {t('Tàu dừng ở đâu và có bao lâu để chèo kayak?')}</p>}
            <PlaceTopics title="Chủ đề câu hỏi" texts={questions.map(item=>item.body)} value={questionTopic}
              onChange={topic=>{setQuestionTopic(topic);showQuestions(false)}}/>
            {visibleQuestions.slice(0,expandedQuestions?undefined:2).map((item,index)=><StoryLink reply={index===0} key={item.id} item={item} placeId={placeId} denied={posts.refresh}/>)}
            {!expandedQuestions && visibleQuestions.length>2 && <button type="button" className="tm-inline-action" onClick={()=>showQuestions(true)}>{t('Xem thêm câu hỏi')}</button>}
            <Message loading={inbox.loading} error={inbox.error} retry={inbox.refresh}/>
            {(expandedQuestions || visibleQuestions.length<=2) && <MoreResults page={inbox} label={t('Tìm thêm câu hỏi')}/>}
            {user && <div className="tm-actions">
              <button type="button" className="tm-button" onClick={()=>compose(true)}>{t('Hỏi về')} {place.data.name}</button>
              <button type="button" className="tm-inline-action" onClick={()=>compose(false)}>{t('Viết về nơi này')}</button>
            </div>}
            {draftNotice && <p role="status">{t('Bạn đang có bản nháp khác.')} <Link to="/community?create=post">{t('Mở bản nháp')}</Link></p>}
          </section>}
          {(reviews.items.length>0 || reviews.error || user) && <section id="reviews" className="tm-stack" tabIndex={-1} aria-label={t('Đánh giá')}>
          <h2>{t('Đánh giá')}</h2>
          {!reviews.loading && !reviews.error && !reviews.items.length && !reviews.cursor && <p>
            {notes.some(n=>n.id==='tren-vinh')?'Bạn đi tuyến nào và được chèo kayak bao lâu?':'Bạn thích nhất điều gì ở đây? Chia sẻ một kinh nghiệm cho người sắp đến.'}
          </p>}
          {reviews.cursor && <small>{t('Đã tải')} {reviews.items.length} {t('đánh giá')} · {t('Còn trang tiếp theo')}</small>}
          {!!reviews.items.length && !reviews.cursor && <p className="tm-rating-summary">
            <Star size={18} fill="currentColor"/> {(reviews.items.reduce((sum,item)=>sum+item.stars,0)/reviews.items.length).toLocaleString('vi-VN',{maximumFractionDigits:1})}/5 · {reviews.items.length} {t('đánh giá bạn có thể xem')}
          </p>}
          <Message loading={reviews.loading} error={reviews.error} retry={reviews.refresh} />
          {reviews.items.length>=3 && !reviews.cursor && <div className="tm-ratings">
            {[5,4,3,2,1].map(stars=>{
              const count=reviews.items.filter(r=>r.stars===stars).length;
              return <label key={stars}>{stars} ★ <meter min="0" max={reviews.items.length} value={count}/> {count}</label>;
            })}
          </div>}
          <PlaceTopics title="Chủ đề đánh giá" texts={reviews.items.map(item=>item.text)} value={reviewTopic}
            onChange={topic=>{setReviewTopic(topic);showAllReviews(false)}}/>
          {visibleReviews.slice(0,expandedReviews?undefined:2).map(item => <article className="tm-place-review" key={item.id}>
            <Link to={`/u/${item.author.handle}`}>@{item.author.handle}</Link>
            <span aria-label={`${item.stars} ${t('trên 5 sao')}`}>{item.stars}{t("/5 sao")}</span>
            <time dateTime={new Date(item.updatedAt).toISOString()}>{new Date(item.updatedAt).toLocaleDateString(document.documentElement.lang||'vi-VN')}</time>
            {item.visitLength && <span>{t('Tác giả cho biết đã ở lại')} {lengths[item.visitLength]}</span>}
            <p>{item.text}</p>
            {user && !item.mine && <button type="button" className="tm-inline-action" onClick={()=>reportReview(item.id)}>{t('Báo cáo đánh giá')}</button>}
            {user && !item.mine && reported===item.id && <ReportPost id={item.id} placeId={placeId} handle={item.author.handle} close={()=>reportReview(undefined)}/>}
          </article>)}
          {!expandedReviews && visibleReviews.length>2 ? <button type="button" className="tm-inline-action" onClick={()=>showAllReviews(true)}>{t('Xem tất cả đánh giá')}</button> : <MoreResults page={reviews} />}
          {saved && <p role="status">{t("Đã lưu đánh giá của bạn.")}</p>}
          {user && reviews.data && !writingReview && !draft && !discarded && !own && <button type="button" className="tm-inline-action tm-review-start"
            onClick={()=>{writeReview(true);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('#reviews input[type=radio]')?.focus())}}>
            {t('Viết đánh giá')}</button>}
          {user && (writingReview || draft || discarded || own) && (reviews.data || draft) && <form className="tm-form tm-review-editor"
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
          <section id="practical" tabIndex={-1} className="tm-place-information">
            <h2>{t('Trước khi đi')}</h2>
            <dl>
              {place.data.hours && <div><dt><Clock3 size={17}/>{t('Giờ mở cửa')}</dt><dd>{place.data.hours}</dd></div>}
              {place.data.admission && <div><dt><Ticket size={17}/>{t('Giá tham quan')}</dt><dd>{place.data.admission}</dd></div>}
              {duration?.visitLength && <div><dt>{t('Thời gian ghé do tác giả chia sẻ')}</dt>
                <dd><button className="tm-inline-action" type="button" onClick={()=>{setReviewTopic('');revealChapter('reviews')}}>
                  {lengths[duration.visitLength]} · @{duration.author.handle}</button></dd></div>}
            </dl>
            {(!place.data.hours || !place.data.admission) && <p>
              {t(place.data.category==='Lưu trú'?'Giờ nhận phòng và giá phòng':place.data.category==='Cà phê'?'Giờ mở cửa và giá đồ uống':
                place.data.hours?'Giá tham quan':place.data.admission?'Giờ đón khách':'Giờ đón khách và chi phí')}
              {' · '}{t('Chưa xác nhận. Hãy hỏi nơi cung cấp dịch vụ trước khi chốt lịch.')}
            </p>}
            {place.data.visitorSource && <a className="tm-inline-action" href={place.data.visitorSource} target="_blank" rel="noopener noreferrer">
              {t('Nguồn thông tin tham quan')}{place.data.checkedAt && ' · '+place.data.checkedAt.split('-').reverse().join('/')} ↗</a>}
            {hasMap && coords && <div className="tm-actions">
              {drawing && <MapCredits/>}
              {place.data.coordinatesSource && <a href={place.data.coordinatesSource} target="_blank" rel="noopener noreferrer">
                {t('Nguồn tọa độ')} · {coords.join(', ')} ↗</a>}
              <a className="tm-inline-action" target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place.data.name+' '+place.data.destination)}>
                <MapPin size={16}/>{t('Xem trên Google Maps')}</a>
            </div>}
            {photo && <a className="tm-photo-source" target="_blank" rel="noopener noreferrer" href={place.data.photoCredit.url}>
              {t('Ảnh')} · {place.data.photoCredit.author} · {place.data.photoCredit.license} ↗</a>}
            {user && <div className="tm-actions">
              <button className="tm-button tm-primary" type="button" onClick={()=>setAdding(true)}><Plus size={17}/>{t('Thêm vào chuyến đi')}</button>
              {place.data.placeOffers && <OfferPlace place={place.data}/>}
            </div>}
          </section>
        </PlaceChapters>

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
  const requestedDay=Number(params.get('day'))-1;
  const linkedDay=taggedId
    ? (daysWithTag?.includes(requestedDay)?requestedDay:daysWithTag?.length===1?daysWithTag[0]:undefined)
    : Number.isInteger(requestedDay) && guide.data?.itinerary[requestedDay]?requestedDay:undefined;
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
          {guide.data.visibility==='public' && guide.data.distribute!==false && <DistributionStatus kind="guide" id={guide.data.id}/>}
          <button className="tm-button" type="button" onClick={() => setWithdraw(true)}>{t("Thu hồi cẩm nang")}</button>
          </div>
        </>}
      </>}
    </div>
    {user && copyVersion !== undefined && !unavailable && <GuideCopyDialog checkedByReader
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
