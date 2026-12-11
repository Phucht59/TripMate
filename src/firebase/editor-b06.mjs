import { pathToFileURL } from 'node:url';
import { onSnapshot } from 'firebase/firestore';
import { collection, collectionGroup, doc, isAdminFirestore, limit, query, runTransaction,
  serverTimestamp, where } from './firestore-port.mjs';
import { applyEdits, checkEnvelope, EditRejected, isTripDuplicate, normalizePlan, requireEdit } from './plan-b06.mjs';
import { processSocial } from './publish-b09.mjs';
import { processShare, projectViewerItinerary } from './share-b10.mjs';
import { admittedCatalog } from './catalog-mode.mjs';
import { purgePost, purgeTrip } from './privacy-b12.mjs';

const projectId = 'demo-tripmate-foundation';
const allowed = new Set(['interactive-demo', 'canonical-ephemeral']);
const idPattern = /^[A-Za-z0-9]{20}$/;
const placePattern = /^[a-z0-9][a-z0-9-]{0,47}$/;
const editorCommands = new Set([
  'add-day', 'remove-day', 'schedule-range', 'schedule', 'add-item',
  'edit-item', 'remove-item', 'move-item', 'set-progress',
]);
const demoProject = value => typeof value === 'string' && /^demo-[a-z0-9-]+$/.test(value);
const loopbackEmulator = value => {
  const match = /^127\.0\.0\.1:(\d+)$/.exec(value ?? '');
  const port = Number(match?.[1]);
  return Number.isInteger(port) && port > 0 && port <= 65535;
};

function fixtureOnly(db) {
  if (isAdminFirestore(db)) return;
  if (!allowed.has(process.env.TRIPMATE_RUN_KIND) ||
      !demoProject(process.env.GCLOUD_PROJECT) ||
      (db !== undefined && db.app?.options.projectId !== process.env.GCLOUD_PROJECT) ||
      !loopbackEmulator(process.env.FIRESTORE_EMULATOR_HOST) ||
      !loopbackEmulator(process.env.FIREBASE_AUTH_EMULATOR_HOST)) {
    throw new Error('Trip edits require local demo emulators.');
  }
}

async function currentOrigin(read, catalog, origin) {
  if (!origin || catalog.releaseId !== origin.releaseId) return false;
  const root = 'catalogReleases/' + origin.releaseId;
  const source = await read(root + '/tripSources/' + origin.key);
  if (source?.policy !== 'durable-v1' || source.digest !== origin.digest || source.version !== origin.version) return false;
  if (source.kind === 'guide') {
    const guide = source.key.split(':')[1];
    const card = await read(root + '/guides/' + guide);
    return card?.version === source.version && Boolean(await read(`guideVersions/${guide}/versions/${source.version}`));
  }
  if (source.kind !== 'template') return false;
  const {postId, version} = source.parent;
  const post = await read('posts/' + postId);
  if (post?.status !== 'published' || post.audience !== 'members' || post.releaseId !== origin.releaseId ||
      post.version !== version || post.templateKey !== origin.key) return false;
  const profile = await read('profiles/' + post.authorId);
  return profile?.status === 'active' && profile.releaseId === origin.releaseId &&
    Boolean(await read(`posts/${postId}/versions/${version}`));
}

