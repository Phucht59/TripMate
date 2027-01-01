import {checkPosting} from './admin/support.ts';
import {adminEnabled} from './admin/access.ts';
import {readAtlas,currentPlace,catalogView,publicEvidence,publicPlace} from './admin/atlas.ts';
import {isDeepStrictEqual} from 'node:util';
import {afterPlan,reconcileBookmark} from './disc/feedback.ts';
import {screen,searchPage} from './disc/feed.ts';
import {searchWindow} from './disc/search-window.ts';
import {enabled as discEnabled,hosted,schedule,scheduleThread} from './disc/outbox.ts';
import {discoverPosts} from './discovery.ts';
import {createWriteTurn} from './write-turn.ts';
import {rankFeed,rankedFeed} from './feed-ranking.ts';
import {fastCover,regionalPreview} from './regional-preview.ts';
import {workload} from './workload.ts';
import {feedResponses,leadStream,requestLead,type LeadPhoto} from './lead-photo.ts';
import {feedPlacesRepresentation, leadFeedRepresentation} from '@tripmate/api-contract/social';
import {isEditorial,recommendationWidth,restoreDepth,needsBroaderWindow} from './recommendation/community-window.ts';
import {confirmedPostAction,readWithConsent} from './recommendation/feedback.ts';
import { pageReader, type PageReader, type BatchReader } from './page-reader.ts';
import { listReader, optionalDoc, useListQueries } from './list-reader.ts';
import { rememberByline } from './list-proofs.ts';
import { savedWindow } from './saved-window.ts';
import { createRoute, z } from '@hono/zod-openapi';
import { compress } from 'hono/compress';
import { FieldValue, FieldPath, type Firestore, type Query, type Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, pageQuery, resumeQuery, pageSize } from '@tripmate/api-contract';
import { watchChange,watchState,watchedQuestion, ideaWrite, ideaEdit, personalIdea, postEdit, postCaption, widensAudience, feedDismissal, hiddenPost, placeHint, tilePhotoRepresentation, feedPhotoRepresentation, openingRepresentation, photoOpening, photoCheck, photoCheckRepresentation, postRepresentation, mentions, comment, commentBody, created, handle, heartState, pageOf, restorablePageOf, placeReview, ownReview, reviewChange, post, postBody,
  discoveryDisplay, bookmarkRepresentation, savedCollection, savedCollectionInput, savedItem, savedKind, savedPlace, toggle, author as postAuthor } from '@tripmate/api-contract/social';
import { acknowledgement, digest, exportEntry, writeKey } from './accounts.ts';
import { resolveEditorial, detailSchema, placeDetail, discoverySchema, discoverPlaces } from './place-detail.ts';
import {knownPlace,knownPlaces,ensurePlaces} from './world.ts';
import { catalog, placeSchema } from './catalog.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { placeOffers, questionPlaces, blocked, blockRefs, inDiscussion, resolveTripAccess } from './trip-access.ts';
import { archiveCandidate, matchesAsset, attachedMediaMetadata, mediaForPost, rememberPublishedAlbum, preparedPublicFile, readAttachedMedia, retireMedia, forgetPublicAlbum } from './media.ts';
import { readGuide, readGuideCard } from './guides.ts';

const reactionTurn = createWriteTurn();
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

type AuthorSnapshot = { author: z.infer<typeof postAuthor>; hearted: boolean };

function authorPlan(store: Firestore, uid: string, visitor?: string, heartId?: string) {
  const account = store.doc('beta2Accounts/' + uid);
  const member = store.doc('members/' + uid);
  const blocks = visitor && visitor !== uid ? blockRefs(store, uid, visitor) : [];
  const heart = visitor && heartId ? store.doc('beta2Accounts/' + visitor + '/hearts/' + heartId) : null;
  return { account, member, blocks, heart, refs: [account, member, ...blocks, ...(heart ? [heart] : [])] };
}

// An instance may remember which document paths to request, never their contents.
// Even on a hit all decisions use this request's fresh snapshots. A changed author
// or first heart is resolved by pageReader from the actual post, on demand.
const hints = new WeakMap<Firestore, Map<string, { uid: string; heart: boolean; mediaIds: string[]; expires: number }>>();
// Only the IDs of the last public opening window. No snapshots, file bytes,
// digests, scores or grants survive the request. Resolve paths through the same
// short-lived, revocable hints used by individual public posts.
const guestWindow = new WeakMap<Firestore,{ids:string[];expires:number}>();
// Short-lived, actor-scoped routing for licensed covers only. Unlike a
// permission, this does not release even a byte, label or existence flag.
const archivePaths=new WeakMap<Firestore,Map<string,number>>();
function rememberArchivePath(store:Firestore,visitor:string,postId:string,mediaId:string){
  const paths=archivePaths.get(store)??new Map<string,number>();
  const key=writeKey(visitor,postId+'/'+mediaId);
  paths.delete(key);
  paths.set(key,Date.now()+90_000);
  if(paths.size>512)paths.delete(paths.keys().next().value!);
  archivePaths.set(store,paths);
}
function openingRefs(store:Firestore){
  const window=guestWindow.get(store),now=Date.now();
  if(!window || window.expires<=now)return [];
  const refs=new Map<string,FirebaseFirestore.DocumentReference>();
  for(const id of window.ids){
    const hint=hints.get(store)?.get(id);
    if(!hint || hint.expires<=now)return [];
    for(const ref of [...authorPlan(store,hint.uid).refs,...hint.mediaIds.map(key=>store.doc('beta2Media/'+key))]){
      refs.set(ref.path,ref);
    }
  }
  // Skip large albums. A changing window must not trigger unbounded extra reads.
  return refs.size<=24?[...refs.values()]:[];
}
async function prefetchAuthors(reader:PageReader,refs:FirebaseFirestore.DocumentReference[]){
  const checks=reader.checks;
  if(!checks)return reader.getAll(...refs);
  return Promise.all(refs.map(ref=>{
    if (ref.parent.path==='members') return checks.active(ref);
    if (ref.parent.path==='beta2Accounts' && checks.byline) return checks.byline(ref);
    return reader.get(ref);
  }));
}
// Restricted paths are scoped to the reader and post. These are hints
// about which documents to read together, never a cached grant or digest.
type AudiencePath = { postId: string; group?: string; author: string; mediaIds: string[]; heart: boolean; expires: number };
const audiences = new WeakMap<Firestore, Map<string, AudiencePath>>();
// Keys are reader-specific. A confirmed withdrawal applies to every reader
// on this worker, even if another visitor observed the change first.
function forgetPostPaths(store: Firestore, id: string) {
  forgetPublicAlbum(store,id);
  hints.get(store)?.delete(id);
  const entries = audiences.get(store);
  if (!entries) return;
  for (const [key, path] of entries) {
    if (path.postId === id) entries.delete(key);
  }
}

function rememberAudience(store: Firestore, id: string, visitor: string, row: FirebaseFirestore.DocumentData, mediaIds: string[]) {
  if (!row.groupId && visitor !== row.uid && !['followers', 'members'].includes(row.visibility)) return;
  const path = { postId: id, group: row.groupId, author: row.uid, mediaIds: mediaIds.slice(0, 5), heart: Boolean(row.heartCount) };
  const entries = audiences.get(store) ?? new Map<string, AudiencePath>();
  const key = writeKey(visitor, id);
  entries.delete(key);
  entries.set(key, { ...path, expires: Date.now() + 120_000 });
  if (entries.size > 512) entries.delete(entries.keys().next().value!);
  audiences.set(store, entries);
}

function postPlan(store: Firestore, id: string, visitor?: string, mediaId?: string, includeReaction = true) {
  const plan = [store.doc('beta2Posts/' + id)];
  const hint = hints.get(store)?.get(id);
  if (!hint || hint.expires <= Date.now() || (mediaId && !hint.mediaIds.includes(mediaId))) return plan;
  plan.push(...authorPlan(store, hint.uid, visitor, includeReaction && hint.heart ? id : undefined).refs);
  if (mediaId) plan.push(store.doc('beta2Media/' + mediaId));
  return plan;
}

export async function postBatch(store: Firestore, id: string, visitor: string,
  { mediaId, check, includeReaction }: { mediaId?: string; check: boolean; includeReaction: boolean }) {
  const reader = pageReader(store);
  // Only metadata travels with this read. The route still verifies the post,
  // visibility, media list and attachment ownership before using the snapshot.
  const plan = postPlan(store, id, visitor, check ? undefined : mediaId, includeReaction);
  if ((!mediaId || !check) && plan.length === 1) {
    const path = audiences.get(store)?.get(writeKey(visitor, id));
    if (path && path.expires > Date.now() && (!mediaId || !includeReaction || path.mediaIds.includes(mediaId))) {
      // Even the author must still belong to a post's group. Personal
      // photos have no self-follow document. pageReader deduplicates
      // the author's membership with the caller's membership below.
      if (path.group) plan.push(store.doc('beta2Threads/' + path.group));
      else if (visitor !== path.author) plan.push(store.doc(`beta2Accounts/${visitor}/following/${path.author}`));
      // Detail and discussion both need a fresh author and both block
      // directions. Comments never need hearts or attachment metadata.
      // Byte downloads still await visibility before looking up files.
      if (!mediaId || includeReaction) {
        plan.push(...authorPlan(store, path.author, visitor, includeReaction && path.heart ? id : undefined).refs);
        if (mediaId) plan.push(store.doc('beta2Media/' + mediaId));
      }
    }
  }
  // Preserve the explicit metadata check on cold album revisits. A normal
  // image request only batches media paths already seen in a public result.
  if (mediaId && check) plan.push(store.doc('beta2Media/' + mediaId));
  const [membership, post] = await reader.getAll(store.doc('members/' + visitor), ...plan);
  return { reader, membership, post };
}

// Inbox membership is already checked. Only the request-local reader can
// coalesce repeated author, block and post reads across attachments.
export async function readAttachedPost(store: Firestore, id: string, visitor: string, reader: PageReader, view: 'full' | 'reference' = 'full') {
  // On a list, wait for the actual author before collecting all the
  // relationship checks together. A stale path hint adds no useful work.
  const [post] = await reader.getAll(...(reader.checks ? [store.doc('beta2Posts/' + id)]
    : postPlan(store, id, visitor, undefined, view === 'full')));
  return readPost(store, id, post.data(), visitor, reader, view);
}

function rememberPublicPaths(store: Firestore, id: string, uid: string, heart: boolean, mediaIds: string[]) {
  let entries = hints.get(store);
  if (!entries) entries = new Map();
  entries.delete(id);
  entries.set(id, { uid, heart, mediaIds: mediaIds.slice(0, 5), expires: Date.now() + 120_000 });
  if (entries.size > 512) entries.delete(entries.keys().next().value!);
  hints.set(store, entries);
}

// One request, one account. Read only matching IDs instead of paying for every
// missing edge. Never treat a rejected query as an empty result.
async function matchingIds(store:Firestore,uid:string,kind:'blocks'|'hearts'|'following'|'hiddenPosts',values:string[]){
  const ids=[...new Set(values)];
  if(!ids.length)return new Set<string>();
  const collection=store.collection(`beta2Accounts/${uid}/${kind}`);
  const pages=await Promise.all(Array.from({length:Math.ceil(ids.length/30)},async (_,i)=>{
    const snapshot=await collection.where(FieldPath.documentId(),'in',ids.slice(i*30,i*30+30)).select().get();
    return snapshot.docs.map(doc=>doc.id);
  }));
  return new Set(pages.flat());
}

