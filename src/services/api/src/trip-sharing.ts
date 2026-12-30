import {knownPlaces} from './world.ts';
import { isDeepStrictEqual } from 'node:util';
import { createRoute, z } from '@hono/zod-openapi';
import { FieldValue, type Firestore, type Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, maxTripDays } from '@tripmate/api-contract';
import { guideSelection, guidePreview, guidePublish, memory, memoryEdit, memoryPin, tripParams } from '@tripmate/api-contract/journey';
import { created, guideCover, publishedGuide } from '@tripmate/api-contract/social';
import { digest, writeKey } from './accounts.ts';
import { catalog } from './catalog.ts';
import { guideCriteria, guideHistory } from './guides.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { matchesAsset, readObject } from './media.ts';
import { photoKey } from './group-album.ts';
import { groupAlbum, resolveTripAccess, tripPermissions } from './trip-access.ts';
import { type PlanStop } from './trip-write.ts';
import { checkReceipt, receiptRef } from './trips.ts';

export function guideBand(total?:number){
  const bands = [0, 500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000, 20_000_000, 50_000_000, 100_000_000, 500_000_000, 1_000_000_000];
  const upper = total!==undefined && Number.isSafeInteger(total) && total > 0 ? bands.findIndex(max => max >= total) : -1;
  const costRange = upper > 0 ? { currency: 'VND' as const, min: bands[upper - 1], max: bands[upper] } : undefined;
  return costRange;
}

