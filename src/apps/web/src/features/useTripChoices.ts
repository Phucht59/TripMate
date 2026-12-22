import { useMemo } from 'react';
import { useLanguage, useTranslate } from '@/lib/language';
import type { TripEntry } from './journey';

export function useTripChoices(eligible: TripEntry[]) {
  const t = useTranslate();
  const language = useLanguage(state => state.language);
  const dates = useMemo(() => new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'vi-VN', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric',
  }), [language]);
  // A native select can truncate a shared title. Put the distinguishing
  // details first and keep the trip ID solely as the option value.
  const period = (start?: string | null, end?: string | null) => {
    if (!start) return t('Chưa chốt ngày');
    return end && start !== end
      ? dates.formatRange(new Date(start), new Date(end)) : dates.format(new Date(start));
  };
  const titles = new Map<string, number>();
  const choices = eligible.flatMap(item => {
    if (!item.available) return [];
    const key = item.trip.title.trim().normalize().toLowerCase();
    titles.set(key, (titles.get(key) ?? 0) + 1);
    return [{ item, key }];
  });
  const labels = choices.map(({item, key}, index) => {
    const { title, destination, startDate, endDate } = item.trip;
    if (titles.get(key) === 1) return { item, label: title };
    const detail = [destination, period(startDate,endDate)].filter(Boolean).join(' · ');
    return { item, label: `${index + 1}. ${detail} · ${title}`, detail };
  });
  return { labels, dates, period };
}
