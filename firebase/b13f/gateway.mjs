import { once } from 'node:events';
import { createServer, request } from 'node:http';
import { GateError, requireCheck } from '../b13d/gate-a.mjs';
import { envelope } from '../b13e/accounting.mjs';
import { createChannelTracker, documentRead, frameReader, json, listenPath, logicalTotals, rpcOperations, rpcPath } from './webchannel.mjs';

const listenBodyLimit = 128 * 1024;
const headerLimit = 16 * 1024;
const pilotContexts = new Set(['owner','viewer','staleOwner','restartedOwner','outsider','other']);
const approvedAuthPaths = new Set(['/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword',
  '/identitytoolkit.googleapis.com/v1/accounts:lookup', '/securetoken.googleapis.com/v1/token']);

function loopbackUrl(value) {
  const url = new URL(value);
  requireCheck(url.origin === value && url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.port,
    'LOOPBACK_UPSTREAM_REQUIRED');
  return url;
}

export async function startGateway({firestore = 'http://127.0.0.1:8080', auth = 'http://127.0.0.1:9099',
  caps = envelope.flutter, now = Date.now} = {}) {
  return serveGateway({targets:{firestore:loopbackUrl(firestore),auth:loopbackUrl(auth)},caps, now,
    authScope:url => approvedAuthPaths.has(url.pathname)});
}

