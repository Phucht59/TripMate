import {dropPrivateDraft} from '@/state/personalDrafts';
import {companionEnabled} from '@/lib/companion';
import {recordReturn} from '@/lib/returnSignals';
import {SavedDayClock} from './SavedDayClock';
import {daySlots,firstClock,stopEnd,type DayClock} from './savedClock';
import {PrivateReasons,notesFor} from './PrivateReasons';
import type {SavedTiming} from '@tripmate/api-contract/journey';
import {intentCounter,useIntent} from './assistant/intentCounter';
import {MobileTripHelp} from './assistant/HelpMenu';
import {BudgetSuggestion} from './assistant/BudgetSuggestion';
import {usePlannerRevision} from './usePlannerRevision';
import {usePlaceDirectory,useWorldPlaces} from '@/lib/world';
import {usePlanPreview,nextStop} from './tripPreview';
import { usePanelMotion } from '@/components/tripmate/useNavigationMotion';
import { useSelectionSlide } from '@/components/tripmate/useSelectionSlide';
import {returnFromCreate} from '@/components/tripmate/composeMotion';
import '../journey-polish.css';
import './tripWorkspace.css';
import './routeDecision.css';
import {routeConflict} from './routeConflict';
import './journeyHome.css';
import {AgendaDates,matchingTrips,TripBrowse,type TripFilter} from './TripBrowse';
import { RegionTransfer, transferFor } from './RegionTransfer';
import { transferIssue, type Transfer } from '@tripmate/api-contract/journey';
import {dayPlan} from './dayPlan';
import {sampleByKey,SampleTimeline} from './TripSamples';
import {useTripClock} from './useTripClock';
import {reviewEnabled} from './dayReview';
import {ManualAgenda,agendaDemo,validateAgenda,type Agenda} from './ManualAgenda';
import {Weekend,WeekendCost,weekendDemo} from './Weekend';
import {RecentSchedule} from './RecentSchedule';
import {EmptyDayIdea,TodayFocus} from './TodayFocus';
import {useDayPreferences} from './DayPreferences';
import {DailyJournal} from './assistant/DailyJournal';
import {todayPhase} from './todayTiming';
import {nextTripForToday} from './nextTripForToday';
import {RoadDownload} from './RoadDownload';
import { calendarDays, shiftDate } from './civilDates';
import {roadEnabled,roadPath} from '@/lib/roadStore';
import {Preparation} from './Preparation';
import {PersonalBalance} from './PersonalBalance';
import { useGuideRecheck } from '@/lib/guideAccess';
import { entityId, maxTripDays, inProgress, localClockValue } from '@tripmate/api-contract';
import {compareTripTime} from './todayTiming';
import {occurrenceLabel} from './ClockChoice';
import { useTripChoices, tripGroups, sameDestination } from './useTripChoices';
import { DateClash, useTripDates } from '@/components/tripmate/DateClash';
import { DepartureDates } from './DepartureDates';
import { ProposalPhoto } from './ProposalPhoto';
import { SlotChange } from './SlotChange';
import type { StopSource } from './AddPlaceToTrip';
import { useSavedSignal } from '@/lib/savedSignal';
import { useDisconnected, usePageHidden, usePageVisibility } from '@/lib/pageVisibility';
import { useTripGrantSignal } from '@/lib/chatSignal';
import { useSession } from '@/lib/session';
import { RouteMerge } from './RouteMerge';
import { suggestedDays,savedRoute,reorderSelection } from '@/lib/savedRoute';
import { hasCoordinates } from '@/lib/placeCoordinates';
import type { guideDetail } from '@tripmate/api-contract/social';
import { useTranslate,useLanguage } from '@/lib/language';
import { DestinationMatches } from '@/components/tripmate/DestinationMatches';
import { Activity, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import {NextTripNotice} from './NextTripNotice';
import { ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, CalendarDays, UserRoundPlus, SlidersHorizontal, WifiOff, Camera, Check, ChevronDown, ChevronRight, Clock3, Images, LockKeyhole, MapPin, Pencil, Pin, RotateCw, Search, NotebookPen, Plus, Share2, Wallet } from 'lucide-react';
import type { z } from 'zod';
import { useSharedBudget } from './useSharedBudget';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { More, Empty, Message, Modal } from '@/components/tripmate/Controls';

import { useCatalog, fetchCatalog, api, operationKey, TripMateError, useMutation, usePaged, useResource } from '@/lib/api';
import type { Creation } from '@/state/createRecovery';
import { tripCreate } from '@tripmate/api-contract/journey';
import { captureStops } from '@/lib/captureStop';
import { blankPost, useWorkspace, type TripDraft } from '@/state/workspace';
import {forgetPlan,readPlan,savePlan} from '@/state/postPlanDraft';
import './tripOperations.css';
import { PlacePicker, type CatalogPlace } from '@/components/tripmate/PlacePicker';
import { applyTrip, localDate, phase, phaseLabels, type PersonalTrip, type TripEntry, type TripMutation, type TripResult } from './journey';
import { QuickExpense, createExpenseDraft, money } from './Expenses';
import { ShareTrip } from './TripMemories';

const roleLabels = { OWNER: 'Trưởng chuyến', EDITOR: 'Biên tập viên', COMPANION: 'Bạn đồng hành', VIEWER: 'Chỉ xem' };
const phases = ['active', 'upcoming', 'undated', 'past', 'closed'] as const;
const compactDate = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const formatDate = (value: string) => compactDate.format(new Date(value));

export function tripPhoto(places: CatalogPlace[], destination: string) {
  return places.find(place => destination.toLocaleLowerCase('vi').includes(place.destination.toLocaleLowerCase('vi')));
}

function TripHubCard({ entry, photo, clock, onDay, plan }: { plan?:TripResult; clock:Date; entry: Extract<TripEntry, { available: true }>; photo?: string; onDay?:string }) {
  const t = useTranslate();
  const stage = phase(entry.trip, clock);
  const planning = stage === 'undated' && entry.trip.state === 'OPEN' && ['OWNER','EDITOR'].includes(entry.role);
  const budget = entry.finances?.budget;
  const actual = Object.entries(entry.finances?.sharedActual ?? {}).map(([currency, amount]) => money(amount, currency, true));
  const active = stage==='active';
  const preview=plan && nextStop(plan,clock,onDay);
  const hasTotals = !!budget || actual.length > 0;
  const {startDate,endDate}=entry.trip;
  const local=localDate(entry.trip.timezone,clock);
  const day=startDate && active ? calendarDays({start:startDate,end:local}) : 0;
  const duration=startDate ? calendarDays({start:startDate,end:endDate??startDate}) : 0;
  const before=startDate && stage==='upcoming' ? calendarDays({start:local,end:startDate})-1 : 0;
  // A ratio is only meaningful for a single currency. Keep the amounts
  // visible even if no exact comparison can be made.
  const shared=budget && actual.length===1 ? entry.finances?.sharedActual?.[budget.currency] : undefined;
  const percent=budget && budget.amount>0 && shared!=null ? 100*shared/budget.amount : undefined;
  const invite = entry.role==='OWNER' && entry.trip.state==='OPEN';
  const memories = (stage === 'past' || stage === 'closed') && entry.role !== 'VIEWER';
  const next = onDay ? 'planner?day='+onDay : planning ? 'planner?dates=1' : memories ? 'memories' : 'planner';
  return <article className="tm-trip-hub-card tm-trip-preview" data-phase={stage} data-featured={active}>
    <Link className="tm-primary" state={{tripOrigin:'trips'}} to={`/trips/${entry.id}/${next}`}>
      {photo ? <img src={photo} alt="" loading="lazy" /> : <CalendarDays className="tm-trip-calendar" size={28} aria-hidden="true"/>}
      <div>
        <small className="tm-card-role">{t(roleLabels[entry.role])}</small>
        {active && <strong className="tm-hub-day"><span>{t('Ngày')}</span>{day} / {duration}</strong>}
        {before>0 && <small className="tm-hub-countdown">{before===1?t('Ngày mai khởi hành'):t('Còn {days} ngày nữa').replace('{days}',String(before))}</small>}
        <p>{entry.trip.startDate && <CalendarDays size={15} aria-hidden="true"/>}{entry.trip.startDate ? formatDate(entry.trip.startDate) : ''}
          {entry.trip.endDate && entry.trip.endDate !== entry.trip.startDate && ' – ' + formatDate(entry.trip.endDate)}
          {entry.trip.destination !== entry.trip.title && (entry.trip.startDate ? ' · ' : '') + entry.trip.destination}
        </p>
        <h3>{entry.trip.title}</h3>
        {preview && <small className="tm-card-next">
          {preview.next ? [preview.next.time,preview.next.title].filter(Boolean).join(' · ') :
            preview.count ? t('Hôm nay · {n} hoạt động',preview.count).replace('{n}',String(preview.count)) :
            t(preview.today?'Hôm nay chưa có lịch':onDay?'Ngày này chưa có hoạt động':'Ngày đầu chưa có hoạt động')}
        </small>}
        <span>{onDay ? t('Xem lịch ngày này') : planning ? t("Chọn ngày đi") : memories ? t("Xem kỷ niệm") : t("Xem lịch trình")} <ArrowRight size={16}/></span>
      </div>
    </Link>
    {active && entry.role!=='VIEWER' && <div className="tm-hub-tools" data-wallet={!hasTotals}>
      <Link className="tm-day-launch" to="/today" state={{todayTrip:entry.id}}><CalendarDays/>{preview?.next?t('Hoạt động tiếp theo'):t("Hôm nay")}</Link>
      {!hasTotals && <Link to={`/trips/${entry.id}/expenses`}><Wallet/>{t("Chi phí")}</Link>}
      <Link to={`/trips/${entry.id}/memories`}><Images/>{t("Kỷ niệm")}</Link>
      <Link to={`/trips/${entry.id}/members`} state={invite?{inviteHandle:''}:undefined}><UserRoundPlus/>{t(invite ? "Mời bạn" : "Thành viên")}</Link>
    </div>}
    {entry.role!=='VIEWER' && hasTotals && <Link to={`/trips/${entry.id}/expenses`} className="tm-inline-meta tm-hub-wallet">
      <Wallet size={19} />
      <span>{actual.length ? t('Đã chi chung') : t('Chi phí')} {actual.length>0 && <strong>{actual.join(' · ')}</strong>}</span>
      {budget && <span>{t('Dự kiến')} <strong>{money(budget.amount,budget.currency)}</strong></span>}
      {percent!==undefined && <i aria-hidden className="tm-hub-spending" data-over={percent>100}>
        <i style={{width:Math.max(0,Math.min(100,percent))+'%'}}/>
      </i>}
      <ArrowRight size={16} />
    </Link>}
  </article>;
}

export function TripsPage() {
  const clock = useTripClock();
  const t = useTranslate();
  const [view] = useState(() => useWorkspace.getState().tripList);
  const [filter,setFilter]=useState<TripFilter>();
  const results = useRef<HTMLDivElement>(null);
  usePanelMotion(results,filter?.kind==='date'?filter.value:'','trips');
  const trips = usePaged<TripEntry>('/v1/trips?totals=shared', false, view.depth);
  const depth = useRef(view.depth);
  const pendingTop = useRef(view.top);
  useLayoutEffect(() => {
    if (!trips.data) return;
    depth.current = trips.depth;
    if (pendingTop.current) window.scrollTo(0, pendingTop.current);
    pendingTop.current = 0;
  }, [trips.data, trips.depth]);
  useLayoutEffect(() => {
    const actor = useWorkspace.getState().actor;
    return () => {
      const state = useWorkspace.getState();
      if (actor === state.actor) state.update('tripList', { depth: depth.current, top: pendingTop.current || window.scrollY });
    };
  }, []);
  const places = useCatalog<CatalogPlace>();
  const available = trips.items.filter(entry => entry.available);
  const matches=matchingTrips(available,filter);
  const preview=usePlanPreview(matches,clock);
  // Keep the same cover when searching or narrowing the calendar.
  const covers=new Map<string,string>();
  const used=new Set<string>();
  for(const {id,trip} of available){
    const options=places.data?.items.filter(p=>p.photo && trip.destination.toLocaleLowerCase('vi').includes(p.destination.toLocaleLowerCase('vi')))??[];
    const photo=(options.find(p=>!used.has(p.photo!))??options[0])?.photo;
    if(photo){covers.set(id,photo);used.add(photo)}
  }
  return <section className="tm-screen tm-trips-home">
    <header className="tm-page-header tm-actions tm-page-with-actions">
      <h1>{t("Chuyến đi")}</h1>
      <TripBrowse trips={available} clock={clock} more={!!trips.cursor} filter={filter} setFilter={setFilter}/>
      <Link className="tm-button tm-primary" to="/trips/new"><Plus size={18} /> {t("Tạo chuyến đi")}</Link>
    </header>
    <div className="tm-screen-body tm-explore tm-stack">
      <Message loading={trips.loading} error={trips.error ?? trips.more.error} retry={trips.refresh} />
      {trips.data && !trips.items.length && <Empty>{t("Bạn muốn đi đâu đầu tiên?")}<br/><Link className="tm-inline-action" to="/explore">{t("Tìm cảm hứng trong Khám phá")} <ArrowRight size={16}/></Link></Empty>}
      {filter?.value && available.length>0 && !matches.length && <p className="tm-empty-search" role="status">
        {t('Chưa tìm thấy chuyến phù hợp.')} <button className="tm-inline-action" type="button" onClick={()=>setFilter(undefined)}>{t('Bỏ lọc')}</button>
      </p>}
      <div ref={results} className="tm-trip-groups">{phases.map(state => {
        const entries = matches.filter(entry => phase(entry.trip, clock) === state);
        return entries.length > 0 && <section className="tm-stack tm-trip-group" data-phase={state} key={state}>
          <h2>{t(phaseLabels[state])}{!trips.cursor && <span>{entries.length}</span>}</h2>
          <div className="tm-trip-hub-grid">{entries.map(entry => <TripHubCard clock={clock} plan={preview?.trip.id===entry.id?preview:undefined} entry={entry} key={entry.id} onDay={filter?.kind==='date'?filter.value:undefined}
            photo={covers.get(entry.id)} />)}</div>
        </section>;
      })}</div>
      {trips.items.filter(entry => !entry.available).map(entry => <div className="tm-card tm-trip-row" key={entry.id}>
        <LockKeyhole size={18} /> {t("Chuyến đi không còn khả dụng")}
        {entry.personalBalance && <PersonalBalance tripId={entry.id}/>}
      </div>)}
      <More cursor={trips.cursor} pending={trips.more.pending} onMore={() => void trips.more.run(undefined)} />
      {weekendDemo && !filter?.value && <Link className="tm-inline-action tm-week-link" to="/trips/new?from=weekend"><CalendarDays size={18}/>{t("Cuối tuần đi đâu?")} <ArrowRight size={16}/></Link>}
    </div>
  </section>;
}

type RouteSource = Pick<import('./PostCard').Post, 'id' | 'placeIds' | 'author' | 'sequence' | 'revision' | 'editedAt'>;

// Keep one exact create intent until the server acknowledges it. The server
// checks the actor-scoped receipt and payload digest before creating a trip.
type CreatedTrip = { id: string; initial?: TripResult };
// Hand the committed response to the next planner mount only. No plan in browser history.
let arrival: { generation: number; plan: TripResult; until: number } | undefined;
function openCreated({id, initial}: CreatedTrip) {
  if (!initial || initial.role !== 'OWNER' || initial.trip.id !== id || initial.trip.revision !== 1) return;
  const pending = { generation: useSession.getState().generation, plan: initial, until: performance.now() + 1500 };
  arrival = pending;
  window.setTimeout(() => { if (arrival === pending) arrival = undefined; }, 1500);
}
async function loadPlan(path: string, signal: AbortSignal) {
  // Allow a cancelled StrictMode mount to yield to the live reader.
  await Promise.resolve();
  signal.throwIfAborted();
  const pending = arrival;
  arrival = undefined;
  if (pending && pending.generation === useSession.getState().generation &&
      pending.until > performance.now() && path === '/v1/trips/' + pending.plan.trip.id) return pending.plan;
  return api<TripResult>(path, { signal });
}

if(companionEnabled)useSession.subscribe((next,prior)=>{
  if(next.generation!==prior.generation)intentCounter.reset();
});

async function createOnce(request: Creation) {
  const { actor, creatingTrip, update } = useWorkspace.getState();
  if (creatingTrip && creatingTrip.body.operationId !== request.body.operationId) return;
  const attempt=intentCounter.lookup(request)?.attempt();
  update('creatingTrip', request);
  const finish = () => {
    const current = useWorkspace.getState();
    if (current.actor === actor && current.creatingTrip?.body.operationId === request.body.operationId) {
      current.update('creatingTrip', null);
    }
  };
  try {
    const result = await api<CreatedTrip>('/v1/trips', { method: 'POST', body: request.body });
    if (!result?.id) throw new TripMateError(503, 'authority-unavailable');
    if(useWorkspace.getState().actor===actor){
      const {savedSchedule,postPlaces,firstPlaceId,firstIdea,placeOrigin}=request.body;
      if(postPlaces)forgetPlan(actor,postPlaces.postId);
      for(const item of savedSchedule??[])recordReturn('plan-place',item.placeId);
      if(firstPlaceId && !firstIdea)recordReturn('plan-place',firstPlaceId);
      const source=postPlaces?.postId??placeOrigin?.postId;
      if(source && (savedSchedule?.length || (firstPlaceId && !firstIdea)))recordReturn('plan-post',source);
    }
    attempt?.confirmed();
    finish();
    return result;
  } catch (error) {
    if (!creatingTrip && error instanceof TripMateError && [400,403,404,409,410,422].includes(error.status)){
      attempt?.failed();
      finish();
    }else attempt?.waiting();
    throw error;
  }
}

function ResumeCreation({ request }: { request: Creation }) {
  const t = useTranslate();
  const qa=useIntent('trip',request);
  const navigate = useNavigate();
  const origin = useTripOrigin();
  const [discard, confirm] = useState(false);
  const retry = useMutation(createOnce);
  const entry = useLocation().key;
  const body = request.body;
  const ids = body.postPlaces?.placeIds ?? [...(body.firstPlaceId ? [body.firstPlaceId] : []), ...body.savedPlaceIds];
  const catalog = useResource(ids.length ? '/v1/places' : null, fetchCatalog<CatalogPlace>);
  const stops = ids.map(id => catalog.data?.items.find(place => place.id === id));
  const count = body.agenda?.length ?? (ids.length + Number(Boolean(body.firstLocation)));
  const format = (date: string) => new Date(date).toLocaleDateString(document.documentElement.lang || 'vi', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
  async function resume() {
    qa.begin();
    qa.keep(request);
    const result = await retry.run(request);
    if (!result || (window.history.state?.key ?? 'default') !== entry) return;
    openCreated(result);
    const ideas = body.firstIdea || (body.postPlaces || body.savedPlaceIds.length) && !body.savedSchedule?.length;
    if (body.savedPlaceIds.length) useWorkspace.getState().update('savedSelection', []);
    if (request.inviteAfter) {
      navigate('/trips/' + result.id + '/members', {replace:true,state:{inviteHandle:'',tripOrigin:origin?.origin}});
      return;
    }
    navigate('/trips/' + result.id + '/planner' + (request.roundAfter?'?round=1':ideas ? '?ideas=1' : ''), {
      replace: true, state: origin ? { tripOrigin: origin.origin } : undefined,
    });
  }
  return <section className="tm-screen tm-screen-body tm-stack tm-resume-create">
    <Link className="tm-inline-action" to="/trips"><ArrowLeft size={18}/>{t('Chuyến đi')}</Link>
    <div role="alert">
      <small className="tm-muted">{t('Chưa nhận được xác nhận tạo chuyến')}</small>
      <h1>{body.title}</h1>
      {body.title !== body.destination && <p>{body.destination}</p>}
      <p>{body.startDate ? format(body.startDate) : t('Chưa chốt ngày')}
        {body.endDate && body.endDate !== body.startDate && ' – ' + format(body.endDate)}</p>
      {body.firstLocation && <p>{body.firstLocation}{body.firstCoordinates && ' · '+body.firstCoordinates.join(', ')}</p>}
      {body.initialBudgetVnd && <p>{t('Ngân sách nhóm')} · {money(body.initialBudgetVnd,'VND')}</p>}
      {ids.length > 0 && <p>{count} {t('điểm dừng')}</p>}
    </div>
    <p>{t('Nếu chuyến đã được tạo, TripMate sẽ mở lại đúng chuyến đó. Nếu chưa, lịch trình sẽ được tạo từ thông tin bạn vừa gửi.')}</p>
    <Message error={retry.error}/>
    <button className="tm-button tm-primary" disabled={retry.pending} onClick={resume}>
      {retry.pending ? t('Đang xử lý…') : t('Tiếp tục tạo chuyến')}
    </button>
    {discard ? <div className="tm-stack">
      <p>{t('Bỏ bản nháp trên thiết bị này? Chuyến đã tạo vẫn nằm trong danh sách của bạn.')}</p>
      <div className="tm-actions">
        <button className="tm-inline-action" disabled={retry.pending} onClick={()=>confirm(false)}>{t('Giữ lại')}</button>
        <button className="tm-danger-action" disabled={retry.pending} onClick={()=>{
          // Dropping a draft does not undo a possibly committed write.
          if(body.postPlaces)forgetPlan(useWorkspace.getState().actor,body.postPlaces.postId);
          qa.task.current?.cancel();
          useWorkspace.getState().update('creatingTrip', null);
        }}>{t('Bỏ bản nháp')}</button>
      </div>
    </div> : <button className="tm-text-button" disabled={retry.pending} onClick={()=>confirm(true)}>{t('Tạo chuyến khác')}</button>}
    {body.agenda && <ol>{body.agenda.map((row,i)=><li key={i}>{t('Ngày')} {row.day} · {row.time} · {row.title??stops[0]?.name} · {row.minutes} {t('phút')}</li>)}</ol>}
    {!body.agenda && stops.some(Boolean) && <ol className="tm-resume-stops">{stops.map((place,index) => {
      if (!place) return null;
      const slot = body.savedSchedule?.find(item => item.placeId === place.id);
      const day = slot?.day ?? (place.id === body.firstPlaceId ? 1 : null);
      return <li key={index}><img src={place.photo} alt=""/><div>{place.name}
        <small className="tm-muted">{day ? t('Ngày') + ' ' + day : t('Ý tưởng')}{slot?.timing && ' · '+slot.timing.time+' – '+stopEnd(slot.timing)}</small></div></li>;
    })}</ol>}
  </section>;
}

export function TripCreatePage() {
  const [params] = useSearchParams();
  const { state, key } = useLocation();
  const t = useTranslate();
  const fromPost = params.get('from') === 'post';
  const id = fromPost && typeof state?.sourcePost === 'string' ? state.sourcePost : '';
  const pending = useWorkspace(state => state.creatingTrip);
  const [initialId] = useState(pending?.body.operationId);
  const restoring = Boolean(pending && initialId === pending.body.operationId);
  const post = useResource<RouteSource>(id && !(restoring && pending) ? '/v1/posts/' + encodeURIComponent(id) : null);
  const drafts = useWorkspace(state => state.tripDrafts);
  useLayoutEffect(() => {
    if (post.error instanceof TripMateError && [401,403,404,410].includes(post.error.status)) {
      drafts.delete(key);
      if(id)forgetPlan(useWorkspace.getState().actor,id);
    }
  }, [drafts, key, post.error,id]);
  if (pending && restoring) return <ResumeCreation request={pending} />;
  if(weekendDemo && params.get('from')==='weekend')return <Weekend/>;
  if (fromPost && (!post.data || post.data.id !== id || !post.data.placeIds.length)) {
    return <section className="tm-screen tm-screen-body tm-stack">
      <Message error={post.error} loading={post.loading} retry={post.refresh} />
      {!post.error && !post.loading && <Empty>{t("Bài viết không còn khả dụng.")}</Empty>}
      <Link to="/community" className="tm-inline-action">{t("Cộng đồng")}</Link>
    </section>;
  }
  return <TripForm key={id+':'+(post.data?.revision??post.data?.editedAt??0)} source={fromPost ? post.data : undefined} />;
}

function TripForm({ source }: { source?: RouteSource }) {
  const t = useTranslate();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, key } = useLocation();
  const mode = source ? 'post' : params.get('from') === 'saved' ? 'saved' : 'blank';
  const drafts = useWorkspace(state => state.tripDrafts);
  const actor=useWorkspace(s=>s.actor);
  const version=source?JSON.stringify([source.revision,source.editedAt,source.placeIds,source.sequence,state?.addedPlaceId,state?.previewOrder]):'';
  const [draft] = useState(() => source?readPlan(actor,source.id,version,[...source.placeIds,state?.addedPlaceId]):drafts.get(key));
  const [draftState,markDraft]=useState<'saved'|'unavailable'|'empty'>(draft&&source?'saved':'empty');
  const [confirmDiscard,askDiscard]=useState(false);
  const previousDraft=useRef<string|undefined>(undefined);
  const qa=useIntent('trip',draft);
  const keepIntent=qa.keep;
  const language=useLanguage(s=>s.language);
  const plan=useWorkspace(s=>mode==='saved' && typeof state?.savedPlan==='string'?s.savedPlans.get(state.savedPlan):undefined);
  const fromSavedSelection = mode==='saved' && !!state?.savedOrigin && !!state?.selected?.length;
  const selectedRoute=companionEnabled && fromSavedSelection && state.selected.length>1;
  const savedPreview=companionEnabled && (!!plan || selectedRoute);
  const extra=source && source.placeIds.length===1 && typeof state?.addedPlaceId==='string' &&
    !source.placeIds.includes(state.addedPlaceId)?state.addedPlaceId as string:undefined;
  const fromPost=source && (extra?[...source.placeIds,extra]:source.placeIds);
  const preview=fromPost && Array.isArray(state?.previewOrder) && state.previewOrder.length===fromPost.length &&
    fromPost.every(id=>state.previewOrder.includes(id))?state.previewOrder as string[]:fromPost;
  const [selection, setSelection] = useState<string[]>(draft?.selection ?? preview ?? plan ?? state?.selected ?? []);
  const [privateReasons,setPrivateReasons]=useState<Record<string,string>>(draft?.privateReasons??{});
  const reasons={values:privateReasons,change:setPrivateReasons};
  const addingExtra=!!extra && selection.includes(extra);
  const fromToday = mode === 'saved' ? params.get('trip') : null;
  const [choice, setTarget] = useState(draft?.choice ?? '');
  const target = mode === 'blank' || addingExtra ? '' : fromToday || choice;
  const pending = useWorkspace(state => state.creatingTrip);
  const [roundAfter,setRoundAfter]=useState(draft?.roundAfter??false);
  const [inviteAfter, setInviteAfter] = useState(draft?.inviteAfter ?? false);
  const manual = useWorkspace(store => store.manualStarts.get(state?.manualStart));
  const pair=manual?.secondEditorial;
  const [asIdea,keepIdea]=useState(draft?.asIdea??Boolean(manual?.idea));
  const [includeFirst, setIncludeFirst] = useState(draft?.includeFirst ?? true);
  const origin = useTripOrigin();
  const previewPair=selectedRoute && !!state?.previewPair && selection.length===2;
  const [undated, setUndated] = useState(draft?.undated ?? Boolean(source || plan || previewPair || manual?.idea));
  const weekend=useWorkspace(store=>weekendDemo && mode==='blank'?store.weekends.get(state?.weekend):undefined);
  const [agenda,setAgenda]=useState<Agenda|undefined>(draft?draft.agenda:weekend?.suggested);
  const firstStop: StopSource | undefined = weekend?.place ?? (state?.place?.id ? state.place : manual);
  const initialDestination = firstStop?.destination ?? params.get('destination')?.trim().slice(0, 120) ?? '';
  const [title, setTitle] = useState(draft?.title);
  const [initialBudget,setInitialBudget]=useState<number>();
  const budgetChoice=companionEnabled && mode==='blank' && !firstStop && !source;
  const [destination, setDestination] = useState(draft?.destination);
  const [start, setStart] = useState(draft?.start ?? weekend?.query.start ?? '');
  const [end, setEnd] = useState(draft?.end ?? weekend?.query.end ?? '');
  const length = calendarDays({start,end});
  const background=usePageHidden();
  const readSaved=useCallback((path:string,signal:AbortSignal)=>fetchCatalog<{id:string;available:boolean}>(path,signal,
    plan?{ids:plan,identify:row=>row.id}:undefined),[plan]);
  const readPlaces=useCallback((path:string,signal:AbortSignal)=>fetchCatalog<CatalogPlace>(path,signal,
    plan?{ids:plan,identify:row=>row.id}:undefined),[plan]);
  const saved = useResource(mode === 'saved' && !(plan && background) ? '/v1/saved?kind=place' : null, readSaved);
  const places = useResource(mode !== 'blank' ? '/v1/places' : null, readPlaces);
  useSavedSignal(!!plan && !background,path=>{
    if(plan?.some(id=>path==='/v1/saved/place/'+id))saved.refresh();
  });
  const tooLong = !target && !undated && length > maxTripDays;
  const comparedId=fromSavedSelection && !background ? entityId.safeParse(state?.comparedId).data : undefined;
  const dates = useTripDates(!target && !undated && !tooLong ? start : '', end, mode !== 'blank' && !fromToday, comparedId);
  const { existing } = dates;
  const update = useWorkspace(state => state.update);
  const international=useWorldPlaces(source?.placeIds??saved.data?.items.filter(entry=>entry.available).map(entry=>entry.id)??[]);
  const available = [...places.data?.items.filter(place => source ? source.placeIds.includes(place.id) || (extra===place.id && places.data?.items.some(origin=>origin.id===source.placeIds[0] && origin.destination===place.destination)) : saved.data?.items.some(entry => entry.available && entry.id === place.id)) ?? [],...international];
  const chosen = selection.flatMap(id => available.find(place => place.id === id) ?? []);
  const {labels,period:datesForTarget} = useTripChoices(existing.items.filter(entry => entry.available &&
    entry.trip.state === 'OPEN' && (entry.role === 'OWNER' || entry.role === 'EDITOR')),chosen[0]?.destination);
  const targetPicker=useRef<HTMLSelectElement>(null);
  const selectedTrip=labels.find(row=>row.item.id===target);
  const compared=fromSavedSelection && !background && !target && !existing.loading && !existing.error &&
    !existing.refreshing && labels.find(row=>row.item.id===comparedId);
  function chooseTarget(id:string){
    setTarget(id);
    const trip=labels.find(row=>row.item.id===id)?.item.trip;
    const proposal:Record<string,number>={};
    // A single pin can go straight into the next usable day. Bulk picks
    // and completed trips stay in Ideas until the traveller chooses a day.
    if(source && trip && chosen.length===1 && complete){
      const today=localDate(trip.timezone);
      if(!trip.startDate || (trip.endDate??trip.startDate)>=today){
        proposal[chosen[0].id]=trip.startDate && trip.startDate<today
          ? 1+(Date.parse(today)-Date.parse(trip.startDate))/86400000 : 1;
      }
    }
    setMergeDays(proposal);
  }
  const removed=selection.filter(id=>!chosen.some(item=>item.id===id));
  const [showPast,setShowPast]=useState(false);
  const [planning, setPlanning] = useState(draft?.planning ?? Boolean(source || plan || previewPair));
  const suggested=source?.sequence?.kind==='itinerary'?source.sequence.stops:undefined;
  const [duration, setDuration] = useState(draft?.duration??suggested?.at(-1)?.day);
  const [moves, setMoves] = useState<Record<string, number>>(()=>draft?.moves ?? Object.fromEntries((suggested??[]).map(row=>[row.placeId,row.day!])));
  const [timezone, setTimezone] = useState(draft?.timezone ?? (firstStop as Partial<CatalogPlace>|undefined)?.timezone ?? 'Asia/Ho_Chi_Minh');
  const [transfers,setTransfers]=useState<Record<string,Transfer>>(draft?.transfers??{});
  const [savedClocks,setSavedClocks]=useState<Record<number,DayClock>>(draft?.savedClocks??{});
  const [mergeDays, setMergeDays] = useState<Record<string, number>>(draft?.mergeDays ?? {});
  // Resolve the source and permissions first. Only a draft edited in this
  // tab is saved. Never store the original post, photos or author.
  const latest = useRef<TripDraft | null>(null);
  const finished = useRef(false);
  function forget() {
    finished.current = true;
    drafts.delete(key);
    if(source&&useWorkspace.getState().actor===actor)forgetPlan(actor,source.id);
  }
  useLayoutEffect(() => {
    latest.current = {selection, privateReasons, choice, includeFirst, asIdea, inviteAfter, roundAfter, undated, title, destination, start, end,
      planning, duration, moves, timezone, mergeDays,agenda,transfers,savedClocks};
    if(!source||!actor||finished.current||pending||useWorkspace.getState().actor!==actor)return;
    const fingerprint=JSON.stringify(latest.current);
    const changed=previousDraft.current!==undefined&&previousDraft.current!==fingerprint;
    previousDraft.current=fingerprint;
    if(changed)markDraft(savePlan(actor,source.id,version,latest.current)?'saved':'unavailable');
  },[selection, privateReasons, choice, includeFirst, asIdea, inviteAfter, roundAfter, undated, title, destination,
    start, end, planning, duration, moves, timezone, mergeDays, agenda, transfers, savedClocks, source, actor, pending, version]);
  useLayoutEffect(() => () => {
    const current = useWorkspace.getState();
    if (source || finished.current || !latest.current || current.tripDrafts !== drafts || current.creatingTrip) return;
    drafts.delete(key);
    drafts.set(key, latest.current);
    keepIntent(latest.current);
    if (drafts.size > 24) drafts.delete(drafts.keys().next().value!);
  }, [drafts, key, keepIntent,source]);
  const autoDays = suggestedDays(chosen);
  const span = undated ? duration ?? autoDays : Math.min(length, maxTripDays);
  const route = savedRoute(chosen, span, moves);
  const emptyDays=source && planning && span>0 && span<=maxTripDays
    ? Array.from({length:span},(_,i)=>i+1).filter(day=>!route.some(s=>s.day===day)) : [];
  const schedule = mode !== 'blank' && !target && planning && span > 0;
  const legs=route.map((stop,i)=>transferFor(route[i-1],stop,transfers));
  const invalidLeg=schedule && legs.some((leg,i)=>leg &&
    transferIssue(leg.value,leg.from.day,route[i].day,undated?null:start,timezone));
  const invalidDay = schedule && route.some(stop => stop.day > span);
  const allowClock=companionEnabled && mode!=='blank' && schedule && !undated && !!start && !invalidDay && !legs.some(Boolean);
  const offerClock=selectedRoute && !planning && !undated && !!start && span===1 &&
    route.length>0 && route.every(stop=>stop.day===1) && !legs.some(Boolean);
  const focusTimes=useRef(false);
  const draftRoute=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    if(!focusTimes.current)return;
    focusTimes.current=false;
    const hours=draftRoute.current?.querySelector<HTMLElement>('.tm-saved-hours');
    if(!hours)return;
    hours.focus({preventScroll:true});
    const bounds=hours.getBoundingClientRect();
    if(bounds.bottom>window.innerHeight-96 || bounds.top<80)
      hours.scrollIntoView({block:'center',behavior:'instant'});
  },[planning]);
  const timings=new Map<string,SavedTiming>();
  const badClocks=new Set<number>();
  if(allowClock)for(const day of new Set(route.map(stop=>stop.day))){
    if(!day || !savedClocks[day])continue;
    const rows=route.filter(stop=>stop.day===day);
    const slots=daySlots(savedClocks[day],rows.length,shiftDate(start,day-1),timezone);
    if(!slots)badClocks.add(day);
    else rows.forEach(({place},index)=>timings.set(place.id,slots[index]));
  }
  const dayLabel = (day: number) => day === 0 ? t('Ý tưởng') : t('Ngày') + ' ' + day;
  const dateLabel = (day: number) => !day || undated ? '' :
    shiftDate(start, day - 1).slice(5,10).split('-').reverse().join('/');
  const suggestion = [...new Set(chosen.map(place => place.destination))].join(' – ').slice(0, 120);
  const city = destination ?? (mode !== 'blank' ? suggestion : initialDestination);
  const transfersSet=legs.some(Boolean) && !invalidLeg && legs.every(leg=>!leg || leg.value.mode!=='unknown') &&
    route.some(stop=>stop.day===1 && sameDestination(city,stop.place.destination));
  const mismatch=schedule && !transfersSet && routeConflict(city,span,route,places.data?.items??[],undated?'':start);
  const [travelPlan,confirmTravel]=useState<string>();
  const cityPending=!!mismatch && mismatch.key!==travelPlan;
  // An agreement is only valid while this exact conflict stays displayed.
  if(travelPlan!==undefined && (!mismatch || travelPlan!==mismatch.key))confirmTravel(undefined);
  // Use only an exact catalog match. Free text remains in the form.
  const artwork = useCatalog<CatalogPlace>(mode === 'blank');
  const ideas = [...new Set(artwork.data?.items.map(place=>place.destination))].slice(0,5);
  const cover = artwork.data?.items.find(item => item.destination === city.trim() && item.photo)?.photo;
  const sample=mode==='blank' && !firstStop && !source && !state?.manualStart ? dayPlan(params.get('sample'),state?.dayPicks)??sampleByKey(params.get('sample')):undefined;
  const [useSample,applySample]=useState(true);
  const selectedSample=sample && useSample && city.trim()===sample.city && !undated?sample:undefined;
  const sampleDays=selectedSample?.stops.at(-1)?.[0]??0;
  const tooShort=!!selectedSample && !!start && (length||1)<sampleDays;
  const activeAgenda=agendaDemo && weekend?agenda:undefined;
  const groupChoice=roundAfter && mode==='blank' && undated && city===t('Chưa chốt điểm đến') && !inviteAfter;
  const consistent=!!weekend && includeFirst && city===weekend.place.destination && start===weekend.query.start && end===weekend.query.end && !undated;
  const agendaProblem=activeAgenda && weekend?validateAgenda(activeAgenda,weekend,timezone,consistent,language):undefined;
  const complete = chosen.length === selection.length && chosen.length > 0 && (!addingExtra || chosen.length===2);
  // Put the nearest matching trip within one actual tap. Keep the full
  // picker for other trips, including those with similar names or dates.
  const directTrips = source && complete && chosen.length===1 && !target
    ? labels.filter(({item,group})=>group<=1 && sameDestination(item.trip.destination,chosen[0].destination)).slice(0,2)
    : [];
  // A trip started with selected stops should open on the selection, even
  // when the library contains dozens of other places.
  const singleSavedStop = fromSavedSelection && complete && chosen.length===1 ? chosen[0] : undefined;
  const write = useMutation(async ({form, createdAt}: {form: FormData; createdAt: number}) => {
    if(badClocks.size)throw new Error(language==='en'?'Check the times for each day.':'Kiểm tra giờ trong ngày.');
    if (mode !== 'blank' && (!complete || invalidDay)) throw new Error('Chọn lại các địa điểm còn trong Đã lưu.');
    if(activeAgenda && weekend){
      const error=validateAgenda(activeAgenda,weekend,timezone,consistent,language);
      if(error)throw new Error(t(error));
    }
    const parsed = tripCreate.safeParse({
      ...(budgetChoice && initialBudget && {initialBudgetVnd:initialBudget}),
      agenda:selectedSample?selectedSample.stops.map(([day,time,minutes,title,placeId],i)=>({day,time,minutes,...(i?{title,placeId}:{})})):activeAgenda?.slots,
      title: title?.trim() || city.trim(), destination: form.get('destination'), timezone: form.get('timezone'),
      startDate: undated ? null : form.get('startDate') || null, endDate: undated ? null : form.get('endDate') || form.get('startDate'),
      placeOrigin: includeFirst && mode==='blank' && firstStop ? state?.placeOrigin : undefined,
      secondEditorial:includeFirst && mode==='blank' && firstStop===manual?pair:undefined,
      firstEditorial:includeFirst && mode==='blank'?firstStop?.editorial:undefined,
      firstIdea:includeFirst && mode==='blank' && firstStop && asIdea && !weekend?true:undefined,
      firstPlaceId: selectedSample?.pin ?? (includeFirst && mode === 'blank' ? firstStop?.id : undefined),
      firstCoordinates: includeFirst && mode === 'blank' && !firstStop?.id ? firstStop?.manualPoint : undefined,
      firstLocation: selectedSample ? (selectedSample.pin?undefined:selectedSample.stops[0][3]) : includeFirst && mode === 'blank' && !firstStop?.id ? firstStop?.name : undefined,
      savedPlaceIds: mode !== 'saved' ? [] : schedule ? route.map(stop => stop.place.id) : selection,
      postPlaces: source ? { postId: source.id, ...notesFor(selection,privateReasons), ...(addingExtra && {addedPlaceId:extra}), placeIds: schedule ? route.map(stop => stop.place.id) : selection } : undefined,
      savedSchedule: schedule && route.some(stop => stop.day) ? route.flatMap((stop,i) => stop.day ? [{placeId:stop.place.id,day:stop.day,transfer:legs[i]?.value,
        ...(timings.has(stop.place.id) && {timing:timings.get(stop.place.id)})}] : []) : undefined,
      operationId: operationKey(),
    });
    if (!parsed.success) throw new Error('Kiểm tra lại tên chuyến, điểm đến và ngày đi.');
    drafts.delete(key);
    try {
      const request={createdAt, body: parsed.data, ...(groupChoice && {roundAfter:true as const}), ...(inviteAfter && mode === 'blank' && {inviteAfter:true as const})};
      qa.begin();
      qa.keep(request);
      const result = await createOnce(request);
      if (result) forget();
      return result;
    } catch (error) {
      if (mode==='saved' && error instanceof TripMateError && error.code==='saved-place-unavailable') saved.refresh();
      if (source && error instanceof TripMateError && [401,403,404,410].includes(error.status)) forget();
      throw error;
    }
  }, mode==='saved' ? selection : undefined);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (target || tooLong || invalidLeg || cityPending) return;
    const form = event.currentTarget;
    const result = await write.run({form: new FormData(form), createdAt: Date.now()});
    if (result && form.isConnected) {
      openCreated(result);
      if (mode === 'saved' && !plan) update('savedSelection', []);
      if (inviteAfter && mode === 'blank') {
        navigate('/trips/' + result.id + '/members', {replace:!!origin,state:{inviteHandle:'',tripOrigin:origin?.origin}});
        return;
      }
      navigate(`/trips/${result.id}/planner` + (groupChoice?'?round=1':(mode==='blank'?includeFirst && firstStop && asIdea && !weekend:!schedule || !route.some(stop=>stop.day))?'?ideas=1':''), {replace: !!source || !!origin, state: origin ? { tripOrigin: origin.origin } : undefined});
    }
  }
  if (pending && !write.pending) return <ResumeCreation request={pending} />;
  if (source && write.error instanceof TripMateError && [401,403,404,410].includes(write.error.status)) {
    return <section className="tm-screen tm-screen-body tm-stack">
      <Message error={write.error} /><Link className="tm-inline-action" to="/community">{t("Cộng đồng")}</Link>
    </section>;
  }
  const departure = <>
          {budgetChoice && <BudgetSuggestion pending={write.pending} selectedBudget={initialBudget} chooseBudget={setInitialBudget}
            zone={timezone} eventualPlace={city} applyPlan={(place,period)=>{
              qa.begin();
              setDestination(place);
              if(period){setUndated(false);setStart(period.start);setEnd(period.end)}
            }}/>}
          <div className={mode === 'blank' ? 'tm-voyage' : undefined}>
            {mode === 'blank' && <div className="tm-voyage-art" aria-hidden="true">
              {cover && <img key={cover} alt="" src={cover} onError={event=>event.currentTarget.hidden=true}/>}
            </div>}
            <label className="tm-writing-title">{mode === 'blank' && <Pencil size={18} aria-hidden/>}{t("Điểm đến")}
              {mode==='saved' ? <textarea rows={2} value={city} onChange={event=>setDestination(event.target.value.replace(/[\n\r]+/g,' '))}
                placeholder={t("Bạn muốn đi đâu?")} name="destination" maxLength={120} spellCheck={false} autoComplete="off" required /> :
              <input value={city} onChange={e => setDestination(e.target.value)} placeholder={t("Bạn muốn đi đâu?")} name="destination" maxLength={120} spellCheck={false} autoComplete="off" required />}
            </label>
          </div>
          {mode === 'blank' && params.get('manual') === '1' && city === initialDestination && !firstStop &&
            <p className="tm-manual-hint">{t("Điểm tự nhập · Chưa có tọa độ để chỉ đường.")}</p>}
          {mode==='blank' && !city.trim() && !firstStop && ideas.length>0 &&
            <div className="tm-city-ideas" role="group" aria-label={t('Gợi ý điểm đến')}>
              {ideas.map(name=><button key={name} type="button" onClick={()=>setDestination(name)}>{name}</button>)}
            </div>}
          {mode==='blank' && !city.trim() && !firstStop && <button type="button" className="tm-text-button"
            onClick={()=>{setRoundAfter(true);setDestination(t('Chưa chốt điểm đến'));setUndated(true);if(!title?.trim())setTitle(t('Chuyến đi cùng nhóm'));}}>
            {t('Để nhóm chọn nơi và ngày sau')}</button>}
          <DestinationMatches query={destination ?? ''} pick={setDestination} worldPick={place=>{
            setDestination(place.name);
            if(place.timezone)setTimezone(place.timezone);
          }}/>
          {state?.manualStart && !manual && mode === 'blank' && <small role="status" className="tm-muted">
            {t('Địa chỉ tự nhập không còn trong phiên này. Hãy chọn lại nếu muốn thêm điểm đầu tiên.')}
          </small>}
          {state?.weekend && !weekend && <p role="status">{t('Phương án đã hết phiên.')} <Link to="/trips/new?from=weekend">{t('Chọn lại')}</Link></p>}
          {weekend && <div className="tm-week-draft">
            <strong>{t('Dự tính riêng')} · {weekend.query.people} {t('người')} · {t(weekend.query.mode)}</strong>
            {consistent
              ? <WeekendCost draft={weekend}/> : <p>{t('Lịch đã đổi. Quay lại gợi ý để tính lại.')}</p>}
            <small>{t('Chỉ tạo chuyến khi bạn xác nhận. Dự tính này không ghi vào sổ nhóm.')}</small>
            {agendaDemo && (consistent || activeAgenda) && <ManualAgenda draft={weekend} plan={activeAgenda} change={setAgenda} problem={agendaProblem} language={language}/>}
          </div>}
          {firstStop && mode === 'blank' && <p className={includeFirst ? 'tm-first-place' : 'tm-removed-place'}>
            {includeFirst && firstStop.photo && <img src={firstStop.photo} alt=""/>}
            <span aria-live="polite">{includeFirst ? <>
              {asIdea?t("Ý tưởng chưa xếp lịch"):pair?t("Ngày")+" 1":t("Điểm đầu tiên")+" · "+t("Ngày")+" 1"}<strong>{firstStop.name}</strong>
              {pair && <strong>{pair.title}</strong>}
              {!firstStop.id && <small>{firstStop.manualPoint?.join(', ') ?? t(firstStop.editorial?'Gợi ý biên tập · Chưa xác minh vị trí.':'Điểm tự nhập · Chưa có tọa độ để chỉ đường.')}</small>}
            </> : t(pair?"Đã bỏ cả hai quán":"Đã bỏ điểm đầu tiên")}</span>
            <button type="button" className="tm-text-button" disabled={write.pending} onClick={()=>setIncludeFirst(!includeFirst)}>
              {includeFirst ? t(pair?"Bỏ cả hai":"Bỏ điểm") : t("Hoàn tác")}
            </button>
          </p>}
          {firstStop && includeFirst && mode==='blank' && !weekend && <label className="tm-check-row">
            <input type="checkbox" checked={asIdea} onChange={e=>keepIdea(e.target.checked)}/>
            {t('Giữ trong Ý tưởng để xếp lịch sau')}
          </label>}
          {sample && <section className="tm-sample-create">
            <label className="tm-check-row"><input type="checkbox" checked={!!selectedSample} disabled={undated || city.trim()!==sample.city} onChange={e=>applySample(e.target.checked)}/>
              {t('Dùng lịch mẫu')} · {t(sample.name)}</label>
            {selectedSample?<><SampleTimeline sample={sample} creating/><small>{t(sample.stops.some(s=>!s[4])?'Các điểm chưa có ghim cần chọn vị trí trước khi dẫn đường.':'Mỗi điểm đã có ghim. Kiểm tra đường đi trước khi khởi hành.')}</small></>:
              <small>{t('Lịch mẫu chỉ áp dụng khi có ngày và đúng điểm đến.')}</small>}
          </section>}
          {tooShort && <small role="alert">{t('Chọn đủ số ngày cho lịch mẫu')} · {sampleDays} {t('ngày')}</small>}
          <DepartureDates timezone={timezone} start={start} end={end} flexible={undated} setFlexible={setUndated} dateToggle={savedPreview}
            change={range=>{
              const first=range.start && Date.parse(range.start);
              const auto=sampleDays>1 && typeof first==='number' && Number.isFinite(first) && range.start!==start &&
                (!range.end || range.end===range.start || range.end===end);
              setStart(range.start);setEnd(auto?shiftDate(range.start, sampleDays-1):range.end);
            }} />
          {tooLong && <small role="alert">{t("Chọn tối đa 366 ngày cho một chuyến.")}</small>}
          <DateClash result={dates} />
  </>;
  return <section className="tm-screen" data-from-post={!!source}>
    <header className="tm-page-header tm-writing-header">{state?.quickCreate && window.history.state?.idx>0 ? <button type="button" className="tm-icon-button" aria-label={t("Quay lại")} onClick={()=>returnFromCreate(()=>navigate(-1))}><ArrowLeft size={20}/></button> : weekend ? <button type="button" className="tm-icon-button" aria-label={t("Quay lại gợi ý")} onClick={()=>navigate(-1)}><ArrowLeft size={20}/></button> : origin
      ? <button type="button" className="tm-icon-button" aria-label={origin.label} title={origin.label} onClick={() => navigate(-1)}><ArrowLeft size={20}/></button>
      : mode==='saved' && state?.savedOrigin && window.history.state?.idx>0
      ? <button type="button" className="tm-icon-button" aria-label={t("Đã lưu")} onClick={() => navigate(-1)}><ArrowLeft size={20}/></button>
      : source
      ? <button type="button" className="tm-icon-button" aria-label={t("Về bài viết")} onClick={() => navigate(-1)}><ArrowLeft size={20}/></button>
      : <Link to={state?.fromExplore ? '/explore' : fromToday ? '/today' : '/trips'} state={fromToday ? {todayTrip:fromToday} : undefined} aria-label={state?.fromExplore ? t("Quay lại Khám phá") : fromToday ? t("Về Hôm nay") : t("Về Chuyến đi")}><ArrowLeft size={20}/></Link>}<h1>{source ? t("Lên lịch từ bài viết") : fromToday ? t("Thêm từ Đã lưu") : plan && !target ? t("Lịch nháp từ Đã lưu") : t("Tạo chuyến đi")}</h1></header>
    <div className="tm-screen-body tm-explore tm-stack tm-trip-create" data-mode={mode} data-saved-preview={savedPreview || undefined}>
      {plan && !target && !savedPreview && <div className="tm-saved-draft-intro">
        <small>{t('Bạn có thể đổi ngày hoặc giữ từng điểm làm ý tưởng. Chuyến đi chỉ được tạo khi bạn xác nhận.')}</small>
      </div>}
      {mode==='saved' && state?.savedPlan && !plan && !draft && <p role="status">{t('Phương án đã hết phiên.')}</p>}
      {source ? <>
        <Message error={places.error} loading={places.loading} retry={places.refresh} />
        {places.data && <div className="tm-route-intro">
          <div aria-hidden="true">{chosen.slice(0,3).map(place => <img key={place.id} src={place.photo} alt=""/>)}</div>
          <p><strong>{city}</strong>{t("Gợi ý từ")} <Link to={'/u/'+source.author.handle}>@{source.author.handle}</Link>
            <small>{t("Chỉ sao chép địa điểm, không kèm bài hay ảnh.")}</small>
          </p>
        </div>}
        {draftState!=='empty' && <div className="tm-plan-status">
          <small role="status">{draftState==='saved'?t('Đã lưu nháp trong thẻ này'):t('Không thể lưu nháp. Tải lại sẽ mất thay đổi.')}</small>
          <button className="tm-text-button" disabled={write.pending} onClick={()=>askDiscard(true)}>{t('Bỏ nháp')}</button>
        </div>}
        {confirmDiscard && <Modal sheet title={t('Bỏ lịch nháp?')} close={()=>askDiscard(false)}>
          <p>{t('Các ngày và ghi chú bạn vừa xếp sẽ bị xóa.')}</p>
          <div className="tm-actions">
            <button className="tm-button" onClick={()=>askDiscard(false)}>{t('Giữ lại')}</button>
            <button className="tm-danger-action" onClick={()=>{forget();navigate(-1)}}>{t('Bỏ bản nháp')}</button>
          </div>
        </Modal>}
      </> : fromToday ? null : <div className="tm-create-modes" role="group" aria-label={t("Cách tạo chuyến đi")}>
        <button type="button" aria-pressed={mode === 'blank'} onClick={() => setParams({}, {state, replace: !!origin})}><Plus size={21} />{t("Tự lên lịch")}</button>
        <button type="button" aria-pressed={mode === 'saved'} onClick={() => setParams({ from: 'saved' }, {state, replace: !!origin})}><Bookmark size={21} />{t("Từ Đã lưu")}</button>
        <Link to="/explore" onClick={() => {
          const state = useWorkspace.getState(); state.update('explore', { ...state.explore, filter: 'Cẩm nang', interest:'', guideBudget:0 });
        }}><NotebookPen size={21} />{t("Từ cẩm nang")}</Link>
      </div>}
      <form className="tm-form tm-departure" onBlurCapture={qa.blur} onChange={event=>{
        if(!target && !(event.target as Element).closest('.tm-companion-budget,.tm-route-target'))qa.change(event);
      }} onInvalidCapture={event => { const section = (event.target as HTMLElement).closest('details'); if (section) section.open = true; }} onSubmit={submit}>
        {source && places.data && <details className="tm-journey-settings" open={!complete || undefined}>
          <summary>{t("Chọn điểm dừng")} · {chosen.length}/{available.length}</summary>
          <PlacePicker choices={available} selected={selection} change={ids=>setSelection(ids.filter(id=>id!==extra || ids.length===2))}/>
          {selection.length > chosen.length && <button type="button" className="tm-inline-action"
            onClick={() => setSelection(chosen.map(place => place.id))}>{t("Bỏ điểm không còn khả dụng")}</button>}
        </details>}
        {mode === 'saved' && <>
          <Message error={saved.error ?? places.error} loading={saved.loading || places.loading} retry={() => { saved.refresh(); places.refresh(); }}/>
          {available.length > 0 && (plan || fromSavedSelection ? <details className="tm-journey-settings tm-stop-picker">
            <summary>
              {singleSavedStop ? <>
                <img width={46} height={46} src={singleSavedStop.photo} alt=""/>
                <span><small>{t("Điểm đã chọn")}</small>{singleSavedStop.name}</span>
              </> : selectedRoute && complete && chosen.length>1 ?
                <span><small>{t("Chọn điểm dừng")} · {chosen.length}</small>
                  <span className="tm-chosen-names">{chosen.map(p=>p.name).join(' → ')}</span>
                </span> : <span>{t("Chọn điểm dừng")} · {chosen.length}</span>}
              <ChevronDown size={17} aria-hidden="true"/>
            </summary>
            <PlacePicker choices={available} selected={selection} change={setSelection} max={20} />
          </details> : <PlacePicker choices={available} selected={selection} change={setSelection} max={20} />)}
          {complete && chosen.length > 1 && <details className="tm-journey-settings tm-picked-order" open={!savedPreview && chosen.length<=3}>
            <summary>{savedPreview ? <><span>{t("Đổi thứ tự")}</span><ChevronDown size={17} aria-hidden/></>
              : <>{t("Thứ tự")} · {chosen.length} {t("địa điểm")}</>}</summary>
            {schedule && (!savedPreview || new Set(chosen.map(place=>place.destination)).size>1) && <small className="tm-muted">{language==='en'?'The suggested schedule groups stops by city. Check the final order below.':'Lịch gợi ý gom điểm theo thành phố. Xem thứ tự theo ngày ở dưới.'}</small>}
            {chosen.map((place,index)=><label key={place.id}>
              <span>{place.name}</span>
              <select value={index+1} disabled={write.pending} aria-label={t("Đổi thứ tự")+' · '+place.name}
                onChange={event=>setSelection(reorderSelection(selection,index,Number(event.target.value)-1))}>
                {chosen.map((_,i)=><option value={i+1} key={i}>{i+1}</option>)}
              </select>
            </label>)}
          </details>}
          {complete && !target && !span && <p className="tm-muted">{chosen.length} {t("địa điểm sẽ vào mục Ý tưởng để bạn xếp lịch sau.")}</p>}
          {saved.data && places.data && removed.length>0 && <section className="tm-stack" role="status">
            <strong>{t('Không còn trong Đã lưu')} · {removed.length}</strong>
            {removed.map(id=><span key={id}>{places.data?.items.find(place=>place.id===id)?.name ?? t('Địa điểm không còn khả dụng')}</span>)}
            <small>{t('Chưa thêm điểm nào vào chuyến. Những ngày đã chọn cho các điểm khác vẫn được giữ.')}</small>
            <button type="button" className="tm-inline-action" onClick={() => setSelection(chosen.map(place => place.id))}>{t("Bỏ các điểm không còn trong Đã lưu")}</button>
          </section>}
          {saved.data && places.data && !available.length && !removed.length && <Empty>{t("Chưa có địa điểm đã lưu.")} <Link to="/saved">{t("Mở Đã lưu")}</Link></Empty>}
        </>}
        {mode !== 'blank' && !addingExtra && !fromToday && ((!source && (!savedPreview || target)) || existing.error || existing.cursor || existing.items.some(entry => entry.available &&
          entry.trip.state === 'OPEN' && ['OWNER','EDITOR'].includes(entry.role))) && <>
          {!!directTrips.length && <div className="tm-direct-trips">{directTrips.map(directTrip=><button key={directTrip.item.id} className="tm-direct-trip" type="button" disabled={write.pending}
            onClick={event=>{
              chooseTarget(directTrip.item.id);
              if(event.detail===0)targetPicker.current?.focus({preventScroll:true});
            }}>
            <CalendarDays size={20} aria-hidden/>
            <span><small>{t(tripGroups[directTrip.group])} · {datesForTarget(directTrip.item.trip.startDate,directTrip.item.trip.endDate)}</small>
              <strong>{directTrip.item.trip.title}</strong>
            </span>
            <ChevronRight size={17} aria-hidden/>
          </button>)}</div>}
          {compared && complete && <button type="button" className="tm-inline-action tm-compared-target" disabled={write.pending}
            onClick={()=>chooseTarget(compared.item.id)}>
            <CalendarDays size={20} aria-hidden/>
            <span><small>{language==='en'?'Continue with compared trip':'Tiếp tục với chuyến vừa đối chiếu'}</small>
              <strong>{compared.item.trip.title} · {datesForTarget(compared.item.trip.startDate,compared.item.trip.endDate)}</strong>
            </span><ChevronRight size={16} aria-hidden/>
          </button>}
          <label className="tm-route-target" data-picked={!!source && !!selectedTrip || undefined}><span>{t("Thêm địa điểm vào")}</span>
            {source && selectedTrip && <strong aria-hidden>{selectedTrip.item.trip.title}</strong>}
            <select ref={targetPicker} value={target} onChange={event=>chooseTarget(event.currentTarget.value)}>
              <option value="">{t("Chuyến đi mới")}</option>
              {target && !existing.items.some(entry=>entry.available && entry.id===target && entry.trip.state==='OPEN' && ['OWNER','EDITOR'].includes(entry.role)) &&
                <option value={target} disabled>{existing.loading ? t("Đang tải chuyến đi…") : t("Chọn lại chuyến đi")}</option>}
              {tripGroups.map((group,i)=>{
                const rows=labels.filter(row=>row.group===i && (i!==4 || showPast || row.item.id===target));
                return !!rows.length && <optgroup label={t(group)} key={group}>
                  {rows.map(({item,label})=><option key={item.id} value={item.id}>{label} · {t('Chỉnh lịch')}</option>)}
                </optgroup>
              })}
            </select>
            <ChevronDown size={16} aria-hidden="true"/>
          </label>
          {selectedTrip && <div className="tm-merge-target">
            {!source && <strong>{selectedTrip.item.trip.title}</strong>}
            <small>{selectedTrip.item.trip.destination} · {datesForTarget(selectedTrip.item.trip.startDate,selectedTrip.item.trip.endDate)}</small>
            <small>{t(tripGroups[selectedTrip.group])} · {t(selectedTrip.item.role==='OWNER'?'Trưởng chuyến':'Biên tập viên')}</small>
            {chosen.some(place=>place.destination && selectedTrip.item.trip.destination && !sameDestination(selectedTrip.item.trip.destination,place.destination)) &&
              <small>{t('Có điểm khác khu vực chuyến đi. Bạn vẫn có thể thêm nếu đi nhiều nơi.')}</small>}
          </div>}
          {labels.some(row=>row.group===4) && <button type="button" className="tm-inline-action" aria-expanded={showPast}
            onClick={()=>setShowPast(!showPast)}>{t(showPast?'Thu gọn chuyến đã kết thúc':'Xem chuyến đã kết thúc')}</button>}
          <Message error={existing.error ?? existing.more.error} loading={existing.loading} retry={existing.refresh}/>
          {existing.cursor && <button type="button" className="tm-inline-action" disabled={existing.more.pending}
            onClick={()=>void existing.more.run(undefined)}>{t('Tải thêm chuyến đi')}</button>}</>}
        {(mode === 'blank' || !target) && <>
          {source ? <details className="tm-journey-settings">
            <summary>{undated ? t("Chọn ngày đi") : start + ' – ' + end} · {t("Điểm đến")}</summary>
            {departure}
          </details> : departure}
          {mode !== 'blank' && complete && span > 0 && <section ref={draftRoute} className="tm-route-draft">
            {!source && <div className="tm-route-modes" data-direct={selectedRoute || undefined}>
              <button type="button" aria-pressed={!planning} onClick={() => setPlanning(false)}>{t("Giữ làm ý tưởng")}</button>
              <button type="button" aria-pressed={planning} onClick={() => setPlanning(true)}>{t("Xếp thử theo ngày")}</button>
              {offerClock && <button type="button" className="tm-set-times" onClick={()=>{
                focusTimes.current=true;
                setPlanning(true);
                setSavedClocks(current=>current[1]?current:{...current,1:{...firstClock}});
              }}><Clock3 size={16} aria-hidden/>{language==='en'?'Set times':'Đặt giờ'}</button>}
            </div>}
            {!planning && !offerClock && <p className="tm-muted">{chosen.length} {t("địa điểm sẽ vào mục Ý tưởng để bạn xếp lịch sau.")}</p>}
            {schedule && <>

              {undated && <label className="tm-route-length">{t("Số ngày dự kiến")}<select value={span} onChange={e => setDuration(Number(e.target.value))}>
                {Array.from({length: Math.max(30,span)}, (_,i) => <option key={i} value={i+1}>{i+1}</option>)}
              </select></label>}
              {mismatch && <section className="tm-city-review" aria-label={language==='en'?'Check destination':'Kiểm tra điểm đến'}>
                <strong>{language==='en'?'One day in ':'Một ngày ở '}{mismatch.city}</strong>
                <p role="status">{mismatch.stops.map(p=>p.name+' · '+p.destination).join(', ')}
                  {language==='en'?' — Allow for travel between cities.':' · Bạn cần tính thêm thời gian di chuyển giữa các nơi.'}</p>
                <div>
                  {mismatch.suggestion && <button type="button" onClick={()=>setDestination(mismatch.suggestion)}>
                    {language==='en'?'Change to ':'Đổi thành '}{mismatch.suggestion}
                  </button>}
                  <button type="button" onClick={()=>setMoves(m=>({...m,...Object.fromEntries(mismatch.stops.map(p=>[p.id,0]))}))}>
                    {language==='en'?'Move to ideas':'Đưa vào ý tưởng'}
                  </button>
                </div>
                <label><input type="checkbox" checked={!cityPending}
                  onChange={event=>confirmTravel(event.target.checked?mismatch.key:undefined)}/>
                  {language==='en'?'I’ve planned the transfer':'Tôi đã tính chặng di chuyển'}
                </label>
              </section>}
              {invalidDay && <p role="alert">{t("Chuyến đi đã ngắn hơn. Chọn lại ngày cho các điểm ngoài lịch.")}</p>}
              {emptyDays.length>0 && !invalidDay && <small role="status" className="tm-inline-meta tm-empty-plan-day">
                {emptyDays.length>3 ? (language==='en'?emptyDays.length+' empty days':emptyDays.length+' ngày trống')
                  : (language==='en'?'No stops on day ':'Chưa có điểm vào ngày ')+emptyDays.join(', ')}
              </small>}
              {route.map(({place,day}, index) => {
                const leg=legs[index];
                const timing=timings.get(place.id);
                return <div key={place.id}>
                {leg && <RegionTransfer from={leg.from} to={route[index]} value={leg.value} zone={timezone} start={undated?null:start}
                  change={value=>setTransfers(previous=>({...previous,[leg.key]:value}))}
                  idea={()=>setMoves(previous=>({...previous,[place.id]:0}))}/>}
                {route[index-1]?.day !== day && (allowClock && day>0 ?
                  <SavedDayClock label={dayLabel(day)} date={dateLabel(day)} count={route.filter(stop=>stop.day===day).length}
                    invalid={badClocks.has(day)} value={savedClocks[day]}
                    onChange={value=>setSavedClocks(current=>{
                      const next={...current};
                      if(value)next[day]=value;
                      else delete next[day];
                      return next;
                    })}/> :
                  <h3><span>{dayLabel(day)}</span><time>{dateLabel(day)}</time></h3>)}
                <div className="tm-route-line">
                  <img src={place.photo} alt="" loading="lazy" />
                  <span><strong>{place.name}</strong>{timing?<time className="tm-saved-time" dateTime={timing.time}>{timing.time} – {stopEnd(timing)}</time>:<small>{place.destination}</small>}</span>
                  <span className="tm-route-move">
                    {day > span ? t("Chọn lại") : t("Chuyển")} <ChevronDown size={14} aria-hidden="true"/>
                    <select value={day} aria-label={t("Chuyển ngày") + ' · ' + place.name} aria-invalid={day > span}
                    onChange={e => setMoves({...moves, [place.id]: Number(e.target.value)})}>
                    {day > span && <option value={day} disabled>{t("Chọn lại")}</option>}
                    {Array.from({length: span+1}, (_,i) => <option key={i} value={i}>{i ? t("Ngày") + ' ' + i : t("Ý tưởng")}</option>)}
                    </select>
                  </span>
                </div>
              </div>})}
              {Object.keys(moves).length > 0 && <button type="button" className="tm-inline-action" onClick={() => setMoves({})}>{t("Xếp lại theo gợi ý")}</button>}
            </>}
          </section>}
          {mode === 'blank' && <label className="tm-invite-after">
            <UserRoundPlus size={20}/>
            <span>{t("Mời bạn sau khi tạo")}{inviteAfter && <small>{t('Bạn sẽ chọn người nhận và vai trò ở bước sau.')}</small>}</span>
            <input type="checkbox" role="switch" checked={inviteAfter} disabled={write.pending} onChange={event=>setInviteAfter(event.target.checked)}/>
          </label>}
          <details className="tm-journey-settings tm-voyage-settings">
            <summary><SlidersHorizontal size={19}/><span>{title?.trim() || t("Tên chuyến đi và múi giờ")}</span><ChevronDown size={18}/></summary>
            <label>{t("Tên chuyến đi")}<input value={title ?? city} onChange={e=>setTitle(e.target.value)} placeholder={city || t("Cuối tuần ở Hội An")} name="title" maxLength={120} /></label>
            <label>{t("Múi giờ")}<select name="timezone" value={timezone} onChange={e => setTimezone(e.target.value)}>
            {[...new Set(['Asia/Ho_Chi_Minh',timezone, ...Intl.supportedValuesOf('timeZone')])].map(zone => <option key={zone} value={zone}>{zone === 'Asia/Ho_Chi_Minh' ? t("Việt Nam (GMT+7)") : zone.replaceAll('_',' ')}</option>)}
            </select></label>
          </details>
        </>}
        {source && complete && !target && <PrivateReasons places={chosen} {...reasons} disabled={write.pending}/>}
        {target ? <RouteMerge key={target} reasons={source?reasons:undefined} fromPlan={!!plan} selection={selection} refreshSaved={saved.refresh} days={mergeDays} setDays={setMergeDays} onSaved={forget} target={target} postId={source?.id} places={chosen} complete={complete} showTitle={!!fromToday}/> : <>
          <Message error={write.error} />
          {budgetChoice && initialBudget && <label className="tm-check tm-confirm-budget">
            <input type="checkbox" checked disabled={write.pending} onChange={()=>setInitialBudget(undefined)}/>
            {t('Ngân sách nhóm')} · {money(initialBudget,'VND')}
          </label>}
          <div className="tm-create-footer">
            <button className="tm-button tm-primary tm-create-submit" disabled={write.pending || cityPending || tooShort || tooLong || !!agendaProblem || invalidDay || invalidLeg || badClocks.size>0 || (mode !== 'blank' && !complete)}>
              {write.pending ? t("Đang tạo chuyến…") : inviteAfter && mode === 'blank' ? t("Tạo chuyến và chọn bạn") : t("Tạo chuyến đi")}<ArrowRight size={18}/>
            </button>
          </div>
        </>}
      </form>
    </div>
  </section>;
}

