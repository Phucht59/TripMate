import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDocFromServer } from 'firebase/firestore';

const projectId = 'demo-tripmate-foundation';
if (process.env.TRIPMATE_RUN_KIND !== 'canonical-ephemeral' || process.env.GCLOUD_PROJECT !== projectId ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') throw new Error('Use the local test runner');
const [actor,owner,op] = process.argv.slice(2);
const env = await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8080}});
try {
  const db = env.authenticatedContext(actor).firestore();
  const read = async path => (await getDocFromServer(doc(db,path))).data();
  const binding = await read(`users/${owner}/recoveryJournal/${op}`);
  const result = await read(`users/${owner}/tripOperations/${op}`);
  const same = binding?.targetId === result?.targetId && binding?.kind === result?.kind &&
    (binding?.kind === 'CREATE' ? binding.issuedAt.isEqual(result.issuedAt) : binding?.digest === result?.digest);
  const state = result && same ? 'confirmed' : 'unavailable';
  console.log(state);
} catch (error) {
  if (error.code !== 'permission-denied') throw error;
  console.log('denied');
} finally { await env.cleanup(); }
