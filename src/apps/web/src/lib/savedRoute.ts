import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

export function suggestedDays(places: CatalogPlace[]) {
  return Math.max(1, new Set(places.map(place => place.destination)).size, Math.ceil(places.length / 3));
}

// Keep cities in first-picked order and preserve the traveler's order within each city.
// Partition up to 20 stops. Prefer city boundaries, then balance the number of stops.
export function savedRoute(places: CatalogPlace[], days: number, assigned?: Readonly<Record<string, number>>) {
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
  // Both the guest and editable previews must restore the author's days
  // after grouping by city, including return legs such as A → B → A.
  return stops.map((place, index) => ({
    place, day: assigned && Object.hasOwn(assigned,place.id) ? assigned[place.id] : ends.findIndex(end => index < end) + 1,
  })).sort((a,b)=>a.day-b.day);
}

type Location=Pick<CatalogPlace,'id'|'destination'|'region'>;
export type SavedGroup={region:string;destination:string;ids:string[]};

// Only canonical destinations from the current view. No inferred proximity.
export function savedGroups(places:Location[],anchor?:string):SavedGroup[]{
  const groups=new Map<string,SavedGroup>();
  const seen=new Set<string>();
  for(const {id,region,destination} of places){
    if(!id || seen.has(id) || !region?.trim() || !destination?.trim())continue;
    seen.add(id);
    const key=JSON.stringify([region,destination]);
    const group=groups.get(key)??{region,destination,ids:[]};
    group.ids.push(id);
    groups.set(key,group);
  }
  return [...groups.values()].filter(g=>g.ids.length>=2 && g.ids.length<=20 && (!anchor || g.ids.includes(anchor)))
    .sort((a,b)=>b.ids.length-a.ids.length);
}

export function reorderSelection(ids:string[],from:number,to:number){
  if(from===to || !ids[from] || !ids[to])return ids;
  const result=[...ids];
  const [item]=result.splice(from,1);
  result.splice(to,0,item);
  return result;
}