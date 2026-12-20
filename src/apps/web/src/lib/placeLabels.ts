import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

// Match the comment contract. Accent folding is for discovery only.
export function placeKey(name: string) {
  return name.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase();
}

// Catalog pages are immutable snapshots. Index a shared page once, even
// when many posts and replies reference the same venues.
const duplicates = new WeakMap<readonly CatalogPlace[], Set<string>>();
export function needsDestination(place: CatalogPlace, places: readonly CatalogPlace[]) {
  if (!place.destination || places.length < 2) return false;
  let repeated = duplicates.get(places);
  if (!repeated) {
    const seen = new Set<string>();
    repeated = new Set<string>();
    for (const entry of places) {
      const key = placeKey(entry.name);
      if (seen.has(key)) repeated.add(key);
      seen.add(key);
    }
    duplicates.set(places, repeated);
  }
  return repeated.has(placeKey(place.name));
}

export function placeLabel(place: CatalogPlace, places: readonly CatalogPlace[]) {
  return needsDestination(place, places) ? place.name + ' · ' + place.destination : place.name;
}
