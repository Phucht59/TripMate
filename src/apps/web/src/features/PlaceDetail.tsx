import { postAnchor, returnToResults } from './resultScroll';
import {VisitorFacts} from './VisitorFacts';
import {companionEnabled} from '@/lib/companion';
import {useDesktop} from '@/lib/useDesktop';
import {HelpMenu} from './assistant/HelpMenu';
import {recordReturn} from '@/lib/returnSignals';
import {cafeListing,cafeCurrent} from './CafeFacts';
import {VisitEvidence} from './VisitEvidence';
import {visitReliability} from './visitReliability';
import {directionsTarget,factState,proofs,type VisitorPlace} from './placeVerification';
import { PinDirections } from './PinDirections';
import { PlaceDiscovery } from './PlaceDiscovery';
import { discoveryEnabled } from './Distribution';
import { DataSuggestions } from './DataSuggestions';
import { PlaceTopics,matchesTopic } from './PlaceTopics';
import { NoteActions } from './PersonalIdeas';
import {VenueChoices} from './VenueChoices';
import { useReadingReturn } from './useReadingReturn';
import { useSelectionMotion } from './useSelectionMotion';
import { enterCover } from './placeMotion';
import catalogImages from './catalog-images.json';
import { type EditorialPhoto,PlaceShortcuts,PlaceChapters,PlacePhoto,chapters,type Chapter } from './PlaceChapters';
import { StoryReader,StoryLink,useStory } from './PlaceStory';
import './place-reader.css';
import './travel-search.css';
import './place-overview.css';
import {Postcard} from './PlacePostcard';
import {PlaceCheckIn} from './PlaceCheckIn';
import './place-panels.css';
import { MapCredits } from './ComparePlaces';
import { ReportPost } from './FeedSafety';
import { OfferPlace } from './PlaceOffers';
import { useFeedVisibilitySignal } from '@/lib/feedVisibility';
import { useGuideRecheck } from '@/lib/guideAccess';
import { TravelMap } from './TravelMap';
import type { ReviewDraft } from '@/state/reviewRecovery';
import { usePageVisibility } from '@/lib/pageVisibility';
import { ShareDiscovery } from './ShareDiscovery';
import { useWorldPlaces } from '@/lib/world';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { useLanguage,useTranslate } from '@/lib/language';
import { useEffect,useLayoutEffect,useRef,useState,type ReactNode } from 'react';
import { NotebookPen, Route, MessagesSquare, Flag, Trash2, Clock3,Ticket,ChevronRight,ChevronDown,MessageCirclePlus,PenLine,ArrowRight,ArrowLeft,Expand,LayoutGrid,Map as MapIcon,MapPin,Plus,Star } from 'lucide-react';
import { Link,useLocation,useNavigate,useParams,useSearchParams } from 'react-router-dom';
import type { z } from 'zod';
import { visitLengths,type guideDetail,type placeReview,type ownReview } from '@tripmate/api-contract/social';
import { Message,Modal } from '@/components/tripmate/Controls';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { TripMateError,useCatalog,api,endpoint,useMutation,usePaged,readFeedPage,useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { type Post } from './PostCard';
import { AddPlaceToTrip } from './AddPlaceToTrip';
import { MoreResults } from './DiscoveryTiles';

type Guide = z.infer<typeof guideDetail>;
type Review = z.infer<typeof placeReview>;

function useVisitLabels() {
  const t = useTranslate();
  return {
    under30m: t('Dưới 30 phút'), '30mTo1h': t('30 phút – 1 giờ'),
    '1to2h': t('1–2 giờ'), '2to4h': t('2–4 giờ'), over4h: t('Trên 4 giờ'),
  };
}
type Place = CatalogPlace & VisitorPlace & {
  canonical?:string;
  gallery?:EditorialPhoto[];
  placeOffers?:true;
  notes?: import('@/components/tripmate/PlacePicker').PlaceNote[];
  sameArea?: Pick<CatalogPlace,'id'|'name'>[];
  photoCredit: { title: string; url: string; license: string; author: string };
};
function CoordinateArt({coordinates}:{coordinates:CatalogPlace['coordinates']}){
  // Distinct contour for each point without downloading a placeholder photo.
  const [lat,lon]=coordinates??[0,0];
  const x=Math.round(172+52*Math.cos(lon));
  const y=Math.round(87+16*Math.sin(lat));
  const turn=Math.round(38*Math.sin(lon+lat));
  return <figure className="tm-atlas-coordinate-art" aria-hidden="true">
    <svg viewBox="0 0 360 240" preserveAspectRatio="xMidYMid slice">
      {Array.from({length:18},(_,n)=><path key={n} fill="none" stroke="currentColor" strokeWidth=".85"
        d={'M-37 '+(15+n*13)+' Q88 '+(3+n*6+turn)+' 132 '+(92+n*10)+'T267 '+(70+n*9-turn)+'T427 '+(26+n*15)}/>)}
      <circle cx={x} cy={y} r="61" strokeWidth="1.2" stroke="currentColor" fill="none"/>
      <circle cx={x} cy={y} r="17" fill="currentColor"/><circle cx={x} cy={y} r="6" fill="#143632"/>
    </svg>
  </figure>;
}
function LocalClock({zone}:{zone:string}){
  const en=useLanguage(s=>s.language==='en');
  const [now,update]=useState(Date.now);
  useEffect(()=>{
    const timer=window.setInterval(()=>update(Date.now()),30000);
    return ()=>window.clearInterval(timer);
  },[]);
  let value;
  try{
    value=new Intl.DateTimeFormat(en?'en':'vi-VN',{timeZone:zone,hour:'2-digit',minute:'2-digit',weekday:'short',day:'numeric',month:'short'}).format(now);
  }catch{return null}
  return <span className="tm-atlas-clock"><Clock3 size={17} aria-hidden="true"/>
    <span>{en?'Local time':'Giờ địa phương'}</span><time dateTime={new Date(now).toISOString()}>{value}</time></span>;
}
// Opening the existing location/source drawer must not resurface outdated
// amounts or an old timetable hidden in the summary.
function verifiedVisitorFacts(place:Place){
  const {hours,admission}=visitReliability(place);
  return {...place,hours:hours.value,admission:admission.value};
}
function PlaceEssentials({place,preview}:{place:Place;preview?:()=>void}){
  const t=useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const evidence=proofs(place);
  const facts=companionEnabled?visitReliability(place):undefined;
  const details=([
    ['hours',Clock3,en?'Opening hours':'Giờ mở cửa'],
    ['admission',Ticket,en?'Admission':'Giá vé'],
  ] as const).filter(([field])=>facts ? !!facts[field].value : factState(place[field],evidence[field])==='checked').map(([field,Icon,label])=>{
    const value=place[field]??'';
    // Truncating a price or a conditional schedule can change its meaning.
    // Keep the full terms in the practical section, one tap away.
    const action=field==='hours'?(en?'View schedule':'Xem khung giờ'):(en?'View prices':'Xem bảng giá');
    return <span key={field}><Icon size={17} aria-hidden="true"/><span className={preview?undefined:'tm-fact-label'}>{label}</span>
      <strong>{preview && value.length>52?action:value}</strong>
    </span>;
  });
  const listing=cafeListing(place.id);
  if(preview && facts && listing && cafeCurrent() && facts.hours.state==='missing' && !facts.admission.value){
    details.push(<span key="listing"><Clock3 size={17} aria-hidden/><strong>{listing.from} – {listing.to}</strong></span>);
    details.push(<span key="estimate"><Ticket size={17} aria-hidden/><strong>{listing.low}–{listing.high}k ₫ · {en?'Estimate':'Tham khảo'}</strong></span>);
  }else if(preview && facts && place.category==='Cà phê'){
    if(!facts.hours.value && facts.hours.state!=='disputed')details.push(
      <span key="missing-hours"><Clock3 size={17} aria-hidden/><strong>{en?'Hours unconfirmed':'Chưa rõ giờ mở cửa'}</strong></span>);
    details.push(<span key="drink"><Ticket size={17} aria-hidden/><strong>{en?'Drink prices unconfirmed':'Chưa rõ giá đồ uống'}</strong></span>);
  }
  if(preview && facts?.hours.state==='disputed')details.unshift(
    <span key="hours-conflict"><Clock3 size={17} aria-hidden/><strong>{en?'Opening hours unconfirmed':'Chưa xác nhận giờ mở cửa'}</strong></span>);
  if(facts && preview && !details.length)return <button type="button" className="tm-visit-summary" onClick={preview}>
    <span><Clock3 size={17} aria-hidden/><strong>{en?'Hours and admission unconfirmed':'Chưa xác nhận giờ mở cửa và phí vào cửa'}</strong></span>
    <ChevronRight size={17} aria-hidden/>
  </button>;
  if(!details.length)return null;
  return preview?<button type="button" className="tm-visit-summary" onClick={preview}>
    <span className="sr-only">{t('Trước khi đi')}</span>
    {details}
    <ChevronRight size={17} aria-hidden="true"/>
  </button>:<div className="tm-visit-highlights">{details}</div>;
}
export function PlacePage() {
  const { placeId } = useParams();
  const generation = useSession(state => state.generation);
  const [params]=useSearchParams();
  return placeId ? <PlaceDetail key={JSON.stringify([generation,placeId,params.get('post')])} placeId={placeId} /> : null;
}

function RelatedPlace({name,children}:{name?:string;children:ReactNode}){
  const t=useTranslate();
  if(!name)return <>{children}</>;
  return <details className="tm-related-place">
    <summary><MapPin size={17} aria-hidden/><span>{t('Địa điểm liên quan')} · <strong>{name}</strong></span><ChevronDown size={16} aria-hidden/></summary>
    {children}
  </details>;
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
  useEffect(()=>{
    if(!visit.hidden && user && place.data?.id===placeId)recordReturn('view-place',placeId);
  },[user,visit.hidden,placeId,place.data?.id]);
  const related=!state?.nearbyId && !!place.data?.sameArea?.length;
  const leadSource=!place.data?.lead && !requestedNote && !place.data?.notes?.[0]?.revision?place.data?.notes?.[0]:undefined;
  const lead=place.data?.lead ?? leadSource?.text;
  const notes=(place.data?.notes??[]).filter(item=>item.revision || item.text!==lead);
  const note=requestedNote?notes.find(item=>item.id===requestedNote):notes[0];
  const featured=note??notes[0];
  const readingIdea=!!requestedNote && !!note?.idea && !storyId;
  const pageNumber=featured?notes.indexOf(featured)+1:0;
  const noteRail=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const list=noteRail.current;
    const current=list?.querySelector<HTMLButtonElement>('[aria-current]');
    if(!current || !list)return;
    const shift=current.getBoundingClientRect().left-list.getBoundingClientRect().left;
    if(shift<0 || shift+current.offsetWidth>list.clientWidth)list.scrollLeft+=shift-14;
  },[featured,requestedChapter]);
  const hasExperiences=!!notes.length || related;
  const defaultChapter=hasExperiences?'experiences':'practical';
  const requested=requestedNote?'experiences':requestedChapter;
  const valid=requested && Object.hasOwn(chapters,requested) && requested!=='photos' && (requested!=='experiences' || hasExperiences);
  const missingChapter=!!requested && (!valid || !!requestedNote && !note);
  const specific=!!valid && !missingChapter && requested!=='intro' && !storyId;
  const active:Chapter=specific ? requested as Chapter : defaultChapter;
  // Each panel asks only for data it can display. The separate question
  // index includes older threads even on destinations with a busy feed.
  const suspended=visit.hidden || !!storyId;
  const posts = usePaged<Post>(suspended || active!=='stories' ? null : endpoint('/v1/community', {placeId,mode:'discovery'}), 'checked', visit.postDepth, readFeedPage<Post>);
  const guides = usePaged<Guide>(suspended || active!=='guide' ? null : endpoint('/v1/guides', { placeId, discovery:1 }), 'checked', visit.guideDepth);
  const reviews = usePaged<Review>(suspended || (active!=='reviews' && (active!=='practical' || !place.data)) ? null : `/v1/places/${placeId}/reviews`, 'checked', visit.reviewDepth, readFeedPage<Review>);
  const byDate=[...reviews.items].sort((a,b)=>b.updatedAt-a.updatedAt);
  const duration = byDate.find(item => item.visitLength);
  const en=useLanguage(s=>s.language==='en');
  const coords = place.data?.coordinates;
  const hasMap = hasCoordinates(coords);
  const target=place.data && directionsTarget(place.data);
  const [detailMap,showDetailMap]=useState(view?.detailMap??false);
  const revealMap=useRef(false);
  useLayoutEffect(()=>{
    if(!detailMap || !revealMap.current)return;
    revealMap.current=false;
    // Only move to the map after a deliberate tap, never when restoring a
    // previously open map through Back or after returning from the gallery.
    document.querySelector('.tm-place-content > .tm-atlas')?.scrollIntoView({
      block:'nearest',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',
    });
  },[detailMap]);
  const allStories=params.get('chapter')==='stories';
  const photosOnly=allStories && params.get('photos')==='1';
  const inbox=usePaged<Post>(!suspended && active==='questions'
    ? endpoint('/v1/community',{placeId,mode:'discovery',questions:1}):null,'checked',view?.questionDepth,readFeedPage<Post>);
  const [reported,reportReview]=useState<string>();
  const [reviewTopic,setReviewTopic]=useState(view?.reviewTopic??'');
  const [questionTopic,setQuestionTopic]=useState(view?.questionTopic??'');
  const [starsFilter,selectStars]=useState<number>();
  const rated=byDate.filter(row=>!starsFilter || row.stars===starsFilter);
  const visibleReviews=rated.filter(row=>matchesTopic(row.text,reviewTopic));
  const [expandedReviews,showAllReviews]=useState(view?.expandedReviews??false);
  const [expandedQuestions,showQuestions]=useState(view?.expandedQuestions??false);
  const [allGuides,setAllGuides]=useState(view?.allGuides??false);
  // Internal chapters leave the gallery and its selected angle in place.
  // A reader already below the sticky index would otherwise land midway
  // through an unrelated panel. Preserve the viewport for every other tap.
  const chapterRoute=JSON.stringify([requestedChapter,requestedNote]);
  const previousRoute=useRef<string>(undefined);
  const destination=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const host=destination.current;
    const bar=host?.querySelector<HTMLElement>('.tm-place-index');
    if(!host || !bar || !place.data || previousRoute.current===chapterRoute)return;
    const top=host.getBoundingClientRect().top;
    const offset=parseFloat(getComputedStyle(bar).top)||0;
    if(!previousRoute.current){
      if(specific && !view && top>innerHeight*.46)window.scrollBy({top:top-Math.max(offset,innerHeight*.18),behavior:'instant'});
    }else if(requested==='intro'||!requested)window.scrollTo({top:0,behavior:'instant'});
    else if(top<offset-1)window.scrollBy({top:top-offset,behavior:'instant'});
    previousRoute.current=chapterRoute;
  },[chapterRoute,requested,specific,view,place.data]);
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
    if (visit.hidden || !restore.current || !place.data || guides.loading || posts.loading || reviews.loading || inbox.loading) return;
    const frame = requestAnimationFrame(() => {
      returnToResults(restore.current ?? 0, anchor.current);
      anchor.current = undefined;
      restore.current = undefined;
    });
    return () => cancelAnimationFrame(frame);
  }, [visit.hidden, place.data, guides.loading, posts.loading, reviews.loading, inbox.loading]);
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
  const [hovered,previewRating]=useState(0);
  const outOfFive=(score:number)=>score+' '+t('trên 5 sao');
  const impressions=en?['Tap to rate','Disappointing','Could be better','Good','Really good','Unforgettable']:
    ['Chọn số sao','Không như mong đợi','Tạm được','Khá ổn','Rất thích','Đáng nhớ'];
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
      const gap=bar ? (parseFloat(getComputedStyle(bar).top)||0)+bar.getBoundingClientRect().height+16 : 16;
      const resized=saved.width!==innerWidth || saved.height!==innerHeight;
      const next=heading.getBoundingClientRect();
      const target=resized?Math.max(gap,Math.min(saved.y,innerHeight-next.height-100)):saved.y;
      if(Math.abs(next.top-target)>1)window.scrollBy({top:next.top-target,behavior:'instant'});
      button.focus({preventScroll:true});
    });
    return ()=>cancelAnimationFrame(frame);
  },[album]);
  function openAlbum(grid=false){
    navigate(pathname+search,{state:{...state,readingAlbum:placeId,photoGrid:grid},preventScrollReset:true});
  }
  function closeAlbum(){navigate(-1)}


  const [draftNotice,showNotice]=useState(false);
  function compose(question:boolean,prompt=''){
    const store=useWorkspace.getState(),current=store.composer;
    if(store.restoringPosts || current.experience || current.costDraft || current.groupId || current.body || current.files.length || current.placeIds.length || current.tripId || current.location){
      showNotice(true);return;
    }
    store.update('composer',{...current,body:prompt,kind:'status',purpose:question?'question':undefined,placeIds:[placeId]});
    navigate('/community?create=post',{state:{fromPlaceComposer:true}});
  }
  const stories=posts.items.filter(item=>item.id!==storyId && item.purpose!=='question')
    .sort((a,b)=>Number(b.placeIds.length===1)-Number(a.placeIds.length===1));
  const visibleStories=stories.filter(item=>!photosOnly || !!item.mediaIds.length);
  const questions=inbox.items.filter(item=>item.id!==storyId && item.purpose==='question');
  const visibleQuestions=questions.filter(row=>matchesTopic(row.body,questionTopic));
  const editions=guides.items.filter(item=>item.itinerary.some(day=>day.placeIds.includes(placeId)));
  const missingStops=active==='guide'?editions.flatMap(guide=>guide.itinerary.flatMap(day=>
    day.placeIds.includes(placeId) && !day.stops?.length?day.placeIds.filter(id=>id!==placeId):[])):[];
  const names=useCatalog<CatalogPlace>(missingStops.some(id=>!id.startsWith('world-')));
  const globalNames=useWorldPlaces(missingStops);
  const dayNames=new Map(names.data?.items.map(item=>[item.id,item.name]));
  for(const item of globalNames)dayNames.set(item.id,item.name);
  const world=placeId.startsWith('world-');
  const drawnPin=place.data?.photo?.startsWith('/assets/pins/');
  const drawing=!world && drawnPin;
  const photo=!drawnPin && place.data?.photoCredit && place.data?.photo!==failedPhoto?place.data?.photo:undefined;
  const photos:EditorialPhoto[]=place.data?[
    ...photo?[{id:'main',src:photo,thumb:photo.replace('.webp','-thumb.webp'),caption:place.data.name,credit:place.data.photoCredit,scope:'here' as const}]:[],
    ...(place.data.gallery??[]),
  ]:[];
  const onSite=photos.filter(p=>p.scope==='here');
  const albumAction=photos.length>1?t('Xem')+' '+photos.length+' '+t('ảnh'):t('Xem ảnh');
  const angles = useRef<HTMLElement>(null);
  const current=onSite.find(p=>p.id===coverId)??onSite[0];
  const coverTouch=useRef<{x:number;y:number} | null>(null);
  function changeAngle(step:number) {
    if(!current || onSite.length<2)return;
    const next=onSite[(onSite.indexOf(current)+step+onSite.length)%onSite.length];
    choose(next.id);
    setCoverId(next.id);
  }
  const cafe=companionEnabled && place.data?.category==='Cà phê' && cafeListing(place.data.id);
  const recentCafe=cafe && cafeCurrent();
  const experienceTitle=!notes.length?'Trong khu vực':place.data?.category==='Cà phê'?'Ở quán':place.data?.category==='Văn hóa'?'Góc khám phá':'Ăn & chơi';
  function selectChapter(id:Chapter,selectedNote?:string){
    const next=new URLSearchParams(search);
    next.delete('note');next.delete('photos');
    if(selectedNote)next.set('note',selectedNote);
    if(id==='intro')next.delete('chapter');
    else next.set('chapter',id);
    if(next.toString()===params.toString()){
      document.getElementById(id)?.focus({preventScroll:true});
      if(id==='intro')window.scrollTo({top:0,behavior:'instant'});
      return;
    }
    showDetailMap(false);
    navigate({pathname,search:next.toString()},{state,replace:true,preventScrollReset:true});
  }
  useFeedVisibilitySignal(!suspended && (active==='stories' || active==='questions'),()=>{posts.discard();posts.refresh();inbox.discard();inbox.refresh()});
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
  const [removalStale,setRemovalStale]=useState(false);
  const [removing,confirmRemoval]=useState<number>();
  const [removed,markRemoved]=useState(false);
  const remove=useMutation(async(version:number)=>{
    try{
      await api('/v1/places/'+placeId+'/review?baseUpdatedAt='+version,{method:'DELETE'});
      setSaved(false);setDraft(undefined);writeReview(false);markRemoved(true);
      confirmRemoval(undefined);reviews.discard();reviews.refresh();
      return true;
    }catch(error){
      if(error instanceof TripMateError && error.status===409){
        setRemovalStale(true);confirmRemoval(undefined);reviews.refresh();
      }
      throw error;
    }
  },own??undefined);
  useSelectionMotion(angles, current?.id);
  const cover=!storyId && !readingIdea && !missingChapter && !(requestedNote && !note) && !place.error && !place.loading && place.data && current;
  const desktop=useDesktop();
  return <section onClickCapture={rememberLink} className="tm-screen tm-place-page" data-cover={!!cover} data-atlas={!storyId}>
    <header className="tm-page-header tm-guide-nav">
      {(state?.viaStory || state?.viaOverview) && window.history.state?.idx>0 ? <button className="tm-inline-action" type="button" onClick={()=>navigate(-1)}><ArrowLeft size={18}/>{t('Quay lại')}</button> :
       state?.nearbyId && window.history.state?.idx>0 ? <button className="tm-inline-action" type="button" onClick={()=>navigate(-1)}>
        <ArrowLeft size={18}/>{t("Quay lại")} · {state.nearbyName}
      </button> : state?.fromTripSample && window.history.state?.idx>0 ? <button type="button" className="tm-inline-action" onClick={()=>navigate(-1)}>
        <ArrowLeft size={18}/>{t('Quay lại tạo chuyến')}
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
      {!storyId && !readingIdea && user && place.data && <ShareDiscovery type="place" id={place.data.id} title={place.data.name} detail={place.data.destination} photo={place.data.photo} />}
      {companionEnabled && !desktop && !storyId && <HelpMenu/>}
      {cover && place.data && <PlaceShortcuts jump={selectChapter} name={place.data.name} thumb={cover.thumb}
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
        <div id="intro" tabIndex={-1} data-world={world}>
          {storyId ? <StoryReader source={story} album={photos.length?()=>openAlbum():undefined} key={storyId} postId={storyId} photoId={params.get('photo')??undefined} place={place.data}/> :
          <div className="tm-place-intro tm-destination-intro" data-layout={readingIdea?'idea':current?'panorama':drawing && place.data.photo!==failedPhoto?'drawing':'plain'}>
            {readingIdea ? <div className="tm-idea-stamp">
              <small>{place.data.destination}</small>
              <strong>{note?.subject}</strong>
              <svg viewBox="0 0 320 84" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M-5 59Q22 24 57 53T130 51T195 41T250 58T325 41V90H-5Z" opacity=".18" fill="currentColor"/>
                <path d="M-5 74Q30 44 76 68T158 63T240 62T325 48V90H-5Z" opacity=".23" fill="currentColor"/>
                <circle cx="243" cy="21" r="14" fill="currentColor" stroke="none"/>
                <path d="M8 27Q48 5 98 36C153 70 162 4 138 19S164 55 211 23" strokeDasharray="5 4"/>
              </svg>
            </div> : <>
            {!current && (!drawing || place.data.photo===failedPhoto) &&
              <CoordinateArt coordinates={coords}/>}
            {drawing && place.data.photo!==failedPhoto && <figure className="tm-pin-banner"><img src={place.data.photo} alt="" onError={event=>setFailedPhoto(event.currentTarget.getAttribute('src')??'')}/>
              <figcaption>{t('Minh họa')}</figcaption></figure>}
            {current && <figure className="tm-place-hero">
              <div className="tm-photo-scene">
              <button className="tm-photo-launch"
                onKeyDown={event=>{
                  if(onSite.length<2 || event.metaKey || event.altKey || event.ctrlKey)return;
                  if(event.key==='ArrowRight' || event.key==='ArrowLeft'){
                    event.preventDefault();
                    changeAngle(event.key==='ArrowRight'?1:-1);
                  }
                }}
                onTouchStart={event=>{
                  const point=event.touches[0];
                  coverTouch.current=event.touches.length===1 && (window.visualViewport?.scale??1)===1?{x:point.clientX,y:point.clientY}:null;
                }}
                onTouchCancel={()=>{coverTouch.current=null}}
                onTouchEnd={event=>{
                  const start=coverTouch.current;
                  coverTouch.current=null;
                  if(!start || event.touches.length)return;
                  const end=event.changedTouches[0],dx=end.clientX-start.x;
                  if(Math.abs(dx)>46 && Math.abs(dx)>1.6*Math.abs(end.clientY-start.y))changeAngle(dx<0?1:-1);
                }}
                aria-label={albumAction+' · '+place.data.name} type="button" onClick={()=>{choose(current.id);openAlbum()}}>
                <img src={current.src} alt={current.caption} fetchPriority="high" onLoad={event=>enterCover(event.currentTarget,onSite.indexOf(current))} onError={()=>current.id==='main'?setFailedPhoto(current.src):setCoverId('main')}/>
                {photos.length===1 && <span><Expand size={16} aria-hidden="true"/>{albumAction}</span>}
              </button>
              </div>
              {photos.length>1 && <figcaption ref={angles} className="tm-angle-switch">
                {onSite.map(image=><button key={image.id} type="button" onClick={()=>{choose(image.id);setCoverId(image.id)}}
                  aria-pressed={current.id===image.id} aria-label={image.caption}>
                  <span className="tm-selection" aria-hidden="true"/><img src={image.thumb} alt=""/>
                </button>)}
                <span aria-live="polite">{current.id==='main'?t('Toàn cảnh'):current.caption}</span>
                <button type="button" className="tm-show-grid" onClick={()=>{choose(current.id);openAlbum(true)}}>
                  <LayoutGrid size={16} aria-hidden="true"/>{photos.length} {t('ảnh')}
                </button>
              </figcaption>}
            </figure>}
            </>}
            <div className="tm-story-head">
              {!readingIdea && <>
              <div className="tm-destination-title" data-long={place.data.name.length>23}>
                <p className="tm-story-area"><MapPin size={15} aria-hidden="true"/>
                  {[...new Set([place.data.destination,place.data.region&&t(place.data.region),place.data.country,t(place.data.category)].filter(v=>v && v!==place.data?.name))].join(' · ')||t('Địa điểm')}
                </p>
                <h1>{place.data.name}</h1>
              </div>
              <div className="tm-place-stamp-slot"><PlaceCheckIn place={place.data}/></div>
              <div className="tm-visit-brief">
                <div className="tm-visit-ledger">
                  <PlaceEssentials preview={()=>selectChapter('practical')} place={place.data}/>
                  {companionEnabled && !storyId && !recentCafe && !visitReliability(place.data).hours.value &&
                    <button type="button" className="tm-inline-action tm-hours-question" onClick={()=>selectChapter('questions')}>
                      <MessageCirclePlus size={17}/>{en?'Ask about opening hours':'Hỏi giờ mở cửa'}
                    </button>}
                </div>
                {lead && <p className="tm-place-summary">{lead}</p>}
                {leadSource && <a className="tm-note-source" target="_blank" rel="noopener noreferrer" href={leadSource.source}>
                  {new URL(leadSource.source).hostname} · {leadSource.checkedAt.split('-').reverse().join('/')} ↗</a>}
              </div>
              </>}
              <RelatedPlace key={readingIdea?requestedNote:undefined} name={readingIdea?place.data.name:undefined}>
              {readingIdea && <Link className="tm-inline-action" to={pathname} state={{viaOverview:true}}>{t('Xem tổng quan')} · {place.data.name}</Link>}
              <div className="tm-place-tasks" data-tools={user?"member":"guest"}>
                {user ? <><button className="tm-button tm-primary" type="button" onClick={()=>setAdding(true)}>
                  <Plus size={20} aria-hidden="true"/>{readingIdea?t('Thêm')+' '+place.data.name:t('Thêm vào chuyến đi')}</button>
                  <SaveButton short kind="place" id={place.data.id}/></> :
                  <Link to="/auth" className={readingIdea?'tm-button':'tm-button tm-primary'}
                    state={{returnTo:readingIdea?pathname:pathname+search,saveName:readingIdea?place.data.name:requestedNote && note ? (note.idea??note.subject)+' · '+place.data.destination:place.data.name}}>
                    {readingIdea?(en?'Save ':'Lưu ')+place.data.name:t('Đăng nhập để lưu')}</Link>}
                {target && !requestedNote && <PinDirections key={placeId} name={place.data.entrance?.label??place.data.name} point={target}/>}
                {hasMap && <button type="button" className="tm-button tm-place-map-toggle" aria-expanded={detailMap}
                  aria-label={t(detailMap?'Ẩn bản đồ':'Xem bản đồ')} title={t('Xem bản đồ')}
                  onClick={()=>{revealMap.current=!detailMap;showDetailMap(!detailMap)}}><MapIcon size={19}/></button>}
              </div>
              </RelatedPlace>
            </div>
          </div>}
        </div>
        {album && !!photos.length && <PlacePhoto name={place.data.name} photos={photos} startGrid={!!state?.photoGrid} selected={slide} choose={choose} loaded={setCoverId} close={closeAlbum}/>}
        {detailMap && hasMap && <TravelMap key={placeId} places={[place.data]} detail/>}
        {!storyId && <div className="tm-atlas-reader" ref={destination}><PlaceChapters name={place.data.name} experienceTitle={experienceTitle} album={photos.length?()=>openAlbum():undefined}
          active={active} onSelect={selectChapter}
          focusId={specific && view?.key!==key?requestedNote?'note-'+requestedNote:active:undefined}>
          <section id="stories" tabIndex={-1}>
            <header className="tm-story-heading">
              <h2>{t('Bài viết về nơi này')}</h2>
              <button type="button" className="tm-media-filter" aria-pressed={photosOnly}
                onClick={()=>{
                  const next=new URLSearchParams(search);
                  if(photosOnly)next.delete('photos');else next.set('photos','1');
                  navigate(pathname+'?'+next,{replace:true,state,preventScrollReset:true});
                }}><LayoutGrid size={16}/>{t('Có ảnh')}</button>
            </header>
            <Message loading={posts.loading} error={posts.error} retry={posts.refresh}/>
            {companionEnabled && !posts.loading && !posts.error && <div className="tm-story-counts" role="status">
              <span>{en?'Members':'Thành viên'} · {visibleStories.filter(item=>!item.editorial).length}</span>
              <span>{en?'TripMate editors':'Biên tập TripMate'} · {visibleStories.filter(item=>item.editorial).length}</span>
              {posts.cursor && <small>{en?'Counts for loaded posts only':'Chỉ tính các bài đã tải'}</small>}
            </div>}
            {!posts.loading && !posts.error && !visibleStories.length && <div className="tm-panel-quiet">
              <NotebookPen className="tm-panel-mark" size={32} aria-hidden="true"/><p role="status">{companionEnabled && photosOnly && stories.length?
                <>{en?'No photos in the posts loaded here.':'Các bài đã tải về nơi này chưa có ảnh.'}{' '}
                  <button type="button" className="tm-inline-action" onClick={()=>selectChapter('stories')}>
                    {en?'Show all posts':'Xem tất cả bài viết'} ({stories.length})
                  </button></>:
                photosOnly?t(posts.cursor?'Chưa thấy ảnh trong các bài đã tải.':'Chưa có bài kèm ảnh.'):
                posts.cursor?(en?'Try the next page for more stories.':'Thử tìm bài viết ở trang tiếp theo.'):(en?'No stories here yet.':'Chưa có bài viết về nơi này.')}</p>
              {user?<button type="button" className="tm-inline-action" onClick={()=>compose(false)}><PenLine size={17}/>{t('Viết về nơi này')}</button>:
                <Link to="/auth" state={{returnTo:pathname+search}}>{en?'Sign in to share a story':'Đăng nhập để chia sẻ câu chuyện'}</Link>}
              {draftNotice && <p role="status">{t('Bạn đang có bản nháp khác.')} <Link to="/community?create=post">{t('Mở bản nháp')}</Link></p>}
            </div>}
            {companionEnabled ? [false,true].map(editorial=>{
              const rows=visibleStories.filter(item=>!!item.editorial===editorial);
              if(!rows.length)return null;
              const label=editorial?(en?'TripMate editors':'Biên tập TripMate'):(en?'Members':'Thành viên');
              return <div key={label} className="tm-story-source" data-source={editorial?'editorial':'member'}>
                <h3>{label}</h3>
                <div className="tm-place-stories">{rows.map(item=>
                  <StoryLink key={item.id} item={item} placeId={placeId} frames={5} denied={posts.refresh}/>)}
                </div>
              </div>;
            }) : <div className="tm-place-stories">
              {visibleStories.map(item=>
                <StoryLink key={item.id} item={item} placeId={placeId} frames={5} denied={posts.refresh}/>)}
            </div>}
            <MoreResults page={posts}/>
          </section>
          {hasExperiences && <section id="experiences" tabIndex={-1}>
            <header className="tm-notebook-head">
              <h2 className="sr-only">{t(experienceTitle)}</h2>
              {notes.length>1 && <div>
                <button type="button" aria-label={en?'Previous tip':'Gợi ý trước'} disabled={pageNumber===1}
                  onClick={()=>selectChapter('experiences',notes[pageNumber-2].id)}><ArrowLeft size={18}/></button>
                <small aria-live="polite">{en?'Tip ':'Gợi ý '}{pageNumber}/{notes.length}</small>
                <button type="button" aria-label={en?'Next tip':'Gợi ý tiếp theo'} disabled={pageNumber===notes.length}
                  onClick={()=>selectChapter('experiences',notes[pageNumber].id)}><ArrowRight size={18}/></button>
              </div>}
            </header>
            <div className="tm-notebook" data-series={notes.length>1}>
              {notes.length>1 && <nav className="tm-note-rail" aria-label={t(experienceTitle)} ref={noteRail}>
                {notes.map((entry,i)=><button type="button" key={entry.id}
                  aria-current={entry.id===featured?.id?'step':undefined}
                  onClick={()=>selectChapter('experiences',entry.id)}>
                  <span aria-hidden="true">{String(i+1).padStart(2,'0')}</span><span className="tm-note-name">{entry.subject}</span>
                </button>)}
              </nav>}
              <div className="tm-experience-list">
              {featured && <article key={featured.id} tabIndex={-1} id={'note-'+featured.id} data-match={requestedNote===featured.id}>
                {photos.filter(pic=>pic.noteId===featured.id).map(pic=>{
                  const [width,height,thumb]=(catalogImages as Record<string,number[]>)[pic.src]??[];
                  return <button key={pic.id} type="button" data-portrait={height>width*1.25}
                  aria-label={t('Xem ảnh')+' · '+pic.caption}
                  className="tm-note-photo" onClick={event=>openNoteImage(event.currentTarget,pic.id)}>
                  <img src={pic.thumb} alt={pic.caption} loading="lazy" width={width} height={height}
                    srcSet={thumb?pic.thumb+' '+thumb+'w, '+pic.src+' '+width+'w':undefined}
                    sizes="(max-width: 760px) 95vw, 750px"/>
                  <span><Expand size={16}/>{t('Xem ảnh')}</span>
                </button>})}
                <div className="tm-note-detail">
                {requestedNote===featured.id ? <small className="tm-note-area"><MapPin size={14} aria-hidden="true"/>
                  {readingIdea ? place.data.destination
                    : featured.scope==='area' ? t('Trong khu vực')+' · '+place.data.destination : place.data.name}
                </small> : (featured.scope==='area' || photos.some(pic=>pic.noteId===featured.id && pic.scope==='area')) && <small>{t('Trong khu vực')}</small>}
                {readingIdea?<h1>{featured.idea}</h1>:<h3>{featured.idea??featured.subject}</h3>}
                <p>{featured.text}</p>
                <VenueChoices note={featured} parent={placeId} detail/>
                {readingIdea && !user && <Link className="tm-button tm-primary tm-save-idea" to="/auth" state={{returnTo:pathname+search,saveName:featured.idea,saveIdea:true}}>{en?'Save tip':'Lưu gợi ý'}</Link>}
                {featured.idea && user && (companionEnabled && (featured.venues?.length??0)>1
                  ? <details className="tm-note-reference tm-venue-save">
                      <summary>{en?'Save or plan a visit':'Lưu hoặc thêm vào chuyến đi'}<ChevronDown size={15} aria-hidden/></summary>
                      <NoteActions note={featured} place={placeId} destination={place.data.destination}/>
                    </details>
                  : <NoteActions note={featured} place={placeId} destination={place.data.destination}/>)}
                <details className="tm-note-reference">
                <summary>{featured.idea?(en?'Map & source':'Bản đồ và nguồn'):(en?'Source':'Nguồn tham khảo')}<ChevronDown size={15} aria-hidden="true"/></summary>
                {readingIdea && <small className="tm-approximate">{en?'Exact location unknown. Verify the address before travelling.':'Chưa có vị trí chính xác. Kiểm tra địa chỉ trước khi đi.'}</small>}
                {featured.idea && (featured.options?.length?featured.options.map(option=>option.name):[featured.idea]).map(location=>
                  <a className="tm-find-address" key={location} target="_blank" rel="noopener noreferrer"
                    href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(location+' '+place.data!.destination)}>
                    <MapPin size={15}/>{t('Tìm vị trí trên bản đồ')}{!!featured.options?.length && ' · '+location} ↗</a>)}
                <a target="_blank" rel="noopener noreferrer" href={featured.source}>
                  <span>{new URL(featured.source).hostname} · <time dateTime={featured.checkedAt}>{featured.checkedAt.split('-').reverse().join('/')}&nbsp;↗</time></span>
                </a>
                </details>
                </div>
              </article>}
            </div>
            </div>
            {!!place.data.sameArea?.length && !state?.nearbyId && <nav className="tm-actions tm-local-places" aria-label={t('Cùng điểm đến')}>
              {!!notes.length && <span>{t('Trong khu vực')}</span>}
              {place.data.sameArea.map(other=><Link key={other.id} to={'/places/'+other.id}
                state={{nearbyId:placeId,nearbyName:place.data?.name}}><MapPin size={16} aria-hidden="true"/>{other.name}<ChevronRight size={16} aria-hidden="true"/></Link>)}
            </nav>}
          </section>}
          <section id="guide" tabIndex={-1}>
            <h2>{t('Cẩm nang có địa điểm này')}</h2>
            <Message loading={guides.loading} error={guides.error} retry={guides.refresh}/>
            {!guides.loading && !guides.error && !editions.length && <div className="tm-panel-quiet">
              <Route className="tm-panel-mark" size={32} aria-hidden="true"/><p role="status">{guides.cursor?(en?'Try the next page for a route.':'Thử xem thêm ở trang tiếp theo.'):(en?'No published routes include this stop yet.':'Chưa có cẩm nang nào đi qua nơi này.')}</p>
              {user?<button type="button" className="tm-inline-action" onClick={()=>setAdding(true)}><Plus size={17}/>{t('Thêm vào chuyến đi')}</button>:
                <button type="button" className="tm-inline-action" onClick={()=>selectChapter('practical')}>{t('Trước khi đi')}<ArrowRight size={17}/></button>}
            </div>}
            {editions.slice(0,allGuides?undefined:2).map(guide=><article key={guide.id} className="tm-guide-mention">
              {(guide.cover || photo) && <img src={guide.cover||photo} alt="" loading="lazy"/>}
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
          </section>
          <section id="questions" tabIndex={-1}>
            <h2 className="sr-only">{t('Hỏi đáp')}</h2>
            {!questions.length && !inbox.loading && !inbox.cursor && !inbox.error &&
              <div className="tm-panel-quiet">
                <MessagesSquare className="tm-panel-mark" size={32} aria-hidden="true"/><p role="status">{en?'No questions yet. What would you like to know?':'Chưa có câu hỏi nào. Bạn muốn biết điều gì?'}</p>
                {user?<div className="tm-question-starters">
                  {[
                    recentCafe?(en?'Is there a quiet corner to read?':'Ở đây có góc nào yên tĩnh để đọc sách không?'):
                    cafe?(en?'The hours were last checked in December 2026. Has anyone visited recently?':'Giờ niêm yết được kiểm tra từ tháng 12/2026. Ai mới ghé cho mình hỏi giờ mở cửa bây giờ với?'):
                    companionEnabled && place.data.category==='Cà phê' && !visitReliability(place.data).hours.value?
                      (en?'Is the café open at 8 am? When did you last visit?':'Quán có mở lúc 8 giờ sáng không nhỉ? Bạn ghé hôm nào vậy?'):
                    notes.some(n=>n.id==='tren-vinh')?t('Tàu dừng ở đâu và có bao lâu để chèo kayak?'):
                      (en?'What is the quietest time to visit?':'Ghé lúc nào thì vắng khách nhất nhỉ?'),
                    recentCafe?(en?'Are there power sockets near the tables?':'Bàn nào có ổ cắm gần chỗ ngồi vậy?'):
                    place.data.category==='Cà phê'?(en?'How much is a cup of coffee here?':'Một ly cà phê ở đây khoảng bao nhiêu vậy?'):
                    en?'What should I budget for a visit?':'Mình nên dự trù chi phí bao nhiêu?',
                    en?'How do I get here without a car?':'Có tuyến xe buýt nào đến đây không?',
                  ].map(prompt=><button key={prompt} type="button" onClick={()=>compose(true,prompt)}>{prompt}<PenLine size={15}/></button>)}
                </div>:<Link to="/auth" state={{returnTo:pathname+search}}>{en?'Sign in to ask':'Đăng nhập để đặt câu hỏi'}</Link>}
              </div>}
            <PlaceTopics title="Chủ đề câu hỏi" texts={questions.map(item=>item.body)} value={questionTopic}
              onChange={topic=>{setQuestionTopic(topic);showQuestions(false)}}/>
            {visibleQuestions.slice(0,expandedQuestions?undefined:2).map((item,index)=><StoryLink reply={index===0} key={item.id} item={item} placeId={placeId} denied={inbox.refresh}/>)}
            {!expandedQuestions && visibleQuestions.length>2 && <button type="button" className="tm-inline-action" onClick={()=>showQuestions(true)}>{t('Xem thêm câu hỏi')}</button>}
            <Message loading={inbox.loading} error={inbox.error} retry={inbox.refresh}/>
            {(expandedQuestions || visibleQuestions.length<=2) && <MoreResults page={inbox} label={t('Tìm thêm câu hỏi')}/>}
            {user && <div className="tm-actions tm-ask-actions">
              <button type="button" className="tm-button" onClick={()=>compose(true)}><MessageCirclePlus size={17} aria-hidden="true"/>{t('Hỏi về')} {place.data.name}</button>
              <button type="button" className="tm-inline-action" onClick={()=>compose(false)}><PenLine size={16} aria-hidden="true"/>{t('Viết về nơi này')}</button>
            </div>}
            {draftNotice && <p role="status">{t('Bạn đang có bản nháp khác.')} <Link to="/community?create=post">{t('Mở bản nháp')}</Link></p>}
          </section>
          <section id="reviews" className="tm-stack" tabIndex={-1} aria-label={t('Đánh giá')}>
          <div className="tm-review-heading">
            <h2 className="sr-only">{t('Đánh giá')}</h2>
            {user && (reviews.data || draft) && <button type="button" className="tm-inline-action tm-review-start"
              onClick={()=>{markRemoved(false);setSaved(false);previewRating(0);writeReview(true)}}>
              <PenLine size={17} aria-hidden="true"/>{draft?(en?'Continue draft':'Viết tiếp'):own?(en?'Edit review':'Sửa đánh giá'):t('Viết đánh giá')}</button>}
          </div>
          {draft && !writingReview && <p role="status" className="tm-draft-retained">{en?'You can continue your review.':'Bạn vẫn có thể viết tiếp bản nháp.'}</p>}
          {removed && !own && <p role="status">{en?'Your rating was removed.':'Đã gỡ đánh giá của bạn.'}</p>}
          {!reviews.loading && !reviews.error && !reviews.items.length && !reviews.cursor && !writingReview && !draft && <div className="tm-panel-quiet">
            <div className="tm-quiet-stars" aria-hidden="true">{[1,2,3,4,5].map(n=><Star key={n} size={24}/>)}</div>
            <p role="status">{en?'No ratings yet. What stood out to you?':'Chưa có đánh giá nào. Điều gì khiến bạn nhớ nhất về nơi này?'}</p>
            {!user && <Link to="/auth" state={{returnTo:pathname+search}}>{en?'Sign in to rate':'Đăng nhập để đánh giá'}</Link>}
          </div>}
          {reviews.cursor && <small>{t('Đã tải')} {reviews.items.length} {t('đánh giá')} · {t('Còn trang tiếp theo')}</small>}
          {!!reviews.items.length && !reviews.cursor && <div className="tm-rating-ledger">
            <p className="tm-rating-summary">
              <Star size={25} fill="currentColor"/> <b>{(reviews.items.reduce((sum,item)=>sum+item.stars,0)/reviews.items.length).toLocaleString(en?'en':'vi-VN',{maximumFractionDigits:1})}</b>/5 · {reviews.items.length} {t('đánh giá bạn có thể xem')}
              <small>{en?'Published star ratings only':'Chỉ tính đánh giá có sao đã đăng'}</small>
            </p>
            {reviews.items.length>=3 && <div className="tm-ratings" role="group" aria-label={en?'Ratings by score':'Lọc theo điểm'}>
              {[5,4,3,2,1].map(stars=>{
                const count=reviews.items.filter(r=>r.stars===stars).length;
                return <button key={stars} type="button" aria-pressed={stars===starsFilter} disabled={!count && stars!==starsFilter}
                  onClick={()=>{selectStars(stars===starsFilter?undefined:stars);setReviewTopic('');showAllReviews(false)}}>
                  {stars} <Star size={13} fill="currentColor"/> <span className="tm-score-bar" aria-hidden="true"><i style={{width:100*count/reviews.items.length+'%'}}/></span> {count}
                </button>;
              })}
            </div>}
          </div>}
          <Message loading={reviews.loading} error={reviews.error} retry={reviews.refresh} />
          {starsFilter && <button type="button" className="tm-inline-action" onClick={()=>{selectStars(undefined);setReviewTopic('')}}>
            {en?'Clear score filter':'Bỏ lọc'} · {starsFilter} ★ ×</button>}
          <PlaceTopics title="Chủ đề đánh giá" texts={rated.map(item=>item.text)} value={reviewTopic}
            onChange={topic=>{setReviewTopic(topic);showAllReviews(false)}}/>
          {visibleReviews.slice(0,expandedReviews?undefined:2).map(item => <article className="tm-place-review" key={item.id}>
            <Link className="tm-review-by" to={`/u/${item.author.handle}`}>
              <i aria-hidden="true">{(item.author.displayName||item.author.handle).slice(0,1).toUpperCase()}</i>
              {item.author.displayName||'@'+item.author.handle}</Link>
            <span className="tm-review-score" aria-label={outOfFive(item.stars)}>{[1,2,3,4,5].map(n=>
              <Star key={n} aria-hidden="true" fill={item.stars>=n?'currentColor':'none'} size={15}/>)}</span>
            <time dateTime={new Date(item.updatedAt).toISOString()}>{new Date(item.updatedAt).toLocaleDateString(document.documentElement.lang||'vi-VN')}</time>
            {item.visitLength && <span className="tm-review-time"><Clock3 size={14}/><span className="sr-only">{t('Tác giả cho biết đã ở lại')}</span> {lengths[item.visitLength]}</span>}
            <p>{item.text}</p>
            {user && !item.mine && <button type="button" className="tm-flag-review" onClick={()=>reportReview(item.id)} aria-label={t('Báo cáo đánh giá')} title={t('Báo cáo đánh giá')}><Flag size={15}/></button>}
            {user && !item.mine && reported===item.id && <ReportPost id={item.id} placeId={placeId} handle={item.author.handle} close={()=>reportReview(undefined)}/>}
          </article>)}
          {!expandedReviews && visibleReviews.length>2 ? <button type="button" className="tm-inline-action" onClick={()=>showAllReviews(true)}>{t('Xem tất cả đánh giá')}</button> : <MoreResults page={reviews} />}
          {saved && <p role="status">{t("Đã lưu đánh giá của bạn.")}</p>}
          {user && writingReview && <Modal sheet className="tm-visit-editor" title={own?(en?'Edit review':'Sửa đánh giá'):t('Viết đánh giá')}
            busy={review.pending} close={()=>{writeReview(false);previewRating(0)}}>
          <form className="tm-review-editor"
            onSubmit={async event => {
              event.preventDefault();
              if (!rating.text.trim() || conflict || !reviews.data) return;
              if (await review.run(new FormData(event.currentTarget))) {
                markRemoved(false);setSaved(true);writeReview(false);
                setDraft(undefined);
                reviews.refresh();
              }
            }}>
            <div className="tm-rating-location">
              {(current?.thumb||(drawing&&place.data.photo!==failedPhoto)) && <img alt="" src={current?.thumb||place.data.photo}/>}
              <div><strong>{place.data.name}</strong><small>{place.data.destination} · {t(place.data.category)}</small></div>
            </div>
            <fieldset className="tm-rating" onMouseLeave={()=>previewRating(0)}>
              <legend>{t("Trải nghiệm của bạn thế nào?")}</legend>
              {[1,2,3,4,5].map(score => <label key={score} data-lit={score<=(hovered||rating.stars)} onMouseEnter={()=>previewRating(score)}>
                <input type="radio" name="stars" value={score} required disabled={review.pending || remove.pending} checked={rating.stars === score}
                  onChange={() => { previewRating(0);setSaved(false);setDraft({ ...rating, stars: score }); }} aria-label={outOfFive(score)}/>
                <Star size={35} strokeWidth={1.5}/>
              </label>)}
              <span key={hovered||rating.stars} aria-live="polite">{impressions[hovered||rating.stars]}</span>
            </fieldset>
            <div className="tm-review-note">
              <label htmlFor="tm-rating-note">{t("Nhận xét")}</label>
              <output htmlFor="tm-rating-note">{rating.text.length} / 1500</output>
              <textarea id="tm-rating-note" name="text" placeholder={t("Bạn ghé lúc nào? Có điều gì nên biết trước khi đến?")} rows={4} maxLength={1500} value={rating.text} disabled={review.pending || remove.pending} required
                onChange={event => { setSaved(false); setDraft({ ...rating, text: event.target.value }); }} />
            </div>
            <fieldset className="tm-visit-length" disabled={review.pending || remove.pending}>
              <legend>{t('Bạn ở lại bao lâu?')} <small>{en?'Optional':'Tùy chọn'}</small></legend>
              <div>
                {visitLengths.map(value=><button key={value} type="button" aria-pressed={rating.visitLength===value}
                  onClick={()=>{setSaved(false);setDraft({...rating,visitLength:rating.visitLength===value?null:value})}}>{lengths[value]}</button>)}
              </div>
            </fieldset>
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
            <Message error={reviews.error} loading={reviews.loading} retry={reviews.refresh}/>
            <Message error={review.error} />
            <div className="tm-actions">
              <button className="tm-button tm-primary" disabled={remove.pending || review.pending || conflict || !reviews.data || !rating.stars || !rating.text.trim()}>{own ? t("Cập nhật đánh giá") : t("Gửi đánh giá")}</button>
              {!conflict && !review.pending && (draft || discarded) && <button type="button" className="tm-inline-action"
                onClick={draft ? discardDraft : () => setDraft(discarded)}>{draft ? t("Bỏ nháp") : t("Hoàn tác")}</button>}
            </div>
          </form></Modal>}
          {user && own && !draft && !review.pending && <div className="tm-actions">
            {removing===own.updatedAt ? <Modal alert title={en?'Remove this review?':'Gỡ đánh giá này?'} className="tm-rating-withdraw" busy={remove.pending}
              close={()=>confirmRemoval(undefined)} footer={<>
                <button type="button" data-cancel className="tm-button" disabled={remove.pending} onClick={()=>confirmRemoval(undefined)}>{t('Hủy')}</button>
                <button type="button" className="tm-button tm-danger" disabled={remove.pending}
                  onClick={()=>void remove.run(own.updatedAt)}>{en?'Confirm removal':'Xác nhận gỡ'}</button>
              </>}>
              <p>{en?'Remove your review and its star rating?':'Gỡ nhận xét và điểm sao của bạn khỏi địa điểm này?'}</p>
              <Message error={remove.error}/>
            </Modal> : <button className="tm-inline-action tm-remove-rating" type="button" onClick={()=>{setRemovalStale(false);confirmRemoval(own.updatedAt)}}><Trash2 size={15}/>{en?'Remove my review':'Gỡ đánh giá'}</button>}
            {removalStale && <p role="alert">{t("Đánh giá đã thay đổi ở nơi khác.")}</p>}
            {!removing && <Message error={remove.error}/>}
          </div>}
        </section>
          <section id="practical" tabIndex={-1} aria-label={t('Trước khi đi')} className="tm-place-information">
            <h2 className="sr-only">{t('Trước khi đi')}</h2>
            <div className="tm-practical-ticket">
            <details className="tm-visit-details">
              <summary>
                {(drawing && place.data.photo!==failedPhoto) || photo ? <img width={54} height={54} loading="lazy" alt="" src={drawing?place.data.photo:photos[0]?.thumb}/> :
                  <span className="tm-visit-pin"><MapPin size={22} aria-hidden="true"/></span>}
                <span><strong>{place.data.name}</strong>
                  <small>{en?'Details & sources':'Thông tin và nguồn'}</small>
                </span>
                <ChevronDown size={18} aria-hidden="true"/>
              </summary>
              <div className="tm-visit-sources">
                <VisitorFacts place={companionEnabled ? verifiedVisitorFacts(place.data) : place.data}/>
                {drawing && <MapCredits/>}
                {photo && <a className="tm-photo-source" target="_blank" rel="noopener noreferrer" href={place.data.photoCredit.url}>
                  {t('Ảnh')} · {place.data.photoCredit.author} · {place.data.photoCredit.license} ↗</a>}
              </div>
            </details>
            {companionEnabled ? <>
              <VisitEvidence place={place.data}/>
              <button type="button" className="tm-inline-action" onClick={()=>selectChapter('questions')}>
                <MessagesSquare size={16} aria-hidden/>{en?'Check community Q&A':'Xem hỏi đáp tại đây'}
              </button>
            </> : <PlaceEssentials place={place.data}/>}
            {world && place.data.timezone && <LocalClock zone={place.data.timezone}/>}
            {!companionEnabled && !world && <p className="tm-unverified-tip">{en?'Check hours and prices with the venue before visiting.':'Liên hệ điểm đến để kiểm tra giờ mở cửa và giá vé trước khi đi.'}</p>}
            </div>
            {hasMap && !detailMap && <div className="tm-visit-orientation">
              {world ?
                <a className="tm-world-coordinate" target="_blank" rel="noopener noreferrer" href={'https://www.openstreetmap.org/?mlat='+coords[0]+'&mlon='+coords[1]}>
                  <MapIcon size={23} aria-hidden="true"/><span>{en?'View on OpenStreetMap':'Xem trên OpenStreetMap'} ↗
                    <small>{coords[0].toFixed(4)}°, {coords[1].toFixed(4)}°</small>
                  </span>
                </a>:<TravelMap places={[place.data]} detail localOnly/>}
              {!target && <small>{en?'Area overview. Check the entrance before you go.':'Bản đồ khu vực. Kiểm tra lối vào trước khi đi.'}</small>}
            </div>}
            {duration?.visitLength && <button className="tm-inline-action tm-visit-duration" type="button"
              onClick={()=>{setReviewTopic('');selectStars(undefined);selectChapter('reviews')}}>
              <Clock3 size={16}/>@{duration.author.handle} · {lengths[duration.visitLength]}<ChevronRight size={16}/></button>}
            {target && <a className="tm-inline-action tm-visit-map" target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(target.join(','))}>
              <MapPin size={16}/>{t('Xem trên Google Maps')}</a>}
            {user && <div className="tm-actions">
              <button className="tm-button tm-primary" type="button" onClick={()=>setAdding(true)}><Plus size={17}/>{t('Thêm vào chuyến đi')}</button>
              {place.data.placeOffers && <OfferPlace place={place.data}/>}
            </div>}
          </section>
          <section id="postcard" tabIndex={-1}>
            <Postcard country={place.data.country} countryCode={place.data.countryCode} coordinates={place.data.coordinates}
              photoCredit={place.data.photoCredit} photo={place.data.photo} name={place.data.name} destination={place.data.destination}
              placeId={placeId} category={place.data.category}/>
          </section>
        </PlaceChapters>
          <DataSuggestions place={place.data}/>
          {discoveryEnabled && !suspended && (active==='experiences' || active==='practical') && <PlaceDiscovery key={placeId} place={place.data} signedIn={!!user} panel={panel} select={setPanel}/>}
        </div>}
        {storyId && <DataSuggestions place={place.data}/>}

        {adding && <AddPlaceToTrip placeOrigin={comesFromPost ? {postId:comesFromPost,commentId:state?.fromCommentId}:undefined} groupTrip={state?.groupTrip} place={place.data} close={() => setAdding(false)} />}
      </>}
    </div>
  </section>;
}
