import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, operationId, operationReceipt, pageQuery, tripSummary } from '@tripmate/api-contract';
import { assignableRole, invite, inviteInput, tripMember } from '@tripmate/api-contract/connection';
import { tripParams } from '@tripmate/api-contract/journey';
import { created, pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, writeKey } from './accounts.ts';
import { readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { blocked, resolveTripAccess } from './trip-access.ts';
import { checkReceipt, receiptRef } from './trips.ts';
import { writePlan } from './trip-write.ts';

function recordAccess(tx: Transaction, store: Firestore, tripId: string, actor: string, subject: string,
  action: 'invited' | 'accepted' | 'transferred' | 'revoked' | 'role-changed', role: string | null) {
  tx.create(store.collection(`beta2Trips/${tripId}/audit`).doc(), { actor, subject, action, role, at: Date.now() });
}

const inviteParams = z.object({ inviteId: entityId });

export async function recipientInvite(store: Firestore, tx: Transaction, inviteId: string, uid: string) {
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

export function registerInvites({ app, db, member }: ApiScope) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/members', middleware: [member] as const, security: bearer,
    request: { params: tripParams, query: pageQuery },
    responses: responses(pageOf(tripMember), 'Members with active trip grants'),
  }), async c => {
    const store = db();
    const { tripId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const role = await store.runTransaction(tx => resolveTripAccess(store, tx, uid, tripId), { readOnly: true });
    if (!role || role.role === 'VIEWER') throw new ApiError(404, 'unavailable');
    const cursor = c.req.valid('query').cursor;
    const page = await readPage(store.collection(`beta2Trips/${tripId}/grants`).where('state', '==', 'ACTIVE').limit(cursor ? 20 : 19), cursor, cursor ? 20 : 19);
    const grants = page.rows.filter(row => row.data().expiresAt == null || row.data().expiresAt.toMillis() > Date.now());
    const identities = grants.map(row => ({ uid: row.id, role: assignableRole.parse(row.data().role) }));
    const rows: { uid: string; role: z.infer<typeof tripMember>['role'] }[] = cursor ? identities : [{ uid: role.ownerUid, role: 'OWNER' }, ...identities];
    const items = await Promise.all(rows.map(async row => {
      if (await blocked(store, store, uid, row.uid)) return null;
      const account = (await store.doc(`beta2Accounts/${row.uid}`).get()).data();
      return tripMember.parse({ ...row, name: account?.displayName ?? 'Thành viên' });
    }));
    return c.json({ items: items.filter(item => item !== null), nextCursor: page.nextCursor }, 200);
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
      recordAccess(tx, store, tripId, uid, target.uid, 'invited', input.role);
      tx.create(ref, { recipient: target.uid, issuer: uid, tripId, epoch: grant?.epoch ?? 0, ownerEpoch: actor.trip.ownerEpoch ?? 0, state: 'pending', role: input.role, signature, expiresAt: now + 48 * 3600_000 });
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
      return invite.parse({ ...row, id, tripTitle: trip.title, invitedBy: issuer?.displayName ?? 'Thành viên' });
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
      const { row } = await recipientInvite(store, tx, id, uid);
      if (row.state === 'accepted') return String(row.tripId);
      const active = await tx.get(store.collection(`beta2Trips/${row.tripId}/grants`).where('state', '==', 'ACTIVE').limit(20));
      const grant = store.doc(`beta2Trips/${row.tripId}/grants/${uid}`);
      if (active.size >= 19) throw new ApiError(409, 'trip-member-limit');
      const role = assignableRole.parse(row.role);
      tx.set(grant, { role, state: 'ACTIVE', expiresAt: null, inviteId: id, epoch: row.epoch ?? 0 });
      recordAccess(tx, store, row.tripId, uid, uid, 'accepted', role);
      tx.set(store.doc(`beta2Accounts/${uid}/trips/${row.tripId}`), { id: row.tripId });
      tx.update(store.doc(`beta2Invites/${id}`), { state: 'accepted' });
      return String(row.tripId);
    });
    return c.json({ id: tripId }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/transfer', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(z.object({ uid: entityId, operationId, baseRevision: z.number().int().positive() }).strict()) },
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
      const root = store.doc(`beta2Trips/${tripId}`);
      const plan = (await tx.get(root.collection('plans').doc('current'))).data();
      if (!plan || plan.revision !== input.baseRevision) throw new ApiError(503, 'authority-unavailable');
      const revision = input.baseRevision + 1;
      const summary = tripSummary.parse({ ...access.trip, id: tripId, revision });
      tx.update(root, { ownerUid: input.uid, revision, ownerEpoch: (access.trip.ownerEpoch ?? 0) + 1 });
      recordAccess(tx, store, tripId, actor, input.uid, 'transferred', 'OWNER');
      tx.set(root.collection('grants').doc(actor), { role: 'EDITOR', state: 'ACTIVE', expiresAt: null });
      tx.delete(root.collection('grants').doc(input.uid));
      writePlan(root, tx, summary, plan.activities);
      const data = operationReceipt.parse({ operationId: input.operationId, revision, status: 'confirmed' });
      tx.create(receipt, { ...data, tripId, digest: digest(fingerprint) });
      return data;
    });
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/trips/{tripId}/members/{uid}', middleware: [member] as const, security: bearer,
    request: { params: tripParams.extend({ uid: entityId }), body: jsonBody(z.object({ role: assignableRole.nullable(), removeFromChat: z.boolean().optional() }).strict()) },
    responses: responses(acknowledgement, 'Role changed or grant revoked'),
  }), async c => {
    const { tripId, uid } = c.req.valid('param');
    const { role, removeFromChat } = c.req.valid('json');
    const actor = c.get('actor').uid;
    const store = db();
    await store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, actor, tripId);
      if (!access || access.role !== 'OWNER' || uid === actor) throw new ApiError(403, 'role-denied');
      const ref = store.doc(`beta2Trips/${tripId}/grants/${uid}`);
      const existing = (await tx.get(ref)).data();
      if (!existing) throw new ApiError(404, 'unavailable');
      if (role && existing.state !== 'ACTIVE') throw new ApiError(409, 'invite-required');
      if (role ? existing.role === role : existing.state === 'REVOKED') return;
      if (!role && removeFromChat) {
        const id = writeKey(actor, `trip-chat:${tripId}`);
        const thread = store.doc(`beta2Threads/${id}`);
        const chat = (await tx.get(thread)).data();
        if (chat?.startedBy === actor && chat.tripId === tripId && chat.people.includes(uid)) {
          tx.update(thread, { people: chat.people.filter((person: string) => person !== uid) });
          tx.delete(store.doc(`beta2Accounts/${uid}/threads/${id}`));
          tx.delete(store.doc(`beta2Accounts/${uid}/notifications/${writeKey(id, 'message')}`));
        }
      }
      tx.update(ref, role ? { role } : { state: 'REVOKED', revokedAt: Date.now(), epoch: (existing.epoch ?? 0) + 1 });
      recordAccess(tx, store, tripId, actor, uid, role ? 'role-changed' : 'revoked', role);
    });
    return c.json({ ok: true as const }, 200);
  });
}
