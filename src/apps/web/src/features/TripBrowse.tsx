import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Bookmark,CalendarDays,CalendarRange,ChevronLeft,ChevronRight,Search,X} from 'lucide-react';
import {useLanguage,useTranslate} from '@/lib/language';
import {localDate,type TripEntry} from './journey';
import {calendarDays,shiftDate} from './civilDates';
import {searchText} from '@tripmate/api-contract/search';

type Entry=Extract<TripEntry,{available:true}>;
type Filter={kind:'date'|'search';value:string};

function onTripDay({trip:{startDate,endDate}}:Entry,day:string){
  return !!startDate && startDate<=day && (endDate??startDate)>=day;
}

function nearestTravelDay(trips:Entry[],today:string){
  let future='',past='';
  for(const entry of trips){
    if(onTripDay(entry,today))return today;
    const {startDate,endDate}=entry.trip;
    if(!startDate)continue;
    if(startDate>today){
      if(!future || startDate<future)future=startDate;
    }else if((endDate??startDate)>past)past=endDate??startDate;
  }
  return future || past || today;
}

export function matchingTrips(trips:Entry[],filter?:Filter){
  if(!filter?.value)return trips;
  if(filter.kind==='date')return trips.filter(entry=>onTripDay(entry,filter.value));
  const terms=searchText(filter.value).split(/\s+/).filter(Boolean);
  return trips.filter(({trip})=>{
    const label=searchText(trip.title+' '+trip.destination);
    return terms.every(term=>label.includes(term));
  });
}

