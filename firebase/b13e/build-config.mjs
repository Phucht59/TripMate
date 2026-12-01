import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { review, sha256 } from '../b13c/pilot.mjs';
import { GateError, requireCheck, target } from '../b13d/gate-a.mjs';
import { checkWebOptions } from './gate-b.mjs';

export function reviewedEntrypoint(web) {
  checkWebOptions(web);
  requireCheck(web.authDomain === undefined || web.authDomain === `${target.project}.firebaseapp.com`,
    'WEB_AUTH_DOMAIN_MISMATCH');
  return `import 'package:firebase_core/firebase_core.dart';
import 'package:tripmate/app/runtime.dart';
import 'package:tripmate/main_cloud.dart' as cloud;

Future<void> main() => cloud.startCloudSandbox(const ReviewedSandbox(
  options: FirebaseOptions(
    apiKey: '${web.apiKey}',
    appId: '${web.appId}',
    messagingSenderId: '${target.projectNumber}',
    projectId: '${target.project}',
    authDomain: '${target.project}.firebaseapp.com',
  ),
  review: '${review}',
));
`;
}

async function main() {
  const {values} = parseArgs({options:{'web-options':{type:'string'}, 'canonical-sha256':{type:'string'}}});
  requireCheck(/^\.local\/[A-Za-z0-9._/-]+\.json$/.test(values['web-options'] ?? '') &&
    !values['web-options'].split('/').includes('..'), 'LOCAL_WEB_OPTIONS_REQUIRED');
  const web = JSON.parse(await readFile(values['web-options'], 'utf8'));
  requireCheck(sha256(JSON.stringify(web)) === values['canonical-sha256'], 'WEB_OPTIONS_HASH_MISMATCH');
  const entry = reviewedEntrypoint(web);
  const output = new URL('../../app/.dart_tool/b13e/', import.meta.url);
  await mkdir(output, {recursive:true});
  await writeFile(new URL('main.dart', output), entry);
  console.log('Prepared ignored Flutter entrypoint. SHA256 ' + sha256(entry));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(error => {
    console.error(error instanceof GateError ? error.code : 'REVIEWED_ENTRYPOINT_PREPARATION_FAILED');
    process.exitCode = 1;
  });
}
