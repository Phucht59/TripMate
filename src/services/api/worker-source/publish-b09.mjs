import { doc, isAdminFirestore, runTransaction, serverTimestamp } from './firestore-port.mjs';
import { editDigest, EditRejected, fields, normalizePlan, requireEdit } from './plan-b06.mjs';
import { admittedCatalog } from './catalog-mode.mjs';

const demoProject = value => typeof value === 'string' && /^demo-[a-z0-9-]+$/.test(value);
const id = /^[a-z0-9][a-z0-9-]{0,47}$/;
const postId = /^story-[a-z0-9]{20}$/;
const operationId = /^[A-Za-z0-9]{20}$/;
const versionId = /^v[1-9][0-9]{0,5}$/;
const digestId = /^[a-f0-9]{64}$/;
const media = ['harbor', 'terrace'];
const categories = new Set(['Waterfront', 'Culture', 'Outdoors', 'Food']);
const loopbackEmulator = value => {
  const match = /^127\.0\.0\.1:(\d+)$/.exec(value ?? '');
  const port = Number(match?.[1]);
  return Number.isInteger(port) && port > 0 && port <= 65535;
};
const text = (value, cap) => typeof value === 'string' &&
  value.trim() === value && value.length > 0 && value.length <= cap;
const matches = (pattern, value) => typeof value === 'string' && pattern.test(value);
const summarySegmenter = new Intl.Segmenter('und', {granularity: 'grapheme'});

export function storySummary(body) {
  const normalized = body.replace(/\s+/gu, ' ').trim();
  let result = '', count = 0;
  for (const {segment} of summarySegmenter.segment(normalized)) {
    const size = Array.from(segment).length;
    if (count + size > 180) return result + '…';
    result += segment;
    count += size;
  }
  return result;
}

export function checkPublishingEnvironment(db) {
  if (isAdminFirestore(db)) return;
  if (!['interactive-demo', 'canonical-ephemeral'].includes(process.env.TRIPMATE_RUN_KIND) ||
      !demoProject(process.env.GCLOUD_PROJECT) ||
      (db !== undefined && db.app?.options.projectId !== process.env.GCLOUD_PROJECT) ||
      !loopbackEmulator(process.env.FIRESTORE_EMULATOR_HOST) ||
      !loopbackEmulator(process.env.FIREBASE_AUTH_EMULATOR_HOST)) {
    throw new Error('Social publication is available on local demo emulators.');
  }
}

export function selectItinerary(plan, selection, places, destination) {
  const byId = new Map(plan.days.flatMap((day, index) =>
    day.stops.map(row => [row.id, {row, index}])));
  const groups = new Map();
  for (const item of selection) {
    const stop = byId.get(item);
    const place = places.get(stop?.row.placeId);
    requireEdit(stop && place && place.destinationId === destination &&
      ['UNSCHEDULED', 'FLEXIBLE_LOCAL'].includes(stop.row.mode) &&
      categories.has(place.category), 'source-unavailable');
    const entries = groups.get(stop.index) ?? [];
    entries.push({placeId: stop.row.placeId, title: place.name, attribution: place.attribution});
    groups.set(stop.index, entries);
  }
  return [...groups.entries()].sort(([a], [b]) => a - b).map(([, stops], index) => ({
    day: index + 1, stops,
  }));
}

