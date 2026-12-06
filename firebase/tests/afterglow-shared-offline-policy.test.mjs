import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeViewerItinerary } from '../share-b10.mjs';

test('shared offline eligibility requires explicit destination and every displayed place field', () => {
  const source = { attribution: 'Synthetic source', preparedDestinationFields: ['name'], preparedPlaceFields: ['name', 'address'] };
  const catalog = { synthetic: true, digest: 'policy', releaseId: 'fixture', sources: { source },
    viewerSources: { source: { destination: true, place: true, address: true } } };
  const meta = { destinationId: 'demo', zone: 'Etc/UTC', startDay: null, revision: 1, title: 'PRIVATE' };
  const destination = { name: 'Synthetic destination', sourceId: 'source' };
  const plan = { days: [{ stops: [{ placeId: 'quay', mode: 'FLEXIBLE_LOCAL', minute: 600 }] }] };
  const places = new Map([['quay', { sourceId: 'source', destinationId: 'demo', category: 'Culture', name: 'Quay', address: 'Example address' }]]);
  const make = () => safeViewerItinerary(meta, plan, catalog, destination, places);
  assert.equal(make().offlineAllowed, true);
  assert.doesNotMatch(JSON.stringify(make()), /PRIVATE|placeId/);
  source.preparedPlaceFields = ['name'];
  assert.equal(make().offlineAllowed, false, 'displayed address needs explicit offline permission');
  catalog.viewerSources.source.address = false;
  assert.equal(make().offlineAllowed, true, 'an undisplayed address is not stored');
  source.preparedPlaceFields = [];
  assert.equal(make().offlineAllowed, false, 'place name needs explicit offline permission');
  source.preparedPlaceFields = ['name'];
  source.preparedDestinationFields = [];
  assert.equal(make().offlineAllowed, false, 'destination name needs explicit offline permission');
  source.preparedDestinationFields = ['name'];
  catalog.synthetic = false;
  catalog.schema = 1;
  catalog.edition = 'singapore-reviewed';
  catalog.releaseId = `b11-${'a'.repeat(24)}`;
  assert.equal(make().offlineAllowed, false, 'non-synthetic releases remain unsupported');
});