type TripContext = { planUpdating?: boolean; retryPlan?:()=>void; recheck: () => void; expenseTools: HTMLDivElement | null; readerTools: HTMLDivElement | null; data: TripResult; refreshing: boolean; refresh: () => void; share: () => void };
export const useTrip = () => useOutletContext<TripContext>();

// Only flows that pushed from a known screen may return through history.
// A direct planner link or a new tab always has the trips list as fallback.
function useTripOrigin() {
  const { state } = useLocation();
  const t = useTranslate();
  if (!(window.history.state?.idx > 0)) return;
  if (state?.tripOrigin === 'trips') return {origin:'trips',label:t('Quay lại Chuyến đi')};
  if (state?.tripOrigin === 'explore') return {origin:'explore',label:t('Quay lại Khám phá')};
  if (state?.tripOrigin === 'saved') return {origin:'saved',label:t('Quay lại Đã lưu')};
  if (state?.tripOrigin === 'guide') return { origin: 'guide', label: t('Quay lại cẩm nang') };
  if (state?.tripOrigin === 'chat') return { origin: 'chat', label: t('Quay lại tin nhắn') };
  if (state?.tripOrigin === 'place') return { origin: 'place', label: t('Quay lại địa điểm') };
  if (state?.tripOrigin === 'post') return { origin: 'post', label: t('Quay lại bài viết') };
  if (state?.tripOrigin === 'today') return { origin: 'today', label: t('Về Hôm nay') };
}

