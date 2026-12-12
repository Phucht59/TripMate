import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, pageQuery, pageSize } from '@tripmate/api-contract';
import { attachment, attachmentResolution, chatInput, chatMemberChange, chatMessage, chatThread, messageInput } from '@tripmate/api-contract/connection';
import { author, created, handle, pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, exportEntry, writeKey } from './accounts.ts';
import { catalog } from './catalog.ts';
import { enabledAuthor, readPage } from './community.ts';
import { readGuide } from './guides.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { blocked, resolveTripAccess } from './trip-access.ts';

const params = z.object({ threadId: entityId });
type MessageInput = z.infer<typeof messageInput>;
type Attachment = z.infer<typeof attachment>;

export async function resolveChat(store: Firestore, tx: Transaction, threadId: string, uid: string, delivery = false) {
  const row = (await tx.get(store.doc(`beta2Threads/${threadId}`))).data();
  if (!row || !row.people.includes(uid)) throw new ApiError(404, 'unavailable');
  const others = (row.people as string[]).filter(id => id !== uid);
  // Message history validates each distinct sender. A notification only needs the pointer.
  // Only writes fan out to recipients, so avoid re-reading every block and status on reads.
  if (typeof row.tripId === 'string' && !delivery) return { kind: 'trip' as const, row, recipients: others, tripId: row.tripId };
  const allowed = await Promise.all(others.map(async id => {
    const member = (await tx.get(store.doc(`members/${id}`))).data();
    return member?.enabled === true && member.status !== 'disabling' && !await blocked(store, tx, uid, id);
  }));
  const recipients = others.filter((_, index) => allowed[index]);
  if (typeof row.tripId === 'string') return { kind: 'trip' as const, row, recipients, tripId: row.tripId };
  if (!recipients[0]) throw new ApiError(404, 'unavailable');
  return { kind: 'direct' as const, row, recipients, other: recipients[0] };
}

async function startTripChat(store: Firestore, uid: string, tripId: string) {
  const id = writeKey(uid, `trip-chat:${tripId}`);
  const ref = store.doc(`beta2Threads/${id}`);
  await store.runTransaction(async tx => {
    const access = await resolveTripAccess(store, tx, uid, tripId);
    if (access?.role !== 'OWNER') throw new ApiError(404, 'unavailable');
    if ((await tx.get(ref)).exists) return;
    tx.create(ref, { tripId, people: [uid], startedBy: uid });
    tx.set(store.doc(`beta2Accounts/${uid}/threads/${id}`), { box: 'main' });
  });
  return id;
}

async function threadView(store: Firestore, id: string, uid: string) {
  const { chat, trip } = await store.runTransaction(async tx => {
    const chat = await resolveChat(store, tx, id, uid);
    const trip = chat.kind === 'trip' ? await resolveTripAttachment(store, tx, uid, chat.tripId) : null;
    return { chat, trip };
  }, { readOnly: true });
  if (chat.kind === 'direct') {
    const person = await enabledAuthor(store, chat.other, uid);
    if (!person) throw new ApiError(404, 'unavailable');
    return chatThread.parse({ id, kind: chat.kind, participant: person, pending: Boolean(chat.row.pendingRecipient), canAccept: chat.row.pendingRecipient === uid });
  }
  const members = await Promise.all([uid, ...chat.recipients].map(person => enabledAuthor(store, person, uid)));
  const canManage = chat.row.startedBy === uid;
  return chatThread.parse({ id, kind: chat.kind, title: trip?.available ? `Nhóm ${trip.title}` : 'Nhóm chuyến đi', members: members.filter(Boolean),
    canManage, ...(chat.row.hasPosts === true && { hasPosts: true }), ...(trip?.available && { tripId: trip.id }), pending: false, canAccept: false });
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
  return store.runTransaction(tx => resolveTripAttachment(store, tx, uid, value.id), { readOnly: true });
}

async function resolveTripAttachment(store: Firestore, tx: Transaction, uid: string, id: string): Promise<z.infer<typeof attachmentResolution>> {
  const access = await resolveTripAccess(store, tx, uid, id);
  if (!access) return { available: false };
  const href = `/trips/${id}/planner`;
  if (access.role !== 'VIEWER') return { type: 'trip', id, available: true, title: String(access.trip.title), href };
  const projection = (await tx.get(store.doc(`beta2Trips/${id}/projections/current`))).data();
  if (!projection || projection.revision !== access.trip.revision || typeof projection.trip?.title !== 'string') return { available: false };
  return { type: 'trip', id, available: true, title: projection.trip.title, href };
}

