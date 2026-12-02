import { performance } from 'node:perf_hooks';
import { Transform } from 'node:stream';
import { setTimeout as wait } from 'node:timers/promises';
import { name, paths } from '../b13c/pilot.mjs';
import { frameReader, listenPath } from '../b13f/webchannel.mjs';

// Hold the first Viewer projection CURRENT in the local Emulator backchannel.
// Preserve the preceding document frame so the SDK still has to wait for server confirmation.
export function delayProjectionCurrent(dial) {
  let target;
  let injected = false;
  const delayMs = 3200;

  const delayedDial = (url, options, handle) => {
    const sid = url.searchParams.get('SID');
    const watch = url.pathname === listenPath && sid;
    const request = dial(url,options,response => {
      if (!watch || options.method !== 'GET' || response.statusCode !== 200) return handle(response);
      const frames = [];
      const parser = frameReader((payload,raw) => frames.push({payload,raw}));
      const pump = async (stream,chunk) => {
        parser.push(chunk);
        for (const {payload,raw} of frames.splice(0)) {
          const index = !injected && target?.sid === sid && Array.isArray(payload) ?
            payload.findIndex(row => {
              const change = row?.[1]?.[0]?.targetChange;
              return change?.targetChangeType === 'CURRENT' && change.targetIds?.includes(target.id);
            }) : -1;
          if (index < 0) {
            stream.push(raw);
            continue;
          }
          injected = true;
          const encode = rows => {
            const json = JSON.stringify(rows);
            return Buffer.from(json.length + '\n' + json,'utf8');
          };
          if (index > 0) stream.push(encode(payload.slice(0,index)));
          await wait(Math.max(0,Math.ceil(target.releaseAt-performance.now())));
          if (!stream.destroyed) stream.push(index === 0 ? raw : encode(payload.slice(index)));
        }
      };
      const stream = new Transform({
        transform(chunk,_encoding,done) { pump(this,chunk).then(()=>done(),done); },
        flush(done) { try { parser.finish(); done(); } catch (error) { done(error); } },
      });
      Object.assign(stream,{statusCode:response.statusCode,headers:response.headers,rawHeaders:response.rawHeaders});
      response.on('error',error=>stream.destroy(error));
      stream.once('close',()=>{ if (!response.readableEnded) response.destroy(); });
      response.pipe(stream);
      handle(stream);
    });
    if (watch && options.method === 'POST') {
      const end = request.end.bind(request);
      request.end = (body,...args) => {
        if (!target) {
          for (const [field,value] of new URLSearchParams(body?.toString('utf8'))) {
            if (!/^req\d+___data__$/.test(field)) continue;
            const add=JSON.parse(value).addTarget;
            if (add?.documents?.documents?.[0] === name(paths.projection)) {
              target={sid,id:add.targetId,releaseAt:performance.now()+delayMs};
              break;
            }
          }
        }
        return end(body,...args);
      };
    }
    return request;
  };
  return {dial:delayedDial,delayMs,wasInjected:()=>injected};
}
