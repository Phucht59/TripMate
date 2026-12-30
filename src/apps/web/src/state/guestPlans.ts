// Public catalog IDs only, scoped to one guest tab. Never store a post body,
// route notes, dates, coordinates, user data or a request that can create a trip.
type Picks = { order: string[]; extra?: string };
type Row = Picks & { source: string; until: number };
const storageKey = 'tm:guest-plans:1';
const lifetime = 30 * 60_000;
const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
let rows: Row[] | undefined;

function valid(row: Row, now: number) {
  return !!row && (row.source === 'outing' || validId(row.source)) &&
    Number.isSafeInteger(row.until) && row.until > now && row.until <= now + lifetime &&
    Array.isArray(row.order) && row.order.length <= 12 && row.order.every(validId) &&
    new Set(row.order).size === row.order.length && (row.extra === undefined || validId(row.extra));
}

function persist(next: Row[]) {
  rows = next;
  try {
    if (next.length) sessionStorage.setItem(storageKey, JSON.stringify(next));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // A full quota must not resurrect the last successful write on reload.
    try { sessionStorage.removeItem(storageKey); } catch { /* in memory only */ }
  }
}

function recent() {
  const now = Date.now();
  if (!rows) {
    try {
      const saved = sessionStorage.getItem(storageKey);
      const parsed: unknown = saved && saved.length < 16000 ? JSON.parse(saved) : null;
      rows = Array.isArray(parsed) ? parsed.slice(-6) : [];
      if (saved && !Array.isArray(parsed)) persist([]);
    } catch { rows=[]; persist(rows); }
  }
  const current = rows.filter(row => valid(row, now));
  if (current.length !== rows.length) persist(current);
  return current;
}

export function readGuestPlan(source: string): Picks | undefined {
  const row = recent().find(item => item.source === source);
  return row && { order: row.order.slice(), extra: row.extra };
}

export function rememberGuestPlan(source: string, picks?: Picks) {
  const next = recent().filter(item => item.source !== source);
  if (picks) {
    const now = Date.now();
    const row = { source, order: picks.order.slice(), extra: picks.extra, until: now + lifetime };
    if (valid(row, now)) next.push(row);
  }
  persist(next.slice(-6));
}

export function clearGuestPlans() {
  persist([]);
  rows = undefined;
}