function TravelMonth({trips,day,clock,pick}:{trips:Entry[];day:string;clock:Date;pick:(day:string)=>void}){
  const t=useTranslate();
  const locale=useLanguage(state=>state.language)==='en'?'en-GB':'vi-VN';
  // The grid represents civil travel dates. Never reinterpret a trip's
  // start/end label in the browser zone, even across a DST boundary.
  const today=localDate(Intl.DateTimeFormat().resolvedOptions().timeZone,clock);
  const [month,setMonth]=useState(()=>(day||nearestTravelDay(trips,today)).slice(0,7));
  const [expanded,expand]=useState(false);
  const first=month+'-01';
  const last=shiftDate(shiftDate(first,31).slice(0,7)+'-01',-1);
  const offset=(new Date(first).getUTCDay()+6)%7;
  const date=new Intl.DateTimeFormat(locale,{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const weekday=new Intl.DateTimeFormat(locale,{timeZone:'UTC',weekday:'short'});
  function move(to:string){setMonth(to.slice(0,7));pick('')}
  if(day && !expanded){
    const hits=trips.filter(entry=>onTripDay(entry,day));
    return <div className="tm-filter-date">
      <div>
        <button type="button" className="tm-inline-action" onClick={()=>{setMonth(day.slice(0,7));expand(true)}}>
          <CalendarDays size={18}/>{date.format(new Date(day))}
        </button>
        <button type="button" className="tm-text-button" onClick={()=>pick('')}>{t('Bỏ lọc')}</button>
      </div>
      <strong>{hits.map(entry=>entry.trip.title).join(' · ')}</strong>
      <div role="group" aria-label={t('Lịch chuyến đi')}>{Array.from({length:7},(_,i)=>{
        const value=shiftDate(day,i-3);
        return <button type="button" key={value} aria-pressed={day===value} aria-label={date.format(new Date(value))}
          disabled={!trips.some(entry=>onTripDay(entry,value))} onClick={()=>pick(value)}>
          {Number(value.slice(-2))}
        </button>;
      })}</div>
    </div>;
  }
  return <div className="tm-travel-month">
    <div>
      <button type="button" className="tm-icon-button" aria-label={t('Tháng trước')} onClick={()=>move(shiftDate(first,-1))}><ChevronLeft size={18}/></button>
      <strong aria-live="polite">{new Date(first).toLocaleDateString(locale,{timeZone:'UTC',month:'long',year:'numeric'})}</strong>
      <button type="button" className="tm-icon-button" aria-label={t('Tháng sau')} onClick={()=>move(shiftDate(last,1))}><ChevronRight size={18}/></button>
    </div>
    <div className="tm-month-days">
      {Array.from({length:7},(_,i)=><small aria-hidden key={i}>{weekday.format(new Date(shiftDate(first,i-offset)))}</small>)}
      {Array.from({length:calendarDays({start:first,end:last})},(_,i)=>{
        const value=shiftDate(first,i);
        const count=trips.filter(entry=>onTripDay(entry,value)).length;
        return <button key={value} type="button" disabled={!count}
          aria-label={date.format(new Date(value))+' · '+count+' '+t('Chuyến đi')}
          aria-pressed={day===value} aria-current={today===value?'date':undefined}
          style={i===0?{gridColumnStart:offset+1}:undefined}
          onClick={()=>{expand(false);pick(value)}}>
          {i+1}{count>0 && <i aria-hidden data-many={count>1}/>}
        </button>;
      })}
    </div>
    <div>
      <button type="button" className="tm-inline-action" onClick={()=>{
        expand(false);setMonth(today.slice(0,7));
        pick(trips.some(entry=>onTripDay(entry,today))?today:'');
      }}>{t('Hôm nay')}</button>
      <button type="button" className="tm-inline-action" disabled={!day} onClick={()=>{expand(false);pick('')}}>{t('Bỏ lọc')}</button>
    </div>
  </div>;
}

export function TripBrowse({trips,clock,filter,setFilter,more}:{trips:Entry[];clock:Date;filter?:Filter;setFilter:(next?:Filter)=>void;more:boolean}){
  const t=useTranslate();
  const search=useRef<HTMLInputElement>(null);
  const current=filter?.kind;
  useLayoutEffect(()=>{if(current==='search')search.current?.focus({preventScroll:true})},[current]);
  const toggle=(kind:Filter['kind'])=>setFilter(current===kind?undefined:{kind,value:''});
  const label=current==='date'?t('Lịch chuyến đi'):t('Tìm chuyến đi');
  return <div className="tm-browse-trips">
    <div className="tm-trips-links">
      <Link to="/today"><CalendarDays size={19} aria-hidden/>{t('Hôm nay')}</Link>
      <Link to="/saved"><Bookmark size={19} aria-hidden/>{t('Đã lưu')}</Link>
      {!!trips.length && <button type="button" aria-expanded={current==='search'} className="tm-icon-button"
        aria-label={t('Tìm chuyến đi')} title={t('Tìm chuyến đi')} onClick={()=>toggle('search')}><Search size={20}/></button>}
      {trips.some(entry=>entry.trip.startDate) && <button type="button" aria-expanded={current==='date'} className="tm-icon-button"
        aria-label={t('Lịch chuyến đi')} title={t('Lịch chuyến đi')} onClick={()=>toggle('date')}><CalendarRange size={20}/></button>}
    </div>
    {filter && <section aria-label={label} className="tm-trip-browse-panel" onKeyDown={event=>{
      if(event.key==='Escape'&&!event.nativeEvent.isComposing){
        event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('button[aria-expanded=true]')?.focus({preventScroll:true});
        setFilter();
      }
    }}>
      {filter.kind==='date'?<TravelMonth trips={trips} clock={clock} day={filter.value} pick={value=>setFilter({...filter,value})}/>
        :<div className="tm-trip-query">
          <Search size={19} aria-hidden/>
          <input type="text" ref={search} aria-label={label} placeholder={t('Tìm theo tên chuyến hoặc điểm đến')}
            value={filter.value} onChange={e=>setFilter({...filter,value:e.target.value})}/>
          {filter.value && <button type="button" className="tm-icon-button" aria-label={t('Xóa tìm kiếm')}
            onClick={()=>{setFilter({...filter,value:''});search.current?.focus()}}><X size={17}/></button>}
        </div>}
      {more && <small>{t('Đang lọc các chuyến đã tải.')}</small>}
    </section>}
  </div>;
}

// Local preview only. Switching the day never changes the stop targeted by
// the current check-in, camera, or expense actions.
export function AgendaDates({start,end,selected,today,onSelect}:{start:string;end:string;selected:string;today:string;onSelect:(value:string)=>void}){
  const t=useTranslate();
  const locale=useLanguage(state=>state.language)==='en'?'en-GB':'vi-VN';
  const strip=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const host=strip.current;
    const button=host?.querySelector<HTMLElement>('button[aria-pressed=true]');
    if(!host||!button)return;
    host.scrollLeft=button.offsetLeft+(button.offsetWidth-host.clientWidth)/2;
  },[start,end,selected]);
  const days=useMemo(()=>{
    const weekday=new Intl.DateTimeFormat(locale,{timeZone:'UTC',weekday:'short'});
    const label=new Intl.DateTimeFormat(locale,{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
    const spansMonths=start.slice(0,7)!==end.slice(0,7);
    const number=new Intl.DateTimeFormat(locale,{timeZone:'UTC',day:'numeric',month:spansMonths?'numeric':undefined});
    return Array.from({length:calendarDays({start,end})},(_,i)=>{
      const day=shiftDate(start,i);
      const date=new Date(day);
      return {day,name:weekday.format(date),number:number.format(date),label:label.format(date)};
    });
  },[start,end,locale]);
  return <div ref={strip} role="group" className="tm-agenda-dates" aria-label={t('Hôm nay và các ngày trong chuyến')}>
    {days.map(({day,name,number,label})=><button type="button" key={day} aria-pressed={day===selected} onClick={()=>onSelect(day)}
        aria-label={label} aria-current={day===today?'date':undefined}>
        <small>{day===today?t('Hôm nay'):name}</small>
        <strong>{number}</strong>
      </button>)}
  </div>;
}

export type TripFilter=Filter;