export async function processEdit(db, editRef) {
  fixtureOnly(db);
  const [root, uid, queue, operationId] = editRef.path.split('/');
  if (root !== 'users' || queue !== 'editIntents' || !idPattern.test(operationId) ||
      editRef.path.split('/').length !== 4) throw new Error('Invalid edit queue path');
  const now = Date.now();
  return runTransaction(db, async tx => {
    const body = (await tx.get(editRef)).data();
    if (!body || body.status !== 'pending') return;
    const terminal = (status, code) => ({
      tripId: body.tripId, base: body.base, digest: body.digest, issuedAt: body.issuedAt,
      status, code,
    });
    let currentRevision;
    try {
      checkEnvelope(body, now);
      const member = await tx.get(doc(db, 'members', uid));
      const metaRef = doc(db, 'tripMeta', body.tripId);
      const meta = (await tx.get(metaRef)).data();
      requireEdit(member.data()?.enabled === true && member.data()?.status !== 'disabling' &&
        meta?.state === 'OPEN', 'unavailable');
      if (meta.ownerId !== uid) {
        const grant = (await tx.get(doc(db, 'tripRoleGrants', body.tripId, 'members', uid))).data();
        requireEdit(grant?.role === 'EDITOR' && grant.state === 'ACTIVE' &&
          grant.plannerWrite === true && (grant.expiresAt === null ||
            (typeof grant.expiresAt?.toMillis === 'function' && now < grant.expiresAt.toMillis())) &&
          body.changes.every(command => editorCommands.has(command?.type)), 'unavailable');
      }
      currentRevision = meta.revision;
      const receipt = doc(db, 'users', uid, 'tripOperations', operationId);
      requireEdit(!(await tx.get(receipt)).exists(), 'changed-intent');
      requireEdit(meta.revision === body.base, 'conflict');
      const planRef = doc(db, 'tripPlans', body.tripId);
      const plan = (await tx.get(planRef)).data();
      requireEdit(plan?.tripId === body.tripId && [1, 2].includes(plan.schema), 'unavailable');
      const duplicate = isTripDuplicate(body.changes);
      if (duplicate) requireEdit(!(await tx.get(doc(db, 'users', uid, 'retiredOperations', operationId))).exists(), 'expired');
      const candidates = duplicate ? normalizePlan(body.tripId, plan) : null;
      const ids = [...new Set((duplicate
        ? [...candidates.days.flatMap(day => day.stops), ...candidates.unscheduled]
        : body.changes.filter(command => command?.type === 'add-item'))
        .map(item => item.placeId).filter(id => id != null))];
      const places = new Map();
      const read = async path => (await tx.get(doc(db, path))).data();
      let originCurrent = false;
      if (ids.length || (duplicate && meta.origin)) {
        requireEdit(ids.every(id => typeof id === 'string' && placePattern.test(id)), 'source-unavailable');
        const catalog = await read('catalog/current');
        requireEdit(admittedCatalog(catalog) && typeof catalog.releaseId === 'string', 'source-unavailable');
        for (const id of ids) {
          const place = await read(`catalogReleases/${catalog.releaseId}/places/${id}`);
          if (catalog.durableTripPlaces?.[place?.sourceId] === true) places.set(id, place);
        }
        if (duplicate && meta.origin) originCurrent = await currentOrigin(read, catalog, meta.origin);
      }
      const privateRef = doc(db, 'tripPrivate', body.tripId);
      const touchesNotes = body.changes.some(cmd => cmd?.type === 'set-private-note' ||
        cmd?.type === 'remove-item' || (cmd?.type === 'remove-day' && cmd.handling === 'discard'));
      const privateData = touchesNotes ? (await tx.get(privateRef)).data() : undefined;
      requireEdit(!privateData || (privateData.tripId === body.tripId &&
        privateData.revision <= meta.revision && Array.isArray(privateData.notes)), 'unavailable');
      const changed = applyEdits(body.tripId, meta, plan, body.changes, places, privateData?.notes, originCurrent);
      if (changed.duplicate) {
        const {meta: copy, plan: itinerary} = changed.duplicate;
        const targetId = itinerary.tripId;
        const targetMeta = doc(db, 'tripMeta', targetId);
        const targetPlan = doc(db, 'tripPlans', targetId);
        requireEdit(!(await tx.get(targetMeta)).exists() && !(await tx.get(targetPlan)).exists(), 'changed-intent');
        tx.set(targetMeta, {...copy, schema: 1, ownerId: uid, planRevision: 1,
          lastOperationId: operationId, createOperationId: operationId,
          createdAt: serverTimestamp(db), updatedAt: serverTimestamp(db)});
        tx.set(targetPlan, {...itinerary, revision: 1});
        tx.set(receipt, {targetId, kind: 'DUPLICATE', revision: 1, digest: body.digest,
          issuedAt: body.issuedAt, committedAt: serverTimestamp(db)});
        tx.set(editRef, {...terminal('confirmed', null), targetId, revision: 1});
        return 'confirmed';
      }
      const revision = meta.revision + 1;
      const share = (await tx.get(doc(db, 'tripShareStates', body.tripId))).data();
      const sharedView = share?.viewId && share.entries.some(entry => entry.state === 'ACTIVE')
        ? doc(db, 'tripShareViews', share.viewId) : null;
      if (sharedView) {
        const projection = await projectViewerItinerary(
          async path => (await tx.get(doc(db, path))).data(),
          {...meta, startDay:changed.startDay, zone:changed.zone, revision},
          changed.plan,
        );
        if (projection) tx.set(sharedView, projection);
        else tx.delete(sharedView);
      }
      const creationIntent = meta.creationIntent ?? Object.fromEntries(
        ['title', 'destinationId', 'destinationName', 'zone', 'startDay', 'origin',
          ...(meta.initialDayCount === undefined ? [] : ['initialDayCount'])].map(key => [key, meta[key]]));
      tx.update(metaRef, {...changed.details, startDay: changed.startDay, zone: changed.zone, revision, planRevision: revision, creationIntent,
        lastOperationId: operationId, updatedAt: serverTimestamp(db)});
      tx.set(planRef, {...changed.plan, revision});
      if (changed.notes?.length) {
        tx.set(privateRef, {tripId: body.tripId, revision, notes: changed.notes});
      } else if (changed.notes) {
        tx.delete(privateRef);
      }
      tx.set(receipt, {targetId: body.tripId, kind: 'EDIT', revision, digest: body.digest,
        issuedAt: body.issuedAt, committedAt: serverTimestamp(db)});
      tx.set(editRef, {...terminal('confirmed', null), revision});
      return 'confirmed';
    } catch (error) {
      if (!(error instanceof EditRejected)) throw error;
      tx.set(editRef, {
        ...terminal('rejected', error.code),
        ...(error.code === 'conflict' ? {currentRevision} : {}),
      });
      return error.code;
    }
  }, {maxAttempts: 5});
}

