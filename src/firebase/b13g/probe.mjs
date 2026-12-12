import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { database, name, paths } from '../b13c/pilot.mjs';
import { GateError, requireCheck } from '../b13d/gate-a.mjs';
import { frameReader, listenPath } from '../b13f/webchannel.mjs';
import { liveGateway, liveOrigins } from './live-transport.mjs';

// Fixed anonymous reads only. The gateway independently disables all Auth and non-Listen POSTs.
async function main() {
  const {values:{output}} = parseArgs({options:{output:{type:'string'}}});
  requireCheck(/^\.\.\/report\/docs\/evidence\/b13g-protocol-[0-9a-zA-Z_-]+$/.test(output ?? ''),'B13G_PROTOCOL_OUTPUT_REQUIRED');
  const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim();
  requireCheck(!git('status','--porcelain'),'B13G_CLEAN_CHECKOUT_REQUIRED');
  await mkdir(output);
  const report = {target:database, commit:git('rev-parse','HEAD'),gitClean:true, result:'UNVERIFIED',
    anonymousPointStatus:null, initialStatus:null, backchannelStatus:null, handshake:false,
    deniedByListen:false, unexpectedDocumentEvents:0, cloudMutations:0, gateB:'BLOCKED'};
  const gateway = await liveGateway({readOnly:true,expiresAt:Date.now()+12_000});
  let sid;
  const parser = () => frameReader(payload => {
    for (const row of payload) {
      const [value,next] = row?.[1] ?? [];
      if (value === 'c') { sid = next; report.handshake = true; }
      if (value?.targetChange?.cause?.code === 7) report.deniedByListen = true;
      if (value?.documentChange) report.unexpectedDocumentEvents += 1;
    }
  });
  const get = (url, options) => fetch(gateway.routeUrl('firestore',url),{...options,
    signal:AbortSignal.timeout(8000),redirect:'error'});
  try {
    const point = new URL('/v1/'+name(paths.catalog),liveOrigins.firestore);
    const denied = await get(point);
    report.anonymousPointStatus = denied.status;
    await denied.body?.cancel();
    requireCheck(denied.status === 403,'B13G_ANONYMOUS_DENIAL_UNVERIFIED');
    const listen = new URL(listenPath,liveOrigins.firestore);
    listen.search = new URLSearchParams({VER:'8',database,RID:'2000',CVER:'22','X-HTTP-Session-Id':'gsessionid',t:'1'});
    const command = {database,addTarget:{documents:{documents:[name(paths.catalog)]},targetId:2}};
    const post = await get(listen,{method:'POST',body:new URLSearchParams({count:'1',ofs:'0','req0___data__':JSON.stringify(command)})});
    report.initialStatus = post.status;
    if (post.ok) {
      const frames = parser();
      const inline = post.headers.get('x-http-initial-response');
      if (inline) frames.push(Buffer.from(`${inline.length}\n${inline}`));
      frames.push(Buffer.from(await post.arrayBuffer()));
      frames.finish();
      if (sid && !report.deniedByListen) {
        const receive = new URL(listenPath,liveOrigins.firestore);
        receive.search = new URLSearchParams({VER:'8',database,RID:'rpc',SID:sid,AID:'0',CI:'0',TYPE:'xmlhttp',t:'1'});
        const gsession = post.headers.get('x-http-session-id');
        if (gsession) receive.searchParams.set('gsessionid',gsession);
        const response = await get(receive);
        report.backchannelStatus = response.status;
        if (response.ok) {
          const read = response.body.getReader();
          const liveFrames = parser();
          while (!report.deniedByListen && !report.unexpectedDocumentEvents) {
            const {done,value} = await read.read();
            if (done) { liveFrames.finish(); break; }
            liveFrames.push(value);
          }
          await read.cancel().catch(() => {});
        } else await response.body?.cancel();
      }
    } else await post.body?.cancel();
    requireCheck(!report.unexpectedDocumentEvents,'B13G_UNEXPECTED_PROTECTED_DATA');
    report.result = report.handshake && report.deniedByListen ? 'FIREBASE_HANDSHAKE_AND_ANONYMOUS_DENIAL_VERIFIED' :
      'FIREBASE_ENDPOINT_REACHED_PROTOCOL_PARTLY_VERIFIED';
  } catch (error) {
    report.blocker = error instanceof GateError ? error.code : 'B13G_PROTOCOL_CHECK_INTERRUPTED';
    if (report.anonymousPointStatus === 403 && !report.unexpectedDocumentEvents) {
      report.result = 'ANONYMOUS_POINT_DENIED_LISTEN_UNVERIFIED';
    } else process.exitCode = 1;
  } finally {
    report.controls = gateway.snapshot();
    report.transportDiagnostics = gateway.diagnostics();
    await gateway.close();
    await writeFile(join(output,'receipt.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
    console.log(report.result,report.blocker ?? '',join(output,'receipt.json'));
  }
}

main().catch(error => {
  console.error(error instanceof GateError ? error.code : 'B13G_PROTOCOL_PREPARATION_FAILED');
  process.exitCode = 1;
});
