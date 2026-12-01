import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { accounts, artifacts, database, dataset, encode, fields, limits, name, namespace,
  operatorPlan, ownerPath, paths, project, projectNumber, renameDigest, review, runCaps,
  sha256, titles, trip, update, view } from './pilot.mjs';

const scopes = ['connect','deployRules','deployIndexes','operatorSeed','openAdmission',
  'operatorRevoke','operatorRemoveProjection','operatorRestoreStale','closeAdmission','cleanup'];
const authOrigin = 'https://identitytoolkit.googleapis.com';
const firestoreOrigin = 'https://firestore.googleapis.com';
const serverTime = fieldPath => ({fieldPath, setToServerValue:'REQUEST_TIME'});
const readApproval = async file => JSON.parse(await readFile(file, 'utf8'));

export function approvalTemplate(day, artifactHashes = artifacts()) {
  return {
    project, projectNumber, database:'(default)', location:'nam5', edition:'STANDARD',
    review, day, artifactHashes, webAppId:null, webOptionsSha256:null, label:null,
    approved:Object.fromEntries(scopes.map(scope => [scope,false])),
    startsAt:null, expiresAt:null,
    observed:{at:null, spark:false, billingUnlinked:false, iamReviewed:false, singleDatabase:false,
      firestoreNative:false, syntheticAccountsConfirmed:false, outsiderUnenrolled:false,
      seedInventoryVerified:false, indexesReady:false, rulesVerified:false, hostingUnused:false,
      readsPerDay:null, writesPerDay:null, deletesPerDay:null, storageBytes:null, outboundBytesPerMonth:null},
  };
}

export function validateApproval(approval, web, context) {
  const {day, now, artifactHashes, webOptionsSha256} = context;
  const valid = (test, reason) => { if (!test) throw new Error(reason); };
  valid(approval.project === project && approval.projectNumber === projectNumber &&
    approval.database === '(default)' && approval.location === 'nam5' && approval.edition === 'STANDARD' &&
    approval.review === review && approval.day === day, 'Approval does not match the pilot identity.');
  valid(typeof approval.label === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(approval.label) &&
    scopes.every(scope => approval.approved?.[scope] === true), 'Owner approval scopes are incomplete.');
  valid(Object.keys(artifactHashes).length === Object.keys(approval.artifactHashes ?? {}).length &&
    Object.entries(artifactHashes).every(([key, hash]) => approval.artifactHashes[key] === hash),
  'Reviewed artifact hashes differ.');
  valid(web.projectId === project && web.messagingSenderId === projectNumber &&
    new RegExp('^1:' + projectNumber + ':web:[a-f0-9]+$').test(web.appId) &&
    web.appId === approval.webAppId && approval.webOptionsSha256 === webOptionsSha256 &&
    typeof web.apiKey === 'string' && /^[A-Za-z0-9_-]{30,80}$/.test(web.apiKey),
  'Firebase Web options do not match the approved app.');
  const start = Date.parse(approval.startsAt), end = Date.parse(approval.expiresAt);
  const observed = approval.observed ?? {};
  const checked = Date.parse(observed.at);
  valid(new Date(now).toISOString().slice(0,10) === day &&
    start <= now && now < end && end - start <= 60 * 60 * 1000 &&
    checked <= now && checked >= now - 15 * 60 * 1000, 'Approval or Console evidence is outside its time window.');
  const checklist = ['spark','billingUnlinked','iamReviewed','singleDatabase','firestoreNative',
    'syntheticAccountsConfirmed','outsiderUnenrolled','seedInventoryVerified','indexesReady',
    'rulesVerified','hostingUnused'];
  valid(checklist.every(check => observed[check] === true), 'Required Console evidence is incomplete.');
  valid(Object.entries(limits).every(([key, max]) => Number.isSafeInteger(observed[key]) &&
    observed[key] >= 0 && observed[key] + ({
      readsPerDay:750, writesPerDay:64, deletesPerDay:32, storageBytes:1024 ** 2,
      outboundBytesPerMonth:8 * 1024 ** 2,
    })[key] < max), 'Usage evidence is unknown or leaves insufficient pilot headroom.');
}

