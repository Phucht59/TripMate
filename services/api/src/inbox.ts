import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, pageQuery } from '@tripmate/api-contract';
import { attachment, attachmentResolution, chatInput, chatMessage, chatThread, messageInput } from '@tripmate/api-contract/connection';
import { created, pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, exportEntry, writeKey } from './accounts.ts';
import { catalog } from './catalog.ts';
import { enabledAuthor, readPage } from './community.ts';
import { readGuide } from './guides.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { blocked, resolveTripAccess } from './trip-access.ts';

const params = z.object({ threadId: entityId });
type MessageInput = z.infer<typeof messageInput>;
type Attachment = z.infer<typeof attachment>;

export async function resolveChat(store: Firestore, tx: Transaction, threadId: string, uid: string) {
  const row = (await tx.get(store.doc(`beta2Threads/${threadId}`))).data();
  if (!row || !row.people.includes(uid)) throw new ApiError(404, 'unavailable');
  const other = row.people.find((id: string) => id !== uid);
  if (!other || await blocked(store, tx, uid, other)) throw new ApiError(404, 'unavailable');
  const member = (await tx.get(store.doc(`members/${other}`))).data();
  if (member?.enabled !== true || member.status === 'disabling') throw new ApiError(404, 'unavailable');
  return { row, other: String(other) };
}

export async function startChat(store: Firestore, uid: string, other: string) {
  const people = [uid, other].sort();
  const id = writeKey(people[0], people[1]);
  const ref = store.doc(`beta2Threads/${id}`);
  await store.runTransaction(async tx => {
    if (uid === other || await blocked(store, tx, uid, other)) throw new ApiError(404, 'unavailable');
    const target = (await tx.get(store.doc(`members/${other}`))).data();
    if (target?.enabled !== true || target.status === 'disabling') throw new ApiError(404, 'unavailable');
    if ((await tx.get(ref)).exists) return;
    const following = (await tx.get(store.doc(`beta2Accounts/${other}/following/${uid}`))).exists;
    const pendingRecipient = following ? null : other;
    tx.create(ref, { people, pendingRecipient, startedBy: uid });
    for (const participant of people) {
      tx.set(store.doc(`beta2Accounts/${participant}/threads/${id}`), { box: participant === pendingRecipient ? 'waiting' : 'main' });
    }
  });
  return id;
}

async function resolveAttachment(store: Firestore, uid: string, value: Attachment): Promise<z.infer<typeof attachmentResolution>> {
  const missing = { available: false as const };
  if (value.type === 'place') {
    const place = catalog.get(value.id);
    return place ? { ...value, available: true, title: place.name, href: `/places/${value.id}` } : missing;
  }
  if (value.type === 'guide') {
    const guide = await readGuide(store, value.id, uid);
    return guide ? { ...value, available: true, title: guide.data.title, href: `/guides/${value.id}` } : missing;
  }
  return store.runTransaction(async tx => {
    const access = await resolveTripAccess(store, tx, uid, value.id);
    if (!access) return missing;
    if (access.role === 'VIEWER') {
      const projection = (await tx.get(store.doc(`beta2Trips/${value.id}/projections/current`))).data();
      if (!projection || projection.revision !== access.trip.revision || typeof projection.trip?.title !== 'string') return missing;
      return { ...value, available: true as const, title: projection.trip.title as string, href: `/trips/${value.id}/planner` };
    }
    return { ...value, available: true as const, title: String(access.trip.title), href: `/trips/${value.id}/planner` };
  }, { readOnly: true });
}

export async function sendMessage(store: Firestore, uid: string, threadId: string, input: MessageInput) {
  if (input.attachment && !(await resolveAttachment(store, uid, input.attachment)).available) throw new ApiError(404, 'unavailable');
  const now = Date.now();
  return store.runTransaction(async tx => {
    const { row, other } = await resolveChat(store, tx, threadId, uid);
    const base = store.doc(`beta2Threads/${threadId}`);
    const signature = digest(input);
    const receipt = base.collection('receipts').doc(writeKey(uid, input.operationId));
    const messageKey = base.collection('messageKeys').doc(writeKey(uid, input.messageId));
    const [prior, existing] = await tx.getAll(receipt, messageKey);
    if (prior.exists || existing.exists) {
      const previous = (prior.exists ? prior : existing).data()!;
      if (previous.signature !== signature) throw new ApiError(409, 'changed-intent');
      return String(previous.id);
    }
    if (row.pendingRecipient && (uid === row.pendingRecipient || row.firstMessage)) throw new ApiError(403, 'message-request-pending');
    const id = String(9_999_999_999_999 - now).padStart(13, '0') + '-' + writeKey(uid, input.messageId);
    const ref = base.collection('messages').doc(id);
    tx.create(ref, {
      messageId: input.messageId, uid, text: input.text, attachment: input.attachment, createdAt: now,
    });
    tx.set(exportEntry(store, uid, 'messages', ref), { kind: 'messages', path: ref.path });
    tx.create(receipt, { id, signature });
    tx.create(messageKey, { id, signature });
    if (row.pendingRecipient) tx.update(base, { firstMessage: id });
    tx.set(store.doc(`beta2Accounts/${other}/notifications/${writeKey(threadId, 'message')}`), {
      type: 'message', targetId: threadId, read: false, createdAt: now,
    });
    return id;
  });
}

