import { doc, runTransaction, serverTimestamp, timestampFromMillis } from './firestore-port.mjs';
import { editDigest, EditRejected, fields, requireEdit, zones } from './plan-b06.mjs';
import { checkPublishingEnvironment } from './publish-b09.mjs';
import { admittedCatalog } from './catalog-mode.mjs';

const key = /^[A-Za-z0-9]{20}$/;
const slug = /^[a-z0-9][a-z0-9-]{0,47}$/;
const digest = /^[a-f0-9]{64}$/;
const categories = new Set(['Waterfront', 'Culture', 'Outdoors', 'Food']);
const maxGrants = 12;
const validity = 15 * 60000;
const matches = (pattern, value) => typeof value === 'string' && pattern.test(value);
const text = (value, limit) => typeof value === 'string' &&
  value.trim() === value && value.length > 0 && value.length <= limit;
const integer = (value, lower, upper) => Number.isSafeInteger(value) && value >= lower && value <= upper;

export function grantStatus(grant, now) {
  if (grant.state === 'REVOKED') return 'revoked';
  return grant.expires !== null && now >= grant.expires ? 'expired' : 'active';
}

export function safeViewerItinerary(meta, plan, catalog, destination, places) {
  if (!admittedCatalog(catalog) || !matches(slug, catalog.releaseId) ||
      !text(catalog.digest, 128) || !catalog.viewerSources?.[destination?.sourceId]?.destination ||
      !text(destination.name, 160) || !zones.includes(meta.zone) ||
      !integer(meta.revision, 1, 2147483647) ||
      !(meta.startDay === null || integer(meta.startDay, 18262, 47475)) ||
      !Array.isArray(plan.days) || plan.days.length < 1 || plan.days.length > 7 ||
      plan.days.some(day => !Array.isArray(day.stops) || day.stops.length > 24)) return null;
  // Offline permission is intentionally narrower than permission to view.
  // An older projection has no such assertion and must be treated as denied.
  let offlineAllowed = catalog.synthetic === true &&
    Array.isArray(catalog.sources?.[destination.sourceId]?.preparedDestinationFields) &&
    catalog.sources[destination.sourceId].preparedDestinationFields.includes('name');
  // No user-authored strings, private IDs, or arbitrary catalog fields.
  const publicStops = (rows, scheduled) => rows.flatMap(row => {
    const place = places.get(row.placeId);
    const policy = catalog.viewerSources?.[place?.sourceId];
    const source = catalog.sources?.[place?.sourceId];
    if (!policy?.place || place.destinationId !== meta.destinationId ||
        !categories.has(place.category) || !text(place.name, 160) ||
        !text(source?.attribution, 280) ||
        ![undefined, 'UNSCHEDULED', 'FLEXIBLE_LOCAL'].includes(row.mode)) return [];
    const address = policy.address === true && text(place.address, 280) ? place.address : null;
    if (!Array.isArray(source.preparedPlaceFields) || !source.preparedPlaceFields.includes('name') ||
        (address !== null && !source.preparedPlaceFields.includes('address'))) offlineAllowed = false;
    return [{
      name: place.name,
      address,
      attribution: source.attribution,
      minute: scheduled && row.mode === 'FLEXIBLE_LOCAL' && integer(row.minute, 0, 1439)
        ? row.minute : null,
    }];
  });
  const unscheduled = plan.unscheduled ?? [];
  if (!Array.isArray(unscheduled) || unscheduled.length > 48 ||
      plan.days.reduce((count, day) => count + day.stops.length, unscheduled.length) > 96) return null;
  const days = plan.days.map((day, index) => ({ordinal: index + 1, stops: publicStops(day.stops, true)}));
  const projectedUnscheduled = publicStops(unscheduled, false);
  return {
    schema: 1, revision: meta.revision, releaseId: catalog.releaseId, policyDigest: catalog.digest,
    destination: destination.name, startDay: meta.startDay, zone: meta.zone,
    days, unscheduled: projectedUnscheduled, offlineAllowed,
  };
}

