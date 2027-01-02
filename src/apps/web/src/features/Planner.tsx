import {usePlaceDirectory,useWorldPlaces} from '@/lib/world';
import {useGlassControls} from '@/components/tripmate/useGlassControls';
import {recordReturn,checkReturn} from '@/lib/returnSignals';
import { usePanelMotion } from '@/components/tripmate/useNavigationMotion';
import '../itinerary.css';
import './dayAgenda.css';
import './dayPostcard.css';
import {DayPostmark} from './DayPostmark';
import {DayLandscape} from './DayLandscape';
import {CoverPalette,DayTicket} from './DayTicket';
import {readInk,rememberInk} from './dayCover';
import {useSelectionSlide} from '@/components/tripmate/useSelectionSlide';
import '../activity-form.css';
import {estimateTripTime,useTripClock} from './useTripClock';
import {localDate} from './journey';
import {dayChoices,nearbyBackup} from './daySuggestion';
import {DayPreferenceMenu,DayPreferenceStatus,RestDay,useDayPreferences} from './DayPreferences';
import {DataSuggestions} from './DataSuggestions';
import {Alternative} from './Alternative';
import {DelayDay} from './DelayDay';
import type {IntentTask} from './assistant/intentCounter';
import {DayAssistant} from './assistant/SmartPlanner';
import type {PauseDraft} from './assistant/itineraryAdvice';
import {copyModes} from '@/lib/guidePlan';
import {Preparation} from './Preparation';
import { TeamIdeas } from './IdeaDiscussion';
import { TripRounds } from './TripRounds';
import { LeaveTrip } from './LeaveTrip';
import { ArrangeDay, type DayDraft } from './ArrangeDay';
import { CalendarEditor } from './CalendarEditor';
import {clock as timeLabel} from './visitTiming';
import { minuteOfDay, maxTripDays, lastTripDate } from '@tripmate/api-contract';
import { onlineMaps } from '@/lib/mapServices';
import { companionEnabled } from '@/lib/companion';
import { reviewEnabled, budgetStatus } from './dayReview';
import { DayReview } from './DayReviewPanel';
import { VisitFields, hoursText } from './VisitFields';
import { ClockNotice, SlotNotice } from './SlotNotice';
import { ClockChoice, occurrenceLabel, repeatedTimes } from './ClockChoice';
import {compareTripTime} from './todayTiming';
import { inspectSlot, localClockIssue, visitPlan, type VisitPlan } from '@tripmate/api-contract';
import {replaceStop,stopLabel} from './stopIdentity';
import {ListedVisit} from './CafeFacts';
import { PinPicker } from './PinPicker';
import { OptimizeDay } from './OptimizeDay';
import {routeKey,type RouteQuote} from './delayRoads';
import type { TimedVisit } from './optimize';
import { distance, modeName, travelTime, useDriving, type Point } from './driving';
import { StopSearch, parsePin } from './StopSearch';
import { ProposalPhoto } from './ProposalPhoto';
import { SlotChange } from './SlotChange';
import { DayRail } from './DayRail';
import { useAddressField } from './useAddressField';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { useLanguage, useTranslate } from '@/lib/language';
import { DestinationMatches } from '@/components/tripmate/DestinationMatches';
import { searchText } from '@tripmate/api-contract/search';
import { createPortal } from 'react-dom';
import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { DockHost } from '@/components/tripmate/useDock';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, ArrowRight, Search, RefreshCw, Clock3, CloudRain, TimerReset, SlidersHorizontal, Flag, Car, Footprints, Motorbike, ChevronDown, StickyNote, MapPinPlus, Route, Lightbulb, MapPin, Layers, Trash2, TriangleAlert, CalendarDays, Ellipsis, LockKeyhole, LockKeyholeOpen, Undo2, Map as MapIcon, Plus, Wallet, X } from 'lucide-react';
import type { z } from 'zod';
import {VisitConsent,useProposalVisits} from './VisitConsent';
import { visitsFor } from '@tripmate/api-contract/journey';
import type { suggestion } from '@tripmate/api-contract/journey';
import { useSharedBudget } from './useSharedBudget';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { More, ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { api, operationKey, TripMateError, useMutation, usePaged, useVisiblePages, useResource } from '@/lib/api';
import { hasPlanChanges } from './plannerChanges';
import { useWorkspace, type PlannerDraft, type PlannerFields } from '@/state/workspace';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { TravelMap, useSideMap } from './TravelMap';
import { applyTrip, mapEmbed, type PersonalTrip, type Stop, type TripMutation, type TripResult } from './journey';
import { useTrip } from './Trips';
import { money } from './Expenses';

type Suggestion = z.infer<typeof suggestion>;
type MapPlace = CatalogPlace & { coordinates?: [number, number] | null };
const modeIcons={auto:Car,pedestrian:Footprints,motorcycle:Motorbike};
const displayDay = () => new Intl.DateTimeFormat(document.documentElement.lang === 'en' ? 'en-GB' : 'vi', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const dayLabel = (day: string) => day.startsWith('Ngày') ? day.replace('Ngày',document.documentElement.lang === 'en' ? 'Day' : 'Ngày') : displayDay().format(new Date(day));
const inspectorQuery = '(min-width: 1200px)';
function subscribeInspector(callback: () => void) {
  const media = matchMedia(inspectorQuery);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function LinkedDay({ stop }: { stop: Stop }) {
  const t = useTranslate();
  const date = stop.date || (stop.dayIndex ? 'Ngày ' + stop.dayIndex : '');
  return <small className="tm-linked-day">{date ? dayLabel(date) : t("Chưa chọn ngày")}</small>;
}

function DayStartPlace({scope,places,used,destination,suggest,automatic,prepare,pick}:{scope:string;places:CatalogPlace[];used:Set<string>;destination:string;suggest:boolean;automatic:boolean;prepare:boolean;pick:(place:CatalogPlace,suggested:boolean,note?:string)=>void}){
  const t=useTranslate();
  const en=useLanguage(state=>state.language==='en');
  const selected=useWorkspace(state=>state.dayIdeas[scope]);
  const [query,search]=useState('');
  const field=useRef<HTMLInputElement>(null);
  const saved=usePaged<{kind:string;id:string;available:boolean}>(automatic || query.trim() ? '/v1/saved?kind=place' : null);
  const savedIds=new Set(saved.items.filter(row=>row.available && row.kind==='place').map(row=>row.id));
  const nearby=dayChoices(places,destination,used,savedIds);
  // Explicit searches can include another city and return visits. Keep those
  // distinct from automatic ideas, which only offer places outside the plan.
  const term=searchText(query.trim());
  const results=term ? [...nearby,...places.filter(item=>!nearby.includes(item))]
    .filter(item=>searchText(item.name+' '+item.destination+' '+t(item.category)).includes(term)).slice(0,5) : [];
  const placeholder=en?'Find a place':'Tìm địa điểm';
  const clear=()=>{search('');field.current?.focus()};
  // The visitor may browse alternatives. Nothing is added until the activity editor is saved.
  const options=suggest ? nearby : nearby.filter(place=>savedIds.has(place.id));
  const index=Math.max(0,options.findIndex(p=>p.id===selected));
  const place=options[index];
  const backup=prepare && automatic && !term && !saved.loading && !saved.error && nearbyBackup(place,options,savedIds,en);
  const title=place && savedIds.has(place.id) ? t('Đã lưu') : t('Gợi ý từ TripMate');
  return <div className="tm-agenda-browse">
    <div className="tm-agenda-search">
      <Search size={18} aria-hidden/>
      <input ref={field} type="search" placeholder={placeholder} aria-label={placeholder} value={query}
        onChange={event=>search(event.currentTarget.value)}
        onKeyDown={event=>{
          if(event.nativeEvent.isComposing)return;
          if(event.key==='Escape' && query){event.preventDefault();event.stopPropagation();clear()}
          if(event.key==='ArrowDown' && results.length){
            event.preventDefault();
            event.currentTarget.closest('.tm-agenda-browse')?.querySelector<HTMLButtonElement>('.tm-agenda-results button')?.focus();
          }
        }}/>
      {query && <button type="button" aria-label={t('Xóa tìm kiếm')} onClick={clear}><X size={17}/></button>}
    </div>
    {term ? <div className="tm-agenda-results">
      {results.map(item=><button type="button" key={item.id} onClick={()=>pick(item,false)}>
        {item.photo ? <img src={item.photo} alt="" width={48} height={48}/> : <MapPin size={18} aria-hidden/>}
        <span>{item.name}<small>{item.destination}{used.has(item.id) && (en?' · In this trip':' · Đã có trong chuyến')}</small></span>
        <Plus size={18} aria-hidden/>
      </button>)}
      {!results.length && <p role="status">{en?'No matches. Use Add activity to enter a name manually.':'Chưa tìm thấy. Chọn Thêm hoạt động để tự nhập tên.'}</p>}
    </div> : automatic && !saved.loading && place && <div className="tm-day-choice" data-stationery={companionEnabled||undefined}>
    <button type="button" className="tm-schedule-idea tm-start-saved" data-photo={!!place.photo} onClick={()=>{recordReturn('opened');pick(place,true);}}
      aria-label={title+' · '+place.destination+' · '+place.name+' · '+(en?'Add activity':t('Thêm hoạt động'))}>
      {place.photo && <img key={place.id} src={place.photo} alt="" loading="lazy" width={480} height={245}/>}
      <span aria-live="polite" aria-atomic="true"><small>{title} · {place.destination}</small>{place.name}</span>
      <b><Plus size={16} aria-hidden/>{en?'Add':'Thêm'}</b>
    </button>
    {options.length>1 && <button type="button" className="tm-icon-button"
      onClick={()=>useWorkspace.setState(s=>({dayIdeas:{...s.dayIdeas,[scope]:options[(index+1)%options.length].id}}))}>
      <RefreshCw size={15} aria-hidden/>{en?'Another place':'Gợi ý khác'}
    </button>}
    {backup && <div className="tm-private-backup" key={backup.place.id}>
      <DayPostmark/>
      <div className="tm-postcard-copy">
        <small><LockKeyhole size={13} aria-hidden/>{en?'Your backup':'Dự phòng riêng'}</small>
        <strong>{backup.place.name}</strong>
        <span>{backup.distance} {en?'in a straight line':'đường thẳng'}</span>
      </div>
      <button type="button" onClick={()=>pick(place,true,backup.note)}>
        {en?'View private draft':'Xem bản nháp riêng'}<ArrowRight size={17} aria-hidden/>
      </button>
    </div>}
    </div>}
  </div>;
}

function SavedStops({places,pick}:{places:CatalogPlace[];pick:(place:CatalogPlace)=>void}){
  const t=useTranslate();
  const saved=usePaged<{kind:string;id:string;available:boolean}>('/v1/saved?kind=place');
  const choices=saved.items.flatMap(row=>row.available && row.kind==='place'?places.filter(p=>p.id===row.id):[]);
  if(!choices.length && !saved.cursor)return null;
  return <details className="tm-saved-stops">
    <summary>{t("Đã lưu")}</summary>
    {choices.map(place=><button type="button" className="tm-place-match" key={place.id} onClick={()=>pick(place)}>
      <img src={place.photo} alt=""/>{place.name} · {place.destination}
    </button>)}
    <More cursor={saved.cursor} pending={saved.more.pending} onMore={()=>void saved.more.run(undefined)}/>
  </details>;
}

function StopRow({ stop, open, active, photo, idea, metadata, linked,tripId,upcoming }: { upcoming?: boolean; tripId:string; linked?: boolean; stop: Stop; open?: () => void; active?: boolean; photo?: string; idea?: boolean; metadata?: string }) {
  const t = useTranslate();
  const [showChange,setShowChange]=useState(false);
  const priority=stop.priority && <small className="tm-stop-priority"><Flag size={13} aria-hidden="true"/>{t('Ưu tiên của nhóm')}</small>;
  const [failedImage,failImage]=useState<string>();
  const banner=photo && photo!==failedImage && !("photoSuggestionId" in stop && stop.photoSuggestionId) ? photo : undefined;
  const content = idea ? <>
    {"photoSuggestionId" in stop && stop.photoSuggestionId ? <ProposalPhoto tripId={tripId} suggestionId={stop.photoSuggestionId}/> : photo ? <img className="tm-plan-thumb" src={photo} alt="" /> :
      <span className="tm-idea-icon"><Lightbulb aria-hidden="true" /></span>}
    <span><strong>{stop.title}</strong>{priority}<small>{metadata && metadata !== stop.title ? metadata : stop.sharedNote || t("Chưa chọn ngày")}</small></span>
  </> : <>
    {stop.time && <time className="tm-tabular-nums">{stop.time}</time>}
    <span className="tm-waypoint-body" data-scenic={!!banner}>
    {banner && <img className="tm-waypoint-photo" src={banner} alt="" loading="lazy" onError={()=>failImage(banner)}/>}
    <span className="tm-stop-description">
      {upcoming && <small className="tm-stop-next">{t('Tiếp theo')}</small>}
      {linked && <LinkedDay stop={stop}/>}<strong>{stop.title}</strong>{priority}<SlotChange stop={stop} compact/>
      {(stop.location || metadata) && (stop.location || metadata) !== stop.title && <small>{stop.location && parsePin(stop.location) ? t("Đã ghim") : stop.location || metadata}</small>}
      {stop.timeLocked && <small>{t('Đã cố định giờ')}</small>}
      {stop.visit && <small className="tm-stop-hours"><Clock3 size={13} aria-hidden="true"/>
        {stop.visit.minutes} {t('phút')}{stop.visit.windows && ' · '+(hoursText(stop.visit)||t('Đóng cả ngày'))}</small>}
      {stop.sharedNote && <small className="tm-stop-shared">{stop.sharedNote}</small>}
    </span>
    {"photoSuggestionId" in stop && stop.photoSuggestionId ? <ProposalPhoto tripId={tripId} suggestionId={stop.photoSuggestionId}/> :
      null}
    </span>
  </>;
  const props = { 'aria-current': linked ? 'location' as const : undefined, className: 'tm-plan-row', 'data-current': active, 'data-idea': idea, 'data-untimed': !idea && !stop.time };
  if(!open && !idea && 'previousSlot' in stop && stop.previousSlot)return <>
    <button {...props} type="button" aria-haspopup="dialog" onClick={()=>setShowChange(true)}>
      <span className="sr-only">{t("Chi tiết")} </span>{content}
    </button>
    {showChange && <Modal sheet title={stop.title} close={()=>setShowChange(false)} className="tm-change-preview">
      <div className="tm-stack">
        <SlotChange stop={stop}/>
        {stop.location && !parsePin(stop.location) && <p>{stop.location}</p>}
        {stop.sharedNote && <p>{stop.sharedNote}</p>}
        {stop.placeId && <Link className="tm-button" to={`/places/${stop.placeId}`}>{t('Xem địa điểm')}</Link>}
      </div>
    </Modal>}
  </>;
  return open ? <button {...props} type="button" aria-pressed={Boolean(active)}
    onClick={open}><span className="sr-only">{t("Chi tiết")} </span>{content}</button> : stop.placeId ? <Link {...props} to={`/places/${stop.placeId}`}>{content}</Link> : <div {...props} tabIndex={-1}>{content}</div>;
}

type ConflictField = { label: string; server: string; draft: string };
function ConflictVersion({ title, fields, version }: { title: string; fields: ConflictField[]; version: 'server' | 'draft' }) {
  const t = useTranslate();
  return <section className="tm-conflict-version tm-card tm-stack">
    <h3>{title}</h3>
    {fields.length ? <dl>{fields.map(field => <div key={field.label} data-changed={field.server !== field.draft}>
      <dt>{t(field.label)}{field.server !== field.draft && <span className="sr-only"> {t("· Có thay đổi")}</span>}</dt>
      <dd>{field[version] || '—'}</dd>
    </div>)}</dl> : <p className="tm-muted">{t("Không có hoạt động này trong bản hiện tại.")}</p>}
  </section>;
}

function stopFields(stop: Stop | undefined, privateNote: string): PlannerFields {
  return {
    occurrence:stop?.occurrence,
    priority:!!stop?.priority, visit:stop?.visit, title: stop?.title ?? '', time: stop?.time ?? '', date: stop?.date ?? '',
    dayIndex: stop?.date ? '' : stop?.dayIndex?.toString() ?? '',
    placeId: stop?.placeId ?? '', location: stop?.location ?? '', coordinates:stop?.coordinates, privateNote, sharedNote: stop?.sharedNote ?? '',
  };
}

// Keep intentional edits, including empty strings. Untouched fields should
// never overwrite a change made by another editor while this sheet was open.
function rebaseStop(draft: PlannerDraft, latest: PlannerFields, useLatestNote: boolean): Partial<PlannerDraft> {
  const base = draft.base;
  if (!base) return { base: latest };
  const sameMode = !(base.date && latest.dayIndex || base.dayIndex && latest.date);
  return {
    base: latest,
    ...(draft.priority === base.priority && { priority:latest.priority }),
    ...(draft.title === base.title && { title: latest.title }),
    ...(draft.sharedNote === base.sharedNote && { sharedNote: latest.sharedNote }),
    ...((useLatestNote || draft.privateNote === base.privateNote) && { privateNote: latest.privateNote }),
    ...(JSON.stringify(draft.visit)===JSON.stringify(base.visit) && {visit:latest.visit}),
    ...(draft.time === base.time && { time: latest.time }),
    ...(draft.time===base.time && draft.date===base.date && draft.occurrence===base.occurrence &&
      {occurrence:latest.occurrence}),
    ...(sameMode && draft.date === base.date && draft.dayIndex === base.dayIndex &&
      { date: latest.date, dayIndex: latest.dayIndex }),
    ...(draft.placeId === base.placeId && draft.location === base.location && String(draft.coordinates)===String(base.coordinates) &&
      { placeId: latest.placeId, location: latest.location, coordinates:latest.coordinates }),
  };
}

// A missing stop or ballot and revoked membership can both return 404.
// Check once per failed action, even when Activity reconnects the effect.
function usePlannerDenial(error?: Error, reload?: () => void) {
  const { recheck } = useTrip();
  const checked = useRef<Error | undefined>(undefined);
  useLayoutEffect(() => {
    if (!(error instanceof TripMateError) || ![401, 403, 404].includes(error.status) || checked.current === error) return;
    checked.current = error;
    recheck();
    reload?.();
  }, [error, recheck, reload]);
}

function Inspector({ anchor, draft, data, own, places, finished }: {
  anchor?:Point; draft: PlannerDraft; data: TripResult; own: ReturnType<typeof useResource<PersonalTrip>>;
  places: MapPlace[]; finished: (day: string | null) => void;
}) {
  const t = useTranslate();
  const desktop = useSyncExternalStore(subscribeInspector, () => matchMedia(inspectorQuery).matches, () => false);
  const [locationOpen,setLocationOpen]=useState(!!draft.editLocation);
  const [askDiscard,confirmDiscard]=useState(false);
  const english=useLanguage(state=>state.language==='en');
  // Give the nested picker its own Back step, without putting a search,
  // address or the user's draft in browser history.
  const route=useLocation();
  const navigate=useNavigate();
  const [pinLayer]=useState(operationKey);
  const [pinQuery,rememberPinQuery]=useState('');
  const choosing=route.state?.pinLayer===pinLayer;
  const openPin=()=>navigate(route.pathname+route.search+route.hash,{
    state:{...route.state,pinLayer},preventScrollReset:true,
  });
  const closePin=()=>{if(choosing)navigate(-1)};
  const editorForm = useId();
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const setPlanner = useWorkspace(state => state.setPlanner);
  const [conflict, setConflict] = useState(false);
  const [noteChoice, chooseNote] = useState<{ revision: number; latest: boolean }>();
  const personal = !!draft.personal;
  const setPersonal = (personal: boolean) => setPlanner(draft.tripId, { inspector: { ...draft, personal } }, draft.operationId);

  const [removing, setRemoving] = useState(false);
  const panel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!desktop || !panel.current) return;
    const opener = document.activeElement;
    const node = panel.current;
    node.querySelector<HTMLInputElement>('.tm-writing-title input')?.focus();
    return () => {
      if (node.contains(document.activeElement) && opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [desktop]);
  useLayoutEffect(() => {
    const node = panel.current;
    const grid = node?.parentElement;
    if (!desktop || conflict || !node || !grid) return;
    const fit = () => {
      const top = Math.max(12, grid.getBoundingClientRect().top);
      node.style.setProperty('--tm-inspector-room', Math.max(220, window.innerHeight - top - 12) + 'px');
    };
    fit();
    const observer = new ResizeObserver(fit);
    for (const landmark of grid.closest('#main-content')?.querySelectorAll('.tm-trip-header, .tm-plan-toolbar') ?? []) observer.observe(landmark);
    window.addEventListener('resize', fit);
    window.addEventListener('scroll', fit, { passive: true });
    return () => { observer.disconnect(); window.removeEventListener('resize', fit); window.removeEventListener('scroll', fit); };
  }, [desktop, conflict]);
  // Resolve the conflict against the same calendar and grant as the editor.
  const { refresh, refreshing } = useTrip();
  const newer: Stop | undefined = data.activities.find(stop => stop.id === draft.activityId);
  const existing = !!newer;
  const unchanged = existing && draft.base && !hasPlanChanges(draft, draft.base);
  const removed = !!draft.base && !existing;
  const [deleteId] = useState(operationKey);
  const [attempt, setAttempt] = useState('');
  const change = (fields: Partial<typeof draft>) => setPlanner(draft.tripId, { inspector: { ...draft, operationId: operationKey(),
    ...(((fields.time!==undefined && fields.time!==draft.time) || (fields.date!==undefined && fields.date!==draft.date)) && {occurrence:undefined}),
    ...fields } }, draft.operationId);
  const address = useAddressField(draft.location ?? '', location => change({ location, placeId: '', coordinates:parsePin(location) }));
  const locked=!!newer?.timeLocked;
  const changedLock=locked && (draft.time!==newer.time || draft.occurrence!==newer.occurrence || (draft.date || null)!==newer.date ||
    (!draft.date && Number(draft.dayIndex)!==newer.dayIndex) || (draft.visit?.minutes??60)!==(newer.visit?.minutes??60));
  const check=inspectSlot(data.activities,{...draft,id:draft.activityId,dayIndex:Number(draft.dayIndex)||null},data.trip.timezone);
  const finishMinute=draft.time ? minuteOfDay(draft.time)+(draft.visit?.minutes??60) : 0;
  const gap=check.clockIssue==='gap' && (newer?.time!==draft.time || newer?.date!==draft.date);
  const options=companionEnabled && check.clockIssue==='repeated' ? repeatedTimes(data.trip.timezone,draft.date,draft.time) : [];
  const needsOccurrence=options.length>1 && !locked && !options.some(instant=>instant===draft.occurrence);
  const visits=newer?.placeId===draft.placeId?[]:visitsFor(data.activities,draft.placeId,draft.activityId);
  const repeated=visits[0];
  const [acceptedVisit,acceptVisit]=useState('');
  const visitToken=JSON.stringify([data.trip.revision,draft.activityId,repeated?.id]);
  const invalidFields = !!draft.replacement || (!!repeated && acceptedVisit!==visitToken) || changedLock || gap || needsOccurrence || (!draft.placeId && address.excess > 0) || !visitPlan.optional().safeParse(draft.visit).success;
  const apply = useMutation(async (action: 'save-stop' | 'remove-stop') => {
    const base = { stopId: draft.activityId, operationId: action === 'remove-stop' ? deleteId : draft.operationId, baseRevision: draft.baseRevision };
    const input: TripMutation = action === 'remove-stop' ? { action, ...base } : {
      action, ...base, repeatOf:repeated?.id, privateNote: draft.privateNote,
      fields: {
        ...(options.length>1 && draft.occurrence!==undefined && {occurrence:draft.occurrence}),
        ...(!!draft.priority!==!!draft.base?.priority && {priority:draft.priority}),
        ...(draft.visit && {visit:draft.visit}), title: draft.title, time: draft.time || null, date: draft.date || null, placeId: draft.placeId || null, ...(!draft.placeId && address.label && {location:address.label,...(draft.coordinates && {coordinates:draft.coordinates})}),
        dayIndex: Number(draft.dayIndex) || null, sharedNote: draft.sharedNote,
      },
    };
    try { return await applyTrip(draft.tripId, input, true); }
    catch (error) {
      if (error instanceof TripMateError && error.status === 409) { setRemoving(false); chooseNote(undefined); setConflict(true); refresh(); }
      throw error;
    }
  });
  usePlannerDenial(apply.error);
  useLayoutEffect(() => {
    if (attempt !== draft.operationId || !(apply.error instanceof TripMateError)) return;
    if (['plan-size-limit','private-size-limit','trip-activity-limit'].includes(apply.error.code)) {
      document.getElementById(editorForm)?.querySelector(':scope > [role="alert"]')
        ?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }, [apply.error, attempt, draft.operationId, editorForm]);
  // A failed removal must never relabel the editor's save button as a retry.
  const deleteError = attempt === deleteId ? apply.error : undefined;
  const uncertainDelete = !!deleteError && (!(deleteError instanceof TripMateError) || deleteError.status >= 500);
  const checkingDelete = !removing && uncertainDelete && refreshing;
  const selected = useWorldPlaces([draft.placeId]);
  function openRemoval() {
    if (deleteError) setAttempt('');
    setRemoving(true);
  }
  function dismissRemoval() {
    setRemoving(false);
    if (uncertainDelete) refresh();
  }
  const close = () => setPlanner(draft.tripId, { inspector: undefined }, draft.operationId);
  function requestClose(){
    if(apply.pending)return;
    const dirty=draft.base?hasPlanChanges(draft,draft.base):
      !!(draft.title||draft.location||draft.placeId||draft.time||draft.privateNote||draft.sharedNote||draft.visit||draft.priority);
    if(dirty)confirmDiscard(true);else close();
  }
  // A copy must not inherit visits or private notes belonging to the old ID.
  // Changing the key remounts the editor. Only a later submit writes the copy.
  const copyDraft = () => change({ activityId: crypto.randomUUID(), base: undefined, baseRevision: data.trip.revision });
  const copyButton = <button type="button" className="tm-button tm-primary" disabled={refreshing || apply.pending}
    onClick={copyDraft}>{t("Tạo bản sao từ nháp")}</button>;
  async function submit(action: 'save-stop' | 'remove-stop') {
    if (removed || checkingDelete || (action === 'save-stop' && (removing || invalidFields || unchanged))) return;
    setAttempt(action === 'remove-stop' ? deleteId : draft.operationId);
    if (await apply.run(action)) {
      if(action==='save-stop' && !draft.base && draft.suggestedPlaceId && draft.placeId===draft.suggestedPlaceId)
        recordReturn('suggestion',draft.tripId+'/'+draft.activityId);
      if (useWorkspace.getState().plannerViews.get(draft.tripId)?.inspector?.operationId !== draft.operationId) return;
      close();
      if (mounted.current) finished(action === 'remove-stop' ? null : draft.date || (draft.dayIndex ? 'Ngày ' + draft.dayIndex : ''));
    }
  }
  if (conflict) {
    const latest = newer && own.data && stopFields(newer, own.data.stopNotes[draft.activityId] ?? '');
    const differentNotes = latest && draft.base && draft.base.privateNote !== draft.privateNote &&
      draft.base.privateNote !== latest.privateNote && latest.privateNote !== draft.privateNote;
    const choice = noteChoice?.revision === data.trip.revision ? noteChoice.latest : undefined;
    const placeName = (id: string | null | undefined) => id ? places.find(place => place.id === id)?.name ?? id : '';
    const day = (date: string | null | undefined, index: string | number | null | undefined) => date || (index ? `${t('Ngày')} ${index}` : '');
    const describeVisit=(v?:VisitPlan)=>v?v.minutes+' '+t('phút')+' · '+(v.windows?hoursText(v)||t('Đóng cả ngày'):t('Chưa xác nhận')):'';
    const fields: ConflictField[] = [
      {label:'Ưu tiên của nhóm',server:newer?.priority?t('Có'):t('Không'),draft:draft.priority?t('Có'):t('Không')},
      {label:'Thời lượng',server:describeVisit(newer?.visit),draft:describeVisit(draft.visit)},
      { label: 'Hoạt động', server: newer?.title ?? '', draft: draft.title },
      { label: 'Ngày', server: day(newer?.date, newer?.dayIndex), draft: day(draft.date, draft.dayIndex) },
      { label: 'Giờ', server: newer?.time ?? '', draft: draft.time },
      { label: 'Địa điểm', server: newer?.location || placeName(newer?.placeId), draft: draft.location || placeName(draft.placeId) },
      { label: 'Ghi chú chung', server: newer?.sharedNote ?? '', draft: draft.sharedNote },
    ];
    return <Modal title={removed ? t("Hoạt động đã bị xóa") : t("Lịch trình đã thay đổi")} emblem={<TriangleAlert size={30} aria-hidden="true" />} className="tm-dialog-conflict" sheet close={() => setConflict(false)} footer={<>
      <button type="button" className="tm-button" onClick={() => setConflict(false)}>{t("Giữ bản nháp")}</button>
      {removed ? copyButton : <button type="button" className="tm-button tm-primary" disabled={refreshing || (!!newer && !latest) || (!!differentNotes && choice === undefined)} onClick={() => {
        change({ baseRevision: data.trip.revision, ...(latest && rebaseStop(draft, latest, !!choice)) });
        setConflict(false);
      }}>{t("Dùng bản mới làm mốc")}</button>}
    </>}>
      <div className="tm-stack">
        <p className="tm-muted tm-conflict-intro">{removed
          ? t("Bản sao sẽ là hoạt động mới, không kèm lượt ghé thăm cũ. Bạn có thể kiểm tra trước khi lưu.")
          : t("Dùng bản mới làm mốc sẽ cập nhật những mục bạn chưa sửa. Kiểm tra lại trước khi lưu.")}</p>
        <Message loading={refreshing || (!!newer && own.loading)} error={newer && own.error} retry={own.refresh} />
        {!refreshing && differentNotes && latest ? <details className="tm-note-choice">
          <summary><strong>{t("Ghi chú riêng cũng đã được sửa ở nơi khác.")}</strong> {t("Chọn ghi chú để giữ")}</summary>
          <fieldset className="tm-stack">
            <legend>{t("Chỉ mình tôi")}</legend>
            {[true, false].map(server => <label className="tm-check" key={String(server)}>
              <input type="radio" name="private-version" checked={choice === server}
                onChange={() => chooseNote({ revision: data.trip.revision, latest: server })} />
              {server ? t("Bản hiện tại") : t("Bản nháp")}
              <span>{(server ? latest.privateNote : draft.privateNote) || t("Không có ghi chú")}</span>
            </label>)}
          </fieldset>
        </details> : draft.privateNote && draft.privateNote !== draft.base?.privateNote && <p className="tm-muted">{t("Ghi chú chỉ mình tôi được giữ trong bản nháp.")}</p>}
        <div className="tm-conflict-columns">
          {!refreshing && !removed && <ConflictVersion title={`${t('Bản hiện tại')} · #${data.trip.revision}`} fields={newer ? fields : []} version="server" />}
          <ConflictVersion title={`${t('Bản nháp')} · #${draft.baseRevision}`} fields={fields} version="draft" />
        </div>
      </div>
    </Modal>;
  }
  const cover = places.find(place => place.id === draft.placeId) ?? selected.find(row=>row.id===draft.placeId);
  const basePlace=places.find(p=>p.id===draft.base?.placeId);
  const oldName=draft.replacement?.name || cover?.name || stopLabel(draft.location??'') || basePlace?.name || stopLabel(draft.base?.location??'');
  const choosePlace=(place:Pick<CatalogPlace,'id'|'name'>)=>{
    change(replaceStop(draft,oldName,{name:place.name,placeId:place.id}));
    setLocationOpen(false);
  };
  function chooseAddress(label:string,point:Point){
    change(replaceStop(draft,draft.replacement?.name || cover?.name || basePlace?.name || stopLabel(draft.base?.location??''),
      {name:stopLabel(label),label,coordinates:point}));
  }
  const previousDay = data.trip.startDate
    ? !draft.date && draft.dayIndex ? dayLabel('Ngày ' + draft.dayIndex) : ''
    : draft.date ? dayLabel(draft.date) : '';
  const limit = data.trip.startDate && (data.trip.automaticEnd || !data.trip.endDate)
    ? [lastTripDate(data.trip.startDate), data.trip.endDate ?? ''].sort()[1] : data.trip.endDate;
  const outsideTrip=!!(draft.dayIndex && (!Number.isInteger(Number(draft.dayIndex)) || Number(draft.dayIndex)<1 || Number(draft.dayIndex)>maxTripDays)) ||
    !!(draft.date && ((data.trip.startDate && draft.date<data.trip.startDate) || (limit && draft.date>limit)));
  const needsDay = outsideTrip || !!previousDay || (!!draft.time && !draft.date && !draft.dayIndex);
  const editor =
    <form className="tm-form tm-activity-note" id={editorForm} onSubmit={event => { event.preventDefault(); if (!needsDay) void submit('save-stop'); }}>
      {removed && <small role="status">{t("Hoạt động đã bị xóa")}. {t("Bản sao sẽ là hoạt động mới, không kèm lượt ghé thăm cũ. Bạn có thể kiểm tra trước khi lưu.")}</small>}
      <label className="tm-writing-title">{t("Hoạt động")}<input placeholder={t("Ví dụ, ăn sáng")} value={draft.title} onChange={event => change({title:event.target.value,customTitle:true,replacedTitle:undefined,suggestedTitle:undefined})} maxLength={120} required /></label>
      {draft.replacedTitle && <button className="tm-inline-action tm-restore-title" type="button"
        onClick={()=>change({title:draft.replacedTitle,customTitle:true,replacedTitle:undefined,suggestedTitle:draft.title})}>
        {english?'Keep previous title':'Giữ tên cũ'} · {draft.replacedTitle}
      </button>}
      {draft.suggestedTitle && draft.title!==draft.suggestedTitle && <button type="button" className="tm-inline-action tm-restore-title"
        onClick={()=>change({title:draft.suggestedTitle,customTitle:false,replacedTitle:draft.title,suggestedTitle:undefined})}>
        {english?'Use place name':'Dùng tên địa điểm'} · {draft.suggestedTitle}
      </button>}
      {newer && (newer.time ?? '')===draft.time && <SlotChange stop={newer}/>}
      {newer && (newer.time ?? '')!==draft.time && <small role="status">
        {newer.time && draft.time?<><del>{newer.time}</del> → <ins>{draft.time}</ins></>:
          draft.time?t('Đã xếp giờ')+' '+draft.time:t('Đã bỏ giờ')+' '+newer.time}
      </small>}
      {locked && <div className="tm-locked-notice" role="status">
        <LockKeyhole size={16}/> {t('Mở khóa giờ trên lịch chung trước khi thay đổi.')}
        {changedLock && <button type="button" className="tm-inline-action" onClick={()=>change({
          date:newer.date??'',time:newer.time??'',dayIndex:newer.date?'':String(newer.dayIndex),occurrence:newer.occurrence,
          visit:{...draft.visit,minutes:newer.visit?.minutes??60},
        })}>{t('Dùng giờ đã khóa')} · {newer.time}</button>}
      </div>}
      <DayRail visit={draft.visit} title={draft.title} setTime={time=>change({time})} data={data} time={draft.time} occurrence={draft.occurrence} exclude={draft.activityId} disabled={locked}
        day={data.trip.startDate && draft.date ? 1+(Date.parse(draft.date)-Date.parse(data.trip.startDate))/86400000 : Number(draft.dayIndex)}
        choose={(n,date)=>change({date,dayIndex:date || !n?'':String(n),...(!n && {time:''})})}
        dateField={data.trip.startDate ? <label>{t("Ngày đi")}<input type="date" disabled={locked} value={draft.date} min={data.trip.startDate} max={limit ?? undefined}
          onChange={event => change({ date: event.target.value, dayIndex: '' })} /></label> :
          <label>{t("Ngày thứ mấy")}<input type="number" disabled={locked} placeholder={t("Chưa xếp lịch")} min={1} max={maxTripDays} value={previousDay ? '' : draft.dayIndex} onChange={event => change({ dayIndex: event.target.value, date: '' })} /></label>}/>
      {previousDay ? <div className="tm-stack" role="alert">
        <small>{t("Ngày cũ")} · {previousDay}. {t("Chọn lại ngày theo lịch mới hoặc bỏ ngày giờ để lưu vào ý tưởng.")}</small>
        <button type="button" className="tm-inline-action" onClick={() => change({ date: '', dayIndex: '', time: '' })}>{t("Bỏ ngày và giờ")}</button>
      </div> : outsideTrip ? <small role="alert">{t("Chọn ngày trong chuyến đi.")}</small> : needsDay && <small role="status">{t("Chọn ngày cho giờ này hoặc bỏ giờ để lưu vào ý tưởng.")}</small>}
      <VisitConsent visits={visits} tripId={data.trip.id} disabled={apply.pending} checked={acceptedVisit===visitToken}
        change={value=>acceptVisit(value?visitToken:'')}/>
      {!needsDay && finishMinute>=1440 && !gap && <small className="tm-overnight" role="status">
        {t('Sang ngày sau')} · {timeLabel(finishMinute-1440)}{!draft.visit && ' · '+t('Tạm tính 60 phút')}
      </small>}
      {!needsDay && options.length>1 && (!locked || draft.occurrence!==undefined) &&
        <ClockChoice zone={data.trip.timezone} date={draft.date} time={draft.time} options={options}
          value={draft.occurrence} change={occurrence=>change({occurrence})} locked={locked || apply.pending}/>}
      {!needsDay && <SlotNotice check={options.length>1 && (!locked || draft.occurrence!==undefined) ? {...check,clockIssue:undefined} : check}
        change={time=>change({time})} disabled={locked || apply.pending}/>}
      {newer?.editorial && <Link className="tm-inline-action" to={'/places/'+newer.editorial.place+'?note='+newer.editorial.note}>
        {t('Xem gợi ý gốc')} · {newer.title}
      </Link>}
      <details className="tm-stop-field" open={locationOpen} onToggle={event=>setLocationOpen(event.currentTarget.open)}>
        <summary><MapPin size={18}/>{t("Địa điểm",1)}
          <span>{cover?.name || (draft.coordinates?t("Đã ghim"):address.label) || t("Chọn địa điểm")}</span><ChevronDown size={17}/></summary>
        <div>
      {cover ? <div className="tm-place-match">
        <img src={cover.photo} alt=""/><Link to={'/places/'+cover.id}>{cover.name} · {cover.destination}</Link>
        <button type="button" className="tm-inline-action tm-replace-place" onClick={()=>change({
          replacement:{name:cover.name,placeId:cover.id,coordinates:draft.coordinates,location:draft.location??''},
          placeId:'',location:'',coordinates:undefined})}>{english?'Change place':'Đổi địa điểm'}</button>
        <button type="button" className="tm-icon-button" aria-label={t("Bỏ địa điểm")} onClick={()=>change({placeId:'',location:'',coordinates:undefined,
          ...(draft.visit?.windows && {priorHours:draft.visit.windows,visit:{minutes:draft.visit.minutes}})})}><X size={18}/></button>
      </div> : <>
        {draft.replacement && <button className="tm-inline-action" type="button" onClick={()=>{
          const {placeId,coordinates,location}=draft.replacement!;
          change({placeId,coordinates,location,replacement:undefined});
        }}>{english?'Keep':'Giữ'} {draft.replacement.name}</button>}
        <label>{t("Địa điểm", 1)}<input placeholder={t("Tên hoặc địa chỉ")} {...address.input}/></label>
        {address.notice}
        {locationOpen && !address.label && <SavedStops places={places} pick={choosePlace}/> }
        {address.label && places.filter(place => searchText(place.name+' '+place.destination).includes(searchText(address.label))).slice(0,3).map(place =>
          <button type="button" key={place.id} className="tm-place-match" onClick={()=>choosePlace(place)}><img src={place.photo} alt=""/>{place.name}</button>)}
        {draft.coordinates ? <div className="tm-actions tm-pin-confirmed">
          <MapPin size={16}/><small>{draft.coordinates.join(', ')}</small>
          <button type="button" className="tm-inline-action" onClick={()=>change({coordinates:undefined})}>{t('Bỏ ghim')}</button>
        </div> : <>
          <DestinationMatches query={address.label} worldPick={choosePlace} pick={chooseAddress}/>
          {onlineMaps && address.label && <StopSearch key={address.label} address={address.label}
            pick={chooseAddress}/>}
        </>}
      </>}
      {onlineMaps && <button type="button" className="tm-inline-action tm-choose-pin" onClick={openPin}>
        <MapPinPlus size={17}/>{cover || draft.coordinates?(english?'Adjust pin':'Chỉnh ghim'):t('Chọn trên bản đồ')}
      </button>}
        </div>
      </details>
      {draft.replacement && <small role="status">{english?'Choose a new place or keep the current one.':'Chọn địa điểm mới hoặc giữ điểm cũ trước khi lưu.'}</small>}
      {draft.coordinates && !draft.placeId && <small role="status">{english?'Custom pin · Hours not verified':'Ghim tự đặt · Chưa xác minh giờ mở cửa'}</small>}
      {draft.priorHours && !draft.visit?.windows && <button type="button" className="tm-inline-action" onClick={()=>change({
        visit:{minutes:draft.visit?.minutes??60,windows:draft.priorHours},priorHours:undefined
      })}>{english?'Use previous hours':'Dùng lại khung giờ cũ'} · {hoursText({minutes:60,windows:draft.priorHours})||t('Đóng cả ngày')}</button>}
      <ListedVisit id={draft.placeId} time={draft.time} date={draft.date} zone={data.trip.timezone} minutes={draft.visit?.minutes??60}/>
      {reviewEnabled && draft.visit?.windows && newer && (newer.date!==(draft.date || null) || (!draft.date && newer.dayIndex!==(Number(draft.dayIndex)||null))) &&
        <small role="status">{t('Ngày đã đổi. Hãy kiểm tra lại khung giờ cho ngày mới.')}</small>}
      <VisitFields applyWindow={!draft.date && !draft.dayIndex?undefined:(visit,time)=>change({visit,...(time && {time})})} locked={locked} time={draft.time} visit={draft.visit} change={visit=>change({visit})}/>
      <details className="tm-stop-field">
        <summary><StickyNote size={18}/>{t('Ghi chú')}<span>{draft.sharedNote && draft.privateNote?t('Chung và riêng'):draft.privateNote?t('Chỉ mình tôi'):draft.sharedNote?t('Cả nhóm'):t('Thêm ghi chú')}</span><ChevronDown size={17}/></summary>
      <div className="tm-plan-notes" data-letter={companionEnabled && personal || undefined}>
        <div className="tm-segments tm-theme-options" role="group" aria-label={t("Phạm vi ghi chú")}>
          <button type="button" aria-pressed={!personal} onClick={() => setPersonal(false)}>{t("Cả nhóm")}</button>
          <button type="button" aria-pressed={personal} onClick={() => setPersonal(true)}><LockKeyhole size={14} aria-hidden="true" /> {t("Chỉ mình tôi")}</button>
        </div>
        {personal ? <textarea key="private" aria-label={t("Chỉ mình tôi")} placeholder={t("Ghi chú riêng tư")} value={draft.privateNote}
          onChange={event => change({ privateNote: event.target.value })} maxLength={2000} rows={3} /> :
          <textarea key="shared" aria-label={t("Ghi chú chung")} placeholder={t("Ghi chú cho cả chuyến đi")} value={draft.sharedNote}
            onChange={event => change({ sharedNote: event.target.value })} maxLength={2000} rows={3} />}
      </div>
      </details>
      <label className="tm-priority-choice"><Flag size={18} aria-hidden="true"/>
        <span>{t('Ưu tiên của nhóm')}<small>{t('Đánh dấu để cả nhóm dễ thấy. Giờ và thứ tự giữ nguyên.')}</small></span>
        <input type="checkbox" checked={!!draft.priority} onChange={event=>change({priority:event.target.checked})}/>
      </label>
      {existing && !locked && <button type="button" className="tm-text-button tm-danger-action" disabled={apply.pending || checkingDelete} onClick={openRemoval}><Trash2 size={16} /> {t("Xóa hoạt động")}</button>}
      {checkingDelete && <Message loading />}
      {!removed && attempt === draft.operationId && !conflict && !removing && <Message error={apply.error} />}
    </form>;
  const footer = <div className="tm-actions tm-plan-save">
    {removed ? copyButton : <button className="tm-button tm-primary" type="submit" form={editorForm} disabled={apply.pending || checkingDelete || needsDay || invalidFields || unchanged || !draft.title.trim()}>
      {attempt === draft.operationId && apply.error instanceof TripMateError && apply.error.status === 503 ? t("Kiểm tra & thử lại") : !draft.date && !draft.dayIndex ? t("Lưu vào ý tưởng") : check.overlaps.length ? t('Vẫn lưu lịch trùng') : existing ? t("Lưu thay đổi") : t("Thêm vào lịch")}
    </button>}
  </div>;
  return <>
    {desktop ? <aside className="tm-card tm-planner-inspector" ref={panel} onKeyDown={event => {
      if (event.key !== 'Escape' || event.nativeEvent.isComposing || event.defaultPrevented || apply.pending || removing || conflict) return;
      if (choosing || askDiscard || !(event.target instanceof Element) || event.target.closest('dialog')) return;
      if (CSS.supports('selector(:open)') && event.target.matches('input:open,select:open')) return;
      // A native Escape cancel must not land on the confirmation just opened
      // by this keydown in the non-modal desktop inspector.
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) requestClose();
    }}>
    <header className="tm-actions tm-page-with-actions"><h3>{t(existing?"Chi tiết hoạt động":"Thêm hoạt động")}</h3>
      <button className="tm-icon-button" type="button" aria-label={t("Đóng chi tiết")} disabled={apply.pending} onClick={requestClose}><X size={18} /></button>
    </header>
    <div className="tm-plan-form-area" data-scroll-region>{editor}</div>
    <footer>{footer}</footer>
  </aside> : <Modal title={existing ? t("Chi tiết hoạt động") : t("Thêm hoạt động")} close={requestClose} sheet
    headerAction={<span className="tm-writing-scope" aria-hidden="true">
      {personal && <LockKeyhole size={14} />}{personal ? t('Chỉ mình tôi') : t('Cả nhóm')}
    </span>}
    className="tm-plan-inspector-sheet" footer={footer}>{editor}</Modal>}
      {askDiscard && <Modal title={english?'Discard unsaved edits?':'Bỏ thay đổi chưa lưu?'} close={()=>confirmDiscard(false)} sheet>
        <p className="tm-muted">{draft.title || t('Thêm hoạt động')}</p>
        <div className="tm-actions">
          <button type="button" className="tm-button tm-primary" onClick={()=>confirmDiscard(false)}>{english?'Keep editing':'Tiếp tục sửa'}</button>
          <button type="button" className="tm-button tm-danger-action" onClick={close}>{english?'Discard changes':'Bỏ thay đổi'}</button>
        </div>
      </Modal>}
      {choosing && <PinPicker initial={draft.coordinates??cover?.coordinates??undefined} anchor={anchor}
        title={draft.coordinates || cover?draft.title:undefined} close={closePin}
        initialQuery={pinQuery} rememberQuery={rememberPinQuery}
        accept={({point,label})=>{
          if(label)chooseAddress(label,point);
          else if(!cover?.coordinates || !cover.coordinates.every((v,i)=>Number(v.toFixed(6))===point[i])){
            change({placeId:'',coordinates:point,location:cover?.name??point.join(', '),replacement:undefined});
          }
          rememberPinQuery('');
          closePin();
        }}/>}
      {removing && !removed && <ConfirmRemoval key={desktop ? "center" : "sheet"} sheet
          title={uncertainDelete ? t("Chưa xác nhận xóa") : t("Xóa hoạt động?")}
          pending={apply.pending} error={uncertainDelete ? undefined : deleteError}
          keep={uncertainDelete ? "Kiểm tra lịch" : undefined} label={uncertainDelete ? "Thử xóa lại" : undefined}
          cancel={dismissRemoval} confirm={() => void submit('remove-stop')}>
          {uncertainDelete ? <span role="alert">{t("Chưa rõ “{title}” đã bị xóa chưa. Kiểm tra lịch để giữ bản nháp mà không gửi lại yêu cầu.")
            .replace('{title}', () => newer?.title ?? draft.title)}</span>
            : <>{t("Hoạt động “")}{newer?.title ?? draft.title}{t("” sẽ bị xóa khỏi lịch trình chung. Nếu giữ lại, bạn có thể tiếp tục sửa bản nháp.")}</>}
      </ConfirmRemoval>}
  </>;
}

export function PlannerPage() {
  const t = useTranslate();
  const en = useLanguage(state=>state.language==='en');
  const { data, refresh, refreshing, readerTools, recheck } = useTrip();
  const { trip, role, activities } = data;
  useEffect(()=>{checkReturn('suggestion',activities.map(row=>trip.id+'/'+row.id));},[activities,trip.id]);
  const places = usePlaceDirectory<MapPlace>(activities.map(stop=>stop.placeId));
  const finance = useSharedBudget(role !== 'VIEWER' ? trip.id : undefined);
  const canEdit = (role === 'OWNER' || role === 'EDITOR') && trip.state === 'OPEN';
  // A successful stop edit updates both the plan and this account's note.
  const own = useResource<PersonalTrip>(canEdit ? `/v1/trips/${trip.id}/private` : null, undefined, false, trip.revision);
  // Re-read the pages containing the ballot after a vote. Carry only
  // the page count, never the old rows or cursor, across this refresh.
  const [votePage, setVotePage] = useState<{ tripId: string; depth: number }>();
  const suggestions = usePaged<Suggestion>(role === 'VIEWER' ? null : `/v1/trips/${trip.id}/suggestions?status=pending`,
    false, votePage?.tripId === trip.id ? votePage.depth : 0);
  const revoked = suggestions.more.error instanceof TripMateError && [401,403,404].includes(suggestions.more.error.status);
  const pendingPlaces = revoked ? [] : suggestions.items.filter(row => row.status === 'pending');
  const queueLabel = pendingPlaces.length
    ? t('{n} đề xuất chờ duyệt', pendingPlaces.length).replace('{n}', String(pendingPlaces.length) + (suggestions.cursor ? '+' : ''))
    : suggestions.error ? t('Thử lại tải đề xuất') : '';
  const setPlanner = useWorkspace(state => state.setPlanner);
  const view = useWorkspace(state => state.plannerViews.get(trip.id));
  const inspector = view?.inspector;
  const actor=useWorkspace(state=>state.actor);
  const [removedStop,rememberRemoved]=useState<{tripId:string;actor:typeof actor;stop:Stop}>();
  const wide=useSideMap();
  const glass=useGlassControls(true,'.tm-toggle-streets');
  const MapButton=glass?.Button ?? 'button';
  const [expandedDay,expandDay]=useState<string>();
  const actionsId=useId();
  const [showOverview,setShowOverview]=useState(false);
  const [compactStops,setCompactStops]=useState(false);
  const [coverInk,setCoverInk]=useState(readInk);
  const [map, setMap] = useState(false);
  const [wholeTrip,setWholeTrip]=useState(false);
  const [picker,setPicker]=useState<{tripId:string;day?:string;point?:Point;stop?:Stop;revision:number}>();
  // A new pin belongs to a day, not to the ordering of its other stops.
  // Only an existing stop carries fields from the captured plan revision.
  if(picker && (!canEdit || picker.tripId!==trip.id))setPicker(undefined);
  const [arrangement,setArrangement]=useState<DayDraft>();
  const [quote,setQuote]=useState<RouteQuote>();
  const [optimization,setOptimization]=useState<{day:TimedVisit[];prior:TimedVisit[];next?:TimedVisit;revision:number;previewAt:number;rejected?:boolean}>();
  const [focusPin, setFocusPin] = useState('');
  const dockHost=useContext(DockHost);
  const [suggest, setSuggest] = useState('');
  const [custom, setCustom] = useState('');
  const address = useAddressField(custom, value => { setCustom(value); setSuggest(''); });
  // The server keeps separate slots for catalog IDs and typed names.
  const typed = address.label.toLowerCase();
  const proposalSlot = (suggest || typed) && JSON.stringify([trip.id, suggest, typed]);
  const duplicate = pendingPlaces.find(row => suggest ? row.placeId === suggest
    : typed && !row.placeId && row.title.toLowerCase() === typed);
  const ballot = useRef<HTMLButtonElement>(null);
  const requestedBallot = useRef<{ slot: string; trigger: HTMLButtonElement } | null>(null);
  const showBallot = () => {
    ballot.current?.focus({ preventScroll: true });
    ballot.current?.scrollIntoView({ block: 'center' });
  };
  useLayoutEffect(() => {
    const request = requestedBallot.current;
    if (!request || suggestions.more.pending) return;
    requestedBallot.current = null;
    if (request.slot === proposalSlot && request.trigger === document.activeElement) showBallot();
  }, [proposalSlot, suggestions.more.pending, suggestions.cursor, duplicate]);
  const [conflictSlot, setConflictSlot] = useState('');
  const morePending = !!proposalSlot && conflictSlot === proposalSlot && !duplicate &&
    (suggestions.loading || !!suggestions.cursor || !!suggestions.error);
  const { state: routeState, key: visit } = useLocation();
  const [params,setParams] = useSearchParams();
  const [backup,showBackup]=useState(()=>params.has('alternative'));
  const [hint,advise]=useState<{id?:string;minutes?:number}>(()=>{
    const n=Number(params.get('delay'));
    const origin=params.get('delayFrom');
    const row=origin && activities.find(item=>item.id===origin && item.time && item.date && item.date===params.get('day'));
    return Number.isInteger(n) && n>=(row?1:2) && n<=720?{minutes:n,...(row && {id:row.id})}:{};
  });
  const [late,setLate]=useState(()=>params.has('delay'));
  const [showDates, setShowDates] = useState(() => params.has('dates') && trip.state === 'OPEN' && (role === 'OWNER' || role === 'EDITOR'));
  const [removeTrip, setRemoveTrip] = useState<{ id: string; operationId: string; baseRevision: number }>();
  const [operationId, setOperationId] = useState(operationKey);
  const dateParam = params.get('day');
  function setDayFocus(day: string, explicit = false) {
    setWholeTrip(false);
    setPlanner(trip.id, { day });
    if (explicit || params.has('stop') || params.has('day') || params.has('dayIndex')) {
      const next = new URLSearchParams(params);
      for (const key of ['stop', 'day', 'dayIndex']) next.delete(key);
      if (trip.startDate) next.set('day', day);
      else next.set('dayIndex', day.slice(5));
      setParams(next, { replace: true, state: routeState });
    }
  }
  const requestedId = params.get('stop') ?? (params.has('ideas') ? routeState?.addedIdea : undefined);
  const requested = activities.find(stop => stop.id === requestedId);
  const previousRevision = (stop?:Stop)=>stop && 'previousSlot' in stop ? stop.previousSlot?.revision : undefined;
  const requestedRevision=previousRevision(requested);
  const linkedIdea = !!requested && !requested.date && !requested.dayIndex;
  const ideasOpen = linkedIdea || params.has('ideas') || (view?.ideasOpen ?? (!!activities.length && activities.every(stop => !stop.date && !stop.dayIndex)));
  function setIdeasOpen(ideasOpen: boolean) {
    setPlanner(trip.id, { ideasOpen });
    if (!ideasOpen && (params.has('ideas') || linkedIdea)) {
      const next = new URLSearchParams(params);
      next.delete('ideas');
      if (linkedIdea) next.delete('stop');
      setParams(next, { replace: true, state: routeState });
    }
  }
  const ideasId = useId();
  const lookup = useWorkspace(state => state.proposalLookup);
  const requestedLookup = lookup && lookup.tripId === trip.id && lookup.key === routeState?.proposalLookup ? lookup : null;
  const seeking = role !== 'VIEWER' && params.has('ideas') && !requestedId && !!(routeState?.proposalId || requestedLookup);
  const linkedProposal = seeking && pendingPlaces.find(row => routeState?.proposalId
    ? row.id === routeState.proposalId
    : requestedLookup?.placeId ? row.placeId === requestedLookup.placeId
    : !row.placeId && row.title.toLowerCase() === requestedLookup?.label);
  // Use only freshly authorized rows. Bound the search like the other paged views.
  const search = useVisiblePages(suggestions, seeking && !linkedProposal);
  // Losing the right to list proposals may mean the entire trip is gone.
  // Recheck once per denial, including when Activity restores this effect.
  const checkedDenial = useRef(false);
  useLayoutEffect(() => {
    if (search.denied && !checkedDenial.current) {
      checkedDenial.current = true;
      recheck();
    } else if (!search.failure && !suggestions.loading && !search.searching) {
      checkedDenial.current = false;
    }
  }, [search.denied, search.failure, search.searching, suggestions.loading, recheck]);
  const linkedRow = useRef<HTMLDivElement>(null);
  const revealed = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!linkedRow.current || revealed.current === visit || document.hidden) return;
    revealed.current = visit;
    if (document.querySelector('dialog[open], .tm-planner-inspector')) return;
    if (document.activeElement?.closest('input, textarea, select, button, a, [contenteditable=true]')) return;
    linkedRow.current.focus({preventScroll:true});
    linkedRow.current.scrollIntoView({block:'center',behavior:'instant'});
  }, [visit, linkedProposal]);
  const plan = new Map<string, Stop[]>();
  const idea = activities.filter(stop => !stop.date && !stop.dayIndex);
  for (const stop of activities) {
    const day = stop.date ?? (stop.dayIndex ? `Ngày ${stop.dayIndex}` : '');
    if (day) plan.set(day, [...(plan.get(day) ?? []), stop]);
  }
  if (trip.startDate && trip.endDate) {
    const start = Date.parse(trip.startDate);
    const span = Math.min(maxTripDays, 1 + (Date.parse(trip.endDate) - start) / 86400000);
    for (let i = 0; i < span; i++) {
      const date = new Date(start + i * 86400000).toISOString().slice(0, 10);
      if (!plan.has(date)) plan.set(date, []);
    }
  }
  if (!plan.size && !trip.startDate && canEdit) plan.set('Ngày 1', []);
  const targetDay = requested?.date || (requested?.dayIndex ? 'Ngày '+requested.dayIndex : '');
  const days = [...plan].sort(([a], [b]) => a.localeCompare(b, 'vi', { numeric: true }));
  const requestedDay = trip.startDate ? dateParam : 'Ngày ' + params.get('dayIndex');
  const linkedDay = requestedDay && plan.has(requestedDay) ? requestedDay : null;
  const clock=useTripClock();
  const today=localDate(trip.timezone,clock);
  // Land on the trip's local day once. Never move the user across midnight while editing.
  const [arrival]=useState(clock);
  const arrivalDay=localDate(trip.timezone,arrival);
  const initialDay=plan.has(arrivalDay) && role!=='VIEWER' ? arrivalDay : days[0]?.[0];
  const focused = targetDay || linkedDay || (view?.day && plan.has(view.day) ? view.day : initialDay);
  const dayPrefs=useDayPreferences(trip.id,trip.revision,canEdit,focused,recheck,
    {end:trip.automaticEnd?null:trip.endDate,today});
  useLayoutEffect(() => {
    if (canEdit && focused && (targetDay || linkedDay) && focused !== view?.day) setPlanner(trip.id, { day: focused });
  }, [canEdit, focused, targetDay, linkedDay, view?.day, setPlanner, trip.id]);
  const currentIndex = days.findIndex(([key]) => key === focused);
  const jump = days.find(([, stops], i) => i > currentIndex && stops.length) ?? days.filter(([, stops]) => stops.length).at(-1);
  const dayList = useRef<HTMLElement>(null);
  useSelectionSlide(dayList, focused ?? undefined);
  const timeline = useRef<HTMLElement>(null);
  usePanelMotion(timeline, focused ?? undefined, 'day');
  const [blocked, setBlocked] = useState(false);
  useLayoutEffect(() => {
    const list = dayList.current;
    const current = list?.querySelector('[aria-current]');
    if (!list || !current) return;
    const reveal = () => {
      const rect = current.getBoundingClientRect(), box = list.getBoundingClientRect();
      if (rect.left < box.left || rect.right > box.right) list.scrollLeft += rect.left - box.left - (box.width - rect.width) / 2;
      if (rect.top < box.top || rect.bottom > box.bottom) list.scrollTop += rect.top - box.top - (box.height - rect.height) / 2;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    return () => observer.disconnect();
  }, [focused, days.length, role]);
  const inspectorOpen = inspector?.tripId === trip.id && canEdit;
  const photos = new Map(places.data?.items.map(place => [place.id, place]));
  const ordered=days.flatMap(([,stops])=>[...stops].sort(compareTripTime));
  const pinFor=(stop:Stop):MapPlace|undefined=>{
    if(stop.placeId)return photos.get(stop.placeId);
    if(!hasCoordinates(stop.coordinates))return;
    return {id:'custom:'+stop.id,name:stop.title,category:'',region:'',photo:'',
      destination:stop.location || stop.title,coordinates:stop.coordinates};
  };
  const visits=ordered.map(stop=>({
    day:dayLabel(stop.date || 'Ngày '+stop.dayIndex),stopId:stop.id,arrival:stop.arrival,
    date:stop.date,dayIndex:stop.dayIndex,priority:stop.priority,timezone:trip.timezone,title:stop.title,time:stop.time,timeLocked:stop.timeLocked,visit:stop.visit,place:pinFor(stop)
  }));
  const dailyVisits=focused?visits.filter(v=>v.day===dayLabel(focused)):[];
  const emptyDay=!!focused && !dailyVisits.length && visits.some(v=>hasCoordinates(v.place?.coordinates));
  const canScope=emptyDay || dailyVisits.some(v=>hasCoordinates(v.place?.coordinates)) && visits.length>dailyVisits.length;
  const inDay=canScope && !wholeTrip;
  const mapVisits=inDay?dailyVisits:visits;
  const routePlaces=Array.from(new Map(mapVisits.flatMap(({place})=>
    place && hasCoordinates(place.coordinates)?[[place.id,place] as const]:[])).values());
  const currentStops=plan.get(focused) ?? [];
  const dayStops=ordered.filter(stop=>currentStops.includes(stop));
  const openOptimization=()=>{
    if(!own.data || own.refreshing){
      if(own.error)own.refresh();
      return;
    }
    const start=ordered.findIndex(s=>currentStops.includes(s));
    if(start<0)return;
    const end=start+currentStops.length;
    const done=new Set(own.data.visited);
    if(own.data.arrival)done.add(own.data.arrival.stopId);
    const day=visits.slice(start,end).map((v,i)=>({...v,occurrence:ordered[start+i].occurrence,
      visited:ordered[start+i].visited || done.has(v.stopId)}));
    const previewAt=estimateTripTime(own.data.observedAt,own.receivedAt);
    setQuote(undefined);
    setOptimization({prior:visits.slice(0,start),day,next:visits[end],revision:trip.revision,previewAt});
  };
  const unpinned=dayStops.filter(stop=>(!stop.placeId || places.data) && !hasCoordinates(pinFor(stop)?.coordinates));
  const firstMissing=unpinned[0];
  const pinWarning=document.documentElement.lang==='en'
    ? unpinned.length+(unpinned.length===1?' missing pin':' missing pins')
    : 'Thiếu '+unpinned.length+' ghim';
  const now=focused===today
    ? new Intl.DateTimeFormat('en-GB',{timeZone:trip.timezone,hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).format(clock)
    : undefined;
  const upcoming=now && dayStops.find(stop=>stop.occurrence!==undefined ?
    stop.occurrence>=Math.floor(clock.getTime()/60000)*60000 : stop.time && stop.time>=now);
  const timedStops=dayStops.flatMap(item=>item.time?[item.time]:[]);
  const ticket=!inspectorOpen && !compactStops && timedStops.length>=2;
  const featured=dayStops.find(s=>focusPin && pinFor(s)?.id===focusPin)??dayStops.find(s=>s===requested)??(upcoming||dayStops[0]);
  const dayDestination=dayStops.map(stop=>stop.placeId && photos.get(stop.placeId)?.destination).find(Boolean) || trip.destination || '';
  function jumpToStop(stop:Stop){
    const row=timeline.current?.querySelectorAll<HTMLElement>('.tm-plan-step .tm-plan-row')[dayStops.indexOf(stop)];
    if(!row)return;
    const pin=pinFor(stop);
    if(pin && hasCoordinates(pin.coordinates))setFocusPin(pin.id);
    const instant=matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.focus({preventScroll:true});
    row.scrollIntoView({block:'center',behavior:instant?'instant':'smooth'});
    if(!instant)row.querySelector('.tm-waypoint-body')?.animate([
      {outline:'3px solid var(--tm-accent)',outlineOffset:'2px'},
      {outline:'3px solid transparent',outlineOffset:'5px'}
    ],{duration:1100,easing:'ease-in'});
  }
  const dayTools=canEdit && !inspectorOpen && currentStops.length>0;
  const startDayEdit=(copy:boolean)=>setArrangement({copy,day:ordered.filter(s=>currentStops.includes(s)),revision:trip.revision});
  const hasPin=(stops:Stop[],id:string)=>stops.some(stop=>pinFor(stop)?.id===id);
  const activePin=routePlaces.find(place=>place.id===focusPin && hasPin(currentStops,place.id))
    ?? ordered.filter(stop=>currentStops.includes(stop)).map(pinFor).find(place=>place && hasCoordinates(place.coordinates));
  // Link only this mounted planner's acknowledged delay to a real undo.
  // No trip, stop or operation identifiers enter the QA totals.
  const delayQA=useMemo(()=>{
    if(!companionEnabled || !trip.id || !actor)return;
    const requests=new WeakMap<object,IntentTask>();
    let last:{revision:number;task:IntentTask}|undefined;
    return {requests,
      saved(revision:number,task:IntentTask){last={revision,task}},
      undone(revision:number){
        if(last && last.revision===revision){
          last.task.undo();
          last=undefined;
        }
      },
    };
  },[trip.id,actor]);
  const send = useMutation(async (value: TripMutation) => {
    const task=delayQA?.requests.get(value);
    const attempt=task?.attempt();
    try{
      const receipt=await applyTrip(trip.id,value,true);
      if(receipt?.status==='confirmed' && receipt.operationId===value.operationId){
        attempt?.confirmed();
        if(task && receipt.revision)delayQA?.saved(receipt.revision,task);
        if(value.action==='undo-order')delayQA?.undone(value.baseRevision);
      }else if(receipt?.status==='rejected')attempt?.failed();
      else attempt?.waiting();
      return receipt;
    }
    catch(error){
      if(error instanceof TripMateError && error.status>=400 && error.status<500 && error.status!==408)attempt?.failed();
      else attempt?.waiting();
      if(error instanceof TripMateError && error.status===409){
        if(value.action==='reorder-day'){
          setOptimization(current=>current && current.previewAt===value.previewAt?{...current,rejected:true}:current);
          own.refresh();
        }
        refresh();
      }
      throw error;
    }
  },trip);
  const transport=useMutation(async (value:TripMutation)=>applyTrip(trip.id,value),trip);
  usePlannerDenial(transport.error);
  const anchor=activePin?.coordinates??routePlaces[0]?.coordinates??undefined;
  const driving=useDriving(mapVisits,(!wide && !showOverview) || !routePlaces.length || !!inspectorOpen,focused?dayLabel(focused):undefined);
  const transfers=new Map(driving.legs.filter(leg=>leg.road && leg.from.day===leg.to.day).map(leg=>[leg.to.stopId,leg]));
  const roads=new Map(Array.from(transfers,([id,leg])=>[id!,leg.road!.seconds]));
  const pins = Array.from(new Map(activities.map(pinFor).filter((place):place is MapPlace & {coordinates:[number,number]}=>
    !!place && hasCoordinates(place.coordinates)).map(place=>[place.id,place])).values());
  const reviewVisits=useProposalVisits(data);
  const proposalKeys = useRef(new Map<string, string>());
  const proposal = useMutation(async (input: { action: 'suggest'; placeId: string } | { action:'suggest'; location:string } | { action: 'vote'; suggestionId:string; support:boolean } | { action: 'accept-suggestion'; suggestionId: string; repeatOf?:string }) => {
    const key = JSON.stringify([trip.id, trip.revision, input]);
    const id = proposalKeys.current.get(key) ?? operationKey();
    proposalKeys.current.set(key, id);
    try {
      return await applyTrip(trip.id, { ...input, operationId: id, baseRevision: trip.revision });
    } catch (error) {
      if (input.action === 'suggest' && error instanceof TripMateError &&
          error.status === 409 && error.code === 'suggestion-pending') return 'existing' as const;
      throw error;
    }
  }, trip);
  const submitProposal = async (input: Parameters<typeof proposal.run>[0]) => {
    const result = await proposal.run(input);
    if (!result) return;
    proposalKeys.current.delete(JSON.stringify([trip.id, trip.revision, input]));
    if (result === 'existing') setConflictSlot(proposalSlot);
    else if (input.action === 'suggest') { setConflictSlot(''); setSuggest(''); setCustom(''); }
    if (input.action === 'vote') setVotePage({ tripId: trip.id, depth: suggestions.depth });
    if (input.action === 'accept-suggestion') refresh();
    suggestions.refresh();
  };
  const navigate = useNavigate();
  const copy = useMutation(async () => api<{ id: string }>(`/v1/trips/${trip.id}/copy`, {
    method: 'POST', body: { operationId },
  }));
  const remove = useMutation(({ id, ...body }: NonNullable<typeof removeTrip>) =>
    api(`/v1/trips/${id}`, { method: 'DELETE', body }), removeTrip);
  const unsettled = remove.error instanceof TripMateError && remove.error.code === 'trip-finance-open';
  usePlannerDenial(proposal.error, suggestions.refresh);
  usePlannerDenial(send.error);
  usePlannerDenial(remove.error);
  usePlannerDenial(copy.error);
  const marker = pins.find(place => place.id === focusPin) ?? pins[0];
  const scheduleKeys = useRef(new Map<string,string>());
  function scheduleKey(action:string){
    const fingerprint=JSON.stringify([trip.id,trip.revision,action]);
    const key=scheduleKeys.current.get(fingerprint)??operationKey();
    scheduleKeys.current.set(fingerprint,key);
    return key;
  }
  const write = async (value: TripMutation) => {
    if (await send.run(value)) {
      if (value.action === 'dates') { setShowDates(false); setParams({}, {replace:true, state: routeState}); }
      setOperationId(operationKey()); refresh();
    }
  };
  // Wait for the private note before creating an editable draft. Never
  // substitute an empty note just because the public schedule arrived first.
  const [waiting, setWaiting] = useState<{
    visit:string; tripId:string; id?:string; day?:string; editLocation?:boolean; focused?:string; ideasOpen:boolean;
  }>();
  const edit = (stop?: Stop, day?: string, editLocation=false) => {
    setWaiting(undefined);
    if (inspectorOpen) {
      setBlocked(true);
      document.querySelector<HTMLInputElement>('.tm-planner-inspector .tm-writing-title input')?.focus();
      return;
    }
    setBlocked(false);
    if (refreshing || (stop && !own.data)) {
      // Resolve by ID against the refreshed plan and this revision's notes.
      setWaiting({visit,tripId:trip.id,id:stop?.id,day,focused,ideasOpen,editLocation});
      if (stop && own.error) own.refresh();
      return;
    }
    openDraft(stop, day,undefined,editLocation);
  };
  function openDraft(stop?:Stop, day?:string, pin?:{point:Point;label?:string},editLocation=false,saved?:CatalogPlace,suggested=false,pause?:PauseDraft,personal='') {
    const base = stopFields(stop, stop ? own.data?.stopNotes[stop.id] ?? '' : personal);
    setPlanner(trip.id, { inspector: {
      tripId: trip.id, activityId: stop?.id ?? crypto.randomUUID(), operationId: operationKey(), baseRevision: trip.revision,
      ...base,...pause, base: stop ? base : undefined,editLocation,...(!stop && personal && {personal:true}),
      ...(saved && {title:saved.name,placeId:saved.id,...(suggested && {suggestedPlaceId:saved.id})}),
      ...(pin && {placeId:'',coordinates:pin.point,location:pin.label?.slice(0,120).trim() || pin.point.join(', '),
        title:base.title || pin.label?.split(',')[0].slice(0,120) || ''}),
      date: base.date || (day && trip.startDate ? day : ''),
      dayIndex: base.dayIndex || (day?.startsWith('Ngày ') ? day.slice(5) : ''),
    } });
  }
  // A catalog stop already implies a map on desktop. Reserve its column
  // before the place coordinates arrive so the day controls stay put.
  const pendingMap=wide && !routePlaces.length && places.loading && ordered.some(stop=>!!stop.placeId);
  const mapDetail = <MapButton type="button" {...(glass ? {variant:'plain' as const} : {})} disabled={pendingMap} className="tm-button tm-toggle-streets" aria-pressed={map}
    title={t('Bản đồ chi tiết')} aria-label={t('Bản đồ chi tiết')} onClick={() => setMap(!map)}>
    <Layers size={18} aria-hidden="true"/><span className="tm-street-label">{t("Bản đồ chi tiết")}</span>
  </MapButton>;
  const overview=emptyDay && inDay ? <section className="tm-atlas tm-map-blank" aria-label={t('Bản đồ')}>
    <MapIcon size={26} aria-hidden/>
    <strong>{dayLabel(focused)} · {en?'No stops yet':'Chưa có điểm'}</strong>
    <button type="button" className="tm-inline-action" onClick={()=>setWholeTrip(true)}>{en?'View whole trip':'Xem cả chuyến'}</button>
  </section> : pendingMap ? <section className="tm-atlas tm-pending-map" data-route="true" aria-busy="true" aria-label={t('Bản đồ')}>
    <span role="status">{t('Đang tải bản đồ…')}</span>
  </section> : routePlaces.length>0 && <TravelMap key={String(map)} places={routePlaces} route={mapVisits} driving={driving}
    dayScope={canScope?{daily:inDay,change:()=>{setWholeTrip(inDay);setFocusPin('')}}:undefined} activeDay={focused ? dayLabel(focused) : undefined} street={onlineMaps && map}
    missingPin={inDay?unpinned.find(s=>currentStops.includes(s))?.title:firstMissing?.title}
    actions={!wide && role!=='VIEWER' ? mapDetail : undefined}
    placePin={onlineMaps && canEdit && !refreshing && !transport.pending?(point,id)=>{
      const stop=id?[...currentStops,...ordered].find(s=>pinFor(s)?.id===id):undefined;
      if(stop && own.error)own.refresh();
      setPicker({tripId:trip.id,day:focused,point,stop,revision:trip.revision});
    }:undefined}
    repairPin={canEdit && !inspectorOpen?id=>{
      const stop=ordered.find(s=>s.id===id);
      if(stop)edit(stop,undefined,true);
    }:undefined}
    saving={transport.pending || refreshing} transportError={!!transport.error}
    changeMode={canEdit?(from,stopId,mode)=>{
      void transport.run({action:'set-transport',operationId:operationKey(),baseRevision:trip.revision,stopId,arrival:{from,mode}})
        .then(result=>{if(result)refresh();});
    }:undefined}
    selected={role==='VIEWER'?focusPin:activePin?.id} choose={id=>{
      setFocusPin(id);
      const day=days.find(([,stops])=>hasPin(stops,id));
      if(day && role!=='VIEWER' && !hasPin(currentStops,id))setDayFocus(day[0],true);
    }}/>;
  const locateOnRoute=(source:HTMLButtonElement,id:string)=>{
    const planner=source.closest('.tm-agenda');
    setFocusPin(id);
    if(!wide)setShowOverview(true);
    requestAnimationFrame(()=>{
      const atlas=planner?.querySelector<HTMLElement>(':scope > .tm-atlas');
      if(!atlas)return;
      if(!wide)planner?.querySelector<HTMLElement>('.tm-atlas-toggle')?.focus({preventScroll:true});
      const box=atlas.getBoundingClientRect();
      if(!wide || box.top<0 || box.bottom>window.innerHeight)
        atlas.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    });
  };
  const pendingStop = waiting?.id ? activities.find(stop => stop.id === waiting.id) : undefined;
  const stale = waiting && (!canEdit || (waiting.id && (!pendingStop || own.error)) || inspectorOpen || waiting.visit !== visit ||
    waiting.tripId !== trip.id || waiting.focused !== focused ||
    waiting.ideasOpen !== ideasOpen || showDates || removeTrip || picker || optimization);
  if (stale) setWaiting(undefined);
  useLayoutEffect(() => {
    if (!waiting || stale || refreshing || (waiting.id && (!pendingStop || !own.data)) || document.hidden) return;
    if (!useWorkspace.getState().plannerViews.get(trip.id)?.inspector) openDraft(pendingStop,waiting.day,undefined,waiting.editLocation);
  });
  const seenSlot=useRef('');
  // Follow an explicit stop once, never after the reader starts scrolling
  // or a refresh updates the day's other activities.
  useLayoutEffect(() => {
    const anchor=JSON.stringify([trip.id,requestedId,visit]);
    if (!requestedId) seenSlot.current='';
    if (!requestedId || seenSlot.current===anchor || document.hidden || document.querySelector('dialog[open], .tm-planner-inspector')) return;
    const row = document.querySelector<HTMLElement>('.tm-plan-row[aria-current="location"], .tm-reader-day article[aria-current="location"]');
    if (!row) return;
    seenSlot.current=anchor;
    row.focus({ preventScroll: true });
    if (requestedRevision) {
      useWorkspace.setState(state=>({readSchedules:new Map(state.readSchedules).set(trip.id+':'+requestedId,requestedRevision)}));
    }
    const bounds = row.getBoundingClientRect();
    if (bounds.top < 120 || bounds.bottom > window.innerHeight - 90)
      row.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [requestedId, visit, trip.id, requestedRevision]);
  const missingStop = requestedId && !requested &&
    <p role="status" className="tm-muted">{t("Hoạt động này không còn trong lịch trình.")}</p>;
  if (role === 'VIEWER') {
    const sections: [string, Stop[]][] = [...days];
    if (idea.length) sections.push(['Ý tưởng chưa xếp lịch', idea]);
    return <section className="tm-stack tm-reader">
      {readerTools && createPortal(
        <button className="tm-button tm-primary" type="button" disabled={copy.pending} onClick={async () => {
            const created = await copy.run(undefined);
            if (created) navigate(`/trips/${created.id}/planner`);
      }}>{t("Sao chép thành chuyến của tôi")}</button>, readerTools)}
      <div className="tm-viewer-notice tm-card tm-inline-meta"><LockKeyhole size={21} />
        {t("Bạn chỉ có quyền xem lịch trình. Ghi chú riêng và sổ chi phí nhóm được ẩn.")}
      </div>
      {missingStop}
      {overview && !wide && <button type="button" className="tm-atlas-toggle" aria-expanded={showOverview} onClick={()=>setShowOverview(!showOverview)}><MapIcon size={18}/>{t(showOverview?'Ẩn bản đồ':'Sơ đồ hành trình')}</button>}
      {(wide || showOverview) && overview}
      <div className="tm-reader-grid">
        <div className="tm-stack tm-plan-timeline">
          {!sections.length && <Empty>{t("Chưa có hoạt động.")}</Empty>}
          {sections.map(([day, items], i) => <section key={day} className="tm-card tm-reader-day">
            <h2><CalendarDays aria-hidden="true" />{day === 'Ý tưởng chưa xếp lịch' ? t(day) : day.startsWith('Ngày') ? dayLabel(day) : `${t('Ngày')} ${i + 1} — ${dayLabel(day)}`}</h2>
            <div className="tm-plan-line">{[...items].sort(compareTripTime).map(stop => {
              const place = places.data?.items.find(entry => entry.id === stop.placeId);
              return <article key={stop.id} className="tm-plan-node" aria-current={stop === requested ? 'location' : undefined}
                tabIndex={stop === requested ? -1 : undefined}>
                {stop === requested && <LinkedDay stop={stop}/>}
                <h3>{stop.time && <time>{stop.time} · </time>}{stop.title}</h3>
                {stop.location && stop.location !== stop.title && <p className="tm-muted">{parsePin(stop.location)?t('Đã ghim'):stop.location}</p>}
                {place && <div className="tm-plan-row">
                  <Link to={'/places/' + place.id}>
                    <img src={place.photo} alt="" loading="lazy" />
                    <span><strong>{place.name}</strong><small>{place.destination} · {t(place.category)}</small></span>
                  </Link>
                  <SaveButton kind="place" id={place.id} compact />
                </div>}
                {stop.placeId && !place && <p className="tm-muted">{places.loading ? t("Đang tìm địa điểm…") : t("Chưa có thông tin địa điểm trong danh sách.")}</p>}
                {stop.visit && <small>{stop.visit.minutes} {t('phút')}{stop.visit.windows && ' · '+(hoursText(stop.visit)||t('Đóng cả ngày'))}</small>}
                {stop.sharedNote && <p>{stop.sharedNote}</p>}
              </article>;
            })}</div>
          </section>)}
        </div>
        <aside className="tm-card tm-stack tm-reader-rights">
          <span className="tm-access-seal"><LockKeyhole size={34} aria-hidden="true" /></span>
          <h2>{t("Bản chia sẻ chỉ xem")}</h2>
          <p className="tm-muted">{t("Bạn có thể lưu từng địa điểm hoặc tạo bản sao để chỉnh sửa lịch trình của mình.")}</p>
          {trip.source && <Link state={{guideOrigin:'planner'}} to={`/guides/${trip.source.guideId}?version=${trip.source.version}`}>{trip.source.title} · @{trip.source.author}</Link>}
          <Message error={copy.error ?? places.error} />
          <button type="button" className="tm-button" aria-pressed={map} disabled={!pins.length} onClick={() => {setShowOverview(true);setMap(!map);}}><MapIcon size={18} /> {t("Bản đồ chi tiết")}</button>
          {map && marker && (!onlineMaps || !overview) && <>
            <label>{t("Điểm trên bản đồ (")}{pins.length}) <select value={marker.id} onChange={event => setFocusPin(event.target.value)}>
              {pins.map(place => <option key={place.id} value={place.id}>{place.name}</option>)}
            </select></label>
            <iframe className="tm-map" title={`${t('Bản đồ')} ${marker.name}`} referrerPolicy="no-referrer" loading="lazy" src={mapEmbed(marker.coordinates)} />
          </>}
          <Link className="tm-inline-action" to="/trips">{t("Quay lại Chuyến đi của tôi")}</Link>
          <LeaveTrip />
        </aside>
      </div>
    </section>;
  }
  const pinAction=canEdit && !inspectorOpen && onlineMaps && <button type="button" className="tm-pick-stop" title={t('Ghim trên bản đồ')}
    aria-label={t('Ghim trên bản đồ')} onClick={()=>setPicker({tripId:trip.id,day:focused,revision:trip.revision})}>
    <MapPinPlus size={18} aria-hidden="true"/><span>{t(currentStops.length?'Ghim':'Ghim trên bản đồ')}</span>
  </button>;
  const scheduled=currentStops.some(row=>!!row.time);
  const addButton=canEdit && !inspectorOpen && <button type="button" className="tm-add-day-stop tm-primary"
    aria-label={t("Thêm hoạt động")} title={t("Thêm hoạt động")} onClick={() => edit(undefined, focused)}>
    <Plus size={18} aria-hidden="true"/><span>{t("Thêm hoạt động")}</span><span className="tm-add-short">{t('Thêm')}</span>
  </button>;
  const addActivity=dockHost && addButton?createPortal(addButton,dockHost):addButton;
  const backups=currentStops.filter(row=>'alternativeId' in row && row.alternativeId).length;
  const ideasAfter=!inspectorOpen && (Boolean(overview) || !wide);
  const ideaPanel=<>
      <button type="button" className="tm-button tm-plan-ideas-trigger" aria-controls={ideasId}
        aria-expanded={ideasOpen} onClick={() => setIdeasOpen(!ideasOpen)}>
        {queueLabel || (idea.length ? `${t('Ý tưởng chưa xếp lịch')} (${idea.length})` : t("Thêm ý tưởng cho chuyến đi"))}
        <ChevronDown size={16} aria-hidden="true"/>
      </button>
      <div id={ideasId} className="tm-stack tm-plan-ideas" data-open={ideasOpen}>
      <div className="tm-actions tm-page-with-actions"><h2>{t("Ý tưởng chưa xếp lịch (")}{idea.length})</h2>
        {canEdit && <button type="button" className="tm-icon-button" title={t("Thêm ý tưởng")} aria-label={t("Thêm ý tưởng")} onClick={() => edit()}><Plus size={23} /><span>{t("Thêm ý tưởng")}</span></button>}
      </div>
      {idea.map(stop => <StopRow tripId={trip.id} key={stop.id} stop={stop} linked={stop === requested} idea photo={stop.placeId ? photos.get(stop.placeId)?.photo : undefined}
        metadata={stop.placeId ? [photos.get(stop.placeId)?.category, photos.get(stop.placeId)?.destination].filter(Boolean).join(' · ') : stop.location ?? undefined}
        active={(inspector?.activityId ?? pendingStop?.id) === stop.id} open={canEdit ? () => edit(stop) : undefined} />)}
      <Message error={suggestions.error} retry={suggestions.refresh} />
      <Message error={proposal.error} retry={proposal.error instanceof TripMateError && [404,409].includes(proposal.error.status)
        ? () => { refresh(); suggestions.refresh(); } : undefined} />
      {seeking && !linkedProposal && !search.failure && <small role="status" className="tm-muted">
        {suggestions.loading || search.searching ? t('Đang tìm đề xuất…') : suggestions.cursor
          ? t('Tải thêm để tìm đề xuất này.') : t('Đề xuất này không còn trong danh sách chờ.')}
      </small>}
      {pendingPlaces.length > 0 && <section className="tm-proposal-list">
        <h3>{queueLabel}</h3>
        {pendingPlaces.map(row => {
          const review=reviewVisits(row,proposal.pending);
          return <div key={row.id} ref={row === linkedProposal ? linkedRow : undefined}
          tabIndex={row === linkedProposal ? -1 : undefined} aria-current={row === linkedProposal ? 'location' : undefined}>
          {row.hasPhoto && <ProposalPhoto tripId={trip.id} suggestionId={row.id}/>}
          <span>{row.title}</span>
          {trip.state === 'OPEN' && <button type="button" ref={row === duplicate ? ballot : undefined} className="tm-inline-action tm-ballot" aria-pressed={!!row.supported}
            disabled={proposal.pending} onClick={() => void submitProposal({ action:'vote', suggestionId:row.id, support:!row.supported })}>
            {row.supported ? t("Đã ủng hộ") : t("Ủng hộ")} · {row.votes ?? 0}</button>}
          {canEdit && <>{review.notice}<button className="tm-inline-action" type="button" disabled={proposal.pending || review.blocked}
            onClick={() => void submitProposal({ action: 'accept-suggestion', suggestionId: row.id,repeatOf:review.repeatOf })}>{t("Thêm vào ý tưởng")}</button></>}
        </div>})}
      </section>}
      <Message error={suggestions.more.error} retry={suggestions.more.error ? search.retry : undefined} />
      <More cursor={search.failure || search.searching ? null : suggestions.cursor} pending={suggestions.more.pending} onMore={() => void suggestions.more.run(undefined)} />
      {trip.state === 'OPEN' && <details className="tm-suggest-place">
        <summary>{t("Đề xuất địa điểm")}</summary>
        <form className="tm-actions" onSubmit={event => {
        event.preventDefault();
        if (duplicate || morePending || suggestions.loading) return;
        if (address.label) void submitProposal({ action:'suggest', location:address.label });
        else if (suggest) void submitProposal({ action: 'suggest', placeId: suggest });
      }}>
        <select aria-label={t("Địa điểm đề xuất")} value={suggest} disabled={proposal.pending} onChange={event => {setSuggest(event.target.value);setCustom('');}}>
          <option value="">{t("Chọn địa điểm đề xuất")}</option>
          {places.data?.items.map(place => <option key={place.id} value={place.id} disabled={pendingPlaces.some(row => row.placeId === place.id)}>{place.name}</option>)}
        </select>
        <input {...address.input} disabled={proposal.pending}
          placeholder={t("Hoặc nhập tên và địa chỉ")} aria-label={t("Hoặc nhập tên và địa chỉ")} />
        {address.notice}
        {duplicate || morePending ? <>
          <small role="status">{t("Địa điểm này đang chờ duyệt.")}</small>
          <button type="button" className="tm-button" disabled={proposal.pending || suggestions.loading}
            aria-busy={suggestions.more.pending} onClick={event => {
              if (suggestions.more.pending) return;
              if (ballot.current) showBallot();
              else if (suggestions.cursor) {
                event.currentTarget.focus({ preventScroll: true });
                requestedBallot.current = { slot: proposalSlot, trigger: event.currentTarget };
                void suggestions.more.run(undefined);
              } else suggestions.refresh();
            }}>{t("Xem đề xuất")}</button>
        </> : <button className="tm-button" disabled={proposal.pending || suggestions.loading || !proposalSlot}>{t("Gửi đề xuất")}</button>}
        </form>
      </details>}
      </div>
  </>;
  return <div className="tm-stack tm-plan-layout tm-itinerary-page tm-agenda" data-condensed={compactStops}
    data-journal={companionEnabled||undefined}>
    {!inspectorOpen && wide && overview}
    {trip.source && <p className="tm-muted">{t("Từ cẩm nang")} <Link state={{guideOrigin:'planner'}} to={`/guides/${trip.source.guideId}?version=${trip.source.version}`}>{trip.source.title}</Link> · @{trip.source.author} {t("· V")}{trip.source.version}</p>}
    {data.copyPreferences && <p className="tm-muted tm-copy-assumptions">
      {t('Dự tính riêng')} · {[data.copyPreferences.people && data.copyPreferences.people+' '+t('người'),
        data.copyPreferences.budgetVnd && data.copyPreferences.budgetVnd.toLocaleString('vi-VN')+' ₫',
        data.copyPreferences.mode && t(copyModes[data.copyPreferences.mode])].filter(Boolean).join(' · ')}</p>}
    <div className="tm-actions tm-plan-toolbar" data-compact={!!inspectorOpen} data-ticket={ticket||undefined}>
      {!inspectorOpen && <DayLandscape key={focused} first={timedStops[0]} ink={coverInk} destination={dayDestination} day={currentIndex}/>}
      {(data.groupRounds || data.teamIdeas || data.preparation || (reviewEnabled && canEdit && !!currentStops.length && !inspectorOpen)) && <details className="tm-plan-drawer" open={wide && (params.has('round') || params.has('tasks')) || undefined}>
      <summary aria-label={t('Công cụ chuyến đi')} title={t('Công cụ chuyến đi')}><SlidersHorizontal size={17} aria-hidden="true"/><span>{t('Công cụ')}</span></summary>
      <div className="tm-plan-kit">
      {data.groupRounds && <TripRounds/>}
      {reviewEnabled && canEdit && !!currentStops.length && !inspectorOpen && <DataSuggestions tripId={trip.id} day={focused}
        revision={trip.revision} refreshPlan={refresh} onReview={(kind,id,minutes)=>{advise({id,minutes});if(kind==='rain')showBackup(true);else setLate(true)}}/>}
      {data.teamIdeas && <TeamIdeas/>}
      {data.preparation && <Preparation key={trip.id} plan={data}/>}
      </div></details>}
      {!trip.startDate && canEdit && <button type="button" className="tm-text-button" onClick={() => setShowDates(true)}><CalendarDays size={17}/> {t("Chọn ngày đi")}</button>}
      <div className="tm-day-heading" aria-live="polite">
        {dayDestination && <span className="tm-day-destination"><MapPin size={14} aria-hidden/>{dayDestination}</span>}
        <h2 className="tm-day-city">{focused ? dayLabel(focused) : t("Lịch trình")}</h2>
        {!!timedStops.length && !ticket && <span className="tm-day-range">
          <Clock3 size={14} aria-hidden/>
          {timedStops.length===1 ? <>{en?'Starts at':'Bắt đầu lúc'} {timedStops[0]}</> :
            <><span className="sr-only">{en?'First and last scheduled starts':'Giờ bắt đầu hoạt động đầu và cuối'}</span>
              {timedStops[0]}<ArrowRight aria-hidden size={17}/>{timedStops.at(-1)}</>}
        </span>}
      </div>
      {overview && !wide && !inspectorOpen && <button type="button" className="tm-atlas-toggle" aria-label={t(showOverview?'Ẩn bản đồ':'Xem bản đồ')} aria-expanded={showOverview} onClick={()=>setShowOverview(!showOverview)}>
        <MapIcon size={18}/><span>{t(showOverview?'Ẩn bản đồ':'Bản đồ')}</span>
      </button>}
      {(pendingMap || !!pins.length) && (wide || !overview) && mapDetail}
      {(canEdit || role === 'OWNER' || currentStops.length>0) && <ActionMenu label={canEdit || role === 'OWNER'?t("Quản lý chuyến đi"):(en?'Display options':'Cách hiển thị')} trigger={<Ellipsis size={20} />}>
        {!inspectorOpen && <CoverPalette ink={coverInk} en={en} change={value=>{setCoverInk(value);rememberInk(value)}}/>}
        {!inspectorOpen && <DayPreferenceMenu controls={dayPrefs}/>}
        {currentStops.length>0 && <button type="button" className="tm-layout-toggle"
          onClick={()=>setCompactStops(value=>!value)}>{compactStops?(en?'Show stop photos':'Hiện ảnh điểm dừng'):(en?'Compact list':'Danh sách gọn')}</button>}
        {dayTools && currentStops.length>1 && <button type="button" disabled={refreshing || send.pending || transport.pending}
          onClick={()=>startDayEdit(false)}>{t('Đổi thứ tự')}</button>}
        {dayTools && (!trip.endDate || trip.automaticEnd || trip.startDate!==trip.endDate) && <button type="button"
          disabled={refreshing || send.pending || transport.pending} onClick={()=>startDayEdit(true)}>{t('Sao chép ngày')}</button>}
        {canEdit && <button type="button" onClick={() => setShowDates(true)}>{t("Sửa ngày đi")}{trip.startDate && ' · '+trip.startDate+(trip.endDate?' – '+trip.endDate:'')}</button>}
        {role === 'OWNER' && <>
          <button type="button" disabled={refreshing || send.pending}
            onClick={() => void write({ action: 'state', state: trip.state === 'OPEN' ? 'CLOSED' : 'OPEN', operationId, baseRevision: trip.revision })}>
            {trip.state === 'OPEN' ? t("Đóng chuyến đi") : t("Mở lại chuyến đi")}
          </button>
          <button type="button" className="tm-danger-action" onClick={() =>
            setRemoveTrip({ id: trip.id, operationId: operationKey(), baseRevision: trip.revision })}>{t("Xóa chuyến đi")}</button>
        </>}
      </ActionMenu>}
      {ticket && <DayTicket key={'times-'+focused} rows={dayStops} jump={jumpToStop} en={en} next={upcoming?upcoming.id:undefined}/>}
    </div>
    {!inspectorOpen && !wide && showOverview && overview}
    {missingStop}
    {canEdit && !inspectorOpen && removedStop && removedStop.actor===actor && removedStop.tripId===trip.id &&
      !activities.some(stop=>stop.id===removedStop.stop.id) && <div className="tm-removed-stop">
        <span role="status">{t('Đã xóa hoạt động')} · {removedStop.stop.title}</span>
        <button type="button" className="tm-inline-action" disabled={refreshing} onClick={()=>{
          // A fresh ID keeps retired visits, attachments and personal notes separate.
          setPlanner(trip.id,{inspector:{...stopFields(removedStop.stop,''),tripId:trip.id,activityId:crypto.randomUUID(),
            operationId:operationKey(),baseRevision:trip.revision}});
          rememberRemoved(undefined);
        }}>{t('Khôi phục thành bản nháp')}</button>
        <button type="button" className="tm-icon-button" aria-label={t('Đóng')} onClick={()=>rememberRemoved(undefined)}><X size={17}/></button>
      </div>}
    <Message error={(arrangement ? undefined : send.error) ?? own.error ?? copy.error} retry={own.error ? own.refresh : refresh} />
    {map && marker && (!overview || (!onlineMaps && (wide || showOverview)) || (wide && inspectorOpen)) && <div className="tm-card tm-stack">
      <label>{t("Điểm trên bản đồ (")}{pins.length}) <select value={marker.id} onChange={event => setFocusPin(event.target.value)}>
        {pins.map(place => <option key={place.id} value={place.id}>{place.name}</option>)}
      </select></label>
      <iframe className="tm-map" title={`${t('Bản đồ')} ${marker.name}`} referrerPolicy="no-referrer" loading="lazy"
        src={mapEmbed(marker.coordinates)} />
    </div>}
    <div className="tm-planner-columns" data-inspector={Boolean(inspectorOpen)}><section className="tm-stack tm-plan-days">
      {days.length > 1 && <nav ref={dayList} data-many={days.length > 4} className="tm-plan-day-list" aria-label={t("Ngày trong chuyến đi")}
        onKeyDown={event=>{
          if(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)return;
          const buttons=Array.from(event.currentTarget.querySelectorAll('button'));
          const at=buttons.indexOf(event.target as HTMLButtonElement);
          const index=event.key==='ArrowRight'?at+1:event.key==='ArrowLeft'?at-1:
            event.key==='Home'?0:event.key==='End'?buttons.length-1:undefined;
          if(at<0 || index===undefined)return;
          event.preventDefault();
          buttons[index]?.focus();
        }}>
        {days.map(([day, stops], index) => <button key={day} type="button" aria-current={focused === day ? 'date' : undefined}
          data-today={day===today || undefined} onClick={() => setDayFocus(day,true)}>
            <span>{day.startsWith('Ngày') ? dayLabel(day) : <>
              <b className="tm-day-number">{t('Ngày')} {index+1} · </b>{day.slice(5).split('-').reverse().join('/')}
            </>}</span>
            <small>{day===today && <b>{t('Hôm nay')}<em aria-hidden="true"> · </em></b>}
              <i className={day===today?'tm-today-total':undefined}>{!stops.length && dayPrefs.data?.rest.includes(day)
                ? (en?'Rest day':'Ngày nghỉ') : <>{stops.length} {t('hoạt động')}</>}</i>
            </small>
          </button>)}
      </nav>}
      {!ideasAfter && ideaPanel}
    </section>
    <section ref={timeline} className="tm-stack tm-plan-timeline">
      <DayPreferenceStatus controls={dayPrefs}/>
        {currentStops.map(stop => {
          const clashes = inspectSlot(activities,stop,trip.timezone).overlaps.filter(({item}) => !currentStops.includes(item) || stop.id < item.id);
          if (!clashes.length) return null;
          const {item,minutes} = clashes.reduce((a,b)=>a.minutes>=b.minutes?a:b);
          return <p className="tm-overlap tm-plan-conflict" key={stop.id} role="status">
            <TriangleAlert size={17} aria-hidden="true"/><span><strong>{t('Trùng giờ')} · {minutes} {t('phút')}</strong>
            {item.time} {item.title} · {stop.time} {stop.title}
            {clashes.length>1 && ' (+'+(clashes.length-1)+')'}
          </span></p>;
        })}
      {dayTools && <div className="tm-day-tools tm-itinerary-tools" data-compact={!wide}>
        <div className="tm-itinerary-primary">
          {reviewEnabled ? <DayReview key={focused} missingPins={unpinned}
            rows={dayStops} zone={trip.timezone} edit={(stop,location)=>edit(stop,undefined,location)}
            roads={roads}
            ordered={data.preparation?ordered:undefined} budget={budgetStatus(finance.data??undefined)} tripId={trip.id}/> :
            <strong>{dayStops.length} {t('hoạt động')}</strong>}
          {(onlineMaps || currentStops.length>1 || scheduled) && <button type="button" className="tm-arrange-toggle" aria-label={en?'Adjust day':'Điều chỉnh ngày'}
            aria-controls={actionsId} aria-expanded={expandedDay===focused} onClick={()=>expandDay(expandedDay===focused?undefined:focused)}>
            {en?'Adjust day':'Điều chỉnh ngày'}<ChevronDown size={15} aria-hidden="true"/>
          </button>}
          {addActivity}
        </div>
        <div className="tm-itinerary-actions" id={actionsId} hidden={expandedDay!==focused}
          onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();expandDay(undefined);
            event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('.tm-arrange-toggle')?.focus();}}}>
          {pinAction}
          {currentStops.length>1 && <button type="button" aria-label={t('Xếp lại hoạt động')} title={t('Xếp lại hoạt động')}
            disabled={refreshing || send.pending || transport.pending} onClick={()=>startDayEdit(false)}>
            <ArrowDownUp size={18} aria-hidden="true"/><span>{t('Xếp lại')}</span>
          </button>}
          {reviewEnabled && scheduled && !!idea.length &&
            <button type="button" className="tm-sort-day tm-start-alternative" onClick={()=>showBackup(true)} disabled={refreshing || transport.pending || send.pending}>
              <CloudRain size={18} aria-hidden="true"/><span>{t('Dự phòng')}{backups?' · '+backups:''}</span>
            </button>}
          {reviewEnabled && scheduled &&
            <button type="button" className="tm-sort-day tm-start-delay" aria-label={t('Báo trễ giờ')} title={t('Báo trễ giờ')}
              onClick={()=>setLate(true)} disabled={refreshing || transport.pending || send.pending}>
              <TimerReset size={18} aria-hidden="true"/><span>{t('Báo trễ')}</span>
            </button>}
          {onlineMaps && currentStops.length>=2 && <button type="button" className="tm-sort-day" aria-label={t('Tối ưu tuyến')} title={t('Tối ưu tuyến')}
            disabled={!own.data || own.refreshing || refreshing || transport.pending || send.pending} onClick={openOptimization}>
            <Route size={18} aria-hidden="true"/><span>{t('Tối ưu')}</span></button>}
        </div>
        {'undoOrderFrom' in data && currentStops.some(s=>s.id===data.undoOrderFrom) &&
          <button type="button" className="tm-sort-day tm-undo-order" disabled={send.pending || refreshing || transport.pending}
            onClick={()=>void write({action:'undo-order',operationId:scheduleKey('undo-order'),baseRevision:trip.revision})}>
            <Undo2 size={17}/>{t('Hoàn tác sắp xếp')}</button>}
      </div>}
      {dayTools && reviewEnabled && dayPrefs.suggest && <DayAssistant key={trip.id+focused} rows={dayStops} zone={trip.timezone}
        now={clock.getTime()} roads={roads} places={places.data?.items} busy={refreshing||transport.pending||send.pending}
        edit={stop=>edit(stop)} add={pause=>openDraft(undefined,focused,undefined,false,undefined,false,pause)}
        backup={idea.length?id=>{advise({id});showBackup(true)}:undefined}
        optimize={onlineMaps && currentStops.length>=2 && own.data && !own.refreshing?openOptimization:undefined}/>}
      {canEdit && !trip.startDate && activities.some(x=>x.dayIndex) && Math.max(...activities.map(x=>x.dayIndex ?? 0))<maxTripDays && <button className="tm-text-button" type="button" onClick={() => edit(undefined, 'Ngày '+(Math.max(0,...activities.map(x=>x.dayIndex ?? 0))+1))}>{t("Lên lịch ngày tiếp theo")}</button>}
      {inspectorOpen && blocked && <p role="status">{t("Lưu hoặc đóng hoạt động đang sửa trước khi mở hoạt động khác.")}</p>}
      {waiting && !stale ? <div className="tm-actions tm-opening-stop">
        <span role="status">{t('Đang mở hoạt động')}{pendingStop && ' · '+pendingStop.title}</span>
        <button type="button" className="tm-inline-action" onClick={() => setWaiting(undefined)}>{t("Hủy")}</button>
      </div> : own.loading && currentStops.length>0 && <p className="tm-muted" role="status">{t("Đang tải ghi chú riêng…")}</p>}
      {!plan.get(focused)?.length && <div className="tm-day-start">
        {!dayPrefs.resting && <p>{canEdit && dayPrefs.suggest ? t("Bạn muốn bắt đầu ngày này ở đâu?") : t("Ngày này chưa có lịch.")}</p>}
        {canEdit && !inspectorOpen && !dayPrefs.resting && <div className="tm-first-actions">
          {addActivity}
          {pinAction}
        </div>}
        {canEdit && !inspectorOpen && !refreshing && !dayPrefs.resting && !!places.data?.items.length && <DayStartPlace
          key={focused} scope={trip.id+'/'+focused} automatic={dayPrefs.suggest} suggest={dayPrefs.asked || (!idea.length && (!trip.startDate || focused>=today))}
          places={places.data.items} destination={trip.destination} used={new Set(activities.flatMap(item=>item.placeId ? [item.placeId] : []))}
          prepare={dayPrefs.prepare && !idea.length}
          pick={(place,suggested,note)=>openDraft(undefined,focused,undefined,false,place,suggested,undefined,note)}/>}
        {canEdit && dayPrefs.suggest && idea.length > 0 && <div><small className="tm-muted">{t("Chọn từ ý tưởng của chuyến đi")}</small>
          {idea.slice(0, 3).map(stop => <button type="button" className="tm-schedule-idea" key={stop.id} onClick={() => edit(stop, focused)}>{stop.title}<Plus size={16}/></button>)}
        </div>}
        {!inspectorOpen && <RestDay controls={dayPrefs}/>}
        {pins.length>0 && (wide || showOverview) && <small className="tm-muted">{t('Bản đồ đang hiển thị các điểm của cả chuyến.')}</small>}
        {jump && <button type="button" className="tm-inline-action tm-jump-day" onClick={() => setDayFocus(jump[0],true)}>{t("Xem")} {dayLabel(jump[0])} · {jump[1].length} {t("hoạt động")} <ArrowRight size={16} aria-hidden/></button>}
      </div>}
      {days.filter(([day]) => day === focused).map(([day, stops]) => <section className="tm-stack tm-itinerary-stops" key={day}>
        <div className="tm-plan-line">{ordered.filter(stop=>stops.includes(stop)).map((stop,i,sorted) => {
          const leg=transfers.get(stop.id);
          const mode=leg?.mode ?? 'auto';
          const Icon=modeIcons[mode];
          const lang=document.documentElement.lang;
          const place=stop.placeId ? photos.get(stop.placeId) : undefined;
          const waypoint=pinFor(stop);
          const canLocate=!inspectorOpen && waypoint && hasCoordinates(waypoint.coordinates) && !!overview;
          const showLock=!!stop.time && canEdit && (wide || !!stop.timeLocked || expandedDay===focused);
          return <div key={stop.id} className="tm-plan-step" data-clock={!!stop.time} data-upcoming={stop===upcoming || undefined} data-featured={stop===featured}>
            {companionEnabled && stop.occurrence!==undefined && stop.date && stop.time ?
              <small className="tm-clock-notice">{stop.time} · {occurrenceLabel(stop.date,stop.time,stop.occurrence)}</small> :
              <ClockNotice issue={localClockIssue(trip.timezone,stop.date,stop.time)}/>}
            {!stop.time && (!i || sorted[i-1].time) && <h4 className="tm-muted">{t("Chưa xếp giờ")}</h4>}
            {leg?.road && <div className="tm-transfer"><Icon size={16} aria-hidden="true"/>
              {t(modeName[mode])} · {distance(leg.road.meters,lang)} · {companionEnabled?'≈ ':''}{travelTime(leg.road.seconds,lang)}
            </div>}
            <div className="tm-plan-node" data-timed={showLock} data-mapped={canLocate || undefined}><StopRow tripId={trip.id} stop={stop} upcoming={upcoming===stop} linked={stop === requested}
              photo={compactStops || sorted[i-1]?.placeId===stop.placeId ? undefined : place?.photo} metadata={place && (stop.title!==place.name?place.name:place.destination+' · '+t(place.category))}
              active={(inspector?.activityId ?? pendingStop?.id) === stop.id} open={canEdit ? () => edit(stop) : undefined} />
              {canLocate && <button type="button" className="tm-waypoint-locate"
                aria-label={t('Xem bản đồ')+' · '+waypoint.name} title={t('Xem bản đồ')+' · '+waypoint.name}
                aria-current={(wide || showOverview) && activePin?.id===waypoint.id?'location':undefined}
                onClick={event=>locateOnRoute(event.currentTarget,waypoint.id)}>
                <MapPin size={18} aria-hidden/>
              </button>}
              {showLock && <button type="button" className="tm-appointment" aria-pressed={!!stop.timeLocked}
                title={t(stop.timeLocked?'Mở khóa giờ cho cả nhóm':'Khóa giờ cho cả nhóm')}
                aria-label={t(stop.timeLocked?'Mở khóa giờ cho cả nhóm':'Khóa giờ cho cả nhóm')+' · '+stop.title+' · '+stop.time}
                disabled={send.pending || refreshing || transport.pending || !!inspectorOpen}
                onClick={()=>void write({action:'set-time-lock',locked:!stop.timeLocked,stopId:stop.id,operationId:scheduleKey('lock:'+stop.id),baseRevision:trip.revision})}>
                {stop.timeLocked?<LockKeyhole size={17}/>:<LockKeyholeOpen size={17}/>}
              </button>}
              {dayTools && unpinned.includes(stop) && <button type="button"
                className={stop===firstMissing?'tm-pin-stop tm-first-pin':'tm-pin-stop'}
                aria-label={t('Ghim vị trí')+' · '+stop.title+' · '+pinWarning}
                onClick={()=>edit(stop,undefined,true)}><MapPinPlus aria-hidden size={16}/>{t('Ghim vị trí')}</button>}
            </div>
          </div>;
        })}</div>
      </section>)}
      {(finance.data?.budget || Object.keys(finance.data?.sharedActual ?? {}).length > 0) && <div className="tm-plan-costs">
        {finance.data?.budget && <span className="tm-inline-meta"><Wallet size={16} />
          {t("Dự kiến")} {money(finance.data.budget.amount, finance.data.budget.currency)}</span>}
        {Object.entries(finance.data?.sharedActual ?? {}).map(([currency, amount]) =>
          <Link to={'/trips/'+trip.id+'/expenses'} className="tm-inline-meta tm-plan-spend" key={currency}>{t("Đã chi chung")} {money(amount, currency, true)}</Link>)}
      </div>}
    </section>
    {ideasAfter && <section className="tm-stack tm-plan-days tm-plan-later">{ideaPanel}</section>}
    {inspectorOpen && <Inspector anchor={anchor} own={own} draft={inspector} key={inspector.activityId} data={data} places={places.data?.items ?? []} finished={day => {
      if (day === null) {
        const stop=activities.find(item=>item.id===inspector.activityId);
        if(stop)rememberRemoved({tripId:trip.id,actor,stop});
      }
      if (day === '') setIdeasOpen(true);
      else if (day) setDayFocus(day);
      refresh();
    }} />}
    </div>
    {canEdit && picker?.tripId===trip.id && <PinPicker anchor={anchor} initial={picker.point}
      stale={picker.day!==focused || (!!picker.stop && picker.revision!==trip.revision)}
      pending={refreshing || (!!picker.stop && !own.data)}
      noteError={picker.stop && own.error} retryNote={own.refresh}
      title={picker.stop?.title} close={()=>setPicker(undefined)} accept={pin=>{
        if(refreshing || picker.day!==focused || (picker.stop && (!own.data || picker.revision!==trip.revision)))return;
        setPicker(undefined);
        openDraft(picker.stop,picker.day,pin);
        setShowOverview(true);
      }}/>}
    {canEdit && arrangement && <ArrangeDay draft={arrangement} data={data} close={recheck=>{
        setArrangement(undefined);
        if(recheck)refresh();
      }}
      save={async(input,target)=>{
        const result=await send.run(input);
        if(result){
          if(target)setDayFocus(target);
          refresh();
        }
        return !!result;
      }}/>}
    {backup && reviewEnabled && canEdit && !inspectorOpen && <Alternative
      zone={trip.timezone} revision={trip.revision} day={ordered.filter(row=>currentStops.includes(row))} rows={activities}
      busy={send.pending} refreshing={refreshing} error={send.error} requested={hint.id??params.get('alternative')} close={()=>{
        advise({});showBackup(false);
        if(params.has('alternative')){
          const next=new URLSearchParams(params);next.delete('alternative');
          setParams(next,{replace:true,state:routeState});
        }
      }}
      save={async value=>{
        const done=await send.run(value);
        if(done)refresh();
        return !!done;
      }}/> }
    {late && reviewEnabled && canEdit && !inspectorOpen && <DelayDay tripTitle={trip.title}
      quote={quote?.key===routeKey(trip.id,trip.revision,dailyVisits)?quote:undefined} initial={hint.id} minutesHint={hint.minutes} endDate={trip.automaticEnd?null:trip.endDate}
      zone={trip.timezone} revision={trip.revision} rows={ordered.filter(row=>currentStops.includes(row))}
      busy={send.pending} refreshing={refreshing} error={send.error}
      close={()=>{
        advise({});setLate(false);
        if(params.has('delay')){
          const next=new URLSearchParams(params);next.delete('delay');next.delete('delayFrom');
          setParams(next,{replace:true,state:routeState});
        }
      }}
      save={async (value,task)=>{
        if(task)delayQA?.requests.set(value,task);
        const done=await send.run(value);
        if(done)refresh();
        return !!done;
      }}/>}
    {canEdit && optimization && <OptimizeDay quoteKey={routeKey(trip.id,optimization.revision,optimization.day)} onQuote={setQuote}
      prior={optimization.prior} day={optimization.day} next={optimization.next} previewAt={optimization.previewAt}
      editPin={id=>{
        const stop=currentStops.find(s=>s.id===id);
        if(!stop || optimization.revision!==trip.revision)return;
        setOptimization(undefined);
        edit(stop,undefined,true);
      }}
      close={()=>setOptimization(undefined)} stale={!!optimization.rejected || optimization.revision!==trip.revision}
      save={async (stopIds,times,operationId,travelMinutes)=>{
        const result=await send.run({action:'reorder-day',operationId,baseRevision:optimization.revision,previewAt:optimization.previewAt,stopIds,times,...(travelMinutes && {travelMinutes})});
        if(result){setFocusPin('');refresh();}
        return !!result;
      }}/>}
    {showDates && <CalendarEditor data={data} write={write} pending={send.pending} error={send.error}
      openReminders={own.data ? (own.data.reminders ?? []).filter(item=>!item.done).length : undefined}
      pendingLabel={suggestions.data && !revoked ? queueLabel : undefined}
      close={()=>{setShowDates(false);setParams({}, {replace:true, state: routeState});}}/>}
    {role === 'OWNER' && removeTrip?.id === trip.id && (unsettled
      ? <Modal alert title={en ? 'Settle expenses before deleting' : 'Cần đối soát trước khi xóa'} close={() => setRemoveTrip(undefined)}
          footer={<>
            <button type="button" data-cancel className="tm-button" onClick={() => setRemoveTrip(undefined)}>{t("Đóng")}</button>
            <button type="button" className="tm-button tm-primary" onClick={() => {
              setRemoveTrip(undefined);
              navigate('/trips/' + trip.id + '/expenses');
            }}>{en ? 'View expenses' : 'Xem chi phí'}</button>
          </>}>
          <p>{en
            ? 'Your trip is still here. Settle balances, group funds and deposits, then resolve any pending or disputed transfers.'
            : 'Chuyến đi vẫn được giữ nguyên. Hãy xử lý số dư, quỹ nhóm, tiền cọc và các khoản đang chờ xác nhận hoặc tranh chấp.'}
            {trip.state === 'CLOSED' && (en
              ? ' Reopen the trip if you need to return funds or update a deposit.'
              : ' Mở lại chuyến đi nếu cần hoàn quỹ hoặc xử lý tiền cọc.')}</p>
        </Modal>
      : <ConfirmRemoval title={t("Xóa chuyến đi")} pending={remove.pending} error={remove.error}
          label={t("Xác nhận xóa")} keep={t("Hủy")} progress={t("Đang xử lý…")} cancel={() => setRemoveTrip(undefined)} confirm={async () => {
            if (await remove.run(removeTrip)) navigate('/trips');
          }}>{t("Mọi thành viên sẽ mất quyền truy cập chuyến đi này.")}
          {trip.state === 'OPEN' && (en
            ? ' To keep your records and stop edits, choose Close trip instead.'
            : ' Nếu muốn giữ lại lịch và sổ chi phí, bạn có thể chọn Đóng chuyến đi.')}</ConfirmRemoval>)}
  </div>;
}
