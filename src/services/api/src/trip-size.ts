import { usesFirebaseEmulators } from '../lib/firebase-admin.mjs';
import { ApiError } from './http.ts';

// Trip plans and personal data are plain JSON values. No timestamps,
// references or field transforms are accepted by these schemas.
// https://firebase.google.com/docs/firestore/storage-size
const textBytes = (value: string) => Buffer.byteLength(value, 'utf8') + 1;
const maxDocument = 1024 * 1024;
const maxField = maxDocument - 89;

function valueBytes(value: unknown): number {
  if (typeof value === 'string') return textBytes(value);
  if (typeof value === 'number') return 8;
  if (value == null || typeof value === 'boolean') return 1;
  if (Array.isArray(value)) return value.reduce((n, item) => n + valueBytes(item), 0);
  let size = 32;
  for (const [key, item] of Object.entries(value)) size += textBytes(key) + valueBytes(item);
  return size;
}

export function checkTripSize(path: string, data: Record<string,unknown>, scope: 'plan'|'private') {
  // The local before/after fixture can replay old behavior. Deployed writes
  // always get the same actionable error before Firestore rejects a document.
  if (process.env.TRIPMATE_DOCUMENT_LIMITS === 'off' && usesFirebaseEmulators() &&
      process.env.GCLOUD_PROJECT === 'demo-tripmate-foundation' && process.env.TRIPMATE_ENV !== 'production') return;
  let size = 16 + 32;
  for (const part of path.split('/')) size += textBytes(part);
  for (const [key, value] of Object.entries(data)) {
    const bytes = valueBytes(value);
    size += textBytes(key) + bytes;
    if (bytes > maxField || size > maxDocument) throw new ApiError(422, scope + '-size-limit');
  }
}
