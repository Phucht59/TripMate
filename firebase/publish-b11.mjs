import { readFile } from 'node:fs/promises';
import { doc, getDocFromServer } from 'firebase/firestore';
import { publishCatalog } from './publish-b04.mjs';
import { checkPublishingEnvironment } from './publish-b09.mjs';

export const singaporeRelease = new URL('../data/staged/b11/current.json', import.meta.url);
const source = 'stb-tourist-attractions';
const licence = 'https://data.gov.sg/open-data-licence';
const slug = /^[a-z0-9][a-z0-9-]{0,47}$/;
const text = (value, cap) => typeof value === 'string' && value.trim() && value.length <= cap;
const object = (row, keys) => row && Object.keys(row).sort().join(',') === keys.split(',').sort().join(',');
const fields = {
  destinations: 'id,sourceId,name,area,description,zone',
  places: 'id,sourceId,sourceRef,name,searchAliases,category,destinationId,observedOn,freshness',
  guides: 'id,sourceId,name,description,destinationId,version,days',
  profiles: 'id,sourceId,name,bio',
  posts: 'id,sourceId,authorId,title,body,publishedAt,version,attachment',
};
const limits = {destinations: 1, places: 50, guides: 10, profiles: 3, posts: 1};

function validateSingapore(release) {
  const policy = release.sourcePolicies?.[source];
  const metadata = release.sources?.[source];
  if (!object(release, 'schema,synthetic,region,assets,eligibility,sourcePolicies,sources,digest,releaseId,destinations,places,guides,profiles,posts') ||
      release.synthetic !== false || release.region !== 'singapore' || !object(release.assets, '') ||
      !object(release.sources, 'stb-tourist-attractions,tripmate-editorial,sandbox-social') ||
      !object(release.sourcePolicies, 'stb-tourist-attractions,tripmate-editorial,sandbox-social') ||
      policy?.status !== 'eligible' || policy.terms !== licence || policy.viewerAddress !== false ||
      metadata?.terms !== licence || !metadata.attribution?.includes(licence) ||
      metadata.preparedPlaceFields?.length !== 0 || metadata.placeTextCopy?.length !== 0 ||
      !object(release.eligibility, 'withdrawn,withheldAddresses') ||
      Object.values(release.eligibility).some(ids => !Array.isArray(ids) || ids.length > 50 ||
        ids.some(id => !Number.isSafeInteger(id) || id < 1) || new Set(ids).size !== ids.length)) return false;
  for (const [kind, keys] of Object.entries(fields)) {
    const rows = release[kind];
    if (!Array.isArray(rows) || rows.length > limits[kind] ||
        new Set(rows.map(row => row.id)).size !== rows.length || rows.some(row => {
          const optional = kind === 'places' ? ['coordinates','address'].filter(key => Object.hasOwn(row,key)) : [];
          return !object(row, [keys, ...optional].join(',')) || !slug.test(row.id);
        })) return false;
  }
  const ids = new Set(release.places.map(place => place.id));
  return release.destinations.length === 1 && release.destinations[0].id === 'singapore' &&
    release.destinations[0].zone === 'Asia/Singapore' && release.destinations[0].sourceId === 'tripmate-editorial' &&
    release.profiles.length === 3 && release.profiles.every(row => ['mira','theo','jun'].includes(row.id) && row.sourceId === 'sandbox-social') &&
    release.posts.length === 1 && release.posts[0].id === 'sandbox-singapore-river-plan' &&
    release.posts[0].sourceId === 'sandbox-social' && release.posts[0].authorId === 'mira' &&
    object(release.posts[0].attachment, 'id,kind,version') && release.posts[0].attachment.kind === 'guide' &&
    release.posts[0].attachment.id === 'singapore-river-and-bay' &&
    release.places.every(row => row.destinationId === 'singapore' && row.sourceId === source &&
      !release.eligibility.withdrawn.includes(Number(row.sourceRef)) &&
      (!release.eligibility.withheldAddresses.includes(Number(row.sourceRef)) || !Object.hasOwn(row,'address')) &&
      /^[1-9][0-9]{0,9}$/.test(row.sourceRef) && row.id === 'stb-' + row.sourceRef && text(row.name, 160) &&
      ['Culture','Food','Outdoors','Waterfront'].includes(row.category) && row.freshness === 'stale' &&
      /^2018-06-\d{2}$/.test(row.observedOn) && Array.isArray(row.searchAliases) && row.searchAliases.length === 1 &&
      text(row.searchAliases[0], 160) && (!Object.hasOwn(row,'address') || text(row.address,220)) &&
      (!Object.hasOwn(row,'coordinates') || Array.isArray(row.coordinates) && row.coordinates.length === 2 &&
        row.coordinates.every(Number.isFinite) && row.coordinates[0] >= 1.14 && row.coordinates[0] <= 1.50 &&
        row.coordinates[1] >= 103.58 && row.coordinates[1] <= 104.14)) &&
    release.guides.every(guide => guide.sourceId === 'tripmate-editorial' && guide.destinationId === 'singapore' &&
      /^v[1-9][0-9]{0,5}$/.test(guide.version) && Array.isArray(guide.days) && guide.days.length > 0 && guide.days.length <= 7 &&
      guide.days.every(day => object(day,'name,stops') && text(day.name,100) && Array.isArray(day.stops) &&
        day.stops.length > 0 && day.stops.length <= 8 && day.stops.every(id => ids.has(id))));
}

export async function publishB11(db, {bytes, expectedRelease, recipientDirectory} = {}) {
  checkPublishingEnvironment();
  const release = bytes ?? await readFile(singaporeRelease, 'utf8');
  if (Buffer.byteLength(release) > 96 * 1024 || !validateSingapore(JSON.parse(release))) {
    throw new Error('Singapore publication did not pass the field and membership profile');
  }
  const previous = expectedRelease === undefined
    ? (await getDocFromServer(doc(db, 'catalog/current'))).data()?.releaseId ?? null : expectedRelease;
  return publishCatalog(db, release, {real: true, expectedRelease: previous, recipientDirectory});
}