export async function sendMessage(store: Firestore, uid: string, threadId: string, input: MessageInput) {
  if (input.attachment && !(await resolveAttachment(store, uid, input.attachment)).available) throw new ApiError(404, 'unavailable');
  const now = Date.now();
  return store.runTransaction(async tx => {
    const { row, recipients } = await resolveChat(store, tx, threadId, uid, true);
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
    for (const recipient of recipients) {
      tx.set(store.doc(`beta2Accounts/${recipient}/notifications/${writeKey(threadId, 'message')}`), {
        type: 'message', targetId: threadId, read: false, createdAt: now, latest: id,
      });
    }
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
        return await threadView(store, doc.id, uid);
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
    responses: responses(created, 'Direct conversation or owner-created trip group'),
  }), async c => {
    const store = db();
    const input = c.req.valid('json');
    const uid = c.get('actor').uid;
    if ('tripId' in input) return c.json({ id: await startTripChat(store, uid, input.tripId) }, 200);
    const target = (await store.doc(`beta2Profiles/${input.handle}`).get()).data();
    if (!target || target.groupId) throw new ApiError(404, 'unavailable');
    return c.json({ id: await startChat(store, uid, target.uid) }, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/inbox/{threadId}/members/{handle}', middleware: [member] as const, security: bearer,
    request: { params: params.extend({ handle }), body: jsonBody(chatMemberChange) },
    responses: responses(acknowledgement, 'Update group chat membership independently of trip grants'),
  }), async c => {
    const { threadId, handle } = c.req.valid('param');
    const { enabled } = c.req.valid('json');
    const store = db();
    const uid = c.get('actor').uid;
    await store.runTransaction(async tx => {
      const base = store.doc(`beta2Threads/${threadId}`);
      const row = (await tx.get(base)).data();
      if (!row?.tripId || row.startedBy !== uid) throw new ApiError(404, 'unavailable');
      const profile = await tx.get(store.doc(`beta2Profiles/${handle}`));
      const target = profile.data()?.uid;
      if (!target || target === uid || (profile.data()?.groupId && profile.data()?.groupId !== threadId)) throw new ApiError(404, 'unavailable');
      const people = new Set<string>(row.people);
      if (enabled) {
        const member = (await tx.get(store.doc(`members/${target}`))).data();
        if (member?.enabled !== true || member.status === 'disabling' || await blocked(store, tx, uid, target)) throw new ApiError(404, 'unavailable');
        if (!people.has(target) && people.size >= 12) throw new ApiError(422, 'chat-member-limit');
        people.add(target);
      } else people.delete(target);
      const pointer = store.doc(`beta2Accounts/${target}/threads/${threadId}`);
      tx.update(base, { people: [...people] });
      if (enabled) tx.set(pointer, { box: 'main' });
      else tx.delete(pointer);
    });
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/inbox/{threadId}', middleware: [member] as const, security: bearer,
    request: { params },
    responses: responses(chatThread, 'Current direct conversation or trip group'),
  }), async c => {
    const { threadId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store = db();
    return c.json(await threadView(store, threadId, uid), 200);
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
    const { chat, page } = await store.runTransaction(async tx => ({
      chat: await resolveChat(store, tx, threadId, uid),
      page: await readPage(store.collection(`beta2Threads/${threadId}/messages`), c.req.valid('query').cursor, pageSize, tx),
    }), { readOnly: true });
    const senders = new Map<string, z.infer<typeof author>>();
    if (chat.kind === 'trip') {
      const authors = new Set<string>(page.rows.map(doc => doc.data().uid));
      authors.delete(uid);
      await Promise.all([...authors].map(async id => {
        const person = await enabledAuthor(store, id, uid);
        if (person) senders.set(id, person);
      }));
    }
    const rows = chat.kind === 'trip' ? page.rows.filter(doc => doc.data().uid === uid || senders.has(doc.data().uid)) : page.rows;
    // Never share a resolved link across requests, users, or permission changes.
    const links = new Map<string, ReturnType<typeof resolveAttachment>>();
    const resolveOnce = (value: Attachment) => {
      const key = value.type + ':' + value.id;
      const result = links.get(key) ?? resolveAttachment(store, uid, value);
      links.set(key, result);
      return result;
    };
    const items = await Promise.all(rows.map(async doc => {
      const row = doc.data();
      return chatMessage.parse({
        ...row, id: doc.id, mine: row.uid === uid,
        sender: senders.get(row.uid),
        attachment: row.attachment ? await resolveOnce(row.attachment) : null,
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
