import { useEffect, useEffectEvent } from 'react';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { TripEntry } from '@/features/journey';
import { usePaged } from '@/lib/api';
import { useTranslate } from '@/lib/language';
import { usePageHidden } from '@/lib/pageVisibility';

// Reuse the trip selector's pages. Stop at the first authorised match.
// A lookup is advisory and never prevents creating a trip.
export function useTripDates(start: string, end: string, selecting = false) {
  const hidden = usePageHidden();
  const checking = !hidden && !!start && !!end && start <= end;
  const existing = usePaged<TripEntry>(selecting || checking ? '/v1/trips' : null);
  const match = checking && existing.items.find(entry => entry.available && entry.role !== 'VIEWER' &&
    entry.trip.state === 'OPEN' && entry.trip.startDate && entry.trip.startDate <= end &&
    (entry.trip.endDate ?? entry.trip.startDate) >= start);
  const next = useEffectEvent(() => { void existing.more.run(undefined); });
  const cursor = checking && !match && !existing.more.error && !existing.more.pending && existing.cursor;
  useEffect(() => {
    if (!cursor) return;
    const timer = window.setTimeout(next, 80);
    return () => window.clearTimeout(timer);
  }, [cursor, start, end]);
  return { existing, checking, match };
}

export function DateClash({ result }: { result: ReturnType<typeof useTripDates> }) {
  const t = useTranslate();
  const { existing, match, checking } = result;
  if (!checking) return null;
  if (match && match.available) return <div className="tm-date-clash" role="status">
    <CalendarDays size={18}/>
    <div><small>{t("Bạn có chuyến trùng ngày")}</small>
      <Link to={'/trips/' + match.id + '/planner'}>{match.trip.title} <ArrowRight size={15}/></Link>
    </div>
  </div>;
  if (existing.error || existing.more.error) return <button type="button" className="tm-text-button" onClick={existing.refresh}>
    {t("Chưa kiểm tra được lịch trùng. Thử lại")}
  </button>;
  return null;
}
