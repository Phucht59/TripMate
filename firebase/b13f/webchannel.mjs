import { accounts, database, ownerPath, paths } from '../b13c/pilot.mjs';
import { GateError, requireCheck } from '../b13d/gate-a.mjs';
import { charge } from '../b13e/accounting.mjs';

export const listenPath = '/google.firestore.v1.Firestore/Listen/channel';
const documentRoot = `${database}/documents`;
const documentIds = new Set([...Object.values(paths), `members/${accounts.outsider.uid}`]);
const operationDoc = new RegExp(`^${ownerPath('(?:tripOperations|recoveryJournal|editIntents)')}/[A-Za-z0-9]{20}$`);
const userRoots = Object.values(accounts).map(row => `${documentRoot}/users/${row.uid}`);
const zero = {kind:'other'};
const sessionId = /^[A-Za-z0-9_.~+/=-]{1,120}$/;
const listenTags = new Set(['existence-filter-mismatch','existence-filter-mismatch-bloom','limbo-document']);
export const rpcPath = new RegExp(`^/v1/${database.replace(/[()]/g, '\\$&')}/documents(.*):(batchGet|commit|runQuery|beginTransaction|rollback)$`);

export function json(text) {
  try { return JSON.parse(text); }
  catch { throw new GateError('UNREVIEWED_JSON'); }
}

export function documentRead(name) {
  requireCheck(typeof name === 'string' && name.startsWith(`${documentRoot}/`), 'PILOT_DOCUMENT_SCOPE');
  const path = name.slice(documentRoot.length + 1);
  requireCheck(documentIds.has(path) || operationDoc.test(path), 'PILOT_DOCUMENT_SCOPE');
  return {kind:'get', rules:path === paths.projection ? 8 : path === paths.plan ? 3 : 2};
}

export function queryRead(parent, query) {
  const from = query?.from;
  requireCheck(Array.isArray(from) && from.length === 1 && !from[0].allDescendants && !query.offset && !query.select,
    'PILOT_QUERY_SCOPE');
  const collection = from[0].collectionId;
  const specs = new Map([
    ['tripMeta',{parents:[documentRoot], limit:20, indexEntries:20}],
    ['tripShareBindings',{parents:[documentRoot], limit:1, indexEntries:0}],
    ['recoveryJournal',{parents:userRoots, limit:12, indexEntries:12}],
    ['sharedTripIndex',{parents:userRoots, limit:12, indexEntries:12}],
  ]);
  const allowed = specs.get(collection);
  requireCheck(allowed?.parents.includes(parent) && query.limit === allowed.limit, 'PILOT_QUERY_SCOPE');
  return {kind:'query', rows:allowed.limit, rules:2, indexEntries:allowed.indexEntries};
}

function listenOperation(target) {
  const allowed = ['documents','query','targetId','resumeToken','readTime','expectedCount'];
  requireCheck(target && Object.keys(target).every(k => allowed.includes(k)) &&
    Number.isSafeInteger(target.targetId) && target.targetId > 0 && Boolean(target.documents) !== Boolean(target.query),
  'WEBCHANNEL_TARGET_UNREVIEWED');
  if (target.query) return queryRead(target.query.parent, target.query.structuredQuery);
  const docs = target.documents.documents;
  requireCheck(Array.isArray(docs) && docs.length === 1, 'WEBCHANNEL_DOCUMENT_TARGET_UNREVIEWED');
  return documentRead(docs[0]);
}

