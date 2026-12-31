import {PrivateReasons,notesFor,type ReasonProps} from './PrivateReasons';
import { visitsFor } from '@tripmate/api-contract/journey';
import {recordReturn} from '@/lib/returnSignals';
import {SavedDayClock} from './SavedDayClock';
import {daySlots,stopEnd,type DayClock} from './savedClock';
import {companionEnabled} from '@/lib/companion';
import { inspectSlot, maxTripDays } from '@tripmate/api-contract';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, ChevronDown } from 'lucide-react';
import { Message } from '@/components/tripmate/Controls';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { operationKey, TripMateError, useMutation, useResource } from '@/lib/api';
import { useLanguage, useTranslate } from '@/lib/language';
import { useWorkspace } from '@/state/workspace';
import { applyTrip, localDate, type TripResult } from './journey';
import { useTripClock } from './useTripClock';

export function RouteMerge({ reasons,fromPlan, target, selection, refreshSaved, places, postId, complete, showTitle, days, setDays, onSaved }: {
  reasons?:ReasonProps; fromPlan?: boolean; selection: string[]; refreshSaved: () => void;
  days: Record<string, number>; setDays: (days: Record<string, number>) => void; onSaved: () => void;
  target: string; places: CatalogPlace[]; postId?: string; complete: boolean; showTitle: boolean;
}) {
  const t = useTranslate();
  const navigate = useNavigate();
  const language = useLanguage(state => state.language);
  const calendar = new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-GB', {
    day:'numeric', month:'short', year:'numeric', timeZone:'UTC',
  });
  const plan = useResource<TripResult>('/v1/trips/' + encodeURIComponent(target));
  const clock = useTripClock();
  const trip = plan.data?.trip;
  const [changed, setChanged] = useState(false);
  const intent = useRef<{body:string; key:string} | null>(null);
  const activities = plan.data?.activities ?? [];
  const present = new Map(places.map(place=>[place.id,visitsFor(activities,place.id)] as const).filter(([,rows])=>rows.length));
  const [confirmed,confirm]=useState<Record<string,string>>({});
  const token=(id:string)=>JSON.stringify([target,trip?.revision,id,present.get(id)?.[0]?.id]);
  const additions = places.filter(place => !present.has(place.id) || confirmed[place.id]===token(place.id));
  const repeats=additions.flatMap(place=>present.get(place.id)?.[0]?.id??[]);
  const first = trip?.startDate;
  const count = first ? Math.min(maxTripDays, 1 + (Date.parse(trip?.endDate ?? first) - Date.parse(first))/86400000)
    : Math.min(maxTripDays, Math.max(1, ...activities.map(stop => stop.dayIndex ?? 0)) + 1);
  const date = (day:number) => first ? new Date(Date.parse(first) + (day - 1)*86400000).toISOString().slice(0,10) : null;
  const dayLabel = (day:number) => {
    if (!day) return t('Ý tưởng');
    const iso = date(day);
    return t('Ngày')+' '+day+(iso ? ' · '+iso.slice(5).split('-').reverse().join('/') : '');
  };
  const writable = trip?.state === 'OPEN' && (plan.data?.role === 'OWNER' || plan.data?.role === 'EDITOR');
  const [clocks,setClocks]=useState<Record<number,DayClock|undefined>>({});
  const scheduledDays=[...new Set(additions.map(p=>days[p.id]).filter(day=>day && day<=count))].sort((a,b)=>a-b);
  const previews=scheduledDays.map(day=>{
    const stops=additions.filter(place=>days[place.id]===day);
    const iso=date(day);
    const settings=companionEnabled && iso ? clocks[day] : undefined;
    const slots=settings && trip && iso ? daySlots(settings,stops.length,iso,trip.timezone) : undefined;
    const conflict=slots?.flatMap(slot=>inspectSlot(activities,
      {date:iso,time:slot.time,visit:{minutes:slot.minutes}},trip?.timezone).overlaps)[0];
    return {day,stops,slots,settings,conflict,invalid:!!settings && !slots};
  });
  const valid = previews.every(preview=>!preview.invalid && !preview.conflict) && writable && complete && additions.length > 0 && additions.every(place => (days[place.id] ?? 0) <= count);
  const save = useMutation(async () => {
    if (!valid || !trip) return;
    const slots=new Map(previews.flatMap(({stops,slots})=>stops.map((stop,i)=>[stop.id,slots?.[i]??null] as const)));
    const times=additions.map(place=>slots.get(place.id)??null);
    const fields = { baseRevision: trip.revision,...(times.some(Boolean) && {times}),...(repeats.length && {repeatOf:repeats}), placeIds: additions.map(place => place.id),
      days: additions.map(place => days[place.id] || null) };
    const notes=postId && reasons?notesFor(fields.placeIds,reasons.values):{};
    const body = JSON.stringify([postId, fields,notes]);
    const retry = intent.current?.body === body;
    if (!retry || !intent.current) intent.current = {body, key:operationKey()};
    const operationId = intent.current.key;
    try {
      return await applyTrip(target, postId ? { action:'append-post', postId, ...fields, ...notes, operationId }
        : { action:'append-saved', ...fields, operationId }, retry);
    } catch (error) {
      if (!postId && error instanceof TripMateError && error.code === 'saved-place-unavailable') {
        intent.current = null;
        refreshSaved();
      } else if (error instanceof TripMateError && error.status === 409) {
        setChanged(true);
        intent.current = null;
        plan.refresh();
      } else if (error instanceof TripMateError && [401,403,404,410].includes(error.status)) {
        plan.refresh();
      }
      throw error;
    }
  }, selection);
  const planner = '/trips/' + target + '/planner';
  if (!trip) return <Message error={plan.error} loading={plan.loading} retry={plan.refresh}/>;
  if (!writable) return <p>{t('Bạn không thể thêm địa điểm vào chuyến này.')}</p>;
  const conflict = save.error instanceof TripMateError && save.error.status === 409;
  const currentDay = showTitle && first ? (Date.parse(localDate(trip.timezone,clock)) - Date.parse(first))/86400000 + 1 : 0;
  const todayAvailable = currentDay > 0 && currentDay <= count;
  return <section className="tm-route-merge tm-stack">
    {showTitle && <h2>{trip.title}</h2>}
    {todayAvailable && <div className="tm-merge-today">
      <span>{t('Hôm nay')} · {dayLabel(currentDay)}</span>
      {additions.some(place=>!days[place.id]) && <button type="button" className="tm-inline-action" disabled={save.pending}
        onClick={()=>setDays({...days,...Object.fromEntries(additions.filter(place=>!days[place.id]).map(place=>[place.id,currentDay]))})}>
        {t('Xếp điểm chưa chọn ngày vào hôm nay')}
      </button>}
    </div>}
    {changed && <p role="status">{t("Lịch vừa thay đổi. Kiểm tra các điểm còn lại trước khi thêm.")}</p>}
    {places.some(place => present.has(place.id)) && <div>
      <h3>{t("Đã có trong chuyến")}</h3>
      {places.map(place => {
        const visits = present.get(place.id);
        return visits && <div className="tm-merge-existing" key={place.id}><Check size={16} aria-hidden="true"/>
          <span>{place.name}</span><div>{visits.map(stop => <Link className="tm-inline-action" key={stop.id} to={planner+'?stop='+stop.id} title={t('Xem trong lịch')}><small>
            {stop.date ? calendar.format(new Date(stop.date)) : dayLabel(stop.dayIndex ?? 0)}
            {stop.time ? ' · '+stop.time : ''}
          </small></Link>)}
            <label className="tm-check-row"><input type="checkbox" name="repeatVisit" checked={confirmed[place.id]===token(place.id)} disabled={save.pending}
              onChange={event=>confirm({...confirmed,[place.id]:event.target.checked?token(place.id):''})}/>
              {t('Thêm lần ghé khác')}</label>
          </div></div>;
      })}
    </div>}
    {additions.length > 0 && <div>
      <h3>{t("Thêm vào lịch chung")} · {additions.length}</h3>
      {additions.map(place => {
        const day = days[place.id] ?? 0;
        return <div key={place.id} className="tm-route-line">
          <img src={place.photo} alt=""/><span><strong>{place.name}</strong><small>{place.destination}</small></span>
          <span className="tm-route-move">{day > count ? t("Chọn lại") : day ? t('Ngày')+' '+day : t('Ý tưởng')}<ChevronDown size={14}/>
            <select disabled={save.pending} aria-label={t('Chuyển ngày')+' · '+place.name} value={day} aria-invalid={day>count}
              onChange={event => setDays({...days,[place.id]: Number(event.target.value)})}>
              {day>count && <option value={day} disabled>{t("Chọn lại")}</option>}
              {Array.from({length:count+1},(_,i)=><option key={i} value={i}>{dayLabel(i)}</option>)}
            </select>
          </span>
        </div>;
      })}
      {postId && reasons && <PrivateReasons {...reasons} places={additions} disabled={save.pending}/>}
      {previews.map(({day,stops,slots,settings,conflict,invalid})=>{
        const previous = activities.filter(stop => first ? stop.date===date(day) : stop.dayIndex===day)
          .sort((a,b)=>(a.time??'99').localeCompare(b.time??'99'));
        return <div className="tm-merge-day" key={day}>
          {companionEnabled && first ? <SavedDayClock label={dayLabel(day)} date="" count={stops.length} invalid={invalid}
            value={settings} onChange={value=>setClocks(prev=>({...prev,[day]:value}))}/> : <strong>{dayLabel(day)}</strong>}
          {conflict && <p className="tm-window-conflict" role="alert">{language==='en'?'Overlaps':'Trùng giờ với'} {conflict.item.title} · {conflict.minutes} {language==='en'?'min':'phút'}</p>}
          {previous.map(stop=><p key={stop.id}>{stop.time || t('Chưa xếp giờ')} · {stop.title}</p>)}
          {stops.map((place,i)=><p data-new key={place.id}>+ {place.name} · {slots?slots[i].time+' – '+stopEnd(slots[i]):t('Chưa xếp giờ')}</p>)}
        </div>;
      })}
    </div>}
    {!!postId && !!additions.length && <small className="tm-muted">{language==='en'?'Confirm to update the trip for all members.':'Khi bạn xác nhận, cả nhóm sẽ thấy các điểm mới.'}</small>}
    <Message error={conflict ? undefined : save.error}/>
    {!additions.length && places.length ? <Link className="tm-inline-action" to={planner}>{t("Xem lịch trình")}</Link> :
      <button type="button" className="tm-button tm-primary" disabled={!valid || save.pending} onClick={async event=>{
        const form = event.currentTarget.form;
        if (form) form.inert = true;
        try {
          if (!await save.run(undefined)) return;
        } finally {
          if (form) form.inert = false;
        }
        onSaved();
        if (!form?.isConnected) return;
        const planned=additions.filter(place=>days[place.id]);
        for(const place of planned)recordReturn('plan-place',place.id);
        if(postId && planned.length)recordReturn('plan-post',postId);
        if (!postId && !fromPlan) useWorkspace.getState().update('savedSelection',[]);
        const day = additions.map(place=>days[place.id]).find(Boolean);
        navigate(planner + (day ? (first ? '?day='+date(day) : '?dayIndex='+day) : '?ideas=1'), {replace:true});
      }}>{t("Thêm vào chuyến đi")}</button>}
  </section>;
}
