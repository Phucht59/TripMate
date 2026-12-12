import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, operationId, operationReceipt, pageQuery, tripStop, tripSummary } from '@tripmate/api-contract';
import { memory, mutation, privateTrip, suggestion, tripCreate, tripListEntry, tripParams } from '@tripmate/api-contract/journey';
import { created, pageOf } from '@tripmate/api-contract/social';
import { digest, writeKey } from './accounts.ts';
import { catalog, verifyPlaces } from './catalog.ts';
import { readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { resolveTripAccess, tripPermissions } from './trip-access.ts';
import { initializeTrip, offsetDate, writePlan, type PlanStop, type TripSummary } from './trip-write.ts';

type Mutation = z.infer<typeof mutation>;
export function receiptRef(store: Firestore, uid: string, operationId: string) {
  return store.doc(`beta2Accounts/${uid}/operations/${operationId}`);
}

export function checkReceipt(exists: FirebaseFirestore.DocumentData | undefined, input: unknown) {
  if (!exists) return null;
  if (exists.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
  return exists;
}
function savedCheck(store: Firestore, tx: Transaction, uid: string, ids: string[]) {
  if (!ids.length) return Promise.resolve();
  verifyPlaces(ids);
  return tx.getAll(...ids.map(id => store.doc(`beta2Accounts/${uid}/saved/${id}`))).then(rows => {
    if (rows.some(row => !row.exists)) throw new ApiError(403, 'saved-place-unavailable');
  });
}

function placeStop(id: string, placeId: string): PlanStop {
  return { id, title: catalog.get(placeId)!.name, placeId, date: null, time: null, dayIndex: null };
}

export async function applyMutation(store: Firestore, uid: string, tripId: string, input: Mutation) {
  return store.runTransaction(async tx => {
    const access = await resolveTripAccess(store, tx, uid, tripId);
    if (!access) throw new ApiError(404, 'unavailable');
    if (access.role === 'VIEWER') throw new ApiError(403, 'role-denied');
    const { role, trip } = access;
    const ref = store.doc(`beta2Trips/${tripId}`);
    const receipt = receiptRef(store, uid, input.operationId);
    const prior = checkReceipt((await tx.get(receipt)).data(), { tripId, ...input });
    if (prior) return operationReceipt.parse(prior);
    const ownerOnly = input.action === 'state';
    const contribution = input.action === 'check-in' || input.action === 'suggest';
    if (ownerOnly ? !tripPermissions.manage(role) : contribution ? !tripPermissions.contribute(role) : !tripPermissions.editPlan(role)) {
      throw new ApiError(403, 'role-denied');
    }
    if (trip.revision !== input.baseRevision) throw new ApiError(409, 'conflict', { currentRevision: trip.revision });
    if (trip.state === 'CLOSED' && input.action !== 'state') throw new ApiError(403, 'trip-closed');
    const summary = tripSummary.parse({ ...trip, id: tripId });
    const plan = (await tx.get(ref.collection('plans').doc('current'))).data();
    if (!plan || plan.revision !== summary.revision) throw new ApiError(503, 'authority-unavailable');
    let activities = (plan.activities ?? []) as PlanStop[];
    const privateRef = ref.collection('private').doc(uid);
    const actor = (await tx.get(privateRef)).data();
    const actorState = privateTrip.parse({ stopNotes: actor?.stopNotes ?? {}, visited: actor?.visited ?? [] });
    if (input.action === 'save-stop') {
      if (input.fields.placeId) verifyPlaces([input.fields.placeId]);
      if (input.fields.time && !input.fields.date && input.fields.dayIndex == null) throw new ApiError(422, 'activity-day-required');
      if (input.fields.date && summary.startDate && input.fields.date < summary.startDate ||
          input.fields.date && summary.endDate && input.fields.date > summary.endDate) throw new ApiError(422, 'activity-outside-trip');
      const stop = { ...input.fields, id: input.stopId };
      activities = [...activities.filter(item => item.id !== stop.id), stop];
      if (input.privateNote) actorState.stopNotes[stop.id] = input.privateNote;
      else delete actorState.stopNotes[stop.id];
      tx.set(privateRef, { ...actorState, ownerUid: uid });
    }
    if (input.action === 'remove-stop') activities = activities.filter(stop => stop.id !== input.stopId);
    if (input.action === 'append-saved') {
      const selection = [...new Set(input.placeIds)];
      await savedCheck(store, tx, uid, selection);
      activities = [...activities, ...selection.map(placeId => placeStop(writeKey(placeId, input.operationId), placeId))];
    }
    if (input.action === 'check-in') {
      const stop = activities.find(item => item.id === input.stopId);
      if (!stop) throw new ApiError(404, 'unavailable');
      if (stop.date && !input.confirmedEarly && stop.date > new Intl.DateTimeFormat('sv-SE', { timeZone: summary.timezone }).format(new Date())) {
        throw new ApiError(422, 'activity-in-future');
      }
      const entry = store.doc(`beta2Accounts/${uid}/memories/${writeKey(tripId, stop.id)}`);
      const priorMemory = await tx.get(entry);
      if (!priorMemory.exists) tx.create(entry, { tripId, stopId: stop.id, title: stop.title, placeId: stop.placeId,
        visitedAt: Date.now(), note: '', mediaIds: [] });
      actorState.visited = [...new Set([...actorState.visited, stop.id])];
      tx.set(privateRef, { ...actorState, ownerUid: uid });
    }
    if (input.action === 'suggest') {
      verifyPlaces([input.placeId]);
      tx.create(ref.collection('suggestions').doc(writeKey(uid, input.operationId)), {
        placeId: input.placeId, title: catalog.get(input.placeId)!.name, status: 'pending', uid,
      });
    }
    if (input.action === 'accept-suggestion') {
      const suggestion = ref.collection('suggestions').doc(input.suggestionId);
      const row = (await tx.get(suggestion)).data();
      if (!row || row.status !== 'pending') throw new ApiError(404, 'unavailable');
      activities = [...activities, placeStop(writeKey(uid, input.operationId), row.placeId)];
      tx.update(suggestion, { status: 'accepted' });
    }
    if (input.action === 'state') summary.state = input.state;
    if (input.action === 'dates') {
      if ((!input.startDate && input.endDate) || (input.startDate && input.endDate && input.endDate < input.startDate)) {
        throw new ApiError(422, 'invalid-trip-dates');
      }
      if (summary.startDate !== input.startDate) {
        const oldDate = summary.startDate;
        activities = activities.map(stop => {
          const elapsed = stop.date && oldDate ? (Date.parse(stop.date) - Date.parse(oldDate)) / 86400000 + 1 : stop.dayIndex;
          return elapsed && elapsed > 0 ? { ...stop, date: offsetDate(input.startDate, elapsed - 1), dayIndex: elapsed } : stop;
        });
      }
      if (input.endDate && activities.some(stop => stop.date && stop.date > input.endDate!)) throw new ApiError(422, 'activity-outside-trip');
      summary.startDate = input.startDate;
      summary.endDate = input.endDate;
    }
    if (activities.length > 250) throw new ApiError(422, 'trip-activity-limit');
    const changesRevision = input.action !== 'check-in' && input.action !== 'suggest';
    if (changesRevision) {
      summary.revision += 1;
      tx.set(ref, { ...summary, ownerUid: access.ownerUid }, { merge: true });
      writePlan(ref, tx, summary, activities);
    }
    const data = operationReceipt.parse({ operationId: input.operationId, status: 'confirmed', revision: summary.revision });
    tx.create(receipt, { ...data, tripId, digest: digest({ tripId, ...input }) });
    return data;
  });
}

export function registerTrips({ app, db, member }: ApiScope) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips', middleware: [member] as const, security: bearer,
    request: { query: pageQuery },
    responses: responses(pageOf(tripListEntry), 'Actor trip index with stale entries redacted'),
  }), async c => {
    const uid = c.get('actor').uid;
    const store = db();
    const page = await readPage(store.collection(`beta2Accounts/${uid}/trips`), c.req.valid('query').cursor);
    const items = await Promise.all(page.rows.map(row => store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, uid, row.id);
      const retainedTrip = access?.role === 'VIEWER'
        ? (await tx.get(store.doc(`beta2Trips/${row.id}/projections/current`))).data() : null;
      if (!access || (access.role === 'VIEWER' && retainedTrip?.revision !== access.trip.revision)) {
        return { id: row.id, available: false as const };
      }
      const summary: TripSummary = tripSummary.parse({ ...(retainedTrip ? retainedTrip.trip : access.trip), id: row.id });
      return { id: row.id, available: true as const, trip: summary, role: access.role };
    }, { readOnly: true })));
    return c.json({ items, nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(tripCreate) },
    responses: responses(created, 'Created trip'),
  }), async c => {
    const uid = c.get('actor').uid;
    const input = c.req.valid('json');
    const store = db();
    const id = writeKey(uid, input.operationId);
    await store.runTransaction(async tx => {
      const receipt = receiptRef(store, uid, input.operationId);
      if (checkReceipt((await tx.get(receipt)).data(), input)) return;
      const places = [...new Set(input.savedPlaceIds)];
      await savedCheck(store, tx, uid, places);
      initializeTrip(store, tx, uid, {
        id, title: input.title, destination: input.destination, timezone: input.timezone,
        startDate: input.startDate, endDate: input.endDate, activities: places.map(placeId => placeStop(id, placeId)),
      });
      tx.create(receipt, { operationId: input.operationId, tripId: id, status: 'confirmed', revision: 1, digest: digest(input) });
    });
    return c.json({ id }, 200);
  });
  app.openapi(createRoute({
    method: 'delete', path: '/v1/trips/{tripId}', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(z.object({ operationId, baseRevision: z.number().int().positive() }).strict()) },
    responses: responses(operationReceipt, 'Trip removed from all authorization entry points'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const input = c.req.valid('json');
    const store = db();
    const result = await store.runTransaction(async tx => {
      const ref = store.doc(`beta2Trips/${tripId}`);
      const row = (await tx.get(ref)).data();
      if (!row || row.ownerUid !== uid) throw new ApiError(404, 'unavailable');
      const fingerprint = { action: 'remove-trip', tripId, ...input };
      const receipt = receiptRef(store, uid, input.operationId);
      const previous = checkReceipt((await tx.get(receipt)).data(), fingerprint);
      if (previous) return operationReceipt.parse(previous);
      if (row.state === 'DELETED') throw new ApiError(404, 'unavailable');
      if (row.revision !== input.baseRevision) throw new ApiError(409, 'conflict', { currentRevision: row.revision });
      const revision = input.baseRevision + 1;
      tx.set(ref, { ownerUid: uid, state: 'DELETED', revision, deletedAt: Date.now() });
      tx.delete(ref.collection('plans').doc('current'));
      tx.delete(ref.collection('projections').doc('current'));
      const data = operationReceipt.parse({ operationId: input.operationId, revision, status: 'confirmed' });
      tx.create(receipt, { ...data, tripId, kind: 'remove-trip', digest: digest(fingerprint) });
      return data;
    });
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/copy', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(z.object({ operationId }).strict()) },
    responses: responses(created, 'Independent trip created from a projection'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const input = c.req.valid('json');
    const store = db();
    const id = writeKey(uid, input.operationId);
    await store.runTransaction(async tx => {
      const receipt = receiptRef(store, uid, input.operationId);
      const fingerprint = { action: 'copy-trip', tripId, ...input };
      if (checkReceipt((await tx.get(receipt)).data(), fingerprint)) return;
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access) throw new ApiError(404, 'unavailable');
      const projection = (await tx.get(store.doc(`beta2Trips/${tripId}/projections/current`))).data();
      if (!projection || projection.revision !== access.trip.revision) throw new ApiError(404, 'unavailable');
      const summary = tripSummary.parse(projection.trip);
      initializeTrip(store, tx, uid, {
        id, title: summary.title, destination: summary.destination, timezone: summary.timezone,
        startDate: summary.startDate, endDate: summary.endDate,
        activities: z.array(tripStop).parse(projection.activities),
      });
      tx.create(receipt, { operationId: input.operationId, tripId: id, status: 'confirmed', revision: 1, digest: digest(fingerprint) });
    });
    return c.json({ id }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/apply', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(mutation) },
    responses: responses(operationReceipt, 'Confirmed mutation with optimistic revision check'),
  }), async c => c.json(await applyMutation(db(), c.get('actor').uid, c.req.valid('param').tripId, c.req.valid('json')), 200));

  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/private', middleware: [member] as const, security: bearer,
    request: { params: tripParams },
    responses: responses(privateTrip, 'Notes and check-ins belonging to this actor'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const store = db();
    const personal = await store.runTransaction(async tx => {
      const role = await resolveTripAccess(store, tx, uid, tripId);
      if (!role || !tripPermissions.contribute(role.role)) throw new ApiError(404, 'unavailable');
      const row = (await tx.get(store.doc(`beta2Trips/${tripId}/private/${uid}`))).data();
      return privateTrip.parse({ stopNotes: row?.stopNotes ?? {}, visited: row?.visited ?? [] });
    }, { readOnly: true });
    return c.json(personal, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/suggestions', middleware: [member] as const, security: bearer,
    request: { params: tripParams, query: pageQuery },
    responses: responses(pageOf(suggestion), 'Member suggestions'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const store = db();
    const access = await store.runTransaction(tx => resolveTripAccess(store, tx, uid, tripId), { readOnly: true });
    if (!access || !tripPermissions.contribute(access.role)) throw new ApiError(404, 'unavailable');
    const page = await readPage(store.collection(`beta2Trips/${tripId}/suggestions`), c.req.valid('query').cursor);
    return c.json({ items: page.rows.map(row => suggestion.parse({ ...row.data(), id: row.id })), nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/memories', middleware: [member] as const, security: bearer,
    request: { query: pageQuery.extend({ tripId: entityId.optional() }) },
    responses: responses(pageOf(memory), 'Private album and footprint entries'),
  }), async c => {
    const uid = c.get('actor').uid;
    const store = db();
    const { tripId, cursor } = c.req.valid('query');
    const collection = store.collection(`beta2Accounts/${uid}/memories`);
    const page = await readPage(tripId ? collection.where('tripId', '==', tripId) : collection, cursor);
    const items = await Promise.all(page.rows.map(async row => {
      const data = row.data();
      const access = await store.runTransaction(tx => resolveTripAccess(store, tx, uid, data.tripId), { readOnly: true });
      return access && tripPermissions.contribute(access.role) ? memory.parse({ ...data, id: row.id, timezone: access.trip.timezone }) : null;
    }));
    return c.json({ items: items.filter(item => item !== null), nextCursor: page.nextCursor }, 200);
  });
}
