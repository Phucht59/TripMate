import { z } from 'zod';
import { entityId, operationId } from '@tripmate/api-contract';

const storageKey = 'tripmate.forwards.v1';
const lifetime = 24 * 60 * 60 * 1000;
const row = z.object({ room: entityId, post: entityId, key: operationId, createdAt: z.number().int() }).strict();
export type Forwards = Map<string, { key: string; pending: boolean; createdAt: number }>;

// Neither identifier may contain a slash. Keep only the routing IDs and
// retry key, never the post, room details or a previous authorization.
export const forwardSlot = (room: string, post: string) => room + '/' + post;

export function storeForwards(actor: string | null, forwards: Forwards) {
  try {
    const entries = Array.from(forwards, ([slot, { key, createdAt }]) => {
      const [room, post] = slot.split('/');
      return { room, post, key, createdAt };
    });
    if (actor && entries.length) sessionStorage.setItem(storageKey, JSON.stringify({ actor, entries }));
    else sessionStorage.removeItem(storageKey);
  } catch {
    try { sessionStorage.removeItem(storageKey); } catch { /* In-memory retry only. */ }
  }
}

export function restoreForwards(actor: string | null): Forwards {
  const result: Forwards = new Map();
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
    if (actor && actor === saved?.actor && Array.isArray(saved.entries)) {
      const now = Date.now();
      for (const raw of saved.entries) {
        const entry = row.safeParse(raw);
        if (!entry.success) continue;
        const { room, post, key, createdAt } = entry.data;
        if (createdAt > now || now - createdAt >= lifetime) continue;
        // A reload can interrupt a pending response. Only an explicit
        // button press after reloading both resources may retry the write.
        result.set(forwardSlot(room, post), { key, createdAt, pending: false });
      }
    }
  } catch { /* Corrupt or unavailable storage. */ }
  storeForwards(actor, result);
  return result;
}