// Suspend the subtree before a restorable snapshot. Preserve unsent input
// only until a fresh response identifies the role that may see it.
function useTripAccess(current: ReturnType<typeof useResource<TripResult>>, reloadRelated?: () => void, planner=false) {
  const uid = useSession(state => state.user?.uid);
  const id = current.data?.trip.id;
  const role = current.data?.role;
  const [hidden, setHidden] = useState(document.hidden);
  const [checking, setChecking] = useState(false);
  function recheck() {
    setChecking(true);
    current.refresh();
    reloadRelated?.();
  }
  usePageVisibility(value => {
    setHidden(value);
    if (!value) recheck();
  });
  const disconnected=useDisconnected(recheck);
  if (checking && !current.refreshing) setChecking(false);
  const live=companionEnabled && planner && !hidden && !disconnected && !!role && role!=='VIEWER';
  const sync=usePlannerRevision(live,current,recheck);
  // Keep the existing grant-only listener as a fallback if schedule sync fails.
  useTripGrantSignal(hidden || (live && !sync.watchError) ? undefined : id, role, uid, recheck);
  useGuideRecheck(!hidden && !disconnected && !!current.data?.trip.source, recheck);
  return { disconnected, mode: hidden || checking || disconnected ? 'hidden' : 'visible', recheck, sync } as const;
}

