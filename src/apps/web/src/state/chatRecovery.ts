import { z } from 'zod';
import { entityId, operationId } from '@tripmate/api-contract';
import type { ChatDraft } from './workspace';

const key = 'tripmate.tab.chat.v1';
const lifetime = 24 * 60 * 60 * 1000;
const timestamps = new WeakMap<ChatDraft, number>();
export type Deliveries = Map<string, { draft: ChatDraft; error?: Error; recheck?: boolean }>;
type Drafts = Record<string, ChatDraft>;

// Unsent text keeps its whitespace. Never persist API errors, resolved
// attachments, chat history, member lists or access decisions.
const snapshot = z.object({
  at: z.number().int(),
  draft: z.object({
    text: z.string().max(4000), operationId, messageId: operationId,
    attachment: z.object({ type: z.enum(['place', 'guide', 'trip', 'post']), id: entityId }).strict().nullable(),
    placeName: z.string().min(1).max(120).regex(/^[^\r\n]+$/).optional(),
  }).strict().refine(value => !(value.placeName && value.attachment)),
}).strict();
const entry = z.object({ room: entityId, editing: snapshot.optional(), sending: snapshot.optional() }).strict();

function capture(draft?: ChatDraft) {
  if (!draft || !(draft.text || draft.placeName || draft.attachment)) return;
  const at = timestamps.get(draft) ?? Date.now();
  timestamps.set(draft, at);
  if (Date.now() - at >= lifetime) return;
  return { at, draft };
}

export function saveChat(actor: string | null, messages: Drafts, deliveries: Deliveries) {
  try {
    const rows = [];
    if (actor) for (const room of new Set([...Object.keys(messages), ...deliveries.keys()])) {
      const pending = deliveries.get(room)?.draft;
      const editing = messages[room] !== pending ? capture(messages[room]) : undefined;
      const sending = capture(pending);
      if (editing || sending) rows.push({ room, editing, sending });
    }
    if (rows.length) sessionStorage.setItem(key, JSON.stringify({ actor, rows }));
    else sessionStorage.removeItem(key);
  } catch {
    try { sessionStorage.removeItem(key); } catch { /* Memory only. */ }
  }
}

export function restoreChat(actor: string | null) {
  const messages: Drafts = Object.create(null);
  const deliveries: Deliveries = new Map();
  const now = Date.now();
  function read(value?: z.infer<typeof snapshot>) {
    if (!value || value.at > now || now - value.at >= lifetime) return;
    timestamps.set(value.draft, value.at);
    return value.draft;
  }
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (actor && actor === data?.actor && Array.isArray(data.rows)) for (const raw of data.rows) {
      const row = entry.safeParse(raw);
      if (!row.success) continue;
      const { room, editing, sending } = row.data;
      const pending = read(sending);
      const current = read(editing) ?? pending;
      if (current) messages[room] = current;
      // Never replay a write on startup. A confirmed history entry clears
      // only this exact draft, preserving any newer text in the same room.
      if (pending) deliveries.set(room, { draft: pending, error: new Error('Chưa xác nhận được tin nhắn.') });
    }
  } catch { /* Corrupt or unavailable storage. */ }
  saveChat(actor, messages, deliveries);
  return { messages, deliveries };
}
