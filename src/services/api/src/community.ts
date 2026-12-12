import { createRoute, z } from '@hono/zod-openapi';
import { FieldPath, type Firestore, type Query, type Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, pageQuery, pageSize } from '@tripmate/api-contract';
import { searchText } from '@tripmate/api-contract/search';
import { comment, commentBody, created, handle, pageOf, placeReview, placeReviewInput, post, postBody,
  savedCollection, savedCollectionInput, savedItem, savedKind, savedPlace, toggle, author as postAuthor } from '@tripmate/api-contract/social';
import { acknowledgement, digest, exportEntry, writeKey } from './accounts.ts';
import { catalog, placeSchema, verifyPlaces } from './catalog.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { blocked, inDiscussion } from './trip-access.ts';
import { mediaForPost, readAttachedMedia, retireMedia } from './media.ts';
import { readGuide, readGuideCard } from './guides.ts';

const browseSecurity = [...bearer, {}];
const postParams = z.object({ postId: entityId });

export async function readPage(query: Query, cursor?: string, limit = pageSize, tx?: Transaction) {
  const sorted = query.orderBy(FieldPath.documentId()).limit(limit);
  const page = cursor ? sorted.startAfter(cursor) : sorted;
  const snapshot = await (tx ? tx.get(page) : page.get());
  return {
    rows: snapshot.docs,
    nextCursor: snapshot.size === limit ? snapshot.docs.at(-1)!.id : null,
  };
}

export async function enabledAuthor(store: Firestore, uid: string, visitor?: string) {
  if (visitor && await blocked(store, store, uid, visitor)) return null;
  const [account, member] = await store.getAll(store.doc(`beta2Accounts/${uid}`), store.doc(`members/${uid}`));
  const row = member.data();
  const author = postAuthor.safeParse(account.data());
  if (!author.success || row?.enabled !== true || row.status === 'disabling') return null;
  return author.data;
}

export async function readPost(store: Firestore, id: string, row: FirebaseFirestore.DocumentData | undefined, visitor?: string) {
  if (!row || !await postVisible(store, store, row, visitor)) return null;
  return projectPost(store, id, row, visitor);
}

async function projectPost(store: Firestore, id: string, row: FirebaseFirestore.DocumentData, visitor?: string) {
  const author = await enabledAuthor(store, row.uid, visitor);
  if (!author) return null;
  const trip = row.guideId ? await readGuideCard(store, row.guideId, visitor, undefined, row.guideVersion) : null;
  return post.parse({ ...row, id, author, trip, canDelete: Boolean(visitor && visitor === row.uid), visibility: row.visibility === 'members' ? 'followers' : row.visibility });
}

async function postVisible(store: Firestore, reader: Transaction | Firestore, row: FirebaseFirestore.DocumentData, visitor?: string) {
  if (row.withdrawn === true) return false;
  if (row.groupId !== undefined) return row.visibility === 'private' && inDiscussion(store, reader, row.groupId, visitor);
  if (row.visibility === 'public' || visitor === row.uid) return true;
  if (!visitor || !['followers', 'members'].includes(row.visibility)) return false;
  const [follow] = await reader.getAll(store.doc(`beta2Accounts/${visitor}/following/${row.uid}`));
  return follow.exists;
}

type SaveKind = z.infer<typeof savedKind>;
const saveParams = z.object({ kind: savedKind, id: entityId });
const saveChange = toggle.extend({ collectionId: entityId.optional() });

function saveRef(store: Firestore, uid: string, kind: SaveKind, id: string) {
  return store.doc(`beta2Accounts/${uid}/saved/${kind === 'place' ? id : writeKey(kind, id)}`);
}

async function resolveSave(store: Firestore, uid: string, kind: SaveKind, id: string, collectionId: string) {
  let title: string | undefined;
  switch (kind) {
    case 'place': title = catalog.get(id)?.name; break;
    case 'guide': title = (await readGuide(store, id, uid))?.data.title; break;
    case 'post': {
      const row = (await store.doc(`beta2Posts/${id}`).get()).data();
      title = (await readPost(store, id, row, uid))?.body.slice(0, 120);
      break;
    }
  }
  return title === undefined ? { kind, id, collectionId, available: false as const }
    : { kind, id, collectionId, available: true as const, title };
}

