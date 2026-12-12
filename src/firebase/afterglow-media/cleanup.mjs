import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { checkPublishingEnvironment } from '../publish-b09.mjs';
import { cleanExpiredMedia } from './retention.mjs';

checkPublishingEnvironment();
if (process.env.FIREBASE_STORAGE_EMULATOR_HOST !== '127.0.0.1:9199') {
  throw new Error('Use the local Afterglow Storage emulator');
}
const flags = process.argv.slice(2);
if (flags.some(flag => flag !== '--apply') || flags.length > 1) {
  throw new Error('Use cleanup.mjs without flags for a dry run or pass --apply');
}
const env = await initializeTestEnvironment({
  projectId: 'demo-tripmate-foundation',
  firestore: { host: '127.0.0.1', port: 8080 },
});
try {
  const report = await env.withSecurityRulesDisabled(context =>
    cleanExpiredMedia(context.firestore(), { dryRun: !flags.includes('--apply') }));
  console.log(JSON.stringify(report));
} finally {
  await env.cleanup();
}
