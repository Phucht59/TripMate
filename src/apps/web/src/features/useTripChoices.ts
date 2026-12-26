import { useMemo } from 'react';
import { useLanguage, useTranslate } from '@/lib/language';
import { phase, type TripEntry } from './journey';
import { searchText } from '@tripmate/api-contract/search';

export const tripGroups=['Đang đi','Sắp đi cùng điểm đến','Sắp đi','Chưa chốt ngày','Đã kết thúc'] as const;
export function sameDestination(destination:string,context?:string){
  // The trip summary joins distinct destinations with a middle dot.
  // Compare whole names, including when several places are selected.
  if (!context || !destination) return false;
  const stops=new Set(destination.split('·').map(searchText).filter(Boolean));
  return context.split('·').every(label=>stops.has(searchText(label)));
}

export function useTripChoices(eligible: TripEntry[],context?:string) {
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
    const state=phase(item.trip);
    const group=state==='active'?0:state==='upcoming'?(sameDestination(item.trip.destination,context)?1:2):state==='undated'?3:4;
    return [{ item, key, group }];
  });
  choices.sort((a,b)=>a.group-b.group ||
    (a.group===4?-1:1)*(a.item.trip.startDate??'').localeCompare(b.item.trip.startDate??'') ||
    a.item.id.localeCompare(b.item.id));
  const labels = choices.map(({item, key,group}, index) => {
    const { title, destination, startDate, endDate } = item.trip;
    const detail = [destination, period(startDate,endDate)].filter(Boolean).join(' · ');
    const label=titles.get(key)===1?title+' · '+detail:(index+1)+'. '+detail+' · '+title;
    return {item,label,group,detail:titles.get(key)===1?undefined:detail};
  });
  return { labels, dates, period };
}
