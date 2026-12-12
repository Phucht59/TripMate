import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore } from 'firebase-admin/firestore';
import { bearer, entityId, pageQuery } from '@tripmate/api-contract';
import { story, storyInput, storyReply } from '@tripmate/api-contract/connection';
import { created, pageOf } from '@tripmate/api-contract/social';
import { digest, writeKey } from './accounts.ts';
import { enabledAuthor, readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { sendMessage, startChat } from './inbox.ts';
import { mediaForPost, readObject, matchesAsset } from './media.ts';

const params = z.object({ storyId: entityId });
const ttl = 24 * 60 * 60 * 1000;

async function readStory(store: Firestore, uid: string, id: string) {
  const row = (await store.doc(`beta2Stories/${id}`).get()).data();
  if (!row || row.withdrawn || row.expiresAt <= Date.now()) return null;
  const person = await enabledAuthor(store, row.uid, uid);
  if (!person) return null;
  return { owner: row.uid as string, photo: row.photoId as string, story: story.parse({ ...row, id, author: person }) };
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
    responses: responses(pageOf(story), 'Visible stories within their 24-hour lifetime'),
  }), async c => {
    const store = db();
    const uid = c.get('actor').uid;
    const page = await readPage(store.collection('beta2Stories'), c.req.valid('query').cursor);
    const results = await Promise.all(page.rows.map(doc => readStory(store, uid, doc.id)));
    const last = page.rows.at(-1)?.data();
    const nextCursor = last && last.expiresAt <= Date.now() ? null : page.nextCursor;
    return c.json({ items: results.flatMap(result => result ? [result.story] : []), nextCursor }, 200);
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
    responses: { 200: { description: 'WebP story image', content: { 'image/webp': { schema: z.string().openapi({ format: 'binary' }) } } } },
  }), async c => {
    const { storyId } = c.req.valid('param');
    const store = db();
    const result = await readStory(store, c.get('actor').uid, storyId);
    if (!result) throw new ApiError(404, 'unavailable');
    const file = (await store.doc(`beta2Media/${result.photo}`).get()).data();
    if (!file || file.storyId !== storyId) throw new ApiError(404, 'unavailable');
    const bytes = await readObject(result.photo);
    if (!matchesAsset(bytes, { bytes: file.bytes, sha256: file.sha256 })) throw new ApiError(422, 'media-format');
    return c.body(bytes, 200, { 'content-type': 'image/webp' });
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
