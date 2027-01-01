import { localDate, phase, type TripEntry } from './journey';

// The pin is a display preference. Only the current member list can supply a
// destination for this shortcut. Never fetch or repin in order to rank trips.
export function nextTripForToday(entries: readonly TripEntry[], pinnedId: string, now: Date, context: 'past'|'active'='past') {
  const pinned = entries.find(entry => entry.id === pinnedId);
  if (!pinned?.available || pinned.trip.id !== pinnedId || pinned.role === 'VIEWER') return;
  const stage=phase(pinned.trip,now);
  if (stage!==context && !(stage==='closed' && context==='past')) return;

  let best: { title: string; day: string; live: boolean; path: string } | undefined;
  for (const entry of entries) {
    if (!entry.available || entry.id === pinnedId || entry.role === 'VIEWER') continue;
    const {trip} = entry;
    if (trip.state !== 'OPEN' || !trip.startDate || entry.id !== trip.id) continue;
    const timing = phase(trip, now);
    if (timing !== 'active' && timing !== 'upcoming') continue;
    const live = timing === 'active';
    if (context==='active' && live) continue;
    const day = live ? localDate(trip.timezone, now) : trip.startDate;
    if (best && !live && day >= best.day) continue;
    best = {title:trip.title, day, live, path:'/trips/'+entry.id+'/planner?day='+day};
    if (live) break;
  }
  return best;
}
