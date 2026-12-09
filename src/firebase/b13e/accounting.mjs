import { accounts, dataset, ownerPath, paths, project, review, trip } from '../b13c/pilot.mjs';
import { requireCheck } from '../b13d/gate-a.mjs';

const MiB = 1024 ** 2;
export const maxDynamicPerCollection = 12;
export const envelope = Object.freeze({
  rest:{requests:90, reads:900, writes:28, deletes:0, responseBytes:4 * MiB, seconds:900},
  flutter:{requests:220, reads:1800, writes:100, deletes:0, responseBytes:12 * MiB, seconds:900},
  operator:{requests:70, reads:850, writes:52, deletes:8, responseBytes:4 * MiB, seconds:null},
  cleanup:{requests:32, reads:700, writes:4, deletes:148, responseBytes:4 * MiB, seconds:600},
  storageBytes:4 * MiB, proposedOutboundBytes:32 * MiB,
});
const modes = ['rest', 'flutter', 'operator', 'cleanup'];
export const proposedDeltas = Object.freeze({
  readsPerDay:modes.reduce((n, mode) => n + envelope[mode].reads, 0),
  writesPerDay:modes.reduce((n, mode) => n + envelope[mode].writes, 0),
  deletesPerDay:modes.reduce((n, mode) => n + envelope[mode].deletes, 0),
  storageBytes:envelope.storageBytes, outboundBytesPerMonth:envelope.proposedOutboundBytes,
});

export const stringBytes = value => Buffer.byteLength(value, 'utf8') + 1;
export const documentNameBytes = path => path.split('/').reduce((n, segment) => n + stringBytes(segment), 16);
const fieldsBytes = fields => Object.entries(fields).reduce((n, [key, value]) => n + stringBytes(key) + valueBytes(value), 32);
export const documentBytes = (path, row) => documentNameBytes(path) + fieldsBytes(row);
export function valueBytes(value) {
  if (value === null || typeof value === 'boolean') return 1;
  if (typeof value === 'string') return stringBytes(value);
  if (typeof value === 'number' || value instanceof Date) return 8;
  if (Array.isArray(value)) return value.reduce((n, entry) => n + valueBytes(entry), 0);
  if (value && Object.getPrototypeOf(value) === Object.prototype) return fieldsBytes(value);
  throw new TypeError('Unsupported value for bounded synthetic storage calculation.');
}

function indexFields(row, prefix = '') {
  return Object.entries(row).flatMap(([name, value]) => {
    const key = prefix + name;
    if (Array.isArray(value)) return value.map(item => [key, item]);
    if (value && Object.getPrototypeOf(value) === Object.prototype) return indexFields(value, key + '.');
    return [[key, value], [key, value]];
  });
}

export function storageEstimate(documents, indexes) {
  const totals = {documents:0, nameAndDocumentOverhead:0, fieldAndValueBytes:0, automaticEntries:0,
    automaticBytes:0, compositeEntries:0, compositeBytes:0};
  for (const [path, row] of Object.entries(documents)) {
    const segments = path.split('/');
    const leafName = documentNameBytes(path);
    const parentName = segments.length > 2 ? documentNameBytes(segments.slice(0, -2).join('/')) : 0;
    const entryBase = leafName + parentName + 32;
    totals.documents += 1;
    totals.nameAndDocumentOverhead += leafName + 32;
    totals.fieldAndValueBytes += fieldsBytes(row) - 32;
    for (const [field, value] of indexFields(row)) {
      totals.automaticEntries += 1;
      totals.automaticBytes += entryBase + stringBytes(field) + Math.min(valueBytes(value), 1500);
    }
    for (const {fields} of indexes.filter(index => index.collectionGroup === segments.at(-2))) {
      if (!fields.every(({fieldPath}) => fieldPath === '__name__' || Object.hasOwn(row, fieldPath))) continue;
      totals.compositeEntries += 1;
      totals.compositeBytes += entryBase + fields.reduce((n, {fieldPath}) =>
        n + (fieldPath === '__name__' ? 0 : Math.min(valueBytes(row[fieldPath]), 1500)), 0);
    }
  }
  const docBytes = totals.nameAndDocumentOverhead + totals.fieldAndValueBytes;
  return {...totals, documentBytes:docBytes, modeledBytes:docBytes + totals.automaticBytes + totals.compositeBytes};
}

