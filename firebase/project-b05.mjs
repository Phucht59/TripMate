import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const id = /^[a-z0-9][a-z0-9-]{0,47}$/;
const version = /^v[1-9][0-9]{0,5}$/;
const validText = (value, max) => typeof value === 'string' &&
  value.length <= max && value.trim().length > 0;

export async function projectTripSources(releaseId, release) {
  const fixtureUrl = new URL('../data/fixtures/b05/template.json', import.meta.url);
  const input = await readFile(fixtureUrl, 'utf8');
  if (Buffer.byteLength(input) > 8192) throw new Error('Seeded template exceeds its bounds');
  const template = JSON.parse(input);
  const keys = 'days,destinationId,id,postId,postVersion,schema,sourceId,synthetic,title,version';
  const validDays = days => Array.isArray(days) && days.length >= 1 && days.length <= 7 &&
    days.every(day => Object.keys(day).sort().join(',') === 'name,stops' &&
      validText(day.name, 100) && Array.isArray(day.stops) && day.stops.length > 0 &&
      day.stops.length <= 8 && day.stops.every(stop => typeof stop === 'string' && id.test(stop)));
  if (Object.keys(template).sort().join(',') !== keys || template.schema !== 1 ||
      template.synthetic !== true || ![template.id, template.postId, template.sourceId,
        template.destinationId].every(value => typeof value === 'string' && id.test(value)) ||
      ![template.version, template.postVersion].every(value => typeof value === 'string' && version.test(value)) ||
      !validText(template.title, 120) || !validDays(template.days)) {
    throw new Error('Invalid seeded itinerary template');
  }

  const places = new Map(release.places.map(place => [place.id, place]));
  const destinations = new Map(release.destinations.map(item => [item.id, item]));
  const permitted = (sourceId, kind, fields) => {
    const policy = release.sourcePolicies[sourceId];
    return policy?.status === 'eligible' && policy.privateTripCopy === 'durable-v1' &&
      fields.every(field => policy.fields[kind]?.includes(field));
  };
  const copy = (row, key, kind, title, parent = null) => {
    const destination = destinations.get(row.destinationId);
    if (!destination || !permitted(destination.sourceId, 'destinations', ['name']) ||
        !permitted(row.sourceId, kind === 'guide' ? 'guides' : 'posts',
          kind === 'guide' ? ['name', 'days', 'destinationId'] : ['id', 'version'])) return null;
    const days = [];
    for (const day of row.days) {
      const stops = [];
      for (const placeId of day.stops) {
        const place = places.get(placeId);
        if (!place || place.destinationId !== destination.id ||
            !permitted(place.sourceId, 'places', ['id', 'name'])) return null;
        stops.push({placeId, title: place.name});
      }
      days.push({label: day.name, stops});
    }
    const source = release.sources[row.sourceId];
    const provenance = {kind, key, version: row.version, releaseId, sourceId: row.sourceId,
      rightsVersion: source.version, policy: 'durable-v1', attribution: source.attribution, title};
    const document = {schema: 1, ...provenance, destinationId: destination.id,
      destinationName: destination.name, days, parent};
    const digest = createHash('sha256').update(JSON.stringify(document)).digest('hex');
    return [key, {...document, digest}];
  };

  const sources = release.guides.map(row => copy(row,
    'guide:' + row.id + ':' + row.version, 'guide', row.name)).filter(Boolean);
  const parent = release.posts.find(post => post.id === template.postId &&
    post.version === template.postVersion && post.sourceId === template.sourceId);
  const attachment = parent && copy(template, 'template:' + template.id + ':' + template.version,
    'template', template.title, {postId: parent.id, version: parent.version});
  if (attachment) sources.push(attachment);
  return {sources, templatePost: attachment ? parent.id : null, templateKey: attachment?.[0]};
}
