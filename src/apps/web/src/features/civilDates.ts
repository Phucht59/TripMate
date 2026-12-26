// Inputs are calendar dates in the trip's zone. UTC fields address labels on
// the calendar without introducing offsets or DST from the device's timezone.
export type Period = { start: string; end: string };

export function shiftDate(value: string, days: number) {
  const date = new Date(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function calendarDays({start, end}: Period) {
  if (!start || !end || end < start) return 0;
  // Both operands are ISO day labels, never local instants.
  return 1 + (Date.parse(end) - Date.parse(start)) / 86_400_000;
}

export function weekendRange(today: string, week: 0 | 1): Period {
  const sinceMonday = (new Date(today).getUTCDay() + 6) % 7;
  const start = shiftDate(today, 5 - sinceMonday + 7 * week);
  return {start, end: shiftDate(start, 1)};
}
