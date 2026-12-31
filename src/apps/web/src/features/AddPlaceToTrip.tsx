import {companionEnabled} from '@/lib/companion';
import {readResource} from '@/lib/api';
import {retryPlanCheck} from './assistant/retryPlanCheck';
import {useTripClock} from './useTripClock';
import {availableTimes} from './availableTimes';
import {VisitConsent} from './VisitConsent';
import { relatedIdeas, visitsFor } from '@tripmate/api-contract/journey';
import { SlotNotice } from './SlotNotice';
import { inspectSlot, maxTripDays, lastTripDate } from '@tripmate/api-contract';
import { useTripChoices, tripGroups,sameDestination } from './useTripChoices';
import { useTranslate } from '@/lib/language';
import { useLayoutEffect, useState } from 'react';
import { signalKey } from '@/lib/signalKey';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import { stopKey, type StopAttempt } from '@/state/stopRecovery';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Users, MapPin, Search, Clock3, CalendarPlus } from 'lucide-react';
import { More, Message, Modal } from '@/components/tripmate/Controls';
import { operationKey, TripMateError, useResource, useMutation, usePaged, useVisiblePages } from '@/lib/api';
import { applyTrip, type TripResult, type TripEntry } from './journey';

import type { z } from 'zod';
import type { tripMember } from '@tripmate/api-contract/connection';
import { usePageVisibility } from '@/lib/pageVisibility';

const roles = { OWNER: 'Trưởng chuyến', EDITOR: 'Biên tập viên', COMPANION: 'Bạn đồng hành', VIEWER: 'Chỉ xem' } as const;

// These are civil dates, independent of the device's time zone. Only
// offer a shortcut when the complete, confirmed range fits in one row.
function shortTripDays(start:string,end:string){
  const first=Date.parse(start),count=(Date.parse(end)-first)/86400000+1;
  if(!Number.isInteger(count) || count<1 || count>3)return [];
  return Array.from({length:count},(_,i)=>new Date(first+i*86400000).toISOString().slice(0,10));
}

function CheckGroup({ id, role, onDenied }: {id: string; role: keyof typeof roles; onDenied: (error: TripMateError) => void}) {
  const t = useTranslate();
  const [open, setOpen] = useState(false);
  usePageVisibility(hidden => { if (hidden) setOpen(false); });
  const members = usePaged<z.infer<typeof tripMember>>(open ? '/v1/trips/' + id + '/members' : null);
  const { denied, failure, retry } = useVisiblePages(members, false);
  useLayoutEffect(() => {
    if (open && denied && failure instanceof TripMateError) onDenied(failure);
  }, [open, denied, failure, onDenied]);
  if (denied) return null;
  return <div className="tm-trip-choice">
    <span>{t(roles[role])}</span>
    <button type="button" className="tm-inline-action" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Users size={16} aria-hidden="true"/>{t("Thành viên")}
    </button>
    {open && <div>
      <Message loading={members.loading} error={failure} retry={failure ? retry : undefined}/>
      {members.items.map(member => <div key={member.uid}><strong>{member.name}</strong> · {t(roles[member.role])}</div>)}
      <More cursor={failure ? null : members.cursor} pending={members.more.pending} onMore={() => void members.more.run(undefined)}/>
    </div>}
  </div>;
}

export type StopSource = { editorial?:{place:string;note:string;choice:string};idea?:true;id?: string; name: string; destination: string; photo?: string; manualPoint?:[number,number]; fromMap?:true };

type Schedule = { id:string; role:'OWNER'|'EDITOR'|'COMPANION'; dated:boolean; revision:number; depth:number; conflict?:boolean };
function tripAnchor(schedule?: Schedule) {
  return schedule && {id:schedule.id, depth:schedule.depth, atEnd:false};
}
export type StopDraft = { schedule?: Schedule; day: string; time: string };

function checkPlan(path:string, signal:AbortSignal){
  const generation=useSession.getState().generation;
  return retryPlanCheck(()=>readResource<TripResult>(path,signal),signal,
    error=>error instanceof TripMateError && error.retryable &&
      [502,503,504].includes(error.status) && !error.retryAfterSeconds,
    ()=>useSession.getState().generation===generation && navigator.onLine && !document.hidden);
}

