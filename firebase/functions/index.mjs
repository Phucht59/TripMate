import {getApps, initializeApp} from 'firebase-admin/app';
import {FieldValue, getFirestore, Timestamp} from 'firebase-admin/firestore';
import {getAuth} from 'firebase-admin/auth';
import {getStorage} from 'firebase-admin/storage';
import {setGlobalOptions} from 'firebase-functions/v2';
import {onDocumentCreated, onDocumentUpdated} from 'firebase-functions/v2/firestore';
import {onRequest} from 'firebase-functions/v2/https';
import {onSchedule} from 'firebase-functions/v2/scheduler';
import {processEdit} from '../editor-b06.mjs';
import {processSocial} from '../publish-b09.mjs';
import {processShare} from '../share-b10.mjs';
import {pruneExpiredOperations, purgePost, purgeTrip} from '../privacy-b12.mjs';
import {registerAdminFirestore} from '../firestore-port.mjs';
import {cleanExpiredMedia, createMediaHandler} from '../afterglow-media/cloud.mjs';

setGlobalOptions({region: 'asia-southeast1', maxInstances: 3});

const demoProject = (process.env.GCLOUD_PROJECT ?? '').startsWith('demo-');
let firebaseConfig = {};
try {
  firebaseConfig = JSON.parse(process.env.FIREBASE_CONFIG ?? '{}');
} catch (_) {
  firebaseConfig = {};
}
const storageBucketName = process.env.TRIPMATE_STORAGE_BUCKET ?? firebaseConfig.storageBucket ??
  (demoProject ? `${process.env.GCLOUD_PROJECT}.appspot.com` : undefined);
const app = getApps()[0] ?? initializeApp(storageBucketName ? {storageBucket: storageBucketName} : undefined);
const db = registerAdminFirestore(getFirestore(app), {FieldValue, Timestamp});
const mediaBucket = storageBucketName ? getStorage(app).bucket(storageBucketName) : null;
const mediaHandler = createMediaHandler({
  db,
  auth: getAuth(app),
  bucket: mediaBucket,
});

export const afterglowMedia = onRequest(
  {timeoutSeconds: 120, memory: '1GiB', maxInstances: 3},
  mediaHandler,
);

export const pruneExpiredData = onSchedule(
  {schedule: '0 * * * *', timeZone: 'Etc/UTC', timeoutSeconds: 120, maxInstances: 1},
  async () => {
    if (!mediaBucket) throw new Error('Configure TRIPMATE_STORAGE_BUCKET before enabling retention.');
    const now = Date.now();
    const media = await cleanExpiredMedia(db, mediaBucket, {now, limit: 16});
    const operations = await pruneExpiredOperations(db, now);
    const result = {media, operations};
    console.info(JSON.stringify({event: 'afterglow-retention', ...result}));
    return result;
  },
);

export const processTripEdit = onDocumentCreated(
  {document: 'users/{uid}/editIntents/{operationId}', retry: true},
  event => event.data ? processEdit(db, event.data.ref) : undefined,
);

export const processStoryIntent = onDocumentCreated(
  {document: 'users/{uid}/socialIntents/{operationId}', retry: true},
  event => event.data ? processSocial(db, event.data.ref) : undefined,
);

export const processShareIntent = onDocumentCreated(
  {document: 'users/{uid}/shareIntents/{operationId}', retry: true},
  event => event.data ? processShare(db, event.data.ref) : undefined,
);

async function drainDeletion(process, id) {
  for (let turn = 0; turn < 8; turn += 1) {
    const state = await process(db, id);
    if (state !== 'pending') return state;
  }
  throw new Error('Deletion remains pending and will be retried.');
}

export const purgeTripOnRequest = onDocumentUpdated(
  {document: 'tripMeta/{tripId}', retry: true},
  event => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (before?.state === 'DELETION_PENDING' || after?.state !== 'DELETION_PENDING') return;
    return drainDeletion(purgeTrip, event.params.tripId);
  },
);

export const purgeStoryOnRequest = onDocumentUpdated(
  {document: 'posts/{postId}', retry: true},
  event => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (before?.status === 'deletion-pending' || after?.status !== 'deletion-pending') return;
    return drainDeletion(purgePost, event.params.postId);
  },
);
