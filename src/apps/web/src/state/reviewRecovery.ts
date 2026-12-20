import { z } from 'zod';
import { entityId } from '@tripmate/api-contract';
import { visitLengths } from '@tripmate/api-contract/social';

const key = 'tripmate.tab.reviews.v1';
const lifetime = 24 * 60 * 60 * 1000;
const row = z.object({
  place: entityId, at: z.number().int(),
  draft: z.object({
    text: z.string().max(1500), stars: z.number().int().min(0).max(5),
    visitLength: z.enum(visitLengths).nullable().optional(),
    baseUpdatedAt: z.number().int().nonnegative().nullable(),
  }).strict(),
}).strict();
export type ReviewDraft = z.infer<typeof row>['draft'];
const timestamps = new WeakMap<ReviewDraft, number>();

export function saveReviews(actor: string | null, drafts: ReadonlyMap<string, ReviewDraft>) {
  try {
    const now = Date.now();
    const rows = [];
    if (actor) for (const [place, draft] of drafts) {
      const at = timestamps.get(draft) ?? now;
      timestamps.set(draft, at);
      if (at <= now && now - at < lifetime) rows.push({ place, at, draft });
    }
    if (rows.length) sessionStorage.setItem(key, JSON.stringify({ actor, rows }));
    else sessionStorage.removeItem(key);
  } catch {
    try { sessionStorage.removeItem(key); } catch { /* Keep edits in memory. */ }
  }
}

export function restoreReviews(actor: string | null) {
  const drafts = new Map<string, ReviewDraft>();
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    const now = Date.now();
    if (actor && saved?.actor === actor && Array.isArray(saved.rows)) for (const raw of saved.rows) {
      const entry = row.safeParse(raw);
      if (!entry.success) continue;
      const { place, draft, at } = entry.data;
      if (at > now || now - at >= lifetime) continue;
      timestamps.set(draft, at);
      drafts.set(place, draft);
    }
  } catch { /* Ignore unavailable or invalid storage. */ }
  saveReviews(actor, drafts);
  return drafts;
}
