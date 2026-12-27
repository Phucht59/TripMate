import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { sameDestination } from './useTripChoices';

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