function readCommands(text) {
  const form = new URLSearchParams(text);
  const count = Number(form.get('count'));
  const offset = Number(form.get('ofs'));
  requireCheck(form.getAll('count').length === 1 && form.getAll('ofs').length === 1 &&
    /^\d+$/.test(form.get('count')) && /^\d+$/.test(form.get('ofs')) && Number.isSafeInteger(offset) &&
    count >= 1 && count <= 16 && form.getAll('headers').length <= 1 &&
    [...form.keys()].length === count + (form.has('headers') ? 3 : 2), 'WEBCHANNEL_FORM_UNREVIEWED');
  return Array.from({length:count}, (_, index) => {
    const fields = form.getAll(`req${index}___data__`);
    requireCheck(fields.length === 1, 'WEBCHANNEL_COMMAND_MISSING');
    const command = json(fields[0]);
    const tagged = Object.hasOwn(command ?? {}, 'labels');
    requireCheck(command?.database === database && Object.keys(command).length === (tagged ? 3 : 2) &&
      Object.hasOwn(command, 'addTarget') !== Object.hasOwn(command, 'removeTarget'), 'WEBCHANNEL_COMMAND_UNREVIEWED');
    if (tagged) requireCheck(command.addTarget && command.labels && Object.keys(command.labels).length === 1 &&
      listenTags.has(command.labels['goog-listen-tags']), 'WEBCHANNEL_LISTEN_LABEL_UNREVIEWED');
    return command;
  });
}

function errorCode(value) {
  const code = value?.code ?? value?.status;
  if (Number.isSafeInteger(code) && code >= 0 && code <= 599) return code;
  return ['PERMISSION_DENIED','UNAUTHENTICATED','RESOURCE_EXHAUSTED','UNAVAILABLE',
    'FAILED_PRECONDITION','ABORTED','DEADLINE_EXCEEDED'].includes(code) ? code : 'other';
}

