import {PreparationChanges} from './Preparation';
import { TaskChanges } from './IdeaDiscussion';
import { useState } from 'react';
import { ClockNotice } from './SlotNotice';
import { inspectSlot, localClockIssue, maxTripDays, tripSpan } from '@tripmate/api-contract';
import { calendarChange } from '@tripmate/api-contract/journey';
import { Message, Modal } from '@/components/tripmate/Controls';
import { operationKey } from '@/lib/api';
import { useLanguage, useTranslate } from '@/lib/language';
import type { TripMutation, TripResult } from './journey';

type Edit = Extract<TripMutation,{action:'dates'}>;
export function CalendarEditor({data,write,close,error,pending,openReminders,pendingLabel}:{
  openReminders?:number; pendingLabel?:string;
  data:TripResult; write:(input:Edit)=>Promise<void>; close:()=>void; error?:Error; pending:boolean;
}) {
  const t=useTranslate();
  const language=useLanguage(state=>state.language);
  const formatter=new Intl.DateTimeFormat(language==='vi'?'vi-VN':'en-US',{
    day:'2-digit',month:language==='vi'?'2-digit':'short',year:'numeric',timeZone:'UTC',
  });
  const format=(day:string)=>formatter.format(new Date(day));
  const {trip}=data;
  const [initial]=useState(trip);
  const [draft,setDraft]=useState<Edit>(()=>({
    action:'dates',startDate:trip.startDate,endDate:trip.automaticEnd?null:trip.endDate,
    operationId:operationKey(),baseRevision:trip.revision,
  }));
  const {startDate:start,endDate:end,overflow}=draft;
  const stale = initial.revision!==trip.revision;
  const update=(patch:Partial<Edit>)=>setDraft({...draft,operationId:operationKey(),overflow:undefined,...patch});
  const invalid = !!end && (!start || start>end);
  const tooLong = tripSpan(start,end)>Math.max(maxTripDays,tripSpan(trip.startDate,trip.endDate));
  const rows=invalid || tooLong ? [] : calendarChange(data.activities,trip.startDate,start,end,overflow);
  const outside=rows.filter(row=>row.outside);
  const moved=rows.filter(row=>row.changed || row.outside);
  const locked=rows.filter(row=>row.before.timeLocked && (row.changed || row.outside || draft.timezone));
  const clocks=rows.flatMap(({after,changed})=>{
    if(!draft.timezone && !changed)return [];
    const issue=localClockIssue(draft.timezone??trip.timezone,after.date,after.time);
    return issue?[{after,issue}]:[];
  });
  const changed = start!==trip.startDate || end!==(trip.automaticEnd ? null : trip.endDate) || !!draft.timezone;
  const blocked=!changed || clocks.some(row=>row.issue==='gap') || locked.length>0 || invalid || tooLong || stale || pending || (!!outside.length && !overflow);
  const next=rows.map(row=>row.after);
  const label=(stop:typeof next[number])=>[stop.date ? format(stop.date) : (stop.dayIndex?t('Ngày')+' '+stop.dayIndex:t('Ý tưởng')),stop.time].filter(Boolean).join(' · ');
  const lastDay=end ?? next.reduce<string|null>((last,row)=>row.date && last && row.date>last ? row.date : last,start);
  const range=(first:string|null,last:string|null)=>!first?t('Chưa chốt ngày'):last && last!==first ? format(first)+' – '+format(last) : format(first);
  const enabled=import.meta.env.VITE_TRIPMATE_CALENDAR_PREVIEW!=='off';
  return <Modal title={t("Ngày chuyến đi")} busy={pending} close={close}>
    <form className="tm-form" onSubmit={e=>{e.preventDefault();if(!blocked)void write(draft);}}>
      <div className="tm-calendar-pair">
        <label>{t('Ngày bắt đầu')}<input name="start" type="date" value={start ?? ''} disabled={pending} onChange={e=>update({startDate:e.target.value || null})}/></label>
        <label>{t('Ngày kết thúc')}<input name="end" type="date" value={end ?? ''} disabled={pending} onChange={e=>update({endDate:e.target.value || null})}/></label>
      </div>
      <small className="tm-muted">{t('Để trống ngày kết thúc để theo lịch đến hoạt động cuối cùng.')}</small>
      {enabled && data.role==='OWNER' && <label>{t('Múi giờ chuyến đi')}
        <select value={draft.timezone ?? trip.timezone} disabled={pending} onChange={e=>update({timezone:e.target.value===trip.timezone?undefined:e.target.value})}>
          {[...new Set([trip.timezone,'Asia/Ho_Chi_Minh',...Intl.supportedValuesOf('timeZone')])].map(zone=><option key={zone}>{zone}</option>)}
        </select>
      </label>}
      {stale ? <p role="alert">{t("Lịch trình đã thay đổi. Đóng và mở lại để kiểm tra.")}</p> :
       invalid ? <p role="alert">{t('Chọn ngày bắt đầu trước hoặc bằng ngày kết thúc.')}</p> :
       tooLong ? <p role="alert">{t("Chọn tối đa 366 ngày cho một chuyến.")}</p> : <>
        {changed && enabled && <section className="tm-calendar-impact" aria-live="polite">
          <strong>{t('Lịch mới cho mọi thành viên')}</strong>
          {(start!==trip.startDate || end!==(trip.automaticEnd ? null : trip.endDate)) &&
            <div>{range(trip.startDate,trip.endDate)} → {range(start,lastDay)}</div>}
          <p>{t('Quyền thành viên và phiếu ủng hộ giữ nguyên. Vé và đặt chỗ cần tự kiểm tra.')}</p>
          {data.role!=='VIEWER' && data.teamIdeas && !!moved.length && <TaskChanges tripId={trip.id} changes={moved}/>}
          {data.role!=='VIEWER' && data.preparation && <PreparationChanges tripId={trip.id} start={trip.startDate} next={start}/>}
          {pendingLabel && <div>{pendingLabel}</div>}
          {openReminders !== undefined && openReminders>0 && <div>{t('Việc riêng bạn cần xem lại')} · {openReminders}</div>}
          {openReminders !== undefined && openReminders>0 && <small>{t('Lời nhắc đã đặt giờ không tự đổi theo lịch.')}</small>}
        </section>}
        {draft.timezone && <p role="status">{trip.timezone} → {draft.timezone}. {t('Giữ nguyên giờ trên lịch. Hôm nay sẽ tính theo múi giờ mới.')}</p>}
        {clocks.map(({after,issue})=><div key={after.id}><strong>{after.title} · {label(after)}</strong>
          <ClockNotice issue={issue}/></div>)}
        {!!locked.length && <p role="alert" className="tm-locked-notice">{t('Mở khóa giờ trên lịch chung trước khi thay đổi.')} {locked.map(({before})=>before.title+' · '+before.time).join(', ')}</p>}
        {!!outside.length && <label>{outside.length} {t('hoạt động ngoài ngày mới')}
          {enabled && <select value={overflow ?? ''} disabled={pending} onChange={e=>update({overflow:e.target.value==='ideas'?'ideas':e.target.value==='last-day'?'last-day':undefined})}>
            <option value="">{t('Chọn cách xử lý')}</option>
            <option value="ideas">{t('Đưa về Ý tưởng, bỏ ngày và giờ')}</option>
            <option value="last-day">{t('Dời về ngày cuối, giữ giờ')}</option>
          </select>}
        </label>}
        {!!moved.length && <section className="tm-stack tm-calendar-review" aria-live="polite">
          <strong>{t('Thay đổi lịch chung của chuyến.')}</strong>
          {moved.map(({before,after,outside})=>{
            const overlap=outside && overflow==='last-day' && inspectSlot(next,after).overlaps[0];
            return <div key={before.id}><strong>{before.title}</strong>
              <div>{label(before)} → {outside && !overflow ? t('Chưa xếp ngày') : label(after)}</div>
              {overlap && <small className="tm-overlap">{t('Trùng giờ')} · {overlap.minutes} {t('phút')} · {overlap.item.title}</small>}
            </div>;
          })}
        </section>}
        {!enabled && changed && <small>{t('Kiểm tra lại vé, đặt chỗ và lời nhắc của từng người. TripMate chỉ cập nhật lịch chung.')}</small>}
      </>}
      <Message error={error}/>
      <button className="tm-button tm-primary" disabled={blocked}>{t('Áp dụng')}</button>
    </form>
  </Modal>;
}
