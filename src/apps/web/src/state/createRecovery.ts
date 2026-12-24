import { tripCreate } from '@tripmate/api-contract/journey';
import { z } from 'zod';

const key = 'tripmate.create.v1';
const record = z.object({ createdAt: z.number().int(), body: tripCreate, inviteAfter: z.literal(true).optional(), roundAfter: z.literal(true).optional() }).strict();
export type Creation = z.infer<typeof record>;

export function saveCreation(actor: string | null, request: Creation | null) {
  try {
    if (actor && request) sessionStorage.setItem(key, JSON.stringify({ actor, request }));
    else sessionStorage.removeItem(key);
  } catch {
    try { sessionStorage.removeItem(key); } catch { /* In memory only. */ }
  }
}

export function restoreCreation(actor: string | null): Creation | null {
  try {
    const row = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (actor && row?.actor === actor) {
      const parsed = record.safeParse(row.request);
      if (parsed.success) {
        const age = Date.now() - parsed.data.createdAt;
        if (age >= 0 && age < 86400000) return parsed.data;
      }
    }
  } catch { /* Invalid or unavailable tab storage. */ }
  saveCreation(null, null);
  return null;
}
