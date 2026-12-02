import { isDeepStrictEqual } from 'node:util';
import { accounts, dataset, fields, operatorPlan, ownerPath, paths, project, remove, review, sha256, trip, update } from '../b13c/pilot.mjs';
import { requireCheck } from '../b13d/gate-a.mjs';
import { maxDynamicPerCollection } from './accounting.mjs';
import { checkDeployment, validateApproval, validatePhase } from './gate-b.mjs';

const attempts = {'seed':1, 'open-admission':1, 'revoke':1, 'remove-projection':1,
  'restore-stale-projection':1, 'close-admission':2, 'cleanup':2};
const checkpoints = {
  revoke:{previous:'open-admission', revision:2, name:'revoke'},
  'remove-projection':{previous:'revoke', revision:3, name:'removeProjection'},
  'restore-stale-projection':{previous:'remove-projection', revision:4, name:'restoreStaleProjection'},
};
const id = /^[A-Za-z0-9]{20}$/;
const nonEmpty = value => typeof value === 'string' && value.length > 0;
const v = (row, key, type) => row?.fields?.[key]?.[type];
const dynamicRoots = [ownerPath('recoveryJournal'), ownerPath('tripOperations')];

export function normalizeFields(data) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => {
    if (value.timestampValue) return [key, {timestampValue:Date.parse(value.timestampValue)}];
    if (value.arrayValue) return [key, {arrayValue:(value.arrayValue.values ?? []).map(item => normalizeFields({item}).item)}];
    if (value.mapValue) return [key, {mapValue:normalizeFields(value.mapValue.fields ?? {})}];
    return [key, value];
  }));
}
const same = (row, fixture) => isDeepStrictEqual(normalizeFields(row.fields), normalizeFields(fields(fixture)));

function boundedRows(snapshot) {
  requireCheck(snapshot?.complete === true && Array.isArray(snapshot.rows) && snapshot.rows.length <= 38 &&
    new Set(snapshot.rows.map(row => row.path)).size === snapshot.rows.length && snapshot.rows.every(row =>
      nonEmpty(row.path) && Number.isFinite(Date.parse(row.updateTime))), 'INCOMPLETE_OPERATOR_INVENTORY');
  return new Map(snapshot.rows.map(row => [row.path, row]));
}

function markerMatches(marker, runId, phase, expiry) {
  return v(marker, 'pilotRunId', 'stringValue') === runId && v(marker, 'phase', 'stringValue') === phase &&
    v(marker, 'project', 'stringValue') === project && v(marker, 'review', 'stringValue') === review &&
    Date.parse(v(marker, 'expiresAt', 'timestampValue')) === expiry.valueOf() &&
    typeof v(marker, 'sparkApproved', 'booleanValue') === 'boolean';
}

function confirmOwned(rows, plan) {
  const dynamic = [0, 0];
  for (const [path, row] of rows) {
    if (plan.cleanupSeedPaths.includes(path)) continue;
    const parent = path.slice(0, path.lastIndexOf('/'));
    const collection = dynamicRoots.indexOf(parent);
    requireCheck(collection >= 0 && id.test(path.split('/').at(-1)) && ++dynamic[collection] <= maxDynamicPerCollection &&
      v(row, 'targetId', 'stringValue') === trip && v(row, 'kind', 'stringValue') === 'EDIT' &&
      /^[a-f0-9]{64}$/.test(v(row, 'digest', 'stringValue') ?? '') &&
      (collection !== 0 || v(row, 'environment', 'stringValue') === `CLOUD_SANDBOX/${project}`), 'UNOWNED_PILOT_INVENTORY');
  }
}