async function authorSnapshots(store: Firestore, requests: {uid: string; heartId?: string}[],
  visitor: string | undefined, reader: BatchReader, sparse=false): Promise<(AuthorSnapshot | null)[]> {
  if (!requests.length) return [];
  const refs = new Map<string, FirebaseFirestore.DocumentReference>();
  const plans = requests.map(({uid, heartId}) => {
    const plan = authorPlan(store, uid, visitor, heartId);
    for (const ref of plan.refs) refs.set(ref.path, ref);
    return plan;
  });
  // Both block directions must be checked for this viewer on every page.
  // Incoming blocks all have the same document ID. Query only the exact
  // author paths and compare full paths, never just that shared ID.
  const presence=new Map<string,boolean>();
  const lookups:Promise<void>[]=[];
  const active=new Map<string,boolean>();
  const bylines=new Map<string,AuthorSnapshot['author']|null>();
  if(reader.checks){
    for(const {account,member,blocks,heart} of plans){
      if(reader.checks.byline && refs.delete(account.path)){
        lookups.push(reader.checks.byline(account).then(value=>{bylines.set(account.path,value)}));
      }
      if(refs.delete(member.path)){
        lookups.push(reader.checks.active(member).then(ok=>{active.set(member.path,ok)}));
      }
      // The ranked timeline already has sparse, directional probes below.
      // Other lists can have a separate authorSnapshots call per row.
      if(!sparse)for(const ref of heart?[...blocks,heart]:blocks){
        if(ref.path.endsWith('/blocks/'+visitor) && process.env.TRIPMATE_INCOMING_BLOCK_BATCH==='off')continue;
        if(refs.delete(ref.path)){
          lookups.push(reader.checks.optional(ref).then(doc=>{presence.set(ref.path,!!doc)}));
        }
      }
    }
  }
  if(visitor && sparse && process.env.TRIPMATE_INCOMING_BLOCK_BATCH!=='off'){
    const incoming=[...refs.values()].filter(ref=>ref.path.endsWith('/blocks/'+visitor));
    for(let offset=0;offset<incoming.length;offset+=30){
      const batch=incoming.slice(offset,offset+30);
      if(batch.length<2)break;
      for(const ref of batch)refs.delete(ref.path);
      const query=store.collectionGroup('blocks').where(FieldPath.documentId(),'in',batch).select();
      lookups.push(query.get().then(result=>{
        const matches=new Set(result.docs.map(doc=>doc.ref.path));
        for(const ref of batch)presence.set(ref.path,matches.has(ref.path));
      }));
    }
  }
  if(visitor && sparse)for(const kind of ['blocks','hearts'] as const){
    const prefix=`beta2Accounts/${visitor}/${kind}/`;
    const group=[...refs.values()].filter(ref=>ref.path.startsWith(prefix));
    if(group.length<2)continue;
    for(const ref of group)refs.delete(ref.path);
    lookups.push(matchingIds(store,visitor,kind,group.map(ref=>ref.id)).then(found=>{
      for(const ref of group)presence.set(ref.path,found.has(ref.id));
    }));
  }
  const [docs]=await Promise.all([reader.getAll(...refs.values()),...lookups]);
  const byPath = new Map(docs.map(doc => [doc.ref.path, doc]));
  const exists=(path:string)=>presence.get(path)??byPath.get(path)?.exists;
  const parsed=new Map<string,AuthorSnapshot['author']|null>();
  return plans.map(({account, member, blocks, heart}) => {
    if (blocks.some(ref => exists(ref.path) !== false)) return null;
    let author=parsed.get(account.path);
    if(author===undefined){
      const row=byPath.get(member.path)?.data();
      author=(active.get(member.path)??(row?.enabled===true && row.status!=='disabling'))
        ? bylines.get(account.path)??postAuthor.safeParse(byPath.get(account.path)?.data()).data??null : null;
      parsed.set(account.path,author);
    }
    return author?{author,hearted:Boolean(heart && exists(heart.path))}:null;
  });
}

// Use a fresh batch after waiting for storage. No permission from the
// original request or a different reader may be carried across that wait.
export async function checkMediaAudience(store: Firestore, reader: PageReader, owner: string, visitor?: string) {
  const [author, membership] = await Promise.all([
    enabledAuthor(store, owner, visitor, reader),
    visitor ? reader.get(store.doc('members/' + visitor)) : undefined,
  ]);
  const actor = membership?.data();
  if (!author || (visitor && (actor?.enabled !== true || actor.status === 'disabling' || actor.sandboxSynthetic === true))) {
    throw new ApiError(404, 'unavailable');
  }
}

export async function enabledAuthors(store: Firestore, ids: string[], visitor?: string, reader: BatchReader = store) {
  const snapshots = await authorSnapshots(store, ids.map(uid => ({uid})), visitor, reader);
  return snapshots.map(snapshot => snapshot?.author ?? null);
}

export async function enabledAuthor(store: Firestore, uid: string, visitor?: string, reader: BatchReader = store) {
  return (await enabledAuthors(store, [uid], visitor, reader))[0];
}

// References and discussion pages still require the same post, author,
// membership and block checks. They never render guide or reaction details.
export async function readPost(store: Firestore, id: string, row: FirebaseFirestore.DocumentData | undefined, visitor?: string,
  reader: PageReader = pageReader(store), view: 'full' | 'reference' | { openingMedia: string } = 'full',
  referenceMedia?: string) {
  // Drop obsolete paths once this worker observes a scope change. A denial
  // specific to one visitor (such as a block) need not affect other visitors.
  if (!row || row.withdrawn === true || row.moderationUntil>Date.now()) {
    forgetPostPaths(store, id);
    return null;
  }
  if (row.visibility !== 'public' || row.groupId !== undefined) {
    hints.get(store)?.delete(id);
    forgetPublicAlbum(store,id);
  }
  const known = audiences.get(store);
  if (visitor && row.visibility === 'public' && !row.groupId) {
    known?.delete(writeKey(visitor, id));
  }
  const full = view !== 'reference';
  const author = () => authorSnapshots(store, [{ uid: row.uid, heartId: full && row.heartCount ? id : undefined }], visitor, reader);
  const guide = () => full && row.guideId ? readGuideCard(store, row.guideId, visitor, undefined, row.guideVersion, reader) : null;
  let snapshot: AuthorSnapshot | null;
  let trip: Awaited<ReturnType<typeof guide>>;
  if (typeof view === 'object') {
    if (!row.mediaIds?.includes(view.openingMedia)) {
      // Evict a removed attachment, not a hint for an unrelated photo.
      if (visitor && known) {
        const key = writeKey(visitor, id);
        if (known.get(key)?.mediaIds.includes(view.openingMedia)) known.delete(key);
      }
      return null;
    }
    // Batch the access predicates and attachment in this request's reader.
    // No guide lookup, digest or post is released before all access checks pass.
    const [allowed, [candidate]] = await Promise.all([
      postVisible(store, reader, row, visitor), author(),
      reader.get(store.doc('beta2Media/' + view.openingMedia)),
    ]);
    if (!allowed || !candidate) return null;
    snapshot = candidate;
    trip = await guide();
  } else {
    if (!await postVisible(store, reader, row, visitor)) {
      // Stop speculating on author paths after a relationship is lost.
      if (visitor && known && !referenceMedia) known.delete(writeKey(visitor, id));
      return null;
    }
    // Once visibility and attachment membership pass, read metadata with
    // the author. Warm public requests already have it in this reader.
    // Storage still waits for account, block and attachment checks.
    if (referenceMedia && !row.mediaIds?.includes(referenceMedia)) return null;
    [[snapshot], trip] = await Promise.all([author(), guide(),
      referenceMedia ? reader.get(store.doc('beta2Media/' + referenceMedia)) : null,
    ]);
  }
  if (!snapshot) return null;
  return projectPost(store, id, row, snapshot, trip, visitor);
}

function projectPost(store: Firestore, id: string, row: FirebaseFirestore.DocumentData, snapshot: AuthorSnapshot,
  trip: Awaited<ReturnType<typeof readGuideCard>>, visitor?: string) {
  const {author, hearted} = snapshot;
  const heartCount = row.heartCount ?? 0;
  const result = post.parse({ ...row, editorial:isEditorial(row.uid)?true:undefined,
    // Only accept a supplied publication date on a managed collection.
    // Missing historical dates stay unknown, never infer them from adjacent posts.
    editionAt:isEditorial(row.uid) && Number.isSafeInteger(row.editionAt) && row.editionAt>=row.createdAt &&
      row.editionAt<=Date.now()?row.editionAt:undefined, distribute:visitor===row.uid?row.distribute:undefined,lockCover:visitor===row.uid?row.lockCover:undefined, sharedVisit:process.env.TRIPMATE_SHARED_VISIT!=='off' && !row.groupId && row.placeIds?.length===1 && row.placeIds[0]===row.sharedVisit ? row.sharedVisit:undefined, feedHint:undefined, viewerSaved:undefined, recommendations:visitor && row.purpose==='question' && questionPlaces()?true:undefined, placeHints: undefined, id, author, trip, heartCount, hearted, canDelete: Boolean(visitor && visitor === row.uid), visibility: row.visibility === 'members' ? 'followers' : row.visibility });
  if (row.visibility === 'public' && row.groupId === undefined) {
    if(useListQueries(store))rememberByline(store,row.uid,author);
    rememberPublicPaths(store, id, row.uid, Boolean(heartCount), result.mediaIds);
    if(visitor && result.editorial && result.mediaIds[0] && process.env.TRIPMATE_SCROLL_READS!=='off')
      rememberArchivePath(store,visitor,id,result.mediaIds[0]);
  } else if (visitor) {
    rememberAudience(store, id, visitor, row, result.mediaIds);
  }
  return result;
}

// A mention can notify an existing contact. It never grants access.
async function mentionRecipients(store: Firestore, tx: Transaction, uid: string, input: z.infer<typeof postBody>) {
  if (!input.groupId && input.visibility === 'private') return [];
  const names = new Set(Array.from(input.body.matchAll(mentions()), m => m[1].slice(1).toLowerCase()));
  const targets = await Promise.all([...names].slice(0, 10).map(async name => {
    const profile = (await tx.get(store.doc('beta2Profiles/' + name))).data();
    if (!profile?.uid || profile.groupId || profile.uid === uid) return;
    const other = String(profile.uid);
    if (!input.groupId) {
      const [a, b] = [uid, other].sort();
      const thread = (await tx.get(store.doc('beta2Threads/' + writeKey(a,b)))).data();
      if (!thread || thread.pendingRecipient || thread.tripId || !thread.people.includes(other) || !thread.people.includes(uid)) return;
    }
    if (!await postVisible(store, tx, {uid, groupId:input.groupId, visibility:input.visibility}, other)) return;
    const member = (await tx.get(store.doc('members/' + other))).data();
    if (member?.enabled && member.status !== 'disabling' && !await blocked(store, tx, uid, other)) return other;
  }));
  return new Set(targets.filter((v): v is string => Boolean(v)));
}

export async function postVisible(store: Firestore, reader: BatchReader, row: FirebaseFirestore.DocumentData, visitor?: string,
  checked?:{visitor:string;following:ReadonlySet<string>}) {
  if (row.withdrawn === true || row.moderationUntil>Date.now()) return false;
  if (row.groupId !== undefined) return row.visibility === 'private' && inDiscussion(store, reader, row.groupId, visitor);
  if (row.visibility === 'public' || visitor === row.uid) return true;
  if (!visitor || !['followers', 'members'].includes(row.visibility)) return false;
  if(checked?.visitor===visitor)return checked.following.has(row.uid);
  if(reader.checks)return !!await reader.checks.optional(store.doc(`beta2Accounts/${visitor}/following/${row.uid}`));
  const [follow] = await reader.getAll(store.doc(`beta2Accounts/${visitor}/following/${row.uid}`));
  return follow.exists;
}

type SaveKind = z.infer<typeof savedKind>;
const saveParams = z.object({ kind: savedKind, id: entityId });
const saveChange = toggle.extend({ display:discoveryDisplay.optional(), collectionId: entityId.optional(), restoreOnly:z.literal(true).optional() });

export function saveRef(store: Firestore, uid: string, kind: SaveKind, id: string) {
  return store.doc(`beta2Accounts/${uid}/saved/${kind === 'place' ? id : writeKey(kind, id)}`);
}

async function resolveSave(store: Firestore, uid: string, kind: SaveKind, id: string, collectionId: string,
  reader?: ReturnType<typeof pageReader>): Promise<z.infer<typeof savedItem>> {
  const base = { kind, id, collectionId };
  const missing = { ...base, available: false as const };
  const available = { ...base, available: true as const };
  if (kind === 'place') {
    const place=id.startsWith('world-')?await knownPlace(store,id):
      adminEnabled() && catalog.has(id)?currentPlace(await readAtlas(store,reader),id):catalog.get(id);
    return place ? { ...available, title: place.name } : missing;
  }
  if (kind === 'guide') {
    const guide = (await readGuide(store, id, uid, undefined, reader))?.data;
    if (!guide) return missing;
    return { ...available, title: guide.title, ...(reader && {
      guidePreview: { handle: guide.author.handle, version: guide.version, cover: guide.cover },
    }) };
  }
  if (kind !== 'post') return missing;
  const item = reader ? await readAttachedPost(store, id, uid, reader)
    : await readPost(store, id, (await store.doc('beta2Posts/' + id).get()).data(), uid);
  if (!item) return missing;
  const media = item.mediaIds[0];
  return { ...available, title: item.body.slice(0, 120), ...(reader && {
    postPreview: {
      author: item.author, placeId: item.placeIds[0], cover: item.trip?.cover ?? null,
      photo: media ? { id: media, count: item.mediaIds.length, description: item.photoDescriptions?.[0],
        location: item.location, publicPost: item.visibility === 'public' && !item.groupId } : undefined,
    },
  }) };
}

