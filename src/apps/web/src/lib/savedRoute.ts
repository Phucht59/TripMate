import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

// Keep cities in first-picked order and preserve the traveler's order within each city.
// Partition up to 20 stops. Prefer city boundaries, then balance the number of stops.
export function savedRoute(places: CatalogPlace[], days: number) {
  const groups = new Map<string, CatalogPlace[]>();
  for (const place of places) {
    const key = place.destination.trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), place]);
  }
  const stops = Array.from(groups.values()).flat();
  const count = Math.min(days, stops.length);
  if (!Number.isInteger(count) || count < 1) return [];
  type Split = { cost: number; ends: number[] };
  let prior = new Map<number, Split>([[0, { cost: 0, ends: [] }]]);
  for (let day = 1; day <= count; day++) {
    const next = new Map<number, Split>();
    for (const [start, split] of prior) {
      for (let end = start + 1; end <= stops.length - (count - day); end++) {
        const cut = end < stops.length && stops[end - 1].destination === stops[end].destination;
        const cost = split.cost + (end - start) ** 2 + (cut ? stops.length : 0);
        if (cost <= (next.get(end)?.cost ?? Infinity)) next.set(end, { cost, ends: [...split.ends, end] });
      }
    }
    prior = next;
  }
  const ends = prior.get(stops.length)?.ends ?? [];
  return stops.map((place, index) => ({ place, day: ends.findIndex(end => index < end) + 1 }));
}
