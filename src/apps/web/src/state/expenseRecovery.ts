import { z } from 'zod';
import { entityId } from '@tripmate/api-contract';
import { expenseInput } from '@tripmate/api-contract/journey';

const storageKey = 'tripmate.expenses.v1';
const lifetime = 24 * 60 * 60 * 1000;
const entry = z.object({ tripId: entityId, body: expenseInput, createdAt: z.number().int() }).strict();
export type PendingExpenses = Record<string, z.infer<typeof entry>>;

export function expenseKey(uid: string, trip: string, expense?: string) {
  return JSON.stringify([uid, trip, expense ?? null]);
}

// Preserve the exact request only for reconciliation. Restoring never triggers a write.
export function restoreExpenses(actor: string | null): PendingExpenses {
  const result: PendingExpenses = {};
  try {
    const data = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
    if (actor && data?.actor === actor && Array.isArray(data.entries)) {
      const now = Date.now();
      for (const raw of data.entries) {
        const parsed = entry.safeParse(raw);
        if (!parsed.success) continue;
        const { createdAt, body, tripId } = parsed.data;
        if (createdAt > now || now - createdAt >= lifetime) continue;
        result[expenseKey(actor, tripId, body.expenseId)] = parsed.data;
      }
    }
  } catch { /* Storage unavailable or corrupt. */ }
  storeExpenses(actor, result);
  return result;
}

export function storeExpenses(actor: string | null, pending: PendingExpenses) {
  try {
    const entries = Object.values(pending);
    if (actor && entries.length) sessionStorage.setItem(storageKey, JSON.stringify({ actor, entries }));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // Never leave an older snapshot behind when the current one cannot be stored.
    try { sessionStorage.removeItem(storageKey); } catch { /* In-memory recovery only. */ }
  }
}
