import { clearPin } from './inbox-pins.ts';
import {checkExport} from './admin/privacy.ts';
import {publishedGuide,postSequence,postEstimate,postExperience} from '@tripmate/api-contract/social';
import {adminEnabled} from './admin/access.ts';
import {queueReport} from './admin/moderation.ts';
import {live} from './disc/outbox.ts';
import {requiresPersonalization} from './disc/edition.ts';
import {feedbackKey} from './disc/exchange.ts';
import {exportCommunity} from './recommendation/feedback.ts';
import {digest} from './digest.ts';
import {activeTopics,activeInterests,cleanupAt} from './disc/learning.ts';
import { createHash, randomBytes } from 'node:crypto';
import { createRoute, z } from '@hono/zod-openapi';
import { bearer, entityId, pageQuery, tripSummary, tripStop } from '@tripmate/api-contract';
import { discoveryTopics, discoveryPreferences, discoveryUpdate, account, post, deletionState, exportGroups, handle, profileSetup, pageOf, profile, profileView, contentReport, toggle } from '@tripmate/api-contract/social';
import { privateTrip,cardCheckIn } from '@tripmate/api-contract/journey';
import { profileMoment } from '@tripmate/api-contract/connection';
import {checkCardReport,exportCards} from './postcards.ts';
import {readable as readableStory} from './stories.ts';
import {resolveChat} from './inbox.ts';
import { placeOffers, profileMap, blocked, blockRefs, inDiscussion } from './trip-access.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { enabledAuthor, readCommunityPage, readPage } from './community.ts';
import {feedResponses,leadStream,requestLead,type LeadPhoto} from './lead-photo.ts';
import {leadFeedRepresentation} from '@tripmate/api-contract/social';

const defaults=discoveryPreferences.parse({version:0,personalized:false,prefer:[],less:[],hidden:[],authors:[]});
export function discoveryState(raw?:FirebaseFirestore.DocumentData){
  if(!raw)return defaults;
  const {version,personalized,prefer,less,hidden,authors,dismissed,adaptive}=raw;
  return discoveryPreferences.parse({version,personalized,prefer,less,hidden,authors,...(adaptive && personalized?{adaptive:true}:{}),...(dismissed?.length?{dismissed}:{})});
}
export const acknowledgement = z.object({ ok: z.literal(true) });
const exportStops = z.array(tripStop.extend({ sharedNote: z.string().optional() }));
// Storage rows also carry service-only fields. Only export the owner's documented fields.
const exportFields={
  posts:z.object({kind:z.string(),body:z.string(),location:z.string().nullish(),createdAt:z.number(),updatedAt:z.number(),
    distribute:z.boolean(),lockCover:z.boolean(),visibility:z.string(),mediaIds:z.array(entityId),placeIds:z.array(entityId),
    photoDescriptions:z.array(z.string()),sequence:postSequence,estimate:postEstimate,experience:postExperience,
    guideId:entityId.nullable(),purpose:z.string()}).partial(),
  guides:publishedGuide.extend({publishedAt:z.number(),version:z.number(),withdrawn:z.boolean()}).partial(),
  saved:z.object({collectionId:entityId,kind:z.string(),id:entityId,placeId:entityId}).partial(),
  collections:z.object({title:z.string(),createdAt:z.number(),updatedAt:z.number()}).partial(),
  memories:z.object({tripId:entityId,stopId:entityId,title:z.string(),placeId:entityId.nullable(),note:z.string(),
    visitedAt:z.number(),mediaIds:z.array(entityId),revision:z.number()}).partial(),
  following:z.object({since:z.number()}).partial(),
  blocks:z.object({since:z.number(),handle:z.string().optional()}),
};
const profileParams = z.object({ handle });
const exportStory=profileMoment.omit({author:true}).extend({archive:z.boolean()});

export function writeKey(actor: string, operation: string) {
  return createHash('sha256').update(JSON.stringify([actor, operation])).digest('hex').slice(0, 32);
}