export function createChannelTracker(admit, statistics, trace = () => {}) {
  const sessions = new Map();
  const terminated = new Set();
  let nextSession = 0;
  const event = (session, type, fields) => trace({type,session:session.number, context:session.context,...fields});

  function route(url, method, form, context = 'unlabelled') {
    requireCheck(url.searchParams.getAll('database').length === 1 &&
      url.searchParams.get('database') === database, 'WEBCHANNEL_DATABASE_MISMATCH');
    const sid = url.searchParams.get('SID');
    const type = url.searchParams.get('TYPE');
    const known = sid && sessions.get(sid);
    requireCheck(!sid || sessionId.test(sid), 'WEBCHANNEL_SESSION_ID_FORMAT');
    if (known && known.context !== context) {
      const closingBeacon = type === 'terminate' && context === 'unlabelled';
      event(known,closingBeacon ? 'unlabelledTerminate' : 'contextMismatch', {incoming:context});
      // A teardown sendBeacon may run after Playwright's routing is disposed.
      requireCheck(closingBeacon, 'WEBCHANNEL_CONTEXT_MISMATCH');
    }
    if (type === 'terminate') {
      requireCheck(method === 'POST' && sid && !form && (sessions.has(sid) || terminated.has(sid)),
        'WEBCHANNEL_TERMINATE_UNREVIEWED');
      if (known) event(known,'terminate',{activeTargets:known.targets.size});
      sessions.delete(sid);
      terminated.add(sid);
      return null;
    }
    requireCheck(!sid || sessions.has(sid), 'WEBCHANNEL_SESSION_UNKNOWN');
    const session = known || {targets:new Map(), streams:0, number:++nextSession, context};
    if (method === 'GET') {
      requireCheck(sid && type === 'xmlhttp' && !form, 'WEBCHANNEL_BACKCHANNEL_UNREVIEWED');
      // Charge a full re-listen on each receive stream, including the first and retries.
      admit([...session.targets.values()]);
      session.streams += 1;
      statistics.receiveStreams += 1;
      statistics.streamReopens += Number(session.streams > 1);
      event(session,'receive',{stream:session.streams,activeTargets:session.targets.size});
    } else {
      requireCheck(method === 'POST' && !type, 'WEBCHANNEL_METHOD_UNREVIEWED');
      const commands = readCommands(form);
      const updated = new Map(session.targets);
      const operations = [];
      let adds = 0, resumes = 0, removes = 0, relistens = 0;
      for (const command of commands) {
        if (Object.hasOwn(command, 'addTarget')) {
          const operation = listenOperation(command.addTarget);
          const watched = command.addTarget;
          const collection = watched.query?.structuredQuery?.from[0].collectionId ??
            watched.documents.documents[0].slice(documentRoot.length + 1).split('/')[0];
          event(session,'addTarget',{target:watched.targetId,kind:operation.kind,collection,
            resume:Object.hasOwn(command.addTarget,'resumeToken'), readTime:Object.hasOwn(command.addTarget,'readTime'),
            tagged:Boolean(command.labels)});
          updated.set(command.addTarget.targetId, operation);
          operations.push(operation);
          adds += 1;
          resumes += Number(Object.hasOwn(command.addTarget, 'resumeToken') || Object.hasOwn(command.addTarget, 'readTime'));
          relistens += Number(Boolean(command.labels));
        } else {
          requireCheck(Number.isSafeInteger(command.removeTarget) && command.removeTarget > 0,
            'WEBCHANNEL_REMOVE_UNREVIEWED');
          updated.delete(command.removeTarget);
          event(session,'removeTarget',{target:command.removeTarget});
          removes += 1;
        }
      }
      requireCheck(updated.size <= 24, 'WEBCHANNEL_ACTIVE_TARGET_CAP');
      admit(operations);
      session.targets = updated;
      statistics.addTargets += adds;
      statistics.resumeTargets += resumes;
      statistics.taggedRelistens += relistens;
      statistics.removeTargets += removes;
      statistics.multiCommandRequests += Number(commands.length > 1);
    }
    return session;
  }

  function observed(session, payload) {
    // Forward-channel acknowledgement, separate from ListenResponse envelopes.
    if (Array.isArray(payload) && payload.length === 3 && payload.every(Number.isSafeInteger)) {
      event(session,'forwardAck');
      return;
    }
    if (payload?.error) event(session,'applicationError',{code:errorCode(payload.error)});
    requireCheck(Array.isArray(payload), 'WEBCHANNEL_RESPONSE_UNREVIEWED');
    const operations = [];
    let documentEvents = 0, resets = 0;
    for (const entry of payload) {
      requireCheck(Array.isArray(entry) && entry.length === 2 && Number.isSafeInteger(entry[0]) &&
        Array.isArray(entry[1]) && entry[1].length > 0, 'WEBCHANNEL_RESPONSE_UNREVIEWED');
      const [message, next] = entry[1];
      if (typeof message === 'string') {
        requireCheck(['c','noop','stop','close'].includes(message), 'WEBCHANNEL_RESPONSE_CONTROL_UNREVIEWED');
        if (message === 'c') {
          requireCheck(typeof next === 'string' && sessionId.test(next), 'WEBCHANNEL_SESSION_ID_FORMAT');
          requireCheck(!session.sid || session.sid === next, 'WEBCHANNEL_SESSION_ASSIGNMENT_CONFLICT');
          requireCheck(!sessions.has(next) || sessions.get(next) === session, 'WEBCHANNEL_SESSION_ASSIGNMENT_CONFLICT');
          requireCheck(sessions.size + terminated.size < 32 || sessions.get(next) === session, 'WEBCHANNEL_SESSION_CAP');
          session.sid = next;
          sessions.set(next, session);
        }
        event(session,message === 'c' ? 'handshake' : message);
        continue;
      }
      requireCheck(entry[1].length === 1 && message && Object.keys(message).length === 1,
        'WEBCHANNEL_RESPONSE_UNREVIEWED');
      const [key] = Object.keys(message);
      if (key === 'error') event(session,'applicationError',{code:errorCode(message.error)});
      if (key === 'targetChange' && message.targetChange) {
        const change = message.targetChange;
        const type = change.targetChangeType ?? 'NO_CHANGE';
        const knownTypes = ['NO_CHANGE','ADD','REMOVE','CURRENT','RESET'];
        event(session,'targetChange',{change:knownTypes.includes(type) ? type : 'other',
          targets:Array.isArray(change.targetIds) ? change.targetIds.filter(Number.isSafeInteger).slice(0,24) : [],
          resume:Boolean(change.resumeToken), ...(change.cause ? {code:errorCode(change.cause)} : {})});
      }
      if (['documentChange','documentDelete','documentRemove'].includes(key)) {
        const row = message[key];
        const operation = documentRead(row.document?.name ?? row.document);
        const ids = [...new Set([...(row.targetIds ?? []), ...(row.removedTargetIds ?? [])])];
        requireCheck(ids.every(id => Number.isSafeInteger(id) && id > 0) && ids.length <= 24,
          'WEBCHANNEL_RESPONSE_TARGET_UNREVIEWED');
        for (let count = 0; count < Math.max(1, ids.length); count += 1) operations.push(operation);
        documentEvents += 1;
        event(session,key,{targets:ids});
      } else if (key === 'filter' || (key === 'targetChange' && message[key].targetChangeType === 'RESET')) {
        operations.push(...session.targets.values());
        resets += 1;
        if (key === 'filter') event(session,'filter');
      } else {
        requireCheck(key === 'targetChange' && message.targetChange &&
          [undefined,'NO_CHANGE','ADD','REMOVE','CURRENT'].includes(message.targetChange.targetChangeType),
        'WEBCHANNEL_RESPONSE_VARIANT_UNREVIEWED');
      }
    }
    admit(operations);
    statistics.documentEvents += documentEvents;
    statistics.resetSignals += resets;
  }
  return {route, observed};
}

