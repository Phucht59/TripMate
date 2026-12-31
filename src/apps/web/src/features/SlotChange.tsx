import { useLanguage, useTranslate } from '@/lib/language';
import type { Stop } from './journey';
import {occurrenceLabel} from './ClockChoice';
import './tripOperations.css';

export function SlotChange({stop,compact=false}:{stop:Stop;compact?:boolean}) {
  const t=useTranslate();
  const language=useLanguage(state=>state.language);
  const old='previousSlot' in stop && stop.previousSlot;
  if (!old) return null;
  const date=new Intl.DateTimeFormat(language==='vi'?'vi-VN':'en-US',{dateStyle:'medium',timeZone:'UTC'});
  const label=(slot:Pick<Stop,'date'|'dayIndex'|'time'>)=>!slot.date && !slot.dayIndex ? t('Ý tưởng') : [
    slot.date ? date.format(Date.parse(slot.date)) : (slot.dayIndex ? t('Ngày')+' '+slot.dayIndex : t('Chưa xếp ngày')),
    slot.time || t('Chưa xếp giờ'),
  ].join(' · ');
  const sameDay=old.date===stop.date && (old.date || (old.dayIndex??null)===(stop.dayIndex??null));
  const offset=(slot:Pick<Stop,'date'|'time'|'occurrence'>)=>slot.date && slot.time && slot.occurrence!==undefined?
    ' '+occurrenceLabel(slot.date,slot.time,slot.occurrence):'';
  const before=(sameDay ? old.time || t('Chưa xếp giờ') : label(old))+offset(old);
  const after=(sameDay ? stop.time || t('Chưa xếp giờ') : label(stop))+offset(stop);
  const source=t(old.source==='OWNER'?'Chủ chuyến đổi lịch':'Người chỉnh sửa đổi lịch');
  const summary=sameDay && !old.time && stop.time ? t('Đã xếp giờ')+' '+after :
    sameDay && old.time && !stop.time ? t('Đã bỏ giờ')+' '+before : before+' → '+after;
  // The new time is already in the day rail. Preserve the full change for
  // screen readers and in the detail panel, including changes across days.
  if(compact)return <small className="tm-slot-change tm-slot-short" title={source}>
    <span>{sameDay && !old.time?t('Mới xếp giờ'):sameDay && !stop.time?t('Đã bỏ giờ')+' '+before:t('Trước đó')+' '+before}</span>
  </small>;
  return <small className="tm-slot-change">
    {source} · <span>{summary}</span>
  </small>;
}
