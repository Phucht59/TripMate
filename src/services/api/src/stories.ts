import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore } from 'firebase-admin/firestore';
import { bearer, entityId, pageQuery } from '@tripmate/api-contract';
import { story, storyInput, storyReply, storyPortraitRepresentation, profileMoment, highlightSet, storyHighlight } from '@tripmate/api-contract/connection';
import { created, pageOf, handle } from '@tripmate/api-contract/social';
import { acknowledgement, digest, writeKey } from './accounts.ts';
import { pageReader } from './page-reader.ts';
import { listReader } from './list-reader.ts';
import { checkMediaAudience, enabledAuthor, enabledAuthors, readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { sendMessage, startChat } from './inbox.ts';
import { retireMedia, mediaForPost, readStoryImage } from './media.ts';

const params = z.object({ storyId: entityId });
const ttl = 24 * 60 * 60 * 1000;

// Feed expiry is independent of the private archive. Never revive an old
// post for which the author did not choose retention.
export function readable(row:FirebaseFirestore.DocumentData | undefined, viewer:string) {
  return !!row && !row.withdrawn && (row.expiresAt>Date.now() ||
    (row.archive===true && (row.uid===viewer || (row.highlightOwner===row.uid && !!row.highlight))));
}

// Remember document paths only for a viewer who received this story. Never
// remember a permission, caption, file or attachment digest between requests.
type StoryPath = { owner:string; photo:string; until:number };
const paths = new WeakMap<Firestore,Map<string,StoryPath>>();
function rememberPaths(store: Firestore, viewer:string, id:string, row:FirebaseFirestore.DocumentData) {
  if (typeof row.uid!=='string' || !entityId.safeParse(row.photoId).success) return;
  const entries = paths.get(store) ?? new Map<string,StoryPath>();
  const key = writeKey(viewer,id);
  entries.delete(key);
  entries.set(key,{owner:row.uid,photo:row.photoId,until:Date.now()+90_000});
  if (entries.size>512) entries.delete(entries.keys().next().value!);
  paths.set(store,entries);
}

async function readStory(store: Firestore, uid: string, id: string, withPhoto = false) {
  const reader = pageReader(store);
  const hint = withPhoto ? paths.get(store)?.get(writeKey(uid,id)) : undefined;
  const plan = hint && hint.until > Date.now() ? hint : undefined;
  // Coalesce the story, author, both block directions and slot into one
  // Firestore batch. Read through the returned row again below so even a
  // changed association resolves to current documents in this request.
  const [parent] = await Promise.all([
    reader.get(store.doc('beta2Stories/'+id)),
    plan && enabledAuthor(store,plan.owner,uid,reader),
    plan && reader.get(store.doc('beta2Media/'+plan.photo)),
  ]);
  const row = parent.data();
  if (!row || !readable(row,uid)) return null;
  // Only batch metadata. Do not read storage before the block and
  // attachment checks, or carry these decisions across a download.
  const [person, slot] = await Promise.all([
    enabledAuthor(store, row.uid, uid, reader),
    withPhoto ? reader.get(store.doc('beta2Media/' + row.photoId)) : undefined,
  ]);
  if (!person || !readable(row,uid)) return null;
  return { file: slot?.data(), owner: row.uid as string, photo: row.photoId as string, story: story.parse({ ...row, id, author: person }) };
}

export function registerStories({ app, db, member }: ApiScope, storiesEnabled: boolean) {
  const gate: typeof member = async (_, next) => {
    if (!storiesEnabled) throw new ApiError(404, 'unavailable');
    await next();
  };
  const middleware: [typeof member, typeof gate] = [member, gate];
  app.openapi(createRoute({
    method:'get',path:'/v1/profiles/{handle}/moments',middleware,security:bearer,
    request:{params:z.object({handle}),query:pageQuery.extend({view:z.enum(['archive','highlights','live'])})},
    responses:responses(pageOf(profileMoment).extend({serverNow:z.number().int()}),'Active moments, pinned stories or the author’s own archive'),
  }),async c=>{
    const viewer=c.get('actor').uid, store=db();
    const {view,cursor}=c.req.valid('query');
    const profile=(await store.doc('beta2Profiles/'+c.req.valid('param').handle).get()).data();
    if(!profile || profile.groupId || profile.moderationUntil>Date.now() || (view==='archive' && viewer!==profile.uid))
      throw new ApiError(404,'unavailable');
    const owner=String(profile.uid);
    const field=view==='highlights'?'highlightOwner':'uid';
    const author=await enabledAuthor(store,owner,viewer);
    if(!author || author.handle!==c.req.valid('param').handle)throw new ApiError(404,'unavailable');
    const page=await readPage(store.collection('beta2Stories').where(field,'==',owner),cursor,24);
    const serverNow=Date.now();
    const items=page.rows.flatMap(doc=>{
      const row=doc.data();
      if(row.uid!==owner || !readable(row,viewer) || (view==='live' && !(row.expiresAt>serverNow)) ||
        (view==='highlights' && (!row.highlight || row.highlightOwner!==owner)))return [];
      rememberPaths(store,viewer,doc.id,row);
      return [profileMoment.parse({...row,id:doc.id,author,highlight:row.highlight??null})];
    });
    const expired=view==='live' && page.rows.at(-1)?.get('expiresAt')<=serverNow;
    return c.json({items,serverNow,nextCursor:expired?null:page.nextCursor},200);
  });
  // Apply an entire selection atomically, including removals. A stale
  // archive view must never republish an item moved to a different set.
  app.openapi(createRoute({
    method:'put',path:'/v1/account/highlights',middleware,security:bearer,
    request:{body:jsonBody(highlightSet)},responses:responses(acknowledgement,'Arrange my profile highlights'),
  }),async c=>{
    const uid=c.get('actor').uid,store=db(),{items,title,cover}=c.req.valid('json');
    await store.runTransaction(async tx=>{
      const refs=items.map(item=>store.doc('beta2Stories/'+item.id));
      const rows=await tx.getAll(...refs);
      const slots=rows.flatMap((doc,i)=>{
        const row=doc.data();
        if(!row || row.uid!==uid || !readable(row,uid))throw new ApiError(404,'unavailable');
        if((row.highlight??null)!==items[i].previous)throw new ApiError(409,'changed-intent');
        return items[i].remove?[]:[{id:doc.id,ref:store.doc('beta2Media/'+row.photoId)}];
      });
      const images=slots.length?await tx.getAll(...slots.map(slot=>slot.ref)):[];
      images.forEach((doc,i)=>{
        const slot=doc.data();
        if(!slot || slot.uid!==uid || slot.storyId!==slots[i].id || slot.removedAt || slot.retiring)throw new ApiError(404,'unavailable');
      });
      items.forEach((item,i)=>tx.update(refs[i],{archive:true,highlight:item.remove?null:title,
        highlightOwner:item.remove?null:uid,highlightOrder:i,highlightCover:item.id===cover}));
    });
    return c.json({ok:true as const},200);
  });
  app.openapi(createRoute({
    method:'put',path:'/v1/stories/{storyId}/highlight',middleware,security:bearer,
    request:{params,body:jsonBody(storyHighlight)},responses:responses(acknowledgement,'Add to a named highlight or remove from profile'),
  }),async c=>{
    const uid=c.get('actor').uid, store=db(), {title}=c.req.valid('json');
    const ref=store.doc('beta2Stories/'+c.req.valid('param').storyId);
    await store.runTransaction(async tx=>{
      const row=(await tx.get(ref)).data();
      if(!row || row.uid!==uid || !readable(row,uid))throw new ApiError(404,'unavailable');
      const slot=(await tx.get(store.doc('beta2Media/'+row.photoId))).data();
      if(!slot || slot.uid!==uid || slot.storyId!==ref.id || slot.removedAt || slot.retiring)throw new ApiError(404,'unavailable');
      tx.update(ref,{archive:true,highlight:title,highlightOrder:100,highlightCover:false,highlightOwner:title?uid:null});
    });
    return c.json({ok:true as const},200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/stories', middleware, security: bearer,
    request: { query: pageQuery },
    responses: responses(pageOf(story).extend({ serverNow: z.number().int().optional() }), 'Visible stories within their 24-hour lifetime'),
  }), async c => {
    const store = db();
    const uid = c.get('actor').uid;
    const {cursor} = c.req.valid('query');
    // The ordered rows, accounts and both block directions share one snapshot.
    // Reuse the query rows directly and recheck the clock after authorization.
    const {page, rows, owners, authors} = await store.runTransaction(async tx => {
      const page = await readPage(store.collection('beta2Stories'), cursor, undefined, tx);
      const now = Date.now();
      const rows = page.rows.filter(doc => !doc.get('withdrawn') && doc.get('expiresAt') > now);
      const owners = rows.map(doc => doc.get('uid'));
      const authors = await enabledAuthors(store, owners, uid, listReader(store,tx));
      return {page, rows, owners, authors};
    }, {readOnly: true});
    const items = rows.flatMap((doc, index) => {
      const row = doc.data();
      const author = authors[index];
      if (!author || !row || row.uid !== owners[index] || row.withdrawn || !(row.expiresAt > Date.now())) return [];
      rememberPaths(store,uid,doc.id,row);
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
        uid, photoId: input.photoId, caption: input.caption, expiresAt: now + ttl, createdAt: now, archive:input.archive===true,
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
    // Include encoding time in the window covered by the final permission check.
    const {bytes,portrait} = await readStoryImage(store,result.photo,{bytes:file.bytes,sha256:file.sha256},
      c.req.header('accept') === storyPortraitRepresentation);
    const fresh = pageReader(store);
    const [parent, slot] = await Promise.all([
      fresh.get(store.doc('beta2Stories/' + storyId)),
      fresh.get(store.doc('beta2Media/' + result.photo)),
      checkMediaAudience(store, fresh, result.owner, c.get('actor').uid),
    ]);
    const current = parent.data();
    const asset = slot.data();
    if (!current || current.withdrawn || current.uid !== result.owner || current.photoId !== result.photo ||
      !readable(current,c.get('actor').uid) || !asset || asset.uid !== result.owner || asset.storyId !== storyId ||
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
      if (!row.withdrawn) tx.update(ref, { withdrawn: true, withdrawnAt: Date.now(),highlightOwner:null,highlight:null,archive:false });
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
    if (result.story.expiresAt <= Date.now() && !readable((await store.doc('beta2Stories/'+storyId).get()).data(),uid))
      throw new ApiError(410, 'story-expired');
    await sendMessage(store, uid, id, { ...c.req.valid('json'), attachment: null });
    return c.json({ id }, 200);
  });
}