async function writeSave(store: Firestore, uid: string, kind: SaveKind, id: string, input: z.infer<typeof saveChange>) {
  const ref = saveRef(store, uid, kind, id);
  if (!input.enabled) {
    await store.runTransaction(async tx => {
      if ((await tx.get(ref)).data()?.kind === kind) tx.delete(ref);
    });
    await reconcileBookmark(store,uid,{kind,id}).catch(()=>undefined);
    return;
  }
  const resolved = await resolveSave(store, uid, kind, id, input.collectionId ?? 'default');
  if (!resolved.available) throw new ApiError(404, 'unavailable');
  await store.runTransaction(async tx => {
    const {row:existing,version}=await readWithConsent(tx,ref,uid,kind==='post' && !input.restoreOnly);
    if (input.restoreOnly && existing && input.collectionId !== existing.collectionId)
      throw new ApiError(409,'bookmark-changed');
    const collectionId = input.collectionId ?? existing?.collectionId ?? 'default';
    if(collectionId!=='default'){
      const target=await tx.get(store.doc('beta2Accounts/'+uid+'/collections/'+collectionId));
      if(!target.exists || target.get('removing'))throw new ApiError(404,'collection-unavailable');
    }
    tx.set(ref, { kind, id, collectionId });
    return {added:!existing,version};
  }).then(async ({added,version})=>{
    if(added && !input.restoreOnly)await Promise.all([
      reconcileBookmark(store,uid,{kind,id},input.display).catch(()=>undefined),
      kind==='post'?confirmedPostAction(store,uid,id,'save',version):undefined,
    ]);
  });
}

function orderedId(uid: string, operationId: string, now = Date.now()) {
  return String(9_999_999_999_999 - now).padStart(13, '0') + '-' + writeKey(uid, operationId);
}

// Request-local only. Missing posts are a valid negative lookup. Guest reads
// have no membership query and use the same visibility and author checks.
async function requestedPost(store: Firestore, id: string, reader: PageReader, snapshot?: FirebaseFirestore.DocumentSnapshot, mediaId?: string) {
  if (snapshot?.ref.path === 'beta2Posts/' + id) return snapshot.data();
  const [parent] = await reader.getAll(...postPlan(store, id, undefined, mediaId));
  return parent.data();
}

const communityQuery = resumeQuery.extend({ questions:z.literal('1').optional(), mode: z.enum(['for-you', 'following', 'private','discovery']).optional(), query:z.string().max(100).optional(), destination:z.string().max(80).optional(), placeId: entityId.optional(), handle: handle.optional(), groupId: entityId.optional(), albumTripId: entityId.optional() });

// A slow storage read cannot extend the lifetime of an earlier permission.
// Both the regular image route and the first feed image use the same gate.
async function recheckPhoto(store:Firestore,uid:string|undefined,postId:string,mediaId:string,
  original:FirebaseFirestore.DocumentData,expected:Buffer|{sha256:string;bytes:number},first=false,fresh=pageReader(store)){
  const [parent,identity,allowed]=await Promise.all([
    fresh.get(store.doc('beta2Posts/'+postId)),
    attachedMediaMetadata(store,mediaId,postId,fresh),
    postVisible(store,fresh,original,uid),
    checkMediaAudience(store,fresh,original.uid,uid),
  ]);
  const current=parent.data();
  if(!allowed || !current || current.withdrawn || current.moderationUntil>Date.now() || current.uid!==original.uid ||
    current.visibility!==original.visibility || current.groupId!==original.groupId ||
    !current.mediaIds?.includes(mediaId) || (first && (current.kind!=='photo'||current.mediaIds[0]!==mediaId)) ||
    (Buffer.isBuffer(expected) ? !matchesAsset(expected,identity) :
      expected.bytes!==identity.bytes || expected.sha256!==identity.sha256))throw new ApiError(404,'unavailable');
}

