import { useLanguage, useTranslate } from '@/lib/language';
import type { Stop } from './journey';

export function SlotChange({stop}:{stop:Stop}) {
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
  const before=sameDay ? old.time || t('Chưa xếp giờ') : label(old);
  const after=sameDay ? stop.time || t('Chưa xếp giờ') : label(stop);
  return <small className="tm-slot-change">
    {t(old.source==='OWNER'?'Chủ chuyến đổi lịch':'Người chỉnh sửa đổi lịch')}
    <span aria-hidden="true">{before} → <ins>{after}</ins></span>
    <b className="sr-only">{t('Giờ cũ')} {before}. {t('Giờ mới')} {after}.</b>
  </small>;
}
