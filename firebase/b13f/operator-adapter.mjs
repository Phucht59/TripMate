import { isDeepStrictEqual } from 'node:util';
import { database, ownerPath, paths, release } from '../b13c/pilot.mjs';
import { cloud } from '../b13d/deploy.mjs';
import { GateError, requireCheck } from '../b13d/gate-a.mjs';
import { charge, envelope } from '../b13e/accounting.mjs';
import { checkWebOptions } from '../b13e/gate-b.mjs';

const root = `/v1/${database}/documents`;
const cloudOrigin = 'https://firestore.googleapis.com';
const emulatorOrigin = 'http://127.0.0.1:8080';
const inventoryLimit = 38; // 37 pilot documents plus a sentinel that fails a complete-inventory claim.
const controlCaps = {operator:250, cleanup:140};
const sourceSchema = 'tripmate.b13f.operator-ledger/v1';
const blank = () => ({requests:0, controlRequests:0, reads:0, writes:0, deletes:0,
  responseBytes:0, reservedResponseBytes:0, refusedResponses:0, failures:0, unsettled:0});

// The journal is held under the single writer lease. Every pre-send charge is persisted.
export function durableOperatorLedger(journal, persist) {
  const data = journal.operatorLedger ??= {schema:sourceSchema, operator:blank(), cleanup:blank()};
  requireCheck(data.schema === sourceSchema, 'OPERATOR_LEDGER_SCHEMA_MISMATCH');
  for (const key of ['operator', 'cleanup']) {
    const row = data[key];
    requireCheck(row && isDeepStrictEqual(Object.keys(row).sort(), Object.keys(blank()).sort()) &&
      Object.values(row).every(x => Number.isSafeInteger(x) && x >= 0) &&
      row.requests <= envelope[key].requests && row.controlRequests <= controlCaps[key] &&
      ['reads','writes','deletes'].every(k => row[k] <= envelope[key][k]) &&
      row.responseBytes + row.reservedResponseBytes <= envelope[key].responseBytes &&
      row.unsettled <= row.requests + row.controlRequests, 'OPERATOR_LEDGER_STATE_INVALID');
  }
  return {
    snapshot:() => structuredClone(data),
    async reserve(bucket, operation, maximumBytes, {control = false} = {}) {
      const cap = envelope[bucket];
      const row = data[bucket];
      const delta = charge(operation);
      requireCheck(['operator','cleanup'].includes(bucket) && Number.isSafeInteger(maximumBytes) && maximumBytes > 0 &&
        (control ? row.controlRequests < controlCaps[bucket] : row.requests < cap.requests) &&
        ['reads','writes','deletes'].every(k => row[k] + delta[k] <= cap[k]) &&
        row.responseBytes + row.reservedResponseBytes + maximumBytes <= cap.responseBytes, 'OPERATOR_BUDGET_EXHAUSTED');
      row[control ? 'controlRequests' : 'requests'] += 1;
      for (const key of ['reads','writes','deletes']) row[key] += delta[key];
      row.reservedResponseBytes += maximumBytes;
      row.unsettled += 1;
      await persist(journal);
      let settled = false;
      return async ({bytes, refused = false, failed = false}) => {
        requireCheck(!settled && Number.isSafeInteger(bytes) && bytes >= 0 && bytes <= maximumBytes,
          'OPERATOR_EGRESS_SETTLEMENT_INVALID');
        settled = true;
        row.responseBytes += bytes;
        row.reservedResponseBytes -= maximumBytes;
        row.refusedResponses += Number(refused);
        row.failures += Number(failed);
        row.unsettled -= 1;
        await persist(journal);
      };
    },
  };
}