function TripOffline() {
  const t = useTranslate();
  return <section className="tm-offline" role="status">
    <WifiOff aria-hidden="true" size={26}/>
    <h2>{t("Mất kết nối")}</h2>
    <p>{t("Khi có mạng, TripMate sẽ kiểm tra lại quyền và tải chuyến đi.")}</p>
    {companionEnabled && <MobileTripHelp/>}
    {roadEnabled && <a className="tm-inline-action" href={roadPath}>{t("Mở bản đã tải")}</a>}
  </section>;
}

export function TripWorkspace() {
  const clock = useTripClock();
  const navigate = useNavigate();
  const origin = useTripOrigin();
  const t = useTranslate();
  const { tripId } = useParams();
  // A shared trip occupies one history entry across its tabs.
  const tabNavigation = { replace: true, state: origin ? { tripOrigin: origin.origin } : undefined };
  const [readerTools, setReaderTools] = useState<HTMLDivElement | null>(null);
  const [expenseTools, setExpenseTools] = useState<HTMLDivElement | null>(null);
  const { pathname } = useLocation();
  const tripTabs = useRef<HTMLElement>(null);
  const readerRoute = pathname.endsWith('/planner');

  const current = useResource<TripResult>(`/v1/trips/${tripId}`, loadPlan, true);
  const access = useTripAccess(current,undefined,readerRoute);
  const en=useLanguage(state=>state.language==='en');
  const [share, setShare] = useState<'dm' | 'guide' | null>(null);
  // Deliberately drop an old result when a fresh response denies access.
  const retired = current.error instanceof TripMateError && [403, 404, 410].includes(current.error.status);
  const data = retired ? undefined : current.data;
  useSelectionSlide(tripTabs, data ? pathname : undefined);
  useLayoutEffect(() => {
    if (tripId && (retired || (data && data.role !== 'OWNER'))) useWorkspace.getState().setPublication(tripId,null);
    if (tripId && (retired || (data && (data.role==='VIEWER' || data.trip.state!=='OPEN'))))dropPrivateDraft(tripId);
    if (tripId && (retired || (data && (data.trip.state !== 'OPEN' || !['OWNER', 'EDITOR'].includes(data.role))))) {
      useWorkspace.getState().setPlanner(tripId, null);
    }
  }, [tripId, retired, data]);
  const expenseRoute = pathname.endsWith('/expenses') && data?.trip.state === 'OPEN';
  return <>{access.disconnected && <TripOffline/>}<Activity mode={access.mode}><section className="tm-screen tm-trip-workspace" data-role={data?.role} data-trip-phase={data && phase(data.trip,clock)} data-reader={data?.role === 'VIEWER'}
    data-wallet-slot={data?.trip.state==='OPEN' && data.role!=='VIEWER'}>
    <header className="tm-page-header tm-trip-header">
      <div className="tm-trip-title">
        {origin ? <button type="button" className="tm-icon-button" aria-label={origin.label} title={origin.label} onClick={() => navigate(-1)}><ArrowLeft size={19} /></button>
          : <Link className="tm-icon-button" replace to="/trips" aria-label={t("Quay lại Chuyến đi")}><ArrowLeft size={19} /></Link>}
        <div><h1>{data?.trip.title ?? t("Chuyến đi")}</h1>
          {data && <p className="tm-trip-context">
            <span className="tm-trip-badge">{data.role === 'VIEWER' ? t("Chỉ xem (Viewer)") : t(roleLabels[data.role])}</span>
            <span className="tm-trip-phase">{t(phaseLabels[phase(data.trip, clock)])}</span>
            {!data.trip.title.toLocaleLowerCase().includes(data.trip.destination.toLocaleLowerCase()) &&
              <span className="tm-trip-city">{data.trip.destination}</span>}
          </p>}
        </div>
        {companionEnabled && <MobileTripHelp/>}
      </div>
      {data && <>
        {data.role === 'VIEWER' && readerRoute ? <div className="tm-reader-tools tm-actions" ref={setReaderTools} /> :
        <div className="tm-segments tm-trip-tabs">
          <nav ref={tripTabs} aria-label={t("Các mục của chuyến đi")} className="tm-page-tabs">
            <NavLink {...tabNavigation} to="planner">{t("Lịch trình")}</NavLink>
            {data.role !== 'VIEWER' && <><NavLink {...tabNavigation} to="expenses">{t("Chi phí")}</NavLink><NavLink {...tabNavigation} to="memories">{t("Kỷ niệm")}</NavLink><NavLink {...tabNavigation} to="members">{t("Thành viên")}</NavLink></>}
          </nav>
        </div>}
        {data.role !== 'VIEWER' && <div className="tm-actions tm-trip-share">
          <button className="tm-button" type="button" onClick={() => setShare('dm')}><Share2 size={17} /><span>{t("Chia sẻ")}</span></button>
          {expenseRoute ? <div ref={setExpenseTools} className="tm-expense-tools" /> :
          data.role === 'OWNER' && <button className={'tm-button tm-trip-publish' + (phase(data.trip, clock) === 'past' ? ' tm-primary' : '')} type="button" onClick={() => setShare('guide')}>
            {t("Xuất bản cẩm nang")}
          </button>}
        </div>}
      </>}
    </header>
    {retired ? <div className="tm-screen-body"><section className="tm-card tm-stack tm-trip-unavailable">
      <span className="tm-access-seal"><LockKeyhole size={32} /></span>
      <h2>{t("Chuyến đi không còn khả dụng")}</h2>
      <p className="tm-muted">{t("Quyền truy cập có thể đã hết hạn hoặc được thu hồi.")}</p>
      <Link className="tm-button" to="/trips"><ArrowLeft size={17} />{t("Quay lại Chuyến đi của tôi")}</Link>
    </section></div>
      : <div className="tm-screen-body tm-trip-content">
        <Message error={current.error} loading={current.loading} retry={current.refresh} />
        {(access.sync.failed || access.sync.watchError) && <p className="tm-muted" role="alert">
          {access.sync.failed?
            (en?'The schedule changed. Check the new version before saving.':'Lịch đã thay đổi. Cần kiểm tra bản mới trước khi lưu.'):
            (en?'Live schedule updates are unavailable.':'Chưa nhận được cập nhật lịch trực tiếp.')}
          <button type="button" className="tm-inline-action" onClick={access.sync.retry}>{t('Thử lại')}</button>
        </p>}
        {data && <Outlet context={{ data, readerTools, expenseTools, recheck: access.recheck,
          planUpdating:access.sync.pending && !access.sync.failed, retryPlan:access.sync.failed?access.sync.retry:undefined,
          refreshing: current.refreshing || access.sync.pending, refresh: current.refresh, share: () => setShare('guide') } satisfies TripContext} />}
      </div>}
    {share && data && data.role !== 'VIEWER' && (share !== 'guide' || data.role === 'OWNER') && <ShareTrip key={data.trip.id + data.role} data={data} initialTab={share} close={() => setShare(null)} />}
  </section></Activity></>;
}

