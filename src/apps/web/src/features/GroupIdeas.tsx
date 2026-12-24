import {useProposalVisits} from './VisitConsent';
import { SlotNotice } from './SlotNotice';
import { inspectSlot, maxTripDays } from '@tripmate/api-contract';
import { ChevronDown } from 'lucide-react';
import { PhotoOriginPreview, ProposalPhoto, type PhotoOrigin } from './ProposalPhoto';
import { SlotChange } from './SlotChange';
import { DayRail } from './DayRail';
import { useAddressField } from './useAddressField';
import { useDisconnected, usePageVisibility } from '@/lib/pageVisibility';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useWorkspace } from '@/state/workspace';
import { firebaseAuth, useSession } from '@/lib/session';
import { signalKey, watchDecisions } from '@/lib/chatSignal';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { suggestion } from '@tripmate/api-contract/journey';
import type { z } from 'zod';
import { Message, Modal, More } from '@/components/tripmate/Controls';
import { TripMateError, operationKey, useMutation, usePaged, useResource } from '@/lib/api';
import { useLanguage, useTranslate } from '@/lib/language';
import { applyTrip, type TripMutation, type TripResult } from './journey';

type Source = { tripId: string } & ({ meeting: string; venueId?: string } | { meeting?: undefined; venueId?: never });

export function GroupIdeas(source: Source) {
  const { meeting } = source;
  const generation = useSession(state => state.generation);
  const [open, setOpen] = useState(false);
  const t = useTranslate();
  return <>{!meeting && ' · '}<button className={meeting ? 'tm-inline-action tm-meeting-propose' : 'tm-inline-action tm-vote-open'} type="button" aria-haspopup="dialog"
    onClick={() => setOpen(true)}>{t(meeting ? 'Đề xuất cho chuyến đi' : 'Cùng chọn')}</button>
    {open && createPortal(<Ideas key={generation} {...source} close={() => setOpen(false)}/>, document.body)}</>;
}

type PlaceOrigin = Omit<PhotoOrigin,'mediaId'>;
type Intent = ({ action:'suggest'; photo?:PhotoOrigin; placeOrigin?:PlaceOrigin } & ({location:string} | {placeId:string})) | { action:'vote'; suggestionId:string; support:boolean }
  | { action:'accept-suggestion'; suggestionId:string; repeatOf?:string; day?:number; time?:string };

