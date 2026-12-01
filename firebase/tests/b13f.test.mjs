import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { database, paths, name, update } from '../b13c/pilot.mjs';
import { envelope } from '../b13e/accounting.mjs';
import { durableOperatorLedger, readOnlyOperator } from '../b13f/operator-adapter.mjs';
import { startGateway } from '../b13f/gateway.mjs';
import { frameReader, listenPath, rpcOperations } from '../b13f/webchannel.mjs';

const listen = new URL(`http://127.0.0.1:8080${listenPath}`);
listen.searchParams.set('database', database);
const auth = '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword';
const encodeFrame = value => {
  const data = JSON.stringify(value);
  return Buffer.from(`${data.length}\n${data}`, 'utf8');
};
const target = (id, path = paths.meta) => ({database, addTarget:{targetId:id, documents:{documents:[name(path)]}}});
function commands(...rows) {
  const form = new URLSearchParams({count:String(rows.length), ofs:'7'});
  for (const [i,row] of rows.entries()) form.append(`req${i}___data__`, JSON.stringify(row));
  return form;
}

async function fixture(testContext, serve, caps = {}) {
  let requests = 0;
  const upstream = createServer((req, res) => { requests += 1; req.resume(); serve(req, res); });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const origin = `http://127.0.0.1:${upstream.address().port}`;
  const gateway = await startGateway({firestore:origin, auth:origin, caps:{...envelope.flutter, ...caps}});
  testContext.after(async () => {
    await gateway.close();
    upstream.closeAllConnections();
    await new Promise(resolve => upstream.close(resolve));
  });
  return {gateway, requests:() => requests, send(service, url, options) {
    return fetch(gateway.routeUrl(service, new URL(url.pathname + url.search, origin)), options);
  }};
}

test('operator ledger charges before network, carries uncertain holds, and reserves cleanup independently', async () => {
  const persisted = [];
  const local = {};
  const ledger = durableOperatorLedger(local, async value => persisted.push(structuredClone(value)));
  const finish = await ledger.reserve('operator', {kind:'commit', writes:50}, 1024);
  const reserved = persisted.at(-1).operatorLedger.operator;
  assert.equal(reserved.writes, 50);
  assert.equal(reserved.reservedResponseBytes, 1024);
  const resumed = durableOperatorLedger(persisted.at(-1), async () => {});
  await assert.rejects(resumed.reserve('operator',{kind:'commit', writes:3},1024), {code:'OPERATOR_BUDGET_EXHAUSTED'});
  const cleanup = await resumed.reserve('cleanup', {kind:'commit', deletes:36}, 1024);
  await cleanup({bytes:28, failed:true});
  assert.equal(resumed.snapshot().cleanup.responseBytes,28);
  assert.equal(resumed.snapshot().cleanup.deletes,36);
  assert.equal(resumed.snapshot().operator.unsettled,1);
  await finish({bytes:16});
  await assert.rejects(finish({bytes:16}), {code:'OPERATOR_EGRESS_SETTLEMENT_INVALID'});
});

test('cloud operator rejects a validly shaped admission mutation before fetch or charging', async () => {
  const adapter = readOnlyOperator({session:{token:'test-only'}, journal:{}, persist:async () => {},
    fetcher:() => assert.fail('reached cloud')});
  await assert.rejects(adapter.forAction('open-admission').commit([update(paths.admission,{sparkApproved:true},
    {exists:false})]), {code:'CLOUD_OPERATOR_MUTATIONS_DISABLED'});
  assert.equal(adapter.usage().operator.writes, 0);
  assert.equal(adapter.usage().operator.requests, 0);
});

test('operator rejects an oversized response and retains its reserved read debit', async () => {
  const operator = readOnlyOperator({session:{token:'test-only'}, journal:{}, persist:async () => {},
    fetcher:async () => new Response('x'.repeat(17 * 1024))});
  await assert.rejects(operator.forAction('verify-closed').get(paths.admission),
    {code:'OPERATOR_RESPONSE_BUDGET_EXHAUSTED'});
  const row = operator.usage().operator;
  assert.equal(row.reads,1);
  assert.equal(row.refusedResponses,1);
  assert.equal(row.reservedResponseBytes,0);
  assert.equal(row.responseBytes,0);
});