type ReminderChange = Extract<TripMutation, {action:'reminder'}>['change'];

function TodayError({ error, reload }: { error?: Error; reload: () => void }) {
  const t = useTranslate();
  const alert = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const box = alert.current;
    // Disabling the submit button while saving can leave focus on body.
    if (!box || (!document.activeElement?.contains(box) && !box.parentElement?.contains(document.activeElement))) return;
    box.querySelector('button')?.focus({preventScroll:true});
    box.scrollIntoView({block:'center', behavior:'instant'});
  }, [error]);
  if (!(error instanceof TripMateError) || error.status !== 409) return <Message error={error} />;
  return <section ref={alert} role="alert" className="tm-message">
    <p>{error.code==='arrival-changed'?t('Trạng thái đến đã thay đổi.'):error.code==='skip-changed'||error.code==='skip-disabled' ? t(error.message) : t("Lịch trình đã thay đổi")}</p>
    <button type="button" className="tm-button" onClick={reload}>{t("Tải lại lịch trình")}</button>
  </section>;
}

function TripReminders({ plan, personal, refresh, reload }: { plan:TripResult; personal:PersonalTrip; refresh:()=>void; reload:()=>void }) {
  const t = useTranslate();
  const id = plan.trip.id;
  const draft = useWorkspace(state => state.reminderDrafts.get(id));
  const text = draft?.text ?? '';
  function setText(value: string, operationId?: string) {
    const state = useWorkspace.getState();
    const drafts = new Map(state.reminderDrafts);
    if (value) drafts.set(id, {text: value, operationId});
    else drafts.delete(id);
    state.update('reminderDrafts', drafts);
  }
  const items = personal.reminders ?? [];
  const writable = plan.trip.state==='OPEN' && plan.role!=='VIEWER';
  const retry = useRef<{key:string; operationId:string} | null>(null);
  const write = useMutation(async (change:ReminderChange) => {
    const key = JSON.stringify([plan.trip.revision, change]);
    const previous = change.kind === 'add' ? draft?.operationId :
      retry.current?.key === key ? retry.current.operationId : undefined;
    const operationId = previous ?? operationKey();
    retry.current = {key,operationId};
    if (change.kind === 'add') setText(text, operationId);
    return applyTrip(id,{action:'reminder',operationId,baseRevision:plan.trip.revision,change},!!previous);
  }, plan);
  async function save(change:ReminderChange) {
    if (!await write.run(change)) return;
    if (change.kind==='add' && useWorkspace.getState().reminderDrafts.get(id)?.operationId === retry.current?.operationId) setText('');
    retry.current = null;
    refresh();
  }
  if (!writable && !items.length) return null;
  return <section className="tm-reminders" aria-label={t("Việc riêng của tôi")}>
    <h2><LockKeyhole size={16}/>{t("Việc cần nhớ")}</h2>
    {items.map(item=><div key={item.id}>
      <label><input type="checkbox" disabled={!writable || write.pending} checked={item.done}
        onChange={event=>void save({kind:'mark',id:item.id,done:event.target.checked})}/>
        <span>{item.text}</span></label>
      {writable && <button type="button" className="tm-text-button" disabled={write.pending}
        aria-label={t('Xóa')+' '+item.text} onClick={()=>void save({kind:'remove',id:item.id})}>×</button>}
    </div>)}
    {writable && (items.length<60 ? <form onSubmit={event=>{
      event.preventDefault();
      if(text.trim()) void save({kind:'add',text:text.trim()});
    }}>
      <input aria-label={t("Việc cần nhớ")} placeholder={t("Thêm việc riêng cho chuyến đi")} maxLength={160}
        value={text} disabled={write.pending} onChange={event=>setText(event.target.value)}/>
      <button className="tm-text-button" aria-label={t("Thêm việc")} disabled={!text.trim() || write.pending}><Plus size={19}/></button>
    </form> : <small>{t("Đã đủ 60 việc. Xóa việc đã xong để thêm việc mới.")}</small>)}
    <TodayError error={write.error} reload={reload}/>
  </section>;
}

