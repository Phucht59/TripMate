import { inspectSlot, type VisitPlan, maxTripDays } from '@tripmate/api-contract';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLanguage, useTranslate } from '@/lib/language';
import type { TripResult } from './journey';
import { compareTripTime } from './todayTiming';

type Props = {
  dateField?:ReactNode; visit?: VisitPlan; occurrence?: number;
  data:TripResult; day:number; time:string; exclude?:string; disabled:boolean;
  title:string; setTime:(time:string)=>void;
  choose:(n:number,date:string)=>void;
};

export function DayRail({data,day,time,occurrence,exclude,disabled,choose,title,setTime,dateField,visit}:Props) {
  const t = useTranslate();
  const lang = useLanguage(state=>state.language);
  const { startDate:start,endDate:end } = data.trip;
  const span = start && end && !data.trip.automaticEnd ? Math.min(maxTripDays,1+(Date.parse(end)-Date.parse(start))/86400000) : maxTripDays;
  const date = (n:number) => start ? new Date(Date.parse(start)+(n-1)*86400000).toISOString().slice(0,10) : '';
  const format = new Intl.DateTimeFormat(lang==='vi'?'vi-VN':'en-US',{weekday:'short',day:'numeric',month:'numeric',timeZone:'UTC'});
  const [dates,showDates]=useState(false);
  const [times,showTimes]=useState(false);
  const selected = day>=1 && day<=span ? day : 0;
  const timeline = selected ? data.activities.filter(row=>row.id!==exclude && (start ? row.date===date(day) : row.dayIndex===day))
    .sort(compareTripTime) : [];
  const slot={time, date:start && selected ? date(day) : null,dayIndex:day,visit,occurrence};
  const conflicts = new Set(inspectSlot(timeline,slot,data.trip.timezone).overlaps.map(o=>o.item.id));
  const compact=!!dateField;
  const original=data.activities.find(item=>item.id===exclude);
  const showPreview=!original || !selected || original.time!==time || (start ? original.date!==date(selected) : original.dayIndex!==selected) ||
    original.occurrence!==occurrence || (original.visit?.minutes??60)!==(visit?.minutes??60);
  const preview=useRef<HTMLLIElement>(null);
  const insertion=time ? timeline.filter(row=>row.time && compareTripTime(row,slot)<0).length : -1;
  const rows=timeline.map(row=>({id:row.id,time:row.time,title:row.title,draft:false}));
  if (insertion>=0 && selected) rows.splice(insertion,0,{id:'',time,title:title.trim() || t('Hoạt động'),draft:true});
  const visible=compact ? rows.slice(Math.max(0,insertion-1),insertion<0?2:insertion+2) : rows;
  useLayoutEffect(()=>{
    const el=preview.current, list=el?.parentElement;
    if (list && el) list.scrollTop=el.offsetTop-(list.clientHeight-el.offsetHeight)/2;
  },[selected,insertion,time]);
  const hours=useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=rail.current, active=el?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (el && active) el.scrollLeft=active.offsetLeft+(active.offsetWidth-el.clientWidth)/2;
  },[selected,dates]);
  useLayoutEffect(()=>{
    const el=hours.current, active=el?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (el && active) el.scrollLeft=active.offsetLeft+(active.offsetWidth-el.clientWidth)/2;
  },[time,times]);
  // A bounded window keeps long, undated trips keyboard accessible via the direct field.
  const first = Math.max(1,Math.min(span-8,(selected||1)-4));
  const calendar=(
    <div ref={rail} role="group" aria-label={t('Xếp vào ngày')}>
      {Array.from({length:Math.min(9,span)},(_,i)=>first+i).map(n=>
        <button key={n} type="button" disabled={disabled} aria-pressed={n===selected} onClick={()=>{choose(n,date(n));showDates(false);}}>
          <span>{t('Ngày')} {n}</span>{start && <small>{format.format(Date.parse(date(n)))}</small>}
        </button>)}
    </div>
    );
  const schedule=selected>0 && <ol aria-live="polite">
      {!rows.length && <li>{t('Ngày trống')}</li>}
      {visible.map(row=><li key={row.id} ref={row.draft ? preview : undefined} data-preview={row.draft} data-clash={conflicts.has(row.id)}>
        <time>{row.time || '—'}</time> {row.draft ? <b>{t('Dự kiến')} · </b> :
          conflicts.has(row.id) && <b>{t('Trùng giờ')} · </b>}{row.title}
      </li>)}
    </ol>;
  const presets=(
    <div ref={hours} className="tm-time-choices" role="group" aria-label={t('Giờ bắt đầu')}>
      {['','08:00','12:00','15:00','18:00','20:00'].filter(value=>!value || !selected ||
        inspectSlot(data.activities,{id:exclude,time:value,date:start?date(day):null,dayIndex:day,visit},data.trip.timezone).next(0)===value).map(value=>
        <button key={value} type="button" disabled={disabled} aria-pressed={time===value}
          onClick={()=>{setTime(value);showTimes(false);}}>{value || t('Chưa chốt giờ')}</button>)}
    </div>);
  if(!compact)return <div className="tm-day-rail">{calendar}{schedule}{presets}</div>;
  return <div className="tm-day-rail tm-slot-editor">
    <button type="button" className="tm-slot-date" disabled={disabled} aria-expanded={dates} onClick={()=>showDates(!dates)}>
      <span>{selected ? t('Ngày')+' '+selected+(start?' · '+format.format(Date.parse(date(selected))):'') : t('Chưa xếp ngày')}</span>
      <span>{t(dates?'Xong':'Đổi')}</span>
    </button>
    {!disabled && dates && <section>{calendar}{dateField}
      <button type="button" className="tm-inline-action" onClick={()=>{choose(0,'');showDates(false);}}>{t('Bỏ ngày và giờ')}</button>
    </section>}
    <section className="tm-slot-time">
      <label>{t('Giờ bắt đầu')}<span className="tm-time-input">
        {!time && <span aria-hidden="true">{t('Chưa chốt giờ')}</span>}
        <input type="time" disabled={disabled} aria-label={t('Giờ bắt đầu')} value={time} onChange={e=>setTime(e.target.value)}/>
      </span></label>
      <button type="button" disabled={disabled} aria-expanded={times} onClick={()=>showTimes(!times)}>{times?t('Xong'):(lang==='en'?'Quick times':'Chọn nhanh giờ')}</button>
    </section>
    {!disabled && times && presets}
    {selected>0 && time && showPreview && schedule}
  </div>;
}
