import { clearPin, pinPage, pinState, recordActivity } from './inbox-pins.ts';
import { noticeVersionOf } from './notice-version.ts';
import { pageReader, type PageReader } from './page-reader.ts';
import { listReader, optionalDoc } from './list-reader.ts';
import { rememberByline, unscopedProfiles } from './list-proofs.ts';
import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, pageQuery, resumeQuery, pageSize } from '@tripmate/api-contract';
import { conversationPin, pinRevision, messageHead, messageHeadRepresentation, inboxShortcut, shortcutRepresentation, attachment, attachmentResolution, chatInput, chatMemberChange, leaveMembership, chatMessage, chatThread, messageInput } from '@tripmate/api-contract/connection';
import { author, created, handle, pageOf, portraitBatch, profileDisplay, restorablePageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, exportEntry, writeKey } from './accounts.ts';
import { catalog } from './catalog.ts';
import { enabledAuthors, readPage, readAttachedPost } from './community.ts';
import { readGuide } from './guides.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { checkReceipt, receiptRef } from './trips.ts';
import { placeOffers, blockRefs, blocked, changedMembership, grantSnapshot, resolveTripAccess } from './trip-access.ts';

const params = z.object({ threadId: entityId });
type MessageInput = z.infer<typeof messageInput>;
type Attachment = z.infer<typeof attachment>;

async function chatMembers(store: Firestore, tx: PageReader, threadId: string, uid: string) {
  const snapshot = await tx.get(store.doc(`beta2Threads/${threadId}`));
  const row = snapshot.data();
  if (!row || !row.people.includes(uid)) throw new ApiError(404, 'unavailable');
  const others = (row.people as string[]).filter(id => id !== uid);
  return { row, others, version: grantSnapshot(snapshot.updateTime) };
}

async function eligibleRecipients(store: Firestore, tx: PageReader, uid: string, others: string[]) {
  const allowed = await Promise.all(others.map(async id => {
    // Only list reads have these request-scoped checks. Merge the two
    // block directions without changing the write-side recipient checks.
    if (tx.checks && process.env.TRIPMATE_SCROLL_READS !== 'off' && process.env.TRIPMATE_INCOMING_BLOCK_BATCH !== 'off') {
      const checks = tx.checks;
      const [active, ...blocks] = await Promise.all([
        checks.active(store.doc('members/' + id)),
        ...blockRefs(store, uid, id).map(ref => checks.optional(ref)),
      ]);
      return active && blocks.every(doc => !doc);
    }
    const [account, ...blocks] = await tx.getAll(store.doc('members/' + id), ...blockRefs(store, uid, id));
    const member = account.data();
    return member?.enabled === true && member.status !== 'disabling' && blocks.every(block => !block.exists);
  }));
  return others.filter((_, index) => allowed[index]);
}