export function Ideas({tripId,meeting,venueId,close,origin,image,placeOrigin}: Source & {placeOrigin?:PlaceOrigin;image?:PhotoOrigin;close:()=>void;origin?:string}) {
  const t = useTranslate();
  const language = useLanguage(state=>state.language);
  const formatDate = (day: string) => new Date(day).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
  const [hidden,setHidden] = useState(document.hidden);
  usePageVisibility(setHidden);
  const disconnected=useDisconnected();
  const trip = useResource<TripResult>(hidden || disconnected ? null : '/v1/trips/'+tripId, undefined, true);
  const {role,trip:summary} = trip.data ?? {};
  const canEdit = role === 'OWNER' || role === 'EDITOR';
  const active = summary?.state === 'OPEN' && role !== 'VIEWER';
  const allowed = !!role && role !== 'VIEWER';
  const rows = usePaged<z.infer<typeof suggestion>>(allowed ? '/v1/trips/'+tripId+'/suggestions' : null, 'loaded-pages');
  const generation = useSession(state => state.generation);
  const uid = useSession(state => state.user?.uid);
  const draft = useWorkspace(state => state.ideaDrafts.get(tripId));
  // Reviewing a chat suggestion must never replace a separate trip draft.
  const [tall,setTall]=useState(false);
  const [linkImage,setLinkImage]=useState(true);
  const [candidate,setCandidate] = useState(meeting ?? '');
  const location = meeting ? candidate : draft?.location ?? '';
  const start = summary?.startDate ?? null;
  const edit = (patch: {location?:string; slot?:string; day?:string; time?:string; clear?:boolean}) => {
    if (useSession.getState().generation !== generation) return;
    useWorkspace.setState(state => {
      const ideaDrafts = new Map(state.ideaDrafts);
      const prior = ideaDrafts.get(tripId);
      const slots = {...prior?.slots};
      if (patch.slot) {
        const old = slots[patch.slot];
        if (patch.clear) delete slots[patch.slot];
        else slots[patch.slot] = {
          day:patch.day ?? old?.day ?? '1', time:patch.time ?? old?.time ?? '',
          // A time edit does not consent to moving the visit to a different date.
          start:old && patch.day === undefined ? old.start : start,
        };
      }
      const location = patch.location ?? prior?.location ?? '';
      if (location || Object.keys(slots).length) ideaDrafts.set(tripId,{location,slots});
      else ideaDrafts.delete(tripId);
      return {ideaDrafts};
    });
  };
  const changeLocation = (value:string) => meeting ? setCandidate(value) : edit({location:value});
  // Catalog pins keep their identity even when a typed label looks identical.
  const normalize = (text: string) => text.trim().normalize('NFC').replace(/\s+/gu,' ').toLowerCase();
  // Match the current itinerary, including stops added outside the ballot.
  // A former suggestion may already have been removed or moved elsewhere.
  const submitButton = useRef<HTMLButtonElement>(null);
  const [editing,setEditing] = useState(false);
  const [repeat,setRepeat] = useState<string>();
  const address = useAddressField(location, value => {
    setEditing(true);
    setRepeat(undefined);
    changeLocation(value);
  });
  const samePlace=venueId || (meeting && normalize(meeting)===normalize(address.label));
  const attached=samePlace ? image : undefined;
  const photo=linkImage ? attached : undefined;
  const normalized = venueId ?? address.label.toLowerCase();
  useEffect(() => {
    if (repeat) submitButton.current?.focus();
  }, [repeat]);
  // Keep a manually edited field mounted even when the last keystroke
  // matches a scheduled address. Only an untouched chat pin opens read-only.
  const fromPin = !!meeting && !editing;
  const match = normalized || (fromPin ? normalize(meeting) : '');
  const scheduled = match && allowed ? trip.data?.activities?.find(stop => venueId
    ? stop.placeId === venueId
    : !stop.placeId && stop.location && normalize(stop.location) === match) : undefined;
  const showSchedule = scheduled && repeat !== scheduled.id;
  const stopLink = (stop: Pick<TripResult['activities'][number], 'id'|'date'|'dayIndex'|'time'>) =>
    <Link onClick={close} to={'/trips/'+tripId+'/planner?stop='+stop.id+(!stop.date && !stop.dayIndex ? '&ideas=1' : '')}>
      {[stop.date ? formatDate(stop.date) : (stop.dayIndex ? t('Ngày')+' '+stop.dayIndex : t('Chưa xếp ngày')),stop.time,t('Xem trong lịch')].filter(Boolean).join(' · ')}
    </Link>;
  const pending = rows.items.find(row => row.status === 'pending' && (venueId ? row.placeId === venueId : !row.placeId && row.title.toLowerCase() === normalized));
  // Disabling a button between pointerdown and pointerup drops the click.
  // Lock only our own just-submitted row until its fresh state arrives.
  const [committed,setCommitted] = useState<string>();
  if (committed && !rows.refreshing) setCommitted(undefined);
  const [sentVenue,setSentVenue] = useState(false);
  const [duplicate,setDuplicate] = useState('');
  const checkMore = !!duplicate && duplicate === normalized && !pending && !!rows.cursor;
  const canSuggest = !showSchedule && !sentVenue && !(venueId && (rows.loading || rows.error)) && !!normalized && !pending && !checkMore && !(duplicate === normalized && rows.refreshing);
  const [retried,setRetried] = useState<Error>();
  const [notice,setNotice] = useState('');
  const attempts = useRef(new Map<string,{ key:string; id:string; support?:boolean }>());
  useEffect(() => {
    // A fresh projection can confirm a lost vote before another device
    // reverses it. Don't reuse that receipt when the user votes again.
    if (!attempts.current.size) return;
    for (const row of rows.items) {
      const slot = 'vote:' + row.id;
      const attempt = attempts.current.get(slot);
      if (attempt && attempt.support === !!row.supported) attempts.current.delete(slot);
    }
  }, [rows.items]);
  const save = useMutation(async ({input,retry}:{input:TripMutation;retry:boolean}) => {
    try {
      const receipt = await applyTrip(tripId,input,retry);
      if (receipt.operationId !== input.operationId || receipt.status !== 'confirmed') {
        throw new TripMateError(503,'authority-unavailable');
      }
      return receipt;
    } catch (error) {
      // Another member can submit the same label while our write is in
      // flight. Its signal may already have arrived while sync was paused.
      if (input.action === 'suggest' && error instanceof TripMateError &&
          error.status === 409 && error.code === 'suggestion-pending') return 'existing' as const;
      throw error;
    }
  });
  // Stop a failing subscription for this role. A newly authorized role
  // needs its own listener, even when only the read-only planner remains.
  const [failedRole,setFailedRole] = useState<typeof role>();
  const offline = !!role && failedRole === role;
  const refresh = () => { setFailedRole(undefined); setRetried(save.error); trip.refresh(); rows.refresh(); };
  // A delayed write refusal cannot revoke a newer read-only projection.
  // Every denial of the trip itself still hides the entire panel.
  const refusedWrite = role === 'VIEWER' && save.error instanceof TripMateError &&
    save.error.status === 403 && save.error.code === 'role-denied';
  const problem = !refusedWrite && save.error !== retried ? save.error : rows.more.error;
  const failure = trip.error ?? rows.error ?? problem;
  const denied = [trip.error,rows.error,problem].some(error => error instanceof TripMateError && [401,403,404,410].includes(error.status));
  // A vote or suggestion doesn't advance the plan. An expense or itinerary
  // edit can still advance it while we're waiting for our own receipt.
  const pendingRevision = useRef(0);
  const [catchingUp,setCatchingUp] = useState(false);
  if (catchingUp && !trip.refreshing) setCatchingUp(false);
  const locked = save.pending || catchingUp;
  const refreshedDecision = useRef<string | undefined>(undefined);
  const sync = useEffectEvent((revision:number, decision?:string) => {
    if (document.hidden || denied || failure) return;
    if (save.pending) {
      pendingRevision.current = Math.max(pendingRevision.current, revision);
      return;
    }
    if (decision && decision === refreshedDecision.current && revision === summary?.revision) return;
    if (revision !== summary?.revision) trip.refresh();
    rows.refresh();
  });
  const lost = useEffectEvent(() => {
    pendingRevision.current = 0;
    refreshedDecision.current = undefined;
    setFailedRole(role);
    setDuplicate('');
    setRetried(save.error);
    setNotice('');
    trip.discard();
    rows.discard();
    trip.refresh();
  });
  useEffect(() => {
    // A suggestions denial can arrive before the grant notification.
    // Hide protected data immediately but keep listening for the role change.
    if (!uid || !role || offline || hidden || !firebaseAuth) return;
    let disposed = false;
    let timer: number | undefined;
    let stop: (() => void) | undefined;
    const fail = () => { if (!disposed) lost(); };
    void watchDecisions(tripId, role, uid, (revision, decision) => {
      if (disposed) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => sync(revision, decision), 250);
    }, fail).then(unsubscribe => {
      if (disposed) unsubscribe();
      else stop = unsubscribe;
    }).catch(fail);
    return () => { disposed = true; window.clearTimeout(timer); stop?.(); };
  }, [tripId, role, uid, hidden, offline]);
  const submit = async (intent:Intent) => {
    if (!summary || !active || locked || (intent.action !== 'suggest' && committed === intent.suggestionId)) return;
    const key = JSON.stringify([summary.revision,intent]);
    // Votes do not advance the itinerary revision. Withdrawing supersedes
    // any unacknowledged support for this row, and vice versa.
    const slot = intent.action === 'vote' ? 'vote:' + intent.suggestionId : key;
    const previous = attempts.current.get(slot);
    const retry = previous?.key === key;
    const id = retry ? previous.id : operationKey();
    attempts.current.set(slot,{key,id,support:intent.action === 'vote' ? intent.support : undefined});
    setNotice('');
    pendingRevision.current = 0;
    const result = await save.run({input:{...intent, operationId:id, baseRevision:summary.revision},retry});
    if (!result) return;
    attempts.current.delete(slot);
    // Reauthorize the new revision before allowing the next write. Keep
    // failures on their original operation key for receipt recovery.
    if (intent.action === 'accept-suggestion' || pendingRevision.current > summary.revision) {
      setCatchingUp(true);
      trip.refresh();
    }
    if (result === 'existing') {
      setDuplicate(normalized);
      rows.refresh();
      return;
    }
    if (intent.action === 'suggest') {
      setDuplicate('');
      setRepeat(undefined);
      setEditing(false);
      if ('placeId' in intent) setSentVenue(true);
      else changeLocation('');
    } else setCommitted(intent.suggestionId);
    if (intent.action === 'accept-suggestion') edit({slot:intent.suggestionId,clear:true});
    setNotice(intent.action === 'vote' ? 'Đã cập nhật phiếu' : intent.action === 'suggest' ? 'Vừa gửi đề xuất' : 'Đã cập nhật lịch nhóm');
    if (intent.action !== 'accept-suggestion' && uid) {
      // The immediate read below already includes this committed change.
      // Never wait on hashing to show the result. Unknown signals refresh as usual.
      void signalKey(uid, id).then(value => { refreshedDecision.current = value; }, () => {});
    }
    rows.refresh();
  };
  const max = summary?.startDate && summary.endDate ? Math.min(maxTripDays, 1+(Date.parse(summary.endDate)-Date.parse(summary.startDate))/86400000) : maxTripDays;
  const reviewVisits=useProposalVisits(trip.data);
  function schedule(row:z.infer<typeof suggestion>) {
    const {id,title,placeId}=row;
    const review=reviewVisits(row,locked || committed===id);
    const slot = draft?.slots[id];
    const day = slot?.day ?? '1';
    const index = Number(day);
    const valid = Number.isInteger(index) && index >= 1 && index <= max;
    const dateFor = (first: string | null) => first
      ? formatDate(new Date(Date.parse(first) + (index - 1)*86400000).toISOString())
      : t('Chưa chọn ngày');
    const shifted = slot && slot.start !== start;
    const blocked = locked || committed === id || review.blocked;
    const check = valid && !shifted && slot?.time && trip.data ? inspectSlot(trip.data.activities,{
      date:start ? new Date(Date.parse(start)+(index-1)*86400000).toISOString().slice(0,10) : null,
      dayIndex:index,time:slot.time,placeId,
    },trip.data.trip.timezone) : undefined;
    return <details ref={keepScheduleVisible} onToggle={event=>{
      const details=event.currentTarget;
      if (!details.open) return;
      setTall(true);
      if (!slot) edit({slot:id, day});
      requestAnimationFrame(()=>{
        if (details.open && details.isConnected) details.scrollIntoView({block:'nearest'});
      });
    }}>
      <summary><span>{t('Thêm vào lịch nhóm')}</span><ChevronDown size={18} aria-hidden="true"/></summary>
      <form onKeyDown={event=>{
        // Completing either field must not commit a stop for everyone.
        if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement) || event.nativeEvent.isComposing) return;
        event.preventDefault();
        event.currentTarget.querySelector<HTMLElement>('[role=status]')?.focus();
      }} onSubmit={event=>{
        event.preventDefault();
        if (!valid || shifted || blocked || check?.clockIssue==='gap') return;
        const time = slot?.time;
        void submit({action:'accept-suggestion',suggestionId:id,repeatOf:review.repeatOf,day:index,...(time && {time})});
      }}>
        {review.notice}
        {trip.data && <DayRail title={title} setTime={time=>edit({slot:id,time})} data={trip.data} day={index} time={slot?.time ?? ''} disabled={blocked}
          choose={n=>edit({slot:id,day:String(n)})}/>}
        <label>{t('Xếp vào ngày')}<input name="day" disabled={save.pending} type="number" min={1} max={max} required value={day} onChange={e=>edit({slot:id,day:e.target.value})}/></label>
        <label>{t('Chọn giờ ghé')}<input name="time" disabled={save.pending} type="time" value={slot?.time ?? ''} onChange={e=>edit({slot:id,time:e.target.value})}/></label>
        {check && <SlotNotice check={check} change={time=>edit({slot:id,time})} disabled={blocked}/>}
        <small tabIndex={-1} role="status">{!valid ? t('Chọn số ngày từ 1 đến {max}.').replace('{max}',String(max))
          : shifted ? t('Lịch chuyến đi đã đổi. Trước đây là {old}. Hiện tại là {next}.')
            .replace('{old}',dateFor(slot.start)).replace('{next}',dateFor(start))
            : start ? dateFor(start) : t('Ngày')+' '+index}</small>
        {valid && shifted && <button type="button" className="tm-inline-action" disabled={blocked}
          onClick={()=>edit({slot:id,day})}>{t('Dùng lịch mới')}</button>}
        <button type="submit" className="tm-inline-action" disabled={blocked || !valid || shifted || check?.clockIssue==='gap'}>{check?.overlaps.length ? t('Vẫn lưu lịch trùng') : t('Chốt lịch')}</button>
      </form>
    </details>;
  }
  return <Modal className="tm-schedule-sheet" headerAction={<ScheduleHeight tall={tall} setTall={setTall}/>} title={t('Địa điểm của nhóm')} close={close} busy={save.pending} sheet>
    <div className="tm-group-ideas">
      <Message error={failure} loading={trip.loading || rows.loading} retry={refresh}/>
      {disconnected && <p role="status">{t('Mất kết nối')}</p>}
      {!hidden && !denied && !disconnected && <>
      {offline && !failure && <button className="tm-inline-action" type="button" onClick={refresh}>{t('Tải lại')}</button>}
      {active && <small>{t(canEdit?'Bạn có thể chốt lịch.':'Chủ chuyến và người chỉnh sửa có thể chốt lịch.')}</small>}
      {allowed && trip.data?.activities.filter(stop=>'previousSlot' in stop && stop.previousSlot).map(stop=>
        <div key={stop.id}><strong>{stop.title}</strong><SlotChange stop={stop}/>{stopLink(stop)}</div>)}
      {summary && origin && <div className="tm-source-line">
        {photo && <PhotoOriginPreview photo={photo}/>}<small>{origin}</small>
      </div>}
      {active && attached && !pending && !sentVenue && !showSchedule &&
        <label className="tm-check tm-photo-consent"><input type="checkbox" role="switch" checked={linkImage} disabled={save.pending}
          onChange={e=>setLinkImage(e.target.checked)}/>{t('Kèm ảnh cho người còn quyền xem bài gốc')}</label>}
      {summary && <Link to={'/trips/'+tripId+'/planner'} onClick={close}>{summary.title} · {t('Xem lịch trình')}</Link>}
      {summary && !active && (meeting || role === 'VIEWER') && <p className="tm-muted">{t(role === 'VIEWER' ? 'Bạn chỉ có quyền xem chuyến đi này.' : 'Chuyến đi đã đóng đề xuất.')}</p>}
      {refusedWrite && <small role="status">{t('Thay đổi chưa được lưu vì quyền của bạn đã thay đổi.')}</small>}
      {!showSchedule && meeting && active && !pending && !sentVenue && <small className="tm-muted">{t('Thành viên chuyến đi sẽ thấy địa điểm sau khi bạn gửi đề xuất.')}</small>}
      {(!showSchedule || !fromPin) && active && <form onSubmit={e=>{
        e.preventDefault();
        if(canSuggest)void submit({action:'suggest',...(venueId ? {placeId:venueId} : {location:address.label}),
          photo,placeOrigin:!photo && samePlace ? placeOrigin : undefined});
      }}>
        {venueId ? <strong>{meeting}</strong> : <input aria-label={t('Gợi ý một điểm dừng cho nhóm')} disabled={save.pending}
          {...address.input} placeholder={t('Tên địa điểm, địa chỉ')}/>}
        {!venueId && address.notice}
        <button ref={submitButton} className="tm-inline-action" disabled={locked || !canSuggest}>{t('Gửi đề xuất')}</button>
      </form>}
      {showSchedule && <section aria-live="polite">
        <strong>{scheduled.title}</strong>
        <small className="tm-muted">{t('Đã có trong chuyến')}</small>
        <div>{stopLink(scheduled)}</div>
        {active && !pending && <button type="button" className="tm-inline-action" disabled={locked || rows.loading || !!rows.error}
          onClick={()=>{
            setSentVenue(false);
            setNotice('');
            if (fromPin && !venueId && !candidate) setCandidate(meeting ?? '');
            setRepeat(scheduled.id);
          }}>{t('Đề xuất ghé thêm lần nữa')}</button>}
      </section>}
      {active && checkMore && <small role="status">{t('Địa điểm này đã được đề xuất. Tải thêm để tìm và bỏ phiếu.')}</small>}
      {active && pending && <small role="status">{t('Đã có đề xuất này. Bạn có thể bỏ phiếu bên dưới.')}</small>}
      {(notice || locked) && <small role="status">{t(save.pending ? 'Đang gửi…' : catchingUp ? 'Đang cập nhật lịch nhóm…' : notice)}</small>}
      {!showSchedule && active && !rows.loading && !rows.error && !rows.items.length && <p className="tm-muted">{t('Nhóm chưa đề xuất điểm nào.')}</p>}
      {allowed && rows.items.map(row => showSchedule && row.stop?.id === scheduled.id ? null : <section key={row.id}>
        {row.hasPhoto && <ProposalPhoto tripId={tripId} suggestionId={row.id}/>}
        <strong>{row.stop?.title ?? row.title}</strong>
        {row.status==='skipped' ? <small>{t('Đã bỏ qua')}</small> : row.status === 'accepted' ? <div>{row.stop ? stopLink(row.stop) : <span className="tm-muted">{t('Đã gỡ khỏi lịch trình')}</span>}</div>
          : active && <><button type="button" className="tm-inline-action tm-ballot" aria-pressed={!!row.supported} disabled={locked || committed === row.id}
            onClick={()=>void submit({action:'vote',suggestionId:row.id,support:!row.supported})}>{t(row.supported?'Đã ủng hộ':'Ủng hộ')} · {row.votes ?? 0}</button>
            {canEdit && schedule(row)}
          </>}
      </section>)}
      <More cursor={rows.cursor} pending={rows.more.pending} onMore={()=>void rows.more.run(undefined)}/>
      </>}
    </div>
  </Modal>;
}