function FirstJourney({ shared, place }: { shared: TripEntry[]; place?: CatalogPlace }) {
  const t = useTranslate();
  const guides = useResource<{ items: z.infer<typeof guideDetail>[] }>(shared.length ? null : '/v1/guides');
  const guide = guides.data?.items[0];
  const [failed, setFailed] = useState('');
  const cover = guide ? guide.cover : place?.photo;
  const photo = cover && cover !== failed ? cover : undefined;
  return <section className="tm-first-journey" data-phase="empty">
    {shared.length ? <div className="tm-stack">
      <h2>{t("Xem lịch trình được chia sẻ")}</h2>
      {shared.map(entry => entry.available && <Link key={entry.id} className="tm-shared-route" to={'/trips/' + entry.id + '/planner'}>
        <LockKeyhole aria-hidden="true" size={17}/><span>{entry.trip.title}</span><ArrowRight aria-hidden="true" size={18}/>
      </Link>)}
      <div className="tm-actions"><Link className="tm-inline-action" to="/trips/new">{t("Tạo chuyến đi")}</Link></div>
    </div> : <>
      <div className="tm-stack">
        <h2>{t("Bạn muốn đi đâu?")}</h2>
        <p className="tm-muted">{t("Lưu vài nơi bạn thích hoặc lên lịch ngay. Khi bắt đầu chuyến đi, bạn sẽ thấy điểm dừng tiếp theo ở đây.")}</p>
        <div className="tm-actions"><Link to="/trips/new" className="tm-button tm-primary">{t("Tạo chuyến đi")}</Link>
          <Link to="/explore" className="tm-inline-action">{t("Khám phá điểm đến")}</Link>
          <Link to="/saved" className="tm-inline-action">{t("Điểm đã lưu")}</Link>
          {weekendDemo && <Link className="tm-inline-action" to="/trips/new?from=weekend">{t("Cuối tuần đi đâu?")}</Link>}</div>
        {guides.error && <p className="tm-muted" role="status">{t("Chưa tải được cẩm nang.")} <button type="button" className="tm-inline-action" onClick={guides.refresh}>{t("Thử lại")}</button></p>}
      </div>
      {guide ? <Link className={photo ? 'tm-today-hero' : 'tm-guide-note'} to={'/guides/' + guide.id} state={{ fromToday: true }}>
        {photo && <img src={photo} onError={() => setFailed(photo)} alt="" />}
        <span className="tm-next-stop">
          <span><MapPin size={16} /> {guide.destination}</span>
          <strong>{guide.title}</strong>
          <span>{t("Đọc cẩm nang")} · @{guide.author.handle} <ArrowRight size={16}/></span>
        </span>
      </Link> : !guides.loading && place && photo && <Link className="tm-today-hero" to={'/places/' + place.id}>
        <img src={photo} onError={() => setFailed(photo)} alt="" />
        <span className="tm-next-stop"><span><MapPin size={16} /> {place.destination}</span>
          <strong>{place.name}</strong></span>
      </Link>}
    </>}
  </section>;
}

