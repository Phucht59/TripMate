import { z } from 'zod';
import { entityId, operationId } from '@tripmate/api-contract';

const key = 'tripmate.tab.comments.v1';
const lifetime = 24 * 60 * 60 * 1000;
const row = z.object({
  post: entityId, at: z.number().int(),
  draft: z.object({
    body: z.string().max(1500), parentId: entityId.optional(), operationId, submitted: z.boolean().optional(),
    placeIds: z.array(entityId).max(4),
    placeNames: z.array(z.string().min(1).max(120).regex(/^[^\r\n]+$/)).max(4).optional(),
  }).strict().refine(value => value.placeIds.length + (value.placeNames?.length ?? 0) <= 4),
}).strict();
type Draft = z.infer<typeof row>['draft'];
export type CommentDrafts = Record<string, Draft>;
const timestamps = new WeakMap<Draft, number>();

// No post, catalog response or grant is persisted. Opening a blocked post
// still has to pass the normal access check before the composer mounts.
export function saveComments(actor: string | null, comments: CommentDrafts) {
  try {
    const rows = [];
    const now = Date.now();
    if (actor) for (const [post, draft] of Object.entries(comments)) {
      if (!draft.body && !draft.placeIds.length && !draft.placeNames?.length) continue;
      const at = timestamps.get(draft) ?? now;
      timestamps.set(draft, at);
      if (now - at < lifetime) rows.push({ post, draft, at });
    }
    if (rows.length) sessionStorage.setItem(key, JSON.stringify({ actor, rows }));
    else sessionStorage.removeItem(key);
  } catch {
    try { sessionStorage.removeItem(key); } catch { /* Keep the in-memory draft. */ }
  }
}

export function restoreComments(actor: string | null) {
  const comments: CommentDrafts = Object.create(null);
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    const now = Date.now();
    if (actor && actor === saved?.actor && Array.isArray(saved.rows)) for (const raw of saved.rows) {
      const entry = row.safeParse(raw);
      if (!entry.success) continue;
      const { post, draft, at } = entry.data;
      if (at > now || now - at >= lifetime) continue;
      timestamps.set(draft, at);
      comments[post] = draft;
    }
  } catch { /* Storage is unavailable or corrupt. */ }
  saveComments(actor, comments);
  return comments;
}