export function offerEpoch(store: FirebaseFirestore.Firestore, left:string, right:string){
  const [a,b]=[left,right].sort();
  return store.doc('beta2OfferEpochs/'+writeKey(a,b));
}

export {digest};

export function exportEntry(store: FirebaseFirestore.Firestore, uid: string, kind: 'comments' | 'reviews' | 'expenses' | 'messages',
  record: FirebaseFirestore.DocumentReference) {
  return store.doc(`beta2Accounts/${uid}/exportEntries/${writeKey(kind, record.path)}`);
}

// Do not let the optional first page consume the account request's
// entire timeout. On failure or delay the feed route has its own retry.
async function openingPage(store: FirebaseFirestore.Firestore, uid: string,account:FirebaseFirestore.DocumentSnapshot,lead?:LeadPhoto) {
  const controller = new AbortController();
  const deadline = new Promise<undefined>(resolve => {
    controller.signal.addEventListener('abort', () => resolve(undefined), { once: true });
  });
  const timeout = setTimeout(() => controller.abort(), 1450);
  try {
    return await Promise.race([deadline, readCommunityPage(store, uid, { mode: 'for-you' }, controller.signal,undefined,lead,account)]);
  } catch(error) {
    // Keep the authenticated account available but don't immediately
    // repeat the same expensive read when capacity is exhausted.
    if(error && typeof error==='object' && 'code' in error && error.code===8)return 'busy' as const;
    return undefined;
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}

export function registerAccounts({ app, db, member, verified, activeIdentity, browse }: ApiScope, storiesEnabled=false) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/account', middleware: [verified] as const, security: bearer,
    request: { query: z.object({ feed: z.literal('for-you').optional() }) },
    responses: feedResponses(account.extend({ openingFeed: pageOf(post).optional(),openingFeedBusy:z.literal(true).optional() }), 'Signed-in account with optional first feed for active members'),
  }), async c => {
    const actor = c.get('actor');
    const snapshot = c.get('accountSnapshot') ?? await db().doc(`beta2Accounts/${actor.uid}`).get();
    const data = snapshot.data();
    const current = data ? profile.parse(data) : null;
    // Enrollment accepts a verified identity without membership. Never use
    // that exception to read even a single feed document.
    c.header('Vary','Origin, Accept');
    const lead=requestLead(c.req.raw,'feed');
    const openingFeed = current && c.get('activeMember') && c.req.valid('query').feed === 'for-you'
      ? await openingPage(db(), actor.uid,snapshot,lead) : undefined;
    const body={ email: actor.email ?? null, profile: current, ...(openingFeed==='busy'?{openingFeedBusy:true as const}:{openingFeed}),
      ...(current && profileMap() && {profileMap:true as const}),
      ...(data?.automaticHandle === true && { canChooseHandle: true }) };
    const stream=openingFeed && openingFeed!=='busy' && leadStream(body,lead,c.req.raw.signal);
    return stream?c.body(stream,200,{'content-type':leadFeedRepresentation}):c.json(body,200);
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
    if (!row || row.moderationUntil>Date.now() || (row.groupId && !await inDiscussion(store, store, row.groupId, uid))) throw new ApiError(404, 'unavailable');
    // Keep the group check first. Resolve both block directions, the owner's
    // membership and this reader's follow state in one fresh snapshot.
    const [member, relation, ...blocks] = await store.getAll(store.doc(`members/${row.uid}`),
      ...(uid && uid !== row.uid ? [
        store.doc(`beta2Accounts/${uid}/following/${row.uid}`), ...blockRefs(store, uid, row.uid),
      ] : []));
    const owner = member.data();
    if (blocks.some(block => block.exists) || owner?.enabled !== true || owner.status === 'disabling') throw new ApiError(404, 'unavailable');
    const following = relation?.exists ?? false;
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
        if (action === 'block' && enabled) {
          const [first, second] = [uid, target.uid].sort();
          const thread = writeKey(first, second);
          const accounts = await tx.getAll(store.doc('beta2Accounts/' + uid), store.doc('beta2Accounts/' + target.uid));
          for (const account of accounts) clearPin(tx, account, thread);
        }
        if (action==='block' && enabled && placeOffers()){
          tx.set(offerEpoch(store,uid,target.uid),{version:randomBytes(16).toString('hex')});
        }
        const since = Date.now();
        if (!enabled) tx.delete(relation);
        else tx.set(relation, { since, ...(action === 'block' && { handle: c.req.valid('param').handle }) });
        // A reverse edge makes the account's own incoming list a bounded
        // query. It is never used to authorize access to follower posts.
        if (action === 'follow') {
          const incoming=store.doc(`beta2Accounts/${target.uid}/followers/${uid}`);
          if (enabled) tx.set(incoming,{since});
          else tx.delete(incoming);
        }
      });
      return c.json({ ok: true as const }, 200);
    });
  }

  // Use the actor's block record, even when the old handle has changed
  // owners. Never look up or reveal the blocked person's current profile.
  app.openapi(createRoute({
    method: 'post', path: '/v1/account/unblock', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(z.object({ id: entityId, since: z.number().int() }).strict()) },
    responses: responses(acknowledgement, 'Remove one block from the current account'),
  }), async c => {
    const { id, since } = c.req.valid('json');
    const store = db();
    const ref = store.doc(`beta2Accounts/${c.get('actor').uid}/blocks/${id}`);
    await store.runTransaction(async tx => {
      const entry = await tx.get(ref);
      if (!entry.exists) return;
      if (entry.get('since') !== since) throw new ApiError(409, 'block-changed');
      tx.delete(ref);
    });
    return c.json({ ok: true as const }, 200);
  });

  app.openapi(createRoute({
    method: 'post', path: '/v1/account/reports', middleware: [member] as const, security: bearer,
    request: { body: jsonBody(contentReport) },
    responses: responses(acknowledgement.extend({receipt:entityId.optional()}), 'Report queued for moderation'),
  }), async c => {
    const uid = c.get('actor').uid;
    const input = c.req.valid('json');
    const store = db();
    const ref = store.doc(`beta2Reports/${writeKey(uid, input.operationId)}`);
    const tracked=await store.runTransaction(async tx => {
      const existing = (await tx.get(ref)).data();
      if (existing && existing.digest !== digest(input)) throw new ApiError(409, 'changed-intent');
      if(existing)return !!existing.caseId;
      // Sensitive reports use the restricted inbox only. Never put their
      // contents or attachments in the public-content moderation console.
      if(input.type==='story'||input.type==='message'||input.type==='postcard'){
        const deny=()=>new ApiError(404,'unavailable');
        if(input.type==='story'){
          if(!storiesEnabled)throw deny();
          const row=(await tx.get(store.doc('beta2Stories/'+input.targetId))).data();
          if(!row || row.uid===uid || !readableStory(row,uid) || !await enabledAuthor(store,row.uid,uid,tx))throw deny();
        }else if(input.type==='message'){
          const chat=await resolveChat(store,tx,input.threadId,uid);
          const row=(await tx.get(store.doc('beta2Threads/'+input.threadId+'/messages/'+input.targetId))).data();
          if(!row || row.uid===uid || (chat.kind==='direct' && chat.other!==row.uid)
            || !await enabledAuthor(store,row.uid,uid,tx))throw deny();
        }else await checkCardReport(store,tx,uid,input.targetId,input.handle);
        tx.create(ref,{...input,uid,digest:digest(input),status:'requested',createdAt:Date.now()});
        return false;
      }
      if(!adminEnabled() && input.type==='review' && input.placeId){
        // Use the anonymous public review ID. Never accept an author UID from a browser.
        const page=await tx.get(store.collection('beta2PlaceReviews/'+input.placeId+'/entries')
          .where('publicId','==',input.targetId).limit(1));
        const review=page.docs[0];
        if(!review || review.id===uid || writeKey(review.id,input.placeId)!==input.targetId ||
          !await enabledAuthor(store,review.id,uid,tx))throw new ApiError(404,'unavailable');
      }
      const caseId=adminEnabled()?await queueReport(store,tx,uid,input,ref.id):undefined;
      tx.create(ref,{...input,uid,digest:digest(input),status:'requested',createdAt:Date.now(),...(caseId && {caseId})});
      return !!caseId;
    });
    return c.json({ok:true as const,...(tracked && {receipt:ref.id})},200);
  });

  app.openapi(createRoute({
    method:'get',path:'/v1/account/discovery',middleware:[member] as const,security:bearer,
    responses:responses(discoveryPreferences,'Private Explore preferences'),
  }),async c=>{
    const doc=await db().doc('beta2Accounts/'+c.get('actor').uid+'/settings/discovery').get();
    return c.json(discoveryState(doc.data()),200);
  });
  app.openapi(createRoute({
    method:'get',path:'/v1/account/discovery/interests',middleware:[member] as const,security:bearer,
    responses:responses(z.object({recent:z.array(z.enum(discoveryTopics)),saved:z.array(z.enum(discoveryTopics))}),
      'Active topic signals for this account'),
  }),async c=>{
    c.header('Cache-Control','private, no-store');
    const raw=(await db().doc('beta2Accounts/'+c.get('actor').uid+'/settings/discovery').get()).data();
    return c.json(activeTopics(discoveryState(raw),raw,Date.now()),200);
  });
  app.openapi(createRoute({
    method:'put',path:'/v1/account/discovery',middleware:[member] as const,security:bearer,
    request:{body:jsonBody(discoveryUpdate)},responses:responses(discoveryPreferences,'Replace my Explore preferences at a known version'),
  }),async c=>{
    const store=db(),ref=store.doc('beta2Accounts/'+c.get('actor').uid+'/settings/discovery');
    const input=c.req.valid('json');
    const updated=await store.runTransaction(async tx=>{
      const prior=(await tx.get(ref)).data();
      const current=discoveryState(prior);
      if(prior?.operationId===input.operationId){
        if(prior.digest!==digest(input))throw new ApiError(409,'changed-intent');
        return current;
      }
      if(current.version!==input.version)throw new ApiError(409,'conflict');
      const now=Date.now();
      const learning=current.personalized && input.personalized && (!live() || (current.adaptive && input.adaptive))?activeInterests(prior?.learning,now):[];
      const next={...(current.dismissed?{dismissed:current.dismissed}:{}),...input,version:current.version+1,digest:digest(input),
        ...(learning.length?{learning,discExpiry:cleanupAt(learning,now)}:{})};
      tx.set(ref,next);
      const optedOut=requiresPersonalization() && current.personalized && !input.personalized;
      if(optedOut || (live() && (!input.personalized || !input.adaptive))){
        const key=feedbackKey(c.get('actor').uid);
        tx.delete(store.doc('discFeedback/'+key));
        tx.delete(store.doc('discCheckpoints/interest_'+key));
      }
      return discoveryState(next);
    });
    return c.json(updated,200);
  });

  app.openapi(createRoute({
    method:'get',path:'/v1/account/blocks',middleware:[member] as const,security:bearer,
    request:{query:pageQuery},responses:responses(pageOf(exportFields.blocks.extend({id:entityId})),'My block list'),
  }),async c=>{
    const page=await readPage(db().collection('beta2Accounts/'+c.get('actor').uid+'/blocks'),c.req.valid('query').cursor);
    return c.json({items:page.rows.map(row=>({...exportFields.blocks.parse(row.data()),id:row.id})),nextCursor:page.nextCursor},200);
  });
  app.openapi(createRoute({
    // Recheck membership on each page. Disabling access must stop an ongoing
    // export even before token revocation. Receipt lookup remains independent.
    method: 'get', path: '/v1/account/export', middleware: [member] as const, security: bearer,
    // A cached client may still request the retired group while exporting.
    // Accept that key only here, without advertising it to new clients.
    request: { query: pageQuery.extend({ group: z.enum([...exportGroups,'beta']).openapi({enum:[...exportGroups]}) }), headers:z.object({'x-tripmate-export':entityId.optional()}) },
    responses: responses(pageOf(z.record(z.string(), z.unknown())), 'Actor-authored data, one group per page'),
  }), async c => {
    const uid = c.get('actor').uid;
    const store = db();
    const { group, cursor } = c.req.valid('query');
    await checkExport(store,uid,c.get('actor').auth_time,c.req.header('x-tripmate-export'));
    c.header('Cache-Control','private, no-store');
    const account = store.doc(`beta2Accounts/${uid}`);
    if(group==='postcards')return c.json(await exportCards(store,uid,cursor),200);
    if(group==='checkIns'){
      const page=await readPage(account.collection('checkIns'),cursor);
      return c.json({items:page.rows.map(row=>cardCheckIn.parse({placeId:row.id,createdAt:row.get('createdAt')})),
        nextCursor:page.nextCursor},200);
    }
    if(group==='stories'){
      const page=await readPage(store.collection('beta2Stories').where('uid','==',uid),cursor);
      const items=page.rows.flatMap(doc=>{
        const row=doc.data();
        if(row.uid!==uid || !readableStory(row,uid))return [];
        // Use the authenticated resource, never an object path, bearer URL or raw media record.
        return [{...exportStory.parse({...row,id:doc.id,archive:row.archive===true,
          highlight:row.highlightOwner===uid?row.highlight??null:null}),photo:'/v1/stories/'+doc.id+'/photo'}];
      });
      return c.json({items,nextCursor:page.nextCursor},200);
    }
    if (group === 'profile') {
      const row = (await account.get()).data();
      return c.json({ items: row ? [{ ...profile.parse(row), email: c.get('actor').email ?? null }] : [], nextCursor: null }, 200);
    }
    if (group === 'privateTrips') {
      // The account's trip index retains membership history, even after revocation.
      // Only return the caller's own private record, never shared trip content.
      const page = await readPage(account.collection('trips'), cursor);
      const items = await store.runTransaction(async tx => {
        if (!page.rows.length) return [];
        const roots = page.rows.map(row => store.doc('beta2Trips/' + row.id));
        const personal = await tx.getAll(...roots.map(ref => ref.collection('private').doc(uid)));
        const mine = personal.filter(doc => doc.exists && doc.data()?.ownerUid === uid);
        if (!mine.length) return [];
        const trips = await tx.getAll(...mine.map(doc => doc.ref.parent.parent!), { fieldMask: ['ownerUid'] });
        const owned = new Set(trips.filter(doc => doc.data()?.ownerUid === uid).map(doc => doc.id));
        // The trips group already includes the owner's private record.
        return mine.flatMap(doc => {
          const id = doc.ref.parent.parent!.id;
          const data = doc.data()!;
          return owned.has(id) ? [] : [{ id, private: privateTrip.parse({
            ...(data.skipped && {skipped:data.skipped}), reminders: data.reminders ?? [], stopNotes: data.stopNotes ?? {}, visited: data.visited ?? [],
          }) }];
        });
      }, { readOnly: true });
      return c.json({ items, nextCursor: page.nextCursor }, 200);
    }
    if (group === 'trips') {
      // Ownership and both child documents must describe the same snapshot.
      // Do not export raw storage fields (undo actor, grant history, withdrawn guide).
      const result = await store.runTransaction(async tx => {
        const page = await readPage(store.collection('beta2Trips').where('ownerUid', '==', uid), cursor, undefined, tx);
        const refs = page.rows.flatMap(row => [row.ref.collection('plans').doc('current'), row.ref.collection('private').doc(uid)]);
        const children = refs.length ? await tx.getAll(...refs) : [];
        const items = page.rows.map((row, index) => {
          const data = row.data();
          const plan = children[index * 2].data();
          const personal = children[index * 2 + 1].data();
          const deleted = data.state === 'DELETED';
          const trip = deleted ? { state: data.state, deletedAt: data.deletedAt, revision: data.revision }
            : tripSummary.omit({ source: true }).parse({ ...data, id: row.id });
          return {
            id: row.id, trip: { ...trip, ownerUid: uid },
            plan: !deleted && plan ? { revision: plan.revision, activities: exportStops.parse(plan.activities) } : null,
            private: personal?.ownerUid === uid ? privateTrip.parse({
              ...(personal.skipped && {skipped:personal.skipped}), reminders: personal.reminders ?? [], stopNotes: personal.stopNotes ?? {}, visited: personal.visited ?? [],
            }) : null,
          };
        });
        return { items, nextCursor: page.nextCursor };
      }, { readOnly: true });
      return c.json(result, 200);
    }
    if (group === 'comments' || group === 'reviews' || group === 'expenses' || group === 'messages') {
      const page = await readPage(account.collection('exportEntries').where('kind', '==', group), cursor);
      const refs = page.rows.map(row => store.doc(row.data().path));
      const documents = refs.length ? await store.getAll(...refs) : [];
      const items = documents.flatMap<Record<string, unknown>>(row => {
        const record = row.data();
        if (!record) return [];
        if (group === 'reviews') return row.id === uid ? [{ stars:record.stars,text:record.text,updatedAt:record.updatedAt,visitLength:record.visitLength,placeId:row.ref.parent.parent?.id }] : [];
        if (group === 'expenses') return record.ownerUid === uid ? [{
          id: row.id, originalAmount: record.originalAmount, currency: record.currency,
          ...(record.deposit && {deposit:record.deposit}),
          ...(record.refundOf && {refund:true}),
          ...(record.funded && {funded:true}),
          category: record.category, note: record.note, visibility: record.visibility, createdAt: record.createdAt,
        }] : [];
        if (record.uid !== uid) return [];
        // Export only the author's own labels. Never resolve a shared resource
        // or include the conversation, recipients or other members' data.
        return [{
          text: record.text ?? record.body, createdAt: record.createdAt, id: row.id,
          ...(group === 'comments' && record.placeIds?.length && {placeIds:record.placeIds}),
          ...(group === 'comments' && record.placeNames?.length && {placeNames:record.placeNames}),
          ...(group === 'messages' && record.placeName && {placeName:record.placeName}),
        }];
      });
      return c.json({ items, nextCursor: page.nextCursor }, 200);
    }
    if(group==='watchedQuestions'){
      const page=await readPage(account.collection(group),cursor);
      return c.json({items:page.rows.map(row=>({id:row.id,since:row.get('since')})),nextCursor:page.nextCursor},200);
    }
    if(group==='beta')return c.json({items:[],nextCursor:null},200);
    if(group==='community')return c.json({items:await exportCommunity(store,uid),nextCursor:null},200);
    if(group==='discovery'){
      const doc=await account.collection('settings').doc('discovery').get();
      return c.json({items:doc.exists?[discoveryState(doc.data())]:[],nextCursor:null},200);
    }
    if(group==='ideas'){
      const page=await readPage(account.collection(group),cursor);
      return c.json({items:page.rows.map(row=>({id:row.id,personalNote:row.get('personalNote')})),nextCursor:page.nextCursor},200);
    }
    if(group==='hiddenPosts'){
      const page=await readPage(account.collection(group),cursor);
      return c.json({items:page.rows.map(row=>({id:row.id,since:row.get('since')})),nextCursor:page.nextCursor},200);
    }
    const query = group === 'posts' ? store.collection('beta2Posts').where('uid', '==', uid)
      : group === 'guides' ? store.collection('beta2Guides').where('ownerUid', '==', uid) : account.collection(group);
    const page = await readPage(query, cursor);
    return c.json({ items: page.rows.map(row => ({ ...exportFields[group].parse(row.data()), id: row.id })), nextCursor: page.nextCursor }, 200);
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
    return c.json(deletionState.parse({ status: row?.status ?? 'none',...(adminEnabled() && row?.requestCode && {requestCode:row.requestCode}) }), 200);
  });
}
