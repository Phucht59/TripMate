import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { sameDestination } from './useTripChoices';
import { kilometers } from './weekendPlan';

// Prefer the traveller's own saves. For spontaneous outings use pinned,
// illustrated activities first, with catalog order as the tie-breaker.
export function dayChoices(
  places: readonly CatalogPlace[],
  destination: string,
  usedIds: Iterable<string | null | undefined>,
  savedIds: ReadonlySet<string> = new Set(),
): CatalogPlace[] {
  if (!destination || !places.length) return [];
  const used = new Set(usedIds);
  const rank = (p: CatalogPlace) =>
    4 * Number(savedIds.has(p.id)) + 2 * Number(hasCoordinates(p.coordinates)) + Number(!!p.photo);
  return places.filter(place => !used.has(place.id) &&
    (place.category !== 'Lưu trú' || savedIds.has(place.id)) &&
    sameDestination(destination, place.destination))
    .sort((a, b) => rank(b) - rank(a));
}

export function daySuggestion(...args: Parameters<typeof dayChoices>): CatalogPlace | undefined {
  return dayChoices(...args)[0];
}

// Only pair visible, unused saves. The radius is a straight-line filter,
// never an estimate of walking time or a claim that either place is open.
export function nearbyBackup(first:CatalogPlace | undefined, choices:readonly CatalogPlace[], saved:ReadonlySet<string>, en:boolean) {
  if (!first || !saved.has(first.id) || !hasCoordinates(first.coordinates)) return;
  let next:CatalogPlace|undefined;
  let km=5;
  for (const item of choices) {
    if (item.id===first.id || !saved.has(item.id) || !hasCoordinates(item.coordinates) ||
        !sameDestination(first.destination,item.destination)) continue;
    const distance=kilometers(first.coordinates,item.coordinates);
    if (distance <= km && (!next || distance<km)) {
      km=distance;
      next=item;
    }
  }
  if (!next) return;
  const distance=km<0.1 ? '< 100 m' : km.toLocaleString(en?'en':'vi',{maximumFractionDigits:1})+' km';
  const summary=(en?'Backup: ':'Dự phòng · ')+next.name+' · '+distance+(en?' straight line':' đường thẳng');
  const note=summary+'\n'+(en?'Check opening hours and directions.':'Kiểm tra giờ mở cửa và đường đi.');
  return {place:next,distance,note};
}