export async function readCommunityPage(store: Firestore, uid: string | undefined, options: z.infer<typeof communityQuery>, signal?: AbortSignal, board?: FirebaseFirestore.DocumentSnapshot, lead?:LeadPhoto, account?:FirebaseFirestore.DocumentSnapshot) {
  const { mode, placeId, handle: profileHandle, cursor, groupId, albumTripId } = options;
  if(mode==='discovery' && (albumTripId || profileHandle || groupId))throw new ApiError(404,'unavailable');
  if (!uid && mode === 'following') throw new ApiError(401, 'sign-in-required');
  let query: Query = store.collection('beta2Posts');
  if (mode === 'private') {
    if (!uid) throw new ApiError(401, 'sign-in-required');
    if (albumTripId || placeId || profileHandle || groupId) throw new ApiError(404,'unavailable');
    query = query.where('uid','==',uid).where('visibility','==','private');
  }
  if (albumTripId) {
    if (!uid || mode || placeId || profileHandle || groupId) throw new ApiError(404,'unavailable');
    const access = await store.runTransaction(tx=>resolveTripAccess(store,tx,uid,albumTripId),{readOnly:true});
    if (!access || access.role==='VIEWER') throw new ApiError(404,'unavailable');
    query = query.where('albumKey','==',writeKey(uid,'album:'+albumTripId));
  }
  if (groupId) {
    if (placeId || profileHandle || mode || !await inDiscussion(store, store, groupId, uid, board)) throw new ApiError(404, 'unavailable');
    query = query.where('groupId', '==', groupId);
  }
  if (!uid) query = query.where('visibility', '==', 'public');
  if (placeId) query = query.where('placeIds', 'array-contains', placeId);
  if(options.questions){
    if(mode!=='discovery' || !placeId)throw new ApiError(404,'unavailable');
    query=query.where('purpose','==','question');
  }
  if (profileHandle) {
    const target = (await store.doc(`beta2Profiles/${profileHandle}`).get()).data();
    if (!target || target.moderationUntil>Date.now() || (target.groupId && !await inDiscussion(store, store, target.groupId, uid))) return { items: [], nextCursor: null };
    query = query.where('uid', '==', target.uid);
  }
  // A small list can be queried by author. For larger lists a fresh batch of
  // edges for just the current page bounds both the reads and query fan-out.
  // Never treat a truncated set of followed accounts as a complete list.
  const edges = uid && mode === 'following' ? store.collection('beta2Accounts/' + uid + '/following') : null;
  const bounded = process.env.TRIPMATE_BOUNDED_FOLLOWING !== 'off';
  const maxAuthors = 60;
  let following: string[] | null = null;
  if (edges && !(bounded && (profileHandle || placeId))) {
    const probe = edges.select();
    // An exact bounded count avoids loading 61 names just to throw all
    // of them away. Keep the original page strategy and raw cursor.
    const count=bounded && useListQueries(store)
      ? (await edges.limit(maxAuthors+1).count().get()).data().count : undefined;
    signal?.throwIfAborted();
    if(count===0)following=[];
    else if(count===undefined || count<=maxAuthors){
      const authors = await (bounded ? probe.limit(maxAuthors + 1) : probe).get();
      signal?.throwIfAborted();
      if (!bounded || authors.size <= maxAuthors) following = authors.docs.map(doc => doc.id);
    }
  }
  const pageEdges = following === null ? edges : null;
  const sources: Query[] = [];
  if (following && !profileHandle && !placeId) {
    for (let i = 0; i < following.length; i += 30) sources.push(query.where('uid', 'in', following.slice(i, i + 30)));
  } else sources.push(query);
  const authors = following && new Set(following);
  // Keep the 20-row fan-out bound for multi-query following feeds.
  // The client replays cursors when the response omits restoredPages.
  const width=recommendationWidth(options,rankedFeed(),!!uid);
  const adapt=!uid && !cursor && width===8 && process.env.TRIPMATE_COMMUNITY_HEAD!=='off';
  const extra = !cursor && sources.length === 1 ? restoreDepth(width,Number(options.restore??0)) : 0;
  const compact = adapt && process.env.TRIPMATE_COMPACT_FEED!=='off';
  const head = compact ? 4 : width;
  const limit = head + width * extra;
  if(mode==='discovery' && discEnabled()){
    const boundary=await searchPage(uid,'post',options);
    const result=await store.runTransaction(async tx=>{
      const read=()=>readPage(query,boundary.after,limit,tx);
      const page=limit===pageSize && !placeId && !options.questions
        ? await searchWindow(store,tx,query,boundary.after,!!uid,read) : await read();
      const screened=await screen(store,tx,uid,'post',page.rows,!!options.questions);
      const items:z.infer<typeof post>[]=[];
      for(let i=0;i<screened.length;i+=pageSize){
        const window=screened.slice(i,i+pageSize).flatMap(row=>row?.kind==='post'?[row.value]:[]);
        items.push(...discoverPosts(window,options,'screened'));
      }
      return {items,nextCursor:page.nextCursor};
    },{readOnly:true});
    return {...result,nextCursor:await boundary.next(result.nextCursor),...(extra && {restoredPages:extra})};
  }
  // /account?feed=for-you already fetched this exact profile in the current
  // request. The post-transfer recheck still has its own fresh reader.
  const relationships=listReader(store,undefined,uid && account?.ref?.path==='beta2Accounts/'+uid?[account]:[]);
  const opening=!uid && !!lead && width===8 && !cursor && !options.restore &&
    process.env.TRIPMATE_GUEST_PARALLEL!=='off';
  signal?.throwIfAborted();
  // On stable public windows overlap the two independent Firestore calls.
  // The actual query still determines every row. Missing paths are requested
  // normally, and a failed read cannot count as permission to show a post.
  const [pages]=await Promise.all([
    Promise.all(sources.map(source=>readPage(source,cursor,limit))),
    opening?prefetchAuthors(relationships,openingRefs(store)):undefined,
  ]);
  // Firestore can finish a query after the optional account page timed
  // out. Stop before starting further relationship or author lookups.
  signal?.throwIfAborted();
  const sorted = pages.flatMap(p => p.rows).sort((a,b) => a.id < b.id ? -1 : a.id === b.id ? 0 : 1);
  const rows = sorted.slice(0, limit);
  // Keep the raw cursor even when no row survives moderation or follow checks.
  // Firestore decodes nested objects on every data() call. Decode once per post.
  let nextCursor = rows.length === limit ? rows[rows.length-1].id : null;
  const screenRows = (docs: typeof rows) => docs.map(doc => ({id:doc.id,row:doc.data()})).filter(({row}) => {
    if (row.withdrawn === true || row.moderationUntil > Date.now()) return false;
    // distribute is consent for Explore and its image processing only.
    // Community keeps the post's original audience and hide controls.
    if (mode === 'discovery' && row.distribute === false) return false;
    if (albumTripId && row.uid !== uid) return false;
    if (row.groupId && groupId !== row.groupId && !profileHandle && !albumTripId) return false;
    if (row.visibility === 'private' && !row.groupId && row.uid !== uid) return false;
    return !authors || authors.has(row.uid);
  });
  let eligible = screenRows(rows);
  let mixWidth=width;
  // Keep every row through the new raw boundary, including the tail of an
  // expanded opening. Apply all normal visibility and attachment checks below.
  if(compact){
    // Judge the raw prefix on every replay, independently of cursor depth.
    // Stop early for a useful photo. No authorization is inferred from it.
    // If the first cards are sparse, keep the existing travel-focused mix.
    mixWidth=head;
    const openingRows=screenRows(rows.slice(0,head));
    const actionable=openingRows.some(({row})=>row.kind==='photo' && !row.groupId &&
      Array.isArray(row.mediaIds) && row.mediaIds.length && Array.isArray(row.placeIds) && row.placeIds.length);
    for(const size of [width,width*2,width*3]){
      if(actionable || rows.length<mixWidth ||
        (mixWidth>=width && !needsBroaderWindow(screenRows(rows.slice(0,mixWidth)).map(d=>d.row))))break;
      // A restore can already include the last partial page. Reconstruct the
      // original boundary even then, without asking Firestore past the end.
      if(nextCursor){
        const more=await readPage(query,nextCursor,size-mixWidth);
        signal?.throwIfAborted();
        rows.push(...more.rows);
        nextCursor=more.nextCursor;
      }
      mixWidth=size;
    }
    eligible=screenRows(rows);
  }else if(adapt && rows.length>=width && needsBroaderWindow(screenRows(rows.slice(0,width)).map(d=>d.row))){
    // Back must reconstruct exactly the same first chunk (8, 16 or 24)
    // followed by ordinary 8-row chunks. Never rank across page boundaries.
    const sparseMiddle=()=>needsBroaderWindow(screenRows(rows.slice(0,2*width)).map(d=>d.row));
    const fetchSize=extra && !sparseMiddle()?width:2*width;
    if(nextCursor){
      const more=await readPage(query,nextCursor,fetchSize);
      signal?.throwIfAborted();
      rows.push(...more.rows);
    }
    mixWidth=width*(sparseMiddle()?3:2);
    const end=mixWidth+extra*width;
    rows.splice(end);
    nextCursor=rows.length===end?rows.at(-1)!.id:null;
    eligible=screenRows(rows);
  }
  let restoredPages = extra;
  if (pageEdges && !profileHandle && !placeId) {
    // For large following lists a raw window can contain only unrelated
    // posts. Probe up to four more windows in one query, only on a miss.
    // Check membership once per author, before querying hidden-post IDs.
    const followed = async (docs: typeof eligible) => {
      const matches = await Promise.all(docs.map(async doc =>
        await optionalDoc(relationships,pageEdges.doc(doc.row.uid)) ? doc : null));
      signal?.throwIfAborted();
      return matches.filter(doc => doc !== null);
    };
    eligible = await followed(eligible);
    const scanLimit = pageSize * 5;
    if (!eligible.length && nextCursor && rows.length < scanLimit) {
      const probe = await readPage(query, nextCursor, scanLimit - rows.length);
      signal?.throwIfAborted();
      rows.push(...probe.rows);
      nextCursor = probe.nextCursor;
      eligible = await followed(screenRows(probe.rows));
    }
    // Only consume through the first matching window. Back navigation
    // replays any remaining pages if sparse windows changed the boundaries.
    const matched = new Set(eligible.map(doc => doc.id));
    let firstEnd = 0;
    let sparse = false;
    for (let i = 0; i < rows.length; i += pageSize) {
      if (!rows.slice(i, i + pageSize).some(doc => matched.has(doc.id))) sparse = true;
      else if (!firstEnd) firstEnd = i + pageSize;
    }
    if (sparse) {
      restoredPages = 0;
      if (firstEnd && firstEnd <= rows.length) {
        nextCursor = rows[firstEnd - 1].id;
        eligible = eligible.filter(doc => doc.id <= nextCursor!);
      }
    }
  }
  // Hide only on personal timelines. A bookmark, direct link or profile
  // still checks its own visibility rules. Query just this page's IDs.
  const personalized=rankedFeed() && mode==='for-you' && !groupId && !albumTripId && !profileHandle && !placeId;
  const [dismissed,followedIds]=await Promise.all([
    uid && !albumTripId && !profileHandle && (!placeId || mode==='discovery') && mode!=='private'
      ? matchingIds(store,uid,'hiddenPosts',eligible.map(doc=>doc.id)):new Set<string>(),
    uid && personalized?matchingIds(store,uid,'following',eligible.flatMap(({row})=>row.uid===uid?[]:[row.uid])):undefined,
  ]);
  signal?.throwIfAborted();
  const checked=uid && followedIds?{visitor:uid,following:followedIds}:undefined;
  const candidates = await Promise.all(eligible.map(async doc => {
    if (dismissed.has(doc.id)) return null;
    const {row} = doc;
    // pageReader deduplicates per author, including postVisible's follower
    // check. A later page or a different visitor gets a new reader.
    if (pageEdges && (profileHandle || placeId) && !await optionalDoc(relationships,pageEdges.doc(row.uid))) return null;
    // The board request already checked membership once. Only this query
    // has a group equality constraint. Never reuse that grant on other routes.
    if (groupId && row.groupId === groupId && row.visibility === 'private' && !row.withdrawn && !(row.moderationUntil>Date.now())) {
      return doc;
    }
    return await postVisible(store, relationships, row, uid, checked) ? doc : null;
  }));
  signal?.throwIfAborted();
  const visible = candidates.filter(doc => doc !== null);
  // Queue guide heads with author checks. Repeated shares can refer to
  // different versions, so deduplicate snapshots by path, never cards by ID.
  // On a guest recommendation page the media metadata has no viewer
  // dependency. Queue it with the author checks in the same per-request
  // batch. rankFeed still checks attachment, removal and ownership.
  const guestPhotos=!uid && width!==pageSize && !extra ? visible.flatMap(({row})=>
    row.visibility==='public' && row.kind==='photo' && Array.isArray(row.mediaIds)
      ? row.mediaIds.slice(0,5).filter(id=>entityId.safeParse(id).success).map(id=>store.doc('beta2Media/'+id)) : []) : [];
  const [snapshots, cards, labels] = await Promise.all([
    authorSnapshots(store, visible.map(({id,row}) => ({
      uid: row.uid, heartId: row.heartCount ? id : undefined,
    })), uid, relationships, personalized),
    Promise.all(visible.map(({row}) => {
      return row.guideId ? readGuideCard(store, row.guideId, uid, undefined, row.guideVersion, relationships) : null;
    })),
    knownPlaces(store,visible.flatMap(item=>item.row.placeIds??[])),
    relationships.getAll(...guestPhotos),
    // Queue member preferences with the author batch. rankFeed uses the
    // very same reader, so no extra settings read is billed.
    personalized && uid && width!==pageSize
      ? relationships.get(store.doc('beta2Accounts/'+uid+'/settings/community')) : undefined,
    personalized && uid && width!==pageSize && process.env.TRIPMATE_COMMUNITY_HEAD!=='off'
      ? relationships.get(store.doc('beta2Accounts/'+uid)) : undefined,
  ]);
  signal?.throwIfAborted();
  const posts = visible.map((doc, index) => {
    const snapshot = snapshots[index];
    if (!snapshot) return null;
    const visible = projectPost(store, doc.id, doc.row, snapshot, cards[index], uid);
    // Project only public labels for references on this authorized page.
    visible.placeHints = visible.placeIds.flatMap(id => {
      const place = labels.get(id);
      return place ? [placeHint.parse(place)] : [];
    });
    return visible;
  });
  let items=posts.filter(post=>post!==null);
  if(mode==='discovery'){
    const allowed=new Map(items.map(item=>[item.id,item]));
    items=[];
    for(let offset=0;offset<rows.length;offset+=pageSize){
      const window=rows.slice(offset,offset+pageSize).flatMap(row=>allowed.get(row.id)??[]);
      items.push(...discoverPosts(window,options));
    }
  }
  if(personalized){
    // The first filter already removed some rows. Restore empty positions
    // so scrolling and multi-page Back rank identical sets per raw cursor.
    const byId=new Map(items.map(item=>[item.id,item]));
    const ordered=rows.map(row=>byId.get(row.id)??null);
    const authorsById=new Map(visible.map(({id,row})=>[id,String(row.uid)]));
    const rank=(chunk:typeof ordered,size:number)=>rankFeed(store,relationships,uid,chunk,signal,authorsById,size,followedIds,
      uid && process.env.TRIPMATE_SCROLL_READS!=='off' ? id=>writeKey('post',id) : undefined);
    items=mixWidth!==width && ordered.length>mixWidth
      ? [...await rank(ordered.slice(0,mixWidth),mixWidth),...await rank(ordered.slice(mixWidth),width)]
      : await rank(ordered,mixWidth);
    if(opening){
      const ids=items.filter(item=>item.visibility==='public' && !item.groupId).map(item=>item.id);
      guestWindow.set(store,{ids:ids.slice(0,head),expires:Date.now()+30_000});
    }
    // Bind the loader only after all audience, moderation and attachment
    // checks. The page reader already holds this exact attachment's metadata.
    // Match the feed's first album, without skipping a restricted album to
    // preload an unrelated one. Legacy readers only understand row zero.
    const index=lead?.firstAlbum?items.findIndex(item=>item.mediaIds.length):0;
    const first=items[index];
    // Past two text entries the album is likely below the fold. Leave
    // those rows to the normal viewport loader on short visits.
    if(lead && index<=2 && !cursor && !options.restore && first?.kind==='photo' && first.visibility==='public' && !first.groupId){
      const postId=first.id,mediaId=first.mediaIds[0];
      const original=visible.find(doc=>doc.id===postId)?.row;
      if(mediaId && original?.visibility==='public' && original.groupId===undefined && original.mediaIds?.[0]===mediaId){
        lead.index=index;
        lead.load=async stop=>{
          stop.throwIfAborted();
          const identity=await attachedMediaMetadata(store,mediaId,postId,relationships);
          if(lead.offer && identity.edition && identity.edition.uid===original.uid && isEditorial(original.uid) &&
            (lead.offer!=='seal' || !uid))lead.edition={postId,mediaId};
          const started=performance.now();
          const slot=regionalPreview(postId,mediaId,identity);
          // Keep the same origin promise on a timeout, late miss or
          // failed validation. A second reader may also be using its bytes.
          let origin:ReturnType<typeof readAttachedMedia>|undefined;
          let originStart:number|undefined;
          const start=()=>{
            originStart??=performance.now();
            return origin??=readAttachedMedia(store,mediaId,postId,relationships,true,'cover',stop);
          };
          const preview=await slot?.read({start,signal:stop});
          const lookedUp=performance.now();
          stop.throwIfAborted();
          if(preview){
            await recheckPhoto(store,uid,postId,mediaId,original,identity,true);
            stop.throwIfAborted();
            workload?.cover(true,false,lookedUp-started,0,performance.now()-lookedUp,preview.length,!!origin);
            return {preview};
          }
          const file=await start();
          const loaded=performance.now();
          stop.throwIfAborted();
          await recheckPhoto(store,uid,postId,mediaId,original,file.bytes,true);
          stop.throwIfAborted();
          const from=originStart??lookedUp;
          workload?.cover(false,file.waited,from-started,loaded-from,performance.now()-loaded,
            (file.preview??file.bytes).length);
          // A previous regional lookup may have timed out while a verified
          // local file became ready. Repair only after a fresh grant and
          // a definite cache miss (checked inside save).
          if(file.preview && (file.waited || fastCover()))slot?.save(file.preview);
          return file;
        };
      }
    }
  }
  return { items, nextCursor, ...(restoredPages && { restoredPages }) };
}

// Community needs the full set of names to disambiguate tags, but not the
// opening hours, research notes or search metadata for each place.
const feedPlaceLimit = 256;
const feedPlaces = z.object({
  items: z.array(placeSchema.pick({
    id: true, name: true, category: true, photo: true, coordinates: true,
    destination: true, region: true, country: true, countryCode: true, timezone: true,
  })).max(feedPlaceLimit),
  nextCursor: z.null(),
});

// A grid can show several albums at once. Only exact, already-authorized
// first photos go through this bounded transfer. The client treats a
// zero-length slot as unavailable and -1 as "use the normal media route".
const previewBatch=z.object({items:z.array(z.object({postId:entityId,mediaId:entityId,feed:z.literal(true).optional()}).strict()).min(1).max(6)}).strict();

