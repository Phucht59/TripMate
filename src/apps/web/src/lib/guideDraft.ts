import { searchText } from '@tripmate/api-contract/search';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

export type DraftStop = { key: string; title: string; placeId: string | null; time: string };
export const blankStop = (): DraftStop => ({ key: crypto.randomUUID(), title: '', time: '', placeId: null });
export const blankDay = (): { key: string; stops: DraftStop[] } => ({ key: crypto.randomUUID(), stops: [blankStop()] });
export const blankGuide = () => ({
  ...({} as {distribute?:boolean}), title: '', destination: '', summary: '', tips: '', travelMonth: '', visibility: 'members',
  days: [blankDay()], operationId: crypto.randomUUID().replaceAll('-', '').slice(0,20),
});
export type GuideDraft = ReturnType<typeof blankGuide>;

export function suggestions(places: CatalogPlace[], destination: string, title: string) {
  const city = searchText(destination);
  const term = searchText(title);
  const local = (place: CatalogPlace) => city && [place.destination, place.region].some(value => {
    const area = searchText(value || '');
    return area && (area.includes(city) || city.includes(area));
  });
  const choices = places.filter(place => term
    ? searchText([place.name, place.destination, place.category, place.region].join(' ')).includes(term)
    : local(place));
  return choices.sort((a, b) => Number(Boolean(local(b))) - Number(Boolean(local(a)))).slice(0, 5);
}

export function guidePayload(draft: GuideDraft) {
  const { days, travelMonth, ...fields } = draft;
  return { ...fields, travelMonth: travelMonth || undefined,
    itinerary: days.map(({ stops }, index) => ({
      label: 'Ngày ' + (index + 1),
      placeIds: stops.flatMap(stop => stop.placeId ? [stop.placeId] : []),
      stops: stops.map(stop => ({ title: stop.title.trim(), placeId: stop.placeId, time: stop.time || null })),
    })) };
}

// Only selected titles and catalog references leave the private album.
// A check-in timestamp is not a scheduled arrival time.
export function visitedDraft(items: {title:string;placeId:string|null;day:string}[]) {
  const days = new Map<string,DraftStop[]>();
  for (const {day,title,placeId} of items) {
    const stops=days.get(day) ?? [];
    stops.push({...blankStop(),title,placeId});
    days.set(day,stops);
  }
  return {...blankGuide(),days:[...days.entries()].sort(([a],[b])=>a.localeCompare(b))
    .map(([,stops])=>({...blankDay(),stops}))};
}
