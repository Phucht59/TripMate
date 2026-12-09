import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { accounts, database, paths, project, projectNumber, sha256 } from '../b13c/pilot.mjs';
import { checkImpact, configPath, d09Measurement, deployConfiguration, GateError, inventoryQuery,
  inventoryStatus, isRulesetName, loadArtifacts, priorRules, releaseName, requireCheck, target,
  validateApproval, webAppId } from './gate-a.mjs';

const firestore = 'firestore.googleapis.com';
const rules = 'firebaserules.googleapis.com';
const firebase = 'firebase.googleapis.com';
const hosting = 'firebasehosting.googleapis.com';
const auth = 'identitytoolkit.googleapis.com';
const iam = 'cloudresourcemanager.googleapis.com';
const documents = `/v1/${database}/documents`;
const indexRoot = `/v1/${database}/collectionGroups`;
const projectPath = `/v1/projects/${project}`;
const appsPath = `/v1beta1/projects/${project}`;
const lockHash = '6ec4f912d37e9c1ca324de185a1898b968022807648ee905ef29833c73050721';
const base = '4b63cedb8f82afacc83179cbea41a24dbba5b121';
const haveNoPage = response => !response.nextPageToken && !(response.unreachable ?? []).length;

export async function cliSession() {
  for (const name of ['GOOGLE_APPLICATION_CREDENTIALS', 'FIREBASE_TOKEN', 'GOOGLE_OAUTH_ACCESS_TOKEN',
    'GCLOUD_PROJECT', 'GOOGLE_CLOUD_PROJECT', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
    requireCheck(!process.env[name], 'UNEXPECTED_AUTH_OR_PROJECT_ENVIRONMENT');
  }
  process.env.NO_UPDATE_NOTIFIER = '1';
  const require = createRequire(new URL('../package.json', import.meta.url));
  requireCheck(require('firebase-tools/package.json').version === '15.37.0', 'FIREBASE_CLI_LOCK_DRIFT');
  const {getGlobalDefaultAccount, getAccessToken} = require('firebase-tools/lib/auth.js');
  const {requireAuth} = require('firebase-tools/lib/requireAuth.js');
  const account = getGlobalDefaultAccount();
  const options = {...account, project};
  requireCheck(account?.user?.email && await requireAuth(options, true), 'FIREBASE_CLI_LOGIN_REQUIRED');
  const {access_token:token} = await getAccessToken(options.tokens.refresh_token, options.authScopes);
  requireCheck(typeof token === 'string' && token.length > 0, 'FIREBASE_CLI_LOGIN_REQUIRED');
  return {email:account.user.email, token};
}

export function cloud(session, bundle, {fetcher = fetch, clock = Date.now} = {}) {
  async function request(host, path, label, {method = 'GET', body, query, expected = 200, anonymous = false} = {}) {
    const url = new URL(`https://${host}${path}`);
    for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value);
    const response = await fetcher(url, {method, redirect:'error', signal:AbortSignal.timeout(10000),
      headers:{...(anonymous ? {} : {authorization:`Bearer ${session.token}`}),
        ...(body === undefined ? {} : {'content-type':'application/json'})},
      body:body === undefined ? undefined : JSON.stringify(body)}).catch(error => {
      if (error instanceof GateError) throw error;
      throw new GateError(`${label}_TRANSPORT`);
    });
    if (response.status !== expected || expected !== 200) {
      await response.body?.cancel();
      requireCheck(response.status === expected, `${label}_HTTP_${response.status}`);
      return true;
    }
    return response.json().catch(() => { throw new GateError(`${label}_UNVERIFIED_RESPONSE`); });
  }
  const query = (host, path, label, body) => request(host, path, label, {method:'POST', body});
  const files = [{name:'firestore.rules', content:bundle.source}];
  const source = {files};

  async function billing() {
    const reply = await request('cloudbilling.googleapis.com', `${projectPath}/billingInfo`, 'BILLING');
    return {enabled:reply.billingEnabled ?? null, linked:Boolean(reply.billingAccountName), project:reply.projectId};
  }
  const billingUnlinked = async () => {
    const {enabled, linked, project:observed} = await billing();
    return observed === project && enabled === false && linked === false;
  };
  async function inventory() {
    const [rows, root] = await Promise.all([
      query(firestore, `${documents}:runQuery`, 'ALL_DESCENDANTS', inventoryQuery),
      query(firestore, `${documents}:listCollectionIds`, 'ROOT_COLLECTIONS', {pageSize:10}),
    ]);
    return inventoryStatus(rows, root);
  }
  async function access() {
    const [admissionAbsent, anonymousDenied] = await Promise.all([
      request(firestore, `${documents}/${paths.admission}`, 'ADMISSION', {expected:404,
        query:{'mask.fieldPaths':'__name__'}}),
      request(firestore, `${documents}/${paths.catalog}`, 'UNAUTHENTICATED_READ', {expected:403, anonymous:true}),
    ]);
    return {admissionAbsent, anonymousDenied};
  }
  async function indexes() {
    const [composite, fields] = await Promise.all([
      request(firestore, `${indexRoot}/-/indexes`, 'COMPOSITE_INDEXES'),
      request(firestore, `${indexRoot}/-/fields`, 'FIELD_OVERRIDES', {query:{
        filter:'indexConfig.usesAncestorConfig=false OR ttlConfig:*'}}),
    ]);
    const observed = composite.indexes ?? [];
    const withinScope = row => bundle.indexes.some(expected => {
      const prefix = `${database}/collectionGroups/${expected.collectionGroup}/indexes/`;
      const last = expected.fields.at(-1);
      const fields = last.fieldPath === '__name__' ? expected.fields :
        [...expected.fields, {fieldPath:'__name__', order:last.order}];
      return row.name?.startsWith(prefix) && row.name.length > prefix.length &&
        row.queryScope === expected.queryScope && isDeepStrictEqual(row.fields, fields) &&
        (row.apiScope === undefined || row.apiScope === 'ANY_API') &&
        !row.unique && !row.multikey && (row.density === undefined || row.density === 'SPARSE_ALL');
    });
    const fieldOverrides = (fields.fields ?? []).filter(row =>
      row.name !== `${database}/collectionGroups/__default__/fields/*` || row.ttlConfig).length;
    const groups = observed.map(row => row.name?.split('/').at(-3));
    const clean = haveNoPage(composite) && haveNoPage(fields) && fieldOverrides === 0 &&
      new Set(groups).size === observed.length && observed.every(row => withinScope(row) &&
        ['CREATING', 'READY'].includes(row.state));
    return {clean, fieldOverrides, empty:clean && observed.length === 0,
      ready:clean && observed.length === 2 && observed.every(row => row.state === 'READY'),
      composite:observed.map(({name, state}) => ({name, state}))};
  }
  async function release() {
    const row = await request(rules, `/v1/${releaseName}`, 'ACTIVE_RELEASE');
    requireCheck(row.name === releaseName && isRulesetName(row.rulesetName), 'ACTIVE_RELEASE_UNVERIFIED');
    return {name:row.name, ruleset:row.rulesetName};
  }
  async function rulesetHash(name) {
    requireCheck(isRulesetName(name), 'RULESET_ID_UNVERIFIED');
    const row = await request(rules, `/v1/${name}`, 'RULESET_SOURCE');
    const current = row.source?.files ?? [];
    requireCheck(row.name === name && current.length === 1 && typeof current[0].content === 'string',
      'RULESET_SOURCE_UNVERIFIED');
    return sha256(current[0].content);
  }
  async function currentRules() {
    const active = await release();
    return {...active, sha256:await rulesetHash(active.ruleset)};
  }
  async function assertRelease(expected, hash) {
    const active = await currentRules();
    requireCheck(active.ruleset === expected && active.sha256 === hash, 'ACTIVE_RULES_MISMATCH');
    return active;
  }

  async function syntheticIdentityState() {
    const census = await request(auth, `${projectPath}/accounts:batchGet`, 'AUTH_CENSUS', {query:{maxResults:10,
      fields:'users(localId,email,lastLoginAt,disabled),nextPageToken'}});
    const users = census.users ?? [];
    return {syntheticAccounts:users.length,
      signedInOrUnknown:users.filter(user => user.lastLoginAt != null && user.lastLoginAt !== '0' && user.lastLoginAt !== 0).length,
      authMatches:haveNoPage(census) && users.length === 3 && Object.values(accounts).every(expected =>
        users.some(user => user.localId === expected.uid && user.email === expected.email && !user.disabled))};
  }

  async function iamState({pilot = false} = {}) {
    const permissions = ['datastore.entities.get', 'datastore.entities.list', 'datastore.indexes.list',
      'datastore.indexes.create', 'firebaserules.releases.get', 'firebaserules.releases.update',
      'firebaserules.rulesets.get', 'firebaserules.rulesets.create', 'firebaserules.rulesets.test'];
    if (pilot) permissions.push('datastore.entities.create','datastore.entities.update','datastore.entities.delete');
    const [p, permission, service] = await Promise.all([
      query(iam, `${projectPath}:getIamPolicy`, 'IAM_POLICY', {options:{requestedPolicyVersion:3}}),
      query(iam, `${projectPath}:testIamPermissions`, 'IAM_PERMISSIONS', {permissions}),
      request('iam.googleapis.com', `${projectPath}/serviceAccounts`, 'SERVICE_ACCOUNTS'),
    ]);
    const sa = service.accounts?.[0];
    const singleAdminSdk = haveNoPage(service) && service.accounts?.length === 1 && !sa.disabled &&
      /^firebase-adminsdk-[a-z0-9]+@tripmate-518b6\.iam\.gserviceaccount\.com$/.test(sa.email);
    if (!singleAdminSdk) return {matches:false, singleAdminSdk:false};
    const admin = `serviceAccount:${sa.email}`;
    const expected = {
      'roles/owner':`user:${session.email}`,
      'roles/firebase.managementServiceAgent':`serviceAccount:service-${projectNumber}@gcp-sa-firebase.iam.gserviceaccount.com`,
      'roles/firestore.serviceAgent':`serviceAccount:service-${projectNumber}@gcp-sa-firestore.iam.gserviceaccount.com`,
      'roles/firebaserules.system':`serviceAccount:service-${projectNumber}@firebase-rules.iam.gserviceaccount.com`,
      'roles/firebase.sdkAdminServiceAgent':admin,
      'roles/firebaseauth.admin':admin,
      'roles/iam.serviceAccountTokenCreator':admin,
    };
    const keys = await request('iam.googleapis.com', `/v1/${sa.name}/keys`, 'ADMIN_SDK_KEY_INVENTORY',
      {query:{keyTypes:'USER_MANAGED'}});
    const userManagedKeys = (keys.keys ?? []).length;
    const bindings = p.bindings ?? [];
    const exactPolicy = bindings.length === Object.keys(expected).length &&
      Object.entries(expected).every(([role, member]) => bindings.some(row => row.role === role &&
        !row.condition && isDeepStrictEqual(row.members, [member])));
    const missing = permissions.filter(perm => !permission.permissions?.includes(perm));
    return {matches:exactPolicy && userManagedKeys === 0 && haveNoPage(keys) && missing.length === 0,
      exactPolicy, singleAdminSdk, userManagedKeys, missing};
  }

  async function appState() {
    const [web, ios, android, sites, releases, channels, identities] = await Promise.all([
      ...['web', 'ios', 'android'].map(platform => request(firebase, `${appsPath}/${platform}Apps`, 'APP_INVENTORY',
        {query:{pageSize:20}})),
      request(hosting, `${appsPath}/sites`, 'HOSTING_SITES'),
      request(hosting, `/v1beta1/sites/${project}/releases`, 'HOSTING_RELEASES'),
      request(hosting, `/v1beta1/sites/${project}/channels`, 'HOSTING_CHANNELS'),
      syntheticIdentityState(),
    ]);
    const webApps = web.apps ?? [], channelList = channels.channels ?? [];
    const registered = webApps.length === 1 && webApps[0].appId === webAppId && webApps[0].projectId === project &&
      webApps[0].state === 'ACTIVE' && (ios.apps ?? []).length === 0 && (android.apps ?? []).length === 0;
    const hostingUnused = sites.sites?.length === 1 && sites.sites[0].name === `projects/${project}/sites/${project}` &&
      (releases.releases ?? []).length === 0 && channelList.length === 1 &&
      channelList[0].name?.endsWith('/live') && !channelList[0].release;
    return {matches:[web, ios, android, sites, releases, channels].every(haveNoPage) &&
      registered && hostingUnused && identities.authMatches, registered, hostingUnused, ...identities};
  }

  async function pilotProtection() {
    const [p, dbs, b, grants, identities, idx, active, web] = await Promise.all([
      request(firebase, appsPath, 'PROJECT'), request(firestore, `${projectPath}/databases`, 'DATABASES'),
      billing(), iamState({pilot:true}), syntheticIdentityState(), indexes(), currentRules(), webOptions(),
    ]);
    const db = dbs.databases?.[0];
    return {atUtc:new Date(clock()).toISOString(), target:{project:p.projectId, projectNumber:String(p.projectNumber),
      database:db?.name, region:db?.locationId, webAppId:web.appId},
    databaseIsolated:p.state === 'ACTIVE' && dbs.databases?.length === 1 && haveNoPage(dbs) &&
      db.databaseEdition === 'STANDARD' && db.type === 'FIRESTORE_NATIVE' &&
      db.pointInTimeRecoveryEnablement === 'POINT_IN_TIME_RECOVERY_DISABLED',
    billing:{enabled:b.enabled, linked:b.linked, projectMatches:b.project === project}, iamMatches:grants.matches,
    identities, indexes:idx, rules:active, web};
  }

  async function inspect({requireAdmissionAbsent = true} = {}) {
    const [p, dbs, billingState, grants, apps, inv, idx, active, checkedAccess, compiled, ...services] = await Promise.all([
      request(firebase, appsPath, 'PROJECT'), request(firestore, `${projectPath}/databases`, 'DATABASES'),
      billing(), iamState(), appState(), inventory(), indexes(), currentRules(),
      requireAdmissionAbsent ? access() : Promise.resolve({}),
      query(rules, `${projectPath}:test`, 'RULES_COMPILE', {source}),
      ...[firestore, rules].map(name => request('serviceusage.googleapis.com',
        `/v1/projects/${projectNumber}/services/${name}`, 'SERVICE_STATUS')),
    ]);
    const db = dbs.databases?.[0];
    return {atUtc:new Date(clock()).toISOString(), target:{project:p.projectId, projectNumber:String(p.projectNumber),
      database:db?.name, region:db?.locationId, webAppId:apps.registered ? webAppId : null},
    databaseIsolated:p.state === 'ACTIVE' && dbs.databases?.length === 1 && haveNoPage(dbs) &&
      db.databaseEdition === 'STANDARD' && db.type === 'FIRESTORE_NATIVE' &&
      db.pointInTimeRecoveryEnablement === 'POINT_IN_TIME_RECOVERY_DISABLED',
    billing:{enabled:billingState.enabled, linked:billingState.linked, projectMatches:billingState.project === project},
    apisEnabled:services.every(service => service.state === 'ENABLED'), iamMatches:grants.matches, iam:grants,
    noLiveApps:apps.matches && apps.signedInOrUnknown === 0, apps, inventory:inv, indexes:idx, rules:active, ...checkedAccess,
    rulesCompiles:!(compiled.issues ?? []).some(issue => issue.severity === 'ERROR')};
  }

  const webOptions = () => request(firebase, `${appsPath}/webApps/${webAppId}/config`, 'WEB_OPTIONS');
  return {inspect, indexes, release, rulesetHash, assertRelease, billingUnlinked, pilotProtection, webOptions,
    closedPilotState:async () => {
      const [inv, checked] = await Promise.all([inventory(), access()]);
      return {inventory:inv, ...checked};
    },
    monitor:(filter, start, end) => request('monitoring.googleapis.com', `/v3/projects/${project}/timeSeries`,
      'MONITORING', {query:{filter, 'interval.startTime':start, 'interval.endTime':end, view:'FULL', pageSize:1000}}),
    wait:() => wait(15_000),
    createIndex:index => query(firestore, `${indexRoot}/${index.collectionGroup}/indexes`, 'INDEX_CREATE',
      {fields:index.fields, queryScope:index.queryScope}),
    createRuleset:async () => (await query(rules, `${projectPath}/rulesets`, 'RULESET_CREATE', {source})).name,
    setRelease:rulesetName => request(rules, `/v1/${releaseName}`, 'RELEASE_UPDATE',
      {method:'PATCH', body:{release:{name:releaseName, rulesetName}}}),
    verify:async candidate => {
      const [active, checkedAccess, inv, idx, unlinked] = await Promise.all([
        assertRelease(candidate, bundle.hashes['firestore.rules']), access(), inventory(), indexes(), billingUnlinked(),
      ]);
      requireCheck(inv.allDescendantsChecked && inv.anyDocument === false && inv.rootCount === 0 && !inv.rootHasMore,
        'POST_DEPLOY_INVENTORY_UNSUITABLE');
      requireCheck(idx.ready && unlinked, 'POST_DEPLOY_INDEX_OR_BILLING_UNVERIFIED');
      return {rules:active, ...checkedAccess, inventory:inv, indexes:idx, billingEnabled:false};
    },
    verifyDenyAll:async () => {
      const [active, checkedAccess, unlinked] = await Promise.all([
        assertRelease(priorRules.ruleset, priorRules.sha256), access(), billingUnlinked(),
      ]);
      return {verified:true, rules:active, ...checkedAccess, billingUnlinked:unlinked};
    }};
}