export function TodayPage() {
  const t = useTranslate();
  const locale=useLanguage(s=>s.language)==='en'?'en-GB':'vi-VN';
  const navigate = useNavigate();
  const restoring = useWorkspace(s=>s.restoringPosts);
  const location = useLocation();
  const actor = useWorkspace(s=>s.actor);
  const remembered = useWorkspace(s=>s.todayTrip);
  const [picked,setPicked]=useState('');
  const selectedTripId = location.state?.todayTrip ?? remembered;
  const preferred = entityId.safeParse(selectedTripId);
  const clock = useTripClock();
  const base=preferred.success ? '/v1/trips?preferred='+preferred.data : '/v1/trips';
  const temporal=import.meta.env.VITE_TRIPMATE_TODAY_INDEX!=='off';
  const trips = usePaged<TripEntry>(temporal ? base+(preferred.success?'&':'?')+'today='+clock.toISOString().slice(0,10) : base,'loaded-pages');
  const entries = [...new Map(trips.items.map(entry=>[entry.id,entry])).values()];
  const options = entries.filter(entry => entry.available && entry.role !== 'VIEWER');
  // Keep the original trip while the sheet or native camera picker is open.
  const [quickEntry, setQuickEntry] = useState<
    {tripId:string; kind:'expense'; draft:ReturnType<typeof createExpenseDraft>} | {tripId:string; kind:'camera'; stopId?:string; file?:File}
  >();
  const activeTrip = options.find(entry => entry.available && phase(entry.trip, clock) === 'active');
  // Scan only until an active trip is found, or the automatic page budget is exhausted.
  // An explicit preference is authorized in the first response even with a long history.
  const choice=options.find(entry=>entry.id===selectedTripId);
  const haveChoice=!!choice;
  const oldPin=choice?.available && choice.id===remembered && !location.state?.todayTrip &&
    picked!==choice.id && ['past','closed'].includes(phase(choice.trip,clock))?choice:undefined;
  const scanMore = (!haveChoice || !!oldPin) && !activeTrip && !!trips.cursor && trips.depth<2 && !trips.more.error;
  useEffect(()=>{
    if (scanMore && !trips.more.pending && !trips.refreshing) void trips.more.run(undefined);
  },[scanMore,trips.more,trips.refreshing]);
  const upcoming = options.filter(entry => entry.available && phase(entry.trip, clock) === 'upcoming').sort((a, b) => (
    a.available && b.available ? a.trip.startDate!.localeCompare(b.trip.startDate!) : 0
  ))[0];
  const past = options.filter(entry => entry.available && phase(entry.trip, clock) === 'past').sort((a, b) => (
    a.available && b.available ? (b.trip.endDate ?? b.trip.startDate!).localeCompare(a.trip.endDate ?? a.trip.startDate!) : 0
  ))[0];
  const selected = options.find(option => option.id === quickEntry?.tripId) ?? (scanMore ? undefined :
    (oldPin && activeTrip ? activeTrip : choice) ?? activeTrip ?? upcoming ?? options.find(entry => entry.available && phase(entry.trip, clock) === 'undated') ?? past ?? options[0]);
  // A stored identifier is only a preference. Require a fresh eligible list
  // before using it, and drop a revoked selection even if the list is empty.
  useEffect(()=>{
    if (!actor || actor !== useWorkspace.getState().actor || !trips.data || trips.error || trips.refreshing) return;
    if (remembered && remembered===selectedTripId && !trips.data.items.some(entry => entry.id === remembered && entry.available && entry.role !== 'VIEWER')) {
      useWorkspace.getState().update('todayTrip','');
    }
  },[actor,remembered,selectedTripId,trips.data,trips.error,trips.refreshing]);
  const current = useResource<TripResult>(selected ? `/v1/trips/${selected.id}` : null, undefined, true);
  const personal = useResource<PersonalTrip>(selected ? `/v1/trips/${selected.id}/private` : null, undefined, true);
  const finances = useSharedBudget(selected?.id);
  const [receipt, setReceipt] = useState<{tripId:string; title:string; stopId:string; date:string; confirmed:string[]; checkInId:string; undoId:string}>();
  const attempts = useRef(new Map<string,string>());
  function refreshToday() {
    trips.refresh();
    personal.refresh();
    finances.refresh();
  }
  const { mode: access, recheck, disconnected } = useTripAccess(current, refreshToday);
  function reloadPlan() {
    current.refresh();
    refreshToday();
  }
  const plan = current.data?.role === 'VIEWER' ? undefined : current.data;
  const places = usePlaceDirectory(plan?.activities.map(stop=>stop.placeId)??[]);
  // A temporary outage may clear both resources. Keep only local input
  // in this screen while retrying, never a previous trip record or authorization.
  const recoverEntry = [trips.error,current.error].every(
    error => !error || (error instanceof TripMateError && error.status >= 500)
  );
  if (quickEntry && (
    (quickEntry.tripId !== selected?.id && (!recoverEntry || !!trips.data)) ||
    (current.error && !recoverEntry) || (current.data && plan?.trip.state !== 'OPEN')
  )) setQuickEntry(undefined);
  const takingPhoto = quickEntry?.kind === 'camera' && quickEntry.tripId === plan?.trip.id;
  const capture = useWorkspace(s=>s.scopedPosts['trip:'+plan?.trip.id]);
  const hasDraft = !!(capture && (capture.body || capture.files.length || capture.location || capture.tripId || capture.placeIds.length));
  const readSchedules = useWorkspace(state=>state.readSchedules);
  const today = plan ? localDate(plan.trip.timezone, clock) : '';
  const liveIds=new Set(plan?.activities.filter(stop=>inProgress(stop,plan.trip.timezone,clock.getTime())).map(stop=>stop.id));
  const active=plan?.trip.state==='OPEN' && (phase(plan.trip,clock)==='active' || liveIds.size>0);
  const carryOnly=active && plan?.trip.endDate && today>plan.trip.endDate;
  const checked = receipt && receipt.tripId === selected?.id && receipt.date === today;
  const plannerPath = plan ? '/trips/' + plan.trip.id + '/planner' + (active ? '?day=' + (carryOnly?plan.trip.endDate:today) : '') : '';
  const stops = plan?.activities.filter(stop => stop.date === today || liveIds.has(stop.id))
    .sort(compareTripTime) ?? [];
  const [visitPrompt,askVisit]=useState<string>();
  const [localStops,finishLocally]=useState<{scope:string;ids:string[]}>({scope:'',ids:[]});
  const visitScope=JSON.stringify([useSession(s=>s.generation),plan?.trip.id,today]);
  const localDone=localStops.scope===visitScope?localStops.ids:[];
  const visited = new Set(personal.data?.visited);
  // More than one write can finish before the next private list arrives.
  if (checked && personal.data) for (const id of receipt.confirmed) visited.add(id);
  const now = new Intl.DateTimeFormat('en-GB', { timeZone: plan?.trip.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(clock);
  const skipped = new Map(personal.data?.skipped?.filter(row=>row.date===today && !visited.has(row.stopId))
    .map(row=>[row.stopId,row.operationId]));
  const remaining = active && personal.data ? stops.filter(stop => !visited.has(stop.id) && !skipped.has(stop.id) && !localDone.includes(stop.id)) : [];
  const underway=remaining.find(stop=>liveIds.has(stop.id));
  const minuteStart=Math.floor(clock.getTime()/60000)*60000;
  const upcomingStop=remaining.find(stop=>!liveIds.has(stop.id) && stop.date===today &&
    (stop.occurrence!==undefined ? stop.occurrence>=minuteStart : !stop.time || stop.time>=now));
  const mark=personal.data?.arrival;
  const arrived=mark?.date===today?remaining.find(stop=>stop.id===mark.stopId):undefined;
  const automatic=arrived??underway??upcomingStop??remaining.at(-1);
  const [selection, chooseStop] = useState<{trip:string; date:string; id:string}>();
  const selectedStop = selection && selection.trip===plan?.trip.id && selection.date===today
    ? remaining.find(stop=>stop.id===selection.id) : undefined;
  const next = selectedStop ?? automatic;
  const visitKey=JSON.stringify([visitScope,next?.id,plan?.trip.revision]);
  const arrivedHere=!!next && arrived?.id===next.id;
  const arrivalId=arrivedHere?mark?.operationId:undefined;
  const hero = useRef<HTMLElement>(null);
  const focusAfterSelection = useRef(false);
  const undoReturn = useRef<{ trip: string; date: string; stop: string } | undefined>(undefined);
  useLayoutEffect(() => {
    const target = undoReturn.current;
    if (!target) return;
    if (target.trip !== selected?.id || target.date !== today || access !== 'visible' || document.hidden) {
      undoReturn.current = undefined;
      return;
    }
    if (personal.refreshing) return;
    undoReturn.current = undefined;
    // A keyboard action removed the focused button. Wait for the refreshed
    // private list. A later user choice always takes precedence.
    if (personal.data && !personal.data.visited.includes(target.stop) && document.activeElement === document.body)
      hero.current?.focus();
  }, [access, selected?.id, today, personal.refreshing, personal.data, checked]);
  useLayoutEffect(() => {
    if (!focusAfterSelection.current) return;
    focusAfterSelection.current = false;
    hero.current?.focus({preventScroll:true});
    hero.current?.scrollIntoView({block:'center'});
  }, [selection]);
  const overdue=next && next.time && next.date===today &&
    (next.occurrence!==undefined ? next.occurrence<minuteStart : next.time<now) && !liveIds.has(next.id) && !arrivedHere;
  const captureStopId = checked && !selectedStop ? receipt.stopId : next?.id;
  // Native pickers can finish while the page is hidden or its membership
  // check is in flight. Keep the file out of persisted drafts until both reads finish.
  const pendingPhoto = takingPhoto ? quickEntry.file : undefined;
  const readyForPhoto = access === 'visible' && !current.refreshing && !trips.refreshing
    && !restoring && plan?.trip.state === 'OPEN';
  const finishPhoto = useEffectEvent((file: File) => {
    if (!takingPhoto || !plan) return;
    const state = useWorkspace.getState();
    const key = 'trip:'+plan.trip.id;
    const post = state.scopedPosts[key] ?? blankPost();
    if (post.files.includes(file)) return;
    for (const previous of post.files) captureStops.delete(previous);
    // The picker can return after midnight. Match the original stop across days.
    const stop = plan.activities.find(item => item.id === quickEntry.stopId);
    if (stop) captureStops.set(file, {
      tripId:plan.trip.id, revision:plan.trip.revision, placeId:stop.placeId, location:stop.location,
    });
    state.update('scopedPosts',{...state.scopedPosts,[key]:{...post,kind:'photo',files:[...post.files,file],
      albumTripId:post.albumTripId ?? plan.trip.id,operationId:'',photoKey:''}});
    navigate('/community?create=post',{state:{captureTrip:plan.trip.id}});
  });
  useEffect(() => {
    if (pendingPhoto && readyForPhoto) finishPhoto(pendingPhoto);
  }, [pendingPhoto, readyForPhoto]);
  const suggestion = places.data?.items.find(item => item.photo);
  const place = next ? places.data?.items.find(item => item.id === next.placeId) : tripPhoto(places.data?.items ?? [], plan?.trip.destination ?? '');
  // A dropped pin can have a human label but no catalog entry.
  const point = next && (hasCoordinates(next.coordinates) ? next.coordinates : place?.coordinates);
  const destination = hasCoordinates(point) ? point.join(',') : null;
  const searchName = next && (place ? [place.name, place.destination].join(', ') : next.location?.trim());
  const directionsFirst=!!destination && !!next?.time && !arrivedHere && !overdue &&
    (next.occurrence!==undefined?next.occurrence>clock.getTime():next.time>now);
  const missingPlace = !!next?.placeId && !destination && !place && !searchName;
  const finished = !active && plan && (plan.trip.state==='CLOSED' || phase(plan.trip, clock) === 'past');
  const editable = plan?.trip.state === 'OPEN' && (plan.role === 'OWNER' || plan.role === 'EDITOR');
  const until = plan?.trip.startDate && phase(plan.trip, clock) === 'upcoming' ? (Date.parse(plan.trip.startDate)-Date.parse(today))/86400000 : null;
  const preference=useDayPreferences(plan?.trip.id??'',plan?.trip.revision??0,
    !!editable && ((active && !stops.length) || (until!==null && until<=7)),today,recheck);
  const offerSaved=active && !stops.length && editable && preference.suggest;
  const stage = plan ? t(phaseLabels[active?'active':phase(plan.trip, clock)]) : '';
  const pinned=companionEnabled && !!plan && plan.trip.id===remembered && selectedTripId===remembered;
  const nextTrip=pinned && (finished || active) && actor && !quickEntry && !disconnected && access==='visible'
    && selected?.available && selected.role===plan.role && !trips.error && !current.error
    && !trips.refreshing && !current.refreshing
    ? nextTripForToday(entries,remembered,clock,active?'active':'past') : undefined;
  const nextNotice=nextTrip && actor && <NextTripNotice key={actor+':'+today}
    actor={actor} today={today} locale={locale} trip={nextTrip}/>;
  const dayNumber = plan?.trip.startDate && active && !carryOnly ? (Date.parse(today) - Date.parse(plan.trip.startDate)) / 86_400_000 + 1 : null;
  const keepsake=finished && !personal.error && !personal.refreshing && !places.error
    ? plan.activities.find(stop=>visited.has(stop.id) && stop.placeId && places.data?.items.some(place=>place.id===stop.placeId))?.placeId
    : undefined;
  const checkedCount = stops.filter(stop => visited.has(stop.id) || localDone.includes(stop.id)).length;
  const skippedCount = stops.filter(stop => skipped.has(stop.id)).length;
  const canSwitchTrip = haveChoice || options.length > 1 || !!trips.cursor;
  const dayStatus = !personal.data ? t("Lịch hôm nay") : skippedCount ? t("Không còn điểm nào trong hôm nay") :
    stops.length ? t("Đã ghé hết các điểm hôm nay") :
      preference.resting ? (locale==='en-GB'?'Rest day':'Ngày nghỉ') : t("Hôm nay chưa có lịch");
  const stopDetail = next ? next.location || place?.name : undefined;
  const preview = plan?.activities.filter(stop => stop.date || stop.dayIndex)
    .sort((a,b) => (a.date ?? '').localeCompare(b.date ?? '') || (a.dayIndex ?? 0)-(b.dayIndex ?? 0) || (a.time ?? '99').localeCompare(b.time ?? '99')) ?? [];
  const focus=active?'active':plan?.trip.state==='CLOSED'?'returned':plan && todayPhase(today,clock.getTime(),plan.trip.timezone,plan.trip.startDate,plan.trip.endDate,preview[0]);
  const changes = plan?.activities.filter(stop=>'previousSlot' in stop && stop.previousSlot &&
    readSchedules.get(plan.trip.id+':'+stop.id)!==stop.previousSlot.revision &&
    (stop.date===today || stop.previousSlot.date===today)) ?? [];
  const outline = active ? stops : preview.filter(stop => stop.date === preview[0]?.date && stop.dayIndex === preview[0]?.dayIndex);
  // Browsing another day must not retarget today's private mutations or the
  // offline fallback. Reset the preview when today's civil date changes.
  const [browse,browseDay]=useState<{trip:string;today:string;day:string}>();
  const firstDay=plan?.trip.startDate;
  const lastDay=plan?.trip.endDate;
  const initialDay=active?today:preview[0]?.date??firstDay;
  const selectedDay=browse && browse.trip===plan?.trip.id && browse.today===today && !carryOnly &&
    firstDay && lastDay && browse.day>=firstDay && browse.day<=lastDay?browse.day:initialDay;
  const otherDay=!!selectedDay && selectedDay!==initialDay;
  const dailyStops=otherDay?preview.filter(stop=>stop.date===selectedDay):outline;
  const liveDay=active && !otherDay;
  const withoutTime=dailyStops.filter(stop=>!stop.time).length;
  const sequenceOnly=withoutTime>0 && withoutTime===dailyStops.length;
  const instant=plan && next && !arrivedHere && next.date===today && next.time ? localClockValue(plan.trip.timezone,today,next.time,next.occurrence):null;
  const waitMinutes=typeof instant==='number'?Math.ceil((instant-clock.getTime())/60_000):0;
  const countdown=waitMinutes>0 ? new Intl.NumberFormat(locale,{style:'unit',unit:waitMinutes<60?'minute':'hour',unitDisplay:'short'})
    .format(waitMinutes<60?waitMinutes:Math.floor(waitMinutes/60))+
    (waitMinutes>60 && waitMinutes%60?' '+new Intl.NumberFormat(locale,{style:'unit',unit:'minute',unitDisplay:'short'}).format(waitMinutes%60):'') : '';
  const tomorrow=active && plan?.trip.endDate && today<plan.trip.endDate ? shiftDate(today,1) : undefined;
  const later=overdue && upcomingStop ? upcomingStop : tomorrow && !upcomingStop && !underway
    ? preview.find(stop=>stop.date===tomorrow && !visited.has(stop.id)) : undefined;
  const spend = Object.entries(finances.data?.sharedActual ?? {}).map(([currency, amount]) => money(amount, currency, true)).join(' · ');
  // A synthesized touch click can land on a replacement button after
  // the original was removed. Keep the press across keyed stop changes.
  const press = useRef<{ button: HTMLButtonElement; touch: boolean } | null>(null);
  const lastTouch = useRef<{ stop: string; at: number; x: number; y: number } | null>(null);
  const check = useMutation(async () => {
    if (!plan || !next) return;
    const key = JSON.stringify([plan.trip.id, next.id, plan.trip.revision,arrivalId]);
    const previous = attempts.current.get(key);
    const operationId = previous ?? operationKey();
    attempts.current.set(key, operationId);
    const result=await applyTrip(plan.trip.id, { action: 'check-in', operationId, baseRevision: plan.trip.revision, stopId: next.id,arrivalId }, !!previous);
    // Only a lost acknowledgement should reuse this operation. After an undo,
    // a new tap must create a new visit even if the plan revision is unchanged.
    attempts.current.delete(key);
    return result;
  }, plan);
  const undo = useMutation(async () => {
    if (!plan || !checked) return;
    return applyTrip(plan.trip.id, {action:'check-in', operationId:receipt.undoId, undoOf:receipt.checkInId,
      baseRevision:plan.trip.revision, stopId:receipt.stopId});
  }, receipt);
  const skip = useMutation(async (stopId:string) => {
    if (!plan || !personal.data || !active) return;
    const undoOf=skipped.get(stopId);
    const key=JSON.stringify(['skip',plan.trip.id,stopId,today,plan.trip.revision,undoOf]);
    const previous=attempts.current.get(key);
    const operationId=previous ?? operationKey();
    attempts.current.set(key,operationId);
    await applyTrip(plan.trip.id,{action:'skip-today',stopId,operationId,baseRevision:plan.trip.revision,date:today,undoOf},!!previous);
    attempts.current.delete(key);
    if (!undoOf) chooseStop(undefined);
    personal.refresh();
  },personal.data);
  const arrival=useMutation(async()=>{
    if(!plan || !next || !active || !personal.data || (arrived && !arrivedHere))return;
    const key=JSON.stringify(['arrive',plan.trip.id,next.id,today,plan.trip.revision,arrivalId]);
    const previous=attempts.current.get(key);
    const operationId=previous??operationKey();
    attempts.current.set(key,operationId);
    await applyTrip(plan.trip.id,{action:'arrive',stopId:next.id,date:today,baseRevision:plan.trip.revision,
      operationId,undoOf:arrivalId},!!previous);
    attempts.current.delete(key);
    personal.refresh();
  },personal.data);
  const visitBusy=check.pending || undo.pending || skip.pending || arrival.pending;
  const todayHeader=useRef<HTMLElement>(null);
  const pendingSelection=useRef<string|null>(null);
  // The trigger is removed while the next trip is being authorized.
  // Restore the keyboard position only if the reader hasn't moved on.
  useLayoutEffect(()=>{
    const id=pendingSelection.current;
    if(id===null || selectedTripId!==id || trips.loading || current.loading)return;
    if(trips.error || current.error){pendingSelection.current=null;return}
    if(!plan || (id && plan.trip.id!==id))return;
    pendingSelection.current=null;
    const trigger=todayHeader.current?.querySelector('summary');
    if(trigger && document.activeElement===document.body && trigger.getBoundingClientRect().bottom>0)
      trigger.focus({preventScroll:true});
  },[selectedTripId,plan,trips.loading,current.loading,trips.error,current.error]);
  function chooseTrip(id: string) {
    pendingSelection.current=id===selected?.id?null:id;
    setPicked(id);
    chooseStop(undefined);
    setReceipt(undefined);
    // An explicit link and the saved preference can each override the automatic trip.
    if (location.state?.todayTrip) navigate('/today', {replace:true, state:{...location.state, todayTrip:undefined}});
    useWorkspace.getState().update('todayTrip', id);
  }
  return <>{disconnected && <TripOffline/>}<Activity mode={access}><section className="tm-screen tm-day-home">
    <header ref={todayHeader} className="tm-page-header tm-today-header"><h1>{t("Hôm nay")}</h1>
      {plan && <time className="tm-local-time" title={plan.trip.timezone}><Clock3 size={16} aria-hidden="true"/>{now} · {t('Giờ địa phương')}</time>}
      {plan && canSwitchTrip && <div className="tm-actions">
        <ActionMenu label={`${t('Chuyến đi đang xem')} · ${pinned?t('Đã ghim')+' · ':''}${stage} · ${plan.trip.title}${dayNumber ? ' · ' + t('Ngày') + ' ' + dayNumber : ''}`}
          trigger={<>{pinned && <Pin size={16} aria-hidden="true" data-today-pin=""/>}<span>{plan.trip.title}{dayNumber && ' · ' + t('Ngày') + '\u00a0' + dayNumber}</span><ChevronDown size={16} /></>}>
          <small className="tm-today-choice">{t(haveChoice && selected?.id===selectedTripId?'Đang xem chuyến bạn đã chọn.':activeTrip?'Ưu tiên chuyến đang diễn ra.':upcoming?'Ưu tiên chuyến sắp khởi hành gần nhất.':selected?.available && !selected.trip.startDate?'Ưu tiên chuyến chưa chốt ngày.':'Đang xem chuyến vừa kết thúc gần nhất.')}</small>
          {haveChoice && <button type="button" onClick={() => chooseTrip('')}>
            <RotateCw size={16} aria-hidden="true"/>{t('Tự chọn chuyến đi')}
          </button>}
          {options.map(entry => entry.available && <button type="button" key={entry.id} value={entry.id} aria-pressed={entry.id === selected?.id}
            onClick={() => chooseTrip(entry.id)}>
              <span className="tm-today-option">{entry.trip.title}<small>{t(roleLabels[entry.role])} · {entry.trip.startDate ? formatDate(entry.trip.startDate) : t("Chưa chốt ngày")}</small></span>
              {entry.id === selected?.id && <Check size={16} aria-hidden="true"/>}
            </button>)}
        </ActionMenu>

      </div>}
    </header>
    <div className="tm-screen-body tm-today-content tm-stack">
      <Message error={trips.error ?? current.error ?? personal.error} loading={trips.loading || scanMore || current.loading} retry={trips.error ? trips.refresh : current.error ? current.refresh : personal.refresh} />
      {actor && selected?.available && access==='visible' && personal.data && !personal.error && !trips.error &&
        (plan?.role===selected.role || (current.error instanceof TripMateError && current.error.status>=500)) &&
        <RecentSchedule key={JSON.stringify([actor,selected.id,selected.role])} id={selected.id} actor={actor} role={selected.role}
          at={current.receivedAt} zone={selected.trip.timezone} rows={outline} recheck={recheck}
          failed={!!current.error && !trips.refreshing && !personal.refreshing}/>}
      {quickEntry?.kind === 'expense' && (trips.error || current.error) && quickEntry.draft.read() && <div className="tm-stack">
        <p className="tm-muted">{t("Thử lại để tiếp tục nhập chi phí. Bản nháp chỉ được giữ trên màn hình này.")}</p>
        <button type="button" className="tm-inline-action" onClick={()=>setQuickEntry(undefined)}>{t("Bỏ bản nháp")}</button>
      </div>}
      {quickEntry?.kind === 'camera' && quickEntry.file && (trips.error || current.error) && <div className="tm-stack">
        <p className="tm-muted">{t("Ảnh chỉ được giữ trên màn hình này. Thử lại để mở bản nháp.")}</p>
        <button type="button" className="tm-inline-action" onClick={()=>setQuickEntry(undefined)}>{t("Bỏ ảnh")}</button>
      </div>}
      {trips.cursor && !scanMore && <div className="tm-actions">
        <button type="button" disabled={trips.more.pending} className="tm-inline-action" onClick={()=>void trips.more.run(undefined)}>{t('Tải thêm chuyến đi')}</button>
        <Message error={trips.more.error} />
      </div>}
      {trips.data && !selected && !trips.cursor && <FirstJourney place={suggestion}
        shared={entries.filter(entry => entry.available && entry.role === 'VIEWER')} />}

      {plan && focus && <div className="tm-today-layout" data-phase={focus} data-preview={otherDay}>
        <div className="tm-stack tm-live-column">
          {finished && nextNotice}
          {localDone.length>0 && <div className="tm-checkin-receipt" role="status">
            <strong>{locale==='vi-VN'?'Đã ghé · Chưa lưu album':'Visited · No album entry'} · {stops.find(s=>s.id===localDone.at(-1))?.title}</strong>
            <button type="button" className="tm-inline-action" onClick={()=>finishLocally({scope:visitScope,ids:localDone.slice(0,-1)})}>{t('Hoàn tác')}</button>
          </div>}
          {checked && <>
            <div role="status" className="tm-checkin-receipt">
              <strong>{t('Vừa đánh dấu đã ghé')} · {receipt.title}</strong>
              <button type="button" className="tm-inline-action" disabled={undo.pending || check.pending}
                onClick={async event=>{
                  const button = event.currentTarget;
                  const keyboard = event.detail === 0 && button === document.activeElement;
                  if (!await undo.run(undefined)) return;
                  if (keyboard && button.isConnected && (document.activeElement === button || document.activeElement === document.body))
                    undoReturn.current = { trip: plan.trip.id, date: today, stop: receipt.stopId };
                  setReceipt(current=>current === receipt ? undefined : current);
                  personal.refresh();
                }}>{t('Hoàn tác')}</button>
              <Link to={`/trips/${plan.trip.id}/memories`}>{t("Mở kỷ niệm")}</Link>
              {next && <span>{t('Đang xem')} · {next.title}</span>}
            </div>
            <Message error={undo.error}/>
          </>}
          <article ref={hero} tabIndex={-1} aria-labelledby="today-stop" data-pinned={!!(next && destination && !place)}
            className={active ? 'tm-on-route' : place ? 'tm-today-hero' : 'tm-card tm-stack'} data-today-backdrop>
            {place && !active && <img src={place.photo} alt="" />}
            {active && place?.photo && next && !('photoSuggestionId' in next && next.photoSuggestionId) &&
              <img className="tm-today-landscape" src={place.photo} alt="" />}
            <div className="tm-next-stop">
              <div className="tm-next-description" key={next?.id ?? 'summary'}>
              {otherDay && active && <strong className="tm-live-label">{t('Hôm nay')} · {formatDate(today)}</strong>}
              {active && next && 'photoSuggestionId' in next && next.photoSuggestionId
                ? <Link to={place ? '/places/'+place.id : '/trips/'+plan.trip.id+'/planner?stop='+next.id}
                    aria-label={t('Xem')+' '+(place?.name ?? next.title)}>
                    <ProposalPhoto tripId={plan.trip.id} suggestionId={next.photoSuggestionId}/>
                  </Link>
                : active && place && next && <Link to={'/places/'+place.id} aria-label={t('Xem')+' '+place.name}><ArrowUpRight size={21}/></Link>}
              {(!active || next) && <p className="tm-photo-eyebrow">{next ? (t(arrivedHere?'Bạn đã đến':selectedStop ? 'Đang xem' : underway ? 'Đang diễn ra theo lịch' : upcomingStop ? 'Hoạt động tiếp theo' : 'Đã qua giờ')) + (next.time ? ' · ' + (arrivedHere?t('Theo lịch')+' ':'') + next.time : '') : until ? (until === 1 ? t("Ngày mai khởi hành") : t('Còn {days} ngày nữa').replace('{days}', String(until))) : stage}</p>}
              {active && !canSwitchTrip && <small className="tm-today-trip-name">{plan.trip.title}</small>}
              <h2 id="today-stop">{next?.title ?? (active ? dayStatus : canSwitchTrip ? plan.trip.destination : plan.trip.title)}</h2>
              {companionEnabled && next?.occurrence!==undefined && next.date && next.time &&
                <small>{next.time} · {occurrenceLabel(next.date,next.time,next.occurrence)}</small>}
              {countdown && <span className="tm-wait-time"><Clock3 size={15} aria-hidden/>{t('Còn {time} nữa').replace('{time}',countdown)}</span>}
              {overdue && <strong className="tm-overdue-prompt">{t('Bạn đã ghé điểm này chưa?')}</strong>}
              {next && next===underway && <small className="tm-live-duration">
                {next.date!==today && t('Từ hôm qua')+' · '}{next.visit?.minutes} {t('phút')}
                {upcomingStop && <> · {t('Tiếp theo')} {upcomingStop.time} · {upcomingStop.title}</>}
              </small>}
              <p>{active ? [!canSwitchTrip && dayNumber && t('Ngày')+' '+dayNumber,
                next ? stopDetail !== next.title && stopDetail : formatDate(today)].filter(Boolean).join(' · ') :
                plan.trip.startDate ? [formatDate(plan.trip.startDate), plan.trip.endDate && plan.trip.endDate!==plan.trip.startDate && formatDate(plan.trip.endDate)].filter(Boolean).join(' – ') : t("Chọn ngày đi để theo dõi lịch từng ngày.")}</p>
              {searchName && !destination && <small>{t("Chưa có tọa độ")}</small>}
              {missingPlace && <small role="status">{places.loading ? t("Đang tải tên địa điểm…")
                : places.error ? t("Chưa tải được thông tin địa điểm.") : t("Địa điểm không còn trong danh mục.")}</small>}
              </div>
              {active && stops.length>0 && personal.data && <small className="tm-day-count">{checkedCount}/{stops.length} {t('điểm đã ghé')}{skippedCount>0 && ' · '+skippedCount+' '+t('đã bỏ qua')}</small>}
              {stops.length > 0 && <div className="tm-day-progress" aria-hidden="true">
                {stops.map(stop => <span key={stop.id} data-visited={visited.has(stop.id) || localDone.includes(stop.id)} />)}
              </div>}
              {/* The minute tick or a remote edit can replace the stop between
                  pointerdown and pointerup. Do not reuse its action targets. */}
              <div className="tm-actions" key={JSON.stringify([plan.trip.id, next?.id, plan.trip.revision])}>
                {next && <button type="button" className={directionsFirst?'tm-button':'tm-button tm-primary'} aria-describedby="tm-today-visit-help" disabled={visitBusy || personal.refreshing || plan.trip.state === 'CLOSED'}
                  aria-haspopup="dialog" onClick={()=>askVisit(visitKey)}><Check size={16}/>{locale==='vi-VN'?'Đã ghé':'Visited'}</button>}
                {next && visitPrompt===visitKey && <Modal sheet title={next.title} busy={visitBusy} close={()=>askVisit(undefined)}>
                  <div className="tm-visit-choice">
                    <p>{locale==='vi-VN'?'Lưu điểm này vào kỷ niệm riêng?':'Add this stop to your private memories?'}</p>
                    <button type="button" className="tm-button tm-primary" disabled={visitBusy || personal.refreshing}
                  onPointerDown={event => {
                    press.current = { button: event.currentTarget, touch: event.pointerType === 'touch' };
                  }}
                  onKeyDown={event => {
                    if (event.repeat && event.key === 'Enter') event.preventDefault();
                  }}
                  onClick={async event => {
                    // A fast acknowledgement can expose the next stop while
                    // the browser is still dispatching a double click.
                    const start = press.current;
                    press.current = null;
                    if (event.detail > 1 || (event.detail && start && start.button !== event.currentTarget)) return;
                    if (event.detail && start?.touch) {
                      // Some engines dispatch two single clicks for a double tap.
                      // Only suppress a rapid tap at the same spot on a new stop.
                      const last = lastTouch.current;
                      const at = performance.now();
                      const stop = JSON.stringify([plan.trip.id, next.id]);
                      if (last && last.stop !== stop && at - last.at < 350 &&
                          Math.hypot(last.x - event.clientX, last.y - event.clientY) < 24) return;
                      lastTouch.current = { stop, at, x: event.clientX, y: event.clientY };
                    }
                    const visit = await check.run(undefined);
                    if (visit) {
                      askVisit(undefined);
                      const tripId = plan.trip.id;
                      chooseStop(undefined);
                      setReceipt(previous => ({
                        tripId, title: next.title, stopId: next.id, date: today, checkInId:visit.operationId, undoId:operationKey(),
                        confirmed: previous?.tripId === tripId && previous.date === today
                          ? [...previous.confirmed, next.id] : [next.id],
                      }));
                      personal.refresh();
                    }
                  }}><Check size={16}/>{locale==='vi-VN'?'Lưu kỷ niệm riêng':'Save private memory'}</button>
                    <button type="button" className="tm-button" disabled={visitBusy || personal.refreshing || !!check.error}
                      onClick={()=>{finishLocally({scope:visitScope,ids:[...localDone,next.id]});askVisit(undefined);chooseStop(undefined)}}>
                      {locale==='vi-VN'?'Chỉ đánh dấu trong phiên này':'Mark for this session only'}
                    </button>
                    <TodayError error={check.error} reload={reloadPlan}/>
                  </div>
                </Modal>}
                {next && overdue && plan.trip.state==='OPEN' && import.meta.env.VITE_TRIPMATE_SKIP_TODAY!=='off' &&
                  <button type="button" className="tm-button tm-skip-today" disabled={visitBusy || personal.refreshing}
                    aria-label={t('Bỏ qua')+' · '+next.title} aria-describedby="tm-today-visit-help"
                    onKeyDown={event=>{if(event.repeat && event.key==='Enter')event.preventDefault()}}
                    onClick={event=>{if(event.detail<=1)void skip.run(next.id)}}>{t('Bỏ qua')}</button>}
                {next && personal.data && (!arrived || arrivedHere) && plan.trip.state==='OPEN' &&
                  <button type="button" className="tm-button tm-arrival" aria-describedby="tm-today-visit-help" disabled={visitBusy || personal.refreshing}
                    aria-pressed={arrivedHere} onKeyDown={event=>{if(event.repeat)event.preventDefault()}}
                    onClick={event=>{if(event.detail<=1)void arrival.run(undefined)}}>
                    {locale==='vi-VN'?(arrivedHere?'Bỏ dấu ở đây':'Đang ở đây'):(arrivedHere?'Clear arrival':'Here now')}
                  </button>}
                {/* Keep the retry target in place so a second tap cannot mark the stop visited. */}
                {missingPlace && (places.error || places.loading) && <button type="button" className="tm-button tm-retry-place"
                  disabled={places.loading} aria-busy={places.loading} onClick={places.refresh}>
                  <RotateCw size={16} aria-hidden="true"/>{t("Tải lại địa điểm")}
                </button>}
                {next && destination && <a className={directionsFirst?'tm-button tm-primary tm-directions-first':'tm-button'} target="_blank" rel="noreferrer" href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination)}><MapPin size={16}/>{t("Chỉ đường")}</a>}
                {searchName && !destination && <a className="tm-button" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(searchName)}><Search size={16}/>{t("Tìm trên bản đồ")}</a>}
                {finished && <Link className="tm-button tm-primary" to={`/trips/${plan.trip.id}/memories`}>{t("Xem kỷ niệm")}</Link>}
                {keepsake && <Link className="tm-button" to={'/places/'+keepsake+'?chapter=postcard'}>{document.documentElement.lang==='en'?'Make a postcard':'Tạo bưu thiếp'}</Link>}
                {offerSaved && <Link className="tm-button tm-primary" to={`/trips/new?from=saved&trip=${plan.trip.id}`}><Bookmark size={16}/>{t("Thêm từ Đã lưu")}</Link>}
                {!next && !finished && !offerSaved && <Link className="tm-button tm-primary" to={plannerPath + (!plan.trip.startDate && plan.trip.state === 'OPEN' && (plan.role === 'OWNER'||plan.role === 'EDITOR') ? '?dates=1' : '')}>
                  {!plan.trip.startDate && plan.trip.state === 'OPEN' && (plan.role === 'OWNER'||plan.role === 'EDITOR') ? t("Chọn ngày đi") : t("Xem lịch trình")}</Link>}
              </div>
            </div>
          </article>
          {active && nextNotice}
          {selectedStop && <button className="tm-inline-action tm-resume-today" type="button" disabled={check.pending || undo.pending}
            onClick={()=>{focusAfterSelection.current=true; chooseStop(undefined);}}><RotateCw size={16}/>{t("Trở lại lịch tự động")}</button>}
          {next && <small id="tm-today-visit-help" role="status" className="tm-visit-hint">
            {locale==='vi-VN'?'Đã ghé cho bạn chọn có lưu kỷ niệm riêng.':'Visited lets you choose whether to keep a private memory.'}
            {personal.data && (!arrived || arrivedHere) && plan.trip.state==='OPEN'?(locale==='vi-VN'?' “Đang ở đây” chỉ hiện hôm nay, riêng bạn.':' “Here now” is private and only lasts today.'):''}
          </small>}
          {oldPin?.available && active && plan.trip.id!==oldPin.id && <button type="button" className="tm-earlier-pin"
            onClick={()=>chooseTrip(oldPin.id)}>
            <Pin size={15} aria-hidden/><span>{t('Đã ghim')} · {oldPin.trip.title}</span>
            <small>{oldPin.trip.startDate?formatDate(oldPin.trip.startDate):t('Đã qua')}</small>
            <ChevronRight size={16} aria-hidden/>
          </button>}
          {active && personal.data && (overdue || !remaining.length) && (later || tomorrow) && <Link className="tm-review-next"
            to={'/trips/'+plan.trip.id+'/planner?'+(later ? 'stop='+later.id : 'day='+tomorrow)}>
            <span><small>{t(later?.date===today?'Tiếp theo':'Ngày mai')}</small><br/>
              {later ? <>{later.time && <time>{later.time} · </time>}{later.title}</> : t('Xem lịch trình')}
            </span><ArrowUpRight size={19} aria-hidden="true"/>
          </Link>}
          <TodayError error={arrival.error} reload={reloadPlan}/>
          <TodayError error={check.error} reload={reloadPlan} />
          <div className="tm-today-shortcuts">
                {(active || quickEntry?.kind==='expense' && quickEntry.tripId===plan.trip.id) && plan.trip.state === 'OPEN' && <QuickExpense recheck={recheck}
                  key={plan.trip.id} className="tm-inline-action" data={plan}
                  draft={quickEntry?.kind==='expense' ? quickEntry.draft : undefined}
                  onOpenChange={open=>setQuickEntry(open ? {kind:'expense',tripId:plan.trip.id,draft:createExpenseDraft()} : undefined)}
                  afterSave={() => { current.refresh(); finances.refresh(); }}>
                  <Wallet size={16} /> {t("Ghi chi phí")}
                </QuickExpense>}
          {!restoring && (hasDraft || takingPhoto || (active && plan.trip.state==='OPEN')) && <div className="tm-capture">
            {hasDraft && <Link className="tm-inline-action" to="/community?create=post" state={{captureTrip:plan.trip.id}}>{t("Viết tiếp bản nháp")}</Link>}
            {(active || takingPhoto) && plan.trip.state==='OPEN' && (capture?.files.length ?? 0)<5 &&
              <label key={plan.trip.id}><Camera size={18}/> <span>{hasDraft?t("Chụp thêm vào bản nháp"):t("Chụp và chia sẻ")}</span>
                <input type="file" accept="image/*" capture="environment" aria-label={t("Chụp và chia sẻ")}
                  onClick={()=>setQuickEntry({kind:'camera',tripId:plan.trip.id,stopId:captureStopId})}
                  ref={input=>{
                    if (!input) return;
                    const cancel = () => setQuickEntry(undefined);
                    input.addEventListener('cancel',cancel);
                    return () => input.removeEventListener('cancel',cancel);
                  }}
                  onChange={event=>{
                    const file=event.target.files?.[0];
                    setQuickEntry(file ? {kind:'camera',tripId:plan.trip.id,file,
                      stopId:takingPhoto ? quickEntry.stopId : captureStopId} : undefined);
                }}/>
              </label>}
          </div>}
          </div>
          {liveDay && !restoring && personal.data && !personal.error && !current.error && checkedCount>0 &&
            (!remaining.length || now>='18:00') && <DailyJournal key={plan.trip.id+today} tripId={plan.trip.id}
              date={today} zone={plan.trip.timezone} places={places.data?.items}
              visited={new Set(stops.filter(stop=>visited.has(stop.id)).map(stop=>stop.id))}
              busy={visitBusy||personal.refreshing||current.refreshing}/>}
          {current.receivedAt && <div className="tm-last-plan">
            <small>{t('Lần tải lịch')} · <time dateTime={new Date(current.receivedAt).toISOString()}>
              {new Intl.DateTimeFormat('en-GB',{timeZone:plan.trip.timezone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(current.receivedAt)}
            </time></small>
            <button type="button" className="tm-inline-action" disabled={current.refreshing || visitBusy}
              onClick={reloadPlan}><RotateCw size={15}/>{t(current.refreshing?'Đang tải…':'Tải lại lịch')}</button>
          </div>}
          <TodayFocus key={plan.trip.id+focus} plan={plan} clock={clock} stage={focus} places={places.data?.items}
            suggest={preference.suggest && !preference.globalAsk}
            quietDays={preference.data && [...preference.data.rest,...preference.data.muted]}
            destination={destination||searchName||undefined} stop={active?next:preview[0]} missing={plan.activities.filter(row=>row.date && !hasCoordinates(row.coordinates) && !row.placeId)} budget={finances.data?.budget}/>
          {!!changes.length && <details className="tm-today-history" key={plan.trip.id}>
            <summary>{t('Thay đổi trong lịch hôm nay')} ({changes.length})</summary>
            {changes.map(stop=><Link key={stop.id} className="tm-today-change" to={'/trips/'+plan.trip.id+'/planner?stop='+stop.id}>
              <strong>{stop.title}</strong><SlotChange stop={stop}/>
            </Link>)}
          </details>}
        </div>
        <div className="tm-stack tm-agenda-panel">
          <section className="tm-stack tm-today-agenda">
            <div className="tm-section-line">
              <div className="tm-agenda-heading"><h2 aria-live="polite">{otherDay && selectedDay?t(selectedDay<today?'Lịch ngày':'Xem trước ngày')+' '+formatDate(selectedDay): active ? t("Lịch hôm nay") : finished && !outline.length ? t("Nhìn lại hành trình") : outline.length ? (outline[0].date ? t('Lịch ngày')+' ' + formatDate(outline[0].date) : t('Ngày')+' ' + outline[0].dayIndex) : t("Lên lịch cùng nhau")}</h2>
                {withoutTime>0 && <small>{sequenceOnly?t('Chưa xếp giờ'):locale==='en-GB'
                  ? `${withoutTime} ${withoutTime===1?'stop':'stops'} without a time`
                  : `${withoutTime} điểm chưa xếp giờ`}</small>}
              </div>
              {(otherDay || next || finished || (active && !stops.length && editable) || !plan.trip.startDate) && <Link className="tm-inline-action" to={otherDay?'/trips/'+plan.trip.id+'/planner?day='+selectedDay:plannerPath}>{t("Xem lịch trình")}</Link>}
            </div>
            {firstDay && lastDay && selectedDay && !carryOnly && firstDay<lastDay &&
              <AgendaDates start={firstDay} end={lastDay} selected={selectedDay} today={today} onSelect={day=>browseDay({trip:plan.trip.id,today,day})}/>}
            {reviewEnabled && liveDay && editable && remaining.some(row=>row.time && row.date===today && !liveIds.has(row.id)) &&
              <Link className="tm-inline-action tm-today-delay" to={plannerPath+'&delay=1'}>{t('Báo trễ giờ')}</Link>}
            <TodayError error={skip.error} reload={reloadPlan}/>
            {dailyStops.length ? <ol className="tm-today-timeline" data-sequence={sequenceOnly || undefined}>{dailyStops.map((stop,index) => {
              const thumb=places.data?.items.find(item=>item.id===stop.placeId)?.photo;
              return <li key={stop.id}
              data-stop={visited.has(stop.id) ? 'visited' : liveDay && skipped.has(stop.id) ? 'skipped' : stop.id === next?.id ? 'next' : 'later'}>
              <span className="tm-agenda-slot">
                {stop.time?<time dateTime={stop.time}>{stop.time}</time>:<>
                  <span aria-hidden="true">{sequenceOnly?String(index+1).padStart(2,'0'):'—'}</span>
                  <span className="sr-only">{t('Chưa xếp giờ')}</span>
                </>}
                {liveDay && stop.date!==today && <small>{t('Hôm qua')}</small>}
              </span>
              <Link to={`/trips/${plan.trip.id}/planner?stop=${stop.id}`}>{thumb?<img loading="lazy" width={44} height={44} src={thumb} alt=""/>:stop.placeId && <MapPin size={15} aria-hidden="true"/>}<span>{stop.title}</span></Link>{visited.has(stop.id) ? <Check size={16} /> :
                liveDay && personal.data && plan.trip.state==='OPEN' && (skipped.has(stop.id) ||
                  (next?.id===stop.id && !overdue && !arrivedHere && import.meta.env.VITE_TRIPMATE_SKIP_TODAY!=='off')) ?
                  <button type="button" className="tm-focus-stop tm-skip-today" disabled={visitBusy || personal.refreshing}
                    aria-label={t(skipped.has(stop.id)?'Hoàn tác bỏ qua':'Bỏ qua')+' · '+stop.title}
                    onKeyDown={event=>{if(event.repeat && event.key==='Enter')event.preventDefault()}}
                    onClick={event=>{if(event.detail<=1)void skip.run(stop.id)}}>
                    {t(skipped.has(stop.id)?'Hoàn tác':'Bỏ qua')}
                  </button> :
                liveDay && personal.data && next?.id!==stop.id && <button type="button" className="tm-focus-stop"
                  aria-label={t('Xem điểm')+' · '+stop.title} disabled={check.pending || undo.pending}
                  onClick={()=>{
                    focusAfterSelection.current=true;
                    chooseStop({trip:plan.trip.id,date:today,id:stop.id});
                  }}>{t('Xem')} <ArrowUpRight size={15}/></button>}
              {liveDay && skipped.has(stop.id) && <small className="tm-skipped-label">{t('Bạn đã bỏ qua')}</small>}
            </li>})}</ol> : otherDay ? <p className="tm-muted">{t('Chưa có điểm dừng trong ngày này.')}</p>
              :finished ? <Link className="tm-inline-action" to={`/trips/${plan.trip.id}/expenses`}>{t("Xem lại chi phí")}</Link>
              :liveDay && plan.trip.state==='OPEN' ? (preference.suggest && !preference.globalAsk &&
                <EmptyDayIdea plan={plan} places={places.data?.items}/>)
              : <Link className="tm-inline-action" to="/explore">{t("Tìm nơi muốn ghé để thêm vào chuyến đi")}</Link>}
            {liveDay && personal.data && !overdue && plan.trip.state==='OPEN' && (skippedCount>0 || (next && import.meta.env.VITE_TRIPMATE_SKIP_TODAY!=='off')) &&
              <small role="status" className="tm-muted">{t('Bỏ qua chỉ thay đổi Hôm nay của bạn.')}</small>}
          </section>
          <aside key={plan.trip.id} className="tm-today-rail tm-stack">
          {roadEnabled && !finished && preview.some(stop=>stop.date) && plan.offlineGrant && <RoadDownload key={plan.trip.id+plan.offlineGrant} plan={plan}/>}
          {!finished && !['week','tomorrow','planning'].includes(focus) && plan.preparation && <Preparation plan={plan} clock={clock}/>}
          {personal.data && <TripReminders plan={plan} personal={personal.data} refresh={personal.refresh} reload={reloadPlan} />}
          <section className="tm-today-links">
            <Link to={`/trips/${plan.trip.id}/members`}><UserRoundPlus size={18}/>{t("Bạn đồng hành")}<ChevronRight size={16} aria-hidden="true"/></Link>

            <Link to={`/trips/${plan.trip.id}/expenses`}><Wallet size={18}/>{spend ? t('Đã chi chung')+' · '+spend : t("Ngân sách và chi tiêu")}<ChevronRight size={16} aria-hidden="true"/></Link>
            <Link to={`/trips/${plan.trip.id}/memories`}><Images size={18}/>{checked ? t("Thêm ảnh kỷ niệm") : t("Album chuyến đi")}<ChevronRight size={16} aria-hidden="true"/></Link>
          </section>
          </aside>
        </div>
      </div>}
    </div>
  </section></Activity></>;
}
