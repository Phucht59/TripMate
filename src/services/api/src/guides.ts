import {expiredGuideRights} from './guide-rights.ts';
import {afterPlan} from './disc/feedback.ts';
import {enabled as discEnabled,schedule} from './disc/outbox.ts';
import {screen,searchPage} from './disc/feed.ts';
import type { PageReader } from './page-reader.ts';
import { listReader } from './list-reader.ts';
import { createRoute, z } from '@hono/zod-openapi';
import { FieldValue, type Firestore, type Query } from 'firebase-admin/firestore';
import { bearer, entityId, pageSize, pageQuery } from '@tripmate/api-contract';
import { matchesSearch,tripIntent,guideMeetsIntent,searchText } from '@tripmate/api-contract/search';
import { assessGuide, guideCover, created, guideCard, guideCopy, guideCopyStatus, copyPreview, guideStops, selectGuideStops, publishedGuide, guideDetail, guideShelf, shelfRepresentation, guideInput, handle, pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, writeKey } from './accounts.ts';
import {ensurePlaces,knownPlaces} from './world.ts';
import { catalog } from './catalog.ts';
import {guideZone} from './guide-timezone.ts';
import { enabledAuthor, enabledAuthors, readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { guideRemix, resolveTripAccess } from './trip-access.ts';
import { guideReceiptInput } from '@tripmate/api-contract/social';
import { initializeTrip, offsetDate } from './trip-write.ts';

const params = z.object({ guideId: entityId });
const browseSecurity = [...bearer, {}];

export function guideCriteria(value: Pick<z.infer<typeof guideDetail>, "destination" | "summary" | "tips" | "itinerary">) {
  return assessGuide(value, catalog).criteria;
}

// Versioned links are permanent references. Publishing another edition
// after withdrawal must never restore the earlier cards, costs or bylines.
export function guideHistory(prior?: FirebaseFirestore.DocumentData) {
  if (prior && prior.moderationUntil>Date.now())throw new ApiError(409,'guide-restricted');
  if (prior?.withdrawn && process.env.TRIPMATE_GUIDE_REPUBLICATION === 'off')
    throw new ApiError(409, 'guide-withdrawn');
  const cutoff = prior?.withdrawn ? prior.version : prior?.withdrawnThrough;
  if (cutoff === undefined && !prior?.withdrawn) return {};
  if (!Number.isSafeInteger(cutoff) || cutoff < 1 || cutoff > prior?.version)
    throw new ApiError(503, 'authority-unavailable');
  return { withdrawnThrough: cutoff };
}

export async function readGuide(store: Firestore, id: string, visitor?: string, version?: number, reader?: PageReader) {
  const ref = store.doc(`beta2Guides/${id}`);
  const main = (await (reader ? reader.get(ref) : ref.get())).data();
  if (!main || expiredGuideRights(main) || main.withdrawn || main.moderationUntil>Date.now() || (!visitor && main.visibility !== 'public')) return null;
  const requested = version ?? main.version;
  if (requested > main.version || (main.withdrawnThrough !== undefined &&
      (!Number.isSafeInteger(main.withdrawnThrough) || requested <= main.withdrawnThrough))) return null;
  const author = await enabledAuthor(store, main.ownerUid, visitor, reader);
  if (!author) return null;
  const history = version !== undefined && version !== main.version ? ref.collection('versions').doc(String(version)) : null;
  const info = history ? (await (reader ? reader.get(history) : history.get())).data() : main;
  if (!info || expiredGuideRights(info) || info.withdrawn || info.version !== requested || info.ownerUid !== main.ownerUid || (!visitor && info.visibility !== 'public')) return null;
  return { republished: main.withdrawnThrough !== undefined, ownerUid: main.ownerUid as string, data: guideDetail.parse({ ...info, distribute:visitor===main.ownerUid?info.distribute:undefined, id, author }) };
}

export async function readGuideCard(store: Firestore, id: string, visitor?: string, owner?: string, version?: number, reader?: PageReader) {
  const item = await readGuide(store, id, visitor, version, reader);
  if (!item || (owner && item.ownerUid !== owner)) return null;
  return guideCard.parse({
    ...item.data,
    days: item.data.itinerary.length,
    placeCount: item.data.itinerary.reduce((n, day) => n + (day.stops?.length ?? day.placeIds.length), 0),
  });
}

// A member can read a trip header via Firestore even when a source guide
// is no longer visible. Keep new pointers server-side, including after rollback.
export async function copySource(store:Firestore,reader:PageReader,id:string,trip:FirebaseFirestore.DocumentData){
  if(!trip.linkedGuide)return trip.source;
  return (await reader.get(store.doc('beta2Trips/'+id+'/copySource/current'))).data();
}

export function registerGuides({ app, db, member, browse }: ApiScope) {
  app.openapi(createRoute({
    method: 'put', path: '/v1/account/featured-guide', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(z.object({ guideId: entityId.nullable() }).strict()) },
    responses: responses(acknowledgement, 'Replace the public guide featured on your profile'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { guideId } = c.req.valid('json');
    const store = db();
    await store.runTransaction(async tx => {
      if (guideId) {
        const row = (await tx.get(store.doc(`beta2Guides/${guideId}`))).data();
        if (!row || row.ownerUid !== uid || row.withdrawn || row.moderationUntil>Date.now() || row.visibility !== 'public') {
          throw new ApiError(404, 'unavailable');
        }
      }
      tx.update(store.doc(`beta2Accounts/${uid}`), { featuredGuideId: guideId });
    });
    return c.json({ ok:true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/profiles/{handle}/featured-guide', middleware: [browse] as const, security: browseSecurity,
    request: { params:z.object({ handle }) },
    responses: responses(z.object({ guide:guideDetail.nullable() }), 'Currently public itinerary selected by the author'),
  }), async c => {
    const store = db();
    const visitor = c.get('actor')?.uid;
    const person = (await store.doc(`beta2Profiles/${c.req.valid('param').handle}`).get()).data();
    if (!person || person.groupId || person.moderationUntil>Date.now()) return c.json({guide:null}, 200);
    const id = (await store.doc(`beta2Accounts/${person.uid}`).get()).data()?.featuredGuideId;
    const result = id ? await readGuide(store, id, visitor) : null;
    const guide = result && result.ownerUid === person.uid && result.data.visibility === 'public' ? result.data : null;
    return c.json({guide}, 200);
  });

  const directory = responses(pageOf(guideDetail), 'Guides or the first four visible Community teasers on the requested page.');
  app.openapi(createRoute({
    method: 'get', path: '/v1/guides', middleware: [browse] as const, security: browseSecurity,
    request: { query: pageQuery.extend({ handle: handle.optional(), placeId: entityId.optional(), discovery:z.literal('1').optional(), destination: z.string().max(100).optional(), query: z.string().max(100).optional() }) },
    responses: { ...directory, 200: { ...directory[200], content: {
      ...directory[200].content, [shelfRepresentation]: { schema: guideShelf },
    } } },
  }), async c => {
    const store = db();
    const uid = c.get('actor')?.uid;
    const input = c.req.valid('query');
    let query: Query = store.collection('beta2Guides');
    if (input.handle) {
      const person = (await store.doc(`beta2Profiles/${input.handle}`).get()).data();
      if (!person || person.moderationUntil>Date.now()) return c.json({ items: [], nextCursor: null }, 200);
      query = query.where('ownerUid', '==', person.uid);
    } else if (!input.placeId) query = query.where('tier', '==', 'explore');
    else query = query.where('placeIds', 'array-contains', input.placeId);
    c.header('Vary', 'Origin, Accept');
    const preview = c.req.header('accept') === shelfRepresentation;
    const intent=input.query?tripIntent(input.query,[...catalog.values()].map(place=>place.destination)):undefined;
    const boundary=input.discovery && discEnabled()?await searchPage(uid,'guide',input):undefined;
    // A single snapshot covers the page, attribution and both block directions.
    // Only detail and versioned cards need a separate guide lookup.
    const result = await store.runTransaction(async tx => {
      const eligible = (row: FirebaseFirestore.QueryDocumentSnapshot) => {
        const data = row.data();
        if (expiredGuideRights(data) || data.withdrawn || data.moderationUntil>Date.now() || (input.discovery && (data.visibility!=='public' || data.tier!=='explore' || data.distribute===false)) || (!uid && data.visibility !== 'public')) return false;
        const { destination, query: term } = input;
        if(input.placeId && !data.itinerary?.some((day:{placeIds:string[]})=>day.placeIds.includes(input.placeId!)))return false;
        if (!destination && !term) return true;
        const ids: string[] = Array.isArray(data.placeIds) ? data.placeIds : [];
        const tagged = ids.map(id => catalog.get(id));
        if (destination && data.destination !== destination &&
            !tagged.some(place => place?.region === destination || place?.destination === destination)) return false;
        // A guide title can itself name several cities or mention rain.
        // Match a complete title before inferring a trip, never before the
        // explicit filters, and still screen the current revision below.
        if(term && intent?.max===undefined && searchText(term)===searchText(data.title))return true;
        if(intent && (intent.days!==undefined || intent.max!==undefined || intent.near || intent.rain || intent.locations.length>1)){
          return guideMeetsIntent(intent,{destination:data.destination,itinerary:data.itinerary??[],title:data.title,summary:data.summary,tips:data.tips,costRange:data.costRange});
        }
        return !term || matchesSearch(term, data.title, data.destination, data.title + ' ' + data.destination,data.summary,data.tips) ||
          data.itinerary?.some((day:{label:string;stops?:{title:string}[]})=>
            matchesSearch(term,day.label) || day.stops?.some(stop=>matchesSearch(term,stop.title))) ||
          tagged.some(place => place && matchesSearch(term, place.name, place.destination, place.name + ' ' + place.destination, ...place.aliases ?? []));
      };
      // Keep a single authorization snapshot across batches. Short pages
      // containing hidden guides must produce the same teasers as Explore.
      const seen = new Map<string, Awaited<ReturnType<typeof enabledAuthor>>>();
      const items: z.infer<typeof guideDetail>[] = [];
      let cursor = boundary?boundary.after:input.cursor;
      let nextCursor: string | null = null;
      for (let scanned = 0; scanned < pageSize;) {
        const limit = preview ? Math.min(scanned ? 8 : 4, pageSize - scanned) : pageSize;
        const page = await readPage(query, cursor, limit, tx);
        const candidates = page.rows.filter(eligible);
        if(boundary){
          const screened=await screen(store,tx,uid,'guide',candidates);
          for(const entry of screened){
            if(entry?.kind==='guide')items.push(entry.value);
            if(preview && items.length===4)break;
          }
        }else{
          const ids = [...new Set<string>(candidates.map(doc => doc.data().ownerUid))].filter(id => !seen.has(id));
          const authors = await enabledAuthors(store, ids, uid, listReader(store,tx));
          ids.forEach((id, index) => seen.set(id, authors[index]));
          for (const doc of candidates) {
            const author = seen.get(doc.data().ownerUid);
            if (author) items.push(guideDetail.parse({ ...doc.data(), distribute:uid===doc.get("ownerUid")?doc.get("distribute"):undefined, id: doc.id, author }));
            if (preview && items.length === 4) break;
          }
        }
        nextCursor = page.nextCursor;
        if (!preview || items.length === 4 || !nextCursor) break;
        cursor = nextCursor;
        scanned += limit;
      }
      return { items, nextCursor };
    }, { readOnly: true });
    if(boundary)result.nextCursor=await boundary.next(result.nextCursor);
    if (preview) {
      const items = result.items.map(({ id, title, cover, itinerary, author }) =>
        ({ id, title, cover, days: itinerary.length, handle: author.handle }));
      return c.json({ items }, 200, { 'content-type': shelfRepresentation });
    }
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/guides/{guideId}', middleware: [browse] as const, security: browseSecurity,
    request: { params, query: z.object({ version: z.coerce.number().int().positive().optional(), preview:z.literal('1').optional() }) },
    responses: responses(copyPreview, 'Versioned Living Guide'),
  }), async c => {
    const result = await readGuide(db(), c.req.valid('param').guideId, c.get('actor')?.uid, c.req.valid('query').version);
    if (!result) throw new ApiError(404, 'unavailable');
    if(guideRemix() && c.get('actor') && c.req.valid('query').preview){
      const ids=new Set(result.data.itinerary.flatMap(day=>day.placeIds));
      await knownPlaces(db(),[...ids]);
      const facts=[...ids].flatMap(id=>{
        const place=catalog.get(id);
        if(!place)return [];
        const {name,coordinates,hours,admission,checkedAt,visitorSource}=place;
        return [{id,name,located:!!coordinates,hours,admission,checkedAt,visitorSource}];
      });
      return c.json({...result.data,facts},200);
    }
    return c.json(result.data, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/guides/status', middleware: [member] as const, security: bearer,
    request: {body:jsonBody(guideReceiptInput)},
    responses: responses(created.nullable(),'Check the current member’s exact guide publication receipt'),
  }), async c=>{
    const input=c.req.valid('json');
    const uid=c.get('actor').uid;
    const receipt=(await db().doc(`beta2Accounts/${uid}/receipts/guide-${input.operationId}`).get()).data();
    c.header('Cache-Control','private, no-store');
    if(!receipt)return c.json(null,200);
    if(receipt.digest!==digest(input))throw new ApiError(409,'changed-intent');
    return c.json({id:receipt.id},200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/guides', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(guideInput) },
    responses: responses(created, 'Published Living Guide version'),
  }), async c => {
    const input = c.req.valid('json');
    const uid = c.get('actor').uid;
    const value = publishedGuide.parse(input);
    const placeIds = [...new Set(value.itinerary.flatMap(day => day.placeIds))];
    const placeRows=await ensurePlaces(db(),placeIds);
    const timezone=guideZone(placeRows.get(placeIds[0]));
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
      if(input.expectedVersion!==undefined && (current?.withdrawn || input.expectedVersion!==current?.version))
        throw new ApiError(409,'guide-changed',{currentRevision:current?.version});
      const version = (current?.version ?? 0) + 1;
      const next = {
        ...(timezone && {timezone}),
        ...value, ...(input.distribute===undefined && current?.distribute===false && {distribute:false}),
        ...guideHistory(current), ownerUid: uid, version, criteria, publishedAt: Date.now(),
        tier: criteria.every(criterion => criterion.met) ? 'explore' : 'personal',
        cover: guideCover(placeIds, catalog), placeIds, withdrawn: false,
      };
      tx.set(ref, next);
      schedule(store,tx,'guide',ref.id,next);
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
      schedule(store,tx,'guide',ref.id);
      if (!guide.withdrawn) tx.update(ref, { withdrawn: true, withdrawnThrough: guide.version, withdrawnAt: Date.now() });
    });
    return c.json({ ok: true as const }, 200);
  });
  // A lost response may outlive the source guide. Resolve only the caller's
  // own receipt and live trip, without reading the author's content or writing.
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/copy/status', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(guideCopyStatus) },
    responses: responses(created.nullable(), 'Owned trip for this exact copy request, if confirmed'),
  }), async c => {
    const input = c.req.valid('json');
    const uid = c.get('actor').uid;
    const store = db();
    const id = writeKey(uid, input.operationId);
    const result = await store.runTransaction(async tx => {
      const receipt = (await tx.get(store.doc(`beta2Accounts/${uid}/receipts/trip-${input.operationId}`))).data();
      if (receipt?.id !== id || (input.remix ? receipt.lookup : receipt.digest) !== digest(input)) return null;
      const access = await resolveTripAccess(store, tx, uid, id);
      if(access?.role!=='OWNER')return null;
      const source=await copySource(store,tx,id,access.trip);
      return source?.guideId===input.guideId && source.version===input.version ? {id} : null;
    }, { readOnly:true });
    return c.json(result, 200);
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
    const createdCopy=await store.runTransaction(async tx => {
      const receipt = (await tx.get(intent)).data();
      if (receipt) {
        if (receipt.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
        return;
      }
      // Author status, blocks, withdrawal and the pinned version belong
      // to the same snapshot as creation. Receipt replay remains independent.
      const guide = await readGuide(store, input.guideId, uid, input.version, tx);
      if (!guide) throw new ApiError(404, 'unavailable');
      if(input.remix && !guideRemix())throw new ApiError(404,'unavailable');
      const days=guide.data.itinerary;
      const placeRows=await knownPlaces(store,days.flatMap(day=>day.placeIds));
      const all=guideStops(days,id=>placeRows.get(id)?.name ?? id);
      const plan=selectGuideStops(all,days.length,input.remix?.positions);
      if(!plan || plan.stops.length>250 || (input.remix && !plan.stops.length))throw new ApiError(422,'invalid-selection');
      const endDate=offsetDate(input.startDate,plan.days-1);
      if(endDate && !z.iso.date().safeParse(endDate).success)throw new ApiError(422,'invalid-date');
      const separate=guideRemix();
      if(separate && plan.stops.some(stop=>stop.placeId && !placeRows.has(stop.placeId))){
        throw new ApiError(422,'invalid-selection');
      }
      const firstId=plan.stops.find(stop=>stop.placeId)?.placeId;
      const timezone=input.timezone ?? guide.data.timezone ?? guideZone(firstId?placeRows.get(firstId):undefined) ?? 'Asia/Ho_Chi_Minh';
      initializeTrip(store, tx, uid, {
        id, title: guide.data.title, destination: guide.data.destination, timezone,
        startDate: input.startDate, endDate,
        ...(!separate && {source:{guideId:guide.data.id,version:guide.data.version,title:guide.data.title,author:guide.data.author.handle}}),
        activities: plan.stops.map(({title,placeId,time,dayIndex})=>({
          title,placeId,time,dayIndex,date:offsetDate(input.startDate,dayIndex-1),
        })),
      });
      if(separate){
        const root=store.doc('beta2Trips/'+id);
        tx.update(root,{linkedGuide:true});
        tx.create(root.collection('copySource').doc('current'),{guideId:guide.data.id,version:guide.data.version});
      }
      if(input.remix?.preferences){
        tx.create(store.doc('beta2Trips/'+id+'/copyPreferences/'+uid),input.remix.preferences);
      }
      // A tab may recover an acknowledged trip without caching the budget.
      // Only exact full payloads may replay the write.
      tx.create(intent, { id, digest: digest(input), ...(input.remix && {lookup:digest({...input,remix:true})}) });
      if (guide.ownerUid !== uid && process.env.TRIPMATE_COPY_NOTICES!=='off') {
        // Count committed copies, not readers. Each edition has its own replaceable notice.
        const noticeId=writeKey(guide.data.id,'guide-copy-'+guide.data.version);
        tx.set(store.doc('beta2Accounts/'+guide.ownerUid+'/notifications/'+noticeId), {
          type: 'guide', targetId: guide.data.id, guideVersion:guide.data.version, count: FieldValue.increment(1), read: false, createdAt: Date.now(),
        }, { merge: true });
      }
      return true;
    });
    if(createdCopy)await afterPlan(store,uid,{group:id,added:[{stop:'guide',kind:'guide',id:input.guideId,version:input.version,action:'copy'}]});
    return c.json({ id }, 200);
  });
}
