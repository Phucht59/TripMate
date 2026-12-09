import { database, project, projectNumber, sha256 } from '../b13c/pilot.mjs';
import { target, webAppId } from '../b13d/gate-a.mjs';
import { scopes, deployed, indexNames, datasetHash, standaloneApprovalScopes } from '../b13e/gate-b.mjs';
import { boundedTemplate, diagnosticFlutter, followupFlutter, operatorPrincipal } from '../b13g/contract.mjs';
import { evidenceBasis } from '../b13g/pilot.mjs';

export const web = {projectId:project, appId:webAppId, messagingSenderId:projectNumber,
  apiKey:'b13g_emulator_only_key_'.padEnd(39,'x')};
export const session = {email:'operator@tripmate.example',token:'local-mock-only'};

export function mockApproval(bundle, now, flutterBuildSha256 = 'b'.repeat(64), flutterScenario,
  {standalone = false} = {}) {
  const start = Math.floor(now/1000)*1000 - 1000;
  const hh = instant => new Date(instant).toISOString().replace('.000Z','Z');
  const at = hh(start);
  const base = {day:at.slice(0,10), commit:'a'.repeat(40), operatorSha256:operatorPrincipal(session.email),
    webOptionsSha256:sha256(JSON.stringify(web)), flutterBuildSha256, controlsSha256:'c'.repeat(64),
    evidenceSha256:sha256(JSON.stringify(evidenceBasis))};
  const restEvidence = standalone ? {result:'VERIFIED_REST_R1_R5',runId:'prior-fixture-rest',day:base.day,
    datasetSha256:datasetHash(base.day),target,rules:deployed,indexes:indexNames,artifactHashes:bundle.hashes,
    webOptionsSha256:base.webOptionsSha256,historicalFlutterBuildSha256:'d'.repeat(64)} : undefined;
  const restEvidenceSha256 = restEvidence ? sha256(JSON.stringify(restEvidence)) : null;
  const flutterR1Evidence = flutterScenario === followupFlutter ? {result:'VERIFIED_LIVE_FLUTTER_R1',
    runId:'prior-fixture-flutter-r1',day:base.day,historicalFlutterBuildSha256:'f'.repeat(64),restEvidenceSha256} : undefined;
  const flutterR1EvidenceSha256 = flutterR1Evidence ? sha256(JSON.stringify(flutterR1Evidence)) : null;
  const approval = {...boundedTemplate({...base,flutterScenario,standalone,restEvidenceSha256,flutterR1EvidenceSha256}), day:base.day,
    decision:'OWNER_APPROVED_ONE_PILOT',
    approvedAtUtc:hh(start - 5000), runId:'fixture-run', ownerReference:'fixture-owner',
    operatorReference:'fixture-operator', approvalScopes:standalone ? standaloneApprovalScopes(flutterScenario) :
      Object.fromEntries(scopes.map(scope => [scope,true])),
    windowUtc:standalone ? {start:at,flutterExpiry:hh(start+(flutterScenario === followupFlutter ? 900_000 : 300_000)),
      cleanupBy:hh(start+(flutterScenario === followupFlutter ? 1_500_000 : 900_000))} :
      {start:at,restExpiry:hh(start+900_000),resetBy:hh(start+1_200_000),
      flutterExpiry:hh(start+(flutterScenario === diagnosticFlutter ? 1_500_000 : 2_100_000)),
      cleanupBy:hh(start+2_700_000)}};
  const snapshot = {target, atUtc:at, databaseIsolated:true, apisEnabled:true, rules:deployed, rulesCompiles:true,
    indexes:{ready:true,fieldOverrides:0,composite:indexNames.map(name => ({name,state:'READY'}))},
    billing:{enabled:false,linked:false,projectMatches:true}, iamMatches:true, webOptionsVerified:true,
    apps:{matches:true,authMatches:true,syntheticAccounts:3},
    inventory:{allDescendantsChecked:true,anyDocument:false,rootCount:0,rootHasMore:false},
    admissionAbsent:true,anonymousDenied:true};
  return {...base,approval,snapshot, evidence:evidenceBasis, restEvidence, flutterR1Evidence, artifactHashes:bundle.hashes};
}

export function mockControl(bundle, accounts, {billingEnabled = () => false} = {}) {
  const reply = data => Response.json(data);
  const address = `firebase-adminsdk-test@${project}.iam.gserviceaccount.com`;
  const admin = `serviceAccount:${address}`;
  const permissions = ['datastore.entities.get','datastore.entities.list','datastore.indexes.list','datastore.indexes.create',
    'firebaserules.releases.get','firebaserules.releases.update','firebaserules.rulesets.get','firebaserules.rulesets.create',
    'firebaserules.rulesets.test','datastore.entities.create','datastore.entities.update','datastore.entities.delete'];
  const bindings = {
    'roles/owner':`user:${session.email}`,
    'roles/firebase.managementServiceAgent':`serviceAccount:service-${projectNumber}@gcp-sa-firebase.iam.gserviceaccount.com`,
    'roles/firestore.serviceAgent':`serviceAccount:service-${projectNumber}@gcp-sa-firestore.iam.gserviceaccount.com`,
    'roles/firebaserules.system':`serviceAccount:service-${projectNumber}@firebase-rules.iam.gserviceaccount.com`,
    'roles/firebase.sdkAdminServiceAgent':admin,'roles/firebaseauth.admin':admin,'roles/iam.serviceAccountTokenCreator':admin,
  };
  return url => {
    const {hostname,path} = {hostname:url.hostname,path:url.pathname};
    if (hostname === 'firebase.googleapis.com') return reply(path.endsWith('/config') ? web : {projectId:project,projectNumber,state:'ACTIVE'});
    if (hostname === 'cloudbilling.googleapis.com') return reply({projectId:project,billingEnabled:billingEnabled()});
    if (hostname === 'cloudresourcemanager.googleapis.com') return reply(path.endsWith(':getIamPolicy') ?
      {bindings:Object.entries(bindings).map(([role,principal]) => ({role,members:[principal]}))} : {permissions});
    if (hostname === 'iam.googleapis.com') return reply(path.endsWith('/keys') ? {keys:[]} :
      {accounts:[{name:`projects/${project}/serviceAccounts/${address}`,email:address}]});
    if (hostname === 'identitytoolkit.googleapis.com') return reply({users:Object.values(accounts)
      .map(account => ({localId:account.uid,email:account.email}))});
    if (hostname === 'firebaserules.googleapis.com') return reply(path.includes('/releases/') ?
      {name:deployed.name,rulesetName:deployed.ruleset} : {name:deployed.ruleset,source:{files:[{content:bundle.source}]}});
    if (hostname === 'firestore.googleapis.com') {
      if (path.endsWith('/databases')) return reply({databases:[{name:database,locationId:target.region,
        databaseEdition:'STANDARD',type:'FIRESTORE_NATIVE',pointInTimeRecoveryEnablement:'POINT_IN_TIME_RECOVERY_DISABLED'}]});
      if (path.endsWith('/-/fields')) return reply({fields:[]});
      if (path.endsWith('/-/indexes')) return reply({indexes:bundle.indexes.map((row,index) => ({name:indexNames[index],
        state:'READY',queryScope:row.queryScope,fields:row.fields.at(-1).fieldPath === '__name__' ? row.fields :
          [...row.fields,{fieldPath:'__name__',order:row.fields.at(-1).order}]}))});
    }
    return null;
  };
}
