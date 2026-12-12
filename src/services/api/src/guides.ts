import { createRoute, z } from '@hono/zod-openapi';
import { FieldValue, type Firestore, type Query } from 'firebase-admin/firestore';
import { bearer, entityId, pageQuery } from '@tripmate/api-contract';
import { searchText } from '@tripmate/api-contract/search';
import { created, guideCard, guideCopy, guideDescription, guideDetail, guideInput, handle, pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, writeKey } from './accounts.ts';
import { catalog, verifyPlaces } from './catalog.ts';
import { enabledAuthor, readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { blocked } from './trip-access.ts';
import { initializeTrip, offsetDate } from './trip-write.ts';

const params = z.object({ guideId: entityId });
const browseSecurity = [...bearer, {}];

export function guideCriteria(value: Pick<z.infer<typeof guideDetail>, "destination" | "summary" | "tips" | "itinerary">) {
  return [
    { name: 'Có điểm đến và tóm tắt', met: value.destination.length > 0 && value.summary.length > 0 },
    { name: 'Lịch trình phân theo ngày', met: value.itinerary.length > 0 && value.itinerary.every(day => (day.stops?.length ?? day.placeIds.length) > 0) },
    { name: 'Ít nhất 3 địa điểm trong catalog', met: new Set(value.itinerary.flatMap(day => day.placeIds)).size >= 3 },
    { name: 'Có ghi chú kinh nghiệm công khai', met: value.tips.length > 0 },
  ];
}

export async function readGuide(store: Firestore, id: string, visitor?: string, version?: number) {
  const ref = store.doc(`beta2Guides/${id}`);
  const main = (await ref.get()).data();
  if (!main || main.withdrawn || (!visitor && main.visibility !== 'public')) return null;
  const author = await enabledAuthor(store, main.ownerUid, visitor);
  if (!author) return null;
  const info = version === undefined || version === main.version ? main : (await ref.collection('versions').doc(String(version)).get()).data();
  if (!info || (!visitor && info.visibility !== 'public')) return null;
  return { ownerUid: main.ownerUid as string, data: guideDetail.parse({ ...info, id, author }) };
}

export async function readGuideCard(store: Firestore, id: string, visitor?: string, owner?: string, version?: number) {
  const item = await readGuide(store, id, visitor, version);
  if (!item || (owner && item.ownerUid !== owner)) return null;
  return guideCard.parse({
    ...item.data,
    days: item.data.itinerary.length,
    placeCount: item.data.itinerary.reduce((n, day) => n + (day.stops?.length ?? day.placeIds.length), 0),
  });
}

export function registerGuides({ app, db, member, browse }: ApiScope) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/guides', middleware: [browse] as const, security: browseSecurity,
    request: { query: pageQuery.extend({ handle: handle.optional(), placeId: entityId.optional(), destination: z.string().max(100).optional(), query: z.string().max(100).optional() }) },
    responses: responses(pageOf(guideDetail), 'Personal guides or guides qualified for Explore'),
  }), async c => {
    const store = db();
    const uid = c.get('actor')?.uid;
    const input = c.req.valid('query');
    let query: Query = store.collection('beta2Guides');
    if (input.handle) {
      const person = (await store.doc(`beta2Profiles/${input.handle}`).get()).data();
      if (!person) return c.json({ items: [], nextCursor: null }, 200);
      query = query.where('ownerUid', '==', person.uid);
    } else if (!input.placeId) query = query.where('tier', '==', 'explore');
    else query = query.where('placeIds', 'array-contains', input.placeId);
    const page = await readPage(query, input.cursor);
    const found = await Promise.all(page.rows.map(async row => {
      if (input.destination) {
        const data = row.data();
        const placeMatch = (data.placeIds as string[]).some(id => catalog.get(id)?.region === input.destination);
        if (data.destination !== input.destination && !placeMatch) return null;
      }
      if (input.query && !searchText(row.data().title + ' ' + row.data().destination).includes(searchText(input.query))) return null;
      return (await readGuide(store, row.id, uid))?.data ?? null;
    }));
    return c.json({ items: found.filter(item => item !== null), nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/guides/{guideId}', middleware: [browse] as const, security: browseSecurity,
    request: { params, query: z.object({ version: z.coerce.number().int().positive().optional() }) },
    responses: responses(guideDetail, 'Versioned Living Guide'),
  }), async c => {
    const result = await readGuide(db(), c.req.valid('param').guideId, c.get('actor')?.uid, c.req.valid('query').version);
    if (!result) throw new ApiError(404, 'unavailable');
    return c.json(result.data, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/guides', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(guideInput) },
    responses: responses(created, 'Published Living Guide version'),
  }), async c => {
    const input = c.req.valid('json');
    const uid = c.get('actor').uid;
    const value = guideDescription.parse(input);
    const placeIds = [...new Set(value.itinerary.flatMap(day => day.placeIds))];
    verifyPlaces(placeIds);
    const criteria = guideCriteria(value);
    const store = db();
    const id = input.guideId ?? writeKey(uid, input.operationId);
    const ref = store.doc(`beta2Guides/${id}`);
    const intent = store.doc(`beta2Accounts/${uid}/receipts/guide-${input.operationId}`);
    await store.runTransaction(async tx => {
      const receipt = (await tx.get(intent)).data();
      if (receipt) {
        if (receipt.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
        return;
      }
      const current = (await tx.get(ref)).data();
      if (input.guideId && (!current || current.ownerUid !== uid)) throw new ApiError(404, 'unavailable');
      const version = (current?.version ?? 0) + 1;
      const next = {
        ...value, ownerUid: uid, version, criteria,
        tier: criteria.every(criterion => criterion.met) ? 'explore' : 'personal',
        cover: catalog.get(placeIds[0])?.photo ?? null, placeIds, withdrawn: false,
      };
      tx.set(ref, next);
      tx.create(ref.collection('versions').doc(String(version)), next);
      tx.create(intent, { id, digest: digest(input) });
    });
    return c.json({ id }, 200);
  });
  app.openapi(createRoute({
    method: 'delete', path: '/v1/guides/{guideId}', middleware: [member] as const, security: bearer,
    request: { params },
    responses: responses(acknowledgement, 'Guide withdrawn from every entry point'),
  }), async c => {
    const uid = c.get('actor').uid;
    const store = db();
    const ref = store.doc(`beta2Guides/${c.req.valid('param').guideId}`);
    await store.runTransaction(async tx => {
      const guide = (await tx.get(ref)).data();
      if (!guide || guide.ownerUid !== uid) throw new ApiError(404, 'unavailable');
      if (!guide.withdrawn) tx.update(ref, { withdrawn: true, withdrawnAt: Date.now() });
    });
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/copy', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(guideCopy) },
    responses: responses(created, 'Confirmed independent trip copy'),
  }), async c => {
    const input = c.req.valid('json');
    const uid = c.get('actor').uid;
    const store = db();
    const id = writeKey(uid, input.operationId);
    const intent = store.doc(`beta2Accounts/${uid}/receipts/trip-${input.operationId}`);
    const initial = (await intent.get()).data();
    if (initial) {
      if (initial.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
      return c.json({ id }, 200);
    }
    const guide = await readGuide(store, input.guideId, uid, input.version);
    if (!guide) throw new ApiError(404, 'unavailable');
    await store.runTransaction(async tx => {
      const receipt = (await tx.get(intent)).data();
      if (receipt) {
        if (receipt.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
        return;
      }
      const current = (await tx.get(store.doc(`beta2Guides/${input.guideId}`))).data();
      if (!current || current.withdrawn || await blocked(store, tx, uid, guide.ownerUid)) throw new ApiError(404, 'unavailable');
      initializeTrip(store, tx, uid, {
        id, title: guide.data.title, destination: guide.data.destination, timezone: 'Asia/Ho_Chi_Minh',
        startDate: input.startDate, endDate: offsetDate(input.startDate, guide.data.itinerary.length - 1),
        source: { guideId: guide.data.id, version: guide.data.version, title: guide.data.title, author: guide.data.author.handle },
        activities: guide.data.itinerary.flatMap(({ placeIds, stops }, index) => stops
          ? stops.map(stop => ({ ...stop, date: offsetDate(input.startDate, index), dayIndex: index + 1 }))
          : placeIds.map(placeId => ({
          title: catalog.get(placeId)?.name ?? placeId, placeId, date: offsetDate(input.startDate, index),
          time: null, dayIndex: index + 1,
        }))),
      });
      tx.create(intent, { id, digest: digest(input) });
      if (guide.ownerUid !== uid) {
        tx.set(store.doc(`beta2Accounts/${guide.ownerUid}/notifications/${writeKey(guide.data.id, 'guide-copy')}`), {
          type: 'guide', targetId: guide.data.id, count: FieldValue.increment(1), read: false, createdAt: Date.now(),
        }, { merge: true });
      }
    });
    return c.json({ id }, 200);
  });
}