async function writeSave(store: Firestore, uid: string, kind: SaveKind, id: string, input: z.infer<typeof saveChange>) {
  const ref = saveRef(store, uid, kind, id);
  if (!input.enabled) {
    await store.runTransaction(async tx => {
      if ((await tx.get(ref)).data()?.kind === kind) tx.delete(ref);
    });
    return;
  }
  const resolved = await resolveSave(store, uid, kind, id, input.collectionId ?? 'default');
  if (!resolved.available) throw new ApiError(404, 'unavailable');
  await store.runTransaction(async tx => {
    const existing = (await tx.get(ref)).data();
    const collectionId = input.collectionId ?? existing?.collectionId ?? 'default';
    if (collectionId !== 'default' && !(await tx.get(store.doc(`beta2Accounts/${uid}/collections/${collectionId}`))).exists) {
      throw new ApiError(404, 'unavailable');
    }
    tx.set(ref, { kind, id, collectionId });
  });
}

function orderedId(uid: string, operationId: string, now = Date.now()) {
  return String(9_999_999_999_999 - now).padStart(13, '0') + '-' + writeKey(uid, operationId);
}

export function registerCommunity({ app, db, member, browse }: ApiScope) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/places',
    request: { query: z.object({ query: z.string().max(100).optional(), destination: z.string().max(80).optional(), cursor: entityId.optional() }) },
    responses: responses(pageOf(placeSchema), 'Destination catalog'),
  }), c => {
    const { query, destination, cursor } = c.req.valid('query');
    const items = [...catalog.values()].filter(place => (
      (!destination || place.destination === destination || place.region === destination) &&
      (!query || searchText(`${place.name} ${place.destination}`).includes(searchText(query)))
    )).sort((first, second) => first.id.localeCompare(second.id));
    const remaining = cursor ? items.filter(item => item.id.localeCompare(cursor) > 0) : items;
    return c.json({ items: remaining.slice(0, pageSize), nextCursor: remaining.length > pageSize ? remaining[pageSize - 1].id : null }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/places/{placeId}',
    request: { params: z.object({ placeId: entityId }) },
    responses: responses(placeSchema, 'Place facts and image source'),
  }), c => {
    const place = catalog.get(c.req.valid('param').placeId);
    if (!place) throw new ApiError(404, 'unavailable');
    return c.json(place, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/places/{placeId}/reviews', middleware: [browse] as const, security: browseSecurity,
    request: { params: z.object({ placeId: entityId }), query: pageQuery },
    responses: responses(pageOf(placeReview), 'Visible reviews for the canonical place'),
  }), async c => {
    const { placeId } = c.req.valid('param');
    if (!catalog.has(placeId)) throw new ApiError(404, 'unavailable');
    const store = db();
    const uid = c.get('actor')?.uid;
    // The document ID is a Firebase UID. Do not expose it via the pagination cursor.
    const cursor = c.req.valid('query').cursor;
    const query = store.collection(`beta2PlaceReviews/${placeId}/entries`).orderBy('publicId').limit(pageSize);
    const page = await (cursor ? query.startAfter(cursor) : query).get();
    const results = await Promise.all(page.docs.map(async row => {
      const author = await enabledAuthor(store, row.id, uid);
      const { stars, text, updatedAt } = row.data();
      return author ? placeReview.parse({ stars, text, updatedAt, author, id: writeKey(row.id, placeId) }) : null;
    }));
    const nextCursor = page.size === pageSize ? writeKey(page.docs[pageSize - 1].id, placeId) : null;
    return c.json({ items: results.filter(row => row !== null), nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/places/{placeId}/review', middleware: [member] as const, security: bearer,
    request: { params: z.object({ placeId: entityId }), body: jsonBody(placeReviewInput) },
    responses: responses(acknowledgement, 'Actor review created or updated for this place'),
  }), async c => {
    const { placeId } = c.req.valid('param');
    if (!catalog.has(placeId)) throw new ApiError(404, 'unavailable');
    const uid = c.get('actor').uid;
    const store = db();
    const ref = store.doc(`beta2PlaceReviews/${placeId}/entries/${uid}`);
    await store.batch().set(ref, { ...c.req.valid('json'), publicId: writeKey(uid, placeId), updatedAt: Date.now() })
      .set(exportEntry(store, uid, 'reviews', ref), { kind: 'reviews', path: ref.path }).commit();
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/community', middleware: [browse] as const, security: browseSecurity,
    request: { query: pageQuery.extend({ mode: z.enum(['for-you', 'following']).optional(), placeId: entityId.optional(), handle: handle.optional(), groupId: entityId.optional() }) },
    responses: responses(pageOf(post), 'Visible community posts'),
  }), async c => {
    const store = db();
    const uid = c.get('actor')?.uid;
    const { mode, placeId, handle: profileHandle, cursor, groupId } = c.req.valid('query');
    if (!uid && mode === 'following') throw new ApiError(401, 'sign-in-required');
    let query: Query = store.collection('beta2Posts');
    if (groupId) {
      if (placeId || profileHandle || mode || !await inDiscussion(store, store, groupId, uid)) throw new ApiError(404, 'unavailable');
      query = query.where('groupId', '==', groupId);
    }
    if (!uid) query = query.where('visibility', '==', 'public');
    if (placeId) query = query.where('placeIds', 'array-contains', placeId);
    if (profileHandle) {
      const target = (await store.doc(`beta2Profiles/${profileHandle}`).get()).data();
      if (!target || (target.groupId && !await inDiscussion(store, store, target.groupId, uid))) return c.json({ items: [], nextCursor: null }, 200);
      query = query.where('uid', '==', target.uid);
    }
    // Apply the relationship before pagination. Merge sorted Firestore "in" queries
    // by document ID so one cursor works across all author groups.
    const following = uid && mode === 'following'
      ? (await store.collection('beta2Accounts/' + uid + '/following').select().get()).docs.map(doc => doc.id)
      : null;
    const sources: Query[] = [];
    if (following && !profileHandle && !placeId) {
      for (let i = 0; i < following.length; i += 30) sources.push(query.where('uid', 'in', following.slice(i, i + 30)));
    } else sources.push(query);
    const authors = following && new Set(following);
    const pages = await Promise.all(sources.map(source => readPage(source, cursor)));
    const sorted = pages.flatMap(p => p.rows).sort((a,b) => a.id < b.id ? -1 : a.id === b.id ? 0 : 1);
    const rows = sorted.slice(0, pageSize);
    const page = { rows, nextCursor: rows.length === pageSize ? rows[rows.length-1].id : null };
    const posts = await Promise.all(page.rows.map(async doc => {
      const row = doc.data();
      if (row.groupId && groupId !== row.groupId && !profileHandle) return null;
      if (authors && !authors.has(row.uid)) return null;
      // The board request already checked membership once. Only this query
      // has a group equality constraint. Never reuse that grant on other routes.
      if (groupId && row.groupId === groupId && row.visibility === 'private' && !row.withdrawn) {
        return projectPost(store, doc.id, row, uid);
      }
      return readPost(store, doc.id, row, uid);
    }));
    return c.json({ items: posts.filter(post => post !== null), nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/community', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(postBody) },
    responses: responses(created, 'Published post'),
  }), async c => {
    const store = db();
    const uid = c.get('actor').uid;
    const input = c.req.valid('json');
    verifyPlaces(input.placeIds);
    const intent = store.doc(`beta2Accounts/${uid}/receipts/post-${input.operationId}`);
    const current = (await intent.get()).data();
    if (current) {
      if (current.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
      return c.json({ id: String(current.id) }, 200);
    }
    const owner = await enabledAuthor(store, uid);
    if (!owner) throw new ApiError(403, 'onboarding-required');
    const card = input.guideId ? await readGuideCard(store, input.guideId, uid, uid) : null;
    if (input.guideId && !card) throw new ApiError(422, 'guide-unavailable');
    const assets = await mediaForPost(store, uid, input.operationId, input.mediaIds);
    const now = Date.now();
    const id = orderedId(uid, input.operationId, now);
    const result = await store.runTransaction(async tx => {
      const existing = (await tx.get(intent)).data();
      if (existing) {
        if (existing.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
        return String(existing.id);
      }
      if (assets.length) {
        const current = await tx.getAll(...assets.map(asset => asset.ref));
        if (current.some(asset => !asset.exists || asset.data()?.retiring || asset.data()?.postId || asset.data()?.storyId)) {
          throw new ApiError(409, 'media-slot-in-use');
        }
      }
      tx.create(store.doc(`beta2Posts/${id}`), {
        uid, createdAt: now, body: input.body, kind: input.kind, visibility: input.visibility, placeIds: input.placeIds,
        mediaIds: input.mediaIds, guideId: card?.id ?? null, guideVersion: card?.version ?? null, withdrawn: false,
      });
      for (const asset of assets) tx.update(asset.ref, { postId: id });
      tx.create(intent, { id, digest: digest(input), createdAt: now });
      return id;
    });
    return c.json({ id: result }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/posts/{postId}', middleware: [browse] as const, security: browseSecurity,
    request: { params: postParams },
    responses: responses(post, 'Visible post'),
  }), async c => {
    const store = db();
    const id = c.req.valid('param').postId;
    const result = await readPost(store, id, (await store.doc(`beta2Posts/${id}`).get()).data(), c.get('actor')?.uid);
    if (!result) throw new ApiError(404, 'unavailable');
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'delete', path: '/v1/posts/{postId}', middleware: [member] as const, security: bearer,
    request: { params: postParams },
    responses: responses(acknowledgement, 'Owner withdrew the post, its discussion and attached media from view'),
  }), async c => {
    const uid = c.get('actor').uid;
    const store = db();
    const ref = store.doc(`beta2Posts/${c.req.valid('param').postId}`);
    const media = await store.runTransaction(async tx => {
      const row = (await tx.get(ref)).data();
      if (!row || row.uid !== uid) throw new ApiError(404, 'unavailable');
      // Repeating after a lost receipt must not change the original withdrawal time.
      if (!row.withdrawn) tx.update(ref, { withdrawn: true, withdrawnAt: Date.now() });
      return Array.isArray(row.mediaIds) ? row.mediaIds as string[] : [];
    });
    const results = await Promise.allSettled(media.map(id => retireMedia(store, id, uid, ref.id)));
    const pending = results.filter(result => result.status === 'rejected').length;
    if (pending) console.warn(JSON.stringify({ event: 'media-cleanup-pending', count: pending, requestId: c.get('requestId') }));
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/posts/{postId}/comments', middleware: [browse] as const, security: browseSecurity,
    request: { params: postParams, query: pageQuery },
    responses: responses(pageOf(comment), 'Visible discussion'),
  }), async c => {
    const store = db();
    const id = c.req.valid('param').postId;
    const uid = c.get('actor')?.uid;
    const base = store.doc(`beta2Posts/${id}`);
    if (!await readPost(store, id, (await base.get()).data(), uid)) throw new ApiError(404, 'unavailable');
    const page = await readPage(base.collection('comments'), c.req.valid('query').cursor);
    const rows = await Promise.all(page.rows.map(async doc => {
      const row = doc.data();
      const author = await enabledAuthor(store, row.uid, uid);
      return author ? comment.parse({ ...row, id: doc.id, author }) : null;
    }));
    return c.json({ items: rows.filter(row => row !== null), nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/posts/{postId}/comments', middleware: [member] as const, security: bearer,
    request: { params: postParams, body: jsonBody(commentBody) },
    responses: responses(created, 'Published comment'),
  }), async c => {
    const store = db();
    const postId = c.req.valid('param').postId;
    const uid = c.get('actor').uid;
    const input = c.req.valid('json');
    verifyPlaces(input.placeIds);
    const base = store.doc(`beta2Posts/${postId}`);
    const now = Date.now();
    const id = await store.runTransaction(async tx => {
      const row = (await tx.get(base)).data();
      if (!row || !await postVisible(store, tx, row, uid) || await blocked(store, tx, uid, row.uid)) throw new ApiError(404, 'unavailable');
      const author = (await tx.get(store.doc(`members/${row.uid}`))).data();
      if (author?.enabled !== true || author.status === 'disabling') throw new ApiError(404, 'unavailable');
      const receipt = base.collection('commentReceipts').doc(writeKey(uid, input.operationId));
      const existing = (await tx.get(receipt)).data();
      if (existing) {
        if (existing.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
        return String(existing.id);
      }
      const id = orderedId(uid, input.operationId, now);
      const ref = base.collection('comments').doc(id);
      tx.create(ref, { uid, body: input.body, placeIds: input.placeIds, createdAt: now });
      tx.set(exportEntry(store, uid, 'comments', ref), { kind: 'comments', path: ref.path });
      tx.create(receipt, { id, digest: digest(input) });
      return id;
    });
    return c.json({ id }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/posts/{postId}/media/{mediaId}', middleware: [browse] as const, security: browseSecurity,
    request: { params: postParams.extend({ mediaId: entityId }) },
    responses: { 200: { description: 'WebP photo', content: { 'image/webp': { schema: z.string().openapi({ format: 'binary' }) } } } },
  }), async c => {
    const store = db();
    const { postId, mediaId } = c.req.valid('param');
    const uid = c.get('actor')?.uid;
    const result = await readPost(store, postId, (await store.doc(`beta2Posts/${postId}`).get()).data(), uid);
    if (!result?.mediaIds.includes(mediaId)) throw new ApiError(404, 'unavailable');
    return c.body(await readAttachedMedia(store, mediaId, postId), 200, { 'content-type': 'image/webp' });
  });

  app.openapi(createRoute({
    method: 'get', path: '/v1/saved', middleware: [member] as const, security: bearer,
    request: { query: pageQuery.extend({ collectionId: entityId.optional(), kind: savedKind.optional() }) },
    responses: responses(pageOf(savedItem), 'Actor-owned saved places, Living Guides and posts'),
  }), async c => {
    const { cursor, collectionId, kind } = c.req.valid('query');
    const uid = c.get('actor').uid;
    const store = db();
    let query: Query = store.collection(`beta2Accounts/${uid}/saved`);
    if (collectionId) query = query.where('collectionId', '==', collectionId);
    if (kind) query = query.where('kind', '==', kind);
    const page = await readPage(query, cursor);
    const items = await Promise.all(page.rows.map(doc => {
      const row = doc.data();
      return resolveSave(store, uid, row.kind, row.id ?? doc.id, row.collectionId);
    }));
    return c.json({ items, nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/saved/{kind}/{id}', middleware: [member] as const, security: bearer,
    request: { params: saveParams }, responses: responses(savedItem.nullable(), 'Actor-owned save state with current access'),
  }), async c => {
    const { kind, id } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store = db();
    const row = (await saveRef(store, uid, kind, id).get()).data();
    return c.json(row?.kind === kind ? await resolveSave(store, uid, kind, id, row.collectionId) : null, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/saved/{kind}/{id}', middleware: [member] as const, security: bearer,
    request: { params: saveParams, body: jsonBody(saveChange) }, responses: responses(acknowledgement, 'Save, move or remove an entity'),
  }), async c => {
    const { kind, id } = c.req.valid('param');
    await writeSave(db(), c.get('actor').uid, kind, id, c.req.valid('json'));
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/saved/{placeId}', middleware: [member] as const, security: bearer,
    request: { params: z.object({ placeId: entityId }) },
    responses: responses(savedPlace.nullable(), 'Actor-owned save state'),
  }), async c => {
    const id = c.req.valid('param').placeId;
    const doc = (await saveRef(db(), c.get('actor').uid, 'place', id).get()).data();
    return c.json(doc?.kind === 'place' ? savedPlace.parse({ ...doc, id }) : null, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/saved/{placeId}', middleware: [member] as const, security: bearer,
    request: { params: z.object({ placeId: entityId }), body: jsonBody(saveChange) },
    responses: responses(acknowledgement, 'Save state updated'),
  }), async c => {
    const id = c.req.valid('param').placeId;
    verifyPlaces([id]);
    await writeSave(db(), c.get('actor').uid, 'place', id, c.req.valid('json'));
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/saved-collections', middleware: [member] as const, security: bearer,
    request: { query: pageQuery },
    responses: responses(pageOf(savedCollection), 'Actor-owned saved collections'),
  }), async c => {
    const page = await readPage(db().collection(`beta2Accounts/${c.get('actor').uid}/collections`), c.req.valid('query').cursor);
    return c.json({ items: page.rows.map(row => savedCollection.parse({ id: row.id, title: row.data().title })), nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/saved-collections', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(savedCollectionInput) },
    responses: responses(savedCollection, 'Created collection'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { operationId, title } = c.req.valid('json');
    const id = writeKey(uid, operationId);
    const store = db();
    const ref = store.doc(`beta2Accounts/${uid}/collections/${id}`);
    await store.runTransaction(async tx => {
      const prior = (await tx.get(ref)).data();
      if (prior && prior.title !== title) throw new ApiError(409, 'changed-intent');
      if (!prior) tx.create(ref, { title });
    });
    return c.json({ id, title }, 200);
  });
}
