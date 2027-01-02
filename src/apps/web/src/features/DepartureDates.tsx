import { useId, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, ArrowRight, CircleAlert } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Modal } from '@/components/tripmate/Controls';
import { useTranslate } from '@/lib/language';
import { localDate } from './journey';

import { calendarDays as days, shiftDate as offset, weekendRange, type Period } from './civilDates';
import { useTripClock } from './useTripClock';
type Props = Period & {
  timezone: string;
  change: (range: Period) => void;
  flexible: boolean;
  dateToggle?: boolean;
  setFlexible: (value: boolean) => void;
};

const iso = (date: Date) => date.toISOString().slice(0, 10);
function duration(period: Period, t: ReturnType<typeof useTranslate>) {
  const count = days(period);
  return count + ' ' + t('ngày', count) + (count > 1 ? ' · ' + (count-1) + ' ' + t('đêm', count-1) : '');
}
function format(value: string, options: Intl.DateTimeFormatOptions) {
  return new Date(value).toLocaleDateString(document.documentElement.lang || 'vi', { ...options, timeZone:'UTC' });
}
const short = (date: string) => format(date, {day:'2-digit', month:'2-digit', year:'numeric'});

function quickLabel({start,end}: Period, today:string) {
  const date = (value:string) => format(value, {
    day:'2-digit', month:'2-digit', year:value.slice(0,4)!==today.slice(0,4) ? 'numeric' : undefined,
  });
  if (start === end) return date(start);
  if (start.slice(0,7) === end.slice(0,7) && document.documentElement.lang.startsWith('vi')) {
    return start.slice(-2)+'–'+date(end);
  }
  return date(start)+' – '+date(end);
}

export function DepartureDates({start, end, timezone, flexible, dateToggle, setFlexible, change}: Props) {
  const t = useTranslate();
  const [picker, open] = useState<'start' | 'end'>();
  const [shifted,setShifted]=useState<Period>();
  const id = useId();
  const today = localDate(timezone, useTripClock());
  const first = start || today;
  const endError = start && end && end < start
    ? t('Chọn ngày kết thúc từ {date} trở đi.').replace('{date}', short(start))
    : '';
  const options: [string, Period | undefined][] = [
    [t("Trong ngày"), {start:first, end:first}],
    [t("3 ngày 2 đêm"), first <= '9999-12-29' ? {start:first,end:offset(first,2)} : undefined],
    [t("Cuối tuần này"), weekendRange(today,0)],
    [t("Cuối tuần tới"), weekendRange(today,1)],
  ];
  const update = (range:Period, automatic=false) => {
    setShifted(automatic && end && range.end && end!==range.end ? range : undefined);
    change(range);
  };
  const select = (range: Period, automatic=false) => {
    update(range,automatic);
    setFlexible(false);
    open(undefined);
  };
  const field = (side: 'start' | 'end', value: string, label: string) =>
    <label className="tm-date-field">{label}
      <span aria-hidden="true">{value ? short(value) : t("Chọn ngày")}</span>
      <input type="date" name={side+'Date'} min={side === 'end' ? start : undefined}
        ref={side==='end' ? input=>{input?.setCustomValidity(endError);} : undefined}
        aria-invalid={side==='end' && endError ? true : undefined}
        aria-describedby={side==='end' && endError ? id+'-end-error' : undefined}
        onInvalid={event=>{
          if(side!=='end' || !endError)return;
          // The inline guidance is already linked to this field. A second
          // browser bubble would obscure it and the date shortcuts below.
          event.preventDefault();
          const field=event.currentTarget;
          if(field.form?.querySelector('input:invalid,select:invalid,textarea:invalid')===field)field.focus();
        }}
        max="9999-12-31" value={value} required
        onClick={event => {event.preventDefault(); open(side);}}
        onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); open(side);}
        }}
        onChange={event => {
          const date = event.target.value;
          if (side === 'end') update({start, end:date});
          else {
            const span = Math.max(1, days({start,end}));
            const last = date && offset(date, span-1);
            update({start:date, end:last.startsWith('+') ? date : last},true);
          }
        }} />
    </label>;
  return <div className="tm-travel-dates">
    <div className="tm-travel-date-title">
      <strong><CalendarDays size={18}/>{t("Thời gian đi")}</strong>
      {dateToggle ? <button type="button" aria-expanded={!flexible} onClick={()=>setFlexible(!flexible)}>
        {t(flexible?'Chọn ngày đi':'Để sau')}
      </button> :
        <label className="tm-check"><input type="checkbox" checked={flexible} onChange={event=>setFlexible(event.target.checked)} />{t("Chưa chốt ngày")}</label>}
    </div>
    {!flexible && <>
      <div className="tm-date-pair">
        {field('start',start,t("Ngày bắt đầu"))}<ArrowRight aria-hidden="true" size={17}/>
        {field('end',end,t("Ngày kết thúc"))}
      </div>
      {endError && <small className="tm-date-order" role="alert" id={id+'-end-error'}>
        <CircleAlert size={16} aria-hidden="true"/>{endError}
      </small>}
      <div className="tm-date-quick">
        {options.map(([label, range], index) => {
          const description = id+'-range-'+index;
          return <button key={label} type="button" disabled={!range} aria-label={label}
            aria-describedby={description} aria-pressed={!!range && start===range.start && end===range.end}
            onClick={()=>range && select(range)}>
            {label}
            <span id={description}>{range ? quickLabel(range,today) : '—'}</span>
          </button>;
        })}
        {days({start,end})>0 && <small role="status" aria-atomic="true">{duration({start,end},t)}
          {shifted?.start===start && shifted.end===end && <span className="tm-date-shift">{t('Ngày kết thúc tự đổi sang')} <time dateTime={end}>{short(end)}</time></span>}
          {start<today && <strong className="tm-date-past">{t(start===offset(today,-1)?'Bắt đầu từ hôm qua':'Ngày bắt đầu đã qua')}</strong>}
        </small>}
      </div>
    </>}
    {picker && createPortal(<Calendar today={today} range={{start,end}} pickingEnd={picker==='end' && !!start}
      close={()=>open(undefined)} select={select}/>, document.body)}
  </div>;
}

