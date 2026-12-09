import { createHash } from 'node:crypto';
import { fields, integer, requireEdit } from './plan-edits.mjs';

export * from './plan-edits.mjs';

const keyPattern = /^[A-Za-z0-9]{20}$/;

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') return '{' + Object.keys(value).sort()
    .map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  return JSON.stringify(value);
}
export const editDigest = value => createHash('sha256').update(canonical(value)).digest('hex');

export function checkEnvelope(body, clock) {
  fields(body, ['status', 'tripId', 'base', 'issuedAt', 'digest', 'changes']);
  requireEdit(body.status === 'pending' && typeof body.tripId === 'string' && keyPattern.test(body.tripId) &&
    integer(body.base, 1, 2147483646) && Number.isSafeInteger(body.issuedAt) &&
    Array.isArray(body.changes) && body.changes.length >= 1 && body.changes.length <= 50 &&
    boundedJson(body.changes, 0) && JSON.stringify(body.changes).length <= 24000 &&
    typeof body.digest === 'string' && /^[a-f0-9]{64}$/.test(body.digest));
  requireEdit(editDigest(body.changes) === body.digest, 'changed-intent');
  requireEdit(body.issuedAt >= clock - 86400000 && body.issuedAt <= clock + 120000, 'expired');
}

function boundedJson(value, depth) {
  if (depth > 5) return false;
  if (value === null || typeof value === 'boolean' || Number.isSafeInteger(value)) return true;
  if (typeof value === 'string') return value.length <= 240;
  if (Array.isArray(value)) return value.length <= 50 && value.every(entry => boundedJson(entry, depth + 1));
  if (typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return false;
  const entries = Object.entries(value);
  return entries.length <= 12 && entries.every(([key, entry]) =>
    key.length <= 40 && boundedJson(entry, depth + 1));
}