export function pilotStorage(day, indexes) {
  const {documents} = dataset(day);
  const initial = storageEstimate(documents, indexes);
  const date = new Date(`${day}T23:59:59Z`);
  const worst = structuredClone(documents);
  worst[paths.admission] = {project, review, expiresAt:date, sparkApproved:true, pilotRunId:'x'.repeat(64), phase:'flutter'};
  worst[paths.meta].lastOperationId = 'x'.repeat(20);
  worst[paths.plan].days[0].stops[0].title = '\u{1f680}'.repeat(120);
  for (let i = 0; i < maxDynamicPerCollection; i += 1) {
    const id = i.toString(16).padStart(20, '0');
    const digest = 'a'.repeat(64);
    worst[ownerPath(`recoveryJournal/${id}`)] = {environment:`CLOUD_SANDBOX/${project}`, kind:'EDIT',
      targetId:trip, base:5, issuedAt:date, digest};
    worst[ownerPath(`tripOperations/${id}`)] = {targetId:trip, kind:'EDIT', revision:6,
      issuedAt:date.valueOf(), dayIndex:0, stopIndex:0, digest, committedAt:date};
  }
  return {classification:'MODEL_ESTIMATE', seed:initial, conservativeKnownRows:storageEstimate(worst, indexes),
    notes:['Collection-scope automatic indexes and the two B13C composites',
      'Document names include UID/path segments. Document/index metadata sizes follow the public formulas.',
      'No provider historical/current storage or backend allocation claimed.']};
}

// Each entry describes one attempted logical server operation. Split batched reads/listen targets first.
export function charge({kind, rows = 0, rules = 0, indexEntries = 0, writes = 0, deletes = 0}) {
  const valid = [rows, rules, indexEntries, writes, deletes].every(x => Number.isSafeInteger(x) && x >= 0);
  requireCheck(valid && ['auth', 'get', 'query', 'listen', 'commit', 'other'].includes(kind), 'UNCLASSIFIED_ATTEMPT');
  const base = ['get', 'query', 'listen'].includes(kind) ? Math.max(1, rows) : rows;
  const indexReads = Math.ceil(indexEntries / 1000);
  return {documentReads:base, rulesReads:rules, indexReads, reads:base + rules + indexReads, writes, deletes};
}

export function meter(caps) {
  const usage = {requests:0, documentReads:0, rulesReads:0, indexReads:0, reads:0, writes:0, deletes:0,
    responseBytes:0, failed:0, ambiguous:0, retries:0, reconnects:0};
  return {
    snapshot:() => ({...usage}),
    remainingResponseBytes:() => caps.responseBytes - usage.responseBytes,
    attempt(operation, {retry = false, reconnect = false} = {}) {
      const deltas = charge(operation);
      requireCheck(usage.requests < caps.requests && ['reads','writes','deletes'].every(k =>
        usage[k] + deltas[k] <= caps[k]), 'PILOT_OPERATION_BUDGET_EXHAUSTED');
      usage.requests += 1;
      usage.retries += Number(retry);
      usage.reconnects += Number(reconnect);
      for (const [key, value] of Object.entries(deltas)) usage[key] += value;
    },
    complete({bytes = 0, status, ambiguous = false} = {}) {
      requireCheck(Number.isSafeInteger(bytes) && bytes >= 0, 'RESPONSE_SIZE_UNVERIFIED');
      usage.responseBytes += bytes;
      usage.failed += Number(status >= 400 || ambiguous);
      usage.ambiguous += Number(ambiguous);
      requireCheck(usage.responseBytes <= caps.responseBytes, 'RESPONSE_BUDGET_EXHAUSTED');
    },
  };
}