export async function readPreviewBatch(store:Firestore,uid:string,items:z.infer<typeof previewBatch>['items']){
  const reader=listReader(store);
  const downloads=await Promise.all(items.map(async ({postId,mediaId,feed})=>{
    try{
      if(process.env.TRIPMATE_SCROLL_READS!=='off'){
        const ready=await preparedPublicFile(store,mediaId,postId,feed);
        if(ready)return {postId,mediaId,prepared:ready};
        const path=hints.get(store)?.get(postId);
        if(path && path.expires>Date.now() && path.mediaIds[0]===mediaId && isEditorial(path.uid) &&
           (archivePaths.get(store)?.get(writeKey(uid,postId+'/'+mediaId))??0)>Date.now()){
          const prepared=await archiveCandidate(store,mediaId,postId,path.uid,feed);
          if(prepared)return {postId,mediaId,prepared};
        }
      }
      const original=(await reader.get(store.doc('beta2Posts/'+postId))).data();
      if(!original || original.mediaIds?.[0]!==mediaId)return null;
      const post=await readPost(store,postId,original,uid,reader,'reference',mediaId);
      if(!post || post.mediaIds[0]!==mediaId)return null;
      const identity=await attachedMediaMetadata(store,mediaId,postId,reader);
      if(!Number.isSafeInteger(identity.bytes) || identity.bytes<1 || identity.bytes>600*1024)return 'single' as const;
      const file=await readAttachedMedia(store,mediaId,postId,reader,post.visibility==='public' && !post.groupId,feed?'strip-cover':false);
      return {bytes:file.bytes,preview:file.preview,postId,mediaId,original};
    }catch(error){
      if(error instanceof ApiError && error.status===404)return null;
      if(error instanceof ApiError && error.code==='media-unavailable')return 'single' as const;
      throw error;
    }
  }));
  // A fast file may have waited for five slower ones. Recheck every parent,
  // exact byte identity, account, relationship and block AFTER the last byte.
  const checked=await store.runTransaction(async tx=>{
    const fresh=listReader(store,tx);
    return Promise.all(downloads.map(async result=>{
      if(!result || result==='single')return result;
      const {postId,mediaId}=result;
      try{
        if(result.prepared){
          // All storage work in the group has now finished. No old grant
          // or mutable post state can cross the wait for a slower sibling.
          const row=(await fresh.get(store.doc('beta2Posts/'+postId))).data();
          if(!row || row.mediaIds?.[0]!==mediaId)return null;
          const [post,viewer]=await Promise.all([
            readPost(store,postId,row,uid,fresh,'reference',mediaId),
            fresh.get(store.doc('members/'+uid)),
          ]);
          if(!post || viewer.get('enabled')!==true || viewer.get('status')==='disabling' ||
            viewer.get('sandboxSynthetic')===true)return null;
          if(row.groupId!==undefined || row.visibility!=='public')return 'single' as const;
          const identity=await attachedMediaMetadata(store,mediaId,postId,fresh);
          if(identity.edition && identity.edition.uid!==row.uid)return null;
          if(identity.bytes>600*1024)return 'single' as const;
          return result.prepared(identity) ?? 'single' as const;
        }
        const {bytes,original}=result;
        await recheckPhoto(store,uid,postId,mediaId,original,bytes,false,fresh);
        return {bytes,preview:result.preview};
      }catch(error){
        if(error instanceof ApiError && error.status===404)return null;
        throw error;
      }
    }));
  },{readOnly:true});
  // Negative WebP lengths below -1 identify the exact same derivative
  // as the single feed route. Only opted-in slots may receive one.
  const lengths=checked.map(file=>file==='single'?-1:file?.preview?-file.preview.length:file?.bytes.length??0);
  return Buffer.concat([Buffer.from(JSON.stringify(lengths)+'\n'),...checked.flatMap(f=>f && f!=='single'?[f.preview??f.bytes]:[])]);
}

