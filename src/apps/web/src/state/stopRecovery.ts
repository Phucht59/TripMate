import { z } from 'zod';
import { entityId } from '@tripmate/api-contract';
import { mutation } from '@tripmate/api-contract/journey';

const storageKey = 'tripmate.pendingStops.v1';
const lifetime = 24 * 60 * 60 * 1000;
type Intent = Extract<z.infer<typeof mutation>, { action: 'suggest' | 'save-stop' }>;
export type StopAttempt = { tripId: string; createdAt: number; body: Intent };
export type PendingStops = Record<string, StopAttempt>;
const record = z.object({ tripId: entityId, createdAt: z.number().int(), body: mutation }).strict();

// An idea, a scheduled stop and a suggestion all refer to an intention
// in one trip. A revision bump after an accepted write must not hide it.
export function stopKey(tripId: string, place: { id?: string; name: string; coordinates?:[number,number] }) {
  return JSON.stringify([tripId, place.id ? 'catalog' : 'manual', place.id || place.name.trim(),...(!place.id && place.coordinates?[place.coordinates]:[])]);
}

export function storeStops(actor: string | null, entries: PendingStops) {
  try {
    const rows = Object.values(entries);
    if (actor && rows.length) sessionStorage.setItem(storageKey, JSON.stringify({ actor, rows }));
    else sessionStorage.removeItem(storageKey);
  } catch {
    try { sessionStorage.removeItem(storageKey); } catch { /* memory only */ }
  }
}

export function restoreStops(actor: string | null): PendingStops {
  const result: PendingStops = {};
  try {
    const data = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
    if (actor && actor === data?.actor && Array.isArray(data.rows)) {
      const now = Date.now();
      for (const raw of data.rows) {
        const parsed = record.safeParse(raw);
        if (!parsed.success) continue;
        const { tripId, createdAt, body } = parsed.data;
        if (createdAt > now || now - createdAt >= lifetime) continue;
        if (body.action !== 'save-stop' && body.action !== 'suggest') continue;
        if (body.action === 'save-stop' && (body.privateNote || body.fields.sharedNote)) continue;
        const place = body.action === 'suggest' ? { id: body.placeId, name: body.location ?? '',coordinates:body.coordinates }
          : { id: body.fields.placeId ?? undefined, name: body.fields.title,coordinates:body.fields.coordinates };
        result[stopKey(tripId, place)] = { tripId, createdAt, body };
      }
    }
  } catch { /* Invalid or unavailable tab storage. */ }
  storeStops(actor, result);
  return result;
}