function checkDraft(draft, incomplete = false) {
  const livingGuide = draft && Object.hasOwn(draft, 'guide');
  const uploads = draft && Object.hasOwn(draft, 'media');
  const audience = draft && Object.hasOwn(draft, 'audience');
  fields(draft, ['post', 'base', 'title', 'body', 'image', 'attachment', 'trip',
    ...(livingGuide ? ['guide'] : []), ...(uploads ? ['media'] : []), ...(audience ? ['audience'] : [])]);
  requireEdit(!audience || ['members', 'private'].includes(draft.audience));
  requireEdit(draft.post === null ? draft.base === null :
    matches(postId, draft.post) && matches(versionId, draft.base));
  requireEdit((incomplete && draft.title === '' || text(draft.title, 120)) &&
    (incomplete && draft.body === '' || text(draft.body, 1800)) &&
    (draft.image === null || media.includes(draft.image)));
  if (uploads) {
    requireEdit(!livingGuide && draft.image === null &&
      Array.isArray(draft.media) && draft.media.length >= 1 && draft.media.length <= 4 &&
      new Set(draft.media).size === draft.media.length &&
      draft.media.every(asset => matches(digestId, asset)));
  }
  if (livingGuide) {
    requireEdit(!audience || draft.audience === 'members');
    requireEdit(draft.attachment === null && draft.trip === null);
    const {guide} = draft;
    fields(guide, ['destinationId', 'days']);
    requireEdit((incomplete && guide.destinationId === null || matches(id, guide.destinationId)) &&
      Array.isArray(guide.days) && guide.days.length >= 1 && guide.days.length <= 7);
    let stops = 0;
    for (const day of guide.days) {
      fields(day, ['label', 'places']);
      requireEdit((incomplete && day.label === '' || text(day.label, 80)) &&
        Array.isArray(day.places) && (incomplete || day.places.length > 0) &&
        day.places.length <= 12 && new Set(day.places).size === day.places.length &&
        day.places.every(place => matches(id, place)));
      stops += day.places.length;
    }
    requireEdit(stops <= 12, 'limit');
  }
  if (draft.attachment !== null) {
    const attachment = draft.attachment;
    fields(attachment, ['kind', 'id', 'version']);
    requireEdit(matches(id, attachment.id) && (attachment.kind === 'place' ?
      attachment.version === '' : attachment.kind === 'guide' && matches(versionId, attachment.version)));
  }
  if (draft.trip !== null) {
    const trip = draft.trip;
    fields(trip, ['id', 'revision', 'items']);
    requireEdit(matches(operationId, trip.id) && Number.isSafeInteger(trip.revision) &&
      trip.revision > 0 && Array.isArray(trip.items) && trip.items.length > 0 && trip.items.length <= 12 &&
      new Set(trip.items).size === trip.items.length &&
      trip.items.every(item => matches(/^[A-Za-z0-9:]{22,72}$/, item)));
  }
}

