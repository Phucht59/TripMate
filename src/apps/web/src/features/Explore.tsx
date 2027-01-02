import {useEmptyPages} from './useEmptyPages';
import {WorldSearch} from '@/components/tripmate/WorldSearch';
import {useWorldPlaces} from '@/lib/world';
import '../explore-polish.css';
import { postAnchor, returnToResults, alignResult } from './resultScroll';
import { SampleCard, SampleCollection, sampleFor } from './TripSamples';
import { editionUI } from './DiscoveryGrid';
import { discoveryEnabled,discoveryLab,discoveryCloud } from './Distribution';
import { useDiscoveryFeedback } from './discoveryFeedback';
import { DataSuggestions } from './DataSuggestions';
import { DiscoveryChoices,useDiscoveryChoices } from './DiscoveryChoices';
import {pageEntry,usePageLayer} from '@/lib/pageLayer';
import { saveExploreReload } from '@/state/exploreRecovery';
import { discoveryVisitId } from '@/lib/discoveryStart';
import { useSelectionMotion } from './useSelectionMotion';
import { useReadingReturn } from './useReadingReturn';
import './place-reader.css';
import './travel-search.css';
import './exploreMap.css';
import './venueBudget.css';
import {ChevronDown} from 'lucide-react';
import {spellingOptions,switchScope,venueText,strictBudget} from './venueBudget';
import {cafeCurrent,cafeListing} from './CafeFacts';
import { ComparePlaces,MapCredits } from './ComparePlaces';
import { companionEnabled } from '@/lib/companion';
import {useGuideRecheck} from '@/lib/guideAccess';
import { useFeedVisibilitySignal } from '@/lib/feedVisibility';
import { TravelMap,useSideMap,inMapArea,type MapArea } from './TravelMap';
import { useDisconnected, usePageVisibility } from '@/lib/pageVisibility';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { useLanguage, useTranslate } from '@/lib/language';
import { DestinationMatches } from '@/components/tripmate/DestinationMatches';
import { useEffect,useEffectEvent,useLayoutEffect,useRef,useState } from 'react';
import { BookOpen, Compass, Images, RefreshCw,Map as MapIcon,SlidersHorizontal,MapPin,Plus,Search } from 'lucide-react';
import { Link,useLocation,useNavigate,useNavigationType } from 'react-router-dom';
import type { z } from 'zod';
import { type guideDetail } from '@tripmate/api-contract/social';
import { Empty,Message,Modal } from '@/components/tripmate/Controls';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { useCatalog,endpoint,useMutation,usePaged,readFeedPage,useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { type Post } from './PostCard';
import { mapPin,parseIdeaLink,type MapPinDraft } from './ideaLink';
import { MapImport } from './MapImport';
import { AddPlaceToTrip } from './AddPlaceToTrip';
import { DiscoveryActions } from './DiscoveryActions';
import { DiscoveryGrid,type Suggestion } from './DiscoveryGrid';
import { matchesSearch,searchText,tripIntent } from '@tripmate/api-contract/search';
import { MoreResults } from './DiscoveryTiles';

type Guide = z.infer<typeof guideDetail>;
function revealFilter(row: HTMLElement, item: Element | null) {
  if (!item || row.scrollWidth <= row.clientWidth) return;
  const bounds = row.getBoundingClientRect();
  const chip = item.getBoundingClientRect();
  if (chip.left < bounds.left) row.scrollLeft += chip.left - bounds.left;
  else if (chip.right > bounds.right) row.scrollLeft += chip.right - bounds.right;
}

const filters = ['Tất cả', 'Cẩm nang', 'Địa điểm', 'Bài viết', 'Ẩm thực', 'Thiên nhiên', 'Cà phê & Chill', 'Đi tự túc', 'Tiết kiệm', 'Văn hóa', 'Lưu trú', 'Săn mây'];
const filterIcons = [Compass, BookOpen, MapPin, Images];
const interests: Record<string, RegExp> = {
  'Ẩm thực': /ẩm thực|quán ăn|món ăn|ăn uống|ăn sáng|bánh căn|cao lầu|bánh cuốn/iu, 'Cà phê & Chill': /cà phê|cafe|café/iu,
  'Đi tự túc': /tự túc|đi bộ/iu, 'Tiết kiệm': /tiết kiệm|miễn phí/iu, 'Lưu trú': /lưu trú|khách sạn|homestay/iu, 'Săn mây': /săn mây/iu,
  'Thiên nhiên': /thiên nhiên|săn mây/iu, 'Văn hóa': /văn hóa/iu,
};
const regions = ['Miền Bắc', 'Miền Trung', 'Miền Nam', 'Quốc tế'];

// Permissions, text matching and local filters can leave a page empty.
// Look ahead once. After that only the reader can request another page.
function useFirstPageLookahead<T>(page: ReturnType<typeof usePaged<T>>, needed: boolean) {
  const { cursor, depth, loading, error, more } = page;
  const active = Boolean(needed && cursor && depth === 0 && !loading && !error && !more.error);
  useEffect(() => {
    if (active && !more.pending) void more.run(undefined);
  }, [active, more]);
  return active;
}

// History entries survive a hard reload. Only reuse their feed order within this document.
const discoveryVisit=discoveryVisitId();
export function ExplorePage() {
  const rememberLink=useReadingReturn();
  const t = useTranslate();
  const english=useLanguage(s=>s.language==='en');
  const draft = useWorkspace(state => state.explore);
  const set = useWorkspace(state => state.update);
  const restore = useRef(draft.scrollTop);
  // A long feed can leave the document scrolled by the height of the
  // utility bar while the first exploration results are still loading.
  const navigation=useNavigationType();
  const visit=useLocation();
  const [freshVisit]=useState(()=>navigation==='PUSH' && !draft.scrollTop && !visit.hash &&
    !useWorkspace.getState().readingReturns.has(visit.key));
  useLayoutEffect(()=>{
    if(freshVisit && window.scrollY>0)window.scrollTo({top:0,behavior:'instant'});
  },[freshVisit]);
  const selectedResult=useRef(draft.scrollTop?useWorkspace.getState().resultAnchor:null);
  const stopAlign=useRef<(()=>void)|undefined>(undefined);
  useLayoutEffect(()=>()=>stopAlign.current?.(),[]);
  const anchor = useRef<ReturnType<typeof postAnchor>>(undefined);
  const [hidden, setHidden] = useState(() => globalThis.document?.hidden ?? false);
  const savedLeft = useRef(draft.placesLeft);
  const {open:expanded,change:setExpanded}=usePageLayer('filters');
  const [showChoices,setShowChoices]=useState(false);
  const [openConditions,setOpenConditions]=useState('');
  const filtersRow = useRef<HTMLDivElement>(null);
  const placesTab = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState(draft.query.trim());
  const areas = useResource<{items: Pick<CatalogPlace, 'destination'|'region'>[]}>(expanded || query ? '/v1/place-areas' : null);
  const { state } = visit;
  const filter = draft.filter || filters[0];
  const interest = interests[draft.interest];
  const budget = filter==='Cẩm nang' ? draft.guideBudget : 0;
  const entry = pageEntry(visit);
  useEffect(()=>{
    const save=(event:PageTransitionEvent)=>{
      if(event.persisted)return;
      const {actor,explore,explorePin,comparison}=useWorkspace.getState();
      saveExploreReload(actor,entry,explore,explorePin?.entry===entry?explorePin:null,comparison);
    };
    window.addEventListener('pagehide',save);
    return ()=>window.removeEventListener('pagehide',save);
  },[entry]);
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
  // Price metadata belongs to the specific venue, never the parent of an
  // editorial suggestion. Ask the existing catalog for venue candidates.
  const priceIntent=tripIntent(query);
  const placeQuery=venueText(priceIntent,query);
  const venueLimit=priceIntent.venueLimit;
  const strict=venueLimit!==undefined && strictBudget(priceIntent);
  const showPosts = filter === 'Bài viết' || filter === 'Tất cả';
  const signedIn = useSession(session=>session.verified && !!session.user);
  const choices=useDiscoveryChoices(signedIn && !hidden);
  const preferencesFailed=choices.query.refreshing ? undefined : choices.query.error;
  // Keep public reads parallel, but present no results until this session's
  // exclusions are verified. The map and the places-only tab share this gate.
  const choicesBlocked=signedIn && (!choices.value || choices.query.refreshing);
  const wide=useSideMap();
  const map=usePageLayer('map');
  const [sideMap,setSideMap]=useState(wide && position?.entry===entry && !!position.open && !map.open);
  // Resizing only changes the layout. A desktop map stays open with
  // its selected pin and never adds history entries during a resize.
  const mapOpen=map.open || sideMap;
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
  // Preference writes change both the round and the feed session. Wait
  // for the new version before requesting a page that would be discarded.
  const stream=usePaged<Suggestion>(dynamic && !hidden && !choicesBlocked?endpoint('/v1/discovery',
    {...editionUI?{round:feedTopic?0:epoch,...(feedTopic?{topic:feedTopic}:{}),...(discoveryCloud?{limit:12}:{})}:{leading:matchMedia('(max-width:767px)').matches?'2':'4'},
      session:discoveryVisit+'_'+entry+'_'+(editionUI?'v2':epoch)+'_'+(choices.value?.version??0)}):null,'checked',depth?.posts);
  const placesPage = usePaged<CatalogPlace>(dynamic || filter === 'Cẩm nang' || filter === 'Bài viết' ? null : endpoint('/v1/places', {...criteria,query:placeQuery,discovery:filter==='Tất cả'?1:'places'}), false, depth?.places);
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
  // Also recheck a withdrawal in another visible window without waiting for a focus change.
  useGuideRecheck(!hidden && (dynamic || filter==='Cẩm nang' || filter==='Tất cả'),()=>{
    if(dynamic && stream.items.some(entry=>entry.kind==='guide')){
      stream.discard();stream.refresh();
    }else if(!dynamic && guides.items.length){
      guides.discard();guides.refresh();
    }
  },true);
  // In split view the other window can withdraw a post while this document
  // stays visible. Ordinary tab switches already reload via usePageVisibility.
  const recheckWindow=useEffectEvent(()=>{
    if(hidden || document.hidden)return;
    if(dynamic){
      if(!stream.loading && stream.items.some(entry=>entry.kind!=='place')){
        stream.discard();stream.refresh();
      }
      return;
    }
    for(const list of [legacyPosts,guides]){
      if(!list.loading && list.items.length){list.discard();list.refresh()}
    }
  });
  useEffect(()=>{
    let away=false;
    function blur(){away=!document.hidden}
    function reset(){away=false}
    function focus(){if(away)recheckWindow();reset()}
    window.addEventListener('blur',blur);
    window.addEventListener('focus',focus);
    document.addEventListener('visibilitychange',reset);
    return ()=>{
      window.removeEventListener('blur',blur);
      window.removeEventListener('focus',focus);
      document.removeEventListener('visibilitychange',reset);
    };
  },[]);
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
  const recoverSearch=()=>{
    if(hidden)return;
    // Recover only failed reads. Preserve healthy pages, pagination and scroll.
    if(choices.query.error)choices.retry();
    for(const resource of [areas,places,placesPage,guides,legacyPosts,stream]){
      if(resource.error && !resource.loading)resource.refresh();
    }
  };
  const offline=useDisconnected(recoverSearch);
  const allFailed=filter==='Tất cả' && !mapOpen && !area && !draft.destination && !interest &&
    (offline || !!(dynamic?stream.error:(placesPage.error && posts.error && guides.error)));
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
    if(value.query!==undefined && value.query!==draft.query)setPin(undefined);
    restore.current = 0;
    anchor.current = undefined;
    savedLeft.current = 0;
    setListTop(0);
    setZoom(0);setOffset(undefined);
    set('resultAnchor',null);
    set('exploreReading',null);
    set('explore', { ...useWorkspace.getState().explore, placesLeft: 0, scrollTop: 0, ...value });
  };
  const [pin, setPin]=useState(position?.entry===entry ? position.id : undefined);
  const [cities,setCities]=useState<{query:string;items:CatalogPlace[]}>();
  const showWorld=!hidden && !choicesBlocked && !choices.query.loading && !draft.destination && !interest && (filter==='Tất cả'||filter==='Địa điểm');
  const [restored]=useWorldPlaces(showWorld && draft.query.trim()?[pin]:[]);
  // A detail page can unmount the atlas. The grid position is distinct
  // from the current map scroll and belongs to this history entry.
  const [listTop,setListTop] = useState(position?.entry===entry && position.open ? position.listTop : 0);
  const [offset,setOffset]=useState(position?.entry===entry?position.offset:undefined);
  const [compactMap,shrinkMap]=useState(position?.entry===entry && !!position.compactMap);
  const dragStart=useRef<number|undefined>(undefined);
  const dragged=useRef(false);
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
  useFirstPageLookahead(result, Boolean(interest && !settling && !matches.length));
  const guideSearch = filter === 'Cẩm nang' && searching;
  const emptyGuides = !hidden && !choicesBlocked && !settling && !matchingGuides.length;
  const {scanning:checkingGuides,stalled:stuckGuides}=useEmptyPages(guides,
    Boolean(emptyGuides && !offline && (filter==='Cẩm nang' || interest || budget)));
  const titleHit=query && matchingGuides.some(g=>searchText(g.title)===searchText(query));
  const guideGap = Boolean(guideSearch && emptyGuides && guides.data && !guides.loading && !guides.error && !guides.more.error);
  const clearGuideFilters = guideGap && !guides.cursor && filterCount>0;
  // An exact city query already has a clearable destination beside the map.
  // Keep the individual terms whenever the search also includes other criteria.
  const mapArea = mapOpen && draft.destination && searchText(draft.destination)===searchText(query);
  const singleArea = (guideSearch || filter==='Địa điểm' || mapArea) && intent.parts.length === 1 && intent.parts[0].kind === 'area'
    && searchText(intent.parts[0].label) === searchText(query);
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
  // Prefer existing matches in the mixed view. The dedicated tabs can
  // encounter empty pages even without a search term.
  const needOlder = filter==='Bài viết' || (searching && !result.loading && !matches.length && !matchingGuides.length && !guides.loading);
  const {scanning,stalled:stuckPosts}=useEmptyPages(legacyPosts,Boolean(needOlder && showPosts && !offline &&
    !choicesBlocked && !hidden && !settling && !places.loading && !places.error && !matchingPosts.length));
  const restart=(refresh:()=>void)=><button type="button" className="tm-inline-action"
    onClick={refresh}>{t('Kết quả bị lặp. Tải lại từ đầu')}</button>;
  // A guide or post title isn't a new destination. Keep a way to remove
  // an interest on empty place results without turning the title into a stop.
  const noStories = !matchingGuides.length && !matchingPosts.length && !guides.loading && !posts.loading && !scanning && !guides.cursor && !posts.cursor && !guides.error && !posts.error;
  const offerManual = !intentSearch && (filter === 'Địa điểm' || noStories);
  useSelectionMotion(filtersRow, filter);
  const refine = <span className="tm-actions">
    {query && <button type="button" className="tm-inline-action" onClick={()=>{changeFilter({query:''});document.querySelector<HTMLInputElement>('.tm-explore-search input')?.focus()}}>{t('Đổi từ khóa')}</button>}
    {!!filterCount && <button type="button" className="tm-inline-action" onClick={()=>changeFilter({destination:'',interest:'',guideBudget:0})}>{t('Bỏ điều kiện phụ')}</button>}
    {!query && !filterCount && <button type="button" className="tm-inline-action" onClick={()=>changeFilter({filter:'Tất cả'})}>{t('Xem gợi ý của TripMate')}</button>}
  </span>;
  useLayoutEffect(() => {
    if (!hidden && !choicesBlocked && !places.loading && !result.loading && !guides.loading && !posts.loading && !result.error && !guides.error && !posts.error && restore.current > 0) {
      returnToResults(restore.current, anchor.current);
      if(selectedResult.current){
        stopAlign.current=alignResult(selectedResult.current);
        selectedResult.current=null;
      }
      anchor.current = undefined;
      restore.current = 0;
    }
  }, [hidden, choicesBlocked, places.loading, result.loading, guides.loading, posts.loading, result.error, guides.error, posts.error]);
  useLayoutEffect(() => {
    const filters = filtersRow.current;
    const left=useWorkspace.getState().explore.filtersLeft;
    if (filters && left) filters.scrollLeft=left;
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
    // The refresh button and the selected chip change size together. Read
    // their final positions once instead of observing the row and its children
    // during the same WebKit layout pass.
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        revealFilter(row, row.querySelector('[aria-pressed="true"]'));
      });
    };
    schedule();
    window.addEventListener('resize', schedule);
    document.fonts?.addEventListener('loadingdone', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      document.fonts?.removeEventListener('loadingdone', schedule);
    };
  }, [expanded, filter, english, dynamic, feedTopic, mapOpen, choicesBlocked, hidden, wide]);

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
  const targetCity=intent.locations[0]??draft.destination;
  const suggestName=!!targetCity && intent.locations.length<=1 && !hidden && !choicesBlocked && !settling &&
    !!result.data && !result.cursor && !result.error && !matches.length && !interest && !area &&
    !intent.rain && !intent.near && intent.days===undefined && intent.subject.length>=4 &&
    (intent.max===undefined || venueLimit!==undefined) && (!draft.destination || targetCity===draft.destination);
  const nearbyNames=useResource<{items:CatalogPlace[]}>(suggestName ?
    endpoint('/v1/places',{destination:targetCity,discovery:'places'}) : null);
  const spellings=suggestName?spellingOptions(arrange(nearbyNames.data?.items??[],'place',p=>[p.name+' '+p.category]),intent.subject,targetCity):[];
  if(venueLimit!==undefined){
    const score=(p:CatalogPlace)=>{
      const row=!p.match && cafeCurrent() && cafeListing(p.id);
      return !row?2:row.high*1000<=venueLimit?0:row.low*1000<=venueLimit?1:3;
    };
    ordered.sort((a,b)=>score(a)-score(b));
  }
  const ranked=hidden || choices.query.loading || choicesBlocked?[]:ordered.filter(place=>!place.match);
  // Recall only the count we actually displayed. Switching to Posts must
  // not trigger an extra places request or claim a total beyond one page.
  const criteriaKey=JSON.stringify([query,draft.destination,draft.interest]);
  const [seenPlaces,rememberCount]=useState<{key:string;count:number;more:boolean}>();
  const priorPlaces=seenPlaces?.key===criteriaKey ? seenPlaces : undefined;
  const postSubject=draft.destination || (intent.parts.length===1 && intent.parts[0].kind==='area'?intent.parts[0].label:query);
  // Avoid zooming out across continents when multiple cities share a name.
  // An OSM result is only selectable after its explicit import in WorldSearch.
  const candidates=showWorld && cities?.query===draft.query?cities.items:[];
  const worldPin=restored ?? candidates.find(item=>item.id===pin) ??
    (!ranked.some(item=>hasCoordinates(item.coordinates))?candidates[0]:undefined);
  const mapPlaces=worldPin?[worldPin]:ranked;
  // Keep the complete set of pins for a stable camera. Re-evaluate only the
  // permitted items we have loaded as more pages arrive or access changes.
  const scoped=choicesBlocked || hidden?[]:area?ranked.filter(place=>inMapArea(place.coordinates,area)):ordered;
  const nearParts=query?.trim().split(/\s+g[ầa]n\s+/iu);
  const retryArea=nearParts?.length===2 && intent.near && !settling && !ranked.length && !placesPage.error &&
    !placesPage.loading && !choicesBlocked && !hidden && !allFailed && intent.locations.length<2
      ? [...new Set([nearParts[0].trim(),intent.locations[0]].filter(Boolean))].join(' ') : '';
  const landmark=!settling && intent.near && ranked[0]?.nearby?.anchor;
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
  const selectedPin=mapPlaces.find(place=>place.id===pin && hasCoordinates(place.coordinates))?.id ?? mapPlaces.find(place=>hasCoordinates(place.coordinates))?.id;
  // Match the history entry, so Back from a save, detail or planner restores the same pin.
  useEffect(() => {
    if (!hidden && !settling && (selectedPin || pin || bounds || position?.entry===entry)) set('explorePin', {entry, id:selectedPin??pin??'', open:mapOpen, listTop, zoom,offset,compactMap,area:bounds});
  }, [hidden, entry, selectedPin, mapOpen, settling, listTop, zoom,offset,compactMap, bounds,pin,position?.entry,set]);
  const mapped=filter!=='Cẩm nang' && filter!=='Bài viết' && !!selectedPin;
  // Re-align only when geometry changes, never while reading the list. Do
  // not bring a map back into view once the user has scrolled past it.
  useLayoutEffect(()=>{
    if(!mapped || !mapOpen || wide || hidden)return;
    const atlas=document.querySelector<HTMLElement>('.tm-discover-page>.tm-atlas');
    if(!atlas)return;
    function align(){
      if(!atlas?.isConnected)return;
      const {top,bottom,height}=atlas.getBoundingClientRect();
      const bar=document.querySelector('.tm-mobile-utility')?.getBoundingClientRect();
      const dock=document.querySelector('.tm-mobile-bottom')?.getBoundingClientRect();
      const high=Math.max(0,bar?.bottom??0);
      const low=dock?.height ? Math.min(window.innerHeight,dock.top-6) : window.innerHeight;
      if(bottom<=high || top>=low || !height)return;
      const next=Math.max(high,Math.min(low-height,top));
      if(Math.abs(top-next)>1)window.scrollBy({top:top-next,behavior:'instant'});
    }
    // A queued frame used to leave live controls underneath the navigation
    // for one paint. A scroll offset does not change the observed box size.
    const resize=new ResizeObserver(align);
    resize.observe(atlas);
    window.addEventListener('resize',align);
    align();
    return ()=>{resize.disconnect();window.removeEventListener('resize',align)};
  },[mapped,mapOpen,wide,hidden,compactMap]);
  const closingAtlas = useRef(mapOpen);
  useLayoutEffect(()=>{
    if(mapOpen){closingAtlas.current=true;return}
    if(!closingAtlas.current)return;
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
    if(map.open || (!wide && !sideMap))map.change(open,map.top==='compare');
    else setSideMap(open);
    if(!open)setSideMap(false);
    if(open)requestAnimationFrame(()=>window.scrollTo(0,0));
  }
  function focusPlace(id:string){
    setPin(id);setOffset(undefined);
    toggleMap(true);
    requestAnimationFrame(()=>document.querySelector('.tm-discover-page .tm-atlas')?.scrollIntoView({block:'nearest'}));
  }
  const nearbyGroup=!!landmark && scoped.length>0 && scoped.every(p=>p.nearby && hasCoordinates(p.coordinates));
  const around=nearbyGroup && !mapOpen && !dynamic && !localPosts.length && !localGuides.length;
  // Split an exact category lookup into places and reading. Don't re-rank
  // guides, posts, named matches, nearby searches or personal recommendations.
  const direct=area?scoped:ranked;
  const category=direct[0] && searchText(direct[0].category);
  const city=direct[0] && searchText(direct[0].destination);
  const cityQuery=!!city && (term===category+' '+city || term===city+' '+category) &&
    direct.every(p=>searchText(p.destination)===city);
  const directory=companionEnabled && searching && !dynamic && !landmark && !mapOpen &&
    !!term && (direct.every(p=>!p.nearby && p.category==='Cà phê' && !!cafeListing(p.id)) || cityQuery || category===term || intent.subject==='cafe' || venueLimit!==undefined) && direct.length>1 &&
    direct.every(p=>hasCoordinates(p.coordinates) && searchText(p.category)===category) &&
    !scoped.some(p=>p.match?.scope==='here');
  const [subject,originText,extraOrigin]=query.normalize('NFC').split(/(?:^|\s)g(?:ầ|a)n\s/iu);
  const clearOrigin=()=>changeFilter({query:subject.trim()});
  // On a narrow screen the full landmark is already the results heading.
  // Only abbreviate an exact match, never a partial or ambiguous query.
  const scope=around && landmark && subject.trim() && originText && extraOrigin===undefined &&
    searchText(originText)===searchText(landmark) &&
    scoped.every(place=>place.destination===scoped[0].destination && place.nearby?.anchor===landmark)
    ? scoped[0].destination : undefined;
  const needHotel=!!subject.trim() && !!originText && /^(khach san|khach san cua (toi|minh)|hotel|my hotel)$/.test(searchText(originText)) && !landmark;
  const compactWorld=nearbyGroup || retryArea || directory;
  const worldwide=showWorld && <WorldSearch query={draft.query} compact onCities={setCities}
    activePin={mapOpen?selectedPin:undefined} onMap={place=>{
      setBounds(undefined);setZoom(0);focusPlace(place.id);
    }}/>;
  // Return to the same reading shelf, but never carry its contents across searches.
  const reading=useWorkspace(s=>s.exploreReading);
  const pair=useWorkspace(s=>s.comparison);
  const compare=searching && !dynamic && !settling && !hidden && !choicesBlocked && !choices.query.loading &&
    <ComparePlaces initialLimit={venueLimit} strict={strict} key={'compare:'+query} chosen={pair.query===query?pair.ids:[]} choose={ids=>set('comparison',{query,ids})} places={directory?direct:scoped} directory={directory} focus={focusPlace} sideMap={wide || mapOpen} add={signedIn?planPin:undefined}/>;
  return <section onClickCapture={rememberLink} className="tm-screen tm-discover-page" data-searching={!!draft.query.trim() || undefined} data-atlas={mapped && mapOpen} data-compact-map={compactMap}>
    <header className="tm-page-header tm-explore-header"><h1>{t("Khám phá")}</h1>
      {filter!=='Bài viết' && filter!=='Cẩm nang' && <button disabled={!mapped && !mapOpen} type="button" className="tm-atlas-toggle" aria-label={t(mapOpen?'Ẩn bản đồ':'Xem bản đồ')} aria-expanded={mapOpen} onClick={()=>toggleMap(!mapOpen)}>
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
          {scope && <span className="tm-search-scope" aria-hidden="true">
            <span>{subject.trim()}</span><span><MapPin size={14}/>{scope}</span>
          </span>}
          <input type="search" spellCheck={false} aria-label={t("Tìm kiếm trên TripMate")} placeholder={!wide && filter === 'Tất cả' ? t("Tìm nơi, món ăn…") : filter === 'Bài viết' ? t("Tìm trong bài viết…") : filter === 'Cẩm nang' ? t("Tìm cẩm nang…") : filter === 'Tất cả' ? t(!mapOpen?'Tìm điểm đến, món ăn, trải nghiệm':'Tìm nơi, món ăn…') : t("Tìm địa điểm…")} maxLength={100}
            enterKeyHint="search" autoComplete="off" onFocus={()=>setTyping(true)}
            onBlur={event=>{if(!event.relatedTarget?.closest('.tm-search-ideas'))setTyping(false)}}
            onKeyDown={event=>{
              if(event.key==='Enter' && !event.nativeEvent.isComposing)event.currentTarget.blur();
              if(event.key==='Escape' && !event.currentTarget.value)event.currentTarget.blur();
            }}
            value={draft.query} onPaste={event=>{if(interceptLink(event.clipboardData.getData('text/plain')))event.preventDefault();}}
            onChange={event=>{if(!interceptLink(event.target.value)){
              if(!event.target.value)setTyping(true);
              previewPin(undefined);changeFilter({query:event.target.value});
            }}} />
        </label>
        {draft.destination && <button className="tm-clear-area" type="button" onClick={()=>changeFilter({destination:''})}
          aria-label={t("Bỏ lọc")+' · '+draft.destination}>{t(draft.destination)} ×</button>}
      </div>
    </header>
    {mapped && mapOpen && <TravelMap explore compact={compactMap} searchArea={worldPin?undefined:applyBounds} appliedArea={area} places={mapPlaces} selected={selectedPin} choose={id=>{
        if(area && !included.has(id))setBounds(undefined);
        setPin(id);setOffset(undefined);
      }} offsetView={offset} onOffset={setOffset} zoomLevel={zoom} onZoom={setZoom}
      actions={signedIn && !hidden && selectedPin && <div className="tm-pin-actions">
        <SaveButton key={selectedPin} compact onMap kind="place" id={selectedPin}/>
        <button type="button" className="tm-icon-button tm-add-pin" aria-haspopup="dialog" aria-label={t("Thêm vào chuyến đi")} title={t("Thêm vào chuyến đi")}
          onClick={()=>{
            const point=mapPlaces.find(item=>item.id===selectedPin);
            if (!point) return;
            planPin(point);
          }}><Plus size={19}/></button>
      </div>}/>}
    {pasted!==undefined && (allowPins ? <MapImport pin={pasted} close={()=>previewPin(undefined)}/> :
      <p role="alert">{t('Hãy tìm theo tên nơi hoặc dán liên kết bài viết, địa điểm TripMate.')}</p>)}
    {signedIn && !choicesBlocked && planningPin && <AddPlaceToTrip place={planningPin} close={()=>planPin(undefined)}/>}
    <div className="tm-screen-body tm-discovery-content tm-stack" onClickCapture={event=>{
      const row=(event.target as Element).closest<HTMLElement>('[data-result]');
      if(row?.dataset.result)set('resultAnchor',{id:row.dataset.result,top:row.getBoundingClientRect().top});
    }}>
      {mapped && mapOpen && !wide && <button type="button" className="tm-resize-map" aria-expanded={!compactMap}
        onPointerDown={event=>{
          if(!event.isPrimary)return;
          dragged.current=false;
          dragStart.current=event.clientY;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={event=>{
          if(!event.isPrimary || dragStart.current==null)return;
          const distance=event.clientY-dragStart.current;
          dragStart.current=undefined;
          if(Math.abs(distance)>26){dragged.current=true;shrinkMap(distance<0)}
        }}
        onPointerCancel={()=>{dragStart.current=undefined}}
        onClick={event=>{
          // Touch browsers dispatch click after pointerup. Moving the list
          // during pointerup can activate the link that just moved under it.
          if(!event.detail || !dragged.current)shrinkMap(value=>!value);
          dragged.current=false;
        }}>
        {t(compactMap?'Mở rộng bản đồ':'Mở rộng danh sách')}
      </button>}
      {needHotel && !settling && <button type="button" className="tm-hotel-prompt" onClick={()=>{
        const input=document.querySelector<HTMLInputElement>('.tm-explore-search input');
        input?.focus();
        input?.setSelectionRange(draft.query.lastIndexOf(originText),draft.query.length);
      }}><MapPin size={18} aria-hidden/>{english?'Which hotel are you near?':'Bạn đang ở gần khách sạn nào?'}</button>}
      <div id="explore-filters" className="tm-filter-bar" data-expanded={expanded}>
        <div className="tm-filter-line">
        <div ref={filtersRow} className="tm-actions tm-explore-filters" role="group"
          onFocus={event => revealFilter(event.currentTarget, event.target)} aria-label={t("Loại nội dung")}>
          {filters.slice(0,4).map((name,index)=>{
            const FilterIcon=filterIcons[index];
            return <button key={name} ref={name==='Địa điểm'?placesTab:undefined} type="button" className="tm-chip" aria-pressed={filter===name}
            onClick={event=>{
              if(filtersRow.current)revealFilter(filtersRow.current,event.currentTarget);
              const next=filter===name?'Tất cả':name;
              if(next==='Bài viết'){
                rememberCount(searching && !area && !settling && ranked.length && !result.loading
                  ? {key:criteriaKey,count:ranked.length,more:Boolean(result.cursor)} : undefined);
              }
              changeFilter({filter:next,guideBudget:next==='Cẩm nang'?budget:0});
            }}><span className="tm-selection" aria-hidden="true"/><FilterIcon className="tm-filter-symbol" size={17} aria-hidden="true"/>{t(name)}</button>;
          })}
        </div>
        {!dynamic && !mapOpen && !choicesBlocked && !hidden && (filter==='Tất cả' || filter==='Địa điểm') &&
          <DataSuggestions query={draft.query}/>}
        {dynamic && !feedTopic && !hidden && !choicesBlocked && <button className="tm-refresh-order" type="button"
          aria-label={t(stream.loading?'Đang tải…':'Làm mới gợi ý')} title={t('Làm mới gợi ý')}
          disabled={stream.loading || stream.more.pending} aria-busy={stream.loading} onClick={refreshStream}>
          <RefreshCw size={17} aria-hidden="true"/><span>{t(stream.loading?'Đang tải…':'Làm mới gợi ý')}</span>
        </button>}
        </div>
        {expanded && <Modal sheet title={t('Bộ lọc')} className="tm-filter-sheet" close={()=>setExpanded(false)}>
          <div className="tm-explore-search"><label>{t('Điểm đến')}
            <select aria-label={t("Điểm đến")} value={draft.destination} onChange={event => changeFilter({ destination: event.target.value })}>
          <option value="">{intent.locations.length
            ? (english?'From search · ':'Theo từ khóa · ')+intent.locations.join(', ')
            : t("Mọi điểm đến")}</option>
          {draft.destination && !destinationPresent && <option value={draft.destination}>{draft.destination}</option>}
          {regions.map(region => <optgroup key={region} label={t(region)}>
            <option value={region}>{t(region)}</option>
            {destinations.filter((place, i, all) => place.region === region && all.findIndex(p => p.region === region && p.destination === place.destination) === i).map(place =>
              <option key={place.destination} value={place.destination}>{place.destination}</option>)}
          </optgroup>)}
        </select>
          {draft.destination && intent.locations.length>0 && !intent.locations.includes(draft.destination) &&
            <small role="status">{english?'Within this area, matching ':'Trong khu vực này, tìm theo '}{intent.locations.join(', ')}</small>}
          </label></div>
          <div role="group" aria-label={t('Gu du lịch')} className="tm-interest-row">
          <strong>{t('Bạn muốn thử gì?')}</strong>
          {filters.slice(4).map(name=>
            <button key={name} type="button" className="tm-chip" aria-pressed={draft.interest===name}
              onClick={()=>{changeFilter({interest:draft.interest===name?'':name});setExpanded(false)}}>
              {t(name)}{name===draft.interest && ' ×'}
            </button>)}
          </div>
          <DiscoveryChoices expanded={showChoices} choices={choices} authors={choicesBlocked?[]:authors}/>
          <button type="button" className="tm-button tm-primary" onClick={()=>setExpanded(false)}>{t('Xem kết quả')}</button>
        </Modal>}
        {interest && <div className="tm-interest-row"><button type="button" aria-pressed="true" onClick={()=>changeFilter({interest:''})}>{t(draft.interest)} ×</button></div>}
        {filter==='Cẩm nang' && <label className="tm-guide-budget">
          <span>{t('Ngân sách chuyến đi')}</span>
          <select aria-label={t('Ngân sách chuyến đi')+' · '+t('Chi phí tối đa mỗi chuyến')} value={budget} onChange={event=>changeFilter({guideBudget:Number(event.target.value)})}>
            <option value="0">{t("Không giới hạn")}</option>
            {[1000000,2000000,5000000,10000000].map(limit=><option key={limit} value={limit}>{limit.toLocaleString('vi-VN')} ₫</option>)}
          </select>
          {!!budget && <small>{t('Ẩn cẩm nang vượt mức hoặc chưa ghi chi phí.')}</small>}
        </label>}
        {filterCount>0 && !clearGuideFilters && <button className="tm-inline-action tm-reset-discovery" type="button"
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
      {!hidden && preferencesFailed && <section className="tm-choice-outage">
        <p role="alert">{t('Chưa tải được tùy chọn của bạn')}</p>
        <div className="tm-actions">
          <button type="button" className="tm-button" disabled={!choices.canRetry} onClick={choices.retry}>{t('Thử lại')}</button>
          {filter!=='Địa điểm' && <button type="button" className="tm-inline-action" disabled={!choices.canRetry} onClick={()=>{
            changeFilter({filter:'Địa điểm'});choices.retry();
          }}>{t('Chỉ xem địa điểm')}</button>}
        </div>
      </section>}
      {!hidden && choicesBlocked && !preferencesFailed &&
        <p className="tm-muted" role="status">{t('Đang tải tùy chọn của bạn…')}</p>}
      {!hidden && !choicesBlocked && <>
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
      {landmark && !around && <div className="tm-search-landmark">
        <svg aria-hidden="true" width="38" height="38" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.55">
          <circle cx="20" cy="22" r="15" strokeDasharray="2 3.2"/>
          <path d="M20 28c-2.8-3.4-8-8.2-8-13a8 8 0 0 1 16 0c0 4.8-5.2 9.6-8 13Z" fill="var(--tm-paper)"/>
          <circle cx="20" cy="15" r="2.9" fill="currentColor"/>
          <path d="M14 30q6 2 12 0" strokeLinecap="round"/>
        </svg>
        <div className="tm-landmark-name"><strong>{landmark}</strong><small>
          {nearbyGroup && <>{scoped.length} {t('địa điểm')} · </>}{t('Bán kính 2 km')}
        </small></div>
        {nearbyGroup && compare}
        <button type="button" className="tm-clear-landmark" aria-label={t('Bỏ mốc tìm kiếm')+' · '+landmark}
          onClick={clearOrigin}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="m5 5 10 10M5 15 15 5"/></svg>
        </button>
      </div>}
      {retryArea && nearParts && <section className="tm-anchor-retry">
        <div><MapPin size={18} aria-hidden/><strong>{nearParts[1]}</strong></div>
        <p>{english?'No nearby matches for this pin.':'Chưa có kết quả quanh mốc này.'}</p>
        <button type="button" onClick={()=>changeFilter({query:retryArea})}>{english?'Try':'Thử tìm'} “{retryArea}”</button>
      </section>}
      {titleHit && !settling && <small role="status" className="tm-muted">{t('Khớp tên cẩm nang')}</small>}
      {!titleHit && !retryArea && !landmark && !singleArea && !settling && query && !!intent.parts.length && <>
        <button type="button" className="tm-conditions-toggle" aria-controls="search-conditions" aria-expanded={openConditions===query}
          onClick={()=>setOpenConditions(openConditions===query?'':query)}>
          {english?'Filters':'Bộ lọc'} ({intent.parts.length}) <ChevronDown size={16} aria-hidden/>
        </button>
        <div id="search-conditions" className="tm-understood" role="group" aria-label={t('Điều kiện tìm kiếm')}>
        {intent.parts.map(({kind,label,remove},i)=><button type="button" className="tm-chip" key={i}
          aria-label={t('Bỏ điều kiện')+' · '+label}
          onClick={()=>changeFilter({query:remove})}>{kind==='area' && <MapPin size={15}/>}{label} ×</button>)}
        {intent.max!==undefined && <label className="tm-price-scope">
          <select aria-label={english?'Price applies to':'Phạm vi mức chi'} value={intent.perPerson?'person':'trip'}
            onChange={event=>changeFilter({query:switchScope(intent,event.target.value==='person')})}>
            <option value="person">{intent.dish?(english?'Per serving':'Mỗi phần'):english?'Per person':'Mỗi người'}</option>
            <option value="trip">{english?'Whole trip':'Cả chuyến'}</option>
          </select>
          <ChevronDown size={16} aria-hidden/>
        </label>}
        {intent.locations.length>1 ? <p>{t('Chọn một khu vực để tìm đúng trải nghiệm.')}</p> :
        intent.near ? <p>{t(ranked.length?'Trong 2 km tính từ ghim, theo đường thẳng.':'Chưa có khoảng cách đường đi từ điểm này. Bỏ điều kiện gần để xem thêm gợi ý.')}</p> :
        intent.rain ? <p>{t(showSample || ranked.length?'Đây là gợi ý trong nhà. Hãy kiểm tra thời tiết trước khi đi.':'Chưa có thông tin xác nhận nơi phù hợp khi mưa. Bạn có thể bỏ điều kiện thời tiết.')}</p> :
        venueLimit!==undefined && filter!=='Cẩm nang' ? null :
        intent.perPerson ? <p>{t('Cẩm nang ghi chi phí cả chuyến. Chưa đủ dữ liệu để tính cho mỗi người.')}</p> :
        intent.max!==undefined ? <p>{t('Chỉ xét cẩm nang có mức chi cả chuyến được khai báo bằng VND.')}</p> :
        intent.days!==undefined && <p>{t('Đối chiếu số ngày trong lịch mẫu. Số đêm và chỗ ở cần kiểm tra riêng.')}</p>}
        </div>
      </>}
      {!hidden && !choicesBlocked && !choices.query.loading && !settling && allFailed &&
        (!signedIn || choices.value) && <section className="tm-stack">
          <div role="alert" className="tm-message">
            <strong>{t('Chưa kết nối được. Bạn vẫn có thể xem lịch mẫu.')}</strong>
            {offline?<small>{t('Tự tìm lại khi có mạng.')}</small>:
              <button type="button" className="tm-button" onClick={recoverSearch}>{t('Thử lại')}</button>}
          </div>
          {!showSample && <SampleCollection allow={s=>!choices.value?.hidden.some(topic=>s.topics.includes(topic)) &&
            !choices.value?.dismissed?.some(key=>key.startsWith('place:') && key.slice(6).split('__').some(id=>s.places.includes(id)))}/>}
        </section>}
      {showSample && !choicesBlocked && !choices.query.loading &&
        <SampleCard key={'sample:'+query} sample={sample} budget={intent.max} showStart={scoped.some(place=>place.id===sample.pin)}/>}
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
      {!nearbyGroup && !directory && compare}
      {hidden || choicesBlocked ? null : settling || choices.query.loading || ((result.loading || guides.loading || posts.loading || (searching && places.loading)) &&
          (dynamic || (!scoped.length && !localGuides.length && !localPosts.length)))
        ? <div className="tm-discovery-wait" aria-label={t("Đang tải…")} role="status">{Array.from({length:10},(_,i)=><span key={i}/>)}</div>
        : <DiscoveryGrid venueLimit={venueLimit} directory={directory?{compare,reading:reading?.entry===entry && reading.query===query,showReading:open=>set('exploreReading',open?{entry,query}:null)}:undefined} vicinity={around?{clearOrigin,compare}:undefined} suggestions={dynamic?stream.items.filter(c=>c.kind==='post'?localPosts.includes(c.value):
            c.kind==='guide'?localGuides.includes(c.value):scoped.includes(c.value)):undefined} explain={c=>explain(c.display)} reasons={reasons} places={scoped} guides={localGuides} posts={localPosts} pin={mapOpen ? selectedPin : undefined}
            focusPin={focusPlace} add={signedIn ? planPin : undefined} searching={!!area || searching || mapOpen || filter!=='Tất cả'} query={query} reloadPosts={posts.refresh}/>}
      <div className="tm-result-sources" data-nearby={nearbyGroup || undefined} data-directory={directory || undefined}>
        {!hidden && !choicesBlocked && !settling && ranked.some(p=>p.id.startsWith("vn-")) && <MapCredits/>}
        {compactWorld && worldwide && <details key={query} className="tm-other-sources">
          <summary aria-label={t('Tìm thêm trên bản đồ')}><MapIcon size={17} aria-hidden/>{t(directory?'Tìm thêm trên bản đồ':'Tìm thêm')}</summary>
          {worldwide}
        </details>}
      </div>
      {!compactWorld && worldwide}
      {filter !== 'Cẩm nang' && filter !== 'Bài viết' && <section className="tm-stack">
        <Message error={allFailed?undefined:result.error} retry={result.refresh} />
        {!retryArea && !area && !worldPin && result.data && !settling && !matches.length && !result.cursor && <DestinationMatches query={interest || intentSearch ? '' : query} area={draft.destination} fallback={
          <div className="tm-manual-destination">
            {spellings.map(p=><button className="tm-inline-action" type="button" key={p.id}
              onClick={()=>changeFilter({query:[p.name,...intent.parts.filter(part=>part.kind!=='subject').map(part=>part.label)].join(' ')})}>
              <Search size={17} aria-hidden/>{english?'Did you mean':'Có phải'} {p.name} · {p.destination}?
            </button>)}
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
      {showGuides && <section className="tm-stack" data-guide-gap={guideGap || undefined}>
        <Message error={allFailed?undefined:guides.error} retry={guides.refresh} />
        {checkingGuides && <p role="status" className="tm-guide-scan">{t('Đang tìm cẩm nang…')}</p>}
        {guideGap && !checkingGuides &&
          <div className="tm-guide-lookup">
            <svg viewBox="0 0 88 60" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
              <path d="M8 11 32 5l24 7 24-6v42l-24 6-24-7-24 6Z"/>
              <path d="M32 5v42m24-35v42" opacity=".32"/>
              <path d="M15 41c8 0 6-14 14-14s12 13 21 11c7-1 8-9 15-10" strokeDasharray="2.5 4"/>
              <path d="M67 30c-1-2-6-6-6-10a6 6 0 0 1 12 0c0 4-5 8-6 10Z" fill="var(--tm-accent-ink)" stroke="none"/>
              <circle cx="67" cy="20" r="2.2" fill="var(--tm-paper)" stroke="none"/>
            </svg>
            <p role="status">{t(guides.cursor?'Chưa thấy trong các cẩm nang đã tải.':clearGuideFilters?'Chưa có cẩm nang thỏa các điều kiện này.':'Chưa có cẩm nang phù hợp.')}</p>
            {!guides.cursor && <><small className="tm-catalog-rule">{t('Chỉ tìm cẩm nang công khai đủ tiêu chí và cho phép đề xuất. Bài mới có thể đang đồng bộ.')}</small><Link to="/community" className="tm-inline-action">{t('Xem Cộng đồng')}</Link></>}
            {!guides.cursor && <button type="button" onClick={()=>{
              if(clearGuideFilters){
                changeFilter({guideBudget:0,interest:'',destination:''});
                filtersRow.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true});
                return;
              }
              changeFilter({filter:'Địa điểm'});
              placesTab.current?.focus({preventScroll:true});
            }}>{t(clearGuideFilters?(budget && filterCount===1?'Bỏ giới hạn chi phí':'Bỏ điều kiện phụ'):'Tìm địa điểm')}
              <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 10h14m-6-6 6 6-6 6"/>
              </svg>
            </button>}
          </div>}
        {filter === 'Cẩm nang' && !searching && guides.data && !matchingGuides.length && !checkingGuides && !guides.more.error && !guides.error && !guides.loading && !settling && <Empty>
          {t(guides.cursor?'Chưa thấy trong các cẩm nang đã tải.':'Chưa có cẩm nang để bạn đọc tại đây.')}<small className="tm-catalog-rule">{t('Chỉ tìm cẩm nang công khai đủ tiêu chí và cho phép đề xuất. Bài mới có thể đang đồng bộ.')}</small><Link to="/community" className="tm-inline-action">{t('Xem Cộng đồng')}</Link>{!guides.cursor && refine}
        </Empty>}
        {stuckGuides ? restart(guides.refresh) : !checkingGuides && <MoreResults page={guides} label={t("Tìm thêm cẩm nang")} />}
      </section>}
      {dynamic && !hidden && !choicesBlocked && <>
        <MoreResults page={stream} label={t('Xem thêm gợi ý')}/>
        {stream.data && !stream.cursor && !stream.loading && !stream.error &&
          <p className="tm-muted" role="status">{t('Bạn đã xem hết gợi ý. Thử tìm một điểm đến khác.')}</p>}
      </>}
      {showPosts && <section className="tm-stack">
        <Message error={allFailed?undefined:posts.error ?? places.error}
          retry={places.error ? places.refresh : posts.refresh} />
        {scanning && <p role="status" className="tm-muted">{t("Đang tìm trong các bài viết cũ hơn…")}</p>}
        {(filter === "Bài viết" || (posts.cursor && !matches.length && !matchingGuides.length)) && posts.data && !settling && !scanning && !places.loading && !places.error && !posts.error && !posts.loading && !posts.more.error && !matchingPosts.length && <Empty>{posts.cursor ? stuckPosts && t("Chưa có kết quả trong các bài đã tải.") : t(filterCount?'Chưa có bài viết thỏa các điều kiện này.':query?'Chưa tìm thấy bài viết phù hợp.':'Chưa có bài viết để bạn đọc tại đây.')}
          {posts.cursor && !stuckPosts && <small role="status" className="tm-catalog-rule">
            {postSubject ? (english
              ? `No posts about “${postSubject}” in the first ${posts.depth+1} pages.`
              : `Chưa thấy bài về “${postSubject}” trong ${posts.depth+1} trang đã tìm.`)
              : english?`Checked ${posts.depth+1} pages · No matches yet`:`Đã xem ${posts.depth+1} trang · Chưa có kết quả phù hợp`}
          </small>}
          {filter==='Bài viết' && searching && <button className="tm-inline-action" onClick={()=>changeFilter({filter:'Địa điểm'})}>
            <MapPin size={16} aria-hidden/>{english?'Show places':'Xem địa điểm'}{priorPlaces?' · '+priorPlaces.count+(priorPlaces.more?'+':''):''}
          </button>}
          {!searching && !posts.cursor && <small className="tm-catalog-rule">{t('Khám phá chỉ hiện bài công khai đủ thông tin và được phép đề xuất.')}</small>}
          <Link to="/community" className="tm-inline-action">{t('Xem Cộng đồng')}</Link>
          {!posts.cursor && refine}
          {!posts.cursor && searching && <button className="tm-button" onClick={() => changeFilter({ query: '', destination: '', filter: 'Bài viết',interest:'',guideBudget:0 })}>{t("Xem mọi bài viết")}</button>}
        </Empty>}
        {posts.cursor && searching && !scanning && matchingPosts.length>0 && <small>{t('Chỉ tìm trong các bài đã tải.')}</small>}
        {stuckPosts ? restart(posts.refresh) : !scanning && !settling && <MoreResults page={posts} label={t('Tìm thêm bài viết')} />}
      </section>}
      </>}
    </div>
  </section>;
}