function decode(value) {
  if ('nullValue' in value) return null;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('timestampValue' in value) return new Date(value.timestampValue).toISOString();
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(decode);
  if ('mapValue' in value) return decodedFields(value.mapValue.fields ?? {});
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  throw new Error('Unexpected Firestore value type.');
}
const decodedFields = row => Object.fromEntries(Object.entries(row).map(([key,val]) => [key,decode(val)]));
const record = row => ({data:decodedFields(row.fields ?? {}), updateTime:row.updateTime});

class ServiceError extends Error {
  constructor(status, label) {
    super(label + ' returned HTTP ' + status);
    this.status = status;
  }
}

export function api({web, expiresAt, fetcher = fetch, clock = Date.now}) {
  const usage = {requests:0, writes:0, deletes:0, renameAttempts:0};
  const stopAt = Math.min(expiresAt, clock() + runCaps.seconds * 1000);
  let stopped = false;
  async function call(url, label, {body, token, discard = false, writes = 0} = {}) {
    if (stopped || clock() >= stopAt || usage.requests >= runCaps.requests ||
        usage.writes + writes > runCaps.writes) throw new Error('Smoke request budget exhausted or approval expired.');
    const target = new URL(url);
    if (![authOrigin, firestoreOrigin].includes(target.origin) ||
        (target.origin === firestoreOrigin && !target.pathname.startsWith('/v1/' + database + '/documents'))) {
      throw new Error('Unexpected service or database in smoke request.');
    }
    usage.requests += 1;
    usage.writes += writes;
    try {
      const response = await fetcher(url, {
        method:body === undefined ? 'GET' : 'POST',
        headers:{...(body === undefined ? {} : {'content-type':'application/json'}),
          ...(token ? {authorization:'Bearer ' + token} : {})},
        body:body === undefined ? undefined : JSON.stringify(body),
        signal:AbortSignal.timeout(10000), redirect:'error',
      });
      if (!response.ok) {
        if (response.status === 429 || response.status >= 500) stopped = true;
        await response.body?.cancel();
        throw new ServiceError(response.status, label);
      }
      if (discard) {
        await response.body?.cancel();
        return null;
      }
      return await response.json();
    } catch (error) {
      if (error instanceof ServiceError) throw error;
      stopped = true;
      throw new Error(label + ' transport failed. Resolve authority state before another run.');
    }
  }
  const root = firestoreOrigin + '/v1/' + database + '/documents';
  return {
    usage,
    async signIn(role, password) {
      const expected = accounts[role];
      if (!expected || typeof password !== 'string' || !password) throw new Error('Synthetic sign-in input unavailable.');
      const auth = await call(authOrigin + '/v1/accounts:signInWithPassword?key=' + web.apiKey,
        'Synthetic ' + role + ' sign-in', {body:{email:expected.email,password,returnSecureToken:true}});
      if (auth.localId !== expected.uid || auth.email !== expected.email ||
          typeof auth.idToken !== 'string') throw new Error('Authenticated identity differs from the pilot role.');
      // The server validates the signature. Parse claims only for an early target/provider check.
      let claim;
      try { claim = JSON.parse(Buffer.from(auth.idToken.split('.')[1], 'base64url')); }
      catch { throw new Error('Unexpected sign-in token format.'); }
      if (claim.aud !== project || claim.sub !== expected.uid ||
          claim.firebase?.sign_in_provider !== 'password') throw new Error('Unexpected identity audience or provider.');
      return auth.idToken;
    },
    async get(token, path) {
      return record(await call(root + '/' + path, 'Read ' + path.split('/')[0], {token}));
    },
    async query(token, query, parent = '') {
      const rows = await call(root + (parent ? '/' + parent : '') + ':runQuery',
        'Query ' + query.from[0].collectionId, {token,body:{structuredQuery:query}});
      return rows.flatMap(row => row.document ? [row.document] : []);
    },
    async commit(token, rows, {rename = false, discard = false} = {}) {
      if (rename && ++usage.renameAttempts > runCaps.renameAttempts) throw new Error('Rename attempt budget exhausted.');
      if (!rows.every(row => row.update && !row.delete)) throw new Error('Operator mutations are not a smoke client action.');
      return call(root + ':commit', rename ? 'Commit rename' : 'Create journal binding',
        {token,body:{writes:rows},writes:rows.length,discard});
    },
  };
}