async function projection(read, uid, draft, target) {
  checkDraft(draft);
  const member = await read('members/' + uid);
  requireEdit(member?.enabled === true && member.status !== 'disabling' && matches(id, member.profileId), 'denied');
  const catalog = await read('catalog/current');
  requireEdit(admittedCatalog(catalog) && matches(id, catalog.releaseId), 'source-unavailable');
  requireEdit(catalog.synthetic || draft.image == null, 'source-unavailable');
  const root = 'catalogReleases/' + catalog.releaseId;
  const profile = await read('profiles/' + member.profileId);
  requireEdit(profile?.status === 'active' && profile.releaseId === catalog.releaseId &&
    text(profile.name, 120), 'denied');
  const previous = await read('posts/' + target);
  if (draft.post === null) {
    requireEdit(!previous, 'conflict');
  } else {
    requireEdit(previous?.status === 'published' && ['members', 'private'].includes(previous.audience) &&
      previous.authorId === member.profileId && previous.releaseId === catalog.releaseId, 'denied');
    requireEdit((await read('socialOwners/' + target))?.uid === uid, 'denied');
    requireEdit(previous.version === draft.base, 'conflict');
    requireEdit((previous.publicationKind === 'guide') === Boolean(draft.guide), 'denied');
  }
  const revision = previous ? Number(previous.version.slice(1)) + 1 : 1;
  requireEdit(revision <= 999999, 'conflict');
  const version = 'v' + revision;
  const uploads = await Promise.all((draft.media ?? []).map(async id => {
    const asset = await read(`users/${uid}/v5Media/${id}`);
    requireEdit(asset?.schema === 1 &&
      ((asset.status === 'ready' && asset.expiresAt >= Date.now()) ||
       (asset.status === 'published' && asset.postId === target)) &&
      Number.isSafeInteger(asset.width) && asset.width > 0 &&
      Number.isSafeInteger(asset.height) && asset.height > 0, 'source-unavailable');
    return {id, width: asset.width, height: asset.height,
      ...(asset.kind === 'video' ? {kind: 'video'} : {})};
  }));
  async function eligible(kind, identifier) {
    const row = await read(root + '/' + kind + 's/' + identifier);
    const policy = catalog.sources?.[row?.sourceId];
    requireEdit(row && catalog.communitySources?.[row.sourceId]?.[kind] === true &&
      text(row.name, 160) && text(policy?.attribution, 280) && text(policy?.version, 120), 'source-unavailable');
    return {...row, attribution: policy.attribution, rightsVersion: policy.version};
  }
  let attachment = null;
  if (draft.attachment !== null) {
    const {kind, id: identifier, version: exact} = draft.attachment;
    const row = await eligible(kind, identifier);
    if (kind === 'guide') requireEdit(row.version === exact &&
      await read('guideVersions/' + identifier + '/versions/' + exact), 'source-unavailable');
    attachment = {...draft.attachment, title: row.name, attribution: row.attribution};
  }
  let template = null;
  if (draft.guide) {
    const {destinationId, days: requested} = draft.guide;
    const destination = await read(root + '/destinations/' + destinationId);
    requireEdit(text(destination?.name, 160), 'source-unavailable');
    const places = new Map();
    for (const placeId of new Set(requested.flatMap(day => day.places))) {
      const place = await eligible('place', placeId);
      requireEdit(place.destinationId === destinationId &&
        catalog.durableTripPlaces?.[place.sourceId] === true, 'source-unavailable');
      places.set(placeId, {placeId, title: place.name, attribution: place.attribution});
    }
    const days = requested.map(({label, places: ids}, index) => ({
      day: index + 1, label, stops: ids.map(place => places.get(place)),
    }));
    template = {title: draft.title, destination: destination.name, days, destinationId,
      attribution: [...new Set([...places.values()].map(place => place.attribution))].join(' · '),
      key: 'template:' + target + ':' + version};
  } else if (draft.trip !== null) {
    const {id: tripId, revision: expected, items} = draft.trip;
    const meta = await read('tripMeta/' + tripId);
    requireEdit(meta?.ownerId === uid && ['OPEN', 'CLOSED'].includes(meta.state), 'denied');
    requireEdit(meta.revision === expected, 'source-changed');
    const raw = await read('tripPlans/' + tripId);
    requireEdit(raw?.tripId === tripId && [1, 2].includes(raw.schema) &&
      meta.planRevision === raw.revision, 'source-changed');
    requireEdit(matches(id, meta.destinationId), 'source-unavailable');
    const destination = await read(root + '/destinations/' + meta.destinationId);
    requireEdit(text(destination?.name, 160), 'source-unavailable');
    const plan = normalizePlan(tripId, raw);
    const indexed = new Map(plan.days.flatMap(day => day.stops.map(stop => [stop.id, stop])));
    const places = new Map();
    for (const item of items) {
      const placeId = indexed.get(item)?.placeId;
      requireEdit(matches(id, placeId), 'source-unavailable');
      if (!places.has(placeId)) {
        const place = await eligible('place', placeId);
        requireEdit(catalog.durableTripPlaces?.[place.sourceId] === true, 'source-unavailable');
        places.set(placeId, place);
      }
    }
    const days = selectItinerary(plan, items, places, meta.destinationId);
    const attribution = [...new Set(days.flatMap(day => day.stops.map(row => row.attribution)))].join(' · ');
    template = {title: draft.title, destination: destination.name, days, attribution,
      destinationId: meta.destinationId, key: 'template:' + target + ':' + version};
  }
  const visible = {title: draft.title, body: draft.body, image: draft.image, attachment, template,
    audience: draft.audience ?? 'members',
    version, releaseId: catalog.releaseId, synthetic: catalog.synthetic === true,
    authorId: member.profileId, authorName: profile.name,
    ...(uploads.length ? {media: uploads} : {}),
    ...(draft.guide ? {publicationKind:'guide', guideDestinationId: template.destinationId} : {})};
  return {visible, previous};
}