// The preparation CLI never constructs a write transport. The injected interface is exercised offline.
// The operator holds a single-writer lease and persists the journal before sending any mutation.
export function prepareOperator({approvalContext, journal, persist, transport, now = Date.now,
  validate = validateApproval}) {
  const approvalHash = sha256(JSON.stringify(approvalContext.approval ?? null));
  const {approval, ...context} = approvalContext;
  if (journal.authorization) {
    requireCheck(journal.authorization.approvalHash === approvalHash &&
      journal.authorization.authorizedAt <= now(), 'OPERATOR_JOURNAL_DRIFT');
  }
  const authorizedAt = journal.authorization?.authorizedAt ?? now();
  // Replay the frozen admission evidence when recovering cleanup. Current scope and UTC are checked per action.
  const grant = validate({...context, approval, now:authorizedAt});
  const fixture = dataset(grant.day);
  const plan = operatorPlan(fixture);
  journal.authorization ??= {approvalHash, authorizedAt};
  journal.rest ??= {};
  journal.flutter ??= {};
  const restRecord = () => ({restSmokeVerified:journal.rest['rest-smoke']?.verified,
    restCleanupVerified:journal.rest.cleanup?.verified});

  async function liveCheck(activeTransport, {expectEmpty = false, phase, deadline} = {}) {
    const observed = await activeTransport.inspect({phase,deadline});
    const at = Date.parse(observed.atUtc);
    requireCheck(at <= now() && now() - at < 120_000, 'OPERATOR_PREFLIGHT_STALE');
    checkDeployment(observed, {empty:expectEmpty});
  }

  async function send(activeTransport, phase, action, writes) {
    validatePhase(grant, phase, action, now(), restRecord());
    const event = journal[phase][action] ??= {attempts:0, verified:false};
    requireCheck(!event.verified && event.attempts < attempts[action], 'OPERATOR_ATTEMPT_EXHAUSTED');
    event.attempts += 1;
    event.lastResult = 'UNKNOWN';
    await persist(journal);
    validatePhase(grant, phase, action, now(), restRecord());
    try { await activeTransport.commit(writes, {phase, action, grant}); }
    catch (error) {
      if (!['OUTCOME_UNKNOWN','PRECONDITION_CHANGED'].includes(error?.code)) throw error;
      return false;
    }
    event.lastResult = 'ACKNOWLEDGED';
    await persist(journal);
    return true;
  }

  async function verified(phase, action) {
    const event = journal[phase][action] ??= {attempts:0};
    event.verified = true;
    await persist(journal);
    return {status:'VERIFIED'};
  }

  async function close(activeTransport, phase, expiry) {
    let row = await activeTransport.get(paths.admission);
    if (row === null) return verified(phase, 'close-admission');
    requireCheck(markerMatches(row, grant.runId, phase, expiry), 'UNOWNED_ADMISSION_MARKER');
    if (v(row, 'sparkApproved', 'booleanValue') === false) return verified(phase, 'close-admission');
    requireCheck(Number.isFinite(Date.parse(row.updateTime)), 'ADMISSION_PRECONDITION_REQUIRED');
    await send(activeTransport, phase, 'close-admission', [update(paths.admission, {sparkApproved:false},
      {updateTime:row.updateTime}, ['sparkApproved'])]);
    row = await activeTransport.get(paths.admission);
    requireCheck(row === null || markerMatches(row, grant.runId, phase, expiry) &&
      v(row, 'sparkApproved', 'booleanValue') === false, 'CLOSURE_NOT_VERIFIED');
    return verified(phase, 'close-admission');
  }

  return async (phase, action, startClient) => {
    const smoke = action === `${phase}-smoke`;
    requireCheck(smoke || Object.hasOwn(attempts, action), 'OUTSIDE_OPERATOR_SCOPE');
    const {expiresAt,cleanupBy} = validatePhase(grant, phase, action, now(), restRecord());
    const activeTransport = transport.forAction?.(action) ?? transport;
    const deadline = ['close-admission','cleanup'].includes(action) ? cleanupBy : expiresAt;
    await liveCheck(activeTransport, {expectEmpty:action === 'seed',phase,deadline:deadline.valueOf()});
    if (smoke) {
      requireCheck(typeof startClient === 'function' && journal[phase]['open-admission']?.verified &&
        !journal[phase][action], 'SMOKE_START_UNAUTHORIZED');
      const marker = await activeTransport.get(paths.admission);
      requireCheck(markerMatches(marker, grant.runId, phase, expiresAt) &&
        v(marker, 'sparkApproved', 'booleanValue') === true, 'ADMISSION_NOT_VERIFIED');
      journal[phase][action] = {attempts:1, verified:false};
      await persist(journal);
      validatePhase(grant, phase, action, now(), restRecord());
      await startClient(expiresAt);
      return verified(phase, action);
    }
    if (action === 'close-admission') return close(activeTransport, phase, expiresAt);
    if (action === 'cleanup') {
      requireCheck(await activeTransport.clientsStopped(phase) === true, 'CLIENTS_NOT_STOPPED');
      await close(activeTransport, phase, expiresAt);
      const rows = boundedRows(await activeTransport.inventory());
      confirmOwned(rows, plan);
      const marker = rows.get(paths.admission);
      requireCheck(!marker || markerMatches(marker, grant.runId, phase, expiresAt) &&
        v(marker, 'sparkApproved', 'booleanValue') === false, 'ADMISSION_CHANGED_DURING_CLEANUP');
      if (rows.size) {
        await send(activeTransport, phase, 'cleanup', [...rows.values()].map(row => remove(row.path, {updateTime:row.updateTime})));
      }
      requireCheck(boundedRows(await activeTransport.inventory()).size === 0 &&
        await activeTransport.get(paths.admission) === null, 'CLEANUP_NOT_VERIFIED');
      return verified(phase, action);
    }

    const rows = boundedRows(await activeTransport.inventory());
    if (action === 'seed') {
      requireCheck(!rows.size, 'CLEAN_INVENTORY_UNVERIFIED');
      requireCheck(approval.approvalScopes['activate-membership'] && plan.seed.writes.some(write =>
        write.update.name.endsWith('/members/' + accounts.owner.uid)), 'MEMBERSHIP_SCOPE_REQUIRED');
      await send(activeTransport, phase, action, plan.seed.writes);
      const seeded = boundedRows(await activeTransport.inventory());
      requireCheck(seeded.size === Object.keys(fixture.documents).length && Object.entries(fixture.documents)
        .every(([path, value]) => seeded.has(path) && same(seeded.get(path), value)), 'SEED_NOT_VERIFIED');
      return verified(phase, action);
    }
    confirmOwned(rows, plan);
    if (action === 'open-admission') {
      requireCheck(journal[phase].seed?.verified && rows.size === Object.keys(fixture.documents).length &&
        Object.entries(fixture.documents).every(([path, value]) => rows.has(path) && same(rows.get(path), value)),
      'EXACT_SEED_REQUIRED');
      await send(activeTransport, phase, action, [update(paths.admission, {project, review, sparkApproved:true, expiresAt,
        pilotRunId:grant.runId, phase}, {exists:false})]);
      const marker = await activeTransport.get(paths.admission);
      requireCheck(markerMatches(marker, grant.runId, phase, expiresAt) &&
        v(marker, 'sparkApproved', 'booleanValue') === true, 'ADMISSION_NOT_VERIFIED');
      return verified(phase, action);
    }
    const checkpoint = checkpoints[action];
    requireCheck(journal[phase][checkpoint.previous]?.verified &&
      Number(v(rows.get(paths.meta), 'revision', 'integerValue')) === checkpoint.revision &&
      markerMatches(rows.get(paths.admission), grant.runId, phase, expiresAt) &&
      v(rows.get(paths.admission), 'sparkApproved', 'booleanValue') === true, 'OPERATOR_CHECKPOINT_MISMATCH');
    const writes = plan[checkpoint.name].writes.map(write => {
      const path = (write.update?.name ?? write.delete).split('/documents/')[1];
      const row = rows.get(path);
      requireCheck(Boolean(row) === write.currentDocument.exists, 'CHECKPOINT_PRECONDITION_DRIFT');
      return row ? {...write, currentDocument:{updateTime:row.updateTime}} : write;
    });
    const acknowledged = await send(activeTransport, phase, action, writes);
    requireCheck(activeTransport.checkpointVerified ? await activeTransport.checkpointVerified(writes) : acknowledged,
      'CHECKPOINT_OUTCOME_UNKNOWN');
    return verified(phase, action);
  };
}