function boundedFetch(ledger, bucket, fetcher) {
  return async (url, options, operation, maximumBytes, {control = false} = {}) => {
    const settle = await ledger.reserve(bucket, operation, maximumBytes, {control});
    let response;
    let bytes = 0;
    let failed = false;
    let refused = false;
    const chunks = [];
    try {
      response = await fetcher(url, options);
      const reader = response.body?.getReader();
      if (reader) {
        for (;;) {
          const {done, value} = await reader.read();
          if (done) break;
          if (bytes + value.byteLength > maximumBytes) {
            refused = true;
            await reader.cancel().catch(() => {});
            throw new GateError('OPERATOR_RESPONSE_BUDGET_EXHAUSTED');
          }
          chunks.push(value);
          bytes += value.byteLength;
        }
      }
      return new Response([204,205,304].includes(response.status) ? null : Buffer.concat(chunks),
        {status:response.status, headers:response.headers});
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      await settle({bytes, refused, failed:failed || response?.status >= 400});
    }
  };
}

function operatorDoc(doc) {
  const namespace = `${database}/documents/`;
  requireCheck(typeof doc?.name === 'string' && doc.name.startsWith(namespace) &&
    Number.isFinite(Date.parse(doc.updateTime)), 'OPERATOR_DOCUMENT_UNVERIFIED');
  return {path:doc.name.slice(namespace.length), fields:doc.fields ?? {}, updateTime:doc.updateTime};
}

function writeCost(writes) {
  const staticPaths = new Set([...Object.values(paths), `catalogReleases/${release}/destinations/pilot-harbor`,
    `catalogReleases/${release}/places/pilot-quay`]);
  const dynamic = new RegExp(`^${ownerPath('(?:tripOperations|recoveryJournal)')}/[A-Za-z0-9]{20}$`);
  const prefix = `${database}/documents/`;
  requireCheck(Array.isArray(writes) && writes.length > 0 && writes.length < inventoryLimit && writes.every(write => {
    const resource = write.delete ?? write.update?.name;
    const precondition = write.currentDocument;
    if (typeof resource !== 'string' || !resource.startsWith(prefix) || (!!write.delete === !!write.update) ||
      !precondition || !Object.keys(precondition).length) return false;
    const path = resource.slice(prefix.length);
    return (staticPaths.has(path) || write.delete && dynamic.test(path)) &&
      (write.delete || precondition.exists !== false ? Number.isFinite(Date.parse(precondition.updateTime)) :
        Object.keys(precondition).length === 1);
  }), 'OPERATOR_MUTATION_SCOPE_MISMATCH');
  return {kind:'commit', writes:writes.filter(row => row.update).length, deletes:writes.filter(row => row.delete).length};
}

// Exact cloud endpoints used by the existing read-only inspection. Explicitly no mutation URLs.
function inspectCost(url, method) {
  const {origin, pathname} = url;
  if (origin === cloudOrigin && pathname.startsWith(root)) {
    if (method === 'POST' && [`${root}:runQuery`,`${root}:listCollectionIds`].includes(pathname)) return {kind:'query', rows:1};
    if (method === 'GET' && [`${root}/${paths.admission}`,`${root}/${paths.catalog}`].includes(pathname)) return {kind:'get'};
    throw new GateError('OPERATOR_INSPECT_ENDPOINT_UNREVIEWED');
  }
  const hosts = ['firestore','firebase','firebaserules','cloudbilling','cloudresourcemanager','serviceusage',
    'identitytoolkit','iam','firebasehosting'];
  requireCheck(hosts.some(host => origin === `https://${host}.googleapis.com`) && (method === 'GET' ||
    method === 'POST' && [':test',':getIamPolicy',':testIamPermissions'].some(end => pathname.endsWith(end))),
  'OPERATOR_INSPECT_ENDPOINT_UNREVIEWED');
  return {kind:'other'};
}