export function registerCommunity({ app, db, member, browse, browsePost }: ApiScope & { browsePost: ApiScope['browse'] }) {
  app.openapi(createRoute({
    method:'post',path:'/v1/saved/previews',middleware:[member] as const,security:bearer,
    request:{body:jsonBody(previewBatch)},
    responses:{200:{description:'Read only. JSON byte lengths, LF, WebP files in order. Positive for original, 0 denied, -1 use individual route, below -1 absolute length for an opted-in feed preview.',
      content:{'application/octet-stream':{schema:z.string().openapi({format:'binary'})}}}},
  }),async c=>{
    if(process.env.TRIPMATE_PREVIEW_BATCH==='off')throw new ApiError(404,'unavailable');
    const data=await readPreviewBatch(db(),c.get('actor').uid,c.req.valid('json').items);
    c.header('Cache-Control','private, no-store');
    return c.body(data,200,{'content-type':'application/octet-stream'});
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/place-areas',
    responses: responses(z.object({ items: z.array(placeHint.pick({ destination: true, region: true })) }), 'Catalog destinations grouped by region'),
  }), c => {
    const areas = new Map<string, { destination: string; region: string }>();
    for (const { destination, region } of catalog.values()) areas.set(region + '/' + destination, { destination, region });
    return c.json({ items: [...areas.values()].sort((a, b) => a.destination.localeCompare(b.destination, 'vi')) }, 200);
  });
  const directory = responses(pageOf(discoverySchema), 'Destination catalog with optional editorial matches');
  app.openapi(createRoute({
    method: 'get', path: '/v1/places',
    // The hosting layer compresses ordinary application/json but sends this
    // vendor type as-is. Negotiate gzip only for the public feed projection.
    middleware: [compress({
      encoding: 'gzip', contentTypeFilter: type => type.split(';')[0] === feedPlacesRepresentation,
    })] as const,
    request: { query: z.object({ query: z.string().max(100).optional(), destination: z.string().max(80).optional(), cursor: entityId.optional(), discovery:z.enum(['1','places']).optional() }) },
    responses: { ...directory, 200: { ...directory[200], content: {
      ...directory[200].content, [feedPlacesRepresentation]: { schema: feedPlaces },
    } } },
  }), async c => {
    const { query, destination, cursor, discovery } = c.req.valid('query');
    const atlas=adminEnabled()?await readAtlas(db()):undefined;
    const places=atlas?catalogView(atlas,!query && !destination && !discovery):catalog;
    const items=discoverPlaces(query,destination,!!discovery,places).filter(item=>discovery!=='places'||!item.match);
    c.header('Vary', 'Origin, Accept');
    // Preserve the existing cursor protocol for filtered or larger catalogs.
    if (c.req.header('accept') === feedPlacesRepresentation && !new URL(c.req.url).search && items.length <= feedPlaceLimit) {
      return c.json(feedPlaces.parse({ items, nextCursor: null }), 200, { 'content-type': feedPlacesRepresentation });
    }
    const index = cursor ? items.findIndex(item => item.id===cursor) : -1;
    const remaining = cursor && index<0 ? [] : items.slice(index+1);
    // Pickers collect public facts for the full map. Bound their round trips
    // independently of Explore, where we page by what is visible on screen.
    const size=!discovery && !query && !destination ? 64 : pageSize;
    return c.json({items:remaining.slice(0,size), nextCursor:remaining.length>size?remaining[size-1].id:null},200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/places/{placeId}',
    request: { params: z.object({ placeId: entityId }) },
    responses: responses(detailSchema, 'Place facts, sources and local suggestions'),
  }), async c => {
    const id=c.req.valid('param').placeId;
    if(id.startsWith('world-')){
      const place=catalog.get(id)??await knownPlace(db(),id);
      if(!place)throw new ApiError(404,'unavailable');
      return c.json({...placeDetail(place),evidence:publicEvidence(new Map(),id)},200);
    }
    if (!catalog.has(id)) throw new ApiError(404, 'unavailable');
    const atlas=adminEnabled()?await readAtlas(db()):new Map();
    return c.json({...placeDetail(publicPlace(atlas,id),catalogView(atlas)),
      ...(placeOffers() && {placeOffers:true as const})}, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/places/{placeId}/reviews', middleware: [browse] as const, security: browseSecurity,
    request: { params: z.object({ placeId: entityId }), query: resumeQuery },
    responses: responses(restorablePageOf(placeReview).extend({ ownReview: ownReview.nullable().optional() }), 'Visible reviews for the canonical place'),
  }), async c => {
    const { placeId } = c.req.valid('param');
    if (!await knownPlace(db(),placeId)) throw new ApiError(404, 'unavailable');
    const store = db();
    const uid = c.get('actor')?.uid;
    // The document ID is a Firebase UID. Do not expose it via the pagination cursor.
    const { cursor, restore } = c.req.valid('query');
    const extra = cursor ? 0 : Number(restore ?? 0);
    const limit = pageSize * (1 + extra);
    const query = store.collection(`beta2PlaceReviews/${placeId}/entries`).orderBy('publicId').limit(limit);
    // The editor must not depend on where a reviewer sorts in a public page.
    const [page, personal] = await Promise.all([
      (cursor ? query.startAfter(cursor) : query).get(),
      uid && !cursor ? store.doc(`beta2PlaceReviews/${placeId}/entries/${uid}`).get() : undefined,
    ]);
    const authors = await enabledAuthors(store, page.docs.map(row => row.id), uid, listReader(store));
    const results = page.docs.map((row, index) => {
      const author = row.get('moderationUntil')>Date.now()?null:authors[index];
      const { stars, text, visitLength, updatedAt } = row.data();
      return author ? placeReview.parse({ mine:uid===row.id?true:undefined, stars, text, visitLength, updatedAt, author, id: writeKey(row.id, placeId) }) : null;
    });
    const nextCursor = page.size === limit ? writeKey(page.docs[limit - 1].id, placeId) : null;
    const mine = personal?.get('publicId')?personal.data():undefined;
    return c.json({ items: results.filter(row => row !== null), nextCursor, ...(extra && { restoredPages: extra }),
      ...(personal && { ownReview: mine ? ownReview.parse({ stars: mine.stars, text: mine.text, visitLength: mine.visitLength, updatedAt: mine.updatedAt }) : null }),
    }, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/places/{placeId}/review', middleware: [member] as const, security: bearer,
    request: { params: z.object({ placeId: entityId }), body: jsonBody(reviewChange) },
    responses: responses(acknowledgement, 'Actor review created or updated for this place'),
  }), async c => {
    const { placeId } = c.req.valid('param');
    if (!await knownPlace(db(),placeId)) throw new ApiError(404, 'unavailable');
    const uid = c.get('actor').uid;
    const store = db();
    const ref = store.doc(`beta2PlaceReviews/${placeId}/entries/${uid}`);
    const { baseUpdatedAt, ...input } = c.req.valid('json');
    await store.runTransaction(async tx => {
      const row=(await tx.get(ref)).data();
      const prior=row?.publicId?row:undefined;
      if (baseUpdatedAt !== undefined && baseUpdatedAt !== (prior?.updatedAt ?? null)) {
        // Repeating a successful write after losing its response is harmless.
        if (prior && prior.text === input.text && prior.stars === input.stars &&
          (input.visitLength === undefined || prior.visitLength === input.visitLength)) return;
        throw new ApiError(409, 'conflict');
      }
      const updatedAt = Math.max(Date.now(), (prior?.updatedAt ?? 0) + 1);
      tx.set(ref, { ...input, publicId: writeKey(uid, placeId), updatedAt }, { merge: true });
      tx.set(exportEntry(store, uid, 'reviews', ref), { kind: 'reviews', path: ref.path });
    });
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/community', middleware: [browse] as const, security: browseSecurity,
    request: { query: communityQuery },
    responses: feedResponses(restorablePageOf(post), 'Visible community posts'),
  }), async c => {
    c.header('Cache-Control','private, no-store');
    c.header('Vary','Origin, Accept');
    const lead=requestLead(c.req.raw,'mode');
    const page=await readCommunityPage(db(), c.get('actor')?.uid, c.req.valid('query'), undefined, c.get('boardSnapshot'),lead);
    const stream=leadStream(page,lead,c.req.raw.signal);
    return stream?c.body(stream,200,{'content-type':leadFeedRepresentation}):c.json(page,200);
  });
  app.openapi(createRoute({
    method:'delete',path:'/v1/places/{placeId}/review',middleware:[member] as const,security:bearer,
    request:{params:z.object({placeId:entityId}),query:z.object({baseUpdatedAt:z.string().regex(/^\d{1,16}$/)})},
    responses:responses(acknowledgement,'Remove only the signed-in author’s matching review'),
  }),async c=>{
    const {placeId}=c.req.valid('param');
    const version=Number(c.req.valid('query').baseUpdatedAt);
    if(!await knownPlace(db(),placeId))throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid,store=db();
    const ref=store.doc('beta2PlaceReviews/'+placeId+'/entries/'+uid);
    await store.runTransaction(async tx=>{
      const current=await tx.get(ref);
      if(!current.exists || !current.get('publicId'))return;
      if(current.get('updatedAt')!==version)throw new ApiError(409,'conflict');
      if(current.get('moderationUntil')>Date.now()){
        tx.set(ref,{moderationUntil:current.get('moderationUntil'),moderationCase:current.get('moderationCase')??null});
      }else tx.delete(ref);
      tx.delete(exportEntry(store,uid,'reviews',ref));
    });
    return c.json({ok:true as const},200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/community', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(postBody) },
    responses: responses(created, 'Published post'),
  }), async c => {
    const store = db();
    const uid = c.get('actor').uid;
    const input = c.req.valid('json');
    await ensurePlaces(store,input.placeIds);
    const intent = store.doc(`beta2Accounts/${uid}/receipts/post-${input.operationId}`);
    const current = (await intent.get()).data();
    if (current) {
      if (current.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
      return c.json({ id: String(current.id) }, 200);
    }
    if(input.sharedVisit && process.env.TRIPMATE_SHARED_VISIT==='off')throw new ApiError(422,'visit-unavailable');
    if (input.purpose && process.env.TRIPMATE_POST_PURPOSE === 'off') throw new ApiError(422, 'purpose-unavailable');
    const owner = await enabledAuthor(store, uid);
    if (!owner) throw new ApiError(403, 'onboarding-required');
    const publicAlbum = input.visibility === 'public' && !input.groupId;
    const assets = await mediaForPost(store, uid, input.operationId, input.mediaIds, publicAlbum);
    const now = Date.now();
    const id = orderedId(uid, input.operationId, now);
    const result = await store.runTransaction(async tx => {
      const existing = (await tx.get(intent)).data();
      if (existing) {
        if (existing.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
        return String(existing.id);
      }
      await checkPosting(store,tx,uid);
      // Read the current publication in the write transaction. Never fall back to a historical
      // version when the guide was edited or withdrawn after the writer opened the preview.
      const card = input.guideId ? await readGuideCard(store,input.guideId,uid,uid,undefined,pageReader(tx)) : null;
      if(input.guideId && (!card || (input.guideVersion!==undefined && card.version!==input.guideVersion)))
        throw new ApiError(422,'guide-unavailable');
      if (assets.length) {
        const current = await tx.getAll(...assets.map(asset => asset.ref));
        if (current.some((asset, index) => {
          const row = asset.data();
          const { identity } = assets[index];
          return !row || row.retiring || row.removedAt || row.postId || row.storyId ||
            row.uid !== uid || row.scope !== 'post' || row.targetId !== input.operationId ||
            row.bytes !== identity.bytes || row.sha256 !== identity.sha256;
        })) {
          throw new ApiError(409, 'media-slot-in-use');
        }
      }
      if (input.albumTripId) {
        const access=await resolveTripAccess(store,tx,uid,input.albumTripId);
        if(!access || access.role==='VIEWER' || access.trip.state!=='OPEN') throw new ApiError(404,'unavailable');
      }
      const tagged = await mentionRecipients(store, tx, uid, input);
      if (input.groupId) {
        const group = store.doc('beta2Threads/' + input.groupId);
        const thread = (await tx.get(group)).data();
        if (!thread?.tripId || !Array.isArray(thread.people) || !thread.people.includes(uid)) throw new ApiError(404, 'unavailable');
        if (!thread.hasPosts) tx.update(group, { hasPosts: true });
      }
      const published={
        ...(input.distribute!==undefined && {distribute:input.distribute}),
        ...(input.lockCover!==undefined && {lockCover:input.lockCover}),
        ...(input.groupId && { groupId: input.groupId }),
        ...(input.albumTripId && {albumKey:writeKey(uid,'album:'+input.albumTripId)}),
        ...(input.sequence && {sequence:input.sequence}),
        ...(input.experience && {experience:input.experience}),
        ...(input.estimate && {estimate:input.estimate}),
        ...(input.purpose && { purpose: input.purpose }),
        ...(input.sharedVisit && {sharedVisit:input.sharedVisit}),
        uid, createdAt: now, body: input.body, ...(input.location && { location: input.location }), kind: input.kind, visibility: input.visibility, placeIds: input.placeIds,
        ...(input.photoDescriptions && { photoDescriptions: input.photoDescriptions }),
        // Only single-photo cards use a natural aspect ratio. Record it
        // from the validated WebP without another read on feed requests.
        ...(assets.length === 1 && { photoSize: assets[0].size }),
        mediaIds: input.mediaIds, guideId: card?.id ?? null, guideVersion: card?.version ?? null, withdrawn: false,
      };
      tx.create(store.doc(`beta2Posts/${id}`),published);
      if(!input.groupId && !input.albumTripId && !card && input.visibility==='public')schedule(store,tx,'post',id,published);
      for (const recipient of tagged) {
        tx.create(store.doc('beta2Accounts/' + recipient + '/notifications/' + writeKey(id,'mention')), {
          type: 'mention', targetId: id, read: false, createdAt: now,
        });
      }
      for (const asset of assets) tx.update(asset.ref, { postId: id });
      tx.create(intent, { id, digest: digest(input), createdAt: now });
      return id;
    });
    if (publicAlbum && result === id) rememberPublishedAlbum(store, id, assets,
      input.kind==='photo' && !input.albumTripId && !input.guideId);
    return c.json({ id: result }, 200);
  });
  app.openapi(createRoute({
    method:'get',path:'/v1/account/hidden-posts',middleware:[member] as const,security:bearer,
    request:{query:pageQuery},responses:responses(pageOf(hiddenPost),'Current actor’s hidden feed entries with authorized bylines'),
  }),async c=>{
    const store=db(),uid=c.get('actor').uid;
    const base=store.collection('beta2Accounts/'+uid+'/hiddenPosts');
    const result=await store.runTransaction(async transaction=>{
      const page=await readPage(base,c.req.valid('query').cursor,pageSize,transaction);
      const reader=pageReader(transaction);
      const items=await Promise.all(page.rows.map(async doc=>{
        const post=await readAttachedPost(store,doc.id,uid,reader,'reference');
        const {version,since}=doc.data();
        return hiddenPost.parse({id:doc.id,version,since,handle:post?.author.handle});
      }));
      return {items,nextCursor:page.nextCursor};
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method:'put',path:'/v1/posts/{postId}/hidden',middleware:[member] as const,security:bearer,
    request:{params:postParams,body:jsonBody(feedDismissal)},responses:responses(acknowledgement.extend({current:z.boolean()}),'Change only this actor’s feed preference'),
  }),async c=>{
    const store=db(),uid=c.get('actor').uid;
    const {postId}=c.req.valid('param'),input=c.req.valid('json');
    const account=store.doc('beta2Accounts/'+uid);
    const entry=account.collection('hiddenPosts').doc(postId);
    const receipt=account.collection('receipts').doc('feed-'+input.operationId);
    const fingerprint=digest({postId,...input});
    const currentIntent=await store.runTransaction(async tx=>{
      const [prior,current]=await tx.getAll(receipt,entry);
      if(prior.exists){
        if(prior.get('digest')!==fingerprint)throw new ApiError(409,'changed-intent');
        return input.hidden?current.get('version')===input.operationId:!current.exists;
      }
      if(input.hidden){
        if(process.env.TRIPMATE_HIDE_POSTS==='off')throw new ApiError(409,'hide-disabled');
        const post=await readAttachedPost(store,postId,uid,pageReader(tx),'reference');
        if(!post)throw new ApiError(404,'unavailable');
        if(post.canDelete)throw new ApiError(403,'role-denied');
        if(current.exists)throw new ApiError(409,'hidden-changed');
        tx.create(entry,{version:input.operationId,since:Date.now()});
      }else{
        if(!current.exists || current.get('version')!==input.previous)throw new ApiError(409,'hidden-changed');
        tx.delete(entry);
      }
      tx.create(receipt,{digest:fingerprint,createdAt:Date.now()});
      return true;
    });
    return c.json({ok:true as const,current:currentIntent},200);
  });
  const watching=(store:Firestore,uid:string)=>store.collection('beta2Accounts/'+uid+'/watchedQuestions');
  function watchVersion(doc:FirebaseFirestore.DocumentSnapshot){
    // Older pointers stored a timestamp only.
    return String(doc.get('version')??writeKey(doc.id,String(doc.get('since'))));
  }
  async function visibleQuestion(store:Firestore,uid:string,id:string,reader:PageReader) {
    const row=(await reader.get(store.doc('beta2Posts/'+id))).data();
    if(row?.purpose!=='question')return null;
    return readPost(store,id,row,uid,reader,'reference');
  }
  app.openapi(createRoute({
    method:'get',path:'/v1/posts/{postId}/watch',middleware:[member] as const,security:bearer,
    request:{params:postParams},responses:responses(watchState,'My question subscription'),
  }),async c=>{
    const uid=c.get('actor').uid,id=c.req.valid('param').postId,store=db();
    if(!await visibleQuestion(store,uid,id,pageReader(store)))throw new ApiError(404,'unavailable');
    const pointer=await watching(store,uid).doc(id).get();
    return c.json({enabled:pointer.exists,version:pointer.exists?watchVersion(pointer):null},200);
  });
  app.openapi(createRoute({
    method:'put',path:'/v1/posts/{postId}/watch',middleware:[member] as const,security:bearer,
    request:{params:postParams,body:jsonBody(watchChange)},responses:responses(watchState,'Set my question subscription'),
  }),async c=>{
    const uid=c.get('actor').uid,id=c.req.valid('param').postId,store=db();
    const input=c.req.valid('json'),ref=watching(store,uid).doc(id);
    const receipt=store.doc('beta2Accounts/'+uid+'/receipts/watch-'+input.operationId);
    const fingerprint=digest({id,...input});
    const state=await store.runTransaction(async tx=>{
      const [current,prior]=await tx.getAll(ref,receipt);
      if(input.enabled && !await visibleQuestion(store,uid,id,pageReader(tx)))throw new ApiError(404,'unavailable');
      const version=current.exists?watchVersion(current):null;
      if(prior.exists){
        if(prior.get('digest')!==fingerprint)throw new ApiError(409,'changed-intent');
        // A delayed retry never restores a pointer removed by another tab.
        return {enabled:current.exists,version};
      }
      if(input.enabled){
        if(current.exists)throw new ApiError(409,'conflict');
        tx.create(ref,{since:Date.now(),version:input.operationId});
      }else{
        // Only remove this exact subscription, even after source withdrawal.
        if(input.previous!==version)throw new ApiError(409,'conflict');
        tx.delete(ref);
      }
      tx.create(receipt,{digest:fingerprint,createdAt:Date.now()});
      return {enabled:input.enabled,version:input.enabled?input.operationId:null};
    });
    return c.json(state,200);
  });
  app.openapi(createRoute({
    method:'get',path:'/v1/account/questions',middleware:[member] as const,security:bearer,
    request:{query:pageQuery},responses:responses(pageOf(watchedQuestion),'My questions with a recent visible reply'),
  }),async c=>{
    const uid=c.get('actor').uid,store=db(),{cursor}=c.req.valid('query');
    const result=await store.runTransaction(async tx=>{
      const reader=listReader(store,tx);
      const page=await readPage(watching(store,uid),cursor,8,tx);
      // One preference query per page. A hidden post can still be opened
      // directly, but neither its question nor a reply belongs in this list.
      const hidden=page.rows.length ? await tx.get(store.collection('beta2Accounts/'+uid+'/hiddenPosts')
        .where(FieldPath.documentId(),'in',page.rows.map(row=>row.id)).select()) : null;
      const omitted=new Set(hidden?.docs.map(row=>row.id));
      // References only. Read a bounded sample after checking access to the parent.
      const items=await Promise.all(page.rows.map(async doc=>{
        const id=doc.id;
        const question=omitted.has(id)?null:await visibleQuestion(store,uid,id,reader);
        const version=watchVersion(doc);
        if(!question)return {id,version};
        const sample=await readPage(store.collection('beta2Posts/'+id+'/comments'),undefined,3,tx);
        const active=sample.rows.filter(r=>!r.get('withdrawn'));
        const authors=await enabledAuthors(store,active.map(r=>r.get('uid')),uid,reader);
        const index=authors.findIndex(Boolean);
        const reply=index<0?undefined:comment.parse({...active[index].data(),id:active[index].id,author:authors[index]});
        return watchedQuestion.parse({id,version,question,reply});
      }));
      return {items,nextCursor:page.nextCursor};
    },{readOnly:true});
    return c.json(result,200);
  });

  app.openapi(createRoute({
    method: 'put', path: '/v1/posts/{postId}/heart', middleware: [member] as const, security: bearer,
    request: { params: postParams, body: jsonBody(toggle) },
    responses: responses(heartState, 'Current viewer reaction and total'),
  }), async c => {
    const store = db();
    const uid = c.get('actor').uid;
    const id = c.req.valid('param').postId;
    const { enabled } = c.req.valid('json');
    const ref = store.doc('beta2Posts/' + id);
    const reaction = store.doc(`beta2Accounts/${uid}/hearts/${id}`);
    const result = await reactionTurn(store, id, waited => store.runTransaction(async tx => {
      // A queued caller may have lost membership since the middleware ran.
      // Recheck inside the transaction, without sharing any reader across retries.
      const reader = pageReader(tx);
      const [postDoc, existing, membership] = await reader.getAll(ref, reaction,
        ...(waited ? [store.doc('members/' + uid)] : []));
      if (waited) {
        const actor = membership.data();
        if (actor?.enabled !== true || actor.status === 'disabling' || actor.sandboxSynthetic === true)
          throw new ApiError(403,'account-unavailable');
      }
      const row = postDoc.data();
      if (!row || !await postVisible(store, reader, row, uid)) throw new ApiError(404,'unavailable');
      const [denied, member] = await Promise.all([
        blocked(store, reader, row.uid, uid),
        reader.get(store.doc('members/' + row.uid)),
      ]);
      const author = member.data();
      if (denied || author?.enabled !== true || author.status === 'disabling') throw new ApiError(404,'unavailable');
      let heartCount = row.heartCount ?? 0;
      if (existing.exists !== enabled) {
        heartCount = Math.max(0, heartCount + (enabled ? 1 : -1));
        tx.update(ref, {heartCount});
        if (enabled) tx.create(reaction, { createdAt: Date.now() });
        else tx.delete(reaction);
      }
      return { hearted: enabled, heartCount };
    }));
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/posts/{postId}', middleware: [browsePost] as const, security: browseSecurity,
    request: { params: postParams, query:z.object({placeId:entityId.optional(),photoId:entityId.optional(),reader:z.literal('1').optional()}) },
    responses: responses(post, 'Visible post, optionally bound to a place and photo'),
  }), async c => {
    const store = db();
    const id = c.req.valid('param').postId;
    const reader = c.get('postReader') ?? pageReader(store);
    const result = await readPost(store, id, await requestedPost(store, id, reader, c.get('postSnapshot')), c.get('actor')?.uid, reader);
    const {placeId,photoId,reader:article}=c.req.valid('query');
    const labels=await knownPlaces(store,result?.placeIds??[]);
    if (!result || (placeId && (!labels.has(placeId) || !result.placeIds.includes(placeId))) ||
        (photoId && !result.mediaIds.includes(photoId))) throw new ApiError(404, 'unavailable');
    if(article)result.placeHints=result.placeIds.flatMap(id=>{
      const place=labels.get(id);
      return place?[placeHint.parse(place)]:[];
    });
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method:'patch',path:'/v1/posts/{postId}',middleware:[member] as const,security:bearer,
    request:{params:postParams,body:jsonBody(postEdit)},
    responses:responses(acknowledgement,'Owner edited a caption or audience at the expected revision'),
  }),async c=>{
    const uid=c.get('actor').uid,store=db();
    const {postId}=c.req.valid('param'),input=c.req.valid('json');
    const ref=store.doc('beta2Posts/'+postId);
    const receipt=store.doc('beta2Accounts/'+uid+'/receipts/edit-post-'+input.operationId);
    const fingerprint=digest({postId,...input});
    await store.runTransaction(async tx=>{
      const [snapshot,prior]=await tx.getAll(ref,receipt);
      const row=snapshot.data();
      if(!row || row.uid!==uid || row.withdrawn || !await postVisible(store,tx,row,uid))throw new ApiError(404,'unavailable');
      if(prior.exists){
        if(prior.get('digest')!==fingerprint)throw new ApiError(409,'changed-intent');
        return;
      }
      if(process.env.TRIPMATE_POST_EDITS==='off')throw new ApiError(409,'edit-disabled');
      if((row.revision??0)!==input.baseRevision)throw new ApiError(409,'post-changed');
      const {credit}=postCaption({body:row.body,mediaIds:row.mediaIds??[]});
      const body=credit?input.body+'\n\n📷 '+credit:input.body;
      if(body.length>4000)throw new ApiError(422,'post-body-long');
      if((row.kind==='status' || row.purpose || credit) && !input.body)throw new ApiError(422,'post-body-required');
      const audience=row.visibility==='members'?'followers':row.visibility;
      if(!['private','followers','public'].includes(audience))throw new ApiError(409,'post-changed');
      if(row.groupId && input.visibility!=='private')throw new ApiError(403,'role-denied');
      const widening=widensAudience(audience,input.visibility);
      if(widening){
        // An album is a separate source. Never expose a private album or
        // someone else's replies to a larger audience through an edit.
        if(row.albumKey)throw new ApiError(409,'album-visibility');
        if(!input.confirmWiderAudience)throw new ApiError(422,'audience-confirmation');
        const replies=await tx.get(ref.collection('comments').limit(1).select());
        if(!replies.empty)throw new ApiError(409,'replies-visibility');
      }
      const sequence=widening?null:input.sequence;
      if(input.sequence && (widening || row.kind==='trip' || row.purpose || input.sequence.stops.length!==row.placeIds.length ||
        input.sequence.stops.some((stop,i)=>stop.placeId!==row.placeIds[i])))throw new ApiError(422,'invalid-sequence');
      const changedSequence=sequence!==undefined && !isDeepStrictEqual(sequence,row.sequence??null);
      const experience=widening?null:input.experience;
      if(input.experience && (widening || row.kind==='trip' || (input.experience.kind==='review'?row.purpose!=='review':!!row.purpose))){
        throw new ApiError(422,'invalid-experience');
      }
      if((experience===undefined?row.experience:experience) && !input.body)throw new ApiError(422,'post-body-required');
      const changedExperience=experience!==undefined && !isDeepStrictEqual(experience,row.experience??null);
      if(input.estimate && (widening || row.kind==='trip'))throw new ApiError(422,'invalid-estimate');
      const estimate=widening?null:input.estimate;
      const changed=estimate!==undefined && !isDeepStrictEqual(estimate,row.estimate??null);
      const distribute=input.distribute??row.distribute??true;
      const lockCover=input.lockCover??row.lockCover??true;
      const changedDistribution=distribute!==(row.distribute??true) || lockCover!==(row.lockCover??true);
      if(body!==row.body || audience!==input.visibility || changed || changedExperience || changedSequence || changedDistribution){
        schedule(store,tx,'post',ref.id,{...row,distribute,visibility:input.visibility,revision:input.baseRevision+1});
        tx.update(ref,{body,...(changedDistribution && {distribute,lockCover}),visibility:input.visibility,revision:input.baseRevision+1,editedAt:Date.now(),
          ...(changedSequence && {sequence:sequence??FieldValue.delete()}),
          ...(changedExperience && {experience:experience??FieldValue.delete()}),
          ...(changed && {estimate:estimate??FieldValue.delete()}),
          // A broader audience was not part of the original visit declaration.
          ...(widening && row.sharedVisit && {sharedVisit:FieldValue.delete()})});
      }
      tx.create(receipt,{digest:fingerprint,createdAt:Date.now()});
    });
    forgetPostPaths(store,postId);
    return c.json({ok:true as const},200);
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
      schedule(store,tx,'post',ref.id);
      return Array.isArray(row.mediaIds) ? row.mediaIds as string[] : [];
    });
    forgetPostPaths(store, ref.id);
    const results = await Promise.allSettled(media.map(id => retireMedia(store, id, uid, ref.id)));
    const pending = results.filter(result => result.status === 'rejected').length;
    if (pending) console.warn(JSON.stringify({ event: 'media-cleanup-pending', count: pending, requestId: c.get('requestId') }));
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/posts/{postId}/comments', middleware: [browsePost] as const, security: browseSecurity,
    request: { params: postParams, query: resumeQuery.extend({preview:z.literal('1').optional()}) },
    responses: responses(restorablePageOf(comment), 'Visible discussion'),
  }), async c => {
    const store = db();
    const id = c.req.valid('param').postId;
    const uid = c.get('actor')?.uid;
    const base = store.doc(`beta2Posts/${id}`);
    const reader = c.get('postReader') ?? pageReader(store);
    const parent=await readPost(store, id, await requestedPost(store, id, reader, c.get('postSnapshot')), uid, reader, 'reference');
    if (!parent) throw new ApiError(404, 'unavailable');
    const { cursor, restore } = c.req.valid('query');
    const extra = cursor ? 0 : Number(restore ?? 0);
    const preview=c.req.valid('query').preview==='1' && !extra && !cursor;
    const page = await readPage(base.collection('comments'), cursor, preview?3:pageSize * (1 + extra));
    const authors = await enabledAuthors(store, page.rows.map(doc => doc.data().uid), uid, listReader(store,undefined,[],reader));
    // Resolve a direct parent only within the same authorized window. No
    // hidden identifiers, stored quotations or per-reply document lookups.
    const linked=(discEnabled() || hosted()) && parent.visibility==='public' && !parent.groupId;
    const shown=new Set(page.rows.flatMap((d,i)=>authors[i] && !d.get('withdrawn')?[d.id]:[]));
    const rows = page.rows.map((doc, index) => {
      const author = authors[index];
      const target=doc.get('parentId');
      return author && !doc.data().withdrawn ? comment.parse({ ...doc.data(), id: doc.id, author,
        replyTo:linked && target!==doc.id && shown.has(target)?target:undefined,
        canRemove:(parent.recommendations || linked) && uid===doc.data().uid ? true : undefined }) : null;
    });
    return c.json({ items: rows.filter(row => row !== null), nextCursor: page.nextCursor, ...(extra && { restoredPages: extra }) }, 200);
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
    await ensurePlaces(store,input.placeIds);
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
      if(input.parentId){
        if(!(discEnabled() || hosted()) || row.visibility!=='public' || row.groupId)throw new ApiError(404,'unavailable');
        const target=(await tx.get(base.collection('comments').doc(input.parentId))).data();
        if(!target || target.withdrawn || !await enabledAuthor(store,target.uid,uid,tx))
          throw new ApiError(404,'unavailable');
      }
      const ref = base.collection('comments').doc(id);
      await scheduleThread(store,tx,postId,row,now);
      tx.create(ref, { uid, body: input.body, placeIds: input.placeIds, createdAt: now,
        ...(input.parentId && {parentId:input.parentId}),
        ...(input.placeNames?.length && { placeNames: input.placeNames }) });
      tx.set(exportEntry(store, uid, 'comments', ref), { kind: 'comments', path: ref.path });
      // One versioned inbox row per discussion. A retry returns above,
      // without reviving an already read notification or copying any text.
      if (uid !== row.uid) {
        tx.set(store.doc(`beta2Accounts/${row.uid}/notifications/${writeKey(postId, 'comment')}`), {
          type:'comment', targetId:postId, actor:uid, read:false, createdAt:now,
        });
      }
      tx.create(receipt, { id, digest: digest(input) });
      return id;
    });
    return c.json({ id }, 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/posts/{postId}/media/{mediaId}', middleware: [browsePost] as const, security: browseSecurity,
    request: { params: postParams.extend({ mediaId: entityId }) },
    responses: { 200: { description: 'WebP by default. Accept image/webp;variant=feed can return a smaller public feed image, identified by that Content-Type. The tile variant requests a smaller authorized grid image. Exact Accept also selects the authorized parent post or a public album fingerprint. Restricted album checks return WebP. A photo opening checks the parent and the live attachment together.',
      content: { 'image/webp': { schema: z.string().openapi({ format: 'binary' }) }, [tilePhotoRepresentation]: { schema: z.string().openapi({ format: 'binary' }) }, [feedPhotoRepresentation]: { schema: z.string().openapi({ format: 'binary' }) }, [postRepresentation]: { schema: post }, [openingRepresentation]: { schema: photoOpening }, [photoCheckRepresentation]: { schema: photoCheck } } } },
  }), async c => {
    const store = db();
    const { postId, mediaId } = c.req.valid('param');
    const uid = c.get('actor')?.uid;
    const routeStart = performance.now();
    const opening = c.req.header('accept') === openingRepresentation;
    const check = c.req.header('accept') === photoCheckRepresentation;
    const reader = c.get('postReader') ?? pageReader(store);
    // A detail response can unlock an already mounted tile. Check the
    // attachment even when this request returns only the parent JSON.
    const view = opening || c.req.header('accept') === postRepresentation ? { openingMedia: mediaId } : 'reference';
    const original = await requestedPost(store, postId, reader, c.get('postSnapshot'), mediaId);
    const result = await readPost(store, postId, original, uid, reader, view, view === 'reference' ? mediaId : undefined);
    if (!original || !result?.mediaIds.includes(mediaId)) throw new ApiError(404, 'unavailable');
    // Share the URL's CORS handshake, never the response or its authorization.
    c.header('Vary', 'Origin, Accept');
    if (opening) {
      const photo = photoCheck.parse(await attachedMediaMetadata(store, mediaId, postId, reader));
      return c.body(JSON.stringify({ post: result, mediaId, photo }), 200, { 'content-type': openingRepresentation });
    }
    if (c.req.header('accept') === postRepresentation) {
      await attachedMediaMetadata(store, mediaId, postId, reader);
      return c.body(JSON.stringify(result), 200, { 'content-type': postRepresentation });
    }
    if (check && result.visibility === 'public' && !result.groupId) {
      const identity = photoCheck.parse(await attachedMediaMetadata(store, mediaId, postId, reader));
      return c.body(JSON.stringify(identity), 200, { 'content-type': photoCheckRepresentation });
    }
    c.header('X-TripMate-Post', postRepresentation);
    const started = performance.now();
    const tile=c.req.header('accept')===tilePhotoRepresentation;
      const feed=c.req.header('accept')===feedPhotoRepresentation;
      const cover=feed && result.kind==='photo' && original.mediaIds?.[0]===mediaId;
    const { bytes, waited, fileStart, preview } = await readAttachedMedia(store, mediaId, postId, reader,
        result.visibility === 'public' && !result.groupId, tile?'tile':cover?'cover':feed);
    const received = performance.now();
    if(waited)await recheckPhoto(store,uid,postId,mediaId,original,bytes);
    const timing = c.get('readTiming');
    const end = performance.now();
    const stages = timing ? [timing, 'media;dur=' + Math.round(end - started)] : [];
    // Report only completed reads. No object names, identities or file sizes.
    if (process.env.TRIPMATE_ENV === 'staging' || process.env.FIRESTORE_EMULATOR_HOST) {
      stages.push('access;dur=' + Math.round(fileStart - routeStart),
        'file;dur=' + Math.round(received - fileStart), 'recheck;dur=' + Math.round(end - received));
    }
    if (stages.length) c.set('readTiming', stages.join(', '));
    return c.body(preview ?? bytes, 200, { 'content-type': preview ? (tile?tilePhotoRepresentation:feedPhotoRepresentation) : 'image/webp' });
  });

  app.openapi(createRoute({
    method:'get',path:'/v1/saved-ideas',middleware:[member] as const,security:bearer,
    request:{query:pageQuery},responses:responses(pageOf(personalIdea),'My own notes and currently available editorial links'),
  }),async c=>{
    const ref=db().collection('beta2Accounts/'+c.get('actor').uid+'/ideas');
    const page=await readPage(ref,c.req.valid('query').cursor);
    const items=page.rows.map(doc=>{
      const {source,personalNote,version}=doc.data();
      const entry=resolveEditorial(source);
      return personalIdea.parse({id:doc.id,version,personalNote,...(entry && {source,...entry})});
    });
    return c.json({items,nextCursor:page.nextCursor},200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/saved-ideas',middleware:[member] as const,security:bearer,
    request:{body:jsonBody(ideaWrite)},responses:responses(acknowledgement,'Keep independent personal notes without copying source material'),
  }),async c=>{
    const input=c.req.valid('json'),store=db(),uid=c.get('actor').uid;
    const account=store.doc('beta2Accounts/'+uid);
    const keys=input.sources.map(source=>writeKey(uid,digest(source)));
    if(new Set(keys).size!==keys.length)throw new ApiError(422,'invalid-input');
    const added=await store.runTransaction(async tx=>{
      const receipt=account.collection('receipts').doc('idea-'+input.operationId);
      const prior=(await tx.get(receipt)).data();
      if(prior){
        if(prior.digest!==digest(input))throw new ApiError(409,'changed-intent');
        return;
      }
      if(input.sources.some(source=>!resolveEditorial(source)))throw new ApiError(404,'unavailable');
      const docs=await tx.getAll(...keys.map(key=>account.collection('ideas').doc(key)));
      docs.forEach((doc,i)=>{
        if(doc.exists){
          if(input.personalNote && doc.data()?.personalNote!==input.personalNote)throw new ApiError(409,'conflict');
          return;
        }
        tx.create(doc.ref,{personalNote:input.personalNote,version:input.operationId,source:input.sources[i]});
      });
      tx.create(receipt,{digest:digest(input)});
      return docs.flatMap((doc,i)=>doc.exists?[]:[{kind:'place' as const,id:input.sources[i].place,note:input.sources[i].note,action:'idea' as const,stop:doc.id}]);
    });
    if(added?.length)await afterPlan(store,uid,{group:'personal',added});
    return c.json({ok:true as const},200);
  });
  app.openapi(createRoute({
    method:'put',path:'/v1/saved-ideas/{id}',middleware:[member] as const,security:bearer,
    request:{params:z.object({id:entityId}),body:jsonBody(ideaEdit)},
    responses:responses(acknowledgement,'Edit the private note without changing its source or sending group feedback'),
  }),async c=>{
    const {id}=c.req.valid('param'),input=c.req.valid('json'),store=db();
    const account=store.doc('beta2Accounts/'+c.get('actor').uid);
    const ref=account.collection('ideas').doc(id);
    const receipt=account.collection('receipts').doc('idea-'+input.operationId);
    const intent=digest({id,...input});
    await store.runTransaction(async tx=>{
      const [idea,attempt]=await tx.getAll(ref,receipt);
      if(!idea.exists)throw new ApiError(404,'unavailable');
      if(attempt.exists){
        if(attempt.get('digest')!==intent)throw new ApiError(409,'changed-intent');
        if(idea.get('version')!==input.operationId)throw new ApiError(409,'conflict');
        return;
      }
      if(idea.get('version')!==input.version || input.operationId===input.version)throw new ApiError(409,'conflict');
      tx.update(ref,{personalNote:input.personalNote,version:input.operationId});
      tx.create(receipt,{digest:intent});
    });
    return c.json({ok:true as const},200);
  });
  app.openapi(createRoute({
    method:'delete',path:'/v1/saved-ideas/{id}',middleware:[member] as const,security:bearer,
    request:{params:z.object({id:entityId}),body:jsonBody(personalIdea.pick({version:true}).strict())},
    responses:responses(acknowledgement,'Remove one personal note at its saved version'),
  }),async c=>{
    const store=db(),ref=store.doc('beta2Accounts/'+c.get('actor').uid+'/ideas/'+c.req.valid('param').id);
    const {version}=c.req.valid('json');
    await store.runTransaction(async tx=>{
      const prior=(await tx.get(ref)).data();
      if(!prior)return;
      if(prior.version!==version)throw new ApiError(409,'conflict');
      tx.delete(ref);
    });
    await afterPlan(store,c.get('actor').uid,{group:'personal',removed:[ref.id]});
    return c.json({ok:true as const},200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/saved', middleware: [member] as const, security: bearer,
    request: { query: resumeQuery.extend({ collectionId: entityId.optional(), kind: savedKind.optional(), head:z.enum(['6','9','12']).optional() }) },
    responses: responses(restorablePageOf(savedItem), 'Actor-owned saved places, Living Guides and posts'),
  }), async c => {
    const { cursor, collectionId, kind, restore, head } = c.req.valid('query');
    const uid = c.get('actor').uid;
    const store = db();
    let query: Query = store.collection(`beta2Accounts/${uid}/saved`);
    if (collectionId) query = query.where('collectionId', '==', collectionId);
    if (kind) query = query.where('kind', '==', kind);
    const extra = cursor ? 0 : Number(restore ?? 0);
    const start = head && !cursor && !kind && process.env.TRIPMATE_LIST_HEAD!=='off' ? Number(head) : pageSize;
    const count=start + pageSize * extra;
    const scope=writeKey(uid,JSON.stringify([collectionId,kind]));
    const page=await savedWindow(store,scope,query,cursor,count,()=>readPage(query,cursor,count));
    const reader = listReader(store);
    const items=await Promise.all(page.rows.map(row=>
      resolveSave(store,uid,row.kind as SaveKind,row.id,row.collectionId,reader)));
    return c.json({ items, nextCursor: page.nextCursor, ...(extra && { restoredPages: extra }) }, 200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/saved/markers',middleware:[member] as const,security:bearer,
    request:{body:jsonBody(z.object({items:z.array(saveParams.strict()).min(1).max(30)}).strict())},
    responses:responses(z.object({values:z.array(z.boolean())}),'Own save flags only, in request order. No access to content.'),
  }),async c=>{
    const {items}=c.req.valid('json');
    const uid=c.get('actor').uid;
    const store=db();
    const reader=listReader(store);
    const values=await Promise.all(items.map(async ({kind,id})=>{
      const row=await optionalDoc(reader,saveRef(store,uid,kind,id));
      return row?.get('kind')===kind;
    }));
    return c.json({values},200,{'Cache-Control':'private, no-store'});
  });
  const savedResponse = responses(savedItem.nullable(),
    'Current access and collection by default. Exact bookmark Accept returns only whether this actor saved the ID, independent of current content access.');
  app.openapi(createRoute({
    method: 'get', path: '/v1/saved/{kind}/{id}', middleware: [member] as const, security: bearer,
    request: { params: saveParams },
    responses: { ...savedResponse, 200: { ...savedResponse[200], content: {
      ...savedResponse[200].content, [bookmarkRepresentation]: { schema: z.boolean() },
    } } },
  }), async c => {
    const { kind, id } = c.req.valid('param');
    const uid = c.get('actor').uid;
    const store = db();
    const row = (await saveRef(store, uid, kind, id).get()).data();
    // A bookmark is the member's own marker, never permission to read the
    // target. Save writes, library previews and recovery still resolve access.
    if (c.req.header('accept') === bookmarkRepresentation) {
      return c.json(row?.kind === kind, 200, { 'content-type': bookmarkRepresentation });
    }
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
    await ensurePlaces(db(),[id]);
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
    method:'put',path:'/v1/saved-collections/{id}',middleware:[member] as const,security:bearer,
    request:{params:z.object({id:entityId}),body:jsonBody(savedCollectionInput.extend({previous:savedCollection.shape.title}).strict())},
    responses:responses(savedCollection,'Rename an existing collection of the current account'),
  }),async c=>{
    const uid=c.get('actor').uid;
    const {id}=c.req.valid('param');
    const {title,previous,operationId}=c.req.valid('json');
    const store=db();
    const ref=store.doc('beta2Accounts/'+uid+'/collections/'+id);
    const fingerprint=digest({id,title,previous,operationId});
    const latest=await store.runTransaction(async tx=>{
      const prior=(await tx.get(ref)).data();
      if(!prior || id==='default')throw new ApiError(404,'collection-unavailable');
      if(prior.removing)throw new ApiError(409,'collection-changed');
      if(prior.renameId===operationId){
        if(prior.renameDigest!==fingerprint)throw new ApiError(409,'changed-intent');
        return prior.title as string;
      }
      if(prior.title!==previous)throw new ApiError(409,'collection-changed');
      tx.update(ref,{title,renameId:operationId,renameDigest:fingerprint});
      return title;
    });
    return c.json({id,title:latest},200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/saved-collections/{id}/remove',middleware:[member] as const,security:bearer,
    request:{params:z.object({id:entityId}),body:jsonBody(z.object({previous:savedCollection.shape.title}).strict())},
    responses:responses(z.object({done:z.boolean(),moved:z.number().int().nonnegative()}),'Move a bounded page to Unsorted before removing the collection'),
  }),async c=>{
    const uid=c.get('actor').uid;
    const {id}=c.req.valid('param'),{previous}=c.req.valid('json');
    if(id==='default')throw new ApiError(404,'collection-unavailable');
    const store=db(),account=store.doc('beta2Accounts/'+uid);
    const ref=account.collection('collections').doc(id);
    const receipt=account.collection('receipts').doc('collection-removed-'+id);
    const result=await store.runTransaction(async tx=>{
      const current=await tx.get(ref);
      if(!current.exists){
        if((await tx.get(receipt)).exists)return {done:true,moved:0};
        throw new ApiError(404,'collection-unavailable');
      }
      if(current.get('title')!==previous)throw new ApiError(409,'collection-changed');
      // A category may exceed a transaction. Freeze incoming moves after the first
      // page, but let the owner move an item out or resume after losing a response.
      const batch=await tx.get(account.collection('saved').where('collectionId','==',id).limit(101));
      for(const row of batch.docs.slice(0,100))tx.update(row.ref,{collectionId:'default'});
      if(batch.size>100){
        if(!current.get('removing'))tx.update(ref,{removing:true});
        return {done:false,moved:100};
      }
      tx.delete(ref);tx.set(receipt,{removedAt:Date.now()});
      return {done:true,moved:batch.size};
    });
    return c.json(result,200);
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
      if (!prior) {
        if((await tx.get(store.doc('beta2Accounts/'+uid+'/receipts/collection-removed-'+id))).exists)throw new ApiError(409,'collection-changed');
        tx.create(ref,{title});
      }
    });
    return c.json({ id, title }, 200);
  });
}
