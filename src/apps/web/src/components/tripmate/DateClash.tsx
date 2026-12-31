import { useEffect, useEffectEvent } from 'react';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { TripEntry } from '@/features/journey';
import { usePaged } from '@/lib/api';
import { useTranslate } from '@/lib/language';
import { usePageHidden } from '@/lib/pageVisibility';

// Reuse the trip selector's pages. Stop at the first authorised match.
// A lookup is advisory and never prevents creating a trip.
export function useTripDates(start: string, end: string, selecting = false, comparedId?:string) {
  const hidden = usePageHidden();
  const checking = !hidden && !!start && !!end && start <= end;
  // Ask the authorized list for a previously compared trip even if it
  // belongs to a later page. When that page arrives, its permission wins.
  const path=comparedId?'/v1/trips?preferred='+encodeURIComponent(comparedId):'/v1/trips';
  const page=usePaged<TripEntry>(selecting || checking ? path : null);
  const existing=comparedId ? {...page,items:[...new Map(page.items.map(item=>[item.id,item])).values()]} : page;
  const match = checking && existing.items.find(entry => entry.available && entry.role !== 'VIEWER' &&
    entry.trip.state === 'OPEN' && entry.trip.startDate && entry.trip.startDate <= end &&
    (entry.trip.endDate ?? entry.trip.startDate) >= start);
  const next = useEffectEvent(() => { void existing.more.run(undefined); });
  // Allow one automatic continuation. When there are still more pages,
  // disclose the incomplete check and let the traveller decide.
  const cursor = checking && existing.depth < 1 && !match && !existing.more.error && !existing.more.pending && existing.cursor;
  useEffect(() => {
    if (!cursor) return;
    const timer = window.setTimeout(next, 80);
    return () => window.clearTimeout(timer);
  }, [cursor, start, end]);
  return { existing, checking, match, start, end, pending: Boolean(cursor || existing.loading || existing.more.pending) };
}

export function DateClash({ result }: { result: ReturnType<typeof useTripDates> }) {
  const t = useTranslate();
  const { existing, match, checking, start, end, pending } = result;
  if (!checking) return null;
  if (match && match.available && match.trip.startDate) {
    const from = match.trip.startDate;
    const through = match.trip.endDate ?? from;
    const range = new Intl.DateTimeFormat(document.documentElement.lang || 'vi', { dateStyle:'medium', timeZone:'UTC' })
      .formatRange(new Date(from > start ? from : start), new Date(through < end ? through : end));
    return <div className="tm-date-clash" role="status">
      <CalendarDays size={18}/>
      <div><small>{t("Bạn có chuyến trùng ngày")} · {range}</small>
        <Link to={'/trips/' + match.id + '/planner'}>{match.trip.title} <ArrowRight size={15}/></Link>
      </div>
    </div>;
  }
  if (existing.error || existing.more.error) return <button type="button" className="tm-text-button" onClick={existing.refresh}>
    {t("Chưa kiểm tra được lịch trùng. Thử lại")}
  </button>;
  if(pending)return <small className="tm-muted" role="status">{t('Đang kiểm tra lịch trùng…')}</small>;
  if(existing.cursor)return <div className="tm-date-continue">
    <small role="status">{t('Còn chuyến chưa kiểm tra ngày trùng.')}</small>
    <button type="button" className="tm-inline-action" onClick={()=>void existing.more.run(undefined)}>{t('Kiểm tra thêm')}</button>
  </div>;
  return null;
}