const uid = accounts.owner.uid;
const rulesForPath = (path) => {
  if (path === paths.projection) return 8;
  if (path === paths.plan) return 3;
  return 2;
};

export function classifyRest(url, opts = {}) {
  const {origin, pathname} = new URL(url);
  if (origin === 'https://identitytoolkit.googleapis.com' && pathname === '/v1/accounts:signInWithPassword' &&
      opts.method === 'POST') return {kind:'auth'};
  const prefix = `/v1/projects/${project}/databases/(default)/documents`;
  requireCheck(origin === 'https://firestore.googleapis.com' && pathname.startsWith(prefix), 'PILOT_ENDPOINT_MISMATCH');
  const suffix = pathname.slice(prefix.length);
  if (opts.method === 'GET') {
    const path = suffix.slice(1);
    requireCheck(Object.values(paths).includes(path) ||
      new RegExp(`^users/${uid}/tripOperations/[A-Za-z0-9]{20}$`).test(path), 'UNCLASSIFIED_REST_READ');
    return {kind:'get', rules:rulesForPath(path)};
  }
  requireCheck(opts.method === 'POST', 'UNCLASSIFIED_REST_REQUEST');
  const body = JSON.parse(opts.body);
  if (suffix === ':commit') {
    const count = body.writes?.length;
    requireCheck([1, 3, 4].includes(count) && body.writes.every(row => row.update && !row.delete), 'UNCLASSIFIED_COMMIT');
    return {kind:'commit', writes:count, rules:count === 1 ? 3 : count === 3 ? 14 : 17};
  }
  const collection = body.structuredQuery?.from?.[0]?.collectionId;
  const catalog = {
    tripMeta:{suffix:':runQuery', limit:20, rows:1, rules:2, indexEntries:1},
    tripShareBindings:{suffix:':runQuery', limit:1, rows:1, rules:2, indexEntries:0},
    recoveryJournal:{suffix:`/users/${uid}:runQuery`, limit:12, rows:12, rules:2, indexEntries:12},
  }[collection];
  requireCheck(catalog && suffix === catalog.suffix && body.structuredQuery.limit === catalog.limit &&
    !body.structuredQuery.offset, 'UNCLASSIFIED_QUERY');
  return {kind:'query', rows:catalog.rows, rules:catalog.rules, indexEntries:catalog.indexEntries};
}

export function measuredRest(fetcher, ledger) {
  let missingProjectionAttempt = false;
  return async (url, options) => {
    const attempt = classifyRest(url, options);
    const retry = attempt.kind === 'commit' && attempt.writes === 3 && missingProjectionAttempt;
    if (retry) missingProjectionAttempt = false;
    ledger.attempt(attempt, {retry});
    let response;
    let parts;
    try {
      response = await fetcher(url, options);
      const reader = response.body?.getReader();
      parts = [];
      let received = 0;
      while (reader) {
        const {done, value} = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > ledger.remainingResponseBytes()) {
          await reader.cancel();
          ledger.complete({bytes:received, status:response.status});
        }
        parts.push(value);
      }
    } catch (error) {
      if (error.code === 'RESPONSE_BUDGET_EXHAUSTED') throw error;
      ledger.complete({ambiguous:true});
      throw error;
    }
    const payload = Buffer.concat(parts);
    if (attempt.kind === 'commit' && attempt.writes === 4 && [403, 404].includes(response.status)) {
      missingProjectionAttempt = true;
    }
    ledger.complete({bytes:payload.length, status:response.status});
    return new Response([204, 205, 304].includes(response.status) ? null : payload,
      {status:response.status, headers:response.headers});
  };
}