// Adjust the sheet without discarding the slot or closing a pending ballot.
function ScheduleHeight({tall,setTall}:{tall:boolean;setTall:(value:boolean)=>void}) {
  const t=useTranslate();
  const start=useRef<{y:number;height:number}|null>(null);
  const dragged=useRef(false);
  function reset(el:HTMLButtonElement) {
    el.closest('dialog')?.style.removeProperty('--sheet-size');
    start.current=null;
  }
  return <button type="button" className="tm-height-control" aria-pressed={tall}
    aria-label={t('Mở rộng bảng đề xuất')}
    onPointerDown={e=>{
      if (!e.isPrimary || e.button!==0) return;
      const el=e.currentTarget;
      dragged.current=false;
      start.current={y:e.clientY,height:el.closest('dialog')!.offsetHeight};
      el.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      if (!start.current || !e.isPrimary) return;
      const dy=start.current.y-e.clientY;
      if (Math.abs(dy)>6) dragged.current=true;
      if (dragged.current) e.currentTarget.closest('dialog')?.style.setProperty('--sheet-size',start.current.height+dy+'px');
    }}
    onPointerUp={e=>{
      if (!start.current || !e.isPrimary) return;
      const dy=start.current.y-e.clientY;
      if (Math.abs(dy)>30) setTall(dy>0);
      reset(e.currentTarget);
    }}
    onPointerCancel={e=>reset(e.currentTarget)}
    onClick={e=>{if (!e.detail || !dragged.current) setTall(!tall)}}>
    <ChevronDown size={18} aria-hidden="true"/>
  </button>;
}

// The conflict preview can grow after the initial scroll on opening the form.
function keepScheduleVisible(details:HTMLDetailsElement|null) {
  if (!details) return;
  const observer=new ResizeObserver(()=>{
    const body=details.closest('.tm-dialog-body');
    if (details.open && body && details.offsetHeight+16<=body.clientHeight &&
        details.getBoundingClientRect().bottom>body.getBoundingClientRect().bottom-16)
      details.scrollIntoView({block:'nearest'});
  });
  observer.observe(details);
  return ()=>observer.disconnect();
}