export function registerInbox({ app, db, member }: ApiScope) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/inbox', middleware: [member] as const, security: bearer,
    request: { query: pageQuery.extend({ box: z.enum(['main', 'waiting']).optional() }) },
    responses: responses(pageOf(chatThread), 'Actor-scoped conversations or message requests'),
  }), async c => {
    const { cursor, box = 'main' } = c.req.valid('query');
    const uid = c.get('actor').uid;
    const store = db();
    const page = await readPage(store.collection(`beta2Accounts/${uid}/threads`).where('box', '==', box), cursor);
    const rows = await Promise.all(page.rows.map(async doc => {
      try {
        const { row, other } = await store.runTransaction(tx => resolveChat(store, tx, doc.id, uid), { readOnly: true });
        const person = await enabledAuthor(store, other, uid);
        return person ? chatThread.parse({ id: doc.id, participant: person, pending: Boolean(row.pendingRecipient), canAccept: row.pendingRecipient === uid }) : null;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    }));
    return c.json({ items: rows.filter(row => row !== null), nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/inbox', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(chatInput) },
    responses: responses(created, 'Direct conversation for the chosen profile'),
  }), async c => {
    const store = db();
    const { handle } = c.req.valid('json');
    const target = (await store.doc(`beta2Profiles/${handle}`).get()).data();
    if (!target) throw new ApiError(404, 'unavailable');
    return c.json({ id: await startChat(store, c.get('actor').uid, target.uid) }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/inbox/{threadId}', middleware: [member] as const, security: bearer,
    request: { params },
    responses: responses(chatThread, 'Current direct conversation'),
  }), async c => {
    const { threadId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store = db();
    const { row, other } = await store.runTransaction(tx => resolveChat(store, tx, threadId, uid), { readOnly: true });
    const person = await enabledAuthor(store, other, uid);
    if (!person) throw new ApiError(404, 'unavailable');
    return c.json(chatThread.parse({ id: threadId, participant: person, pending: Boolean(row.pendingRecipient), canAccept: row.pendingRecipient === uid }), 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/inbox/{threadId}/accept', middleware: [member] as const, security: bearer,
    request: { params },
    responses: responses(acknowledgement, 'Message request accepted'),
  }), async c => {
    const { threadId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store = db();
    await store.runTransaction(async tx => {
      const { row } = await resolveChat(store, tx, threadId, uid);
      if (!row.pendingRecipient) return;
      if (row.pendingRecipient !== uid) throw new ApiError(403, 'role-denied');
      tx.update(store.doc(`beta2Threads/${threadId}`), { pendingRecipient: null });
      tx.set(store.doc(`beta2Accounts/${uid}/threads/${threadId}`), { box: 'main' });
    });
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/inbox/{threadId}/messages', middleware: [member] as const, security: bearer,
    request: { params, query: pageQuery },
    responses: responses(pageOf(chatMessage), 'Messages and attachments resolved for the requesting actor'),
  }), async c => {
    const { threadId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store = db();
    await store.runTransaction(tx => resolveChat(store, tx, threadId, uid), { readOnly: true });
    const page = await readPage(store.collection(`beta2Threads/${threadId}/messages`), c.req.valid('query').cursor);
    const items = await Promise.all(page.rows.map(async doc => {
      const row = doc.data();
      return chatMessage.parse({
        ...row, id: doc.id, mine: row.uid === uid,
        attachment: row.attachment ? await resolveAttachment(store, uid, row.attachment) : null,
      });
    }));
    return c.json({ items, nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/inbox/{threadId}/messages', middleware: [member] as const, security: bearer,
    request: { params, body: jsonBody(messageInput) },
    responses: responses(created, 'Message sent with an idempotent receipt'),
  }), async c => {
    const id = await sendMessage(db(), c.get('actor').uid, c.req.valid('param').threadId, c.req.valid('json'));
    return c.json({ id }, 200);
  });
}
