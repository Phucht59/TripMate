import { EventEmitter } from 'node:events';
import { performance } from 'node:perf_hooks';
import { join } from 'node:path';

const areas = new Set(['flutter','auth','gate','membership','admission','tripList','tripMeta','tripMetaRecheck',
  'tripPlan','tripRevision','tripSync','sharedList','sharedListProjection','viewerProjection','viewer','route']);
const states = new Set(['ready','error','signedOut','signedIn','completed','checking','admitted','rejected','listen',
  'unlisten','snapshot','cached','pending','confirmed','quota','unavailable','visible','hidden','denied','expired',
  'trips','sharedList','viewerItinerary','ownerItinerary','today','other']);
const codes = new Set(['permission-denied','unauthenticated','resource-exhausted','unavailable',
  'failed-precondition','deadline-exceeded','aborted','timeout','other']);
const prefix = 'TRIPMATE_PILOT ';
const markers = ['Cloud sandbox','Checking membership…','Sandbox access unavailable','Shared with me',
  'Shared itinerary','Shared access unavailable','No shared itineraries available','Checking shared access…',
  'Changes saved.','Confirmation unavailable','Connection unconfirmed','Checking latest revision',
  'Synced · Confirmed revision 1','Synced · Confirmed revision 3','Last server check, revision 1'];

export function parsePilotSignal(text) {
  if (!text.startsWith(prefix) || text.length > 500) return null;
  let row;
  try { row = JSON.parse(text.slice(prefix.length)); } catch { return null; }
  if (!areas.has(row?.area) || !states.has(row?.state)) return null;
  const clean = {area:row.area,state:row.state};
  for (const key of ['fromCache','hasPendingWrites']) {
    if (typeof row[key] === 'boolean') clean[key] = row[key];
  }
  for (const key of ['revision','count']) {
    if (Number.isSafeInteger(row[key]) && row[key] >= 0 && row[key] <= 1000) clean[key] = row[key];
  }
  if (codes.has(row.code)) clean.code = row.code;
  return clean;
}

export const confirmedSnapshot = (signal, area, revision) => signal.area === area && signal.state === 'snapshot' &&
  signal.fromCache === false && signal.hasPendingWrites === false && signal.count > 0 &&
  (revision === undefined || signal.revision === revision);

function safeRoute(page) {
  const hash = new URL(page.url()).hash;
  if (/^#\/trips\/shared\/[A-Za-z0-9]{20}(?:\?|$)/.test(hash)) return 'viewerItinerary';
  if (/^#\/trips\/[A-Za-z0-9]{20}(?:\?|$)/.test(hash)) return 'ownerItinerary';
  return ({'#/trips':'trips','#/trips/shared':'sharedList','#/today':'today','':'entry'})[hash] ?? 'other';
}

export function browserDiagnostics(output) {
  const startedAtUtc = new Date().toISOString();
  const started = performance.now();
  const pages = new Map(), events = [], checkpoints = [];
  const clock = () => Math.round(performance.now() - started);
  const emitter = new EventEmitter();
  let activePage;
  let droppedEvents = 0;
  let flutterErrors = 0;
  const record = (page, signal) => {
    const role = pages.get(page);
    if (!role) return;
    if (signal.area === 'flutter' && signal.state === 'error') flutterErrors += 1;
    if (events.length === 512) { events.shift(); droppedEvents += 1; }
    const entry = {ms:clock(),role,...signal};
    events.push(entry);
    emitter.emit('signal',entry);
  };
  const snapshot = async page => {
    if (!page || page.isClosed()) return {route:'unavailable',markers:[]};
    const visible = await Promise.all(markers.map(label => page.getByText(label).first()
      .isVisible().catch(() => false)));
    return {role:pages.get(page),route:safeRoute(page),markers:markers.filter((_,i) => visible[i]),
      sdk:events.filter(row => row.role === pages.get(page)).slice(-24)};
  };
  return {
    attach(page, role) {
      activePage = page;
      pages.set(page,role);
      page.on('console', message => {
        const entry = parsePilotSignal(message.text());
        if (entry) record(page,entry);
      });
      page.on('pageerror', () => record(page,{area:'browser',state:'pageError'}));
    },
    select(page) { activePage = page; },
    async checkpoint(id, expected, page, assertion, action) {
      activePage = page;
      const entry = {id,expected,assertion,startedMs:clock(),observed:'not reached'};
      checkpoints.push(entry);
      try {
        const result = await action();
        const signal = result && typeof result === 'object' ? parsePilotSignal(prefix+JSON.stringify({
          area:result.area,state:result.state,revision:result.revision,count:result.count,
          fromCache:result.fromCache,hasPendingWrites:result.hasPendingWrites,code:result.code,
        })) : null;
        entry.observed = {state:'assertion passed',route:activePage ? safeRoute(activePage) : 'unavailable',
          ...(signal ?? {}), ...(Number.isSafeInteger(result?.revision) && result.revision >= 0 && result.revision <= 1000 ?
            {revision:result.revision} : {})};
        entry.result = 'PASS';
        return result;
      } catch (error) {
        entry.result = 'FAIL';
        entry.observed = await snapshot(activePage).catch(() => ({route:'unavailable',markers:[]}));
        throw error;
      } finally { entry.elapsedMs = clock() - entry.startedMs; }
    },
    wait(page, predicate, timeout = 15000) {
      const role = pages.get(page);
      const existing = events.find(entry => entry.role === role && predicate(entry));
      if (existing) return Promise.resolve(existing);
      return new Promise((resolve,reject) => {
        const timer = setTimeout(() => {
          emitter.removeListener('signal',observe);
          reject(Object.assign(new Error('Reviewed diagnostic state was not observed'),{name:'TimeoutError'}));
        },timeout);
        const observe = entry => {
          if (entry.role !== role || !predicate(entry)) return;
          clearTimeout(timer);
          emitter.removeListener('signal',observe);
          resolve(entry);
        };
        emitter.on('signal',observe);
      });
    },
    summary() { return {startedAtUtc,checkpoints,events,droppedEvents,flutterErrors}; },
    async failure(page = activePage) {
      const observed = await snapshot(page).catch(() => ({route:'unavailable',markers:[]}));
      if (!page || page.isClosed() || !events.some(row => row.role === observed.role && row.area === 'gate' && row.state === 'admitted')) {
        return {...observed,screenshot:null};
      }
      // Remove the whole Flutter render surface and form before taking a screenshot.
      const screenshot = await page.goto('about:blank',{timeout:3000}).then(() => page.evaluate(state => {
        document.head.replaceChildren();
        const panel = document.createElement('pre');
        panel.textContent = ['TripMate pilot · redacted UI state', 'Role: ' + state.role,
          'Route: ' + state.route, ...state.markers].join('\n');
        document.body.replaceChildren(panel);
        return !document.querySelector('input,textarea,canvas,iframe,flt-glass-pane');
      },{role:observed.role,route:observed.route,markers:observed.markers})).then(async masked => {
        if (!masked) return null;
        await page.screenshot({path:join(output,'failure-redacted.png'),timeout:3000});
        return 'failure-redacted.png';
      }).catch(() => null);
      return {...observed,screenshot};
    },
  };
}