export async function serveGateway({targets, caps = envelope.flutter, now = Date.now, expires = Infinity,
  mount = '', staticFile, authScope, openUpstream = request, live = false, firestoreReadOnly = false}) {
  const deadline = Math.min(expires, now() + caps.seconds * 1000);
  requireCheck(deadline > now(), 'FLUTTER_TIME_BUDGET');
  const stats = {httpAdmitted:0, authRequests:0, firestoreRequests:0, preflights:0, directOperations:0,
    addTargets:0, removeTargets:0, resumeTargets:0, taggedRelistens:0, multiCommandRequests:0, receiveStreams:0, streamReopens:0,
    documentEvents:0, resetSignals:0, documentReads:0, rulesReads:0, indexReads:0, reads:0, writes:0, deletes:0,
    forwardedBodyBytes:0, upstreamBodyBytesObserved:0, responseHeaderBytesObserved:0, deniedByGateway:0,
    httpErrorResponses:0, transportFailures:0, localRequests:0, localHttpParseErrors:0, stopped:null};
  const inFlight = new Set();
  const traceStarted = now();
  const trace = [];
  const handshakes = new Set();
  let droppedEvents = 0;
  function record(event) {
    if (!live) return;
    if (event.type === 'handshake') handshakes.add(event.context);
    if (trace.length >= 1024) { trace.splice(64,1); droppedEvents += 1; }
    trace.push({ms:now()-traceStarted,...event});
  }
  let shuttingDown = false;
  let closePromise;

  function admit(operations) {
    const logical = logicalTotals(operations);
    requireCheck(['reads','writes','deletes'].every(key => stats[key] + logical[key] <= caps[key]), 'FLUTTER_LOGICAL_BUDGET');
    for (const [key, units] of Object.entries(logical)) stats[key] += units;
  }
  const channels = createChannelTracker(admit, stats, record);

  function stop(code) {
    if (shuttingDown) return;
    stats.stopped ??= code;
    for (const cancel of inFlight) cancel();
  }

  async function handler(incoming, outgoing) {
    let upstream;
    try {
      const requestNumber = ++stats.localRequests;
      requireCheck(!stats.stopped && now() < deadline && !shuttingDown, 'FLUTTER_GATEWAY_CLOSED');
      const url = new URL(incoming.url, 'http://127.0.0.1');
      if (staticFile && !url.pathname.startsWith(mount + '/')) {
        await staticFile(url,incoming,outgoing);
        return;
      }
      requireCheck(url.pathname.startsWith(mount + '/'), 'FLUTTER_GATEWAY_ENDPOINT');
      const [service] = url.pathname.slice(mount.length + 1).split('/', 1);
      requireCheck(Object.hasOwn(targets,service), 'FLUTTER_GATEWAY_ENDPOINT');
      const origin = targets[service];
      requireCheck(origin instanceof URL, 'FLUTTER_GATEWAY_ENDPOINT');
      const next = new URL(origin);
      const upstreamPath = url.pathname.slice(`${mount}/${service}`.length);
      const localContext = /^\/__pilot_context\/([A-Za-z]+)(\/.*)$/.exec(upstreamPath);
      if (localContext) requireCheck(live && service === 'firestore' && pilotContexts.has(localContext[1]) &&
        localContext[2] === listenPath, 'WEBCHANNEL_CONTEXT_UNREVIEWED');
      next.pathname = localContext?.[2] ?? upstreamPath;
      next.search = url.search;
      const method = incoming.method;
      const watch = service === 'firestore' && next.pathname === listenPath;
      const preflight = method === 'OPTIONS';
      const authRequest = service !== 'firestore';
      if (authRequest) requireCheck(!firestoreReadOnly && authScope(next,service) && (method === 'POST' || preflight), 'PILOT_AUTH_SCOPE');
      if (firestoreReadOnly) requireCheck(watch || method === 'GET', 'FLUTTER_READ_ONLY_PROBE');
      requireCheck(stats.httpAdmitted < caps.requests, 'FLUTTER_HTTP_BUDGET');
      let length = 0;
      const pieces = [];
      for await (const chunk of incoming) {
        length += chunk.length;
        requireCheck(length <= listenBodyLimit, 'FLUTTER_REQUEST_BODY_BUDGET');
        pieces.push(chunk);
      }
      const body = Buffer.concat(pieces);
      requireCheck(!stats.stopped && now() < deadline && stats.httpAdmitted < caps.requests, 'FLUTTER_HTTP_BUDGET');
      let session;
      if (preflight) {
        requireCheck(authRequest || watch || rpcPath.test(next.pathname), 'PILOT_PREFLIGHT_SCOPE');
        stats.preflights += 1;
      } else if (watch) {
        session = channels.route(next, method, body.toString('utf8'),localContext?.[1]);
      } else if (!authRequest) {
        const operations = live && method === 'GET' ? [documentRead(next.pathname.slice('/v1/'.length))] :
          rpcOperations(next, method, body.toString('utf8'));
        if (live && method === 'GET') requireCheck(next.pathname.startsWith('/v1/') && !next.search, 'PILOT_RPC_UNREVIEWED');
        admit(operations);
        stats.directOperations += operations.length;
      }
      stats.httpAdmitted += 1;
      stats[authRequest ? 'authRequests' : 'firestoreRequests'] += 1;
      const headers = {...incoming.headers, 'host':origin.host, 'accept-encoding':'identity'};
      for (const key of ['connection','proxy-connection','transfer-encoding','content-length']) delete headers[key];
      if (body.length) headers['content-length'] = String(body.length);
      upstream = openUpstream(next, {method, headers, maxHeaderSize:headerLimit}, response => {
        consume(response, outgoing, session, watch && !preflight, requestNumber).catch(error => {
          if (!outgoing.destroyed && !(error instanceof GateError)) stats.transportFailures += 1;
          if (error instanceof GateError) stop(error.code);
          outgoing.destroy();
          upstream.destroy();
        });
      });
      const cancel = () => { upstream.destroy(); outgoing.destroy(); };
      inFlight.add(cancel);
      outgoing.once('close', () => {
        if (session && !outgoing.writableFinished) record({type:'cancel',request:requestNumber,
          session:session.number,context:session.context});
        inFlight.delete(cancel);
        upstream.destroy();
      });
      upstream.once('error', () => {
        if (!outgoing.destroyed && !shuttingDown) stats.transportFailures += 1;
        outgoing.destroy();
      });
      upstream.setTimeout(75_000, () => upstream.destroy());
      upstream.end(body);
    } catch (error) {
      stats.deniedByGateway += 1;
      if (error instanceof GateError) stop(error.code);
      else if (!stats.stopped) stop('FLUTTER_GATEWAY_UNCLASSIFIED');
      if (!outgoing.destroyed) {
        outgoing.writeHead(429, {'content-length':'0'}).end();
      }
    }
  }

  async function consume(response, outgoing, session, watch, requestNumber) {
    if (live && (response.statusCode === 429 || response.statusCode >= 500)) throw new GateError('B13G_PROVIDER_STOP');
    requireCheck(!response.headers['content-encoding'] || response.headers['content-encoding'] === 'identity',
      'FLUTTER_RESPONSE_ENCODING_UNREVIEWED');
    const ok = response.statusCode >= 200 && response.statusCode < 300;
    if (!ok) stats.httpErrorResponses += 1;
    const initial = response.headers['x-http-initial-response'];
    if (initial && session && watch && ok) channels.observed(session, json(initial));
    stats.responseHeaderBytesObserved += response.rawHeaders.reduce((n, line) => n + Buffer.byteLength(line, 'latin1') + 2, 0);
    const headers = {...response.headers};
    for (const key of ['connection','transfer-encoding','content-length','keep-alive']) delete headers[key];
    outgoing.writeHead(response.statusCode, headers);
    if (session && watch) {
      record({type:'headers',request:requestNumber,session:session.number,context:session.context,status:response.statusCode,
        initialResponse:Boolean(initial)});
      // X-HTTP-Initial-Response can carry the handshake before any body is sent.
      outgoing.flushHeaders();
    }
    const slices = [];
    const framed = session && watch && ok ? frameReader((payload, raw) => {
      channels.observed(session, payload);
      slices.push(raw);
    }) : null;
    for await (const chunk of response) {
      stats.upstreamBodyBytesObserved += chunk.length;
      if (framed) framed.push(chunk);
      else slices.push(chunk);
      if (framed) record({type:'chunk',request:requestNumber,session:session.number,context:session.context,
        bytes:chunk.length,frames:slices.length,buffered:framed.buffered()});
      for (const slice of slices) {
        requireCheck(!stats.stopped && now() < deadline && stats.forwardedBodyBytes + slice.length <= caps.responseBytes,
          'FLUTTER_EGRESS_BUDGET');
        stats.forwardedBodyBytes += slice.length;
        if (!outgoing.write(slice)) await once(outgoing, 'drain', {signal:AbortSignal.timeout(75_000)});
      }
      slices.length = 0;
    }
    if (framed) framed.finish();
    if (framed) record({type:'streamEnd',request:requestNumber,session:session.number,context:session.context});
    requireCheck(!slices.length, 'WEBCHANNEL_FRAME_BUFFERED_AT_EOF');
    outgoing.end();
  }

  const server = createServer({maxHeaderSize:headerLimit, requestTimeout:15_000}, (req, res) => {
    handler(req, res).catch(() => res.destroy());
  });
  server.on('upgrade', (_req, socket) => socket.destroy());
  server.on('connect', (_req, socket) => socket.destroy());
  server.on('clientError', (_error,socket) => { stats.localHttpParseErrors += 1; socket.destroy(); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const timer = setTimeout(() => stop('FLUTTER_TIME_BUDGET'), Math.max(1,deadline - now()));
  timer.unref();
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    origin,
    mount,
    routeUrl(service, url) {
      requireCheck(Object.hasOwn(targets, service) && url.origin === targets[service].origin, 'FLUTTER_UPSTREAM_MISMATCH');
      return `${origin}${mount}/${service}${url.pathname}${url.search}`;
    },
    snapshot:() => ({...stats}),
    diagnostics:() => ({startedAtUtc:new Date(traceStarted).toISOString(),trace:[...trace],droppedEvents,handshakeContexts:[...handshakes]}),
    close() {
      if (closePromise) return closePromise;
      shuttingDown = true;
      clearTimeout(timer);
      for (const cancel of inFlight) cancel();
      closePromise = new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      server.closeAllConnections();
      return closePromise;
    },
  };
}