const filter = (path, op, value) => ({fieldFilter:{field:{fieldPath:path},op,value:encode(value)}});
const order = (fieldPath, direction) => ({field:{fieldPath},direction});
const queryOf = (collectionId, filterList, limit, orderBy = []) => ({
  from:[{collectionId}], limit, orderBy,
  where:filterList.length === 1 ? filterList[0] : {compositeFilter:{op:'AND',filters:filterList}},
});
const tripQuery = queryOf('tripMeta', [filter('ownerId','EQUAL',accounts.owner.uid),
  filter('state','IN',['OPEN','CLOSED'])],20,[order('createdAt','DESCENDING'),order('__name__','DESCENDING')]);
const bindingQuery = queryOf('tripShareBindings',[filter('trip','EQUAL',trip)],1);
const journalQuery = queryOf('recoveryJournal',[filter('environment','EQUAL',namespace)],12,
  [order('issuedAt','DESCENDING')]);
const journal = id => ownerPath('recoveryJournal/' + id);
const receipt = id => ownerPath('tripOperations/' + id);
const ownerRoot = 'users/' + accounts.owner.uid;
const makeIntent = (base, title) => ({
  id:randomBytes(10).toString('hex'), base, title, issuedAt:new Date(), digest:renameDigest(title),
});
const status = (error, statuses) => error instanceof ServiceError && statuses.includes(error.status);
const denied = task => assert.rejects(task, error => status(error,[403]));

async function reconcile(client, token, intent) {
  let row;
  try { row = (await client.get(token,receipt(intent.id))).data; }
  catch (error) { if (status(error,[404])) return null; throw error; }
  if (row.kind !== 'EDIT' || row.targetId !== trip || row.revision !== intent.base + 1 ||
      row.issuedAt !== intent.issuedAt.valueOf() || row.digest !== intent.digest) {
    throw new Error('Receipt does not match the operation binding.');
  }
  return row;
}

async function rename(client, token, intent, {discard = false, missing = false} = {}) {
  const prior = await reconcile(client,token,intent);
  if (prior) return {code:'confirmed',revision:prior.revision};
  const header = await client.get(token,paths.meta);
  if (header.data.revision !== intent.base) return {code:'conflict',draft:intent.title};
  const plan = await client.get(token,paths.plan);
  if (header.data.planRevision !== plan.data.revision) throw new Error('Plan did not match the base revision.');
  const links = await client.query(token,bindingQuery);
  assert.deepEqual(links.map(row => row.name.split('/').at(-1)),[view]);
  await client.commit(token,[update(journal(intent.id),{environment:namespace,kind:'EDIT',
    targetId:trip,base:intent.base,issuedAt:intent.issuedAt,digest:intent.digest},{exists:false})]);
  const revision = intent.base + 1, days = structuredClone(plan.data.days);
  days[0].stops[0].title = intent.title;
  const writes = [
    update(paths.meta,{revision,planRevision:revision,lastOperationId:intent.id},
      {updateTime:header.updateTime},['revision','planRevision','lastOperationId'],[serverTime('updatedAt')]),
    update(paths.plan,{revision,days},{updateTime:plan.updateTime},['revision','days']),
    update(receipt(intent.id),{targetId:trip,kind:'EDIT',revision,issuedAt:intent.issuedAt.valueOf(),
      dayIndex:0,stopIndex:0,digest:intent.digest},{exists:false},undefined,[serverTime('committedAt')]),
  ];
  const projection = update(paths.projection,{}, {exists:true}, [],
    [{fieldPath:'revision',increment:{integerValue:'1'}}]);
  try { await client.commit(token,[...writes,projection],{rename:true,discard}); }
  catch (error) {
    if (!missing || !status(error,[403,404])) throw error;
    const existing = await reconcile(client,token,intent);
    if (existing) throw new Error('Missing projection error unexpectedly committed.');
    await client.commit(token,writes,{rename:true});
    return {code:'confirmed',revision,firstStatus:error.status};
  }
  if (missing) throw new Error('Missing projection unexpectedly accepted a four-write commit.');
  return {code:discard ? 'unknown' : 'confirmed',revision};
}

