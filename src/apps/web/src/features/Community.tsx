import {useReadingReturn} from './useReadingReturn';
import {ServiceDelay} from '@/components/tripmate/ServiceDelay';
import {observeFeedReads} from './feedReads';
import {useCommunityLearning} from './CommunityLearning';
import {usePlaceDirectory, useWorldPlaces} from '@/lib/world';
import {recordReturn,checkReturn} from '@/lib/returnSignals';
import { canMove, motion } from '@/lib/motion';
import {MemoryPlacePicker} from './MemoryPlacePicker';
import './community-reading.css';
import './create-studio.css';
import './community-opening.css';
import {FeedRefresh} from './FeedRefresh';
import {companionEnabled} from '@/lib/companion';
import {useSelectionSlide} from '@/components/tripmate/useSelectionSlide';
import {authorSamples} from './feedOrder';
import {AlignLeft,Bookmark,ChartNoAxesColumn,ListFilter,LockKeyhole,Tags} from 'lucide-react';
import {CommunityTrips} from './CommunityTrips';
import {Distribution,discoveryEnabled} from './Distribution';
import {alignSequence,SequenceFields,SequenceSummary} from './PostSequence';
import {postSequence} from '@tripmate/api-contract/social';
import {ExperienceFields,ExperienceNote} from './PostExperience';
import {postExperience} from '@tripmate/api-contract/social';
import {useQuestionList,WatchedQuestions} from './QuestionWatch';
import {EstimateForm,PostEstimate} from './PostEstimate';
import {emptyCost,readEstimate} from '@/lib/postEstimate';
import {PostOutline} from './PostOutline';
import { useVerticalPull } from '@/lib/useVerticalPull';
import {QuestionPlaces,RemoveAnswer} from './QuestionPlaces';
import { InvitePlace } from './InvitePlace';
import { useGroupSignal, useTripGrantSignal } from '@/lib/chatSignal';
import { useFollow } from './useFollow';
import { useAddressField } from './useAddressField';
import { signalKey } from '@/lib/signalKey';
import { needsDestination, placeKey, placeLabel } from '@/lib/placeLabels';
import { MeetingSearchField } from './MeetingSearchField';
import { useHeldDirectory, useHeldPinLabels, useMeetingSearch } from './useMeetingSearch';
import { useFeedVisibilitySignal } from '@/lib/feedVisibility';
import { useCommunityFeed } from './CommunityRoute';
import { AreaMatches } from '@/components/tripmate/DestinationMatches';
import { createPortal } from 'react-dom';
import { AddPlaceToTrip, type StopDraft } from './AddPlaceToTrip';
import { MeetingPointLink } from '@/components/tripmate/MeetingPointLink';
import { useDisconnected, usePageVisibility } from '@/lib/pageVisibility';
import { OpeningProfile, useCommunityProfile } from '@/lib/openingProfile';
import { catalogPreview } from './catalogPreview';
import { observeApproach, useNearTile } from '@/lib/useNearTile';
import { useCommunityRail, useDesktop } from '@/lib/useDesktop';
import { ReadingPosition } from './ReadingPosition';
import { useLanguage, useTranslate } from '@/lib/language';
import { DestinationMatches } from '@/components/tripmate/DestinationMatches';
import { searchText } from '@tripmate/api-contract/search';
import { usePostReading, useThreadPosition } from '@/lib/postReading';
import { directOpening, hasLiveTile, readOpeningReplies, readPostOpen, takeOpeningPhoto } from '@/lib/postOpen';
import { Component, createRef, memo, startTransition, type ReactNode, type Ref, useImperativeHandle, useCallback, useContext, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, Pencil, Text, CalendarPlus, AtSign, Users, Camera, ChevronLeft, ChevronRight, ChevronDown, MapPin, MessageCircle, Plus, Route as RouteIcon, Send, X } from 'lucide-react';
import type { z } from 'zod';
import type { comment, guideDetail, guideShelf, profileView } from '@tripmate/api-contract/social';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { Avatar } from '@/components/tripmate/Avatar';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { RotateCw, WifiOff } from 'lucide-react';
import { More, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { PostActions, photoCaption, photoLabel } from './PostCard';
import { TripMateError, writePost } from '@/lib/api';
import { PrivatePhoto, usePhotoAlbum } from '@/components/tripmate/PrivatePhoto';
import { fetchCatalog, fetchFeedPlaces, useCatalog, api, endpoint, operationKey, useMutation, usePaged, useVisiblePages, useResource, type Page } from '@/lib/api';
import { DraftChanged, discardComposerDraft, saveComposerDraft } from '@/state/postDrafts';
import { isDraftPhoto, prepareDraftPhotos, warmPhotos } from '@/lib/photoCodec';
import { enqueue } from '@/state/postOutbox';
import { useSession } from '@/lib/session';
import { LocationHint, NearbySearch } from './LocationHint';
import { phase, type TripEntry } from './journey';
import { groupHints, likeDetailPhoto, TaggedText,type Contact } from './PostInteraction';
import { Maximize2 } from 'lucide-react';
import './post-reader.css';
import './community-board.css';
import { captureStops } from '@/lib/captureStop';
import { composerChanged, blankPost, useWorkspace, type PostKind } from '@/state/workspace';
import { PhotoPreview } from './PhotoPreview';
import { PostAlbum } from './PostAlbum';
import { StoryStrip } from './Stories';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { PostCard, GuideAttachment, PlaceTags, audiences, audienceIcons, elapsed, type Post } from './PostCard';

type Comment = z.infer<typeof comment>;
type Guide = z.infer<typeof guideDetail>;

type Shelf = z.infer<typeof guideShelf>;
async function loadShelf(path: string, signal: AbortSignal): Promise<Shelf> {
  const result = await api<Shelf | Page<Guide>>(path, { signal, guidePreview: true, priority: 'low' });
  // During a rolling upgrade the previous API can still serve full guides.
  return { items: result.items.slice(0, 4).map(item => 'itinerary' in item
    ? { id: item.id, title: item.title, cover: item.cover, days: item.itinerary.length, handle: item.author.handle }
    : item) };
}

function GuideTeaser({ guide, pocket = false, featured = false, numbered }: { numbered?:number; guide: Shelf['items'][number]; pocket?: boolean; featured?: boolean }) {
  const t = useTranslate();
  // Native lazy loading can fetch the whole carousel several screens early.
  const defer = pocket && !!guide.cover && typeof IntersectionObserver !== 'undefined';
  const { tile, visible } = useNearTile(defer);
  const cover = !defer || visible ? guide.cover : null;
  // The first desktop guide spans the whole rail. Never use a square for it.
  const preview = cover && !featured ? catalogPreview(cover, pocket ? 'pocket' : 'rail') : cover;
  return <Link ref={tile} to={`/guides/${guide.id}`} state={{guideOrigin:'community'}} className="tm-guide-teaser">
    {numbered ? <span className="tm-guide-lettering" aria-hidden="true" data-cover={numbered}>0{numbered}</span> : guide.cover && <img alt="" src={preview ?? undefined} loading={pocket ? 'eager' : 'lazy'} fetchPriority={pocket?'auto':'low'} />}
    <div><strong>{guide.title}</strong>
      <small>{guide.days} {t("ngày", guide.days)} · @{guide.handle}</small>
    </div>
  </Link>;
}

const dailyQuestions = [
  'Bạn muốn quay lại nơi nào nhất?',
  'Món ăn nào khiến bạn nhớ cả chuyến đi?',
  'Bạn có mẹo nào để đi chơi tiết kiệm hơn?',
  'Chỗ ngắm hoàng hôn bạn thích nhất ở đâu?',
  'Có quán nhỏ nào bạn muốn giới thiệu?',
  'Nếu chỉ có một ngày rảnh, bạn sẽ đi đâu?',
  'Điều gì làm bạn bất ngờ trong chuyến đi gần nhất?',
];

function SuggestedAuthor({post,place}:{post:Post;place?:CatalogPlace}) {
  const t = useTranslate();
  const { handle, displayName } = post.author;
  const follow = useFollow(handle, false);
  const snippet=photoCaption(post).text.trim() || post.location || t('Mở bài viết');
  return <article>
    <Link to={'/u/'+handle}><Avatar handle={handle} name={displayName}/>
      <span><strong>{displayName || '@'+handle}</strong>{displayName && <small>@{handle}</small>}</span>
    </Link>
    <button type="button" className="tm-button" disabled={follow.pending}
      aria-label={t('Theo dõi')+' @'+handle} onClick={()=>void follow.run(undefined)}>
      {t('Theo dõi')}
    </button>
    <Link to={'/posts/'+post.id} className="tm-author-sample">
      {place?.photo && <img loading="lazy" width={60} height={60} alt="" src={catalogPreview(place.photo,'rail')}/>}
      <span>{place && <strong><MapPin size={14} aria-hidden="true"/>{place.name}</strong>}
        <span>{snippet}</span>
      </span>
      <ChevronRight size={16} aria-hidden="true"/>
    </Link>
    <Message error={follow.error}/>
  </article>;
}

function FollowingDiscovery({emptyFeed,railPlaces,watch,ask}: {emptyFeed:boolean;railPlaces?:CatalogPlace[];watch:ReturnType<typeof useQuestionList>;ask?:()=>void}) {
  const t = useTranslate();
  // These optional previews must expire like other social surfaces, but an
  // idle tab shouldn't replay up to four full feed pages every 90 seconds.
  const needed = emptyFeed || watch.empty;
  const [expired,setExpired] = useState(false);
  const publicFeed = usePaged<Post>(needed && !expired ? '/v1/community?mode=for-you' : null);
  usePageVisibility(hidden=>{if(hidden && needed)setExpired(true)});
  useFeedVisibilitySignal(needed && !expired,()=>setExpired(true),true);
  useEffect(()=>{
    if(!publicFeed.data)return;
    const expire=()=>setExpired(true);
    let blurred=false;
    const onBlur=()=>{blurred=true};
    const onFocus=()=>{if(blurred)expire()};
    const timer=window.setTimeout(expire,90_000);
    window.addEventListener('blur',onBlur);
    window.addEventListener('focus',onFocus);
    return ()=>{
      window.clearTimeout(timer);
      window.removeEventListener('blur',onBlur);
      window.removeEventListener('focus',onFocus);
    };
  },[publicFeed.data]);
  const withdrawn = useWorkspace(state => state.withdrawnPosts);
  const paused = useWorkspace(state => state.pausedPosts);
  const checking = useWorkspace(state => state.checkingPosts);
  const {context}=useCommunityFeed();
  const candidates=authorSamples(publicFeed.items,context,new Set([...withdrawn,...paused,...checking]));
  const authors=emptyFeed?candidates:[];
  const questions: Post[] = [];
  for (const item of publicFeed.items) {
    if (item.canDelete || item.groupId || item.visibility !== 'public'
      || withdrawn.includes(item.id) || paused.includes(item.id) || checking.includes(item.id)) continue;
    if (watch.empty && questions.length < 3 && item.purpose === 'question' && item.body.trim()) questions.push(item);
    if ((!emptyFeed || authors.length === 3) && (!watch.empty || questions.length === 3)) break;
  }
  // Only search automatically when there is no author to follow. Questions
  // use the same pages and let the reader decide whether to fetch more.
  const seekingAuthors = emptyFeed && !authors.length;
  const seekingQuestions = watch.empty && !questions.length;
  const pages = useVisiblePages(publicFeed, seekingAuthors);
  const loading = publicFeed.loading || pages.searching;
  const status = expired && needed ? <button className="tm-inline-action" type="button" onClick={()=>setExpired(false)}>
    <RotateCw size={16} aria-hidden="true"/>{t('Tải lại gợi ý')}
  </button> : <>
    <Message loading={loading && !watch.page.loading} error={pages.failure} retry={pages.retry}/>
    {(seekingAuthors || seekingQuestions) && !pages.searching && !pages.failure &&
      <More cursor={publicFeed.cursor} pending={publicFeed.more.pending} onMore={pages.next}/>}
  </>;
  const saved=useResource<Page<{id:string;available:boolean}>>(emptyFeed && !expired && !pages.denied?'/v1/saved?kind=place':null);
  const match=authors.find(post=>saved.data?.items.some(pin=>pin.available && post.placeIds.includes(pin.id)));
  const suggestions=pages.denied?[]:match?[match,...authors.filter(post=>post!==match)]:authors;
  // Use the rail's public place previews when available. A missing catalog
  // entry must never block following or delay the text of a public post.
  const previews = useResource<Page<CatalogPlace>>(
    !railPlaces && suggestions.some(post => post.placeIds.length === 1) ? '/v1/places' : null, fetchFeedPlaces<CatalogPlace>);
  const catalog=railPlaces??previews.data?.items;
  // Never promise a list of people until an eligible author has actually
  // loaded. The open question panel owns the only empty state in that view.
  const hasAuthors = suggestions.length > 0;
  const favorite=catalog?.find(p=>match?.placeIds.includes(p.id) && saved.data?.items.some(pin=>pin.available && pin.id===p.id));
  const showEmpty = !watch.open && !loading && !pages.failure && !publicFeed.cursor;
  return <>
    {watch.open && <WatchedQuestions watch={watch} suggestions={pages.denied ? [] : questions}/>}
    {status}
    {emptyFeed && (hasAuthors || showEmpty) && <section className="tm-discover-authors" data-empty={!hasAuthors}>
      {hasAuthors ? <header className="tm-follow-intro">
        <h2>{t('Gợi ý theo dõi')}</h2>
        {!watch.open && <p>{favorite && hasAuthors?<Link to={'/places/'+favorite.id}>{t('Đã lưu')} · {favorite.name}</Link>:t('Chưa có bài viết từ người bạn theo dõi.')}</p>}
      </header> : <>
        <h2>{t('Chưa có bài mới')}</h2>
        <p>{t('Bài viết của những người bạn theo dõi sẽ hiện ở đây.')}</p>
      </>}
      {suggestions.map(post=><SuggestedAuthor key={post.author.handle} post={post}
        place={post.placeIds.length===1?catalog?.find(place=>place.id===post.placeIds[0]):undefined}/>)}
      <div className="tm-actions">
        {ask && <button type="button" className={hasAuthors?'tm-inline-action':'tm-button tm-primary'} onClick={ask}>{t('Hỏi kinh nghiệm du lịch')}</button>}
        <Link className="tm-inline-action" to="/community">{t('Xem bảng tin')}</Link>
      </div>
    </section>}
  </>;
}

type TravelerProfile=z.infer<typeof profileView>;
function useTraveler(handle?:string){
  return useResource<TravelerProfile>(handle?'/v1/profiles/'+handle:null).data;
}

function SharedTastes({handles,tastes}:{handles:string[];tastes:string[]}){
  const t=useTranslate();
  const profiles=[useTraveler(handles[0]),useTraveler(handles[1]),useTraveler(handles[2])];
  const matches=profiles.flatMap(person=>{
    const sharedTaste=person?.tastes.find(taste=>tastes.includes(taste));
    return person && sharedTaste ? [<SimilarTraveler key={person.handle} person={person} sharedTaste={sharedTaste}/>] : [];
  });
  return matches.length ? <section className="tm-shared-tastes"><h2>{t("Người cùng gu du lịch")}</h2>{matches}</section> : null;
}

function SimilarTraveler({person,sharedTaste}:{person:TravelerProfile;sharedTaste:string}){
  const t=useTranslate();
  const {handle}=person;
  const follow=useFollow(handle,person.following);
  return <>
    <div className="tm-rail-person">
      <Link to={'/u/' + handle}><Avatar handle={handle} name={person.displayName} />
        <div><strong>{person.displayName || '@'+handle}</strong><small>{t("Cùng gu:")} {t(sharedTaste)}</small></div>
      </Link>
      <button type="button" className="tm-button" disabled={follow.pending}
        aria-label={person.following ? t("Bỏ theo dõi") : t("Theo dõi")}
        onClick={() => void follow.run(undefined)}>{person.following ? t("Đang theo dõi") : t("Theo dõi")}</button>
    </div>
    <Message error={follow.error} />
  </>;
}

type ComposerProps = {
  pickOnOpen?: {current:boolean};
  prompt?: string;
  board?: string;
  contact?: Contact;
  pickPlace: boolean;
  close: () => void;
  posted: (id: string) => void;
};

function BoardComposer({ ready, ...props }: ComposerProps & { ready: boolean }) {
  // A native photo picker can background the page. Keep its input connected
  // after the first grant, but withhold group details until both reads pass.
  const [opened, setOpened] = useState(ready);
  if (ready && !opened) setOpened(true);
  return opened ? <Composer {...props} contact={ready ? props.contact : undefined} /> : null;
}

function MentionChoices({people, body, query, choose}: {
  people: {handle:string; displayName:string}[]; body:string; query?:string; choose:(value:string)=>void;
}) {
  const t = useTranslate();
  const [filter,setFilter] = useState('');
  const searchable = people.length > 6;
  const term = searchText((searchable && filter || query || '').replace(/^@/, ''));
  const matches = people.filter(person => !term || person.handle.startsWith(term) || searchText(person.displayName).includes(term));
  // Replace only the unfinished handle, keeping paragraph breaks and spacing.
  const prefix = query === undefined ? body + (body && !/\s$/.test(body) ? ' ' : '') : body.slice(0,-query.length-1);
  const choices = matches.map(person => ({ person, text:prefix+'@'+person.handle }));
  const prompt = t('Tìm theo tên hoặc @tài khoản');
  return <>
    {searchable && <input type="search" autoComplete="off" aria-label={prompt} placeholder={prompt}
      value={filter} onChange={event=>setFilter(event.target.value)}
      onKeyDown={event=>{if(event.key==='Enter' && !event.nativeEvent.isComposing)event.preventDefault();}}/>}
    {term && !matches.length && <small role="status">{t("Chưa tìm thấy người phù hợp.")}</small>}
    {choices.some(item=>item.text.length>4000) && <small role="status">{t("Hãy rút gọn bài viết để có thể gắn thêm thẻ.")}</small>}
    <div className="tm-mention-options">
      {choices.map(({person,text})=><button key={person.handle} type="button" disabled={text.length>4000}
        onClick={()=>choose(text.length===4000?text:text+' ')}>
        {person.displayName} <small>@{person.handle}</small></button>)}
    </div>
  </>;
}

function Composer({ prompt, pickOnOpen, close, posted, pickPlace, board, contact }: ComposerProps) {
  const t = useTranslate();
  const en=useLanguage(state=>state.language==='en');
  const composeForm = useId();
  const addressId = useId();
  const addressInput = useRef<HTMLInputElement>(null);
  const [locating, setLocating] = useState(pickPlace);
  const [fileError, setFileError] = useState('');
  const origin = useLocation().state;
  const rememberWriter=useReadingReturn('composer');
  const captureTrip = origin?.captureTrip;
  const scope = board ? 'group:'+board : captureTrip ? 'trip:'+captureTrip : 'main';
  const source = useWorkspace(state => scope==='main' ? state.composer : state.scopedPosts[scope]);
  // A question shortcut is only a starting view. The first edit enters the
  // regular draft flow. Closing untouched must leave the next post unchanged.
  const [questionStart]=useState(()=>scope==='main' && origin?.askTrip && source && canAsk(source)
    ? {source,city:useWorkspace.getState().sampleInterest.city,initial:{...source,kind:'status' as const,purpose:'question' as const}} : undefined);
  const draft = questionStart && questionStart.source===source ? questionStart.initial : source ?? blankPost();
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  function liveDraft() {
    const state = useWorkspace.getState();
    return scope==='main' ? state.composer : state.scopedPosts[scope];
  }
  const purpose = draft.kind==='trip' ? undefined : draft.purpose;
  const sequence=draft.kind==='trip' || purpose?undefined:draft.sequence;
  const experience=draft.kind==='trip'?undefined:draft.experience;
  const estimate=draft.kind==='trip'?undefined:readEstimate(draft.costDraft);
  const missingPlace = purpose==='review' && draft.placeIds.length!==1;
  const [changeType,askType]=useState<string>();
  function setPostType(value:string){
    askType(undefined);
    edit({purpose:value==='review' || value==='question' ? value : undefined,
      experience:value==='tip'||value==='caution'||(value==='review'&&experience)
        ? {month:'',...experience,kind:value} : undefined});
    if(value==='review' && !draft.placeIds.length) setLocating(true);
  }
  const [tagging,setTagging]=useState(false);
  const query = draft.body.match(/(?:^|\s)@([a-zA-Z0-9_-]*)$/)?.[1];
  const [showAudience, setShowAudience] = useState(false);
  const needContacts = !board && (showAudience || tagging || query !== undefined || draft.groupId || (draft.kind === 'photo' && draft.files.length > 0));
  const contacts = usePaged<Contact>(needContacts ? '/v1/inbox?box=main' : null);
  const groups = contacts.items.filter(c=>c.kind==='trip');
  const hints = groupHints(groups);
  const audienceError = contacts.error ?? contacts.more.error;
  const audienceLoading = contacts.loading || contacts.more.pending;
  const audiencePage = useRef<{menu: HTMLDetailsElement; start: number} | null>(null);
  useLayoutEffect(() => {
    const page = audiencePage.current;
    if (!page || audienceLoading) return;
    audiencePage.current = null;
    // A keyboard user may have moved back to an audience while loading.
    if (!page.menu.open || (page.menu.contains(document.activeElement) &&
      !document.activeElement?.matches('[data-find-groups]'))) return;
    const options = page.menu.querySelectorAll<HTMLButtonElement>('[data-audience-group]');
    const target = options[page.start] ?? page.menu.querySelector<HTMLElement>('[data-find-groups]') ?? page.menu.querySelector('summary');
    target?.focus();
  }, [audienceLoading, contacts.data, contacts.depth, audienceError]);
  const groupId = board || draft.groupId;
  const allowVisit=import.meta.env.VITE_TRIPMATE_SHARED_VISIT!=='off' && draft.kind!=='trip' && !groupId &&
    purpose!=='question' && draft.placeIds.length===1;
  const sharedVisit=allowVisit && draft.sharedVisit===draft.placeIds[0]?draft.sharedVisit:undefined;
  const current = groups.find(c=>c.id===groupId);
  const thread = useResource<Contact>(!board && groupId && !current ? '/v1/inbox/'+encodeURIComponent(groupId) : null);
  const candidate = board ? contact : current ?? thread.data;
  const group = candidate?.kind === 'trip' && candidate.id === groupId ? candidate : undefined;
  const uid = useSession(state => state.user?.uid);
  // Preserve the draft without silently falling back to another audience.
  // Either the inbox page or the individual thread can supply the tag list.
  function recheckAudience() {
    contacts.refresh();
    if (!current) thread.refresh();
  }
  useGroupSignal(uid, board ? undefined : group?.id, recheckAudience);
  const [describePhotos, setDescribePhotos] = useState(false);
  const descriptions = draft.files.map((_, i) => draft.photoDescriptions?.[i] ?? '');
  const hasPhotos = draft.kind==='photo' && draft.files.length>0;
  const [chosen,setSelected]=useState(0);
  const selected=Math.min(chosen,Math.max(0,draft.files.length-1));
  const directPicker=useRef<HTMLInputElement>(null);
  // A camera tap is a single request. A reload, restoring a draft or going
  // back must never launch the system picker again.
  const bindPicker=useCallback((input:HTMLInputElement|null)=>{
    directPicker.current=input;
    if(input && pickOnOpen?.current){
      pickOnOpen.current=false;
      input.click();
    }
  },[pickOnOpen]);
  function movePhoto(from:number,to:number){
    if(from===to || !draft.files[from] || !draft.files[to])return;
    // The order used for alt text must match both the preview and upload.
    const order=draft.files.map((file,i)=>({file,description:descriptions[i]}));
    order.splice(to,0,...order.splice(from,1));
    setSelected(to);
    edit({files:order.map(item=>item.file),photoDescriptions:order.map(item=>item.description)});
  }
  const [photoAttempt,retryPhotos] = useState(0);
  const [checked,setChecked] = useState<{files:File[];attempt:number;failed:number[]}>();
  const checking = hasPhotos && (checked?.files!==draft.files || checked.attempt!==photoAttempt);
  const failed = hasPhotos && !checking ? checked?.failed ?? [] : [];
  const needsPhotos = checking || failed.length>0;
  useEffect(() => {
    if (!hasPhotos) return;
    const controller = new AbortController();
    void warmPhotos(draft.files, controller.signal).then(failed=>{
      if(!controller.signal.aborted)setChecked({files:draft.files,attempt:photoAttempt,failed});
    });
    return () => controller.abort();
  },[draft.files,hasPhotos,photoAttempt]);
  // A saved album belongs to the author even if the chat becomes unavailable.
  const trips = useResource(hasPhotos && (!groupId || group?.tripId || draft.albumTripId) ? '/v1/trips' : null, fetchCatalog<TripEntry>);
  const intendedTrip = groupId ? group?.tripId : captureTrip;
  const active = (trips.data?.items ?? []).filter(entry=>(!intendedTrip||entry.id===intendedTrip) && entry.available && entry.role!=='VIEWER' && entry.trip.state==='OPEN' && phase(entry.trip)==='active');
  const albumId = draft.kind==='photo' && draft.files.length ? draft.albumTripId ?? (active.length===1 && (!groupId || intendedTrip) ? active[0].id : '') : '';
  const album = trips.data?.items.find(t=>t.id===albumId);
  const unavailable = !!albumId && !!trips.data && (!album?.available || album.role==='VIEWER' || album.trip.state!=='OPEN');
  const albumUnchecked = !!albumId && !trips.data;
  // Keep the same subscription through a recheck. A transport error must
  // not start a new subscription on every retrieval of the same grant.
  const [checkingAlbum, setCheckingAlbum] = useState<{id:string; role:string}>();
  // An unlinked group album still exposes its trip title as an option.
  // Keep the existing grant listener while that option is visible.
  const watchedId = albumId || (hasPhotos && groupId ? group?.tripId : undefined);
  const watched = album ?? active.find(entry => entry.id === watchedId);
  const role = watched?.available ? watched.role : trips.loading && checkingAlbum && checkingAlbum.id === watchedId ? checkingAlbum.role : undefined;
  useTripGrantSignal(watchedId, role, uid, () => {
    if (!role || !watchedId || !watched?.available) return;
    setCheckingAlbum({id:watchedId, role});
    // Never silently replace an automatically suggested album with another
    // trip while the original grant is being checked.
    if (albumId && draft.albumTripId === undefined) saveDraft({...draft, albumTripId:albumId});
    trips.refresh();
  });
  const firstPhoto = hasPhotos ? draft.files[0] : undefined;
  const companions = groups.find(chat => albumId && chat.tripId === albumId)?.members ?? [];
  const direct = contacts.items.flatMap(chat=>chat.kind==='direct' && !chat.pending ? [chat.participant] : []);
  const people = groupId ? group?.members ?? [] : [...direct].sort((a,b) =>
    Number(companions.some(p => p.handle === b.handle)) - Number(companions.some(p => p.handle === a.handle)));
  const [dismissedStop, setDismissedStop] = useState(false);
  const photo = draft.files.at(-1);
  const suggestion = photo && albumId && albumId === captureTrip && !board && !groupId
    && !dismissedStop && !unavailable && !trips.refreshing && !trips.error
    ? captureStops.get(photo) : undefined;
  const stop = suggestion && album?.available && suggestion.tripId === albumId && suggestion.revision === album.trip.revision
    ? suggestion : undefined;
  const directory = usePlaceDirectory([...draft.placeIds,stop?.placeId],locating || !!draft.placeIds.length || !!stop?.placeId);
  const places = directory.data?.items ?? [];
  const { strip, labels } = useHeldPinLabels(directory.data?.items, !!draft.placeIds.length);
  const attached = draft.placeIds.map(id => labels.find(place => place.id === id));
  const unresolved = attached.some(place => !place);
  const retryNames = directory.error || !places.length;
  const itineraryPlace = stop?.placeId ? places.find(item => item.id === stop.placeId) : undefined;
  const itineraryLabel = itineraryPlace?.name ?? stop?.location?.trim();
  const writer = useRef<HTMLTextAreaElement>(null);
  function saveDraft(value:ReturnType<typeof blankPost>){
    const state=useWorkspace.getState();
    if(scope!=='main') state.update('scopedPosts',{...state.scopedPosts,[scope]:value});
    else state.update('composer',value);
  }
  const user = useCommunityProfile(true);
  const guides = usePaged<Guide>(draft.kind === 'trip' && user.data?.profile ? endpoint('/v1/guides', { handle: user.data.profile.handle }) : null);
  const guide = guides.items.find(item => item.id === draft.tripId);
  const AudienceIcon = audienceIcons[draft.visibility];
  const canTag = !groupId || !!group;
  const selectedHint = group && hints.get(group.id);
  const audience = groupId ? group?.title || (thread.error ? t('Chọn lại người xem') : t('Nhóm kín')) : t(audiences[draft.visibility]);
  const [confirmClose, setConfirmClose] = useState(false);
  const author = useRef<HTMLDivElement>(null);
  const [preview,setPreview]=useState(false);
  const [gridPreview,setGridPreview]=useState(false);
  const showAuthor = !preview && !confirmClose && Boolean(user.data?.profile);
  const [authorClipped, setAuthorClipped] = useState(false);
  useLayoutEffect(() => {
    const row = author.current;
    if (!row) return;
    const observer = new IntersectionObserver(entries => {
      setAuthorClipped(entries[entries.length - 1].intersectionRatio < .95);
    }, { root: row.closest('.tm-dialog-body'), threshold: .95 });
    observer.observe(row);
    return () => observer.disconnect();
  }, [showAuthor, board]);
  const edit = (value: Partial<typeof draft>) => saveDraft({ ...draft, operationId: '', ...(value.files && {photoKey:''}),
    ...(value.placeIds && draft.sequence && {sequence:alignSequence(draft.sequence.kind,value.placeIds,draft.sequence)}),
    ...((draft.costDraft || draft.experience || draft.sequence) && ((value.visibility!==undefined && value.visibility!==draft.visibility) ||
      (value.groupId!==undefined && value.groupId!==draft.groupId)) && {reconfirmExtras:true}),
    ...(['placeIds','groupId','purpose','kind','visibility'].some(key=>key in value) && {sharedVisit:undefined}), ...value });
  const address = useAddressField(draft.location, location => edit({ location }));
  const keep = useMutation(async () => {
    const {actor} = useWorkspace.getState();
    const generation = useSession.getState().generation;
    const current = () => generation===useSession.getState().generation && useWorkspace.getState().actor===actor && liveDraft()===draft;
    if (!actor) throw new Error('Phiên đăng nhập đã thay đổi.');
    const snapshot = {...draft, files:await prepareDraftPhotos(draft.files), photoKey:operationKey(),
      albumTripId:hasPhotos && (!groupId || group) ? albumId : draft.albumTripId};
    if (scope==='main' && composerChanged(actor)) throw new DraftChanged();
    await saveComposerDraft(actor,scope,snapshot,current);
    if (current()) saveDraft({...snapshot,baseKey:snapshot.photoKey});
    return true;
  });
  const [stale, setStale] = useState(false);
  const conflict = stale || keep.error instanceof DraftChanged;
  async function clear() {
    const {actor} = useWorkspace.getState();
    const newer = actor && scope==='main' && composerChanged(actor);
    saveDraft(blankPost());
    if (actor && !newer) await discardComposerDraft(actor,scope,draft.baseKey).catch(()=>{});
  }
  async function saveAndClose() {
    if (await keep.run(undefined) && mounted.current) close();
  }
  const write = useMutation(async () => {
    const generation = useSession.getState().generation;
    const operationId = draft.operationId || operationKey();
    const submitted = {...draft,operationId,albumTripId:albumId};
    saveDraft(submitted);
    const result = await api<{ id: string }>('/v1/community', { method: 'POST', generation, body: {
      operationId, kind: draft.kind, distribute:draft.distribute, purpose, sharedVisit, estimate, experience, sequence, body: draft.body, location: address.label || undefined, albumTripId:albumId||undefined, groupId: groupId || undefined, visibility: groupId ? 'private' : draft.visibility, placeIds: draft.placeIds,
      guideId: draft.kind === 'trip' ? draft.tripId : null, guideVersion:draft.kind==='trip'?guide?.version:undefined, mediaIds: [],
    } });
    return {...result,submitted};
  },draft.kind==='trip'?guide:undefined);
  const guideChanged=write.error instanceof TripMateError && write.error.code==='guide-unavailable';
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (cannotPost) return;
    const {actor} = useWorkspace.getState();
    if (actor && scope==='main' && draft.baseKey && composerChanged(actor)) {
      setStale(true);
      return;
    }
    if (draft.kind === 'photo') {
      if (!hasPhotos || albumUnchecked || unavailable) return;
      enqueue({...draft, sharedVisit, location:address.label, operationId:draft.operationId || operationKey(), albumTripId:albumId, groupId}, scope);
      saveDraft(blankPost());
      close();
      return;
    }
    const result = await write.run(undefined);
    // Back can unmount this form and reopen a fresh editor before the
    // receipt arrives. Only clear the exact draft that was submitted.
    if (result && liveDraft()===result.submitted) {
      if(purpose==='question')recordReturn('question',result.id);
      void clear();
      if (mounted.current) posted(result.id);
    }
  }
  const dirty = Boolean(draft.experience || draft.costDraft || draft.body || draft.location || draft.files.length || draft.placeIds.length || draft.tripId);
  function requestClose() {
    if (write.pending || keep.pending) return;
    if (preview) return setPreview(false);
    if (confirmClose) return setConfirmClose(false);
    if (dirty) setConfirmClose(true);
    else close();
  }
  const busy = write.pending || keep.pending;
  const audienceLabel = t('Ai có thể xem') + ' · ' + audience;
  const audienceBadge = <>{groupId ? <Users size={16}/> : <AudienceIcon size={16}/>}<span>{audience}</span></>;
  const pinnedAudience = showAuthor && authorClipped && (board
    ? <span className="tm-audience-return" title={audienceLabel}>{audienceBadge}</span>
    : <button className="tm-audience-return" type="button" aria-label={audienceLabel} disabled={busy}
        onClick={() => {
          const picker = author.current?.querySelector<HTMLDetailsElement>('details');
          if (!picker) return;
          picker.closest('.tm-dialog-body')?.scrollTo({ top: 0, behavior: 'instant' });
          picker.querySelector('summary')?.focus({ preventScroll: true });
          picker.open = true;
        }}>{audienceBadge}<ChevronDown size={16}/></button>);
  const save = <button type="button" className="tm-button tm-draft-save" disabled={busy || needsPhotos || !(draft.experience || draft.costDraft || draft.body || draft.files.length || draft.location || draft.tripId || draft.placeIds.length)} onClick={saveAndClose}>
    <Bookmark size={18} aria-hidden="true"/>{keep.pending?t("Đang lưu…"):t("Lưu nháp")}</button>;
  const filePicker = <input ref={bindPicker} type="file" accept="image/*" multiple onChange={event => {
                const files = draft.files.concat(Array.from(event.target.files ?? []));
                setFileError(files.length > 5 ? 'Mỗi bài có tối đa 5 ảnh. Bạn có thể thay ảnh bằng dấu ×.' : '');
                if(files.length>draft.files.length){
                  setSelected(draft.files.length);
                  edit({ kind:'photo', files: files.slice(0, 5) });
                }
                event.target.value = '';
              }}/>;
  const saveError = (conflict || keep.error) && <small role="alert">{conflict ? t("Bản nháp đã thay đổi ở tab khác. Hãy sao chép phần bạn muốn giữ trước khi tải lại.") : t("Chưa lưu được trên thiết bị. Bài và ảnh vẫn ở đây. Hãy kiểm tra dung lượng hoặc thử lại.")}</small>;
  const awaitingReceipt = !!draft.operationId && draft.kind!=='photo' && !busy &&
    (!write.error || !(write.error instanceof TripMateError) || write.error.status >= 500);
  const reconfirm=draft.kind!=='trip' && !!draft.reconfirmExtras && !!(draft.costDraft || experience || sequence);
  const offline=useDisconnected();
  const cannotPost=offline || guideChanged || (draft.kind!=='trip' && changeType!==undefined) || reconfirm || (!!sequence && !postSequence.safeParse(sequence).success) || (!!experience && (!postExperience.safeParse(experience).success || !draft.body.trim())) || (draft.kind!=='trip' && !!draft.costDraft && !estimate) || busy || conflict || needsPhotos || missingPlace || (!!purpose && !draft.body.trim()) || unresolved || !!address.excess || albumUnchecked || unavailable || Boolean(groupId && !group) ||
    (draft.kind === 'status' && !draft.body.trim()) || (draft.kind === 'photo' && !draft.files.length) || (draft.kind === 'trip' && (!draft.tripId || !guide));
  return <Modal title={confirmClose ? t("Lưu bản nháp?") : preview ? t("Bản xem trước") : t("Tạo bài viết mới")} busy={busy} dismissInPlace={dirty || preview || confirmClose} close={requestClose} className="tm-dialog-composer" headerAction={<>{pinnedAudience}{!confirmClose && <button type="button" className="tm-text-button tm-preview-switch" disabled={preview ? busy : cannotPost || !user.data?.profile || (draft.kind==='trip' && !guide)}
      onClick={()=>{
        if (!preview && hasPhotos && draft.albumTripId === undefined) edit({albumTripId:albumId});
        setGridPreview(false);setPreview(!preview);
      }}>{t(preview?'Chỉnh sửa':'Xem trước')}</button>}</>} sheet footer={!confirmClose && <>
    {offline && <small role="status">{en?'You can keep writing. Reconnect to publish.':'Bạn vẫn có thể viết nháp. Kết nối lại để đăng.'}</small>}
    {saveError}{!preview && save}
    {preview && <span className="tm-submit-audience">{audienceBadge}</span>}

    <button className="tm-button tm-primary" aria-busy={write.pending} type="submit" form={composeForm} disabled={cannotPost}>
      {write.pending ? t("Đang đăng…") : awaitingReceipt ? t("Thử lại") : t("Đăng bài")}
      {!write.pending && <Send size={17} aria-hidden="true"/>}
    </button>
  </>}>
    {confirmClose ? <div className="tm-stack">
      <p className="tm-muted">{t("Bài và ảnh được giữ trên thiết bị này tối đa 7 ngày hoặc đến khi bạn đăng xuất.")}</p>
      {saveError}
      {needsPhotos && <small role="status">{t(checking?'Đang kiểm tra ảnh…':'Chọn Viết tiếp để sửa ảnh trước khi lưu nháp.')}</small>}
      <div className="tm-actions">
        {save}
        <button type="button" className="tm-button tm-danger-action" disabled={busy} onClick={() => {
          void clear();
          close();
        }}>{t("Bỏ bản nháp")}</button>
        <button type="button" className="tm-text-button" disabled={busy} onClick={() => setConfirmClose(false)}>{t("Viết tiếp")}</button>
      </div>
    </div> : <form className="tm-form tm-composer-form" data-photo={draft.kind==='photo'} id={composeForm} onSubmit={submit}>
      {preview && <article className="tm-draft-preview tm-stack" aria-label={t("Bản xem trước")}>
        <header className="tm-preview-byline">{user.data?.profile && <>
          <Avatar handle={user.data.profile.handle} name={user.data.profile.displayName}/>
          <strong>{user.data.profile.displayName}</strong></>}
          <small className="tm-inline-meta tm-preview-audience">{groupId ? <Users size={14}/> : <AudienceIcon size={14}/>}{audienceLabel}</small>
        </header>
        {sharedVisit && <strong>{t('Tôi đã ghé')} · {attached[0]?.name}</strong>}
        {purpose && <strong>{t(purpose==='review'?'Kể trải nghiệm':'Hỏi đáp')}</strong>}
        <ExperienceNote value={experience}/>
        <PostEstimate value={estimate}/>
        {hasPhotos && <div className="tm-frame-switch">
          <button type="button" aria-pressed={!gridPreview} onClick={()=>setGridPreview(false)}>{en?'Feed':'Bảng tin'}</button>
          <button type="button" aria-pressed={gridPreview} onClick={()=>setGridPreview(true)}>{en?'Profile cover':'Ảnh bìa trên hồ sơ'}</button>
        </div>}
        {hasPhotos && gridPreview?<div className="tm-tile-preview"><PhotoPreview file={draft.files[0]} alt={descriptions[0] || t("Ảnh")}/></div>:hasPhotos && <div className="tm-roll" data-single={draft.files.length===1}>
          {draft.files.map((file,i)=><figure key={i}><PhotoPreview file={file} alt={descriptions[i] || t("Ảnh")}/></figure>)}
        </div>}
        {!gridPreview && draft.body.trim() && <p>{draft.body}</p>}
        {draft.kind==='trip' && <strong>{guide?.title ?? t('Lịch trình')}</strong>}
        {sequence?<SequenceSummary value={sequence} names={attached.map(place=>place?.name)}/>:attached.map(place=>place && <span className="tm-inline-meta" key={place.id}><MapPin size={16}/>{placeLabel(place,labels)}</span>)}
        {address.label && <span className="tm-inline-meta"><MapPin size={16}/>{address.label}</span>}
        {!companionEnabled && albumId && album?.available && <small>{t('Album chuyến đi')} · {album.trip.title}</small>}
        {cannotPost && !offline && !busy && <p role="alert">{t('Kiểm tra lại trước khi đăng.')}</p>}
      </article>}
      {companionEnabled && preview && albumId && album?.available && !unavailable && !trips.refreshing && !trips.error &&
        <aside className="tm-preview-album">
          <LockKeyhole size={16} aria-hidden/>
          <strong>{en ? 'Your trip album' : 'Album của bạn'} · {album.trip.title}</strong>
          <small>{en ? 'The post won’t include the album name, itinerary, private notes or ledger entries.' :
            'Bài viết không kèm tên album, lịch trình, ghi chú riêng hay các khoản trong sổ chi phí.'}</small>
        </aside>}
      <fieldset hidden={preview} disabled={busy} className="tm-form">
        {user.data?.profile && <div ref={author} className="tm-composer-author">
          <Avatar handle={user.data.profile.handle} name={user.data.profile.displayName} />
          <div><strong>{user.data.profile.displayName}</strong>
            {board ? <small className="tm-inline-meta"><Users size={15}/> {group?.title ?? t("Đang tải…")}</small> :
            <ActionMenu className="tm-audience-picker" onClose={()=>{ audiencePage.current=null; }} onOpen={() => setShowAudience(true)} label={audienceLabel} trigger={<>
              {groupId ? <Users size={14}/> : <AudienceIcon size={14} />}{audience}<ChevronDown size={14} /></>}>
              {Object.entries(audiences).map(([value, label]) => <button type="button" key={value}
                aria-pressed={!groupId && draft.visibility === value} onClick={() => edit({ groupId:'',visibility: value as Post['visibility'] })}>
                  {t(label)}
                  {!groupId && draft.visibility===value && <Check size={18} className="tm-audience-check" aria-hidden="true"/>}
                </button>)}
              {groups.map(chat=><button data-audience-group type="button" key={chat.id} aria-pressed={chat.id===groupId} onClick={()=>edit({groupId:chat.id,visibility:'private',albumTripId:draft.albumTripId===''?'':undefined})}><Users size={16}/><span>{chat.title}
                {hints.has(chat.id) && <small className="tm-muted">{t("Có {people} trong nhóm").replace('{people}',hints.get(chat.id)!)}</small>}</span>
                {chat.id===groupId && <Check size={18} className="tm-audience-check" aria-hidden="true"/>}
              </button>)}
              {audienceError && !audienceLoading && <small role="alert">{t("Chưa tải được nhóm.")}</small>}
              {(audienceLoading || audienceError || contacts.cursor) && <button type="button" data-find-groups
                aria-disabled={audienceLoading} onClick={event=>{
                  event.stopPropagation();
                  if (audienceLoading) return;
                  const menu=event.currentTarget.closest('details');
                  if (!menu) return;
                  event.currentTarget.focus({preventScroll:true});
                  audiencePage.current={menu,start:groups.length};
                  if (contacts.error) contacts.refresh();
                  else void contacts.more.run(undefined);
                }}>{audienceLoading?t("Đang tải…"):audienceError?t("Thử lại"):t("Tìm thêm nhóm")}</button>}
            </ActionMenu>}
            {selectedHint && <small className="tm-muted tm-selected-group">{t("Có {people} trong nhóm").replace('{people}',selectedHint)}</small>}
          </div>
        </div>}
        {reconfirm && <label className="tm-check-row tm-reconfirm-post">
          <input type="checkbox" name="confirmAudienceDetails" checked={false} onChange={()=>edit({reconfirmExtras:undefined})}/>
          <span>{t('Giữ thông tin bổ sung cho bài này')} · {audience}</span>
        </label>}
        <div className="tm-post-visual">
        {hasPhotos ? <PostAlbum files={draft.files} descriptions={descriptions} selected={selected} failed={failed}
          replace={(from,to,index)=>{
            const current=liveDraft();
            if(!mounted.current || !current || current.files[index]!==from || from===to)return;
            const stop=captureStops.get(from);
            if(stop)captureStops.set(to,stop);
            saveDraft({...current,operationId:'',photoKey:'',files:current.files.map((f,i)=>i===index?to:f)});
          }}
          select={setSelected} move={movePhoto} add={()=>directPicker.current?.click()} remove={index=>{
            setFileError('');
            setSelected(Math.max(0,Math.min(index,draft.files.length-2)));
            edit({kind:draft.files.length===1?'status':'photo',files:draft.files.filter((_,i)=>i!==index),photoDescriptions:descriptions.filter((_,i)=>i!==index)});
          }}/> : draft.kind==='photo' && <div className="tm-roll tm-order-roll" data-empty="true">
          <label className="tm-add-image"><Camera size={28}/>{t("Chọn ảnh")}<small>{t('Tối đa 5 ảnh')}</small>
            {filePicker}
          </label>
        </div>}
        </div>
        <div className="tm-post-fields">
        <label className="tm-primary-caption"><span className="sr-only" id="tm-post-composer-body">{t("Nội dung")}</span><textarea ref={writer} aria-labelledby="tm-post-composer-body"
          value={draft.body} onChange={event => edit({ body: event.target.value })} rows={draft.kind==='photo'?1:3}
          placeholder={experience?.kind==='tip'?t('Nên thử điều gì, vào lúc nào?'):experience?.kind==='caution'?
            t('Bạn gặp điều gì và cần lưu ý gì trước khi đi?'):purpose==='question' ? (questionStart?.city ? t('Bạn muốn hỏi gì về {city}?').replace('{city}',questionStart.city) : t("Bạn cần gợi ý gì cho chuyến đi?")) : purpose==='review' ?
            t("Bạn đã trải nghiệm điều gì ở đây?") : prompt || (hasPhotos?t('Viết chú thích…'):t("Bạn muốn kể gì về chuyến đi này?"))} maxLength={4000} />
          {draft.body.length>3600 && <small className="tm-remaining">{draft.body.length} / 4000</small>}
        </label>
        <div className="tm-compose-tools" data-photograph={hasPhotos}>
          {hasPhotos ? draft.files.length < 5 && <span hidden>{filePicker}</span> :
          <button type="button" aria-pressed={draft.kind === 'photo'} onClick={() => {
            if(draft.kind==='photo') edit({kind:'status'});
            else if(draft.files.length)edit({kind:'photo'});
            else directPicker.current?.click();
          }}><Camera size={20}/>{t("Ảnh")}</button>}
          <button type="button" aria-expanded={locating} onClick={() => {
            setLocating(!locating);
            if(!locating)requestAnimationFrame(()=>addressInput.current?.focus());
          }}><MapPin size={20}/>{t("Địa điểm")}</button>
          <button type="button" disabled={!canTag} aria-expanded={canTag && (tagging || query!==undefined)} onClick={()=>setTagging(!tagging)}><AtSign size={20}/>{t("Gắn thẻ")}</button>
          {!hasPhotos && <button type="button" aria-pressed={draft.kind === 'trip'} onClick={() => edit({kind: draft.kind === 'trip' ? 'status' : 'trip'})}><RouteIcon size={20}/>{t("Lịch trình")}</button>}
        </div>
        {draft.kind!=='trip' && <PostOutline body={draft.body} change={body=>edit({body})}
          finish={()=>writer.current?.focus()}
          attachPhotos={draft.files.length<5?()=>directPicker.current?.click():undefined}
          attachGuide={!hasPhotos && !sequence && !draft.sharedVisit && !experience && !draft.costDraft && !purpose?()=>{
            edit({kind:'trip'});
            requestAnimationFrame(()=>document.getElementById(composeForm)?.querySelector<HTMLElement>('.tm-guide-selection')?.scrollIntoView({block:'nearest'}));
          }:undefined}
          addPlaces={!purpose?()=>{
            if(draft.placeIds.length>=2){
              if(!sequence)edit({sequence:alignSequence('diary',draft.placeIds)});
              requestAnimationFrame(()=>document.getElementById(composeForm)?.querySelector<HTMLElement>('[name="sequenceKind"]')?.focus());
            }else{
              setLocating(true);
              requestAnimationFrame(()=>addressInput.current?.focus());
            }
          }:undefined}
          addEstimate={()=>{
            if(!draft.costDraft)edit({costDraft:emptyCost()});
            requestAnimationFrame(()=>document.getElementById(composeForm)?.querySelector<HTMLElement>('[name="cost-min"]')?.focus());
          }}
          startQuestion={import.meta.env.VITE_TRIPMATE_POST_PURPOSE!=='off' && !sequence && !experience && !purpose && !draft.sharedVisit?
            ()=>{setPostType('question');writer.current?.focus()}:undefined}/>}
        {fileError && <small role="status">{t(fileError)}</small>}
        {draft.kind!=='photo' && <span hidden>{filePicker}</span>}
        {draft.kind!=='trip' && (import.meta.env.VITE_TRIPMATE_POST_PURPOSE!=='off' || purpose) &&
          <div className="tm-post-purpose">
            <label><Tags size={19} aria-hidden="true"/><span>{t("Loại bài viết")}</span>
              <select value={purpose ?? experience?.kind ?? ''} onChange={event=>{
                const value=event.target.value;
                if((experience?.month||experience?.recheckOn)&&(!value||value==='question'))askType(value);
                else setPostType(value);
              }}>
                <option value="">{t('Chia sẻ')}</option>
                <option value="tip">{t("Mẹo du lịch")}</option>
                <option value="caution">{t("Lưu ý khi ghé")}</option>
                <option value="question">{t("Hỏi đáp")}</option>
                <option value="review">{t("Kể trải nghiệm")}</option>
              </select>
              <ChevronDown size={16} aria-hidden="true"/>
            </label>
            {changeType!==undefined && <div className="tm-stack" role="group" aria-label={t('Bỏ thời điểm trải nghiệm?')}>
              <small role="alert">{t('Bỏ thời điểm trải nghiệm?')}</small>
              <div className="tm-actions">
                <button type="button" className="tm-text-button" onClick={()=>askType(undefined)}>{t('Giữ loại bài')}</button>
                <button type="button" className="tm-button tm-danger-action" onClick={()=>setPostType(changeType)}>{t('Bỏ thời điểm')}</button>
              </div>
            </div>}

            {purpose==='review' && !missingPlace && attached[0] && <Link target="_blank" rel="noopener" className="tm-inline-action"
              to={'/places/'+draft.placeIds[0]+'?chapter=reviews'}>{t('Chấm sao tại địa điểm')} · {attached[0].name}</Link>}
            {purpose==='question' && <small>{t(draft.placeIds.length>=2?'Người đọc có thể so sánh giờ mở cửa và giá vé khi có dữ liệu.':'Gắn hai địa điểm để người đọc so sánh.')}</small>}
            {purpose && <small role="status">{t(purpose==='question' ? 'Người xem có thể gợi ý địa điểm trong bình luận.' :
              missingPlace ? 'Chọn đúng một địa điểm trong danh mục để đánh giá.' : 'Bài viết này không làm thay đổi điểm sao của địa điểm.')}</small>}
          </div>}
        {purpose==='review' && <label className="tm-check-row">
          <input type="checkbox" checked={!!experience} onChange={event=>edit({experience:event.target.checked?{kind:'review',month:''}:undefined})}/>
          <span>{t('Thêm thời điểm trải nghiệm')}</span>
        </label>}
        {experience && <ExperienceFields value={experience} change={experience=>edit({experience})}/>}
        {checking && <small role="status">{t('Đang kiểm tra ảnh…')}</small>}
        {failed.length>0 && <div className="tm-photo-errors" role="alert">
          <span>{t('Không xử lý được ảnh {n}. Hãy thử lại hoặc bỏ ảnh lỗi.').replace('{n}',failed.map(i=>i+1).join(', '))}</span>
          <button type="button" className="tm-text-button" onClick={()=>retryPhotos(value=>value+1)}>{t('Thử lại')}</button>
        </div>}
        {hasPhotos && <details className="tm-photo-descriptions" onToggle={event => setDescribePhotos(event.currentTarget.open)}>
          <summary><AlignLeft size={20} aria-hidden="true"/>{t('Mô tả ảnh')}{descriptions.some(s => s.trim()) && <small> · {descriptions.filter(s => s.trim()).length}/{descriptions.length}</small>}<ChevronDown size={16} aria-hidden="true"/></summary>
          {describePhotos && <p className="tm-muted">{t('Giúp người dùng trình đọc màn hình hình dung từng ảnh.')}</p>}
          {describePhotos && draft.files.map((file, i) => <label key={i}>
            <PhotoPreview file={file} alt=""/>
            <span>{t('Ảnh {n} trên {total}').replace('{n}', String(i + 1)).replace('{total}', String(draft.files.length))}</span>
            <textarea rows={2} maxLength={500} value={descriptions[i]} placeholder={t('Điều gì nổi bật trong ảnh này?')}
              onChange={event => edit({photoDescriptions: descriptions.map((value, index) => index === i ? event.target.value : value)})}/>
          </label>)}
        </details>}
        {prompt && !preview && !groupId && draft.kind==='status' && !draft.location && !draft.placeIds.length &&
          <MemoryPlacePicker choose={id=>{
            edit({placeIds:[id]});
            setLocating(false);
            writer.current?.focus();
          }}/>}
        {!groupId && !albumId && draft.kind!=='trip' && draft.visibility==='public' &&
          <Distribution draft={draft} edit={edit} count={draft.files.length}/>}
        {groupId && !group && thread.error && (thread.error instanceof TripMateError && [403,404,410].includes(thread.error.status)
          ? <div role="alert" className="tm-message">
            <p>{t("Nhóm này không còn khả dụng. Chọn lại người xem hoặc lưu nháp.")}</p>
            <button type="button" className="tm-button" onClick={recheckAudience}>{t("Thử lại")}</button>
          </div>
          : <Message error={thread.error} retry={recheckAudience}/>)}
        {canTag && (tagging || query!==undefined) && <div className="tm-people-picker">
          {!groupId && <Message loading={contacts.loading} error={contacts.error} retry={contacts.refresh}/>}
          <MentionChoices key={JSON.stringify([groupId,query])} body={draft.body} query={query}
            people={people.filter(person=>person.handle!==user.data?.profile?.handle)}
            choose={body=>{edit({body});setTagging(false);writer.current?.focus();}}/>
          <small>{!groupId && draft.visibility==='private' ? t("Chỉ mình bạn xem được bài này. Người được nhắc sẽ không nhận thông báo.") :
            t("Gõ @ để nhắc bạn bè. Chỉ người có quyền xem mới nhận thông báo.")}</small>
          {!groupId && <More cursor={contacts.cursor} pending={contacts.more.pending} onMore={()=>void contacts.more.run(undefined)}/>}
        </div>}
        {draft.kind === 'trip' && <div className="tm-stack tm-guide-selection">
          {(draft.purpose||draft.experience||draft.costDraft) && <small role="status">{t('Lịch trình tạm ẩn loại bài và khoảng chi phí. Tắt Lịch trình để tiếp tục sửa.')}</small>}
          <Message loading={guides.loading} error={guides.error} retry={guides.refresh}/>
          {guides.items.length > 0 && <label>{t("Cẩm nang đã xuất bản")}<select value={draft.tripId} onChange={event => edit({ tripId: event.target.value })}>
            <option value="">{t("Chọn lịch trình")}</option>
            {guides.items.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select></label>}
          <More cursor={guides.cursor} pending={guides.more.pending} onMore={() => void guides.more.run(undefined)} />
          {guide && <GuideAttachment className="tm-composer-attachment" title={guide.title} cover={guide.cover} facts={<>
            <p className="tm-muted">{guide.itinerary.length} {t("ngày", guide.itinerary.length)} · {guide.destination}</p>
            <GuideFacts compact travelMonth={guide.travelMonth} costRange={guide.costRange} />
          </>}>
            <button type="button" aria-label={t("Bỏ đính kèm cẩm nang")} className="tm-icon-button" onClick={() => edit({ tripId: '' })}><X size={16} /></button>
          </GuideAttachment>}
          {!guide && <div className="tm-stack"><Link className="tm-inline-action" to="/guides/new" state={{writerFrom:'community'}} onClick={rememberWriter}>{t("Tạo cẩm nang mới")}</Link>
            <Link className="tm-inline-action" to="/trips">{t("Chọn chuyến đi để xuất bản lịch trình")}</Link>
            <small className="tm-muted">{t("Chỉ chia sẻ lịch trình đã duyệt. Chi tiêu và ghi chú riêng vẫn được giữ kín.")}</small></div>}
        </div>}
        {albumId && <div className="tm-trip-hint">
          <small role="status"><RouteIcon size={16}/> {albumUnchecked
            ? trips.error ? t('Chưa kiểm tra được chuyến đi. Thử lại hoặc gỡ liên kết để đăng.') : t('Đang kiểm tra chuyến đi…')
            : unavailable ? t("Chuyến đã đóng hoặc bạn không còn quyền lưu. Gỡ liên kết để đăng.")
            : t('Kỷ niệm')+' · '+(album?.available ? album.trip.title : t('Chuyến của bạn'))}</small>
          {albumUnchecked && !!trips.error && <button type="button" aria-label={t('Kiểm tra lại chuyến đi')} onClick={trips.refresh}>{t('Thử lại')}</button>}
          <button type="button" className="tm-icon-button" aria-label={t("Bỏ liên kết chuyến đi")} onClick={()=>edit({albumTripId:''})}><X size={16}/></button>
        </div>}
        {hasPhotos && active.map(entry=>{
          // Relinking a memory must not require changing the audience.
          // While the group is unresolved, never suggest another trip.
          if(!entry.available || (groupId && group?.tripId!==entry.id)) return null;
          const chat=!groupId && groups.find(c=>c.tripId===entry.id);
          if(albumId===entry.id && !chat) return null;
          return <div key={entry.id} className="tm-trip-hint">
            {albumId!==entry.id && <button type="button" onClick={()=>edit({albumTripId:entry.id})}>{t("Gắn với")} {entry.trip.title}</button>}
            {chat && <button type="button" onClick={()=>edit({groupId:chat.id,visibility:'private',albumTripId:albumId===''?'':entry.id})}><Users size={16}/> {t("Chọn")} {chat.title}</button>}
          </div>;
        })}
        {itineraryLabel && !draft.location && !draft.placeIds.length &&
          <div className="tm-location-hint">
            <button type="button" className="tm-trip-hint tm-inline-action" onClick={()=>edit(itineraryPlace ? {placeIds:[itineraryPlace.id]} : {location:itineraryLabel})}>
              <MapPin size={17}/><span><small>{t('Từ lịch hôm nay')} {t('· Chạm để thêm')}</small>{itineraryLabel}</span>
            </button>
            <button type="button" className="tm-icon-button" aria-label={t('Bỏ gợi ý vị trí')} onClick={()=>setDismissedStop(true)}><X size={16}/></button>
          </div>}
        {(locating || (draft.kind==='photo' && draft.files.length>0)) && !draft.location && !draft.placeIds.length &&
          <LocationHint key={draft.kind+':'+(draft.files[0]?.name??'')+draft.files[0]?.lastModified}
            photo={firstPhoto && !isDraftPhoto(firstPhoto) ? firstPhoto : undefined} choose={location=>{edit({location});setLocating(false);}}/>}
        {draft.kind!=='trip' && <EstimateForm value={draft.costDraft} change={costDraft=>edit({costDraft})}/>}
        {draft.kind!=='trip' && !purpose && <SequenceFields ids={draft.placeIds} names={attached.map(place=>place?.name)} value={sequence}
          change={(sequence,placeIds)=>edit({sequence,...(placeIds && {placeIds})})}/>}
        {allowVisit && attached[0] && <label className="tm-visit-consent">
          <input type="checkbox" aria-labelledby={composeForm+'-visit'} aria-describedby={composeForm+'-card'}
            checked={!!sharedVisit} onChange={e=>edit({sharedVisit:e.target.checked?draft.placeIds[0]:undefined})}/>
          <span>
            <span id={composeForm+'-visit'}>{t('Chia sẻ với người xem bài này rằng tôi đã ghé')} {attached[0].name}</span>
            <small id={composeForm+'-card'}>{en?'Unlock a private postcard in Profile → Check-ins.':'Mở bưu thiếp riêng trong Hồ sơ → Check-in.'}</small>
          </span>
        </label>}
        <div className="tm-actions" ref={strip}>
          {draft.placeIds.map((id,index) => {
            const place = attached[index];
            const name = place ? placeLabel(place, labels) : t('Địa điểm {n}').replace('{n}', String(index+1));
            return <button className="tm-chip" data-post-pin type="button" key={id}
              aria-label={t('Bỏ địa điểm')+' '+name} onClick={() => edit({ placeIds: draft.placeIds.filter(value => value !== id) })}>
              <MapPin size={15} />{name}<X size={13} />
            </button>;
          })}
          {draft.placeIds.length===1 && attached[0] && !draft.location && purpose!=='review' && !sequence &&
            <button type="button" className="tm-inline-action" onClick={()=>{
              edit({placeIds:[],location:attached[0]!.name});
              setLocating(true);
              requestAnimationFrame(()=>addressInput.current?.select());
            }}>{t('Sửa tên và bỏ ghim')}</button>}
          {unresolved && <small role="status">{directory.loading ? t('Đang tải tên địa điểm…') : retryNames
            ? t('Chưa xác nhận được địa điểm. Tải lại tên hoặc bỏ điểm trước khi đăng.')
            : t('Không tìm thấy địa điểm đã ghim. Hãy bỏ điểm đó trước khi đăng.')}</small>}
          {unresolved && !directory.loading && retryNames &&
            <button type="button" className="tm-inline-action" onClick={directory.refresh}>{t('Tải lại tên địa điểm')}</button>}
          {(locating || draft.location) && <div className="tm-location-field">
            <label htmlFor={addressId}>{t("Tên nơi bạn đến hoặc địa chỉ")}</label>
            <input {...address.input} id={addressId} ref={addressInput} enterKeyHint="done"
              onFocus={()=>setLocating(true)} placeholder={t("Ví dụ, Chợ đêm Sơn Trà, Đà Nẵng")}
              onKeyDown={event=>{
                // Completing an address must never submit the enclosing post.
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                event.preventDefault();
                if (address.excess) return;
                setLocating(false);
                event.currentTarget.blur();
              }}/>
            {draft.location && <button type="button" className="tm-icon-button" aria-label={t("Xóa địa chỉ")}
              onClick={()=>{
                edit({location:''});
                setLocating(true);
                addressInput.current?.focus();
              }}><X size={16}/></button>}
          </div>}
          {address.notice}
          {address.label && <small className="tm-muted">{t("Bài viết chỉ hiển thị tên này, không gắn tọa độ.")}</small>}
          {locating && address.label.length>=2 && places.filter(place => !draft.placeIds.includes(place.id) && searchText(place.name+' '+place.destination).includes(searchText(address.label))).slice(0,4).map(place =>
            <button key={place.id} type="button" className="tm-place-match" disabled={draft.placeIds.length >= (purpose==='review'?1:8)}
              onClick={() => {edit({placeIds:[...draft.placeIds,place.id],location:''}); setLocating(false);}}>
              <img src={place.photo} alt=""/>{placeLabel(place, places)}
            </button>)}
          {locating && <DestinationMatches query={address.label} worldPick={draft.placeIds.length >= (purpose==='review'?1:8)?undefined:place=>{edit({placeIds:[...new Set([...draft.placeIds,place.id])],location:'' }); setLocating(false);}} pick={location=>{edit({location});setLocating(false);}}/>}
        </div>
        </div>
      </fieldset>
      {guideChanged?
        <div className="tm-stack" role="alert"><span>{t('Lịch trình đã thay đổi hoặc bị gỡ. Hãy chọn lại trước khi đăng.')}</span>
          <button type="button" className="tm-inline-action" onClick={()=>{edit({tripId:''});setPreview(false);guides.refresh()}}>{t('Chọn lịch trình')}</button>
        </div>:write.error instanceof TripMateError && write.error.code==='new-posts-paused'?
        <p className="tm-message" role="alert"><Link to="/settings/privacy#posting-status">
          {document.documentElement.lang.startsWith('en')?'New posts are paused. View your posting status.':'Đang tạm dừng đăng bài mới. Xem quyền đăng bài.'}
        </Link></p>:awaitingReceipt ? <p className="tm-message" role="alert">{t("Chưa rõ bài đã đăng chưa. Thử lại với nội dung cũ để tránh đăng trùng.")}</p> : <Message error={write.error} />}
    </form>}
  </Modal>;
}

// Inbox filtering and post visibility checks can leave empty pages with a cursor.
function GroupBoards() {
  const t = useTranslate();
  const en = useLanguage(state => state.language === 'en');
  const tripsLabel = companionEnabled ? (en ? 'View trip list' : 'Xem danh sách chuyến đi') : t('Mở chuyến đi');
  const threads = usePaged<Contact>('/v1/inbox?box=main');
  const groups = threads.items.filter(thread => thread.kind === 'trip');
  const [term,search]=useState('');
  const matching=groups.filter(group=>searchText([group.title,...group.members.map(m=>m.displayName)].join(' ')).includes(searchText(term.trim())));
  const pages = useVisiblePages(threads, !groups.length);
  return <section className="tm-group-boards" aria-label={t("Nhóm của bạn")}>
    <Message loading={threads.loading || pages.searching} error={pages.failure} retry={pages.retry} />
    {!pages.denied && groups.length>0 && <div className="tm-group-index">
      <strong>{t("Nhóm của bạn")} · {groups.length}{threads.cursor?'＋':''}</strong>
      <Link className="tm-inline-action" to="/trips">{tripsLabel}</Link>
      <input type="search" value={term} aria-label={t('Tìm nhóm hoặc thành viên')} placeholder={t('Tìm nhóm hoặc thành viên')} onChange={event=>search(event.target.value)}/>
      {!matching.length && <p role="status">{t('Chưa tìm thấy trong các nhóm đã tải.')} <button type="button" className="tm-inline-action" onClick={()=>search('')}>{t('Xóa tìm kiếm')}</button></p>}
    </div>}
    {!pages.denied && matching.map(group => <Link key={group.id} to={endpoint('/community', { groupId: group.id })}>
      <div className="tm-group-faces" aria-hidden="true">
        {group.members.length ? group.members.slice(0,2).map(member =>
          <Avatar key={member.handle} handle={member.handle} name={member.displayName}/>) : <Users size={21}/>}
      </div>
      <span><strong>{group.title}</strong><small>{group.members.length} {t("thành viên")}{group.members.length>0 && ' · '+group.members.slice(0,2).map(m=>m.displayName).join(', ')}</small></span>
      <ChevronRight size={18} aria-hidden="true"/>
    </Link>)}
    {threads.data && !groups.length && !threads.cursor && !threads.refreshing && !pages.failure && <Empty>{t("Bạn chưa có nhóm chung.")} <Link to="/trips">{tripsLabel}</Link></Empty>}
    {threads.cursor && !groups.length && !pages.searching && !pages.failure && <p className="tm-muted">{t("Chưa thấy nhóm trong các hội thoại đã tải.")}</p>}
    {!pages.searching && !pages.failure && <More cursor={threads.cursor} pending={threads.more.pending} onMore={pages.next}/>}
  </section>;
}

// Keyed separately from the page so a tab change captures the departing
// list without restarting the story strip, account or catalog requests.
type FeedProps = { children: ReactNode; shelf: boolean };
type FeedAnchor = { row: Element; top: number } | null;

// Recommendations can arrive after the reader has already scrolled past
// post two. Measure at commit, not at navigation or when the fetch started.
class CommunityFeed extends Component<FeedProps, unknown, FeedAnchor> {
  private root = createRef<HTMLDivElement>();

  getSnapshotBeforeUpdate(previous: FeedProps): FeedAnchor {
    if (previous.shelf === this.props.shelf || !window.scrollY) return null;
    const row = this.root.current?.querySelectorAll(':scope > .tm-feed-entry')[2];
    if (!row) return null;
    const top = row.getBoundingClientRect().top;
    return top <= 120 ? { row, top } : null;
  }

  componentDidUpdate(_previous: FeedProps, _state: unknown, anchor: FeedAnchor) {
    if (!anchor?.row.isConnected) return;
    const delta = anchor.row.getBoundingClientRect().top - anchor.top;
    if (delta) window.scrollBy({ top: delta, behavior: 'instant' });
  }

  render() {
    return <div className="tm-feed tm-stack" ref={this.root}>{this.props.children}</div>;
  }
}

// A draft changes with every keystroke. Keep the feed subscribed to the
// launcher state only, while Composer owns the live body and photo selection.
const FeedPost=memo(PostCard);
const noPlaces:CatalogPlace[]=[];
function hasContent(draft:ReturnType<typeof blankPost> | undefined) {
  return Boolean(draft && (draft.experience || draft.costDraft || draft.body || draft.location || draft.placeIds.length || draft.files.length || draft.tripId));
}
function canAsk(draft:ReturnType<typeof blankPost>){
  return import.meta.env.VITE_TRIPMATE_POST_PURPOSE!=='off' && !hasContent(draft) &&
    !draft.groupId && !draft.sequence && !draft.operationId && !draft.baseKey && !draft.photoKey && !draft.purpose;
}

function FeedSort({items}:{items:Post[]}){
  const ids=items.map(item=>item.id).join(',');
  const t=useTranslate();
  const sort=useWorkspace(state=>state.feedSort);
  const update=useWorkspace(state=>state.update);
  // Only remember IDs for this signed-in tab. Snapshot on a deliberate
  // refresh so reading a post never moves it under the user's finger.
  // A quick flick or a hidden document is not a read.
  useEffect(()=>{
    if(sort==='recent' || !ids || typeof IntersectionObserver==='undefined')return;
    return observeFeedReads(id=>{
      const state=useWorkspace.getState();
      if(state.feedSort==='recent')return;
      if(!state.feedRead.includes(id))update('feedRead',[id,...state.feedRead].slice(0,180));
    });
  },[ids,sort,update]);
  return <label className="tm-feed-order" data-active={sort!=='suggested'}>
    <ListFilter size={18} aria-hidden="true"/>
    <select aria-label={t('Sắp xếp bảng tin')} value={sort} onChange={event=>{
      const value=event.target.value;
      if(value==='recent')update('feedRead',[]);
      update('feedSort',value==='recent'||value==='unread'?value:'suggested');
    }}>
      <option value="suggested">{t('Gợi ý cho bạn')}</option>
      <option value="recent">{t('Mới nhất')}</option>
      <option value="unread">{t('Ưu tiên bài chưa xem trong phiên này')}</option>
    </select>
  </label>;
}
function SortStatus(){
  const {refreshOrder}=useCommunityFeed();
  const t=useTranslate();
  const sort=useWorkspace(state=>state.feedSort);
  if(sort==='suggested')return null;
  return <div className="tm-order-status" role="status">
    <span>{t(sort==='recent'?'Mới nhất':'Ưu tiên bài chưa xem')}</span>
    {sort==='unread' && <button className="tm-inline-action" type="button" onClick={()=>refreshOrder()}>{t('Làm mới')}</button>}
    <button className="tm-icon-button" type="button" aria-label={t('Gợi ý cho bạn')}
      onClick={()=>{const {update}=useWorkspace.getState();update('feedRead',[]);update('feedSort','suggested');}}><X size={16}/></button>
  </div>;
}

// Only consecutive editorial posts belong together. Never move or collapse a
// member's post, change page order or substitute synthetic engagement.
function editorialChapters(items:Post[],places:CatalogPlace[],en:boolean){
  const chapters=new Map<string,{start:string;length:number;title:string;issuedAt?:number}>();
  const labels=new Map(places.map(place=>[place.id,place.destination]));
  const subject=(post:Post)=>post.placeIds.map(id=>labels.get(id)).find(Boolean) || post.trip?.destination ||
    (post.purpose==='question'?(en?'Travel questions':'Hỏi đáp'):'');
  const selection=en?'TripMate selection':'Tuyển tập TripMate';
  for(let i=0;i<items.length;){
    if(!items[i].editorial){i++;continue;}
    const begin=i;
    while(items[i]?.editorial)i++;
    if(i-begin<3)continue;
    // Split consecutive clusters with a shared subject, keeping the original feed order.
    for(let start=begin;start<i;){
      const title=subject(items[start]);
      let end=start+1;
      while(end<i && subject(items[end])===title)end++;
      if(!title || end===start+1){
        end=start+1;
        while(end<i && !(subject(items[end]) && end+1<i && subject(items[end])===subject(items[end+1])))end++;
      }
      // Only share the clock for a single editorial release. A selection
      // made later than the original post still needs both times in full.
      const stamp=items[start].createdAt;
      const sameMinute=(ms:number)=>Math.floor(ms/60000)===Math.floor(stamp/60000);
      const issuedAt=items.slice(start,end).every(item=>sameMinute(item.createdAt) &&
        (item.editionAt==null || sameMinute(item.editionAt)))?stamp:undefined;
      const run={start:items[start].id,length:end-start,issuedAt,title:title && end>start+1 && subject(items[start+1])===title?title:selection};
      if(run.length>1)for(let j=start;j<end;j++)chapters.set(items[j].id,run);
      start=end;
    }
  }
  return chapters;
}

// Give a fresh public visit a chance to paint the first photo before
// mounting off-screen cards. Back, reload, anchored links and signed-in
// timelines always get the entire authorized list on the first render.
function useInitialFeedPaint(eligible:boolean) {
  const {key,hash,search,state}=useLocation();
  const [done,finish]=useState(()=>key!=='default' || !!hash || !!search || !!state ||
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type!=='navigate');
  const staging=eligible && !done && key==='default' && !hash && !search && !state;
  useEffect(()=>{
    if(!staging)return;
    let frame=requestAnimationFrame(()=>{
      frame=requestAnimationFrame(()=>startTransition(()=>finish(true)));
    });
    return ()=>cancelAnimationFrame(frame);
  },[staging]);
  return staging;
}

export function CommunityPage() {
  const rememberShelf=useReadingReturn('shelf');
  const t = useTranslate();
  const en = useLanguage(state => state.language === 'en');
  const firstVisit = useContext(OpeningProfile)?.firstVisit;
  const [skipped,skip] = useState(false);
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const { groupId, groups, mode, feedKey, feed, photoPost, hidden, disconnected } = useCommunityFeed();
  const user = useSession(state => state.verified ? state.user : null);
  const offlineNotice=disconnected && <div className="tm-community-offline" role="status">
    <WifiOff size={20} strokeWidth={1.8} aria-hidden/>
    <div><strong>{t('Mất kết nối')}</strong>
      <span>{t('Cộng đồng sẽ tự tải lại khi có mạng.')}</span>
      {user && !groups && !groupId && <span>{en?'Reconnect to publish.':'Cần có mạng để đăng bài.'}</span>}
    </div>
  </div>;
  const [expanded,setExpanded]=useState<Set<string>>(()=>new Set());
  const sources = useRef<HTMLDivElement>(null);
  useSelectionSlide(sources, groups ? 'groups' : mode);
  useCommunityLearning(!!user && !groupId && !groups && mode==='for-you' && !hidden && !photoPost,feed.items);
  const {discard,refresh}=feed;
  const refreshFeed=useCallback(()=>{discard();refresh();},[discard,refresh]);
  // The undo placeholder remains in the list until the next authorized
  // response. Exclude it immediately from the visible source totals.
  const showSources=companionEnabled && !!user && feedKey==='/community';
  const [hiddenRows,setHiddenRows]=useState<{source:typeof feed.data;key:string;ids:Set<string>}>();
  if(hiddenRows && (hiddenRows.source!==feed.data || hiddenRows.key!==feedKey))setHiddenRows(undefined);
  const dismissed=hiddenRows?.ids;
  const rememberHidden=useCallback((id:string)=>setHiddenRows(old=>({
    source:feed.data,key:feedKey,ids:new Set(old?.ids).add(id),
  })),[feed.data,feedKey]);
  useFeedVisibilitySignal(!!user && !hidden && !groups,refreshFeed);
  const wide = useCommunityRail();
  const following=!!user && !hidden && !groups && !groupId && mode==='following';
  const watch=useQuestionList(following);
  const rail = wide && !groups && !groupId;
  // The mobile feed needs the public directory only for tags
  // or destination cards after the last empty page.
  const emptyFeed = !hidden && !!feed.data && !feed.items.length && !feed.cursor && !feed.error && !feed.more.error && !feed.refreshing;
  const inspiration = !groups && !groupId && mode === 'for-you' && emptyFeed;
  // Suggestions only need the first page. Keep the complete directory
  // available for tagged posts, which may reference any place.
  const tags = feed.items.flatMap(item => item.placeIds);
  const places = useResource<Page<CatalogPlace>>(rail || inspiration || tags.length ? '/v1/places' : null, fetchFeedPlaces<CatalogPlace>);
  const international = useWorldPlaces(tags);
  const taggedPlaces = useMemo(() => {
    const local = places.data?.items ?? noPlaces;
    return international.length ? [...local, ...international] : local;
  }, [places.data, international]);
  const chapters=useMemo(()=>editorialChapters(mode==='for-you'?feed.items:[],taggedPlaces,en),[feed.items,mode,taggedPlaces,en]);
  const shelf = !wide && !groups && !groupId && mode === 'for-you';
  const hasAnchor=useWorkspace(s=>s.feedViews.some(v=>v.key===feedKey && !!v.id));
  // The mobile guide shelf follows the second post. Observe the next row
  // before insertion, keeping short feeds and restored anchors eager.
  const guideEdge=useRef<HTMLDivElement>(null);
  const [approached,setApproached]=useState(false);
  const showShelf=shelf && (approached || hasAnchor || (!!feed.data && feed.items.length<=2) ||
    typeof IntersectionObserver==='undefined');
  useEffect(()=>{
    if(shelf && !showShelf && !hidden && guideEdge.current)
      return observeApproach(guideEdge.current,()=>setApproached(true),'480px 0px',true);
  },[shelf,showShelf,hidden,feed.items]);
  const guides = useResource(!hidden && (rail || showShelf) ? '/v1/guides' : null, loadShelf);
  const account = useCommunityProfile(rail && !!user);
  const generation = useSession(state => state.generation);
  const ownOnly=Boolean(user && feedKey==='/community' && feed.items.length && feed.items.every(item=>item.canDelete));
  // Stop after the same bounded look-ahead as sparse/empty pages. Leave
  // the cursor available to the reader if no other author has appeared.
  const pages = useVisiblePages(feed, ownOnly || (!feed.items.length && (!groupId || Boolean(user))));
  // Extend a compact guest opening only when the end approaches. Keep the
  // button for keyboard access, Back, retries and all subsequent pages.
  const tail=useRef<HTMLDivElement>(null);
  const canExtend=!user && !hidden && !groupId && !groups && !photoPost && mode==='for-you' &&
    !hasAnchor && !!feed.cursor && !feed.depth && feed.items.length>0 && feed.items.length<=4 &&
    !feed.refreshing && !feed.more.pending && !pages.failure;
  const extend=useEffectEvent(()=>{
    if(canExtend && !document.hidden && navigator.onLine)pages.next();
  });
  useEffect(()=>{
    if(canExtend && tail.current && typeof IntersectionObserver!=='undefined')
      return observeApproach(tail.current,()=>extend(),'1100px 0px',true);
  },[canExtend,feed.data]);
  // Empty pages have no reading position to restore. Replaying their depth
  // can hide a newly visible post behind an unrelated later-page denial.
  const bookmark = !hidden && <ReadingPosition scope="feedViews" key={generation + ':' + feedKey} feedKey={feedKey} ready={groups || Boolean(feed.data)} depth={feed.items.length && !pages.denied ? feed.depth : 0} atEnd={!feed.cursor} />;
  const board = useResource<Contact>(!hidden && groupId && user ? '/v1/inbox/' + encodeURIComponent(groupId) : null,
    undefined, false, 0, companionEnabled ? room => '/v1/inbox/' + encodeURIComponent(room.id) : undefined);
  const [checkingBoard, setCheckingBoard] = useState<string>();
  if (checkingBoard && (checkingBoard !== groupId || (board.data && feed.data))) setCheckingBoard(undefined);
  useGroupSignal(user?.uid, !hidden && board.data?.kind === 'trip' ? board.data.id : undefined, () => {
    setCheckingBoard(groupId || undefined);
    feed.discard();
    feed.refresh();
    board.refresh();
  });
  const firstPage = !feed.more.pending && feed.depth === 0;
  useEffect(() => {
    function published(event:Event) {
      // Never replace a paginated feed or pull a reader back to the top.
      if (firstPage && window.scrollY < 2 && (event as CustomEvent).detail === (groupId || '') && (groupId || mode === 'for-you')) refresh();
    }
    window.addEventListener('tripmate:photo-published',published);
    return () => window.removeEventListener('tripmate:photo-published',published);
  },[firstPage,groupId,mode,refresh]);
  const update = useWorkspace(state => state.update);
  const hasDraft = useWorkspace(state => hasContent(state.composer));
  const cameraRequest=useRef(!hasDraft && params.get('pick')==='photo');
  const canStartQuestion=useWorkspace(state=>!state.restoringPosts && canAsk(state.composer));
  const draftGroup = useWorkspace(state => state.composer.groupId);
  const restoring = useWorkspace(state=>state.restoringPosts);
  const boardDraft = useWorkspace(state=>groupId && hasContent(state.scopedPosts['group:'+groupId]));
  const navigate = useNavigate();
  const guideId = params.get('guide');
  const own = account.data?.profile;
  const people = pages.denied ? [] : [...new Set(feed.items.map(item => item.author.handle))].filter(handle => handle !== own?.handle).slice(0, 3);

  const guideCovers = new Set(guides.data?.items.slice(0, 3).map(guide => guide.cover));
  const suggestions = places.data?.items ?? noPlaces;
  const otherPlaces = suggestions.filter(place => !guideCovers.has(place.photo));
  const railPlaces = (otherPlaces.length ? otherPlaces : suggestions).slice(0, 4);

  function browse(filter:'Cẩm nang'|'Địa điểm'){
    update('explore',{...useWorkspace.getState().explore,query:'',destination:'',filter,interest:'',guideBudget:0,scrollTop:0});
  }
  const guideShelf = shelf && guides.data?.items.length ? (
    <section className="tm-pocket-guides" aria-label={t("Gợi ý cẩm nang")}>
      <Link className="tm-guide-more" to="/explore" onClick={()=>browse('Cẩm nang')}>{t("Cẩm nang từ cộng đồng")} <ChevronRight size={18} /></Link>
      <div>{guides.data.items.slice(0, 4).map((guide,i,all) => <GuideTeaser pocket
        numbered={!guide.cover || all.slice(0,i).some(other=>other.cover===guide.cover)?i+1:undefined} key={guide.id} guide={guide} />)}</div>
    </section>
  ) : null;
  const question = t(dailyQuestions[new Date().getDay()]);
  const ask = canStartQuestion && user ? () => setParams(current=>{
    current.set('create','post');
    return current;
  },{state:{askTrip:true}}) : undefined;
  const ownQuestion = ownOnly && !feed.cursor && !pages.searching && !feed.error && ask;
  function open(kind: PostKind, pickPlace = false, daily = false) {
    if (!user) return navigate('/auth', { state: { returnTo: '/community?create=post' } });
    const current=useWorkspace.getState().composer;
    if(current.kind!==kind)update('composer', { ...current, kind });
    setParams(current => { current.set('create', 'post'); if (pickPlace) current.set('pick', 'place'); if (daily) current.set('daily','1'); return current; });
  }
  function close() {
    // A sheet opened from another screen owns a history entry. Keep the
    // previous tab, filters and scroll position when the traveller cancels.
    if ((state?.quickCreate || state?.fromPlaceComposer) && history.state?.idx > 0) {
      navigate(-1);
    } else if (state?.captureTrip) {
      navigate('/today', {replace:true, state:{todayTrip:state.captureTrip}});
    } else {
      setParams(current => {
        for (const key of ['create','guide','pick','daily']) current.delete(key);
        return current;
      }, {replace:true});
    }
  }
  useEffect(() => {
    if (!restoring && params.get('create') === 'post' && guideId) {
      const state = useWorkspace.getState();
      state.update('composer', { ...state.composer, kind: 'trip', tripId: guideId });
    }
  }, [guideId, params, restoring]);

  const retryStories = useRef<() => void>(null);
  const unavailable = feed.error instanceof TripMateError && feed.error.status === 503;
  function retryFeed() {
    if (feed.refreshing) return;
    feed.refresh();
    if (!unavailable) return;
    window.dispatchEvent(new Event('tripmate:retry-feed'));
    retryStories.current?.();
    for (const resource of [guides, account, places, board]) {
      if (resource.error instanceof TripMateError && resource.error.status === 503) resource.refresh();
    }
  }
  const firstAlbumIndex = feed.items.findIndex(item => item.mediaIds.length);
  const firstAlbum = feed.items[firstAlbumIndex]?.id;
  // Browser Back can return to the original document key. A saved anchor
  // may be on page two, so mount every restored row before ReadingPosition.
  const staging=useInitialFeedPaint(!hasAnchor && feed.depth===0 && !user && !hidden && !photoPost && !groups && !groupId &&
    mode==='for-you' && firstAlbumIndex>=0 && firstAlbumIndex<3 && feed.items.length>5);
  const visiblePosts=staging ? feed.items.slice(0,4) : feed.items;
  // Keep the opening posts together. On a short feed the trip suggestions
  // and daily prompt can otherwise push the first photo below the fold.
  const afterOpening = firstAlbumIndex > 0 && firstAlbumIndex <= 2 ? firstAlbumIndex : 0;
  const accessError = pages.denied ? pages.failure : board.error;
  if (groupId && accessError instanceof TripMateError && [401, 403, 404].includes(accessError.status)) {
    // Keep the bookmark mounted at the same position. Unmounting here
    // would save the denied page depth and trigger a second feed read.
    return <section className="tm-screen">
      {bookmark}
      <div className="tm-group-boards tm-stack">
        <Link className="tm-inline-action" to="/community?feed=groups">{t("← Nhóm")}</Link>
        {accessError.status === 401 ? <Message error={accessError} /> : <div role="alert" className="tm-message">
          <p>{t("Nhóm này không còn khả dụng.")}</p>
          <button className="tm-button" type="button" onClick={() => { board.refresh(); feed.refresh(); }}>{t("Thử lại")}</button>
        </div>}
      </div>
    </section>;
  }
  // Membership in the chat alone never grants access to the itinerary.
  // Only use the current thread's authorized projection, even for its title.
  const room = board.data?.kind === 'trip' && board.data.id === groupId &&
    (!companionEnabled || (!checkingBoard && !board.refreshing && !board.error && !feed.error && feed.data)) ? board.data : null;
  if (groupId) return <section className="tm-screen tm-community-board">
    {bookmark}
    {offlineNotice}
    <div className="tm-feed tm-stack" style={{ maxWidth: '44rem', marginInline: 'auto' }}>
      <div className="tm-actions tm-page-with-actions">
        <Link className="tm-inline-action" to="/community?feed=groups">{t("← Nhóm")}</Link>
        <Link className="tm-inline-action" to={'/inbox/' + encodeURIComponent(groupId)}><MessageCircle size={17} aria-hidden/>{t("Hội thoại")}</Link>
      </div>
      <header className="tm-board-cover">
        <svg className="tm-board-hills" viewBox="0 0 360 150" fill="none" aria-hidden="true">
          <path fill="currentColor" opacity=".09" d="M0 150 123 110Q139 105 150 109L190 123 283 52Q292 46 300 51L360 86V150Z"/>
          <path fill="currentColor" opacity=".16" d="M65 150 217 103Q228 99 240 103L283 117 360 68V150Z"/>
          <path fill="currentColor" opacity=".22" d="M173 150 302 114Q318 108 334 114L360 124V150Z"/>
          <path d="M214 151C230 128 302 144 292 117S252 108 288 71" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 5" strokeLinecap="round"/>
          <circle cx="292" cy="65" r="5" fill="currentColor"/><circle cx="292" cy="65" r="9" stroke="currentColor"/>
          <circle cx="326" cy="32" r="16" fill="var(--tm-accent-ink)" opacity=".68"/>
        </svg>
        <h1>{room ? room.title : t("Bài viết nhóm")}</h1>
        {companionEnabled && room && <Link className="tm-inline-action tm-board-trip"
          to={room.tripId ? '/trips/' + encodeURIComponent(room.tripId) + '/planner' : '/trips'}>
          <RouteIcon size={17} aria-hidden/>
          {room.tripId ? (en ? 'Open itinerary' : 'Mở lịch trình') : (en ? 'View trip list' : 'Xem danh sách chuyến đi')}
          <ChevronRight size={16} aria-hidden/>
        </Link>}
      </header>
      {feed.data && board.data && user && !restoring && <button type="button" className="tm-inline-action tm-board-compose" onClick={()=>setParams({groupId,create:'post'})}><Camera size={20} aria-hidden/> {boardDraft ? t("Viết tiếp bản nháp"):t("Chia sẻ với nhóm")}</button>}
      {room?.tripId && emptyFeed && !restoring && <div className="tm-board-next">
        <Link to={'/trips/'+encodeURIComponent(room.tripId)+'/planner?round=1'}><ChartNoAxesColumn size={17} aria-hidden/>{en?'Trip polls':'Bình chọn chuyến đi'}</Link>
        <button type="button" onClick={()=>setParams({groupId,create:'post',pick:'place'})}><MapPin size={16}/>{en?'Share a place':'Gửi địa điểm'}</button>
      </div>}
      {user && !restoring && !checkingBoard && !board.error && !feed.error && params.get('create')==='post' && <BoardComposer key={generation + ':' + groupId} board={groupId}
        ready={!!feed.data && !!board.data} contact={board.data} pickPlace={params.get('pick')==='place'} close={close}
        posted={()=>{close();feed.refresh();}}/>}
      <Message loading={board.loading && !!feed.data} error={board.error} retry={board.refresh} />
      <Message loading={feed.loading || pages.searching || (feed.refreshing && !!feed.error)} error={feed.error} retry={retryFeed} />
      {feed.data && !feed.items.length && !pages.searching && !pages.failure && <Empty><Users size={26} strokeWidth={1.6} aria-hidden/>{feed.cursor
        ? t("Chưa có bài phù hợp trên trang này.") : t("Nhóm chưa có bài viết.")}</Empty>}
      {feed.items.map(item => <FeedPost feedRefresh={refreshFeed} key={item.id} item={item} places={taggedPlaces} leadAlbum={item.id === firstAlbum} viewingPhoto={item.id === photoPost} />)}
      <Message error={feed.more.error} retry={pages.retry} />
      {!pages.searching && !pages.failure && <More cursor={feed.cursor} pending={feed.more.pending} onMore={pages.next} />}
    </div>
  </section>;
  return <section className="tm-screen tm-feed-page" data-following={!groups && mode==='following'}>
    <header className="tm-page-header tm-community-header">
      <h1>{t("Cộng đồng")}</h1>{state?.blocked && <p role="status">{t("Đã chặn người dùng.")} <Link to="/settings/privacy#blocks">{t('Danh sách đã chặn')}</Link></p>}
      <div ref={sources} className="tm-page-tabs" role="group" aria-label={t("Nguồn bài viết")} data-source={groups ? 2 : mode==='following' ? 1 : 0}>
        {([['for-you', 'Dành cho bạn'], ['following', 'Đang theo dõi']] as const).map(([id, label]) =>
          <button key={id} type="button" aria-pressed={!groups && mode === id} onClick={() => !user && id === 'following' ? navigate('/auth', { state: { returnTo: '/community?feed=following' } }) : setParams({ feed: id },{replace:true})}>{t(label)}</button>)}
        {user && <button type="button" aria-pressed={groups} onClick={() => setParams({ feed: 'groups' },{replace:true})}>{t("Nhóm")}</button>}
      </div>
    </header>
    {bookmark}
    {groups ? offlineNotice || (!hidden && <GroupBoards/>) : <div className="tm-community" data-offline={disconnected || undefined} onClickCapture={rememberShelf}>
      <CommunityFeed shelf={Boolean(guideShelf)}>
        <div className="tm-feed-tools">
          <StoryStrip quickClose={user && params.get('create')==='story'?close:undefined} retryFailed={retryStories} feedUnavailable={unavailable} />
          <div className="tm-composer-trigger">
          <button type="button" data-draft={hasDraft} disabled={restoring || (disconnected && !user)} onClick={() => open(hasDraft ? useWorkspace.getState().composer.kind : 'status')}>
            <Pencil aria-hidden="true" size={18} className="tm-compose-pen"/>
            <span>{hasDraft ? t("Viết tiếp bản nháp") : t(following ? "Viết bài" : "Bạn vừa đi đâu?")}</span>
          </button>
          <button type="button" className="tm-icon-button" aria-label={t("Chia sẻ ảnh")} disabled={restoring || (disconnected && !user)} onClick={() => {
            cameraRequest.current=!!user && !hasDraft;
            open('photo');
          }}><Camera size={21} /></button>
          </div>
          {user && !hidden && !following && <FeedSort items={feed.items}/>}
          {following && <button type="button" className="tm-follow-questions" aria-expanded={watch.open}
            aria-controls={watch.open ? 'following-questions' : undefined}
            aria-label={t('Câu hỏi đang theo dõi')} title={t('Câu hỏi đang theo dõi')} onClick={watch.toggle}>
            <span>{t('Câu hỏi')}</span><span>{t('Câu hỏi đang theo dõi')}</span><ChevronDown size={15} aria-hidden="true"/>
          </button>}
        </div>
        {companionEnabled && firstVisit && !skipped && user && !following && !hidden && !photoPost && !params.get('create') &&
          <section className="tm-sparse-feed tm-first-visit">
            <strong>{en ? 'Where would you like to start?' : 'Bạn muốn bắt đầu từ đâu?'}</strong>
            <div className="tm-actions">
              <Link className="tm-inline-action" to="/explore">{en ? 'Find inspiration' : 'Tìm cảm hứng'}</Link>
              <Link className="tm-inline-action" to="/trips/new?from=weekend">{en ? 'Weekend ideas' : 'Đi đâu cuối tuần?'}</Link>
              <Link className="tm-inline-action" to="/trips/new">{en ? 'Create a trip' : 'Tạo chuyến đi'}</Link>
              <button type="button" className="tm-inline-action" onClick={() => skip(true)}>{en ? 'Skip' : 'Bỏ qua'}</button>
            </div>
          </section>}
        {offlineNotice}
        {user && !hidden && !following && <SortStatus/>}
        {following && <FollowingDiscovery watch={watch} emptyFeed={emptyFeed} railPlaces={rail?suggestions:undefined} ask={ask}/>}
        {unavailable && !feed.refreshing ? <div role="alert" className="tm-feed-recovery">
          <p>{t(feed.error instanceof TripMateError && feed.error.code==='firestore-busy'?feed.error.message:"Chưa tải được bảng tin.")}</p>
          <button type="button" className="tm-inline-action" onClick={retryFeed}>
            <RotateCw size={16} aria-hidden />{t("Kiểm tra & thử lại")}
          </button>
        </div> : feed.loading && !watch.open ? <div role="status" className="tm-loading tm-feed-pending">
          <span aria-hidden="true" className="tm-feed-outline"/>
          <span className="tm-feed-frame" aria-hidden="true"/>
          <span className="sr-only">{t("Đang tải…")}</span>
        </div> : <Message loading={!watch.open && (pages.searching || (feed.refreshing && !!feed.error))}
          error={pages.denied ? pages.failure : feed.error} retry={retryFeed} />}
        {(unavailable || feed.loading) && !feed.items.length && !following &&
          <ServiceDelay member={!!user} failed={unavailable}/>}
        {feed.data && !feed.items.length && feed.cursor && !pages.searching && !pages.failure &&
          <Empty>{t("Chưa có bài phù hợp trên trang này.")}</Empty>}
        {inspiration && <>
          <Empty>{t("Chưa có bài viết để xem.")} <Link className="tm-inline-action" to="/explore">{t("Khám phá địa điểm")}</Link></Empty>
          <section className="tm-sparse-feed"><CommunityTrips signedIn={!!user}/></section>
          {places.error && <div className="tm-message" role="alert">
            <p>{t("Chưa tải được gợi ý địa điểm.")}</p>
            <button className="tm-button" type="button" onClick={places.refresh}>{t("Kiểm tra & thử lại")}</button>
          </div>}
          <Message loading={places.loading}/>
          {guideShelf}
        </>}
        {inspiration && !!places.data?.items.length &&
          <section className="tm-inspiration tm-postcards" aria-label={t("Gợi ý điểm đến")}>
            <header><h2>{t("Đi đâu tiếp theo?")}</h2><Link to="/explore">{t("Khám phá")} <ChevronRight size={16}/></Link></header>
            <ol>{places.data.items.slice(0,6).map((place,index) => <li key={place.id}>
              <Link className="tm-postcard" to={'/places/'+place.id}>
                <img src={place.photo} alt="" loading={index ? 'lazy' : 'eager'}/>
                <span><small><MapPin size={15}/>{place.destination}</small>{place.name}</span>
              </Link>
              <Link className="tm-route-start" to={user ? '/trips/new' : '/places/'+place.id} state={user ? {place} : undefined}>
                {user ? <><RouteIcon size={18}/> {t("Bắt đầu chuyến đi tại đây")}</> : t("Xem địa điểm")}<ChevronRight size={18}/>
              </Link>
            </li>)}</ol>
          </section>}
        {ownOnly && !feed.cursor && !pages.searching && !pages.failure && !feed.error && <section className="tm-sparse-feed tm-my-next-trip">
          <CommunityTrips signedIn/>
          {ownQuestion && <button type="button" className="tm-inline-action" onClick={ownQuestion}>{t('Hỏi kinh nghiệm du lịch')}<ChevronRight size={16}/></button>}
        </section>}
        {!pages.denied && visiblePosts.map((item, index) => {
          const chapter=chapters.get(item.id);
          const fullChapter=!!chapter && expanded.has(chapter.start);
          return <div key={item.id} ref={index===2?guideEdge:undefined} className="tm-feed-entry" data-collection={chapter && !fullChapter && chapter.start!==item.id?'digest':undefined}>
          {chapter?.start===item.id && <header className="tm-digest-title">
            <strong>{chapter.title}{chapter.title!==(en?'TripMate selection':'Tuyển tập TripMate') && (en?' · TripMate selection':' · TripMate tuyển chọn')}
              {chapter.issuedAt!==undefined && <time dateTime={new Date(chapter.issuedAt).toISOString()}>
                {new Date(chapter.issuedAt).toLocaleDateString(en?'en-US':'vi-VN',{day:'numeric',month:'short',year:'numeric'})}
              </time>}
            </strong>
            <button type="button" aria-pressed={fullChapter} onClick={()=>setExpanded(prev=>{
              const next=new Set(prev);
              if(fullChapter)next.delete(item.id);else next.add(item.id);
              return next;
            })}>{fullChapter?(en?'Compact':'Thu gọn'):(en?'View all '+chapter.length+' posts':'Xem cả '+chapter.length+' bài')}</button>
          </header>}
          <FeedPost chapterClock={chapter?.issuedAt!==undefined} placePreview={places.loading ? 'pending' : 'ready'} feedRefresh={refreshFeed} onHidden={showSources?rememberHidden:undefined} item={item} places={taggedPlaces} leadAlbum={item.id === firstAlbum} viewingPhoto={item.id === photoPost} />
          {index===afterOpening && mode==='for-you' && !feed.error && !pages.searching &&
            ((ownOnly && feed.cursor) || (!ownOnly && !feed.cursor && feed.items.length<=2)) && <section className="tm-sparse-feed" data-own={ownOnly}>
              {ownOnly ? <p>{t(feed.cursor?'Các bài vừa tải đều do bạn đăng.':'Hiện chỉ có bài của bạn trong bảng tin.')}</p>
                : <CommunityTrips signedIn={!!user}/>}
              {ownQuestion
                ? <button type="button" className="tm-inline-action" onClick={ownQuestion}>{t('Hỏi kinh nghiệm du lịch')}<ChevronRight size={16} aria-hidden="true"/></button>
                : <Link className="tm-inline-action" to="/explore">{t('Khám phá thêm điểm đến')} <ChevronRight size={16}/></Link>}
            </section>}
          {mode==='for-you' && index === Math.min(2,feed.items.length-1) && user && !ownOnly && !hasDraft && !restoring && !draftGroup &&
            <button type="button" className="tm-daily-question" onClick={()=>open('status',false,true)}>
              <span><small>{t('Chuyện hôm nay')}</small><strong>{question}</strong></span>
              <Pencil size={19} aria-hidden="true"/>
            </button>}
          {index === Math.min(Math.max(1, afterOpening), feed.items.length - 1) && guideShelf}
        </div>})}
        {!staging && !pages.denied && !pages.searching && feed.cursor && <div ref={tail} className="tm-result-next"
          role={feed.more.error ? "alert" : undefined}>
          {feed.more.error && <span>{t("Chưa tải thêm được kết quả.")}</span>}
          <button type="button" className="tm-inline-action" aria-disabled={feed.more.pending}
            onClick={() => { if (!feed.more.pending) pages.next(); }}>
            {feed.more.pending ? t("Đang tải…") : feed.more.error ? t("Thử lại") : t("Tải thêm")}
          </button>
        </div>}
        {!hidden && !photoPost && !params.has('create') && !watch.open && !pages.denied &&
          <FeedRefresh key={generation+':'+feedKey} showSources={showSources} dismissed={showSources?dismissed:undefined}
            exhausted={!(following && emptyFeed) && !feed.cursor && !!feed.data && !pages.searching && !pages.failure}/>}
      </CommunityFeed>
      {rail && <aside className="tm-community-rail" aria-busy={guides.loading || places.loading || account.loading}>
        {own?.handle && <Link className="tm-rail-profile" to="/profile">
          <Avatar handle={own.handle} name={own.displayName}/>
          <span><strong>{own.displayName || own.handle}</strong><small>@{own.handle}</small></span>
          <ChevronRight size={17} aria-hidden="true"/>
        </Link>}
        {guides.loading || places.loading || account.loading ? <div className="tm-rail-pending" aria-hidden="true">
          <span className="tm-feed-outline"/><span className="tm-feed-outline"/><span className="tm-feed-outline"/>
        </div> : <>
        {!guides.data?.items.length && !places.data?.items.length && !(own?.tastes.length && people.length) &&
          <section className="tm-discovery-invite">
            <Link to="/explore">
              <img src="/assets/catalog/ha-long.webp" alt="" fetchPriority="low"/>
              <strong>{t('Khám phá điểm đến')} <ChevronRight size={20}/></strong>
            </Link>
            {user && <Link to="/trips/new">{t('Tạo chuyến đi')} <ChevronRight size={18}/></Link>}
          </section>}
        {guides.data?.items.length ? <section>
          <h2>{t("Cẩm nang truyền cảm hứng")}</h2>
          {guides.data.items.slice(0, 3).map((guide,index) => <GuideTeaser key={guide.id} guide={guide} featured={index===0} />)}
          <Link className="tm-guide-more" to="/explore" onClick={()=>browse('Cẩm nang')}>{en?'View guides':'Xem cẩm nang'} <ChevronRight size={16} /></Link>
        </section> : null}
        {own?.tastes.length && people.length ? <SharedTastes handles={people} tastes={own.tastes}/> : places.data?.items.length ? <section><h2>{t("Khám phá điểm đến")}</h2>
          {railPlaces.map(place => <Link to={`/places/${place.id}`} key={place.id}>
            <img className="tm-rail-thumb" src={catalogPreview(place.photo, 'rail')} loading="lazy" fetchPriority="low" alt="" /><div><strong>{place.name}</strong><small>{place.destination} · {t(place.category)}</small></div>
          </Link>)}
          <Link className="tm-guide-more" to="/explore" onClick={()=>browse('Địa điểm')}>{en?'View places':'Xem điểm đến'} <ChevronRight size={16}/></Link>
        </section> : null}
        </>}
      </aside>}
    </div>}
    {user && !restoring && params.get('create') === 'post' && <Composer pickOnOpen={cameraRequest} prompt={params.has('daily') ? question : undefined} pickPlace={params.get('pick') === 'place'} close={close} posted={id => navigate('/posts/' + id, { replace: true })} />}
  </section>;
}

function ThreadGrip({up=false,activate,place,position}:{up?:boolean;activate:()=>void;place?:string;position?:string}) {
  const t=useTranslate();
  const pull=useVerticalPull(up,activate);
  return <button type="button" className={up?'tm-thread-pull':'tm-thread-collapse'} onClick={event=>{
      // The grip itself unmounts when switching modes. Preserve keyboard focus.
      const dialog=event.currentTarget.closest('dialog');
      activate();
      if (!event.detail) requestAnimationFrame(()=>{
        if (!dialog?.open) return;
        const target=dialog.querySelector<HTMLElement>('.tm-thread-pull,.tm-thread-collapse');
        (target?.getClientRects().length ? target : dialog.querySelector<HTMLElement>('.tm-view-toggle'))?.focus();
      });
    }}
    {...pull}>{up?<><MessageCircle size={20} aria-hidden="true"/>{t('Bình luận')}</>:<>
      <span className="tm-thread-place">{place || t('Ảnh bài viết')}</span>
      <span>{position && position!=='1 / 1' && position+' · '}{t('Xem ảnh')} <ChevronDown aria-hidden="true" size={16}/></span>
    </>}</button>;
}

function PostMediaViewer({ discuss, showPhoto, post, initial, missing, onDenied, retry, reading, viewing, stepSlot }: {
  stepSlot:HTMLSpanElement|null;
  discuss:()=>void; showPhoto:()=>void; viewing: boolean;
  reading: ReturnType<typeof usePostReading>;
  post: Post; initial?: string; missing?: string; onDenied: (id: string) => void; retry: () => void;
}) {
  const t = useTranslate();
  const desktop = useDesktop();
  const [selected, setSelected] = useState(() => initial ?? useWorkspace.getState().postPhotos[post.id]);
  const [direction, setDirection] = useState<'previous'|'next'>();
  const viewer = useRef<HTMLElement>(null);
  const [loaded, setLoaded] = useState<string>();
  // Reuse the authorized slide for the phone thread and desktop column.
  const [revealed, setRevealed] = useState(viewing || desktop);
  if (viewing && !revealed) setRevealed(true);
  useLayoutEffect(() => {
    const column = viewer.current;
    if (revealed || !column) return;
    if (column.getClientRects().length) {
      setRevealed(true);
      return;
    }
    const observer = new ResizeObserver(() => {
      if (column.getClientRects().length) setRevealed(true);
    });
    observer.observe(column);
    return () => observer.disconnect();
  }, [revealed]);
  const count = post.mediaIds.length;
  const current = Math.max(0, post.mediaIds.indexOf(selected));
  const activeId = post.mediaIds[current];
  // After suspension both the feed and viewer lost their files. Let the
  // matching public tile join the viewer, but wait to restart its siblings.
  const [resumeId] = useState(() => viewing && count > 1 && post.visibility === 'public' &&
    !post.groupId && useWorkspace.getState().pausedPosts.includes(post.id) ? activeId : undefined);
  const resuming = viewing && !loaded && !missing && resumeId === activeId;
  useLayoutEffect(() => {
    if (!resuming) return;
    const slide = { postId: post.id, mediaId: activeId };
    useWorkspace.setState({ resumingSlide: slide });
    return () => {
      if (useWorkspace.getState().resumingSlide === slide) useWorkspace.setState({ resumingSlide: null });
    };
  }, [resuming, post.id, activeId]);
  const next = post.mediaIds[current + 1];
  const album = usePhotoAlbum(viewing && loaded === activeId && next && next !== missing &&
    post.visibility === 'public' && !post.groupId ? `/v1/posts/${post.id}/media/${next}` : undefined, onDenied);
  const step = useCallback((delta: -1|1) => {
    setDirection(delta < 0 ? 'previous' : 'next');
    setSelected(post.mediaIds[(current + count + delta) % count]);
  }, [count, current, post.mediaIds]);
  useEffect(() => {
    reading.save({ photo: activeId });
    useWorkspace.setState(state => ({ postPhotos: { ...state.postPhotos, [post.id]: activeId } }));
  }, [post.id, activeId, reading]);
  // The heading can already have keyboard focus when the viewer mounts.
  // Accept the first arrow key as soon as the controls are present.
  useLayoutEffect(() => {
    if (count < 2) return;
    function arrow(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        !(event.target instanceof Element) || !event.target.closest('.tm-dialog-post-detail') ||
        event.target.closest('input,textarea,select,[contenteditable],.tm-detail-discussion')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      // On small screens the thread keeps its album mounted but invisible.
      if (!viewer.current?.querySelector('.tm-gallery-nav')?.getClientRects().length) return;
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
    document.addEventListener('keydown', arrow);
    return () => document.removeEventListener('keydown', arrow);
  }, [count, step]);
  const navigate = useNavigate();
  const location = useLocation();
  const directory = usePlaceDirectory(post.placeIds,!!post.placeIds.length);
  const places = directory.data?.items ?? [];
  const tagged = post.placeIds.map(id=>{
    const place=places.find(item=>item.id===id);
    return {id,name:place && placeLabel(place,places)};
  });
  const choices = tagged.length>1 ? tagged : undefined;
  const place = tagged.length===1 ? tagged[0] : undefined;
  const name = choices ? t('{n} địa điểm').replace('{n}',String(choices.length))
    : place ? place.name : post.location;
  const user = useSession(state=>state.verified && state.user);
  const [quiet,setQuiet] = useState(false);
  const order:string[] = location.state?.albumOrder ?? [];
  const position = order.indexOf(post.id);
  const neighbors = position<0 ? [] : [order[position-1],order[position+1]];
  const jump = (id:string) => {
    const source = '[data-feed-id="'+CSS.escape(id)+'"]';
    const link = document.querySelector<HTMLElement>(source+' .tm-photo-story a, [data-content=photos] a'+source+'[data-slide-id]');
    if (link?.dataset.slideId) navigate('/posts/'+id,{replace:true,state:{background:location.state.background,from:location.state.from,albumOrder:order,photoId:useWorkspace.getState().postPhotos[id] ?? link.dataset.slideId,fullPhoto:desktop && viewing}});
  };
  const drag = useRef<{id:number;x:number;y:number;axis?:'x'|'y'} | null>(null);
  const zoomed = () => (window.visualViewport?.scale ?? 1)>1.01;
  const reset = (el:HTMLElement) => {
    drag.current=null;
    el.style.removeProperty('--photo-drag');
    el.removeAttribute('data-drag');
  };
  const gallery = count > 1 && <div className="tm-gallery-nav">
      <button type="button" className="tm-icon-button" aria-label={t("Ảnh trước")} onClick={() => step(-1)}><ChevronLeft /></button>
      <span aria-live="polite">{current + 1} / {count}</span>
      <button type="button" className="tm-icon-button" aria-label={t("Ảnh tiếp theo")} onClick={() => step(1)}><ChevronRight /></button>
    </div>;
  return <section ref={viewer} className="tm-detail-photo" data-quiet={quiet && viewing} aria-label={t("Ảnh bài viết")}>
    <div className="tm-media-grid" data-direction={direction} onLoadCapture={event=>{
      const img=event.target;
      if(img instanceof HTMLImageElement && img.naturalWidth && img.naturalHeight){
        event.currentTarget.dataset.landscape=String(img.naturalWidth>1.2*img.naturalHeight);
      }
    }} onDoubleClick={viewing ? undefined : likeDetailPhoto} onClick={e=>{
      if (viewing && !zoomed() && e.target instanceof HTMLImageElement) setQuiet(value=>!value);
    }} onTouchStart={e=>{
      const finger=e.touches[0];
      reset(e.currentTarget);
      if (e.touches.length===1 && !zoomed() && finger.clientX>22 && finger.clientX<innerWidth-22)
        drag.current={id:finger.identifier,x:finger.clientX,y:finger.clientY};
    }} onTouchMove={e=>{
      const start=drag.current, finger=e.touches[0];
      if (!start || zoomed() || e.touches.length!==1) return reset(e.currentTarget);
      const x=finger.clientX-start.x,y=finger.clientY-start.y;
      if (!start.axis && Math.max(Math.abs(x),Math.abs(y))>10) {
        if (Math.abs(x)>1.5*Math.abs(y)) start.axis='x';
        if (Math.abs(y)>1.5*Math.abs(x)) start.axis='y';
      }
      if (!start.axis) return;
      e.currentTarget.dataset.drag='true';
      // The touch surface stays under the next finger while the image settles.
      e.currentTarget.style.setProperty('--photo-drag',start.axis==='x' ? x+'px 0' : '0 '+y+'px');
    }} onTouchCancel={e=>reset(e.currentTarget)} onTouchEnd={e=>{
      const start=drag.current, end=e.changedTouches[0];
      reset(e.currentTarget);
      if (!start || zoomed() || e.touches.length || end?.identifier!==start.id) return;
      const x=end.clientX-start.x,y=end.clientY-start.y;
      if (start.axis!=='y' && count>1 && Math.abs(x)>48 && Math.abs(x)>Math.abs(y)*1.5)
        step(x<0 ? 1 : -1);
      const target=neighbors[y>0?0:1];
      if (viewing && target && start.axis!=='x' && Math.abs(y)>64 && Math.abs(y)>Math.abs(x)*1.5) jump(target);
    }}>
      {!revealed ? null : missing === activeId ? <span className="tm-photo-status tm-photo-retry">
        <span role="status">{t("Ảnh không còn khả dụng.")}</span>
        <button type="button" className="tm-inline-action" onClick={retry}>{t("Tải lại ảnh")}</button>
      </span> : <PrivatePhoto ambient openingFile={(path, generation) => takeOpeningPhoto(post, path, generation)} retryable onReady={() => {
        setLoaded(activeId);
        if (count > 1) {
          window.dispatchEvent(new CustomEvent('tripmate:slide-ready', { detail: post.id }));
        }
      }} album={count > 1 ? album : undefined} publicPost={post.visibility === 'public' && !post.groupId}
        key={activeId} path={`/v1/posts/${post.id}/media/${activeId}`} alt={photoLabel(post, current, t)}
        onDenied={() => onDenied(activeId)} />}
    </div>
    {!viewing && <ThreadGrip activate={showPhoto} place={name ?? undefined} position={(current+1)+' / '+count}/>}
    {viewing && <div className="tm-photo-context">
      <Link to={'/u/'+post.author.handle} className="tm-view-author"><Avatar name={post.author.displayName} handle={post.author.handle}/>
        <strong>{post.author.displayName}</strong></Link>
      <small>{t(post.groupId ? 'Nhóm kín' : audiences[post.visibility])}
      </small>
      {name && (!user ? <div className="tm-photo-pin tm-guest-pin">
        {place ? <Link to={'/places/'+place.id} state={{fromPostId:post.id,viaDetail:true}}><MapPin size={18}/><span>{name}</span></Link> : <strong>{name}</strong>}
        <Link to="/auth" state={{returnTo:location.pathname+'?photo='+(current+1), intent:'invite'}}>{t('Đăng nhập để rủ nhóm')}</Link>
      </div> : post.visibility==='public' && !post.groupId
        ? <InvitePlace placeOrigin={{postId:post.id}} key={post.id+':'+activeId} photo choices={choices} image={{postId:post.id,mediaId:activeId}} name={name} id={place?.id} source={t('Bài viết')+' · '+post.author.displayName+' · '+(current+1)+'/'+count}/>
        : <strong>{name}</strong>)}
      {desktop ? <ThreadGrip up activate={discuss}/> : <>
        <PostActions detail item={post} discussion={<ThreadGrip up activate={discuss}/>}/>
        {photoCaption(post).text&&<button className="tm-view-caption" type="button" onClick={discuss}>
          {photoCaption(post).text}
        </button>}
      </>}
      {gallery}
    </div>}
    {!desktop && viewing && stepSlot && createPortal(neighbors.map((id,i)=>id && <button type="button" key={id}
      data-neighbor={i?'next':'previous'} aria-label={t(i?'Bài tiếp theo':'Bài trước')} onClick={()=>jump(id)}>
      {i?t('Bài sau'):t('Bài trước')}
    </button>),stepSlot)}
    {desktop && <div className="tm-post-step">{neighbors.map((id,i)=>id && <button type="button" key={id}
      data-neighbor={i?'next':'previous'} aria-label={t(i?'Bài tiếp theo':'Bài trước')} title={t(i?'Bài tiếp theo':'Bài trước')}
      onClick={()=>jump(id)}>{i ? <ChevronRight aria-hidden/> : <ChevronLeft aria-hidden/>}</button>)}</div>}
    {!viewing && gallery}
  </section>;
}

// Native dialogs can pass Tab to browser chrome. Build the cycle at key time
// so hidden photo controls, open menus and newly loaded replies are reflected.
function cyclePostFocus(event: React.KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const dialog = event.currentTarget;
  if (!(event.target instanceof Element) || event.target.closest('dialog') !== dialog) return;
  const items = Array.from(dialog.querySelectorAll<HTMLElement>(
    'button, a[href], summary, input, textarea, select, [tabindex], [contenteditable=true]'
  )).filter(el => el.closest('dialog') === dialog && el.tabIndex >= 0 &&
    !el.matches(':disabled') && !el.closest('[inert], [hidden]') &&
    (!el.closest('details:not([open])') || el.matches('details:not([open]) > summary')) &&
    el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
  if (!items.length) return;
  const index = items.findIndex(el => el === document.activeElement);
  const next = event.shiftKey ? (index <= 0 ? items.length - 1 : index - 1) : (index + 1) % items.length;
  event.preventDefault();
  items[next].focus();
}

export function PostDetailPage() {
  const { postId } = useParams();
  const generation = useSession(state => state.generation);
  const location = useLocation();
  return postId ? <PostDetail key={generation + ':' + location.key + ':' + postId} postId={postId} /> : null;
}

function PostDetail({ postId }: { postId: string }) {
  const t = useTranslate();
  const desktop = useDesktop();
  const navigate = useNavigate();
  const location = useLocation();
  const [visit, setVisit] = useState({ hidden: document.hidden, revision: 0, resume: false });
  const [missing, setMissing] = useState<string>();
  const [threadDenial, setThreadDenial] = useState<TripMateError>();
  const pause = useCallback(() => {
    useWorkspace.setState(state => state.pausedPosts.includes(postId) || state.withdrawnPosts.includes(postId)
      ? state : { pausedPosts: [...state.pausedPosts, postId] });
  }, [postId]);
  const checkAccess = useCallback((mediaId: string) => {
    // A media denial can mean either one missing file or revoked access to the whole post.
    // Drop the detail and source tile while rechecking. Don't refetch the same missing file in a loop.
    pause();
    setMissing(mediaId);
    setVisit(previous => ({ ...previous, revision: previous.revision + 1, resume: false }));
  }, [pause]);
  useEffect(() => {
    const onDenied = (event: Event) => {
      const detail = (event as CustomEvent<{ postId: string; mediaId: string }>).detail;
      if (detail.postId === postId) checkAccess(detail.mediaId);
    };
    const onWriteDenied = (event: Event) => {
      const detail = (event as CustomEvent<{ postId: string; error: TripMateError }>).detail;
      if (detail.postId === postId) setThreadDenial(detail.error);
    };
    window.addEventListener('tripmate:post-media-denied', onDenied);
    window.addEventListener('tripmate:post-write-denied', onWriteDenied);
    return () => {
      window.removeEventListener('tripmate:post-media-denied', onDenied);
      window.removeEventListener('tripmate:post-write-denied', onWriteDenied);
    };
  }, [checkAccess, postId]);
  usePageVisibility(hidden => {
    if (hidden) pause();
    setVisit(previous => ({ hidden, revision: previous.revision + (hidden ? 1 : 0), resume: !hidden }));
  });
  const disconnected=useDisconnected(()=>{
    setVisit(previous=>({...previous,revision:previous.revision+1,resume:true}));
  });
  const opening = visit.revision ? undefined : location.state?.opening ?? directOpening(location.key);
  const [fromTile] = useState(() => hasLiveTile(opening, postId));
  const load = useCallback((path: string, signal: AbortSignal) => readPostOpen(path, signal, opening), [opening]);
  const [meeting, setMeeting] = useState<MeetingDraft>();
  const detail = useResource<Post>(disconnected || visit.hidden || threadDenial ? null : `/v1/posts/${postId}`, load, true, visit.revision,
    item => `/v1/posts/${item.id}`);
  // A comment request also checks the parent. A denial supersedes an older
  // successful detail response, even if that response finishes later.
  const post = threadDenial ? {
    data: undefined, loading: false, error: threadDenial, refresh: () => {
      setThreadDenial(undefined);
      setVisit(previous => ({ ...previous, revision: previous.revision + 1, resume: false }));
    },
  } : detail;
  const uid = useSession(state => state.user?.uid);
  useGroupSignal(uid, post.data?.groupId, () => {
    pause();
    setVisit(previous => ({ ...previous, revision: previous.revision + 1, resume: false }));
  });
  const denied = post.error instanceof TripMateError && [401,403,404,410].includes(post.error.status);
  // Only this visit survives the visibility gate. An unfinished search
  // must never enter comment recovery, a submission or a different post.
  const pinSearchRef = useRef<PinSearch | null>(null);
  useLayoutEffect(() => { if (denied) pinSearchRef.current = null; }, [denied]);
  if (meeting && denied) setMeeting(undefined);
  useEffect(() => {
    if (!post.data && !denied) return;
    useWorkspace.setState(state => {
      const paused = state.pausedPosts.includes(postId);
      const removed = state.withdrawnPosts.includes(postId);
      if (!paused && removed === denied) return state;
      return {
        pausedPosts: state.pausedPosts.filter(id => id !== postId),
        withdrawnPosts: denied ? [...new Set([...state.withdrawnPosts, postId])]
          : state.withdrawnPosts.filter(id => id !== postId),
      };
    });
  }, [postId, denied, post.data]);
  // Open the conversation on demand, then keep its scroll, draft and
  // pending mutations mounted while browsing the album.
  const params = new URLSearchParams(location.search);
  const ordinal = Number(params.get('photo'));
  const requested = Number.isInteger(ordinal) && ordinal>=1 && ordinal<=5;
  const [stepSlot,setStepSlot]=useState<HTMLSpanElement|null>(null);
  const reading = usePostReading(postId, location.key, location.state?.photoId);
  // Desktop opens the album and comments together. Keep the explicit photo
  // mode for expanding the image, including a jump to a neighboring post.
  const photoEntry = location.state?.photoId || (requested && !params.has('discussion'));
  const [mode, setMode] = useState<'photo' | 'thread'>(reading.initial?.mode ??
    (photoEntry && (!desktop || location.state?.fullPhoto) ? 'photo' : 'thread'));
  useLayoutEffect(() => reading.save({ mode }), [mode, reading]);
  const viewing = mode !== 'thread';
  const photo = Boolean(post.data?.mediaIds.length);
  const openingPhoto = viewing && post.loading;
  const keepSource = fromTile && openingPhoto && !visit.revision && !post.data && !post.error;
  // Both reads authorize independently. Only fetch replies for a visible
  // discussion. DiscussionRead renders nothing until the post is allowed.
  // A returning reader needs both fresh checks. Key the discussion by visit
  // even when a browser batches hide and show into a single render.
  const openingThread = post.loading && (!visit.revision || visit.resume) && mode === 'thread';
  const wideReader = desktop && !viewing && (photo || (photoEntry && openingThread));
  const toggleLabel = t(viewing ? "Thảo luận" : "Xem ảnh");
  return <Modal onKeyDown={cyclePostFocus} title={keepSource ? t("Đang tải ảnh…") : photo && viewing ? '@' + post.data?.author.handle : openingPhoto ? t("Ảnh bài viết") : t("Bình luận")} wide sheet
    headerAction={photo && <>{!desktop && viewing && <span className="tm-adjacent-posts" ref={setStepSlot}/>}<button type="button" className="tm-inline-action tm-view-toggle" aria-label={toggleLabel} title={toggleLabel} onClick={() => setMode(viewing ? 'thread' : 'photo')}>
      {wideReader ? <Maximize2 size={19} aria-hidden/> : toggleLabel}
    </button></>}
    className={'tm-dialog-post-detail' + (/^\/(profile|u)\b/.test(location.state?.background?.pathname??'') ? ' tm-profile-reader' : '') + (wideReader ? ' tm-split-reader' : '') + (keepSource ? ' tm-opening-tile' : '') + (viewing && (photo || openingPhoto) ? ' tm-viewing' : '')} close={() => {
    if ((location.state?.background || location.state?.fromNotices) && window.history.state?.idx > 0) navigate(-1);
    else navigate(location.state?.from ?? '/community', { replace: true });
  }}>
    {disconnected && <p role="status">{t('Mất kết nối')}</p>}
    {openingPhoto ? <div className="tm-post-detail" data-photo="true" aria-busy="true">
      <div className="tm-opening-photo" role="status">{t("Đang tải ảnh…")}</div>
    </div> : <Message error={post.error} loading={post.loading} retry={post.refresh} />}
    {(post.data || openingThread) && <div className="tm-post-detail" style={post.data ? undefined : { display: "none" }} data-photo={photo}>
      {photo && post.data && <PostMediaViewer stepSlot={stepSlot} showPhoto={()=>setMode('photo')} discuss={()=>setMode('thread')} viewing={viewing} reading={reading} initial={reading.currentPhoto() ?? (requested ? post.data.mediaIds[ordinal-1] : undefined)} post={post.data}
        missing={missing} onDenied={checkAccess} retry={() => setMissing(undefined)} key={post.data.id} />}
      <DiscussionVisit pinSearchRef={pinSearchRef} key={visit.revision} meeting={meeting} setMeeting={setMeeting} opening={opening} onDenied={setThreadDenial} post={post.data} postId={postId} reading={reading} visible={!viewing || !photo} />
    </div>}
  </Modal>;
}

type MeetingDraft = { replyId: string; name: string; placeId?: string; draft: StopDraft };
type PinSearch = { query: string; name?: string; id?: string };
type DiscussionContext = {
  pinSearchRef: { current: PinSearch | null };
  meeting?: MeetingDraft; setMeeting: (value?: MeetingDraft) => void;
  postId: string; reading: ReturnType<typeof usePostReading>; visible: boolean;
};

type DiscussionProps = DiscussionContext & {
  opening?: string; post?: Post; onDenied: (failure: TripMateError) => void;
};

// Only retain a discussion that was opened in this authorized visit.
// History and tab restoration resume the visible mode, not hidden reads.
function DiscussionVisit(props: DiscussionProps) {
  const [opened, setOpened] = useState(props.visible);
  if (!opened && props.visible) setOpened(true);
  return opened ? <DiscussionRead {...props} /> : null;
}

function DiscussionRead({ post, opening, onDenied, ...context }: DiscussionProps) {
  // Freeze the bookmark for this visit. Scrolling must not trigger another read.
  const [resume] = useState(() => {
    const position = context.reading.currentPosition();
    if (!position) return;
    return { id: position.anchor ?? '', nextId: position.nextId, depth: position.depth, atEnd: position.atEnd };
  });
  const load = useCallback((path: string, signal: AbortSignal, depth?: number) =>
    readOpeningReplies(path, signal, depth, opening), [opening]);
  const replies = usePaged<Comment>(`/v1/posts/${context.postId}/comments`, true, resume?.depth, load, resume);
  const failure = replies.error ?? replies.more.error;
  useLayoutEffect(() => {
    if (failure instanceof TripMateError && [401, 403, 404, 410].includes(failure.status)) onDenied(failure);
  }, [failure, onDenied]);
  return post ? <PostDiscussion {...context} post={post} replies={replies} /> : null;
}

function CommentPlan({name,place,draft,onSuspend,postId,commentId}: {
  postId:string;commentId:string;
  name:string;place?:CatalogPlace;draft?:StopDraft;onSuspend:(value:StopDraft)=>void;
}) {
  const t = useTranslate();
  const [open,setOpen] = useState(!!draft);
  return <>
    <button type="button" className="tm-icon-button" aria-haspopup="dialog"
      aria-label={t('Thêm vào lịch') + ' · ' + name}
      title={t('Thêm vào chuyến đi')} onClick={() => setOpen(true)}>
      <CalendarPlus size={18}/><span className="tm-plan-label">{t('Thêm vào lịch')}</span>
    </button>
    {open && createPortal(<AddPlaceToTrip fromComment placeOrigin={{postId,commentId}} draft={draft} onSuspend={onSuspend} place={place ?? {name,destination:''}}
      close={() => setOpen(false)}/>,document.body)}
  </>;
}

function CommentPin({name, edit, remove, catalog}: {catalog?:boolean;name: string; edit?: () => void; remove: () => void}) {
  const t = useTranslate();
  return <div className="tm-chip tm-custom-address">
    {edit && <button type="button" aria-label={t('Sửa địa điểm')+' '+name} onClick={edit}>
      <Pencil size={14}/><small>{t(catalog?'Danh mục':'Nhập tay')}</small><span>{name}</span>
    </button>}
    <button type="button" aria-label={t('Bỏ địa điểm')+' '+name} onClick={remove}>
      {!edit && <span>{name}</span>}<X size={15}/>
    </button>
  </div>;
}

function CommentPlaces({ prompt, pinSearchRef, catalog: incoming, requestCatalog, suggested, location, ids, names, change, edit }: {
  prompt?: boolean; pinSearchRef: DiscussionContext['pinSearchRef'];
  requestCatalog: () => void; edit: Ref<(name: string, id?: string) => void>;
  catalog: ReturnType<typeof useCatalog<CatalogPlace>>; suggested: string[]; location?: string; ids: string[]; names: string[];
  change: (patch: { placeIds?: string[]; placeNames?: string[] }) => void;
}) {
  const t = useTranslate();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [browse, setBrowse] = useState(false);
  const meeting = useMeetingSearch();
  const { search, query, setQuery, suggest, label, term } = meeting;
  const prompted = useRef(false);
  useLayoutEffect(() => {
    if (!prompt || prompted.current) return;
    const input = search.current;
    const picker = input?.closest('details');
    if (!picker || !input) return;
    prompted.current = true;
    picker.open = true;
    input.focus({ preventScroll:true });
  }, [prompt, search]);
  const [target, setTarget] = useState<{ name: string; id?: string }>();
  const editing = target?.name ?? '';
  const editingId = target?.id;
  const { lookup, matchingVenues, nearby, catalog } = useHeldDirectory(meeting, pickerOpen, incoming);
  // A pin opens an address field. Only fetch unrelated venues for a search
  // or an explicit browse, including when the search came from a GPS hint.
  useEffect(() => {
    if (pickerOpen && (browse || term)) requestCatalog();
  }, [pickerOpen, browse, term, requestCatalog]);
  useImperativeHandle(edit, () => (name, id) => {
    const input = search.current;
    const picker = input?.closest('details');
    if (!input || !picker) return;
    setTarget({ name, id });
    const saved = pinSearchRef.current;
    setQuery(saved?.name === name && saved.id === id ? saved.query : name);
    picker.open = true;
    input.focus({preventScroll:true});
  });
  const full = !editing && ids.length + names.length >= 4;
  const directory = catalog.data?.items ?? [];
  const original = editingId && directory.find(place => place.id === editingId);
  const replacing = original ? placeLabel(original, directory) : editing;
  const matches = matchingVenues(directory);
  const exact = term ? matches.filter(place => searchText(place.name) === term) : [];
  const rest = matches.filter(place => !exact.includes(place));
  const tagged = rest.filter(place => suggested.includes(place.id));
  const other = rest.filter(place => !suggested.includes(place.id));
  const address = location?.trim().replace(/\s+/g, ' ');
  const addressTerm = searchText(address ?? '');
  const key = placeKey(label);
  const addressKey = placeKey(address ?? '');
  // Keep an author's free-form address as text. A similar catalogue
  // entry is not proof that the author meant that specific venue.
  const showAddress = !editing && !full && address && address.length <= 120 &&
    addressKey !== key && addressTerm.includes(term) &&
    !names.some(name => placeKey(name) === addressKey) &&
    !matches.some(place => (ids.includes(place.id) || suggested.includes(place.id)) &&
      placeKey(place.name) === addressKey);
  const selected = names.some(name => (editingId || name !== editing) && placeKey(name) === key);
  const attached = matches.some(place => (selected || ids.includes(place.id)) && placeKey(place.name) === key);
  function placeButton(place: CatalogPlace) {
    const active = ids.includes(place.id);
    const qualify = needsDestination(place, directory) || term === searchText(place.name) || (showAddress && addressTerm === searchText(place.name));
    // A manual label may predate the directory response. Only an explicit
    // choice can replace it, including when all four slots are occupied.
    const exact = placeKey(place.name);
    const folded = searchText(place.name);
    // Keep an explicit upgrade for an unaccented draft such as "chua cau".
    // Never treat two differently accented names as the same manual pin.
    const matchingName = names.find(name => placeKey(name) === exact) ??
      names.find(name => placeKey(name) === folded);
    const typed = !active && (replacing || matchingName);
    const duplicate = editing && (active || (matchingName && (editingId || matchingName !== editing)));
    return <button type="button" key={place.id} data-meeting-venue aria-pressed={active} disabled={!!duplicate || (full && !active && !typed)}
      className={typed ? 'tm-comment-replace' : undefined}
      onClick={() => change({
        placeIds: editingId ? ids.map(id => id === editingId ? place.id : id)
          : active ? ids.filter(id => id !== place.id) : [...ids,place.id],
        ...(!editingId && typed && { placeNames: names.filter(name => name !== typed) }),
      })}>
      <MapPin size={16}/>{typed ? <span>{t("Thay “{name}” bằng").replace('{name}', () => typed)}
        <strong>{place.name}{place.destination && ' · ' + place.destination}</strong>
      </span> : <span>{place.name}{qualify && place.destination &&
        <span className="tm-muted"> · {place.destination}</span>}{nearby.has(place.id) && <small className="tm-near-venue">{t("Gần bạn")}</small>}</span>}
    </button>;
  }
  return <ActionMenu label={t("Gắn điểm vào bình luận")} trigger={<><MapPin size={17} /><small>{t("Gắn điểm")}</small></>}
    className="tm-discussion-picker" onOpen={() => {
      setPickerOpen(true);
      const saved = pinSearchRef.current;
      if (!target && saved && !saved.name) setQuery(saved.query);
    }} onClose={outside => {
      // A reader may need to check the photo for the address. Resume only
      // typed text when they explicitly reopen the same pin in this post.
      if (!outside?.closest('.tm-view-toggle')) pinSearchRef.current = null;
      setPickerOpen(false);
      setBrowse(false);
      setTarget(undefined);
      setQuery('');
    }}>
    <MeetingSearchField meeting={meeting} change={value => {
      pinSearchRef.current = { ...target, query: value };
      setBrowse(false);
      setQuery(value);
    }}/>
    {!meeting.excess && <>
    {pickerOpen && !full && !query && <NearbySearch key={browse ? 'directory' : 'search'} suggest={suggest}/>}
    {full && <small role="status">{t("Đã chọn 4 nơi.")}</small>}
    {exact.map(placeButton)}
    {label && !attached && <button type="button" className="tm-comment-custom" disabled={full || selected || label === editing}
      onClick={() => change({
        ...(editingId && {placeIds: ids.filter(id => id !== editingId)}),
        placeNames: editing && !editingId ? names.map(name => name === editing ? label : name) : [...names,label],
      })}>
      {editing ? <Check size={16}/> : <Plus size={16}/>}
      <span>{selected ? t("Đã chọn") : editingId ? t("Thay “{name}” bằng").replace('{name}', () => replacing)
        : editing ? t("Cập nhật địa điểm") : t("Gắn tên hoặc địa chỉ")}<strong>{label}</strong></span>
    </button>}
    {!full && <AreaMatches venues={directory} lookup={lookup} query={label} hasPlaces={matches.length>0} suggest={suggest}/>}
    {(showAddress || tagged.length > 0) && <small>{t("Trong bài viết")}</small>}
    {showAddress && <button type="button" className="tm-comment-address"
      onClick={() => change({placeNames:[...names,address]})}>
      <Text size={16} aria-hidden="true"/><span>{address}</span>
    </button>}
    {tagged.map(placeButton)}
    {!term && <button type="button" className="tm-browse-places" aria-expanded={browse}
      onClick={event => {
        event.stopPropagation();
        // WebKit may leave focus on the dialog, routing Escape past this menu.
        event.currentTarget.focus({preventScroll:true});
        setBrowse(!browse);
      }}>
      <ChevronDown size={16} aria-hidden="true"/>{browse ? t("Thu gọn danh mục") : t("Xem danh mục địa điểm")}
    </button>}
    {(browse || term || suggested.length > 0) && catalog.loading && <small role="status" className="tm-comment-loading">{t("Đang tải gợi ý…")}</small>}
    {(browse || term || suggested.length > 0) && catalog.error && <>
      {!full && <small role="status">{t("Chưa tải được gợi ý. Bạn vẫn có thể nhập địa chỉ.")}</small>}
      <button type="button" onClick={event => {
        event.stopPropagation();
        search.current?.focus();
        catalog.refresh();
      }}><RotateCw size={16}/>{t("Tải lại gợi ý")}</button>
    </>}
    {(browse || term) && other.map(placeButton)}
    </>}
  </ActionMenu>;
}

function PostDiscussion({ pinSearchRef, post, postId, reading, visible, replies, meeting, setMeeting }: DiscussionContext & {
  post: Post; replies: ReturnType<typeof usePaged<Comment>>;
}) {
  const t = useTranslate();
  const location = useLocation();
  const thread = useThreadPosition(reading, Boolean(replies.data), replies.depth, visible, !replies.cursor);
  const desktop = useDesktop();
  const [byline,setByline]=useState<HTMLDivElement|null>(null);
  const [tools,setTools]=useState<HTMLElement|null>(null);
  const [pastHeader,setPastHeader]=useState(false);
  const [fullPost,showPost]=useState(false);
  const compact=!desktop && !fullPost && location.state?.commentFor===postId && !reading.initial;
  // Keep a single post menu reachable without scrolling a reader away from a comment.
  useLayoutEffect(()=>{
    const panel=thread.current;
    const heading=panel?.querySelector('.tm-post-heading');
    if(desktop || !visible || !panel || !heading)return;
    const observer=new IntersectionObserver(entries=>{
      const last=entries.at(-1);
      if(last && !panel.closest('.tm-detail-discussion')?.querySelector('.tm-post-menu[open]'))
        setPastHeader(!last.isIntersecting && last.boundingClientRect.bottom<=panel.getBoundingClientRect().top+1);
    },{root:panel});
    observer.observe(heading);
    return ()=>observer.disconnect();
  },[desktop,thread,visible,postId,compact]);
  const sent = useRef<string | null>(null);
  // Keep a just-sent reply in view through reflow until the reader takes over.
  useLayoutEffect(() => {
    const panel = thread.current;
    if (!panel || !sent.current) return;
    const reply = Array.from(panel.querySelectorAll<HTMLElement>('[data-reply-id]'))
      .find(element => element.dataset.replyId === sent.current);
    if (!reply) return;
    sent.current = null;
    function reveal() {
      if (!panel || !reply?.isConnected || !panel.clientHeight) return;
      const bounds = panel.getBoundingClientRect();
      const line = reply.getBoundingClientRect();
      if (line.top < bounds.top || line.height > bounds.height) panel.scrollBy({ top: line.top - bounds.top, behavior: "instant" });
      else if (line.bottom > bounds.bottom) panel.scrollBy({ top: line.bottom - bounds.bottom + 1, behavior: "instant" });
    }
    reveal();
    if (desktop && canMove()) {
      reply.animate([{ backgroundColor: 'var(--tm-mist)' }, { backgroundColor: 'transparent' }], { id:'tm-reply', duration: motion.expandMs + motion.sheetMs, easing:motion.easing });
    }
    const observer = new ResizeObserver(reveal);
    observer.observe(panel);
    observer.observe(reply);
    if (panel.firstElementChild) observer.observe(panel.firstElementChild);
    const intent = ['wheel', 'pointerdown', 'keydown', 'focusin'];
    const release = () => {
      observer.disconnect();
      for (const type of intent) panel.removeEventListener(type, release);
    };
    for (const type of intent) panel.addEventListener(type, release, { passive: true });
    return release;
  }, [desktop, thread, replies.data]);
  const user = useSession(state => state.verified ? state.user : null);
  const editPlace = useRef<(name: string, id?: string) => void>(null);
  const draft = useWorkspace(state => state.comments[postId]);
  const { body = '', placeIds = [], placeNames = [], operationId, parentId } = draft ?? {};
  const linked=discoveryEnabled && post.visibility==='public' && !post.groupId;
  const field=useRef<HTMLTextAreaElement>(null);
  // A post can arrive after the dialog opens. Transfer focus from its
  // heading only for an explicit discussion action, never a photo or Back.
  const wantsComment=useRef(location.state?.commentFor===postId && !reading.initial);
  useLayoutEffect(()=>{
    const input=field.current;
    if(!visible || !input || !wantsComment.current)return;
    wantsComment.current=false;
    const dialog=input.closest('dialog');
    if(dialog?.open && !dialog.dataset.closing && document.activeElement===dialog.querySelector('.tm-dialog-header h2')){
      input.focus({preventScroll:true});
    }
  },[visible,user]);
  const targets=new Map(replies.items.map(reply=>[reply.id,reply]));
  const target=linked && parentId?targets.get(parentId):undefined;
  function chooseParent(id?:string){
    editComment({parentId:id});
    field.current?.focus();
  }
  function showParent(id:string){
    const found=Array.from(thread.current?.querySelectorAll<HTMLElement>('[data-reply-id]')??[])
      .find(el=>el.dataset.replyId===id);
    found?.focus({preventScroll:true});
    found?.scrollIntoView({block:'center',behavior:'instant'});
  }
  // Reading or writing plain text needs no directory. Restore linked names
  // immediately, including drafts reopened without touching the picker.
  const [pickerPost, setPickerPost] = useState<string>();
  const requestCatalog = useCallback(() => setPickerPost(postId), [postId]);
  const places = usePlaceDirectory([...placeIds,...post.placeIds,...replies.items.flatMap(reply=>reply.placeIds)],pickerPost === postId || placeIds.length > 0 ||
    post.placeIds.length > 0 || replies.items.some(reply => reply.placeIds.length > 0));
  // Consume a suspended sheet only after the fresh reply and, for a linked
  // venue, the directory are available. Never substitute a same-name pin.
  useLayoutEffect(() => {
    if (!meeting || !replies.data) return;
    if (meeting.placeId && !places.data && !places.error &&
        replies.items.some(reply => reply.id === meeting.replyId && reply.placeIds.includes(meeting.placeId!))) return;
    setMeeting();
  }, [meeting, replies.data, replies.items, places.data, places.error, setMeeting]);
  function plan(replyId: string, name: string, place?: CatalogPlace) {
    const draft = meeting?.replyId === replyId && meeting.placeId === place?.id && meeting.name === name
      ? meeting.draft : undefined;
    const mediaId=reading.currentPhoto();
    return <>{post.visibility==='public' && !post.groupId && <InvitePlace placeOrigin={{postId:post.id,commentId:replyId}} name={name} id={place?.id}
      image={mediaId && post.mediaIds.includes(mediaId) ? {postId:post.id,mediaId,commentId:replyId} : undefined} source={t('Bình luận')+' · '+t(place?'Danh mục':'Nhập tay')}/>}
      <CommentPlan postId={postId} commentId={replyId} name={name} place={place} draft={draft}
      onSuspend={draft => setMeeting({replyId,name,placeId:place?.id,draft})}/></>;
  }
  const showPins = placeIds.length + placeNames.length > 0;
  const { strip, labels } = useHeldPinLabels(places.data?.items, !!user && showPins);
  const attached = placeIds.map(id => labels.find(place => place.id === id));
  const unresolved = placeIds.some(id => !places.data?.items.some(place => place.id === id));
  const canSend = (!parentId || !!target) && !unresolved && !!(body.trim() || placeIds.length || placeNames.length);
  function editComment(patch: { parentId?:string; body?: string; placeIds?: string[]; placeNames?: string[] }) {
    if (patch.placeNames || patch.placeIds) pinSearchRef.current = null;
    useWorkspace.setState(state => ({ comments: { ...state.comments,
      [postId]: { body, placeIds, placeNames, parentId, ...patch, operationId: operationKey() } } }));
  }
  const responseAt=post.canDelete && post.purpose==='question' ? replies.items.find(r=>r.author.handle!==post.author.handle && r.createdAt>=post.createdAt && r.createdAt-post.createdAt<=86400000)?.createdAt:undefined;
  useEffect(()=>{if(responseAt)checkReturn('question',[postId],responseAt);},[responseAt,postId]);
  const send = useMutation(() => writePost<{ id: string }>(postId, `/v1/posts/${postId}/comments`, {
    method: 'POST', generation: useSession.getState().generation,
    body: { body, placeIds, operationId, ...(parentId && {parentId}), ...(placeNames.length && {placeNames}) },
  }));
  // Reconcile a lost acknowledgement only against freshly authorized
  // replies. The suffix of orderedId is writeKey(uid, operationId).
  const [receipt, setReceipt] = useState<{ operationId: string; suffix: string }>();
  useEffect(() => {
    if (!user || !draft?.submitted || send.pending) return;
    let active = true;
    void signalKey(user.uid, draft.operationId).then(key => {
      if (active) setReceipt({ operationId: draft.operationId, suffix: '-' + key });
    }, () => { /* Keep the same operation ID for an explicit retry. */ });
    return () => { active = false; };
  }, [user, draft, send.pending]);
  useLayoutEffect(() => {
    if (!draft?.submitted || receipt?.operationId !== draft.operationId ||
        !replies.items.some(reply => reply.id.endsWith(receipt.suffix))) return;
    useWorkspace.setState(state => {
      if (state.comments[postId] !== draft) return state;
      const comments = { ...state.comments };
      delete comments[postId];
      return { comments };
    });
  }, [receipt, draft, replies.items, postId]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft || !canSend || send.pending) return;
    pinSearchRef.current = null;
    if (!draft.submitted) useWorkspace.setState(state => ({ comments: {
      ...state.comments, [postId]: { ...draft, submitted: true },
    } }));
    const published = await send.run(undefined);
    if (published) {
      if(post.purpose==='question' && !post.canDelete)recordReturn('answer',published.id);
      sent.current = published.id;
      useWorkspace.setState(state => {
        if (state.comments[postId]?.operationId !== operationId) return state;
        const comments = { ...state.comments };
        delete comments[postId];
        return { comments };
      });
      replies.refresh();
    }
  }
  return <section className="tm-detail-discussion" data-reply-entry={location.state?.commentFor===postId||undefined}>
    {desktop && <div className="tm-reader-byline" ref={setByline} />}
    <div ref={thread} className="tm-discussion-scroll" role="region" aria-label={t("Nội dung và bình luận")} tabIndex={0} data-scroll-region>
    {compact ? <div className="tm-reply-context">
      <div>
        <small>{post.author.displayName} · {t(post.groupId?'Nhóm kín':audiences[post.visibility])}</small>
        <p>{photoCaption(post).text || post.location || t(post.mediaIds.length?'Ảnh':'Bài viết')}</p>
      </div>
      <button type="button" className="tm-inline-action" onClick={()=>{
        showPost(true);
        thread.current?.focus({preventScroll:true});
        thread.current?.scrollTo({top:0,behavior:'instant'});
      }}>{t('Đọc tiếp')}</button>
    </div> : <PostCard item={post} currentPhoto={()=>reading.currentPhoto()} headingTarget={desktop?byline:null} menuTarget={!desktop && pastHeader?tools:null} places={places.data?.items ?? []} detail hideMedia={Boolean(post.mediaIds.length)} />}
    {user && post.recommendations && visible && <QuestionPlaces key={postId} postId={postId} refresh={replies.refresh}/>}
    <div className="tm-detail-thread-list" role="group" aria-label={t("Danh sách bình luận")}>
    <h3 className="sr-only">{t("Thảo luận")}</h3>
    <Message error={replies.error ?? replies.more.error} loading={replies.loading} retry={replies.refresh} />
    {user && replies.data && !replies.items.length && !replies.cursor && (post.canDelete
      ? <div className="tm-first-comment tm-stack">
          <p className="tm-muted">{t('Chưa có bình luận. Khi có người phản hồi, bạn sẽ thấy trong Thông báo.')}</p>
          <Link className="tm-inline-action" to="/community">{t('Xem bảng tin')}</Link>
        </div>
      : <p className="tm-muted tm-first-comment">{post.purpose==='question'
        ? t("Bạn biết nơi nào phù hợp? Gắn địa điểm để người hỏi mở bản đồ hoặc thêm vào chuyến.")
        : t('Chưa có bình luận')}</p>)}
    {replies.items.map(reply => {
      const parent=linked && reply.replyTo?targets.get(reply.replyTo):undefined;
      return <article className="tm-reply" key={reply.id} data-reply-id={reply.id}
        data-child={!!parent || undefined} data-target={target?.id===reply.id || undefined} tabIndex={linked?-1:undefined}>
      <Avatar handle={reply.author.handle} name={reply.author.displayName} />
      <div className="tm-reply-copy">
        <header><Link to={`/u/${reply.author.handle}`}><strong>@{reply.author.handle}</strong></Link>
          <time dateTime={new Date(reply.createdAt).toISOString()}>· {elapsed(reply.createdAt)}</time>
          {reply.author.handle === post.author.handle && <span className="tm-author-tag">{t("Tác giả")}</span>}</header>
        {parent && <button type="button" className="tm-reply-parent" onClick={()=>showParent(parent.id)}>
          <span>{t('Trả lời')} @{parent.author.handle}</span>
          {parent.body && <span>{parent.body}</span>}
        </button>}
        {!linked && reply.canRemove && user && <RemoveAnswer postId={postId} id={reply.id} refresh={replies.refresh}/>}
        {reply.body && <p><TaggedText text={reply.body}/></p>}
        <PlaceTags commentId={reply.id} ids={reply.placeIds} places={places.data?.items ?? []} postId={postId}
          action={user ? (place,label) => plan(reply.id,label,place) : undefined}/>
        {reply.placeNames?.map(name => <div className="tm-reply-meeting" key={name}>
          <MeetingPointLink name={name}/>
          {user && plan(reply.id,name)}
        </div>)}
        {linked && user && <div className="tm-reply-actions">
          <button className="tm-text-button tm-reply-action" type="button"
            disabled={send.pending} onClick={()=>chooseParent(reply.id)}>{t('Trả lời')}</button>
          {reply.canRemove && <RemoveAnswer postId={postId} id={reply.id} refresh={replies.refresh} general={!post.recommendations}/>}
        </div>}
      </div>
    </article>})}
    <More cursor={replies.cursor} pending={replies.more.pending} onMore={() => void replies.more.run(undefined)} />
    </div>
    </div>
    <PostActions item={post} detail tools={setTools} />
    {user ? <form aria-busy={send.pending} className="tm-form tm-discussion-compose" onSubmit={submit}>
      {parentId && <div className="tm-reply-target">
        <span role="status">{target?t('Đang trả lời')+' @'+target.author.handle:
          replies.loading?t('Đang tải…'):t('Không thấy bình luận gốc. Hãy tải thêm hoặc hủy trả lời.')}</span>
        <button type="button" className="tm-icon-button" disabled={send.pending}
          aria-label={t('Hủy trả lời')} onClick={()=>chooseParent()}><X size={18}/></button>
      </div>}
      <CommentPlaces prompt={visible && post.purpose==='question' && location.state?.suggestFor===post.id} pinSearchRef={pinSearchRef} edit={editPlace} requestCatalog={requestCatalog} catalog={places} suggested={post.placeIds} location={post.location} ids={placeIds} names={placeNames} change={editComment}/>
      <div className="tm-comment-field"><label><span className="sr-only">{t("Bình luận")}</span><textarea ref={field} data-initial-focus={visible && !reading.initial && location.state?.commentFor===postId || undefined} required={!placeIds.length && !placeNames.length} maxLength={1500} rows={1}
        onKeyDown={event => {
          if (!desktop || event.key !== 'Enter' || event.shiftKey || event.altKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
          event.preventDefault();
          if (!event.repeat && canSend && !send.pending) event.currentTarget.form?.requestSubmit();
        }}
        placeholder={post.purpose==="question" ? (document.documentElement.lang==='en'?'Write an answer…':'Viết câu trả lời…') : t("Bình luận…")} value={body} onChange={event => editComment({body:event.target.value})} /></label>
      <button type="submit" className="tm-button tm-primary tm-attachment-trigger" aria-label={t("Gửi bình luận")} disabled={send.pending || !canSend}>{desktop ? t('Gửi') : <Send size={20} />}</button></div>
      {showPins && <div ref={strip} className="tm-actions tm-comment-chips">
        {placeIds.map((id,index) => {
          const name = attached[index] ? placeLabel(attached[index], labels) : t('Địa điểm {n}').replace('{n}', String(index+1));
          const place = attached[index];
          return <CommentPin catalog key={id} name={name} edit={place ? () => editPlace.current?.(place.name, id) : undefined}
            remove={() => editComment({placeIds:placeIds.filter(value => value !== id)})}/>;
        })}
        {unresolved && !places.loading && <button type="button" className="tm-inline-action" onClick={places.refresh}>{t('Tải lại tên địa điểm')}</button>}
        {placeNames.map(name => <CommentPin key={name} name={name} edit={() => editPlace.current?.(name)}
          remove={() => editComment({placeNames:placeNames.filter(value => value !== name)})}/>)}
      </div>}
      <Message error={send.error} />
    </form> : <div className="tm-guest-comment" data-empty={!!replies.data && !replies.items.length && !replies.cursor && !replies.error || undefined}>
      {replies.data && !replies.items.length && !replies.cursor && !replies.error && <p>{t('Chưa có bình luận')}</p>}
      <Link className="tm-button tm-primary" to="/auth" state={{ returnTo: location.pathname+(reading.currentPhoto()
        ? '?discussion=1&photo='+(post.mediaIds.indexOf(reading.currentPhoto()!)+1) : '') }}>{t("Đăng nhập để bình luận")}</Link>
    </div>}
  </section>;
}