test('WebChannel frame parsing preserves split UTF-8, boundary and incomplete-frame refusal', () => {
  const values = [];
  const raw = encodeFrame([[1,[{documentChange:{note:'🚀 Hà Nội'}}]]]);
  const stream = frameReader((value, bytes) => values.push({value, bytes}));
  for (const byte of raw) stream.push(Buffer.from([byte]));
  stream.finish();
  assert.deepEqual(values.map(x => x.bytes), [raw]);
  const bad = frameReader(() => assert.fail('unexpected complete frame'));
  bad.push(Buffer.from('20\n[1]'));
  assert.throws(bad.finish, {code:'WEBCHANNEL_FRAME_TRUNCATED'});
  assert.throws(() => frameReader(() => {},10).push(Buffer.from('9999\n')), {code:'WEBCHANNEL_FRAME_LENGTH_UNREVIEWED'});
});

test('two logical adds in one HTTP request are jointly denied when read budget is too small', async t => {
  const f = await fixture(t, (_req,res) => res.end('upstream'), {reads:4});
  const reply = await f.send('firestore', listen, {method:'POST', body:commands(target(1), target(2))});
  assert.equal(reply.status,429);
  assert.equal(f.requests(),0);
  assert.equal(f.gateway.snapshot().httpAdmitted,0);
  assert.equal(f.gateway.snapshot().reads,0);
  assert.equal(f.gateway.snapshot().stopped,'FLUTTER_LOGICAL_BUDGET');
});

test('resume-add and reopened receive streams reserve again, and a delivery is charged before forwarding', async t => {
  const f = await fixture(t, (req,res) => {
    const url = new URL(req.url,'http://127.0.0.1');
    if (req.method === 'POST' && !url.searchParams.has('SID')) res.end(encodeFrame([[0,['c','synthetic==']]]));
    else if (req.method === 'POST') res.end(encodeFrame([1,0,0]));
    else res.end(encodeFrame([[1,[{documentChange:{document:{name:name(paths.meta)},targetIds:[1]}}]]]));
  });
  const first = await f.send('firestore', listen, {method:'POST', body:commands(target(1), target(2))});
  await first.arrayBuffer();
  const sid = new URL(listen);
  sid.searchParams.set('SID','synthetic==');
  const resuming = target(1);
  resuming.addTarget.resumeToken = 'synthetic';
  resuming.labels = {'goog-listen-tags':'existence-filter-mismatch'};
  const forward = await f.send('firestore', sid, {method:'POST', body:commands(resuming,{database,removeTarget:2})});
  await forward.arrayBuffer();
  sid.searchParams.set('TYPE','xmlhttp');
  for (let i = 0; i < 2; i += 1) assert.ok((await (await f.send('firestore',sid)).arrayBuffer()).byteLength);
  const s = f.gateway.snapshot();
  assert.equal(s.httpAdmitted,4);
  assert.equal(s.addTargets,3);
  assert.equal(s.removeTargets,1);
  assert.equal(s.resumeTargets,1);
  assert.equal(s.taggedRelistens,1);
  assert.equal(s.multiCommandRequests,2);
  assert.equal(s.streamReopens,1);
  assert.equal(s.documentEvents,2);
  assert.equal(s.reads,21);
});

test('unknown command, unreviewed Write stream and another project cannot reach loopback upstream', async t => {
  for (const mode of ['invalid-command','write-stream','wrong-project']) {
    const f = await fixture(t, (_req,res) => res.end('unexpected'));
    const url = new URL(listen);
    if (mode === 'write-stream') url.pathname = listenPath.replace('Listen','Write');
    if (mode === 'wrong-project') url.searchParams.set('database','projects/wrong/databases/(default)');
    const payload = mode === 'invalid-command' ? {database, removeTarget:1, addTarget:target(1).addTarget} : target(1);
    const reply = await f.send('firestore',url,{method:'POST',body:commands(payload)});
    assert.equal(reply.status,429);
    assert.equal(f.requests(),0);
  }
});