export async function scenario(client, passwords, fixture, approval, operator, event) {
  const owner = await client.signIn('owner',passwords.owner);
  const viewer = await client.signIn('viewer',passwords.viewer);
  const outsider = await client.signIn('outsider',passwords.outsider);
  const peer = await client.signIn('owner',passwords.owner);
  async function admission() {
    const marker = (await client.get(owner,paths.admission)).data;
    assert.equal(marker.project,project);
    assert.equal(marker.review,review);
    assert.equal(marker.sparkApproved,true);
    assert.equal(marker.expiresAt,new Date(approval.expiresAt).toISOString());
  }
  await admission();
  for (const [token,path] of [[owner,paths.ownerMember],[viewer,paths.viewerMember]]) {
    assert.deepEqual((await client.get(token,path)).data,fixture.documents[path]);
  }
  for (const path of [paths.catalog,paths.meta,paths.projection]) {
    await denied(() => client.get(outsider,path));
  }
  await denied(() => client.get(viewer,paths.plan));
  await denied(() => client.get(owner,paths.projection));
  await denied(() => client.get(owner,paths.viewerMember));
  const visible = (await client.get(viewer,paths.projection)).data;
  assert.deepEqual(visible,fixture.documents[paths.projection]);
  const initial = (await client.get(owner,paths.plan)).data;
  assert.deepEqual(initial,fixture.documents[paths.plan]);
  assert.equal((await client.get(peer,paths.meta)).data.revision,1);
  assert.deepEqual((await client.query(owner,tripQuery)).map(row => row.name),[name(paths.meta)]);
  assert.deepEqual(await client.query(owner,journalQuery,ownerRoot),[]);
  event('R1 identities, isolation and queries', {revision:1});

  const edit = makeIntent(1,titles[1]), stale = makeIntent(1,'Synthetic stale draft');
  event('R2 operation selected', {operationId:edit.id});
  const lost = await rename(client,owner,edit,{discard:true});
  assert.equal(lost.code,'unknown');
  assert.deepEqual(await rename(client,owner,edit),{code:'confirmed',revision:2});
  const r2 = await reconcile(client,owner,edit);
  const r2Meta = (await client.get(owner,paths.meta)).data;
  assert.equal(r2Meta.revision,2);
  assert.equal(r2Meta.lastOperationId,edit.id);
  assert.equal((await client.get(owner,paths.plan)).data.days[0].stops[0].title,titles[1]);
  assert.deepEqual((await client.get(viewer,paths.projection)).data,{...visible,revision:2});
  assert.deepEqual(await rename(client,peer,stale),{code:'conflict',draft:stale.title});
  await denied(() => client.get(viewer,receipt(edit.id)));
  const restarted = await client.signIn('owner',passwords.owner);
  const bindings = await client.query(restarted,journalQuery,ownerRoot);
  assert.deepEqual(bindings.map(row => row.name),[name(journal(edit.id))]);
  const bound = record(bindings[0]).data;
  assert.equal(bound.targetId,trip);
  assert.equal(bound.kind,'EDIT');
  assert.deepEqual(await reconcile(client,restarted,{
    id:bindings[0].name.split('/').at(-1), base:bound.base,
    digest:bound.digest, issuedAt:new Date(bound.issuedAt),
  }),r2);
  event('R2 replay, fresh sign-in and stale draft', {revision:2,operationId:edit.id,digest:r2.digest});

  async function verifyRevision(intent, revision) {
    const actual = (await client.get(owner,paths.meta)).data;
    const plan = (await client.get(owner,paths.plan)).data;
    assert.equal(actual.lastOperationId,intent.id);
    assert.equal(actual.revision,revision);
    assert.equal(actual.planRevision,plan.revision);
    assert.equal(plan.days[0].stops[0].title,intent.title);
  }
  await operator('revoke');
  await admission();
  const r3 = makeIntent(2,titles[2]);
  event('R3 operation selected', {operationId:r3.id});
  assert.equal((await rename(client,owner,r3)).revision,3);
  await verifyRevision(r3,3);
  await denied(() => client.get(viewer,paths.projection));
  event('R3 operator revoke', {revision:3,operationId:r3.id});

  await operator('removeProjection');
  await admission();
  const r4 = makeIntent(3,titles[3]);
  event('R4 operation selected', {operationId:r4.id});
  const missing = await rename(client,owner,r4,{missing:true});
  assert.ok(missing.firstStatus);
  assert.equal((await reconcile(client,owner,r4)).revision,4);
  await verifyRevision(r4,4);
  await denied(() => client.get(viewer,paths.projection));
  event('R4 no projection recreated', {revision:4,operationId:r4.id,firstStatus:missing.firstStatus});

  await operator('restoreStaleProjection');
  await admission();
  await denied(() => client.get(viewer,paths.projection));
  const r5 = makeIntent(4,titles[4]);
  event('R5 operation selected', {operationId:r5.id});
  assert.equal((await rename(client,owner,r5)).revision,5);
  await verifyRevision(r5,5);
  await denied(() => client.get(viewer,paths.projection));
  event('R5 active grant with stale projection', {revision:5,operationId:r5.id});

  await operator('close');
  await denied(() => client.get(owner,paths.admission));
  await denied(() => client.get(owner,paths.plan));
  await denied(() => client.get(owner,receipt(r5.id)));
  await denied(() => client.get(viewer,paths.projection));
  event('Admission closed, subsequent reads denied', {});
}