async function main() {
  const {values} = parseArgs({options:{deploy:{type:'boolean'}, approval:{type:'string'}, output:{type:'string'}}});
  requireCheck(values.output?.startsWith('../report/docs/evidence/b13d-gate-a-') &&
    /^\.\.\/report\/docs\/evidence\/b13d-gate-a-[a-zA-Z0-9-]+$/.test(values.output), 'NEW_EVIDENCE_DIRECTORY_REQUIRED');
  const bundle = loadArtifacts();
  requireCheck(sha256(await readFile('toolchain.lock.json')) === lockHash, 'TOOLCHAIN_LOCK_DRIFT');
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim();
  const branch = execFileSync('git', ['branch', '--show-current'], {encoding:'utf8'}).trim();
  const workingTreeClean = !execFileSync('git', ['status', '--porcelain'], {encoding:'utf8'}).trim();
  const observation = JSON.parse(await readFile(new URL('measurement-20261201.json', import.meta.url), 'utf8'));
  const measurement = d09Measurement(observation);
  const receipt = {project, target, config:configPath, branch, revision, workingTreeClean, toolchainLockSha256:lockHash,
    startedAtUtc:new Date().toISOString(), artifactHashes:bundle.hashes,
    mode:values.deploy ? 'DEPLOY' : 'READ_ONLY', result:'PENDING', gateB:'BLOCKED',
    measurementSource:observation.source, measurementSourceSha256:observation.sourceSha256, measurement, mutations:[],
    documentWritesIssued:0, documentDeletesIssued:0, historicalAcceptanceNotRun:128};
  await mkdir(values.output);
  const journal = () => writeFile(join(values.output, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
  try {
    let approval;
    if (values.deploy) {
      requireCheck(values.approval?.startsWith('.local/') && /^\.local\/[a-zA-Z0-9._/-]+\.json$/.test(values.approval) &&
        !values.approval.split('/').includes('..'), 'GATE_A_APPROVAL_REQUIRED');
      approval = await readFile(values.approval, 'utf8').then(JSON.parse).catch(() => { throw new GateError('GATE_A_APPROVAL_REQUIRED'); });
      validateApproval(approval, bundle.hashes, Date.now());
      const original = await readFile(observation.source).catch(() => { throw new GateError('D09_SOURCE_RECEIPT_REQUIRED'); });
      requireCheck(sha256(original) === observation.sourceSha256 &&
        isDeepStrictEqual(d09Measurement(JSON.parse(original)), measurement),
      'D09_SOURCE_RECEIPT_DRIFT');
      execFileSync('git', ['merge-base', '--is-ancestor', base, revision], {stdio:'ignore'});
      requireCheck(branch === 'codex/tripmate-b13' && workingTreeClean, 'DEPLOY_REQUIRES_REVIEWED_CLEAN_CHECKOUT');
      receipt.approval = approval;
    }
    const remote = cloud(await cliSession(), bundle);
    if (values.deploy) await deployConfiguration({approval, bundle, remote, receipt, journal});
    else {
      receipt.before = await remote.inspect();
      checkImpact(receipt.before, 'empty');
      receipt.result = 'IMPACT_CHECKS_SATISFIED_READ_ONLY';
    }
  } catch (error) {
    receipt.result = 'GATE_A_STOPPED';
    receipt.blocker = error instanceof GateError ? error.code : 'UNVERIFIED_LOCAL_OR_REMOTE_FAILURE';
    process.exitCode = 1;
  } finally {
    const unlinked = receipt.after?.billingEnabled === false ||
      (receipt.mutations.length === 0 && receipt.before?.billing?.enabled === false && receipt.before?.billing?.linked === false);
    receipt.incrementalSpendVnd = unlinked ? 0 : null;
    receipt.finishedAtUtc = new Date().toISOString();
    await journal();
    console.log(receipt.result, receipt.blocker ?? '', join(values.output, 'receipt.json'));
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(error => {
    console.error(error instanceof GateError ? error.code : 'UNVERIFIED_LOCAL_FAILURE');
    process.exitCode = 1;
  });
}