test('egress proxy stops on an over-cap body and shares the cap across concurrent requests', async t => {
  const f = await fixture(t, (_req,res) => {
    res.writeHead(200, {'content-type':'text/plain'});
    res.flushHeaders();
    setTimeout(() => res.end('A'.repeat(80)),10);
  }, {responseBytes:120});
  const url = new URL(auth,listen);
  const request = () => f.send('auth',url,{method:'POST',body:'{}'}).then(reply => reply.arrayBuffer());
  const settled = await Promise.allSettled([request(),request()]);
  assert.ok(settled.filter(x => x.status === 'fulfilled').length <= 1);
  const s = f.gateway.snapshot();
  assert.equal(s.httpAdmitted,2);
  assert.equal(s.forwardedBodyBytes,80);
  assert.equal(s.upstreamBodyBytesObserved,160);
  assert.equal(s.stopped,'FLUTTER_EGRESS_BUDGET');
  const refused = await f.send('auth',url,{method:'POST',body:'{}'});
  assert.equal(refused.status,429);
  assert.equal(f.requests(),2);
});

test('egress accepts an exact boundary while HTTP cap blocks the next request before send', async t => {
  const f = await fixture(t, (_req,res) => res.end('1234'), {responseBytes:4, requests:1});
  const url = new URL(auth,listen);
  const options = {method:'POST',body:'{}'};
  const first = await f.send('auth',url,options);
  assert.equal(await first.text(),'1234');
  assert.equal(f.gateway.snapshot().forwardedBodyBytes,4);
  const second = await f.send('auth',url,options);
  assert.equal(second.status,429);
  assert.equal(f.requests(),1);
  assert.equal(f.gateway.snapshot().stopped,'FLUTTER_HTTP_BUDGET');
});

test('over-budget Listen delivery is received upstream but the gateway forwards no document frame', async t => {
  const handshake = encodeFrame([[0,['c','local']]]);
  const frame = encodeFrame([[1,[{documentChange:{document:{name:name(paths.meta)},targetIds:[1]}}]]]);
  const f = await fixture(t, (req,res) => {
    res.flushHeaders();
    res.end(req.method === 'POST' ? handshake : frame);
  }, {reads:8});
  const first = await f.send('firestore', listen, {method:'POST',body:commands(target(1))});
  await first.arrayBuffer();
  const receiver = new URL(listen);
  receiver.searchParams.set('SID','local');
  receiver.searchParams.set('TYPE','xmlhttp');
  await assert.rejects(f.send('firestore',receiver).then(reply => reply.arrayBuffer()));
  const s = f.gateway.snapshot();
  assert.equal(s.reads,6);
  assert.equal(s.documentEvents,0);
  assert.equal(s.forwardedBodyBytes,handshake.length);
  assert.equal(s.upstreamBodyBytesObserved,handshake.length + frame.length);
  assert.equal(s.stopped,'FLUTTER_LOGICAL_BUDGET');
});

test('gateway refuses HTTPS or non-loopback upstream and tracks direct batch reads and writes', async () => {
  await assert.rejects(startGateway({firestore:'https://firestore.googleapis.com'}), {code:'LOOPBACK_UPSTREAM_REQUIRED'});
  const base = `/v1/${database}/documents`;
  const batch = rpcOperations(new URL(`${base}:batchGet`,listen),'POST',JSON.stringify({documents:[name(paths.meta),name(paths.plan)]}));
  assert.equal(batch.length,2);
  assert.deepEqual(batch.map(x => x.rules),[2,3]);
  const request = JSON.stringify({writes:[{delete:name(paths.meta)}]});
  assert.throws(() => rpcOperations(new URL(`${base}:commit`,listen),'POST',request), {code:'PILOT_COMMIT_UNREVIEWED'});
  const verify = JSON.stringify({writes:[{verify:name(paths.meta), currentDocument:{exists:true}}]});
  assert.deepEqual(rpcOperations(new URL(`${base}:commit`,listen),'POST',verify),
    [{kind:'get',rules:2},{kind:'commit',writes:0,rules:0}]);
});