export async function projectViewerItinerary(read, meta, plan) {
  const catalog = await read('catalog/current');
  if (!matches(slug, catalog?.releaseId) || !matches(slug, meta.destinationId) ||
      !Array.isArray(plan.days) || plan.days.length > 7 ||
      plan.days.some(day => !Array.isArray(day.stops) || day.stops.length > 24) ||
      (plan.unscheduled != null && (!Array.isArray(plan.unscheduled) || plan.unscheduled.length > 48))) return null;
  const root = 'catalogReleases/' + catalog.releaseId;
  const destination = await read(root + '/destinations/' + meta.destinationId);
  const ids = [...new Set([...plan.days.flatMap(day => day.stops), ...(plan.unscheduled ?? [])]
    .map(row => row.placeId).filter(id => matches(slug, id)))];
  if (ids.length > 96) return null;
  const places = new Map();
  for (let i = 0; i < ids.length; i += 8) {
    await Promise.all(ids.slice(i, i + 8).map(async id =>
      places.set(id, await read(root + '/places/' + id))));
  }
  return safeViewerItinerary(meta, plan, catalog, destination, places);
}

const emptyAccess = {revision: 0, viewId: null, entries: []};

export async function processShare(db, reference, clock = Date.now) {
  checkPublishingEnvironment(db);
  const [root, uid, queue, op, ...extra] = reference.path.split('/');
  if (root !== 'users' || queue !== 'shareIntents' || !matches(key, op) || extra.length) {
    throw new Error('Invalid sharing queue path');
  }
  return runTransaction(db, async transaction => {
    const read = async path => (await transaction.get(doc(db, path))).data();
    const command = (await transaction.get(reference)).data();
    if (command?.status !== 'pending') return;
    const now = clock();
    const fingerprint = editDigest(command);
    const finish = (status, value = {}) => transaction.set(reference,
      {status, kind: command.kind, inputDigest: fingerprint, retainedAt:now, ...value});
    try {
      fields(command, ['status', 'kind', 'issuedAt', 'payload']);
      requireEdit(integer(command.issuedAt, now - validity, now + 60000), 'expired-request');
      const payload = command.payload;
      const kind = command.kind;
      const allowed = {
        inspect: ['trip'], preview: ['trip', 'handle', 'expires'],
        grant: ['trip', 'preview', 'digest'], revoke: ['trip', 'handle', 'base'],
      };
      requireEdit(Object.hasOwn(allowed, kind));
      fields(payload, allowed[kind]);
      requireEdit(matches(key, payload.trip));
      const tripId = payload.trip;
      const member = await read('members/' + uid);
      const meta = await read('tripMeta/' + tripId);
      requireEdit(member?.enabled === true && meta?.ownerId === uid &&
        (meta.state === 'OPEN' || (kind === 'inspect' && meta.state === 'CLOSED')), 'unavailable');
      const statePath = 'tripShareStates/' + tripId;
      const state = await read(statePath) ?? emptyAccess;
      const {revision: base, entries} = state;
      if (kind === 'inspect') {
        const view = state.viewId ? await read('tripShareViews/' + state.viewId) : null;
        const catalog = view ? await read('catalog/current') : null;
        const current = meta.state === 'OPEN' && view?.revision === meta.revision &&
          view.releaseId === catalog?.releaseId && view.policyDigest === catalog?.digest;
        const grants = [];
        for (const entry of entries) {
          const recipient = await read('members/' + entry.uid);
          const effective = grantStatus(entry, now);
          grants.push({handle: entry.handle, name: entry.name, expires: entry.expires,
            accessRevision: entry.accessRevision,
            state: effective === 'active' && (!current || recipient?.enabled !== true)
              ? 'unavailable' : effective,
            revocable: effective !== 'revoked' && meta.state === 'OPEN',
          });
        }
        finish('confirmed', {base, grants, lifecycle: meta.state, checkedAt: now});
        return;
      }
      const receiptPath = 'users/' + uid + '/shareReceipts/' + op;
      requireEdit(!(await read(receiptPath)), 'conflict');
      const next = base + 1;
      if (kind === 'revoke') {
        requireEdit(matches(slug, payload.handle) && payload.base === base, 'conflict');
        const previous = entries.find(entry => entry.handle === payload.handle);
        requireEdit(previous?.state === 'ACTIVE' && state.viewId, 'unavailable');
        const revoked = {...previous, state:'REVOKED', accessRevision:next};
        transaction.set(doc(db, statePath), {...state, revision:next,
          entries: entries.map(entry => entry === previous ? revoked : entry)});
        transaction.set(doc(db, 'tripGrants', state.viewId, 'recipients', previous.uid), {
          role:'VIEW', state:'REVOKED', accessRevision:next,
            expiresAt: previous.expires === null ? null : timestampFromMillis(db, previous.expires),
        });
        transaction.delete(doc(db, 'users', previous.uid, 'sharedTripIndex', state.viewId));
        transaction.set(doc(db, receiptPath), {kind, trip:tripId, accessRevision:next,
          inputDigest:fingerprint, committedAt:serverTimestamp(db)});
        finish('confirmed', {accessRevision:next});
        return;
      }

      let previewRef, preview;
      if (kind === 'grant') {
        requireEdit(matches(key, payload.preview) && matches(digest, payload.digest), 'review-required');
        previewRef = doc(db, 'users', uid, 'shareIntents', payload.preview);
        preview = (await transaction.get(previewRef)).data();
        requireEdit(preview?.status === 'ready' && preview.kind === 'preview' &&
          preview.trip === tripId && preview.createdAt >= now - validity &&
          preview.digest === payload.digest, 'review-required');
      }
      const {handle, expires} = preview ?? payload;
      requireEdit(matches(slug, handle) && (expires === null ||
        integer(expires, now + 1, 253402300799999)), 'invalid-expiry');
      const binding = await read('shareRecipients/' + handle);
      requireEdit(text(binding?.uid, 128) && !binding.uid.includes('/') && binding.uid !== uid, 'recipient-unavailable');
      const recipient = await read('members/' + binding.uid);
      const profile = await read('profiles/' + handle);
      const catalog = await read('catalog/current');
      requireEdit(recipient?.enabled === true && recipient.profileId === handle &&
        profile?.status === 'active' && profile.releaseId === catalog?.releaseId &&
        text(profile.name, 120), 'recipient-unavailable');
      const previous = entries.find(entry => entry.handle === handle || entry.uid === binding.uid);
      requireEdit(!previous || (previous.uid === binding.uid && previous.handle === handle), 'recipient-unavailable');
      requireEdit(!previous || grantStatus(previous, now) !== 'active', 'already-active');
      requireEdit(previous || entries.length < maxGrants, 'limit');
      const raw = await read('tripPlans/' + tripId);
      requireEdit(raw?.tripId === tripId && meta.planRevision === raw.revision, 'changed');
      const projected = await projectViewerItinerary(read, meta, raw);
      requireEdit(projected, 'source-unavailable');
      const approval = editDigest({tripId, base, recipient:binding.uid, handle,
        name:profile.name, expires, projected});
      if (kind === 'preview') {
        finish('ready', {trip:tripId, handle, name:profile.name, expires, createdAt:now,
          digest:approval, base, projected, regrant:!!previous});
        return;
      }
      requireEdit(approval === preview.digest, 'changed');
      const viewId = state.viewId ?? op;
      if (!state.viewId) {
        requireEdit(!(await read('tripShareBindings/' + viewId)), 'conflict');
      }
      const entry = {uid:binding.uid, handle, name:profile.name, expires,
        state:'ACTIVE', accessRevision:next};
      transaction.set(doc(db, statePath), {viewId, revision:next,
        entries:[...entries.filter(old => old !== previous), entry]});
      if (!state.viewId) transaction.set(doc(db, 'tripShareBindings', viewId), {trip:tripId});
      transaction.set(doc(db, 'tripShareViews', viewId), projected);
      transaction.set(doc(db, 'tripGrants', viewId, 'recipients', binding.uid), {
        role:'VIEW', state:'ACTIVE', accessRevision:next,
        expiresAt: expires === null ? null : timestampFromMillis(db, expires),
      });
      transaction.set(doc(db, 'users', binding.uid, 'sharedTripIndex', viewId), {schema:1});
      transaction.set(doc(db, receiptPath), {kind:previous ? 'regrant' : 'grant', trip:tripId,
        accessRevision:next, inputDigest:fingerprint, committedAt:serverTimestamp(db)});
      transaction.set(previewRef, {kind:'preview', status:'consumed', inputDigest:preview.inputDigest});
      finish('confirmed', {accessRevision:next});
    } catch (error) {
      if (!(error instanceof EditRejected)) throw error;
      finish('rejected', {code:error.code});
    }
  }, {maxAttempts:5});
}
