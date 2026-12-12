import { createHash, randomBytes } from 'node:crypto';
import { createRoute, z } from '@hono/zod-openapi';
import { bearer, pageQuery } from '@tripmate/api-contract';
import { account, deletionState, exportGroups, handle, profileSetup, pageOf, profile, profileView, reportInput, toggle } from '@tripmate/api-contract/social';
import { blocked, inDiscussion } from './trip-access.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { readPage } from './community.ts';

export const acknowledgement = z.object({ ok: z.literal(true) });
const profileParams = z.object({ handle });

export function writeKey(actor: string, operation: string) {
  return createHash('sha256').update(JSON.stringify([actor, operation])).digest('hex').slice(0, 32);
}

export function digest(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export function exportEntry(store: FirebaseFirestore.Firestore, uid: string, kind: 'comments' | 'reviews' | 'expenses' | 'messages',
  record: FirebaseFirestore.DocumentReference) {
  return store.doc(`beta2Accounts/${uid}/exportEntries/${writeKey(kind, record.path)}`);
}

export function registerAccounts({ app, db, member, verified, activeIdentity, browse }: ApiScope) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/account', middleware: [verified] as const, security: bearer,
    responses: responses(account, 'Signed-in account and onboarding profile'),
  }), async c => {
    const actor = c.get('actor');
    const data = (await db().doc(`beta2Accounts/${actor.uid}`).get()).data();
    return c.json({ email: actor.email ?? null, profile: data ? profile.parse(data) : null, ...(data?.automaticHandle === true && { canChooseHandle: true }) }, 200);
  });

  app.openapi(createRoute({
    method: 'post', path: '/v1/account/onboarding', middleware: [verified] as const, security: bearer,
    request: { body: jsonBody(profileSetup) },
    responses: responses(profile, 'Profile with a reserved handle'),
  }), async c => {
    const uid = c.get('actor').uid;
    const request = c.req.valid('json');
    const store = db();
    const accountRef = store.doc(`beta2Accounts/${uid}`);
    const saved = await store.runTransaction(async tx => {
      const prior = (await tx.get(accountRef)).data();
      const automatic = 'automatic' in request;
      if (automatic && prior) return profile.parse(prior);
      // Random public identity, independent of email, provider name and Firebase UID.
      const input = automatic ? { handle: 'ban-' + randomBytes(8).toString('hex'), displayName: 'Bạn đồng hành', tastes: [] } : request;
      const changing = prior && prior.handle !== input.handle;
      if (changing && prior.automaticHandle !== true) throw new ApiError(409, 'handle-is-reserved');
      if (!automatic && /^ban-[a-f0-9]{16}$/.test(input.handle) && prior?.handle !== input.handle) {
        throw new ApiError(409, 'handle-is-reserved');
      }
      const profileRef = store.doc(`beta2Profiles/${input.handle}`);
      const claim = (await tx.get(profileRef)).data();
      const memberRef = store.doc(`members/${uid}`);
      const memberData = (await tx.get(memberRef)).data();
      if (memberData && (memberData.enabled !== true || memberData.status === 'disabling' || memberData.sandboxSynthetic === true)) {
        throw new ApiError(403, 'account-unavailable');
      }
      if (claim && claim.uid !== uid) throw new ApiError(409, 'handle-already-taken');
      if (changing) {
        const old = store.doc(`beta2Profiles/${prior.handle}`);
        if ((await tx.get(old)).data()?.uid !== uid) throw new ApiError(409, 'handle-is-reserved');
        tx.delete(old);
        if (memberData?.profileId === prior.handle) tx.update(memberRef, { profileId: input.handle });
      }
      tx.set(accountRef, { ...input, automaticHandle: automatic || (!changing && prior?.automaticHandle === true) }, { merge: true });
      tx.set(profileRef, { ...input, uid }, { merge: true });
      if (!memberData) tx.create(memberRef, { enabled: true, status: 'active', profileId: input.handle });
      return input;
    });
    return c.json(saved, 200);
  });

  app.openapi(createRoute({
    method: 'get', path: '/v1/profiles/{handle}', middleware: [browse] as const, security: [...bearer, {}],
    request: { params: profileParams },
    responses: responses(profileView, 'Public travel profile'),
  }), async c => {
    const store = db();
    const row = (await store.doc(`beta2Profiles/${c.req.valid('param').handle}`).get()).data();
    const uid = c.get('actor')?.uid;
    if (!row || (row.groupId && !await inDiscussion(store, store, row.groupId, uid)) || (uid && await blocked(store, store, uid, row.uid))) throw new ApiError(404, 'unavailable');
    const owner = (await store.doc(`members/${row.uid}`).get()).data();
    if (owner?.enabled !== true || owner.status === 'disabling') throw new ApiError(404, 'unavailable');
    const following = Boolean(uid && (await store.doc(`beta2Accounts/${uid}/following/${row.uid}`).get()).exists);
    return c.json(profileView.parse({ ...row, following }), 200);
  });

  for (const action of ['follow', 'block'] as const) {
    app.openapi(createRoute({
      method: 'put', path: `/v1/profiles/{handle}/${action}`, middleware: [member] as const, security: bearer,
      request: { params: profileParams, body: jsonBody(toggle) },
      responses: responses(acknowledgement, 'Relationship updated'),
    }), async c => {
      const uid = c.get('actor').uid;
      const { enabled } = c.req.valid('json');
      const store = db();
      await store.runTransaction(async tx => {
        const target = (await tx.get(store.doc(`beta2Profiles/${c.req.valid('param').handle}`))).data();
        if (!target || target.uid === uid || (target.groupId && !await inDiscussion(store, tx, target.groupId, uid))) throw new ApiError(404, 'unavailable');
        if (action === 'follow' && await blocked(store, tx, uid, target.uid)) throw new ApiError(404, 'unavailable');
        const relation = store.doc(`beta2Accounts/${uid}/${action === 'follow' ? 'following' : 'blocks'}/${target.uid}`);
        if (!enabled) tx.delete(relation);
        else tx.set(relation, { since: Date.now() });
      });
      return c.json({ ok: true as const }, 200);
    });
  }

  app.openapi(createRoute({
    method: 'post', path: '/v1/account/reports', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(reportInput) },
    responses: responses(acknowledgement, 'Report queued for moderation'),
  }), async c => {
    const uid = c.get('actor').uid;
    const input = c.req.valid('json');
    const store = db();
    const ref = store.doc(`beta2Reports/${writeKey(uid, input.operationId)}`);
    await store.runTransaction(async tx => {
      const existing = (await tx.get(ref)).data();
      if (existing && existing.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
      if (!existing) tx.create(ref, { ...input, uid, digest: digest(input), status: 'requested', createdAt: Date.now() });
    });
    return c.json({ ok: true as const }, 200);
  });

  app.openapi(createRoute({
    method: 'get', path: '/v1/account/export', middleware: [activeIdentity] as const, security: bearer,
    request: { query: pageQuery.extend({ group: z.enum(exportGroups) }) },
    responses: responses(pageOf(z.record(z.string(), z.unknown())), 'Actor-authored data, one group per page'),
  }), async c => {
    const uid = c.get('actor').uid;
    const store = db();
    const { group, cursor } = c.req.valid('query');
    const account = store.doc(`beta2Accounts/${uid}`);
    if (group === 'profile') {
      const row = (await account.get()).data();
      return c.json({ items: row ? [{ ...profile.parse(row), email: c.get('actor').email ?? null }] : [], nextCursor: null }, 200);
    }
    if (group === 'trips') {
      const page = await readPage(store.collection('beta2Trips').where('ownerUid', '==', uid), cursor);
      const items = await Promise.all(page.rows.map(async row => ({
        id: row.id, trip: row.data(), plan: (await row.ref.collection('plans').doc('current').get()).data() ?? null,
        private: (await row.ref.collection('private').doc(uid).get()).data() ?? null,
      })));
      return c.json({ items, nextCursor: page.nextCursor }, 200);
    }
    if (group === 'comments' || group === 'reviews' || group === 'expenses' || group === 'messages') {
      const page = await readPage(account.collection('exportEntries').where('kind', '==', group), cursor);
      const refs = page.rows.map(row => store.doc(row.data().path));
      const documents = refs.length ? await store.getAll(...refs) : [];
      const items = documents.flatMap<Record<string, unknown>>(row => {
        const record = row.data();
        if (!record) return [];
        if (group === 'reviews') return row.id === uid ? [{ ...record, placeId: row.ref.parent.parent?.id }] : [];
        if (group === 'expenses') return record.ownerUid === uid ? [{
          id: row.id, originalAmount: record.originalAmount, currency: record.currency,
          category: record.category, note: record.note, visibility: record.visibility, createdAt: record.createdAt,
        }] : [];
        return record.uid === uid ? [{ text: record.text ?? record.body, createdAt: record.createdAt, id: row.id }] : [];
      });
      return c.json({ items, nextCursor: page.nextCursor }, 200);
    }
    const query = group === 'posts' ? store.collection('beta2Posts').where('uid', '==', uid)
      : group === 'guides' ? store.collection('beta2Guides').where('ownerUid', '==', uid) : account.collection(group);
    const page = await readPage(query, cursor);
    return c.json({ items: page.rows.map(row => ({ ...row.data(), id: row.id })), nextCursor: page.nextCursor }, 200);
  });

  app.openapi(createRoute({
    method: 'post', path: '/v1/account/deletion-status',
    request: { body: jsonBody(z.object({ receiptId: z.uuid() }).strict()) },
    responses: responses(deletionState, 'Deletion status for the opaque receipt issued after OTP verification'),
  }), async c => {
    const { receiptId } = c.req.valid('json');
    const record = (await db().doc(`beta2DeletionStatus/${receiptId}`).get()).data();
    if (!record) throw new ApiError(404, 'unavailable');
    return c.json(deletionState.parse({ status: record.status }), 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/account/deletion', middleware: [activeIdentity] as const, security: bearer,
    responses: responses(deletionState, 'Current account deletion request state'),
  }), async c => {
    const row = (await db().doc(`accountDeletionRequests/${c.get('actor').uid}`).get()).data();
    return c.json(deletionState.parse({ status: row?.status ?? 'none' }), 200);
  });
}