export async function resolveChat(store: Firestore, tx: PageReader, threadId: string, uid: string) {
  const {row, others} = await chatMembers(store, tx, threadId, uid);
  // A group read needs the participant list, not delivery eligibility.
  if (typeof row.tripId === 'string') return { kind: 'trip' as const, row, recipients: others, tripId: row.tripId };
  const recipients = await eligibleRecipients(store, tx, uid, others);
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

// A block can hide a sender without revoking either person's group membership.
// Check the latest sender against the same snapshot as the unread badge.
// Older notifications only stored a message pointer. Resolve it once, never
// scan the room or send the private sender field in either public response.
export async function visibleGroupNotice(store: Firestore, tx: PageReader, threadId: string, uid: string,
  notice: Record<string,unknown>) {
  let sender=notice.actor;
  if (!sender && typeof notice.latest==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(notice.latest)) {
    sender=(await tx.get(store.doc('beta2Threads/'+threadId+'/messages/'+notice.latest))).get('uid');
  }
  return typeof sender==='string' && sender!==uid && /^[^/]+$/.test(sender) &&
    (await eligibleRecipients(store,tx,uid,[sender])).length===1;
}

// Ask for a receipt only after resolving membership. Group and direct rows
// share the same actor-owned notice key. Never return sender or message IDs.
async function threadView(store: Firestore, tx: PageReader, id: string, uid: string, unread?: '1', direct?:Map<string,string>) {
  const thread = await authorizedThread(store, tx, id, uid, direct);
  if (!unread || process.env.TRIPMATE_INBOX_RECEIPTS === 'off') return thread;
  const doc = await optionalDoc(tx,store.doc('beta2Accounts/' + uid + '/notifications/' + writeKey(id, 'message')));
  if (doc?.updateTime && doc.get('type') === 'message' && doc.get('targetId') === id && doc.get('read') === false &&
      (thread.kind!=='trip' || await visibleGroupNotice(store,tx,id,uid,doc.data()!))){
    thread.unreadNotice = { id: doc.id, version: noticeVersionOf(doc.updateTime) };
    // Do not duplicate message bodies or sender identities on the inbox.
    // Only resolve a currently public place from an authorized unread receipt.
    const at=doc.get('createdAt'),pin=doc.get('placePin');
    if(!thread.pending && Number.isSafeInteger(at) && at>=0 && at<=8.64e15){
      const place=typeof pin==='string'?catalog.get(pin):undefined;
      thread.unreadPreview={at,...(place && {place:place.name})};
    }
  }
  return thread;
}

async function authorizedThread(store: Firestore, tx: PageReader, id: string, uid: string, direct?:Map<string,string>) {
  const {row, others, version} = await chatMembers(store, tx, id, uid);
  if (typeof row.tripId !== 'string') {
    if (others.length !== 1) throw new ApiError(404, 'unavailable');
    const [person] = await enabledAuthors(store, others, uid, tx);
    if (!person) throw new ApiError(404, 'unavailable');
    direct?.set(id,others[0]);
    const recipient = row.pendingRecipient === uid;
    const requestState = !recipient || !row.firstMessage ? undefined : row.declined === true ? 'declined'
      : process.env.TRIPMATE_REQUEST_DECLINE !== 'off' ? 'waiting' : undefined;
    return chatThread.parse({ id, kind: 'direct', participant: person, pending: Boolean(row.pendingRecipient),
      canAccept: recipient && !row.declined, requestState });
  }
  const [members, trip] = await Promise.all([
    enabledAuthors(store, [uid, ...others], uid, tx),
    resolveTripAttachment(store, tx, uid, row.tripId),
  ]);
  return chatThread.parse({ id, kind: 'trip', title: trip?.available ? `Nhóm ${trip.title}` : 'Nhóm chuyến đi', members: members.filter(Boolean),
    grantVersion: process.env.TRIPMATE_SELF_LEAVE === 'off' && row.startedBy!==uid ? undefined : version,
    canManage: row.startedBy === uid, ...(row.hasPosts === true && { hasPosts: true }), ...(trip?.available && { tripId: trip.id }), pending: false, canAccept: false });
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

async function resolveAttachment(store: Firestore, uid: string, value: Attachment, reader = pageReader(store)): Promise<z.infer<typeof attachmentResolution>> {
  const missing = { available: false as const };
  if (value.type === 'post') {
    const item = await readAttachedPost(store, value.id, uid, reader, 'reference');
    return item ? { ...value, available: true, title: 'Bài viết của ' + item.author.displayName, href: '/posts/' + value.id,
      // Only an authorized public post may lend a preview. Never store the ID on the message.
      ...(item.visibility === 'public' && !item.groupId && item.mediaIds[0] ? { previewId: item.mediaIds[0] } : {}),
    } : missing;
  }
  if (value.type === 'place') {
    const place = catalog.get(value.id);
    return place ? { ...value, available: true, title: place.name, href: `/places/${value.id}` } : missing;
  }
  if (value.type === 'guide') {
    const guide = await readGuide(store, value.id, uid, value.version, reader);
    // Legacy links carry no proof of which side of a withdrawal they
    // came from. Never substitute a later edition for an old attachment.
    if (!guide || (guide.republished && !value.version)) return missing;
    return { ...value, available: true, title: guide.data.title,
      href: '/guides/' + value.id + (value.version ? '?version=' + value.version : '') };
  }
  return store.runTransaction(tx => resolveTripAttachment(store, tx, uid, value.id), { readOnly: true });
}

async function resolveTripAttachment(store: Firestore, tx: PageReader, uid: string, id: string): Promise<z.infer<typeof attachmentResolution>> {
  const access = await resolveTripAccess(store, tx, uid, id);
  if (!access) return { available: false };
  const href = `/trips/${id}/planner`;
  if (access.role !== 'VIEWER') return { type: 'trip', id, available: true, title: String(access.trip.title), href };
  const projection = (await tx.get(store.doc(`beta2Trips/${id}/projections/current`))).data();
  if (!projection || projection.revision !== access.trip.revision || typeof projection.trip?.title !== 'string') return { available: false };
  return { type: 'trip', id, available: true, title: projection.trip.title, href };
}

export async function sendMessage(store: Firestore, uid: string, threadId: string, input: MessageInput) {
  const attachment = input.attachment;
  if (attachment?.type === 'place' && !(await resolveAttachment(store, uid, attachment)).available) {
    throw new ApiError(404, 'unavailable');
  }
  const now = Date.now();
  return store.runTransaction(async tx => {
    // Check the source before the room so losing both permissions also
    // retires the post. A transaction retry must repeat both checks.
    const reader = pageReader(tx);
    const post = attachment?.type === 'post'
      ? await readAttachedPost(store, attachment.id, uid, reader, 'reference') : null;
    if (attachment?.type === 'post' && !post) throw new ApiError(404, 'post-unavailable');
    // Keep a trip sender's live grant in the same transaction as message creation.
    // Recipient access is never conferred by this attachment and is checked at read time.
    if (attachment?.type==='trip' && !(await resolveTripAttachment(store,reader,uid,attachment.id)).available)
      throw new ApiError(404,'unavailable');
    const chat = await resolveChat(store, reader, threadId, uid);
    const { row } = chat;
    // Group posts stay in the source room or go directly to a current
    // member who can also see the author. Never rely on the picker snapshot.
    if (post?.groupId && threadId !== post.groupId &&
      (chat.kind !== 'direct' || !await readAttachedPost(store, post.id, chat.other, reader, 'reference'))) {
      throw new ApiError(404, 'recipient-unavailable');
    }
    const base = store.doc(`beta2Threads/${threadId}`);
    const signature = digest(input);
    const receipt = base.collection('receipts').doc(writeKey(uid, input.operationId));
    const messageKey = base.collection('messageKeys').doc(writeKey(uid, input.messageId));
    // A disallowed destination must not trigger reads for every recipient.
    // Once admitted, batch the per-member checks and both receipt keys.
    const [recipients, [prior, existing]] = await Promise.all([
      chat.kind === 'trip' ? eligibleRecipients(store, reader, uid, chat.recipients) : chat.recipients,
      reader.getAll(receipt, messageKey),
    ]);
    if (prior.exists || existing.exists) {
      const previous = (prior.exists ? prior : existing).data()!;
      if (previous.signature !== signature) throw new ApiError(409, 'changed-intent');
      return String(previous.id);
    }
    if (row.pendingRecipient && (uid === row.pendingRecipient || row.firstMessage)) throw new ApiError(403, 'message-request-pending');
    let storedAttachment = attachment;
    if (attachment?.type === 'guide') {
      const guide = await readGuide(store, attachment.id, uid, attachment.version, reader);
      if (!guide) throw new ApiError(404, 'unavailable');
      if (process.env.TRIPMATE_GUIDE_CHAT === 'off') {
        if (attachment.version !== undefined || guide.republished) throw new ApiError(409, 'guide-version-required');
      } else storedAttachment = { ...attachment, version: guide.data.version };
    }
    const id = String(9_999_999_999_999 - now).padStart(13, '0') + '-' + writeKey(uid, input.messageId);
    const ref = base.collection('messages').doc(id);
    // Do not wake a blocked group participant or move a waiting request
    // into the recipient's main list. Receipt replays never reorder rooms.
    const people = [uid, ...recipients.filter(person => person !== row.pendingRecipient)];
    const accounts = await reader.getAll(...people.map(person => store.doc('beta2Accounts/' + person)));
    for (const account of accounts) recordActivity(tx, account, threadId);
    tx.create(ref, {
      messageId: input.messageId, uid, text: input.text, attachment: storedAttachment, createdAt: now,
      ...(input.placeName && { placeName: input.placeName }),
    });
    tx.set(exportEntry(store, uid, 'messages', ref), { kind: 'messages', path: ref.path });
    tx.create(receipt, { id, signature });
    tx.create(messageKey, { id, signature });
    if (row.pendingRecipient) tx.update(base, { firstMessage: id });
    for (const recipient of recipients) {
      tx.set(store.doc(`beta2Accounts/${recipient}/notifications/${writeKey(threadId, 'message')}`), {
        type: 'message', targetId: threadId, read: false, createdAt: now, latest: id, ...(chat.kind==='trip' && {actor:uid}),
        ...(storedAttachment?.type==='place' && {placePin:storedAttachment.id}),
      });
    }
    return id;
  });
}

type HistoryPage = Awaited<ReturnType<typeof readPage>>;

// Scope sender visibility and trip grants to the same snapshot as the history.
// Former participants may still have messages, so resolve by sender ID even
// when the directory already has a filtered list of current members.
async function visibleMessages(store: Firestore, uid: string, kind: 'trip' | 'direct', page: HistoryPage, tx: PageReader) {
  const senders = new Map<string, z.infer<typeof author>>();
  // Firestore decodes the full document on each data() call. Carry this
  // page's decoded rows through sender filtering and attachment resolution.
  const messages = page.rows.map(doc => ({ id: doc.id, row: doc.data() }));
  if (kind === 'direct') return { rows: messages, senders };
  const authors = new Set<string>(messages.map(({ row }) => row.uid));
  authors.delete(uid);
  const ids = [...authors];
  const people = await enabledAuthors(store, ids, uid, tx);
  people.forEach((person, index) => {
    if (!person) return;
    senders.set(ids[index], person);
    // Carry only the two author fields. The next page must prove the
    // exact pair again and repeat its membership and block checks.
    if (tx.checks?.byline && process.env.TRIPMATE_SCROLL_READS !== 'off') rememberByline(store, ids[index], person);
  });
  const rows = messages.filter(({ row }) => row.uid === uid || senders.has(row.uid));
  return { rows, senders };
}

// Match the first visible item in the normal initial page. Never scan into older
// pages or send text, attachments, sender identities or a filtered cursor.
async function messagePointer(store: Firestore, uid: string, threadId: string, tx: Transaction) {
  const chat = await resolveChat(store, tx, threadId, uid);
  const query = store.collection(`beta2Threads/${threadId}/messages`).select('uid', 'createdAt');
  const reader = listReader(store,tx);
  let cursor: string | undefined;
  // Grow the window only when every sender so far was filtered.
  for (let scanned = 0; scanned < pageSize;) {
    const limit = Math.min(2 * scanned + 1, pageSize - scanned);
    scanned += limit;
    const page = await readPage(query, cursor, limit, tx);
    const { rows } = await visibleMessages(store, uid, chat.kind, page, reader);
    const first = rows[0];
    if (first) return messageHead.parse({ items: [{ id: first.id, createdAt: first.row.createdAt }] });
    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }
  return { items: [] };
}

async function prepareHistory(store: Firestore, uid: string, kind: 'trip' | 'direct', page: HistoryPage, tx: PageReader) {
  const { rows, senders } = await visibleMessages(store, uid, kind, page, tx);
  const guides = new Map<string, ReturnType<typeof resolveAttachment>>();
  const trips = new Map<string, ReturnType<typeof resolveTripAttachment>>();
  for (const { row } of rows) {
    const link = row.attachment;
    if (link?.type === 'trip' && !trips.has(link.id)) trips.set(link.id, resolveTripAttachment(store, tx, uid, link.id));
    if (link?.type === 'guide') {
      const key = link.id + ':' + (link.version ?? '');
      if (!guides.has(key)) guides.set(key, resolveAttachment(store, uid, link, tx));
    }
  }
  // Both link types can join the same batch, but all checks must finish
  // before this transaction closes. Do not resolve links on hidden messages.
  await Promise.all([...guides.values(), ...trips.values()]);
  return { rows, senders, trips, guides, nextCursor: page.nextCursor };
}

async function presentMessages(store: Firestore, uid: string, page: Awaited<ReturnType<typeof prepareHistory>>) {
  const { rows, senders, trips } = page;
  const reader = listReader(store);
  const links = new Map<string, ReturnType<typeof resolveAttachment>>();
  const resolveOnce = (value: Attachment) => {
    if (value.type === 'guide') return page.guides.get(value.id + ':' + (value.version ?? '')) ?? { available: false };
    if (value.type === 'trip') return trips.get(value.id) ?? { available: false };
    const key = value.type + ':' + value.id;
    const result = links.get(key) ?? resolveAttachment(store, uid, value, reader);
    links.set(key, result);
    return result;
  };
  const items = await Promise.all(rows.map(async ({ id, row }) => {
    return chatMessage.parse({
      ...row, id, mine: row.uid === uid,
      clientMessageId: row.uid === uid ? entityId.safeParse(row.messageId).data : undefined,
      sender: senders.get(row.uid),
      attachment: row.attachment ? await resolveOnce(row.attachment) : null,
    });
  }));
  return { items, nextCursor: page.nextCursor };
}

// The desktop shortcut needs neither trip details nor the whole membership
// list. Follow directory order, checking the same snapshot for every avatar.
async function shortcutView(store: Firestore, transaction: Transaction, uid: string) {
  const tx = listReader(store,transaction);
  const items = new Map<string, z.infer<typeof author>>();
  let firstId: string | undefined;
  let cursor: string | undefined;
  for (let remaining = pageSize; remaining > 0 && items.size < 3;) {
    const limit = Math.min(remaining, cursor ? 6 : 3);
    const page = await pinPage(store, transaction, uid, cursor, limit);
    remaining -= limit;
    const threads = await Promise.all(page.ids.map(async id => {
      try {
        const { row, others } = await chatMembers(store, tx, id, uid);
        const group = typeof row.tripId === 'string';
        if ((!group && others.length !== 1) || row.pendingRecipient === uid) return [];
        return (group ? [uid, ...others] : others).map(person => ({ id, person, group }));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return [];
        throw error;
      }
    }));
    const candidates = threads.flat();
    for (let i = 0; i < candidates.length && items.size < 3;) {
      const batch = candidates.slice(i, i + (i === 0 && candidates[0].group ? 4 : 3));
      i += batch.length;
      // The viewer marks the group's directory position even when it has
      // no visible peers. Their own avatar never appears in the shortcut.
      const ids = [...new Set(batch.map(candidate => candidate.person).filter(id => id !== uid))];
      const people = await enabledAuthors(store, ids, uid, tx);
      const byId = new Map(ids.map((id, index) => [id, people[index]]));
      for (const candidate of batch) {
        const person = byId.get(candidate.person);
        if (candidate.group || person) firstId ??= candidate.id;
        if (person) items.set(person.handle, person);
        if (items.size === 3) break;
      }
    }
    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }
  return inboxShortcut.parse({ firstId, items: [...items.values()] });
}

// Only direct peers in the final, visible directory. Their membership,
// account and both block directions were checked in this exact transaction.
// Never send a Firebase UID or carry a permission to a later request.
async function directoryPortraits(store:Firestore,transaction:Transaction,tx:PageReader,peers:Map<string,string>,items:z.infer<typeof chatThread>[]){
  const rows=items.flatMap(item=>{
    const uid=peers.get(item.id);
    return uid && item.kind==='direct' ? [{uid,name:item.participant.handle,person:item.participant}] : [];
  });
  const [verified,images]=await Promise.all([
    unscopedProfiles(store,transaction,rows),
    tx.getAll(...rows.map(({uid})=>store.doc('beta2Accounts/'+uid+'/presentation/profile'))),
  ]);
  const pictures=await Promise.all(rows.map(async ({uid,name,person},index)=>{
    if(!verified){
      const profile=await tx.get(store.doc('beta2Profiles/'+name));
      if(profile.get('uid')!==uid || profile.get('groupId') || profile.get('moderationUntil')>Date.now())return null;
    }
    if(process.env.TRIPMATE_SCROLL_READS!=='off')rememberByline(store,uid,person);
    const image=images[index];
    const avatar=profileDisplay.shape.avatar.safeParse(image.get('avatar')??null);
    return avatar.success ? {handle:name,avatar:avatar.data} : null;
  }));
  return {items:pictures.filter(p=>p!==null)};
}

export function registerInbox({ app, db, member }: ApiScope) {
  const directory = responses(pageOf(chatThread).extend({
    portraits:portraitBatch.optional(),
    placeOffers:z.literal(true).optional(), pinRevision:pinRevision.optional(), activityRevision:pinRevision.optional(),
    opening: z.object({ threadId: entityId, messages: pageOf(chatMessage) }).optional(),
  }), 'Actor-scoped conversations or message requests. Exact inbox-preview Accept returns only main shortcut avatars and an optional navigation hint.');
  app.openapi(createRoute({
    method: 'get', path: '/v1/inbox', middleware: [member] as const, security: bearer,
    request: { query: pageQuery.extend({ box: z.enum(['main', 'waiting']).optional(), pinOrder: z.literal('1').optional(), forGroupPost:entityId.optional(), openFirst: z.literal('1').optional(), openThread: entityId.optional(), unread: z.literal('1').optional(), head:z.enum(['8','9','12','16']).optional() }) },
    responses: { ...directory, 200: { ...directory[200], content: {
      ...directory[200].content, [shortcutRepresentation]: { schema: inboxShortcut },
    } } },
  }), async c => {
    const { cursor, box = 'main', pinOrder, openFirst, openThread, unread, forGroupPost, head } = c.req.valid('query');
    // A fresh directory can start at the viewport. A returning thread,
    // a picker and all subsequent pages keep their full original range.
    const width = !cursor && !openThread && pinOrder && head && process.env.TRIPMATE_LIST_HEAD!=='off' ? Number(head) : pageSize;
    if (pinOrder && (box !== 'main' || forGroupPost || c.req.header('accept') === shortcutRepresentation))
      throw new ApiError(422, 'invalid-pin-query');
    if(forGroupPost && (openFirst || openThread || unread || box!=='main' || c.req.header('accept')===shortcutRepresentation))
      throw new ApiError(422,'invalid-forward-query');
    const uid = c.get('actor').uid;
    const store = db();
    c.header('Vary', 'Origin, Accept');
    if (c.req.header('accept') === shortcutRepresentation) {
      const shortcut = await store.runTransaction(tx => shortcutView(store, tx, uid), { readOnly: true });
      return c.json(shortcut, 200, { 'content-type': shortcutRepresentation });
    }
    const timing = c.get('readTiming');
    const started = performance.now();
    const directoryQuery = store.collection(`beta2Accounts/${uid}/threads`).where('box', '==', box);
    const { page, listed, items, first, history, authorized, fetched, portraits } = await store.runTransaction(async transaction => {
      const tx = listReader(store,transaction);
      const withPortraits=width<pageSize || (cursor && head && box==='main' && pinOrder &&
        process.env.TRIPMATE_LIST_HEAD!=='off' && process.env.TRIPMATE_SCROLL_READS!=='off');
      const direct=withPortraits && tx.checks?.byline ? new Map<string,string>() : undefined;
      // Overlap only the hinted membership document with the directory.
      // threadView reuses that snapshot and still checks both block directions.
      const [page] = await Promise.all([
        box === 'main' ? pinPage(store, transaction, uid, cursor, width) :
          readPage(directoryQuery, cursor, pageSize, transaction).then(page => ({
            ids: page.rows.map(row => row.id), nextCursor: page.nextCursor,
            revision: undefined, activityRevision: undefined, included: undefined,
          })),
        openThread && box === 'main' && !cursor ? tx.get(store.doc('beta2Threads/' + openThread)) : undefined,
      ]);
      // A participant in this room may be blocked by the post author, even if
      // they have an active conversation with the sender. Reuse this page's
      // transaction for the post and candidate checks. Sending revalidates both.
      const source=forGroupPost?await readAttachedPost(store,forGroupPost,uid,tx,'reference'):null;
      if(forGroupPost && !source?.groupId)throw new ApiError(404,'post-unavailable');
      const listed = performance.now();
      const rows = await Promise.all(page.ids.map(async id => {
        try {
          if(source && source.groupId!==id){
            const {row,others}=await chatMembers(store,tx,id,uid);
            if(row.tripId || row.pendingRecipient || others.length!==1 ||
              !await readAttachedPost(store,source.id,others[0],tx,'reference'))return null;
          }
          const thread = await threadView(store, tx, id, uid, unread, direct);
          if (box === 'main' && thread.canAccept) return null;
          if (pinOrder && page.included?.has(id)) {
            if (thread.pending) return null;
            thread.pinned = true;
          }
          return thread;
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) return null;
          throw error;
        }
      }));
      // Resolve a returning room against authorized rows in this snapshot.
      // A missing or blocked room must never fall back to another history.
      const items = rows.filter(row => row !== null);
      const first = openThread ? items.find(item => item.id === openThread) : items[0];
      const authorized = performance.now();
      const [messages,portraits] = await Promise.all([
        (openFirst || openThread) && box === 'main' && !cursor && first && !first.pending
          ? readPage(store.collection(`beta2Threads/${first.id}/messages`), undefined, pageSize, transaction)
          : undefined,
        direct ? directoryPortraits(store,transaction,tx,direct,cursor ? items.slice(0,Number(head)) : items) : undefined
      ]);
      const fetched = performance.now();
      const history = messages && first ? await prepareHistory(store, uid, first.kind, messages, tx) : undefined;
      return { page, listed, items, first, history, authorized, fetched, portraits };
    }, { readOnly: true });
    const opening = history && first ? {
      threadId: first.id, messages: await presentMessages(store, uid, history),
    } : undefined;
    if (timing) c.set('readTiming', timing +
      `, directory;dur=${Math.round(listed - started)}, access;dur=${Math.round(authorized - listed)}, history;dur=${Math.round(fetched - authorized)}, enrich;dur=${Math.round(performance.now() - fetched)}`);
    return c.json({ items, nextCursor: page.nextCursor, ...(portraits && {portraits}),
      ...(pinOrder && {pinRevision:page.revision,activityRevision:page.activityRevision}),
      ...(placeOffers() && {placeOffers:true as const}), ...(opening && { opening }) }, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/inbox/{threadId}/pin', middleware: [member] as const, security: bearer,
    request: { params, body: jsonBody(conversationPin) },
    responses: responses(conversationPin, 'Set the caller’s pin for an accepted conversation. Repeating the same state is safe.'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { threadId } = c.req.valid('param');
    const { pinned, revision } = c.req.valid('json');
    const store = db();
    const state = await store.runTransaction(async tx => {
      const [account, pointer, chat] = await Promise.all([
        tx.get(store.doc('beta2Accounts/' + uid)),
        tx.get(store.doc('beta2Accounts/' + uid + '/threads/' + threadId)),
        resolveChat(store, pageReader(tx), threadId, uid),
      ]);
      if (!account.exists || pointer.get('box') !== 'main' || chat.row.pendingRecipient)
        throw new ApiError(404, 'unavailable');
      const current = pinState(account);
      if (current.ids.includes(threadId) === pinned) return { pinned, revision: current.revision };
      if (current.revision !== revision) throw new ApiError(409, 'inbox-pins-changed');
      const ids = pinned ? [threadId, ...current.ids] : current.ids.filter(id => id !== threadId);
      tx.update(account.ref, { inboxPins: { revision: revision + 1, ids } });
      return { pinned, revision: revision + 1 };
    });
    return c.json(state, 200);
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
    method: 'post', path: '/v1/inbox/{threadId}/leave', middleware: [member] as const, security: bearer,
    request: { params, body: jsonBody(leaveMembership) },
    responses: responses(acknowledgement, 'Leave a chat and its group posts without changing trip grants'),
  }), async c => {
    const { threadId } = c.req.valid('param');
    const input = c.req.valid('json');
    const store = db();
    const uid = c.get('actor').uid;
    await store.runTransaction(async tx => {
      const receipt = receiptRef(store, uid, input.operationId);
      const intent = { action: 'leave-chat', threadId, ...input };
      if (checkReceipt((await tx.get(receipt)).data(), intent)) return;
      if (process.env.TRIPMATE_SELF_LEAVE === 'off') throw new ApiError(404, 'unavailable');
      const { row, others, version } = await chatMembers(store, tx, threadId, uid);
      if (!row.tripId) throw new ApiError(404, 'unavailable');
      if (row.startedBy === uid) throw new ApiError(403, 'role-denied');
      if (version !== input.grantVersion) throw new ApiError(409, 'membership-changed');
      clearPin(tx, await tx.get(store.doc('beta2Accounts/' + uid)), threadId);
      tx.update(store.doc('beta2Threads/' + threadId), { people: others });
      tx.delete(store.doc('beta2Accounts/' + uid + '/threads/' + threadId));
      tx.delete(store.doc('beta2Accounts/' + uid + '/notifications/' + writeKey(threadId, 'message')));
      tx.create(receipt, { operationId: input.operationId, digest: digest(intent), status: 'confirmed' });
    });
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/inbox/{threadId}/members/{handle}', middleware: [member] as const, security: bearer,
    request: { params: params.extend({ handle }), body: jsonBody(chatMemberChange) },
    responses: responses(acknowledgement, 'Update group chat membership independently of trip grants'),
  }), async c => {
    const { threadId, handle } = c.req.valid('param');
    const { enabled, grantVersion } = c.req.valid('json');
    const store = db();
    const uid = c.get('actor').uid;
    await store.runTransaction(async tx => {
      const base = store.doc(`beta2Threads/${threadId}`);
      const snapshot = await tx.get(base);
      const row = snapshot.data();
      if (!row?.tripId || row.startedBy !== uid) throw new ApiError(404, 'unavailable');
      const profile = await tx.get(store.doc(`beta2Profiles/${handle}`));
      const target = profile.data()?.uid;
      if (!target || target === uid || (profile.data()?.groupId && profile.data()?.groupId !== threadId)) throw new ApiError(404, 'unavailable');
      const people = new Set<string>(row.people);
      if (!enabled && !people.has(target)) return;
      if (changedMembership(grantVersion,grantSnapshot(snapshot.updateTime))) throw new ApiError(409, 'membership-changed');
      if (enabled) {
        const member = (await tx.get(store.doc(`members/${target}`))).data();
        if (member?.enabled !== true || member.status === 'disabling' || await blocked(store, tx, uid, target)) throw new ApiError(404, 'unavailable');
        if (people.has(target)) return;
        if (people.size >= 12) throw new ApiError(422, 'chat-member-limit');
        people.add(target);
      } else people.delete(target);
      const pointer = store.doc(`beta2Accounts/${target}/threads/${threadId}`);
      if (!enabled) clearPin(tx, await tx.get(store.doc('beta2Accounts/' + target)), threadId);
      tx.update(base, { people: [...people] });
      if (enabled) tx.set(pointer, { box: 'main' });
      else {
        tx.delete(pointer);
        tx.delete(store.doc('beta2Accounts/' + target + '/notifications/' + writeKey(threadId, 'message')));
      }
    });
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/inbox/{threadId}', middleware: [member] as const, security: bearer,
    request: { params, query: z.object({ unread: z.literal('1').optional(), pinOrder: z.literal('1').optional() }) },
    responses: responses(chatThread, 'Current direct conversation or trip group'),
  }), async c => {
    const { threadId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store = db();
    const { unread, pinOrder } = c.req.valid('query');
    return c.json(await store.runTransaction(async tx => {
      const reader = pageReader(tx);
      const [thread, account] = await Promise.all([
        threadView(store, reader, threadId, uid, unread),
        pinOrder ? reader.get(store.doc('beta2Accounts/' + uid)) : undefined,
      ]);
      if (account && !thread.pending && pinState(account).ids.includes(threadId)) thread.pinned = true;
      return thread;
    }, { readOnly: true }), 200);
  });
  // Declining keeps the original waiting pointer and its single message.
  // The sender cannot distinguish a declined request from a pending one.
  app.openapi(createRoute({
    method: 'put', path: '/v1/inbox/{threadId}/request', middleware: [member] as const, security: bearer,
    request: { params, body: jsonBody(z.object({ declined: z.boolean() }).strict()) },
    responses: responses(acknowledgement, 'Recipient declines or restores a pending direct request without accepting'),
  }), async c => {
    const { threadId } = c.req.valid('param');
    const { declined } = c.req.valid('json');
    const uid = c.get('actor').uid;
    const store = db();
    if (declined && process.env.TRIPMATE_REQUEST_DECLINE === 'off') throw new ApiError(404, 'unavailable');
    await store.runTransaction(async tx => {
      const chat = await resolveChat(store, tx, threadId, uid);
      const { row } = chat;
      if (chat.kind !== 'direct' || (row.pendingRecipient && row.pendingRecipient !== uid))
        throw new ApiError(403, 'role-denied');
      if (!row.pendingRecipient || !row.firstMessage) throw new ApiError(409, 'request-changed');
      if (Boolean(row.declined) === declined) return;
      if (declined) {
        const notice = await tx.get(store.doc(`beta2Accounts/${uid}/notifications/${writeKey(threadId, 'message')}`));
        if (notice.exists && notice.get('latest') === row.firstMessage && !notice.get('read'))
          tx.update(notice.ref, { read: true });
      }
      tx.update(store.doc(`beta2Threads/${threadId}`), { declined });
    });
    return c.json({ ok: true as const }, 200);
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
      if (row.declined) throw new ApiError(409, 'request-changed');
      recordActivity(tx, await tx.get(store.doc('beta2Accounts/' + uid)), threadId);
      tx.update(store.doc(`beta2Threads/${threadId}`), { pendingRecipient: null });
      tx.set(store.doc(`beta2Accounts/${uid}/threads/${threadId}`), { box: 'main' });
    });
    return c.json({ ok: true as const }, 200);
  });
  const historyResponse = responses(restorablePageOf(chatMessage), 'Messages with resolved attachments or the newest visible message ID and time for a head check');
  app.openapi(createRoute({
    method: 'get', path: '/v1/inbox/{threadId}/messages', middleware: [member] as const, security: bearer,
    request: { params, query: resumeQuery },
    responses: { ...historyResponse, 200: { ...historyResponse[200], content: {
      ...historyResponse[200].content, [messageHeadRepresentation]: { schema: messageHead },
    } } },
  }), async c => {
    const { threadId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store = db();
    const { cursor, restore } = c.req.valid('query');
    c.header('Vary', 'Origin, Accept');
    if (!cursor && !restore && c.req.header('accept') === messageHeadRepresentation) {
      const result = await store.runTransaction(tx => messagePointer(store, uid, threadId, tx), { readOnly: true });
      return c.json(result, 200, { 'content-type': messageHeadRepresentation });
    }
    const extra = cursor ? 0 : Number(restore ?? 0);
    const timing = c.get('readTiming');
    const started = performance.now();
    const { page, authorized, fetched } = await store.runTransaction(async tx => {
      const reader = listReader(store,tx);
      const chat = await resolveChat(store, reader, threadId, uid);
      const authorized = performance.now();
      const page = await readPage(store.collection(`beta2Threads/${threadId}/messages`), cursor, pageSize * (1 + extra), tx);
      return { fetched: performance.now(), page: await prepareHistory(store, uid, chat.kind, page, reader), authorized };
    }, { readOnly: true });
    const history = await presentMessages(store, uid, page);
    if (timing) c.set('readTiming', timing +
      `, access;dur=${Math.round(authorized - started)}, history;dur=${Math.round(fetched - authorized)}, enrich;dur=${Math.round(performance.now() - fetched)}`);
    // Never reveal counts of filtered senders. Acknowledge only the requested window.
    return c.json(extra ? { ...history, restoredPages: extra } : history, 200);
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
