import { clearPin } from './inbox-pins.ts';
import {pointerForMember,refreshPointers,todayIndex,writePointer} from './today-index.ts';
import {retireRoundOnTransfer} from './rounds.ts';
import {twoParty,rosterManagers} from './finance.ts';
import { pageReader, type PageReader } from './page-reader.ts';
import { listReader } from './list-reader.ts';
import { createRoute, z } from '@hono/zod-openapi';
import { FieldValue, type Firestore, type Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, grantVersion, operationId, operationReceipt, pageQuery, tripSummary } from '@tripmate/api-contract';
import { assignableRole, invite, inviteInput, leaveMembership, pendingInvite, tripMember } from '@tripmate/api-contract/connection';
import { tripParams } from '@tripmate/api-contract/journey';
import { created, pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, writeKey } from './accounts.ts';
import { enabledAuthor, readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { blocked, changedMembership, grantSnapshot, resolveTripAccess } from './trip-access.ts';
import { checkReceipt, receiptRef } from './trips.ts';
import { writePlan } from './trip-write.ts';

function recordAccess(tx: Transaction, store: Firestore, tripId: string, actor: string, subject: string,
  action: 'invited' | 'cancelled' | 'declined' | 'accepted' | 'transferred' | 'left' | 'revoked' | 'role-changed', role: string | null) {
  tx.create(store.collection(`beta2Trips/${tripId}/audit`).doc(), { actor, subject, action, role, at: Date.now() });
}

const inviteParams = z.object({ inviteId: entityId });

export async function recipientInvite(store: Firestore, tx: PageReader, inviteId: string, uid: string) {
  const row = (await tx.get(store.doc(`beta2Invites/${inviteId}`))).data();
  if (!row || row.recipient !== uid || !['pending', 'accepted'].includes(row.state)) throw new ApiError(404, 'unavailable');
  if (row.state === 'pending' && row.expiresAt <= Date.now()) throw new ApiError(410, 'invite-expired');
  const trip = (await tx.get(store.doc(`beta2Trips/${row.tripId}`))).data();
  if (!trip || trip.ownerUid !== row.issuer || trip.state !== 'OPEN' ||
      await blocked(store, tx, uid, row.issuer)) throw new ApiError(404, 'unavailable');
  if ((row.ownerEpoch ?? 0) !== (trip.ownerEpoch ?? 0)) throw new ApiError(404, 'unavailable');
  const grant = (await tx.get(store.doc(`beta2Trips/${row.tripId}/grants/${uid}`))).data();
  if (row.state === 'pending') {
    // An older pending invitation must not restore revoked access.
    if (grant?.state === 'ACTIVE' || (grant?.epoch ?? 0) !== (row.epoch ?? 0)) throw new ApiError(404, 'unavailable');
  } else if ((grant?.inviteId && grant.inviteId !== inviteId) || !await resolveTripAccess(store, tx, uid, row.tripId)) {
    throw new ApiError(404, 'unavailable');
  }
  return { row, trip };
}

function pendingFor(store: Firestore, tripId: string) {
  return store.collection('beta2Invites').where('tripId','==',tripId).where('state','==','pending');
}

export function registerInvites({ app, db, member }: ApiScope) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/pending-invites', middleware: [member] as const, security: bearer,
    request: { params: tripParams, query: pageQuery },
    responses: responses(pageOf(pendingInvite), 'Current outgoing invitations for the trip owner'),
  }), async c => {
    const store = db();
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const { cursor } = c.req.valid('query');
    const result = await store.runTransaction(async tx => {
      const reader = pageReader(tx);
      const access = await resolveTripAccess(store, reader, uid, tripId);
      if (access?.role !== 'OWNER' || access.trip.state !== 'OPEN') throw new ApiError(403, 'role-denied');
      const page = await readPage(pendingFor(store, tripId), cursor, 20, tx);
      const rows = await Promise.all(page.rows.map(async doc => {
        const row = doc.data();
        if (row.issuer !== uid || row.expiresAt <= Date.now() || (row.ownerEpoch ?? 0) !== (access.trip.ownerEpoch ?? 0)) return null;
        const grant = (await reader.get(store.doc(`beta2Trips/${tripId}/grants/${row.recipient}`))).data();
        if (grant?.state === 'ACTIVE' || (grant?.epoch ?? 0) !== (row.epoch ?? 0)) return null;
        const recipient = await enabledAuthor(store, row.recipient, uid, reader);
        return recipient && pendingInvite.parse({ ...row, id:doc.id, recipient });
      }));
      return {items:rows.filter(row => row !== null),nextCursor:page.nextCursor};
    }, {readOnly:true});
    return c.json(result,200);
  });
  for (const action of ['cancel','decline'] as const) {
    const state = action === 'cancel' ? 'cancelled' : 'declined';
    app.openapi(createRoute({
      method: 'post', path: `/v1/invites/{inviteId}/${action}`, middleware: [member] as const, security: bearer,
      request: { params: inviteParams },
      responses: responses(acknowledgement, 'Close a pending invitation without changing membership'),
    }), async c => {
      const store = db();
      const uid = c.get('actor').uid;
      const { inviteId } = c.req.valid('param');
      const ref = store.doc('beta2Invites/' + inviteId);
      await store.runTransaction(async tx => {
        const row = (await tx.get(ref)).data();
        if (!row || uid !== (action === 'cancel' ? row.issuer : row.recipient)) throw new ApiError(404,'unavailable');
        if (row.state === state) return;
        if (row.state !== 'pending') throw new ApiError(409,'invite-changed');
        await recipientInvite(store, tx, inviteId, row.recipient);
        tx.update(ref,{state});
        tx.delete(store.doc(`beta2Accounts/${row.recipient}/notifications/${inviteId}`));
        recordAccess(tx,store,row.tripId,uid,row.recipient,state,row.role);
      });
      return c.json({ok:true as const},200);
    });
  }
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/members', middleware: [member] as const, security: bearer,
    request: { params: tripParams, query: pageQuery },
    responses: responses(pageOf(tripMember), 'Members with active trip grants'),
  }), async c => {
    const store = db();
    const { tripId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const result = await store.runTransaction(async tx => {
      const reader = listReader(store,tx);
      const role = await resolveTripAccess(store, reader, uid, tripId);
      if (!role || role.role === 'VIEWER') throw new ApiError(404, 'unavailable');
      const cursor = c.req.valid('query').cursor;
      // One slot on the first page is the owner. A group at the 20-person
      // limit used to advertise another page with no members. Look ahead one
      // grant, without fetching profile, block or finance data for that row.
      const limit = cursor ? 20 : 19;
      const page = await readPage(store.collection(`beta2Trips/${tripId}/grants`).where('state', '==', 'ACTIVE'), cursor, limit + 1, tx);
      const nextCursor = page.rows.length > limit ? page.rows[limit - 1].id : null;
      const grants = page.rows.slice(0, limit).filter(row => row.data().expiresAt == null || row.data().expiresAt.toMillis() > Date.now());
      const guarded = role.role === 'OWNER' && process.env.TRIPMATE_MEMBER_PRECONDITIONS === 'on';
      const identities = grants.map(row => ({
        uid: row.id, grantVersion: role.role === 'OWNER' ? grantSnapshot(row.updateTime) : undefined,
        role: assignableRole.parse(row.data().role),
      }));
      const rows: { uid: string; role: z.infer<typeof tripMember>['role'] }[] = cursor ? identities : [{ uid: role.ownerUid, role: 'OWNER' }, ...identities];
      // Coalesce independent lookups for this authorized page. Do not read
      // the account of a hidden member, even speculatively.
      const [chat, managers, hidden] = await Promise.all([
        guarded && grants.length ? reader.get(store.doc('beta2Threads/'+writeKey(uid,'trip-chat:'+tripId))) : undefined,
        rosterManagers(reader, store, tripId, role, grants.flatMap(row => {
          const grant = grantSnapshot(row.updateTime);
          return grant && row.data().role !== 'VIEWER' ? [{ uid: row.id, grant }] : [];
        })),
        Promise.all(rows.map(row => blocked(store, reader, uid, row.uid))),
      ]);
      const group = chat?.data();
      const items = await Promise.all(rows.map(async (row, index) => {
        if (hidden[index]) return null;
        const account = (await reader.get(store.doc(`beta2Accounts/${row.uid}`))).data();
        return tripMember.parse({
          ...row,
          ...(guarded && row.role !== 'OWNER' && { chatVersion: group?.startedBy === uid && group.tripId === tripId && group.people.includes(row.uid)
            ? grantSnapshot(chat?.updateTime) : null }),
          ...(managers.has(row.uid) && { managesFund: true }),
          name: account?.displayName ?? 'Thành viên', handle: account?.handle,
        });
      }));
      return { items: items.filter(item => item !== null), nextCursor };
    }, { readOnly: true });
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/invites', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(inviteInput) },
    responses: responses(created, 'Invitation created for a specific recipient'),
  }), async c => {
    const store = db();
    const { tripId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const input = c.req.valid('json');
    const id = writeKey(uid, input.operationId);
    const ref = store.doc(`beta2Invites/${id}`);
    await store.runTransaction(async tx => {
      const actor = await resolveTripAccess(store, tx, uid, tripId);
      if (!actor || actor.role !== 'OWNER' || actor.trip.state !== 'OPEN') throw new ApiError(403, 'role-denied');
      const previous = (await tx.get(ref)).data();
      const signature = digest({ tripId, ...input });
      if (previous) {
        if (previous.signature !== signature) throw new ApiError(409, 'changed-intent');
        return;
      }
      const target = (await tx.get(store.doc(`beta2Profiles/${input.handle}`))).data();
      if (!target || target.groupId || target.uid === uid || await blocked(store, tx, uid, target.uid)) throw new ApiError(404, 'unavailable');
      const member = (await tx.get(store.doc(`members/${target.uid}`))).data();
      if (member?.enabled !== true || member.status === 'disabling') throw new ApiError(404, 'unavailable');
      const grant = (await tx.get(store.doc(`beta2Trips/${tripId}/grants/${target.uid}`))).data();
      if (grant?.state === 'ACTIVE') throw new ApiError(409, 'already-member');
      const now = Date.now();
      // Two devices must contend on the same document even when their
      // operation IDs differ and the pending query initially has no rows.
      const slot = store.doc(`beta2Trips/${tripId}/inviteSlots/${target.uid}`);
      const current = (await tx.get(slot)).data();
      const matches = current
        ? [await tx.get(store.doc('beta2Invites/' + current.id))]
        : (await tx.get(pendingFor(store, tripId).where('recipient', '==', target.uid))).docs;
      if (matches.some(doc => {
        const row = doc.data();
        return row?.state === 'pending' && row.issuer === uid && row.expiresAt > now &&
          (row.ownerEpoch ?? 0) === (actor.trip.ownerEpoch ?? 0) && (row.epoch ?? 0) === (grant?.epoch ?? 0);
      })) throw new ApiError(409, 'invite-pending');
      tx.set(slot, {id});
      recordAccess(tx, store, tripId, uid, target.uid, 'invited', input.role);
      tx.create(ref, { ...(input.note && {note:input.note}), recipient: target.uid, issuer: uid, tripId, epoch: grant?.epoch ?? 0, ownerEpoch: actor.trip.ownerEpoch ?? 0, state: 'pending', role: input.role, signature, expiresAt: now + 48 * 3600_000 });
      tx.set(store.doc(`beta2Accounts/${target.uid}/notifications/${id}`), {
        type: 'invite', targetId: id, read: false, createdAt: now,
      });
    });
    return c.json({ id }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/invites/{inviteId}', middleware: [member] as const, security: bearer,
    request: { params: inviteParams },
    responses: responses(invite, 'Invitation preview for the recipient only'),
  }), async c => {
    const id = c.req.valid('param').inviteId;
    const uid = c.get('actor').uid;
    const store = db();
    const result = await store.runTransaction(async tx => {
      const { row, trip } = await recipientInvite(store, tx, id, uid);
      const issuer = (await tx.get(store.doc(`beta2Accounts/${row.issuer}`))).data();
      return invite.parse({ ...row, id, tripTitle: trip.title, destination:trip.destination, startDate:trip.startDate, endDate:trip.endDate, invitedBy: issuer?.displayName ?? 'Thành viên' });
    }, { readOnly: true });
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/invites/{inviteId}/accept', middleware: [member] as const, security: bearer,
    request: { params: inviteParams },
    responses: responses(created, 'Accepted invitation and trip ID'),
  }), async c => {
    const id = c.req.valid('param').inviteId;
    const uid = c.get('actor').uid;
    const store = db();
    const tripId = await store.runTransaction(async tx => {
      const { row,trip } = await recipientInvite(store, tx, id, uid);
      if (row.state === 'accepted') return String(row.tripId);
      const active = await tx.get(store.collection(`beta2Trips/${row.tripId}/grants`).where('state', '==', 'ACTIVE').limit(20));
      const grant = store.doc(`beta2Trips/${row.tripId}/grants/${uid}`);
      if (active.size >= 19) throw new ApiError(409, 'trip-member-limit');
      const role = assignableRole.parse(row.role);
      const pointer=await pointerForMember(store,tx,row.tripId,role==='VIEWER'?undefined:trip);
      tx.set(grant, { role, state: 'ACTIVE', expiresAt: null, inviteId: id, epoch: row.epoch ?? 0 });
      recordAccess(tx, store, row.tripId, uid, uid, 'accepted', role);
      writePointer(store,tx,row.tripId,uid,pointer);
      tx.update(store.doc(`beta2Invites/${id}`), { state: 'accepted' });
      return String(row.tripId);
    });
    return c.json({ id: tripId }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/leave', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(leaveMembership) },
    responses: responses(acknowledgement, 'Leave this grant only. Preserve private records, expenses and separate chat membership.'),
  }), async c => {
    const { tripId } = c.req.valid('param');
    const input = c.req.valid('json');
    const uid = c.get('actor').uid;
    const store = db();
    await store.runTransaction(async tx => {
      const receipt = receiptRef(store, uid, input.operationId);
      const intent = { action: 'leave-trip', tripId, ...input };
      if (checkReceipt((await tx.get(receipt)).data(), intent)) return;
      if (process.env.TRIPMATE_SELF_LEAVE === 'off') throw new ApiError(404, 'unavailable');
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access) throw new ApiError(404, 'unavailable');
      if (access.role === 'OWNER') throw new ApiError(403, 'role-denied');
      if (access.grantVersion !== input.grantVersion) throw new ApiError(409, 'membership-changed');
      const grant = store.doc('beta2Trips/' + tripId + '/grants/' + uid);
      const personal=twoParty() && access.role!=='VIEWER';
      tx.update(grant, { state: 'REVOKED', revokedAt: Date.now(), epoch: FieldValue.increment(1), ...(personal&&{selfLeft:true}) });
      refreshPointers(store,tx,tripId,[uid]);
      if(personal)tx.update(store.doc('beta2Trips/'+tripId),{financeVersion:writeKey(uid,input.operationId)});
      recordAccess(tx, store, tripId, uid, uid, 'left', null);
      tx.create(receipt, { operationId: input.operationId, tripId, digest: digest(intent), status: 'confirmed' });
    });
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/transfer', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(z.object({ uid: entityId, operationId, grantVersion: grantVersion.optional(), baseRevision: z.number().int().positive() }).strict()) },
    responses: responses(operationReceipt, 'Ownership transferred to a verified active member'),
  }), async c => {
    const { tripId } = c.req.valid('param');
    const input = c.req.valid('json');
    const actor = c.get('actor').uid;
    const store = db();
    const result = await store.runTransaction(async tx => {
      const receipt = receiptRef(store, actor, input.operationId);
      const fingerprint = { action: 'transfer', tripId, ...input };
      const prior = checkReceipt((await tx.get(receipt)).data(), fingerprint);
      if (prior) return operationReceipt.parse(prior);
      const access = await resolveTripAccess(store, tx, actor, tripId);
      if (!access || access.role !== 'OWNER' || actor === input.uid) throw new ApiError(403, 'role-denied');
      if (input.baseRevision !== access.trip.revision) throw new ApiError(409, 'conflict', { currentRevision: access.trip.revision });
      const candidate = await resolveTripAccess(store, tx, input.uid, tripId);
      const member = (await tx.get(store.doc(`members/${input.uid}`))).data();
      if (!candidate || member?.enabled !== true || member.status === 'disabling') throw new ApiError(404, 'unavailable');
      if (changedMembership(input.grantVersion,candidate.grantVersion)) throw new ApiError(409, 'membership-changed');
      const root = store.doc(`beta2Trips/${tripId}`);
      const plan = (await tx.get(root.collection('plans').doc('current'))).data();
      if (!plan || plan.revision !== input.baseRevision) throw new ApiError(503, 'authority-unavailable');
      const revision = input.baseRevision + 1;
      const summary = tripSummary.parse({ ...access.trip, id: tripId, revision });
      await retireRoundOnTransfer(root,tx,actor,writeKey(actor,input.operationId),access.trip.ownerEpoch??0);
      tx.update(root, { ownerUid: input.uid, revision, ownerEpoch: (access.trip.ownerEpoch ?? 0) + 1 });
      recordAccess(tx, store, tripId, actor, input.uid, 'transferred', 'OWNER');
      tx.set(root.collection('grants').doc(actor), { role: 'EDITOR', state: 'ACTIVE', expiresAt: null });
      tx.delete(root.collection('grants').doc(input.uid));
      writePlan(root, tx, summary, plan.activities);
      refreshPointers(store,tx,tripId,[actor,input.uid],summary,plan.activities);
      const data = operationReceipt.parse({ operationId: input.operationId, revision, status: 'confirmed' });
      tx.create(receipt, { ...data, tripId, digest: digest(fingerprint) });
      return data;
    });
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/trips/{tripId}/members/{uid}', middleware: [member] as const, security: bearer,
    request: { params: tripParams.extend({ uid: entityId }), body: jsonBody(z.object({ role: assignableRole.nullable(), grantVersion: grantVersion.optional(), chatVersion: grantVersion.optional(), removeFromChat: z.boolean().optional() }).strict()) },
    responses: responses(acknowledgement, 'Role changed or grant revoked'),
  }), async c => {
    const { tripId, uid } = c.req.valid('param');
    const { role, removeFromChat, chatVersion, grantVersion: expected } = c.req.valid('json');
    const actor = c.get('actor').uid;
    const store = db();
    await store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, actor, tripId);
      if (!access || access.role !== 'OWNER' || uid === actor) throw new ApiError(403, 'role-denied');
      const ref = store.doc(`beta2Trips/${tripId}/grants/${uid}`);
      const snapshot = await tx.get(ref);
      const existing = snapshot.data();
      if (!existing) throw new ApiError(404, 'unavailable');
      if (role && existing.state !== 'ACTIVE') throw new ApiError(409, 'invite-required');
      if (role ? existing.role === role : existing.state === 'REVOKED') return;
      if (changedMembership(expected,grantSnapshot(snapshot.updateTime))) throw new ApiError(409, 'membership-changed');
      const pointer=await pointerForMember(store,tx,tripId,role && role!=='VIEWER'?access.trip:undefined);
      if (!role && removeFromChat) {
        const id = writeKey(actor, `trip-chat:${tripId}`);
        const thread = store.doc(`beta2Threads/${id}`);
        const room = await tx.get(thread);
        if (changedMembership(chatVersion, grantSnapshot(room.updateTime))) throw new ApiError(409, 'membership-changed');
        const chat = room.data();
        if (chat?.startedBy === actor && chat.tripId === tripId && chat.people.includes(uid)) {
          clearPin(tx, await tx.get(store.doc('beta2Accounts/' + uid)), id);
          tx.update(thread, { people: chat.people.filter((person: string) => person !== uid) });
          tx.delete(store.doc(`beta2Accounts/${uid}/threads/${id}`));
          tx.delete(store.doc(`beta2Accounts/${uid}/notifications/${writeKey(id, 'message')}`));
        }
      }
      if(todayIndex())writePointer(store,tx,tripId,uid,pointer);
      tx.update(ref, role ? { role } : { state: 'REVOKED', revokedAt: Date.now(), epoch: (existing.epoch ?? 0) + 1 });
      recordAccess(tx, store, tripId, actor, uid, role ? 'role-changed' : 'revoked', role);
    });
    return c.json({ ok: true as const }, 200);
  });
}