async function allowlist(store: Firestore, tx: Transaction, uid: string, tripId: string, detailed = false, includeCost = false, selection?: string) {
  const access = await resolveTripAccess(store, tx, uid, tripId);
  if (!access || access.role !== 'OWNER') throw new ApiError(404, 'unavailable');
  const { trip } = access;
  const plan = (await tx.get(store.doc(`beta2Trips/${tripId}/plans/current`))).data();
  if (!plan || plan.revision !== trip.revision) throw new ApiError(503, 'authority-unavailable');
  const rows = plan.activities as PlanStop[];
  await knownPlaces(store,rows.flatMap(r=>r.placeId?[r.placeId]:[]));
  const stops = rows.filter((_,i) => !selection || selection[i] === '1');
  const days = new Map<string, string[]>();
  for (const item of stops) {
    if (!item.placeId || !catalog.has(item.placeId) || (!item.date && !item.dayIndex)) continue;
    const day = item.date ?? String(item.dayIndex).padStart(4, '0');
    days.set(day, [...new Set([...(days.get(day) ?? []), item.placeId])]);
  }
  const legacy = [...days.entries()].sort(([first], [second]) => first.localeCompare(second))
    .map(([, placeIds], index) => ({ label: `Ngày ${index + 1}`, placeIds }));
  const start = trip.startDate ?? stops.flatMap(x => x.date ? [x.date] : []).sort()[0];
  const ordinal = (value: string) => 1 + (Date.parse(value) - Date.parse(start)) / 86400000;
  const buckets = new Map<number, PlanStop[]>();
  let unscheduled = 0;
  for (const stop of stops) {
    const n = stop.date && start ? ordinal(stop.date) : stop.dayIndex;
    if (!n || n < 1) { unscheduled++; continue; }
    buckets.set(n, [...(buckets.get(n) ?? []), stop]);
  }
  const span = Math.max(0, ...buckets.keys(), start && trip.endDate ? ordinal(trip.endDate) : 0);
  if (detailed && span > maxTripDays) throw new ApiError(422, 'guide-itinerary-required');
  const itinerary = detailed ? Array.from({ length: buckets.size ? span : 0 }, (_, index) => {
    const items = (buckets.get(index + 1) ?? []).sort((a,b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
    return { label: 'Ngày ' + (index + 1), placeIds: [...new Set(items.flatMap(x => x.placeId ? [x.placeId] : []))],
      stops: items.map(({ title, placeId, time }) => ({ title, placeId, time })) };
  }) : legacy;
  const total = includeCost ? (await tx.get(store.doc(`beta2Trips/${tripId}/financial/current`))).data()?.actual?.VND : undefined;
  const costRange=guideBand(total);
  return guidePreview.parse({
    title: trip.title, destination: trip.destination, revision: trip.revision, itinerary,
    cover: guideCover(itinerary.flatMap(day => day.placeIds), catalog),
    ...(detailed && { unscheduled, timezone: trip.timezone }),
    ...(costRange && { costRange }),
  });
}

const memoryParams = z.object({ memoryId: entityId });

async function readMemory(store: Firestore, tx: Transaction, uid: string, id: string) {
  const row = (await tx.get(store.doc(`beta2Accounts/${uid}/memories/${id}`))).data();
  const role = row && await resolveTripAccess(store, tx, uid, row.tripId);
  if (!row || !role || !tripPermissions.contribute(role.role)) throw new ApiError(404, 'unavailable');
  return memory.parse({ ...row, id, timezone: role.trip.timezone,
    canDetach: process.env.TRIPMATE_ALBUM_DETACH !== 'off' && row.mediaIds?.length ? true : undefined });
}

export function registerTripSharing({ app, db, member }: ApiScope) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/share/preview', middleware: [member] as const, security: bearer,
    request: { params: tripParams, query: z.object({ schedule: z.literal("1").optional(),
      cost: z.literal("1").optional(), selection: guideSelection.optional(), revision: z.string().regex(/^[1-9]\d*$/).optional() }) },
    responses: responses(guidePreview, 'Allowlisted server preview of a trip'),
  }), async c => {
    const store = db();
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const preview = await store.runTransaction(async tx => {
      const query = c.req.valid('query');
      const allowed = await allowlist(store, tx, uid, tripId, query.schedule === '1', query.cost === '1', query.selection);
      if (query.selection && Number(query.revision) !== allowed.revision)
        throw new ApiError(409,'conflict',{currentRevision:allowed.revision});
      const published = (await tx.get(store.doc(`beta2Guides/${writeKey(uid, tripId)}`))).data();
      return guidePreview.parse({ ...allowed, travelMonth: published?.withdrawn ? undefined : published?.travelMonth });
    }, { readOnly: true });
    return c.json(preview, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/share/guide', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(guidePublish) },
    responses: responses(created, 'Published allowlisted guide'),
  }), async c => {
    const { tripId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const input = c.req.valid('json');
    const id = writeKey(uid, tripId);
    const store = db();
    await store.runTransaction(async tx => {
      const preview = await allowlist(store, tx, uid, tripId, input.includeSchedule, !!input.confirmCost, input.selection);
      const receipt = receiptRef(store, uid, input.operationId);
      const key = { type: 'trip-guide', tripId, ...input };
      if (checkReceipt((await tx.get(receipt)).data(), key)) return;
      if (input.baseRevision !== preview.revision || !isDeepStrictEqual(input.confirmCost, preview.costRange) ||
        (input.confirmTimezone && input.confirmTimezone !== preview.timezone)) throw new ApiError(409, 'conflict', { currentRevision: preview.revision });
      const description = publishedGuide.safeParse({
        title: preview.title, destination: preview.destination, itinerary: preview.itinerary,
        summary: input.summary, tips: input.tips, visibility: input.visibility, ...(input.travelMonth && { travelMonth: input.travelMonth }),
      });
      if (!description.success) throw new ApiError(422, 'guide-itinerary-required');
      const data = description.data;
      const criteria = guideCriteria(data);
      const root = store.doc(`beta2Guides/${id}`);
      const prior = (await tx.get(root)).data();
      const version = (prior?.version ?? 0) + 1;
      const release = {
        ...data, ...guideHistory(prior), version, publishedAt: Date.now(), ownerUid: uid, cover: preview.cover, criteria,
        withdrawn: false, placeIds: [...new Set(data.itinerary.flatMap(day => day.placeIds))],
        tier: criteria.every(item => item.met) ? 'explore' : 'personal',
        ...(preview.costRange && { costRange: preview.costRange }),
        ...(input.confirmTimezone && {timezone:input.confirmTimezone}),
      };
      // A lost response followed by reload or a second tab can mint a new
      // operation ID. Compare the complete authorized release, ignoring only
      // publication metadata. Record each receipt even when reusing a version.
      if (!prior || !isDeepStrictEqual(prior, { ...release, version: prior.version, publishedAt: prior.publishedAt })) {
        tx.set(root, release);
        tx.create(root.collection('versions').doc(String(version)), release);
      }
      tx.create(receipt, { id, operationId: input.operationId, tripId, status: 'confirmed', digest: digest(key) });
    });
    return c.json({ id }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/memories/{memoryId}', middleware: [member] as const, security: bearer,
    request: { params: memoryParams },
    responses: responses(memory, 'Current private entry for resolving a concurrent edit'),
  }), async c => {
    const store = db();
    const uid = c.get('actor').uid;
    const { memoryId } = c.req.valid('param');
    const current = await store.runTransaction(tx => readMemory(store, tx, uid, memoryId), { readOnly: true });
    return c.json(current, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/memories/{memoryId}/pin', middleware: [member] as const, security: bearer,
    request: { params: memoryParams, body: jsonBody(memoryPin) },
    responses: responses(memory, 'Set or remove a coordinate on my private album entry'),
  }), async c => {
    const {memoryId}=c.req.valid('param');
    const {privatePin,baseRevision}=c.req.valid('json');
    const uid=c.get('actor').uid,store=db();
    const result=await store.runTransaction(async tx=>{
      // Recheck both the user-owned memory and the trip grant, even for retries.
      const row=await readMemory(store,tx,uid,memoryId);
      if(isDeepStrictEqual(row.privatePin??null,privatePin))return row;
      if(row.revision!==baseRevision)throw new ApiError(409,'conflict',{currentRevision:row.revision});
      const revision=row.revision+1;
      tx.update(store.collection('beta2Accounts').doc(uid).collection('memories').doc(memoryId),
        {revision,privatePin:privatePin??FieldValue.delete()});
      return {...row,revision,privatePin:privatePin??undefined};
    });
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/memories/{memoryId}', middleware: [member] as const, security: bearer,
    request: { params: memoryParams, body: jsonBody(memoryEdit) },
    responses: responses(memory, 'Saved private album entry'),
  }), async c => {
    const { memoryId } = c.req.valid('param');
    const input = c.req.valid('json');
    const uid = c.get('actor').uid;
    const store = db();
    const ref = store.doc(`beta2Accounts/${uid}/memories/${memoryId}`);
    // A lost PUT response may be replayed. An old editor must never
    // replace a newer note or silently remove photos added by another tab.
    const check = (row: z.infer<typeof memory>) => {
      if (row.note === input.note && row.mediaIds.length === input.mediaIds.length &&
          row.mediaIds.every((id, i) => id === input.mediaIds[i])) return true;
      if ((input.baseRevision ?? 1) !== row.revision) {
        throw new ApiError(409, 'conflict', { currentRevision: row.revision });
      }
      if (input.detach) {
        if (process.env.TRIPMATE_ALBUM_DETACH === 'off') throw new ApiError(409, 'conflict', { currentRevision: row.revision });
        const removed = row.mediaIds.filter(id => !input.mediaIds.includes(id));
        if (!input.baseRevision || !isDeepStrictEqual([...input.detach].sort(), removed.sort())) throw new ApiError(422, 'media-format');
      }
      return false;
    };
    if (new Set(input.mediaIds).size !== input.mediaIds.length) throw new ApiError(422, 'media-format');
    const verified = new Map<string, {bytes: number; sha256: string}>();
    if (input.mediaIds.length) {
      const initial = await store.runTransaction(tx => readMemory(store, tx, uid, memoryId), {readOnly:true});
      if (check(initial)) return c.json(initial, 200);
      const added = input.mediaIds.filter(id => !initial.mediaIds.includes(id));
      const photos = added.length ? await store.getAll(...added.map(id => store.doc(`beta2Media/${id}`))) : [];
      await Promise.all(photos.map(async photo => {
        const row = photo.data();
        if (!row || row.retiring || row.removedAt || row.uid !== uid || row.scope !== 'trip' || row.targetId !== initial.tripId ||
          (row.memoryId && row.memoryId !== memoryId)) throw new ApiError(422, 'media-unavailable');
        const identity = { bytes: row.bytes, sha256: row.sha256 };
        if (!matchesAsset(await readObject(photo.id), identity)) throw new ApiError(422, 'media-format');
        verified.set(photo.id, identity);
      }));
    }
    const result = await store.runTransaction(async tx => {
      const row = await readMemory(store, tx, uid, memoryId);
      if (check(row)) return row;
      const refs = [...input.mediaIds, ...input.detach ?? []].map(id => store.doc('beta2Media/' + id));
      const assets = refs.length ? await tx.getAll(...refs) : [];
      const photos = assets.slice(0, input.mediaIds.length);
      if(groupAlbum()){
        const duplicates=new Set(photos.filter(photo=>!verified.has(photo.id)).map(photo=>photo.data()?.sha256));
        for(const photo of photos){
          const added=verified.get(photo.id);
          if(!added)continue;
          if(duplicates.has(added.sha256))throw new ApiError(422,'duplicate-memory-photo');
          duplicates.add(added.sha256);
        }
      }
      // Prevent reattachment by an older client from reviving consent.
      const retired=row.mediaIds.filter(id=>!input.mediaIds.includes(id));
      if(retired.length && (groupAlbum() || process.env.GCLOUD_PROJECT==='demo-tripmate-foundation')){
        const grants=await tx.getAll(...retired.map(id=>store.doc('beta2Trips/'+row.tripId+'/albumGrants/'+photoKey(uid,memoryId,id))));
        for(const grant of grants)if(grant.data()?.shared)tx.set(grant.ref,{shared:false,version:digest([grant.id,row.revision,'removed'])});
      }
      // A detached object cannot be attached again, even between committing
      // the album and the client's retryable storage cleanup.
      for (const removed of assets.slice(input.mediaIds.length)) {
        const file = removed.data();
        if (!file) continue;
        if (file.uid !== uid || file.memoryId !== memoryId || file.targetId !== row.tripId || file.scope !== 'trip' || file.postId || file.storyId)
          throw new ApiError(409, 'media-slot-in-use');
        tx.update(removed.ref, { memoryId: FieldValue.delete(), retiring: true, retiredAt: Date.now() });
      }
      for (const photo of photos) {
        const file = photo.data();
        const identity = verified.get(photo.id);
        if (!file || file.uid !== uid || file.scope !== 'trip' || file.targetId !== row.tripId ||
          file.retiring || file.removedAt || (file.memoryId && file.memoryId !== memoryId) ||
          (identity ? (file.bytes !== identity.bytes || file.sha256 !== identity.sha256) : file.memoryId !== memoryId)) {
          throw new ApiError(409, 'media-slot-in-use');
        }
        if (!file.memoryId) tx.update(photo.ref, { memoryId });
      }
      const update = { revision: row.revision + 1, note: input.note, mediaIds: input.mediaIds };
      tx.update(ref, update);
      return { ...row, ...update };
    });
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/memories/{memoryId}/media/{mediaId}', middleware: [member] as const, security: bearer,
    request: { params: memoryParams.extend({ mediaId: entityId }) },
    responses: { 200: { description: 'Private memory WebP', content: { 'image/webp': { schema: z.string().openapi({ format: 'binary' }) } } } },
  }), async c => {
    const { memoryId, mediaId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store = db();
    const authorize = () => store.runTransaction(async tx => {
      const [record, asset] = await tx.getAll(store.doc(`beta2Accounts/${uid}/memories/${memoryId}`), store.doc(`beta2Media/${mediaId}`));
      const row = record.data();
      const file = asset.data();
      if (!row?.mediaIds.includes(mediaId) || !file || file.uid !== uid || file.memoryId !== memoryId ||
        file.retiring || file.removedAt || file.scope !== 'trip' || file.targetId !== row.tripId) throw new ApiError(404, 'unavailable');
      const access = await resolveTripAccess(store, tx, uid, row.tripId);
      if (!access || !tripPermissions.contribute(access.role)) throw new ApiError(404, 'unavailable');
      return { bytes: file.bytes, sha256: file.sha256 };
    }, { readOnly: true });
    // Nothing is streamed to the client until the attachment and live grant have
    // been checked again. Membership can change during an object-store download.
    const media = await authorize();
    const bytes = await readObject(mediaId);
    if (!matchesAsset(bytes, media)) throw new ApiError(422, 'media-format');
    const current = await authorize();
    if (current.bytes !== media.bytes || current.sha256 !== media.sha256) throw new ApiError(404, 'unavailable');
    return c.body(bytes, 200, { 'content-type': 'image/webp' });
  });
}