export function AddPlaceToTrip({ place, close, groupTrip, fromComment, placeOrigin, draft, onSuspend, onAdded }: {
  onAdded?: (result: { title: string; suggested: boolean; target: string }) => void;
  placeOrigin?: {postId:string;commentId?:string};
  fromComment?: boolean; groupTrip?: string | null; place: StopSource; close: () => void;
  draft?: StopDraft; onSuspend?: (draft: StopDraft) => void;
}) {
  const t = useTranslate();
  const [hidden,setHidden] = useState(document.hidden);
  // Repeat the pages the reader opened with fresh cursors. Keep the anchor
  // fixed for this read so changing the select never restarts pagination.
  const [anchor, setAnchor] = useState(() => tripAnchor(draft?.schedule));
  const trips = usePaged<TripEntry>(hidden ? null : '/v1/trips', false, anchor?.depth, undefined, anchor);
  const [choice, select] = useState<string | undefined>(fromComment || onAdded ? '' : undefined);
  const [acknowledged,acknowledge]=useState('');
  const point=place.fromMap ? place.manualPoint : undefined;
  const [manualStart] = useState(operationKey);
  const remember = () => {
    if (place.id) return;
    const starts = useWorkspace.getState().manualStarts;
    starts.set(manualStart, { editorial:place.editorial,idea:place.idea,name:place.name, destination:place.destination, manualPoint:point });
    if (starts.size > 24) starts.delete(starts.keys().next().value!);
  };
  const eligible = trips.items.filter(item => item.available && item.trip.state === 'OPEN' && (item.role === 'OWNER' || item.role === 'EDITOR' || item.role === 'COMPANION'));
  const {labels,dates,period}=useTripChoices(eligible,place.destination);
  const [past,showPast]=useState(false);
  const suggested = eligible.find(item => item.id === groupTrip);
  const [review, setReview] = useState<{error?:TripMateError; schedule?:Schedule} | undefined>(() =>
    draft?.schedule && {schedule:draft.schedule});
  // The refreshed list must independently confirm the original editor
  // and trip. Calendar changes need a new date, never an implicit conversion.
  const schedule = review?.schedule;
  const restored = schedule && labels.find(({item}) => item.id === schedule.id &&
    item.role === schedule.role &&
    item.trip.revision >= schedule.revision)?.item;
  const tripId = restored?.id ?? choice ?? (groupTrip !== undefined ? suggested?.id ?? '' : !trips.cursor && labels.length===1 && labels[0].group!==4 && (!place.destination || sameDestination(labels[0].item.trip.destination,place.destination)) ? labels[0].item.id : '');
  const chosen = labels.find(({item}) => item.id === tripId);
  const [day,setDay] = useState(draft?.day ?? '');
  const [time,setTime] = useState(draft?.time ?? '');
  const selected = chosen?.item;
  const trip = selected?.trip ?? null;
  // A restored tab must not show a previous grant or silently switch to
  // another trip when the old one disappears. Keep the draft in memory
  // until a new list confirms the same destination and role.
  usePageVisibility(value => {
    setHidden(value);
    if (!value) return;
    const resume: Schedule | undefined = trips.loading || trips.error ? schedule
      : restored && schedule ? {...schedule,depth:trips.depth}
      : selected && selected.role !== 'VIEWER'
        ? {id:selected.id, role:selected.role, dated:!!selected.trip.startDate, revision:selected.trip.revision, depth:trips.depth}
        : undefined;
    setAnchor(tripAnchor(resume));
    setReview(resume ? {schedule:resume} : undefined);
    // A comment sheet unmounts with the thread while checking visibility.
    // Never carry the previous role's date and time to a different choice.
    onSuspend?.({schedule:resume, day:resume ? day : '', time:resume ? time : ''});
    select('');
  });
  const proposing = selected?.available && selected.role === 'COMPANION';
  const ideas = '/trips/' + tripId + '/planner?ideas=1';
  const key = stopKey(tripId, {...place,coordinates:point});
  function rememberProposal() {
    useWorkspace.getState().update('proposalLookup', {
      key: manualStart, tripId, placeId: place.id,
      label: place.id ? undefined : place.name.trim().normalize('NFC').replace(/\s+/gu, ' ').toLowerCase(),
    });
  }
  const attempts = useWorkspace(state => state.pendingStops);
  const previous = trip ? attempts[key]?.body : undefined;
  const fields = previous?.action === 'save-stop' ? previous.fields : undefined;
  const changedMode = restored && schedule && Boolean(trip?.startDate) !== schedule.dated;
  const limit = trip?.startDate && (trip.automaticEnd || !trip.endDate)
    ? [lastTripDate(trip.startDate), trip.endDate ?? ''].sort()[1] : trip?.endDate;
  const outside = !!trip && !!day && (trip.startDate ? day < trip.startDate || !!limit && day > limit
    : !Number.isInteger(Number(day)) || Number(day)<1 || Number(day)>maxTripDays);
  let previousDay = '';
  if (day && changedMode) {
    const dated = schedule?.dated ?? !!trip?.startDate;
    if (!dated) previousDay = t("Ngày") + ' ' + day;
    else previousDay = Number.isFinite(Date.parse(day)) ? dates.format(new Date(day)) : day;
  }
  const needsDay = !proposing && !previous && (!!previousDay || !!outside || (!day && !!time));
  const timed = !!trip && !hidden && !proposing && !previous && !needsDay && !!day && !!time;
  const matchPin=!!trip && !hidden && !previous && !proposing && !!(place.id || place.fromMap || place.idea);
  const plan = useResource<TripResult>(timed || matchPin ? '/v1/trips/'+tripId : null,
    companionEnabled ? checkPlan : undefined);
  const verified = plan.data && plan.data.role === selected?.role && plan.data.trip.revision === trip?.revision;
  // Do not fetch a plan for speculative timing. Only use an already verified revision.
  const mayOffer=!!(trip && verified && matchPin && !needsDay && day && !time && !changedMode && !schedule?.conflict);
  const check = timed && verified && plan.data ? inspectSlot(plan.data.activities,{
    time, date:trip.startDate ? day : null, dayIndex:trip.startDate ? null : Number(day), placeId:place.id,
  },trip.timezone) : undefined;
  const visits=matchPin && verified && plan.data?visitsFor(plan.data.activities,place.id,undefined,place.editorial):[];
  const similar=!visits.length && matchPin && verified && plan.data?.activities.find(stop=>relatedIdeas(stop,{title:place.name,coordinates:point}));
  const approval=visits.length || similar ? JSON.stringify([tripId,trip?.revision,visits[0]?.id || (similar && similar.id)]) : '';
  const checking = (timed && !check) || (matchPin && !verified);
  const undecided=!!approval && acknowledged!==approval;
  const quickDays=trip?.startDate && trip.endDate && !trip.automaticEnd && !proposing && !previous &&
    !changedMode && !outside ? shortTripDays(trip.startDate,trip.endDate):[];
  function changeDay(value: string) {
    if (changedMode && schedule && restored) {
      setReview({schedule:{...schedule,dated:!!restored.trip.startDate,revision:restored.trip.revision}});
    }
    setDay(value);
  }
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const tripOrigin = pathname === '/explore' || pathname === '/search' ? 'explore' :
    pathname.startsWith('/saved') ? 'saved' : pathname.startsWith('/places/') ? 'place' : pathname.startsWith('/posts/') ? 'post' : undefined;
  const add = useMutation(async () => {
    if (!trip || needsDay || checking || undecided || check?.clockIssue==='gap') return;
    const actor = useWorkspace.getState().actor;
    const generation=useSession.getState().generation;
    const existing = useWorkspace.getState().pendingStops[key];
    if (existing?.body.operationId !== previous?.operationId) return;
    const body: StopAttempt['body'] = existing?.body ?? (proposing
      ? { action: 'suggest', editorial:place.editorial, placeOrigin, operationId: operationKey(), baseRevision: trip.revision, ...(place.id ? { placeId: place.id } : { location: place.name, coordinates:point }) }
      : { action: 'save-stop', editorial:place.editorial, repeatOf:visits[0]?.id, placeOrigin, operationId: operationKey(), baseRevision: trip.revision, stopId: crypto.randomUUID(),
          fields: { title: place.name, placeId: place.id ?? null, location: place.id ? undefined : place.name, coordinates:point,
            time: day && time || null, date: trip.startDate && day || null, dayIndex: !trip.startDate && day ? Number(day) : null, sharedNote: '' }, privateNote: '' });
    if (!existing) useWorkspace.setState(state => ({
      pendingStops: { ...state.pendingStops, [key]: { tripId, createdAt: Date.now(), body } },
    }));
    const finish = () => useWorkspace.setState(state => {
      if (state.actor !== actor || state.pendingStops[key]?.body.operationId !== body.operationId) return state;
      const pendingStops = { ...state.pendingStops };
      delete pendingStops[key];
      return { pendingStops };
    });
    try {
      const receipt = await applyTrip(tripId, body, Boolean(existing));
      if (receipt.status !== 'confirmed' || receipt.operationId !== body.operationId) throw new TripMateError(503, 'authority-unavailable');
      const target = body.action === 'save-stop' && (body.fields.date || body.fields.dayIndex)
        ? '/trips/' + tripId + '/planner?stop=' + body.stopId : ideas;
      const addedIdea = body.action === 'save-stop' && target === ideas ? body.stopId : undefined;
      const uid = useSession.getState().user?.uid;
      const proposalId = body.action === 'suggest' && uid
        ? receipt.proposalId ?? await signalKey(uid, body.operationId).catch(() => undefined) : undefined;
      return { target, finish, addedIdea, proposalId, suggestion: body.action === 'suggest' };
    } catch (error) {
      if (error instanceof TripMateError && [400,403,404,409,422].includes(error.status)) {
        finish();
        if (error.code==='post-unavailable' && body.placeOrigin && generation===useSession.getState().generation) {
          window.dispatchEvent(new CustomEvent('tripmate:post-write-denied',{detail:{postId:body.placeOrigin.postId,error}}));
        }
        if (error.code !== 'suggestion-pending' && [403,404,409].includes(error.status)) {
          const retry = error.code === 'conflict' && error.currentRevision && error.currentRevision > body.baseRevision &&
            body.action === 'save-stop' && selected?.available && (selected.role === 'OWNER' || selected.role === 'EDITOR') &&
            (body.fields.date || body.fields.dayIndex)
            ? {id:tripId, role:selected.role, dated:!!body.fields.date, revision:error.currentRevision, depth:trips.depth, conflict:true} : undefined;
          setAnchor(tripAnchor(retry));
          setReview({error,schedule:retry});
          select('');
          const prior = retry && body.action === 'save-stop' ? body.fields : undefined;
          setDay(prior?.date ?? String(prior?.dayIndex ?? ''));
          setTime(prior?.time ?? '');
          trips.refresh();
        }
      }
      throw error;
    }
  }, trip ?? undefined);
  const pending = add.error instanceof TripMateError && add.error.code === 'suggestion-pending';
  if (hidden) return null;
  return <Modal className="tm-schedule-sheet tm-add-to-trip" title={t(place.idea?'Thêm ý tưởng':'Thêm vào chuyến đi')} sheet busy={add.pending} close={close}>
    <form className="tm-form" onKeyDown={event => {
      // Completing the date or time is not consent to change the trip.
      if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
      if (event.repeat && event.target instanceof HTMLButtonElement && event.target.type === 'submit') event.preventDefault();
      if (!(event.target instanceof HTMLInputElement)) return;
      event.preventDefault();
      if (!event.repeat && event.target.validity.valid) {
        event.currentTarget.querySelector<HTMLButtonElement>('button[type=submit]:enabled')?.focus();
      }
    }} onSubmit={async event => {
      event.preventDefault();
      if (pending || needsDay) return;
      const confirmed = await add.run(undefined);
      // When the form disappears during a save, leave the operation in
      // recovery. The next explicit retry can verify it without writing twice.
      if (confirmed && event.target instanceof HTMLFormElement && event.target.isConnected) {
        confirmed.finish();
        if (onAdded && trip) {
          onAdded({title:trip.title,suggested:confirmed.suggestion,target:confirmed.target});
          return;
        }
        // Back may win a race with lazy loading the planner. A confirmed
        // stop must not leave the submit form mounted for a second send.
        close();
        const lookup = confirmed.suggestion && !confirmed.proposalId;
        if (lookup) rememberProposal();
        navigate(confirmed.target, { state: { tripOrigin, addedIdea: confirmed.addedIdea,
          proposalId: confirmed.proposalId, proposalLookup: lookup ? manualStart : undefined } });
      }
    }}>
      <div className="tm-place-match">
        {place.photo ? <img src={place.photo} alt=""/> : place.id ? <MapPin size={20} /> : <CalendarPlus size={20}/>}
        <strong>{place.name}{(place.id || place.idea) && place.destination && !place.name.toLocaleLowerCase().includes(place.destination.toLocaleLowerCase()) && ' · ' + place.destination}</strong>
      </div>
      {place.idea && <small className="tm-idea-scope">{t('Chưa có địa chỉ hoặc ghim. Nhóm chỉ thấy tên và nguồn gợi ý.')}</small>}
      {!place.id && !place.idea && <div className="tm-actions">
        {point ? <details className="tm-manual-point"><summary>{t('Tọa độ')}</summary>{point.join(', ')}</details>
          : <small className="tm-muted">{t("Điểm tự nhập · Chưa có tọa độ để chỉ đường.")}</small>}
        <a className="tm-inline-action" target="_blank" rel="noreferrer"
          href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(point?.join(',')??place.name)}><Search size={15}/> {t("Tìm trên bản đồ")}</a>
      </div>}
      {!proposing && groupTrip !== undefined && trips.data && !trips.loading && (!suggested || suggested.id === tripId) &&
        <small className="tm-muted">{suggested ? t("Bạn đang thêm vào chuyến của nhóm.") : t("Chuyến của nhóm chưa có trong danh sách có thể chỉnh sửa.")}</small>}
      {!!eligible.length && <label>{t("Chuyến đi", 1)}<select value={tripId} onChange={event => {setReview(undefined);select(event.target.value);acknowledge('');setDay('');setTime('');}} disabled={add.pending} required>
        <option value="">{t("Chọn chuyến đi")}</option>
        {tripGroups.map((group,index)=>{
          const rows=labels.filter(row=>row.group===index && (index!==4 || past || row.item.id===tripId));
          return rows.length>0 && <optgroup key={group} label={t(group)}>
            {rows.map(({item,label})=><option key={item.id} value={item.id}>{item.id===tripId && !chosen?.detail?item.trip.title:label}
              {item.id!==tripId && attempts[stopKey(item.id,{...place,coordinates:point})]?' '+t('· Chưa xác nhận'):''}
              {item.id!==tripId && (item.role==='COMPANION'?' '+t('· Đề xuất'):' · '+t('Chỉnh lịch'))}</option>)}
          </optgroup>
        })}
      </select></label>}
      {labels.some(row=>row.group===4) && <button type="button" className="tm-inline-action" aria-expanded={past}
        onClick={()=>showPast(!past)}>{t(past?'Thu gọn chuyến đã kết thúc':'Xem chuyến đã kết thúc')}</button>}
      {chosen && <small className="tm-trip-context">
        {chosen.item.trip.title.length>24 && <strong>{chosen.item.trip.title}</strong>}
        <span>{chosen.item.trip.destination && chosen.item.trip.destination+' · '}{period(chosen.item.trip.startDate,chosen.item.trip.endDate)}</span>
        <span>{t(roles[chosen.item.role])}{chosen.group===4 && ' · '+t(tripGroups[4])}</span>
      </small>}
      {trip && !place.fromMap && place.destination && trip.destination && !sameDestination(trip.destination,place.destination) &&
        <p role="status">{t('Khác khu vực chuyến đi')} · {trip.destination}. {t('Bạn vẫn có thể thêm nếu đi nhiều nơi.')}</p>}
      {chosen?.detail && <CheckGroup key={tripId} id={tripId} role={chosen.item.role} onDenied={error => {
        setAnchor(undefined);
        setReview({error});
        select('');
        setDay('');
        setTime('');
        acknowledge('');
        trips.refresh();
      }}/>}
      {trips.cursor && <button type="button" className="tm-inline-action" disabled={trips.more.pending}
        onClick={() => void trips.more.run(undefined)}>{t('Tải thêm chuyến đi')}</button>}
      <Message error={trips.error ?? trips.more.error ?? (restored ? undefined : review?.error) ?? (pending || previous ? undefined : add.error)} loading={trips.loading} retry={trips.error || trips.more.error ? trips.refresh : undefined} />
      {restored && !needsDay && !proposing && (schedule?.conflict || restored.trip.revision !== schedule?.revision) && !previous && <small role="status">{t("Lịch trình đã thay đổi. Kiểm tra ngày giờ trước khi thêm lại.")}</small>}
      {trip && place.fromMap && <small>{point?t('Nhóm sẽ nhận tên và tọa độ đã chọn, không nhận liên kết gốc.'):t('Nhóm chỉ nhận tên đã nhập.')}
        {place.destination && trip.destination && !sameDestination(trip.destination,place.destination) && ' '+t('Địa điểm có thể khác khu vực chuyến đi')+' · '+trip.destination}</small>}
      <VisitConsent tripId={tripId} visits={similar?[similar]:visits} similar={!!similar}
        checked={!undecided} disabled={add.pending} change={value=>acknowledge(value?approval:'')}/>
      {trip && !place.id && !place.fromMap && !place.idea && <small className="tm-muted">{t(fromComment ? 'Chỉ thêm địa chỉ vào chuyến đã chọn. Nội dung bình luận và tên tác giả sẽ không được gửi.' : 'Chỉ thêm địa điểm, không chia sẻ bài viết.')}</small>}
      {trip && place.id && fromComment && !pending && !previous && <small className="tm-muted">
        {proposing ? t("Nhóm sẽ nhận đề xuất địa điểm, không kèm bình luận hay tên người viết. Trưởng chuyến hoặc biên tập viên sẽ duyệt.")
          : t("Chỉ thêm địa điểm, không kèm bình luận hay tên người viết.")}
      </small>}
      {proposing && !place.fromMap && !place.idea && !pending && !previous && !(fromComment && place.id) && <small className="tm-muted">{t("Nhóm chỉ nhận tên địa điểm. Trưởng chuyến hoặc người chỉnh sửa sẽ duyệt trước khi xếp lịch.")}</small>}
      {proposing && place.idea && !pending && !previous && <small>{t('Trưởng chuyến hoặc biên tập viên sẽ duyệt đề xuất.')}</small>}
      {pending && <div role="status">{t("Địa điểm này đang chờ duyệt.")} <Link className="tm-inline-action" to={ideas} onClick={rememberProposal} state={{ tripOrigin, proposalLookup: manualStart }}>{t("Xem đề xuất")}</Link></div>}
      {previous && !add.pending && <div role="alert" className="tm-stop-recovery">
        <strong>{previous.action === 'suggest' ? t('Chưa xác nhận đề xuất') : t('Chưa xác nhận lần lưu trước')}</strong>
        {fields && <div>{fields.date ? new Date(fields.date).toLocaleDateString(document.documentElement.lang || 'vi', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : (fields.dayIndex ? t('Ngày') + ' ' + fields.dayIndex : t('Ý tưởng chưa xếp lịch'))}{fields.time && ' · ' + fields.time}</div>}
        <small className="tm-muted">{t("TripMate sẽ kiểm tra trước để tránh gửi trùng.")}</small>
        {add.error && <small>{t("Chưa thể xác nhận. Bạn có thể quay lại sau.")}</small>}
      </div>}
      {!!quickDays.length && <div className="tm-trip-shortcuts" role="group" aria-label={t('Chọn ngày trong chuyến đi.')}>
        {quickDays.map((date,index)=><button key={date} type="button" disabled={add.pending} aria-pressed={day===date}
          aria-label={t('Ngày')+' '+(index+1)+' · '+dates.format(new Date(date))} onClick={()=>changeDay(date)}>
          <span>{t('Ngày')} {index+1}</span><time dateTime={date}>{date.slice(5).split('-').reverse().join('/')}</time>
        </button>)}
      </div>}
      {trip && !proposing && !previous && <div className="tm-calendar-pair">
        <label>{trip.startDate ? t("Ngày đi") : t("Ngày thứ mấy")}<input disabled={add.pending} type={trip.startDate ? 'date' : 'number'} min={trip.startDate ?? 1} max={limit ?? (trip.startDate ? undefined : maxTripDays)} value={changedMode ? '' : day} onChange={e => changeDay(e.target.value)} /></label>
        <label>{t("Giờ bắt đầu")}<input type="time" value={time} disabled={(!day && !time) || add.pending} onChange={e => setTime(e.target.value)}/></label>
      </div>}
      {mayOffer && !undecided && trip && plan.data && <TimePicks day={day} dated={!!trip.startDate} zone={trip.timezone}
        activities={plan.data.activities} place={place.id} disabled={add.pending} choose={setTime}/>}
      {check && <SlotNotice check={check} change={setTime} disabled={add.pending}/>}
      {checking && (plan.loading || plan.refreshing ? <small role="status">{t('Đang kiểm tra lịch…')}</small> :
        <button type="button" className="tm-inline-action" onClick={()=>{trips.refresh();plan.refresh();}}>{t('Chưa kiểm tra được lịch trùng. Thử lại')}</button>)}
      {trip && !proposing && !previous && !needsDay && <small className="tm-muted">{t(day ? 'Thay đổi lịch chung của chuyến.' : 'Nhóm sẽ thấy ý tưởng này. Chưa đặt ngày giờ.')}</small>}
      {needsDay && (outside && !previousDay ? <div role="alert">
        <small>{t("Chọn ngày trong chuyến đi.")} {trip?.startDate ? period(trip.startDate,limit) : t('Ngày')+' 1–'+maxTripDays}</small>
        <button type="button" className="tm-inline-action" onClick={()=>{changeDay('');setTime('');}}>{t('Bỏ ngày và giờ')}</button>
      </div> : previousDay ? <div className="tm-stack" role="alert">
        <small>{t("Lịch mới")} · {period(trip?.startDate,trip?.endDate)}</small>
        <small>{t("Ngày cũ")} · {previousDay}. {t("Chọn lại ngày theo lịch mới hoặc bỏ ngày giờ để lưu vào ý tưởng.")}</small>
        <button type="button" className="tm-inline-action" onClick={() => {changeDay('');setTime('');}}>{t("Bỏ ngày và giờ")}</button>
      </div> : <small role="status">{t("Chọn ngày cho giờ này hoặc bỏ giờ để lưu vào ý tưởng.")}</small>)}
      {eligible.length > 0 && !pending && <button type="submit" className="tm-button tm-primary" disabled={!trip || needsDay || checking || undecided || check?.clockIssue==='gap' || add.pending}>{previous && !add.pending ? t('Kiểm tra và thử lại') : add.pending ? t('Đang xử lý…') : proposing ? t('Gửi đề xuất') : needsDay ? t("Chọn ngày") : check?.overlaps.length ? t('Vẫn lưu lịch trùng') : day ? t("Thêm vào lịch") : t("Lưu vào ý tưởng")}</button>}
      {!add.pending && <Link className={trips.data && !eligible.length && !trips.cursor ? 'tm-button tm-primary' : 'tm-inline-action'} to="/trips/new" onClick={remember} state={place.id ? { place, tripOrigin, placeOrigin } : { manualStart, tripOrigin, placeOrigin }}>{t(place.idea?'Tạo chuyến đi với ý tưởng này':'Tạo chuyến đi với địa điểm này')}</Link>}
    </form>
  </Modal>;
}

function TimePicks({day,dated,zone,activities,place,disabled,choose}:{
  day:string;dated:boolean;zone:string;activities:TripResult['activities'];place?:string;disabled:boolean;choose:(at:string)=>void;
}){
  const clock=useTripClock();
  const t=useTranslate();
  const options=availableTimes(activities,{
    date:dated?day:null,dayIndex:dated?null:Number(day),placeId:place,
  },zone,clock);
  if(!options.length)return null;
  return <div className="tm-time-picks" role="group" aria-label={t('Gợi ý giờ bắt đầu')}>
    <div><Clock3 size={16}/>{options.map(at=><button key={at} type="button" disabled={disabled}
      onClick={e=>{
        const field=e.currentTarget.form?.querySelector<HTMLInputElement>('input[type=time]');
        choose(at);
        field?.focus({preventScroll:true});
      }}>{at}</button>)}</div>
    <small>{t('Tạm tính 60 phút, chừa 15 phút giữa hai nơi. Chưa kiểm tra giờ mở cửa.')}</small>
  </div>;
}
