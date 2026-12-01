
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { doc, runTransaction, Timestamp } from 'firebase/firestore';
import { projectTripSources } from './project-b05.mjs';

const raw = new URL('../data/staged/b04/current.json', import.meta.url);
const allowed = { destinations: 5, places: 50, guides: 10, profiles: 5, posts: 40 };

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort()
      .map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

function immutable(writes, existing, ref, data) {
  if (!existing.exists()) {
    writes.push([ref, data]);
  } else if (canonical(existing.data()) !== canonical(data)) {
    throw new Error('An immutable catalog document changed. Publish it under a new version.');
  }
}

export async function publishB04(db) {
  return publishCatalog(db, await readFile(raw, 'utf8'));
}

export async function publishCatalog(db, bytes, {real = false, expectedRelease} = {}) {
  if (Buffer.byteLength(bytes) > 384 * 1024) throw new Error('B04 release exceeds bounds');
  const { releaseId, digest, ...release } = JSON.parse(bytes);
  const serialized = bytes.slice(0, -1);
  // Pipeline fields are sorted and canonical. Strip only the two publication fields
  // so that the digest also preserves Python's representation of fixture numbers.
  const signed = serialized
    .replace('"digest":' + JSON.stringify(digest) + ',', '')
    .replace('"releaseId":' + JSON.stringify(releaseId) + ',', '') + '\n';
  const prefix = real ? 'b11-' : 'b04-';
  if (release.schema !== 1 || release.synthetic !== !real ||
      !/^[a-f0-9]{64}$/.test(digest) || releaseId !== prefix + digest.slice(0, 24) ||
      createHash('sha256').update(signed).digest('hex') !== digest ||
      Object.entries(allowed).some(([kind, cap]) => !Array.isArray(release[kind]) || release[kind].length > cap)) {
    throw new Error('Invalid B04 publication');
  }

  const root = 'catalogReleases/' + releaseId;
  const {sources: tripSources, templatePost, templateKey} = await projectTripSources(releaseId, release);
  await runTransaction(db, async transaction => {
    const ref = path => doc(db, path);
    const guideVersion = (id, version) => ref('guideVersions/' + id + '/versions/' + version);
    const postVersion = ({id, version}) => ref('posts/' + id + '/versions/' + version);
    const catalogRef = ref('catalog/current');
    if (expectedRelease !== undefined && (await transaction.get(catalogRef)).data()?.releaseId !== (expectedRelease ?? undefined)) {
      throw new Error('Catalog activation conflict');
    }
    const policyRef = ref('catalogEligibility/singapore');
    if (real) {
      const previous = (await transaction.get(policyRef)).data();
      if (previous && Object.entries(previous).some(([key, ids]) =>
        ids.some(id => !release.eligibility[key].includes(id)))) {
        throw new Error('Singapore release would restore a suppressed source or field');
      }
    }
    const catalogDocs = ['destinations','places','guides'].flatMap(kind => release[kind].map(row =>
      ref(root + '/' + kind + '/' + row.id)));
    const guarded = [
      ...(real ? catalogDocs : []),
      ...tripSources.map(([key]) => ref(root + '/tripSources/' + key)),
      ...release.guides.map(({id, version}) => guideVersion(id, version)),
      ...release.profiles.map(({id}) => ref('profiles/' + id)),
      ...release.posts.flatMap(post => [ref('posts/' + post.id), postVersion(post)]),
    ];
    // Read all guarded records before writing. An author withdrawal during seeding
    // forces a transaction retry and remains terminal.
    const existing = new Map();
    for (const document of guarded) existing.set(document.path, await transaction.get(document));
    const writes = [];
    const catalogWrite = (target, data) => {
      if (real) immutable(writes, existing.get(target.path), target, data);
      else writes.push([target, data]);
    };
    for (const [key, content] of tripSources) {
      const target = ref(root + '/tripSources/' + key);
      immutable(writes, existing.get(target.path), target, content);
    }
    for (const kind of ['destinations', 'places']) {
      for (const {id, ...row} of release[kind]) {
        catalogWrite(ref(root + '/' + kind + '/' + id), {schema: 1, ...row});
      }
    }
    for (const {id, days, ...card} of release.guides) {
      catalogWrite(ref(root + '/guides/' + id), {schema: 1, ...card});
      const version = guideVersion(id, card.version);
      immutable(writes, existing.get(version.path), version, {schema: 1, ...card, days});
    }
    for (const {id, name, bio} of release.profiles) {
      const profile = ref('profiles/' + id);
      if (existing.get(profile.path).data()?.status !== 'disabled' && !existing.get(profile.path).data()?.freezePublication) {
        writes.push([profile, {schema: 1, releaseId, name, bio, status: 'active'}]);
      }
    }
    for (const post of release.posts) {
      const {id, version, title, sourceId, authorId, body, image, publishedAt, attachment} = post;
      const header = ref('posts/' + id);
      const previous = existing.get(header.path);
      if (['removed','deletion-pending'].includes(previous.data()?.status) ||
          existing.get('profiles/' + authorId).data()?.status === 'disabled' ||
          existing.get('profiles/' + authorId).data()?.freezePublication) continue;
      const content = {schema: 1, sourceId, title, body};
      if (image) content.image = image;
      if (attachment) content.attachment = attachment;
      const exact = postVersion(post);
      immutable(writes, existing.get(exact.path), exact, content);
      writes.push([header, {
        schema: 1, releaseId, authorId, title, version, status: 'published',
        audience: 'members', ...(real ? {synthetic: true} : {}),
        ...(image ? {image} : {}), publishedAt: Timestamp.fromDate(new Date(publishedAt)),
        ...(id === templatePost ? {templateKey} : {}),
      }]);
    }
    writes.push([catalogRef, {
      schema: 1, releaseId, digest, sources: release.sources, synthetic: !real,
      ...(real ? {edition:'singapore-reviewed'} : {}),
      communitySources: Object.fromEntries(Object.entries(release.sourcePolicies)
        .filter(([, policy]) => policy.status === 'eligible' && policy.communityPublish === true)
        .map(([id, policy]) => [id, {
          place: ['id', 'name', 'category'].every(field => policy.fields.places?.includes(field)),
          guide: ['id', 'name', 'version'].every(field => policy.fields.guides?.includes(field)),
        }])),
      viewerSources: Object.fromEntries(Object.entries(release.sourcePolicies)
        .filter(([, policy]) => policy.status === 'eligible' && policy.liveViewer === true)
        .map(([id, policy]) => [id, {
          destination: policy.fields.destinations?.includes('name') === true,
          place: ['name', 'category'].every(field => policy.fields.places?.includes(field)),
          address: policy.viewerAddress !== false && policy.fields.places?.includes('address') === true,
        }])),
      durableTripPlaces: Object.fromEntries(Object.entries(release.sourcePolicies)
        .filter(([, policy]) => policy.status === 'eligible' && policy.privateTripCopy === 'durable-v1' &&
          ['id', 'name'].every(field => policy.fields.places?.includes(field)))
        .map(([id]) => [id, true])),
    }]);
    for (const [document, projection] of writes) transaction.set(document, projection);
    if (real) transaction.set(policyRef, release.eligibility);
  });
  return releaseId;
}