export function frameReader(onFrame, maximumLength = 64 * 1024) {
  const decoder = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true});
  let pending = '';
  const drain = text => {
    pending += text;
    for (;;) {
      const line = pending.indexOf('\n');
      if (line < 0) {
        requireCheck(pending.length <= 8, 'WEBCHANNEL_FRAME_LENGTH_UNREVIEWED');
        return;
      }
      const header = pending.slice(0, line);
      const size = Number(header);
      requireCheck(/^\d{1,8}$/.test(header) && size > 0 && size <= maximumLength, 'WEBCHANNEL_FRAME_LENGTH_UNREVIEWED');
      const end = line + 1 + size;
      if (pending.length < end) return;
      onFrame(json(pending.slice(line + 1, end)), Buffer.from(pending.slice(0, end), 'utf8'));
      pending = pending.slice(end);
    }
  };
  return {push:chunk => drain(decoder.decode(chunk, {stream:true})),
    buffered:() => pending.length,
    finish() { drain(decoder.decode()); requireCheck(!pending, 'WEBCHANNEL_FRAME_TRUNCATED'); }};
}

export function rpcOperations(url, method, body) {
  const path = url.pathname;
  const match = rpcPath.exec(path);
  requireCheck(match && method === 'POST', 'PILOT_RPC_UNREVIEWED');
  const request = json(body);
  const [, parent, operation] = match;
  if (operation === 'runQuery') return [queryRead(documentRoot + parent, request.structuredQuery)];
  requireCheck(!parent, 'PILOT_RPC_PARENT_UNREVIEWED');
  if (operation === 'batchGet') {
    requireCheck(Array.isArray(request.documents) && request.documents.length > 0 && request.documents.length <= 12,
      'PILOT_BATCH_UNREVIEWED');
    return request.documents.map(documentRead);
  }
  if (operation === 'commit') {
    const w = request.writes ?? [];
    requireCheck(Array.isArray(w) && w.length <= 8 && w.every(row => !row.delete && !row.transform &&
      Boolean(row.update) !== Boolean(row.verify)), 'PILOT_COMMIT_UNREVIEWED');
    const operations = [];
    let writes = 0;
    for (const row of w) {
      if (row.verify) {
        requireCheck(Object.keys(row).length === 2 && row.currentDocument, 'PILOT_VERIFY_UNREVIEWED');
        operations.push(documentRead(row.verify));
      } else {
        documentRead(row.update.name);
        writes += 1;
      }
    }
    requireCheck([0,1,3,4].includes(writes), 'PILOT_COMMIT_UNREVIEWED');
    return [...operations, {kind:'commit', writes, rules:writes === 4 ? 17 : writes === 3 ? 14 : writes ? 3 : 0}];
  }
  return [zero];
}

export function logicalTotals(operations) {
  const totals = {documentReads:0, rulesReads:0, indexReads:0, reads:0, writes:0, deletes:0};
  for (const operation of operations) {
    const delta = charge(operation);
    for (const key of Object.keys(totals)) totals[key] += delta[key];
  }
  return totals;
}