async function main() {
  const {values} = parseArgs({options:{
    project:{type:'string'}, date:{type:'string'}, output:{type:'string'}, live:{type:'boolean'},
    approval:{type:'string'}, 'web-options':{type:'string'},
  }});
  if (values.project !== project || !values.date || !values.output) throw new Error('Exact project, pilot UTC date and output directory are required.');
  const fixture = dataset(values.date);
  const artifactHashes = artifacts();
  await mkdir(values.output,{recursive:true});
  const save = (file,data) => writeFile(join(values.output,file),JSON.stringify(data,null,2) + '\n',{flag:'wx'});
  if (!values.live) {
    if (values.approval || values['web-options']) throw new Error('Offline mode does not read authorization or Web options.');
    await save('operator-plan.json',operatorPlan(fixture));
    await save('approval-template.json',approvalTemplate(values.date,artifactHashes));
    await save('receipt.json',{result:'PASS_OFFLINE',project,review,date:values.date,artifactHashes,
      datasetSha256:sha256(JSON.stringify(fields(fixture.documents))),
      seededDocuments:Object.keys(fixture.documents).length,networkRequests:0,authorization:'PREPARATION_ONLY'});
    return;
  }
  if (!values.approval || !values['web-options'] || !process.stdin.isTTY ||
      process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('Live mode requires separate approval, Web options and a local interactive operator.');
  }
  const approval = await readApproval(values.approval);
  const webBytes = await readFile(values['web-options']);
  const web = JSON.parse(webBytes);
  validateApproval(approval,web,{day:values.date,now:Date.now(),artifactHashes,webOptionsSha256:sha256(webBytes)});
  const passwords = Object.fromEntries(Object.keys(accounts).map(role =>
    [role,process.env['TRIPMATE_PILOT_' + role.toUpperCase() + '_PASSWORD']]));
  for (const role of Object.keys(accounts)) {
    delete process.env['TRIPMATE_PILOT_' + role.toUpperCase() + '_PASSWORD'];
    if (!passwords[role]) throw new Error('Provide ephemeral credentials for all three synthetic accounts.');
  }
  const terminal = createInterface({input:process.stdin,output:process.stdout});
  const client = api({web,expiresAt:Date.parse(approval.expiresAt)});
  const stages = [];
  const operator = async action => {
    const answer = await terminal.question('Operator: perform approved ' + action + ' and enter ' + action + ': ',
      {signal:AbortSignal.timeout(120000)});
    if (answer.trim() !== action) throw new Error('Operator checkpoint not confirmed.');
  };
  let result = 'STOPPED';
  let failure;
  try {
    await save('run-start.json',{project,review,approvalLabel:approval.label,at:new Date()});
    await scenario(client,passwords,fixture,approval,operator,(check,detail) => stages.push({check,...detail}));
    result = 'PASS';
  } catch (error) {
    failure = error instanceof ServiceError ? {status:error.status,label:error.message} :
      {reason:error instanceof assert.AssertionError ? 'invariant-failed' : 'stopped'};
    throw error;
  } finally {
    terminal.close();
    await save('receipt.json',{result,project,review,date:values.date,approvalLabel:approval.label,
      artifactHashes,usage:client.usage,stages,failure});
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(error => {
    console.error(error instanceof assert.AssertionError ? 'Pilot invariant failed. Inspect the last completed receipt checkpoint.' :
      error instanceof SyntaxError ? 'Invalid pilot JSON.' : error.message);
    process.exitCode = 1;
  });
}
