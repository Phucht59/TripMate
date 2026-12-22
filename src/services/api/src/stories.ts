import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore } from 'firebase-admin/firestore';
import { bearer, entityId, pageQuery } from '@tripmate/api-contract';
import { story, storyInput, storyReply, storyPortraitRepresentation } from '@tripmate/api-contract/connection';
import { created, pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, writeKey } from './accounts.ts';
import { pageReader } from './page-reader.ts';
import { checkMediaAudience, enabledAuthor, enabledAuthors, readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { sendMessage, startChat } from './inbox.ts';
import { retireMedia, mediaForPost, readObject, matchesAsset, storyPortrait } from './media.ts';

const params = z.object({ storyId: entityId });
const ttl = 24 * 60 * 60 * 1000;

async function readStory(store: Firestore, uid: string, id: string, withPhoto = false) {
  const row = (await store.doc(`beta2Stories/${id}`).get()).data();
  if (!row || row.withdrawn || row.expiresAt <= Date.now()) return null;
  // Only batch metadata. Do not read storage before the block and
  // attachment checks, or carry these decisions across a download.
  const reader = pageReader(store);
  const [person, slot] = await Promise.all([
    enabledAuthor(store, row.uid, uid, reader),
    withPhoto ? reader.get(store.doc('beta2Media/' + row.photoId)) : undefined,
  ]);
  if (!person || !(row.expiresAt > Date.now())) return null;
  return { file: slot?.data(), owner: row.uid as string, photo: row.photoId as string, story: story.parse({ ...row, id, author: person }) };
}

export function registerStories({ app, db, member }: ApiScope, storiesEnabled: boolean) {
  const gate: typeof member = async (_, next) => {
    if (!storiesEnabled) throw new ApiError(404, 'unavailable');
    await next();
  };
  const middleware: [typeof member, typeof gate] = [member, gate];
  app.openapi(createRoute({
    method: 'get', path: '/v1/stories', middleware, security: bearer,
    request: { query: pageQuery },
    responses: responses(pageOf(story).extend({ serverNow: z.number().int().optional() }), 'Visible stories within their 24-hour lifetime'),
  }), async c => {
    const store = db();
    const uid = c.get('actor').uid;
    const page = await readPage(store.collection('beta2Stories'), c.req.valid('query').cursor);
    // The query supplies ordering and paths only. Recheck the live rows
    // alongside the unique author and block documents for this request.
    const reader = pageReader(store);
    const now = Date.now();
    const candidates = page.rows.filter(doc => !doc.get('withdrawn') && doc.get('expiresAt') > now);
    const owners = candidates.map(doc => doc.get('uid'));
    const [rows, authors] = await Promise.all([
      reader.getAll(...candidates.map(doc => doc.ref)),
      enabledAuthors(store, owners, uid, reader),
    ]);
    const items = rows.flatMap((doc, index) => {
      const row = doc.data();
      const author = authors[index];
      if (!author || !row || row.uid !== owners[index] || row.withdrawn || !(row.expiresAt > Date.now())) return [];
      return [story.parse({ ...row, id: doc.id, author })];
    });
    const last = page.rows.at(-1)?.data();
    const serverNow = Date.now();
    const nextCursor = last && last.expiresAt <= serverNow ? null : page.nextCursor;
    return c.json({ items: items.filter(item => item.expiresAt > serverNow), nextCursor, serverNow }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/stories', middleware, security: bearer,
    request: { body: jsonBody(storyInput) },
    responses: responses(created, '24-hour story'),
  }), async c => {
    const uid = c.get('actor').uid;
    const store = db();
    const input = c.req.valid('json');
    const signature = digest(input);
    const intent = store.doc(`beta2Accounts/${uid}/receipts/story-${input.operationId}`);
    const prior = (await intent.get()).data();
    if (prior) {
      if (prior.signature !== signature) throw new ApiError(409, 'changed-intent');
      return c.json({ id: String(prior.id) }, 200);
    }
    const [asset] = await mediaForPost(store, uid, input.operationId, [input.photoId]);
    const now = Date.now();
    const key = String(9_999_999_999_999 - now).padStart(13, '0') + '-' + writeKey(uid, input.operationId);
    const id = await store.runTransaction(async tx => {
      const existing = (await tx.get(intent)).data();
      if (existing) {
        if (existing.signature !== signature) throw new ApiError(409, 'changed-intent');
        return String(existing.id);
      }
      const row = (await tx.get(asset.ref)).data();
      if (!row || row.retiring || row.postId || row.storyId) throw new ApiError(409, 'media-slot-in-use');
      tx.create(store.doc(`beta2Stories/${key}`), {
        uid, photoId: input.photoId, caption: input.caption, expiresAt: now + ttl, createdAt: now,
      });
      tx.update(asset.ref, { storyId: key });
      tx.create(intent, { id: key, signature });
      return key;
    });
    return c.json({ id }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/stories/{storyId}/photo', middleware, security: bearer,
    request: { params },
    responses: { 200: { description: 'Full WebP by default. Accept image/webp;variant=story-portrait can return a centered preview for the story strip.',
      content: {
        'image/webp': { schema: z.string().openapi({ format: 'binary' }) },
        [storyPortraitRepresentation]: { schema: z.string().openapi({ format: 'binary' }) },
      } } },
  }), async c => {
    const { storyId } = c.req.valid('param');
    const store = db();
    const result = await readStory(store, c.get('actor').uid, storyId, true);
    if (!result) throw new ApiError(404, 'unavailable');
    const file = result.file;
    if (!file || file.uid !== result.owner || file.storyId !== storyId || file.retiring || file.removedAt) throw new ApiError(404, 'unavailable');
    const bytes = await readObject(result.photo);
    if (!matchesAsset(bytes, { bytes: file.bytes, sha256: file.sha256 })) throw new ApiError(422, 'media-format');
    // Include encoding time in the window covered by the final permission check.
    const portrait = c.req.header('accept') === storyPortraitRepresentation ? await storyPortrait(bytes) : undefined;
    const fresh = pageReader(store);
    const [parent, slot] = await Promise.all([
      fresh.get(store.doc('beta2Stories/' + storyId)),
      fresh.get(store.doc('beta2Media/' + result.photo)),
      checkMediaAudience(store, fresh, result.owner, c.get('actor').uid),
    ]);
    const current = parent.data();
    const asset = slot.data();
    if (!current || current.withdrawn || current.uid !== result.owner || current.photoId !== result.photo ||
      !(current.expiresAt > Date.now()) || !asset || asset.uid !== result.owner || asset.storyId !== storyId ||
      asset.retiring || asset.removedAt || asset.bytes !== file.bytes || asset.sha256 !== file.sha256) {
      throw new ApiError(404, 'unavailable');
    }
    c.header('Vary', 'Origin, Accept');
    return c.body(portrait ?? bytes, 200, { 'content-type': portrait ? storyPortraitRepresentation : 'image/webp' });
  });
  app.openapi(createRoute({
    method: 'delete', path: '/v1/stories/{storyId}', middleware, security: bearer,
    request: { params },
    responses: responses(acknowledgement, 'Withdraw own story and retire its image'),
  }), async c => {
    const { storyId } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store = db();
    const photo = await store.runTransaction(async tx => {
      const ref = store.doc(`beta2Stories/${storyId}`);
      const row = (await tx.get(ref)).data();
      if (!row || row.uid !== uid) throw new ApiError(404, 'unavailable');
      if (!row.withdrawn) tx.update(ref, { withdrawn: true, withdrawnAt: Date.now() });
      return String(row.photoId);
    });
    await retireMedia(store, photo, uid);
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/stories/{storyId}/reply', middleware, security: bearer,
    request: { params, body: jsonBody(storyReply) },
    responses: responses(created, 'Direct message thread with the author'),
  }), async c => {
    const { storyId } = c.req.valid('param');
    const store = db();
    const uid = c.get('actor').uid;
    const result = await readStory(store, uid, storyId);
    if (!result || result.owner === uid) throw new ApiError(404, 'unavailable');
    const id = await startChat(store, uid, result.owner);
    if (result.story.expiresAt <= Date.now()) throw new ApiError(410, 'story-expired');
    await sendMessage(store, uid, id, { ...c.req.valid('json'), attachment: null });
    return c.json({ id }, 200);
  });
}
