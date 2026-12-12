import { randomBytes } from 'node:crypto';
import { request } from 'node:https';
import { extname } from 'node:path';
import { requireCheck } from '../b13d/gate-a.mjs';
import { checkWebOptions } from '../b13e/gate-b.mjs';
import { serveGateway } from '../b13f/gateway.mjs';

export const liveOrigins = Object.freeze({firestore:'https://firestore.googleapis.com',
  auth:'https://identitytoolkit.googleapis.com', token:'https://securetoken.googleapis.com'});
const types = {'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript',
  '.json':'application/json','.wasm':'application/wasm','.css':'text/css','.png':'image/png','.svg':'image/svg+xml',
  '.ttf':'font/ttf','.otf':'font/otf','.ico':'image/x-icon'};
const authPaths = {auth:['/v1/accounts:signInWithPassword','/v1/accounts:lookup'],token:['/v1/token']};

export function strictHttps(url, options, handler, dial = request) {
  requireCheck(Object.values(liveOrigins).includes(url.origin) && !url.username && !url.password && !url.hash,
    'B13G_TLS_TARGET_MISMATCH');
  return dial(url,{...options,servername:url.hostname,rejectUnauthorized:true,agent:false},handler);
}

export async function liveGateway({web, build, expiresAt, readOnly = false, caps, dial} = {}) {
  if (!readOnly) checkWebOptions(web);
  requireCheck(Number.isFinite(expiresAt), 'B13G_GATEWAY_EXPIRY_REQUIRED');
  const mount = '/__b13g_' + randomBytes(16).toString('hex');
  const allowAssets = build?.files ?? new Map();
  return serveGateway({live:true, firestoreReadOnly:readOnly, expires:expiresAt, mount, caps,
    targets:Object.fromEntries(Object.entries(liveOrigins).map(([key,value]) => [key,new URL(value)])),
    openUpstream:(url,options,handler) => strictHttps(url,options,handler,dial),
    authScope:(url,service) => authPaths[service]?.includes(url.pathname) &&
      url.searchParams.getAll('key').length === 1 && url.searchParams.get('key') === web?.apiKey,
    staticFile:(url, req, res) => {
      const bytes = req.method === 'GET' && allowAssets.get(url.pathname);
      if (!bytes) { res.writeHead(404).end(); return; }
      res.writeHead(200, {'content-type':types[extname(url.pathname)] ??
        (url.pathname === '/' ? types['.html'] : 'application/octet-stream'),
      'content-length':bytes.length,'cache-control':'no-store','referrer-policy':'no-referrer',
      'content-security-policy':"connect-src 'self'; frame-src 'none'; object-src 'none'"}).end(bytes);
    },
  });
}

// Installed before app scripts. Actual Firebase requests through this browser are denied by Playwright routing.
// Only their allowlisted equivalents can be sent to the local HTTP side of the TLS gateway.
export function redirectFirebase({home,mount,origins,role,listenPath}) {
  const route = raw => {
    const url = new URL(typeof raw === 'string' ? raw : raw.url ?? raw.href, location.href);
    for (const [service,upstream] of Object.entries(origins)) {
      if (url.origin === upstream) {
        const context = service === 'firestore' && url.pathname === listenPath ? '/__pilot_context/' + role : '';
        return home + mount + '/' + service + context + url.pathname + url.search;
      }
    }
    return null;
  };
  const savedOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method,url,...args) {
    return savedOpen.call(this,method,route(url) ?? url,...args);
  };
  const savedFetch = window.fetch.bind(window);
  window.fetch = async (input,init) => {
    const local = route(input);
    if (!local) return savedFetch(input,init);
    if (!(input instanceof Request)) return savedFetch(local,{...init,credentials:'omit',redirect:'error'});
    // Copy the finite payload, since reusing a Request body stream would require HTTP/2 on the local side.
    const body = input.body ? await input.clone().arrayBuffer() : undefined;
    if (body?.byteLength > 128 * 1024 || init?.body instanceof ReadableStream) throw new TypeError('Unreviewed Firebase request body');
    return savedFetch(local,{method:input.method,headers:input.headers,signal:input.signal,body,...init,
      credentials:'omit',redirect:'error'});
  };
  const beacon = navigator.sendBeacon?.bind(navigator);
  if (beacon) navigator.sendBeacon = (url,data) => beacon(route(url) ?? url,data);
}
