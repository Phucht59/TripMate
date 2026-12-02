import { createHash } from 'node:crypto';

const allowed = {destinations: 5, places: 50, guides: 10, profiles: 5, posts: 40};

export function parseCatalogRelease(bytes, {real = false} = {}) {
  if (Buffer.byteLength(bytes) > 384 * 1024) throw new Error('B04 release exceeds bounds');
  const {releaseId, digest, ...release} = JSON.parse(bytes);
  // Remove the publication fields without re-encoding the Python numbers.
  const signed = bytes.slice(0, -1)
    .replace('"digest":' + JSON.stringify(digest) + ',', '')
    .replace('"releaseId":' + JSON.stringify(releaseId) + ',', '') + '\n';
  const prefix = real ? 'b11-' : 'b04-';
  if (release.schema !== 1 || release.synthetic !== !real ||
      !/^[a-f0-9]{64}$/.test(digest) || releaseId !== prefix + digest.slice(0, 24) ||
      createHash('sha256').update(signed).digest('hex') !== digest ||
      Object.entries(allowed).some(([kind, cap]) => !Array.isArray(release[kind]) || release[kind].length > cap)) {
    throw new Error('Invalid B04 publication');
  }
  return {releaseId, digest, release};
}