function Calendar({today, range, pickingEnd, close, select}: {
  today: string; range: Period; pickingEnd: boolean; close: () => void; select: (range:Period, automatic:boolean) => void;
}) {
  const t = useTranslate();
  const [start,setStart] = useState(range.start);
  const [end,setEnd] = useState(range.end);
  const [chooseEnd,setChooseEnd] = useState(pickingEnd);
  const [month,setMonth] = useState(() => ((pickingEnd && end) || start || today).slice(0,7)+'-01');
  const first = new Date(month);
  const shift = (delta: number) => {
    const target = new Date(month);
    target.setUTCMonth(first.getUTCMonth()+delta);
    return iso(target);
  };
  const last = new Date(first);
  last.setUTCMonth(first.getUTCMonth()+1,0);
  const count = last.getUTCDate();
  const leading = (first.getUTCDay()+6)%7;
  function pick(value: string) {
    if (chooseEnd && value >= start) {
      setEnd(value);
      setChooseEnd(false);
    } else {
      setStart(value);
      setEnd('');
      setChooseEnd(true);
    }
  }
  return <Modal sheet title={t("Chọn ngày đi")} className="tm-calendar" close={close} footer={
    <button type="button" className="tm-button tm-primary" disabled={!start}
      onClick={()=>select({start,end:end||start},!end)}>{t("Áp dụng")}{start && ' · '+duration({start,end:end||start},t)}</button>
  }>
    <div className="tm-calendar-period">
      <button type="button" aria-pressed={!chooseEnd} onClick={()=>{setChooseEnd(false);if(start)setMonth(start.slice(0,7)+'-01');}}>
        {t("Ngày bắt đầu")}<strong>{start ? short(start) : t('Chọn ngày')}</strong>
      </button>
      <ArrowRight size={17}/>
      <button type="button" disabled={!start} aria-pressed={chooseEnd} onClick={()=>{setChooseEnd(true);setMonth((end||start).slice(0,7)+'-01');}}>
        {t("Ngày kết thúc")}<strong>{end ? short(end) : t('Chọn ngày')}</strong>
      </button>
    </div>
    <div className="tm-month">
      <button className="tm-icon-button" aria-label={t("Tháng trước")} disabled={month<='0001-01-01'} onClick={()=>setMonth(shift(-1))}><ChevronLeft/></button>
      <strong aria-live="polite">{format(month,{month:'long',year:'numeric'})}</strong>
      <button className="tm-icon-button" aria-label={t("Tháng sau")} disabled={month>='9999-12-01'} onClick={()=>setMonth(shift(1))}><ChevronRight/></button>
    </div>
    <div className="tm-month-grid" key={month}>
      {Array.from({length:7},(_,i)=><small key={i}>{format(offset('2024-01-01',i),{weekday:'short'})}</small>)}
      {Array.from({length:count},(_,i)=>{
        const value=offset(month,i);
        return <button type="button" key={value} style={i ? undefined : {gridColumnStart:leading+1}}
          aria-label={format(value,{dateStyle:'full'})} aria-pressed={value===start || value===end}
          aria-current={value===today?'date':undefined} data-day={value} data-range={value>start && value<end}
          onClick={()=>pick(value)}>{i+1}</button>;
      })}
    </div>
  </Modal>;
}