function adapter({origin, authorization, ledger, fetcher, createInspector, clientsStopped, allowLocalCommit}) {
  return {
    usage:() => ledger.snapshot(),
    forAction(action) {
      const bucket = ['cleanup','close-admission'].includes(action) ? 'cleanup' : 'operator';
      const run = boundedFetch(ledger, bucket, fetcher);
      const data = (path, operation, maximumBytes, body) => run(origin + root + path, {
        method:body === undefined ? 'GET' : 'POST',
        headers:{authorization, ...(body === undefined ? {} : {'content-type':'application/json'})},
        body:body === undefined ? undefined : JSON.stringify(body),
        redirect:'error', signal:AbortSignal.timeout(10_000),
      }, operation, maximumBytes);
      return {
        clientsStopped,
        inspect:() => createInspector((url, options) => {
          const operation = inspectCost(url, options.method);
          const maximum = url.pathname.includes('/collectionGroups/') ? 256 : 128;
          return run(url, options, operation, maximum * 1024, {control:true});
        })(action),
        async get(path) {
          requireCheck(path === paths.admission, 'OPERATOR_POINT_SCOPE_MISMATCH');
          const reply = await data(`/${path}`, {kind:'get'}, 16 * 1024);
          if (reply.status === 404) return null;
          requireCheck(reply.ok, 'OPERATOR_POINT_READ_FAILED');
          return operatorDoc(await reply.json());
        },
        async inventory() {
          const reply = await data(':runQuery', {kind:'query', rows:inventoryLimit}, 256 * 1024, {
            structuredQuery:{from:[{allDescendants:true}], limit:inventoryLimit},
          });
          requireCheck(reply.ok, 'OPERATOR_INVENTORY_READ_FAILED');
          const result = await reply.json();
          requireCheck(Array.isArray(result) && result.length > 0 && result.every(row =>
            typeof row?.readTime === 'string' && !row.skippedResults), 'OPERATOR_INVENTORY_UNVERIFIED');
          const rows = result.filter(row => row.document).map(row => operatorDoc(row.document));
          return {complete:rows.length < inventoryLimit, rows};
        },
        async commit(writes) {
          requireCheck(allowLocalCommit && origin === emulatorOrigin, 'CLOUD_OPERATOR_MUTATIONS_DISABLED');
          const cost = writeCost(writes);
          let reply;
          try { reply = await data(':commit', cost, 64 * 1024, {writes}); }
          catch (error) {
            if (error.code === 'OPERATOR_BUDGET_EXHAUSTED') throw error;
            throw new GateError('OUTCOME_UNKNOWN');
          }
          if ([409,412].includes(reply.status)) throw new GateError('PRECONDITION_CHANGED');
          if (reply.status >= 500) throw new GateError('OUTCOME_UNKNOWN');
          requireCheck(reply.ok, 'OPERATOR_COMMIT_REJECTED');
          const body = await reply.json().catch(() => { throw new GateError('OUTCOME_UNKNOWN'); });
          requireCheck(body.writeResults?.length === writes.length && body.commitTime, 'OUTCOME_UNKNOWN');
        },
      };
    },
  };
}

export function readOnlyOperator({session, bundle, journal, persist, fetcher = fetch}) {
  const ledger = durableOperatorLedger(journal, persist);
  return adapter({origin:cloudOrigin, authorization:`Bearer ${session.token}`, ledger, fetcher,
    allowLocalCommit:false, clientsStopped:() => false, createInspector:metered => async action => {
      const active = new Set();
      const remote = cloud(session, bundle, {fetcher:(url, options) => {
        const pending = metered(url, options).finally(() => active.delete(pending));
        active.add(pending);
        return pending;
      }});
      const results = await Promise.allSettled([
        remote.inspect({requireAdmissionAbsent:action === 'seed' || action === 'verify-closed'}), remote.webOptions(),
      ]);
      while (active.size) await Promise.allSettled([...active]);
      for (const result of results) if (result.status === 'rejected') throw result.reason;
      const [snapshot, options] = results.map(result => result.value);
      checkWebOptions(options);
      return {...snapshot, webOptionsVerified:true};
    }});
}

export function loopbackOperator({journal, persist, inspect, clientsStopped, fetcher = fetch}) {
  requireCheck(process.env.FIRESTORE_EMULATOR_HOST === '127.0.0.1:8080', 'LOOPBACK_EMULATOR_REQUIRED');
  return adapter({origin:emulatorOrigin, authorization:'Bearer owner', ledger:durableOperatorLedger(journal, persist),
    fetcher, allowLocalCommit:true, clientsStopped, createInspector:() => inspect});
}