async function waitForFirestore() {
  const until = Date.now() + 45000;
  while (Date.now() < until) {
    try {
      await fetch('http://127.0.0.1:8080/', {signal: AbortSignal.timeout(1000)});
      return;
    } catch {
      await new Promise(resolve => setTimeout(resolve, 400));
    }
  }
  throw new Error('Firestore emulator did not start.');
}

async function worker() {
  fixtureOnly();
  const { initializeTestEnvironment } = await import('@firebase/rules-unit-testing');
  await waitForFirestore();
  const env = await initializeTestEnvironment({projectId, firestore: {host: '127.0.0.1', port: 8080}});
  try {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      const queued = new Set();
      let tail = Promise.resolve();
      function enqueue(ref, processRequest) {
        if (queued.has(ref.path)) return;
        queued.add(ref.path);
        tail = tail.then(async () => {
          try {
            const outcome = await processRequest(db, ref);
            if (outcome === 'pending' && !stopping) setTimeout(() => enqueue(ref, processRequest), 250);
          } catch {
            // Leave the intent pending if the emulator is temporarily unavailable.
            if (!stopping) setTimeout(() => enqueue(ref, processRequest), 2000);
          } finally {
            queued.delete(ref.path);
          }
        });
      }
      let stopping = false;
      await new Promise((resolve, reject) => {
        const unsubscribe = [
          [collectionGroup(db,'editIntents'), 'status', 'pending', processEdit],
          [collectionGroup(db,'socialIntents'), 'status', 'pending', processSocial],
          [collectionGroup(db,'shareIntents'), 'status', 'pending', processShare],
          [collection(db,'tripMeta'), 'state', 'DELETION_PENDING', (db,ref) => purgeTrip(db,ref.id)],
          [collection(db,'posts'), 'status', 'deletion-pending', (db,ref) => purgePost(db,ref.id)],
        ]
          .map(([root, field, status, processRequest]) => {
            const pending = query(root, where(field, '==', status), limit(12));
            return onSnapshot(pending, snapshot => {
              for (const entry of snapshot.docs) enqueue(entry.ref, processRequest);
            }, reject);
          });
        for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
          stopping = true;
          unsubscribe.forEach(stop => stop());
          resolve();
        });
      });
      await tail;
    });
  } finally {
    await env.cleanup();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  worker().catch(() => {
    console.error('The local trip edit worker stopped.');
    process.exitCode = 1;
  });
}