function checkEnvelope(body, now) {
  fields(body, ['status', 'kind', 'issuedAt', 'payload']);
  requireEdit(body.status === 'pending' && Number.isSafeInteger(body.issuedAt) &&
    body.issuedAt >= now - 15 * 60 * 1000 && body.issuedAt <= now + 60 * 1000, 'expired');
  requireEdit(['preview', 'publish', 'remove', 'cancel', 'save-guide-draft', 'discard-guide-draft',
    'save-story-draft', 'discard-story-draft'].includes(body.kind));
}

export async function processSocial(db, ref) {
  checkPublishingEnvironment(db);
  const [root, uid, group, op, ...extra] = ref.path.split('/');
  if (root !== 'users' || group !== 'socialIntents' || !matches(operationId, op) || extra.length) {
    throw new Error('Invalid social queue path');
  }
  return runTransaction(db, async tx => {
    const read = async path => (await tx.get(doc(db, path))).data();
    const body = (await tx.get(ref)).data();
    if (body?.status !== 'pending') return;
    const done = (status, values = {}) => tx.set(ref, {
      status, kind: body.kind, inputDigest: editDigest(body), retainedAt:Date.now(), ...values,
    });
    try {
      const now = Date.now();
      checkEnvelope(body, now);
      const payload = body.payload;
      const receipt = doc(db, 'users', uid, 'socialReceipts', op);
      if (body.kind === 'preview') {
        checkDraft(payload);
        const target = payload.post ?? 'story-' + op.toLowerCase();
        const {visible} = await projection(read, uid, payload, target);
        done('ready', {target, visible, digest: editDigest(visible), createdAt: now, draft: payload});
        return 'ready';
      }
      const member = await read('members/' + uid);
      requireEdit(member?.enabled === true && member.status !== 'disabling' && matches(id, member.profileId), 'denied');
      requireEdit(!(await tx.get(receipt)).exists(), 'conflict');
      const draftRef = doc(db, 'users', uid, 'guideDrafts', 'current');
      const storyDraftRef = doc(db, 'users', uid, 'storyDrafts', 'current');
      if (['save-guide-draft', 'discard-guide-draft'].includes(body.kind)) {
        const saving = body.kind === 'save-guide-draft';
        fields(payload, saving ? ['expected', 'draft'] : ['expected']);
        const current = (await tx.get(draftRef)).data();
        const revision = (current?.revision ?? 0) + 1;
        requireEdit(Number.isSafeInteger(payload.expected) && payload.expected === revision - 1, 'conflict');
        if (saving) {
          checkDraft(payload.draft, true);
          requireEdit(Object.hasOwn(payload.draft, 'guide'));
          if (payload.draft.post !== null) {
            const post = await read('posts/' + payload.draft.post);
            requireEdit(post?.publicationKind === 'guide' && post.status === 'published' &&
              (await read('socialOwners/' + payload.draft.post))?.uid === uid, 'denied');
            requireEdit(post.version === payload.draft.base, 'conflict');
          }
        }
        tx.set(draftRef, {revision, draft: saving ? payload.draft : null});
        done('draft-saved', {revision});
        return 'draft-saved';
      }
      if (['save-story-draft', 'discard-story-draft'].includes(body.kind)) {
        const saving = body.kind === 'save-story-draft';
        fields(payload, saving ? ['expected', 'draft'] : ['expected']);
        const current = (await tx.get(storyDraftRef)).data();
        const revision = (current?.revision ?? 0) + 1;
        requireEdit(Number.isSafeInteger(payload.expected) && payload.expected === revision - 1, 'conflict');
        const draft = saving ? payload.draft : null;
        if (saving) {
          checkDraft(draft, true);
          requireEdit(draft.post === null && !Object.hasOwn(draft, 'guide'));
        }
        const next = new Set(draft?.media ?? []);
        const assets = [];
        for (const id of new Set([...(current?.draft?.media ?? []), ...next])) {
          const ref = doc(db, 'users', uid, 'v5Media', id);
          const row = (await tx.get(ref)).data();
          if (next.has(id)) requireEdit(row?.status === 'ready' && row.expiresAt >= now, 'source-unavailable');
          if (row?.status === 'ready') assets.push({id, ref, row});
        }
        const previews = [];
        for (const {id, ref, row} of assets) {
          const kept = next.has(id);
          tx.update(ref, {expiresAt: now + (kept ? 7 * 24 : 6) * 60 * 60 * 1000});
          if (kept) previews.push({id, width: row.width, height: row.height, ...(row.kind === 'video' ? {kind: 'video'} : {})});
        }
        const media = new Map(previews.map(item => [item.id, item]));
        const mediaPreviews = [...next].map(id => media.get(id));
        tx.set(storyDraftRef, {revision, draft, mediaPreviews,
          ...(mediaPreviews.length ? {mediaExpiresAt: now + 7 * 24 * 60 * 60 * 1000} : {})});
        done('draft-saved', {revision});
        return 'draft-saved';
      }
      if (body.kind === 'remove') {
        fields(payload, ['post', 'base']);
        requireEdit(matches(postId, payload.post) && matches(versionId, payload.base));
        const post = doc(db, 'posts', payload.post);
        const previous = (await tx.get(post)).data();
        requireEdit(previous?.authorId === member.profileId && previous.status === 'published', 'denied');
        requireEdit((await read('socialOwners/' + payload.post))?.uid === uid, 'denied');
        requireEdit(previous.version === payload.base, 'conflict');
        tx.update(post, {status: 'deletion-pending'});
        if (previous.audience === 'private') tx.delete(doc(db, 'users', uid, 'privateStoryIndex', payload.post));
        tx.set(receipt, {kind: 'remove', post: payload.post, version: payload.base, committedAt: serverTimestamp(db)});
        done('confirmed', {post: payload.post, version: payload.base});
        return 'confirmed';
      }
      const cancel = body.kind === 'cancel';
      fields(payload, cancel ? ['preview', 'digest'] : ['preview', 'digest', 'audience']);
      requireEdit(matches(operationId, payload.preview) && matches(digestId, payload.digest) &&
        (cancel || ['members', 'private'].includes(payload.audience)));
      const previewRef = doc(db, 'users', uid, 'socialIntents', payload.preview);
      const preview = (await tx.get(previewRef)).data();
      requireEdit(preview?.status === 'ready' && preview.kind === 'preview' &&
        (cancel || preview.createdAt >= now - 15 * 60 * 1000) &&
        preview.digest === payload.digest, 'preview-required');
      if (cancel) {
        tx.set(previewRef, {kind:'preview', status:'canceled', inputDigest:preview.inputDigest});
        done('canceled');
        return 'canceled';
      }
      const {target, draft} = preview;
      const {visible, previous} = await projection(read, uid, draft, target);
      requireEdit(editDigest(visible) === preview.digest, 'source-changed');
      requireEdit(payload.audience === visible.audience, 'review-required');
      const {version, releaseId, authorId, authorName, title, template, image, attachment, synthetic} = visible;
      const post = doc(db, 'posts', target);
      const versionRef = doc(post, 'versions', version);
      const templateRef = template ? doc(db, 'catalogReleases', releaseId, 'tripSources', template.key) : null;
      const origin = doc(db, 'users', uid, 'postOrigins', target, 'versions', version);
      requireEdit(!(await tx.get(versionRef)).exists() && !(await tx.get(origin)).exists() &&
        (!templateRef || !(await tx.get(templateRef)).exists()), 'conflict');
      const savedRef = draft.guide ? draftRef : storyDraftRef;
      const saved = (await tx.get(savedRef)).data();
      const visibleMediaIds = new Set((visible.media ?? []).map(asset => asset.id));
      const retiredMediaRefs = [];
      for (const asset of previous?.media ?? []) {
        if (!digestId.test(asset.id ?? '') || visibleMediaIds.has(asset.id)) continue;
        const ref = doc(db, 'users', uid, 'v5Media', asset.id);
        const stored = (await tx.get(ref)).data();
        if (stored?.status === 'published' && stored.postId === target) retiredMediaRefs.push(ref);
      }
      const summary = storySummary(visible.body);
      tx.set(post, {schema: 1, authorId, authorName, title, summary, version, releaseId, status: 'published', audience: visible.audience,
        attachment: attachment ? {kind: attachment.kind, id: attachment.id, version: attachment.version} : null,
        ...(draft.guide ? {publicationKind:'guide', guideDestinationId: template.destinationId} : {}),
        synthetic,
        publishedAt: previous?.publishedAt ?? serverTimestamp(db), ...(image === null ? {} : {image}),
        ...(visible.media?.length ? {media: visible.media} : {}),
        ...(template ? {templateKey: template.key} : {})});
      if (!previous) tx.set(doc(db, 'socialOwners', target), {uid});
      const privateIndex = doc(db, 'users', uid, 'privateStoryIndex', target);
      if (visible.audience === 'private') tx.set(privateIndex, {schema: 1, version, updatedAt: serverTimestamp(db)});
      else if (previous?.audience === 'private') tx.delete(privateIndex);
      tx.set(versionRef, {schema: 1, title, body: visible.body,
        ...(visible.media?.length ? {media: visible.media} : {}),
        ...(attachment ? {attachment: {kind: attachment.kind, id: attachment.id, version: attachment.version}} : {})});
      for (const asset of visible.media ?? []) {
        tx.update(doc(db, 'users', uid, 'v5Media', asset.id), {
          status: 'published', postId: target, expiresAt: null,
        });
      }
      for (const ref of retiredMediaRefs) {
        tx.update(ref, {status: 'retired', expiresAt: now + 24 * 60 * 60 * 1000});
      }
      if (templateRef) {
        const copy = {schema: 1, kind: 'template', key: template.key, title, version, releaseId,
          sourceId: 'member-editorial', policy: 'durable-v1', rightsVersion: releaseId,
          attribution: template.attribution, destinationId: template.destinationId, destinationName: template.destination,
          parent: {postId: target, version},
          days: template.days.map(day => ({label: day.label ?? 'Day ' + day.day,
            stops: day.stops.map(({title, placeId}) => ({title, placeId}))})),
          itinerary: template.days.map(day => ({id: template.key + ':d' + day.day, day: day.day,
            stops: day.stops.map((row, index) => ({...row, id: template.key + ':d' + day.day + ':i' + index}))})),
        };
        tx.set(templateRef, {...copy, digest: editDigest(copy)});
      }
      tx.set(origin, {post: target, version, trip: draft.trip, createdAt: serverTimestamp(db)});
      if (saved?.draft && editDigest(saved.draft) === editDigest(draft)) {
        tx.set(savedRef, {revision: saved.revision + 1, draft: null});
      }
      tx.set(receipt, {kind: previous ? 'edit' : 'publish', post: target, version, digest: preview.digest,
        committedAt: serverTimestamp(db)});
      tx.set(previewRef, {kind: 'preview', status: 'consumed', inputDigest: preview.inputDigest});
      done('confirmed', {post: target, version});
      return 'confirmed';
    } catch (error) {
      if (!(error instanceof EditRejected)) throw error;
      done('rejected', {code: error.code});
      return error.code;
    }
  }, {maxAttempts: 5});
}
