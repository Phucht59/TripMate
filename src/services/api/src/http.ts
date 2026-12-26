import type { DecodedIdToken } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import type { Context, MiddlewareHandler } from 'hono';
import type { OpenAPIHono } from '@hono/zod-openapi';
import { errorEnvelope } from '@tripmate/api-contract';
import type { ZodType } from 'zod';

export type ApiEnv = { Variables: { requestId: string; actor: DecodedIdToken; activeMember?: boolean; boardSnapshot?: FirebaseFirestore.DocumentSnapshot; accountSnapshot?: FirebaseFirestore.DocumentSnapshot; postSnapshot?: FirebaseFirestore.DocumentSnapshot; postReader?: import("./page-reader.ts").PageReader; readTiming?: string } };
export type ApiScope = {
  app: OpenAPIHono<ApiEnv>;
  db: () => Firestore;
  member: MiddlewareHandler<ApiEnv>;
  verified: MiddlewareHandler<ApiEnv>;
  activeIdentity: MiddlewareHandler<ApiEnv>;
  browse: MiddlewareHandler<ApiEnv>;
};
type ErrorStatus = 400 | 401 | 403 | 404 | 405 | 409 | 410 | 413 | 422 | 429 | 503;
// Only return schema names. Record keys and nested issue paths can contain user input.
const formFields = new Set([
  'email','code','password','newPassword','handle','displayName','bio','photoId','photoIds',
  'operationId','baseRevision','revision','version','title','body','description','text','content',
  'startDate','endDate','date','time','day','durationMinutes','activities','destination','placeId',
  'latitude','longitude','tripId','memberId','role','visibility','enabled','category','note','reason',
  'currency','originalAmount','amount','splitWith','payerId','action','status','limit','cursor','q',
]);

export function validationField(key: unknown, target: string) {
  if (typeof key === 'string' && formFields.has(key)) return key;
  return target === 'query' || target === 'param' ? target : 'body';
}

// A write may have succeeded before a 503. Reconcile it by operation ID before retrying.
export function canRetry(method: string, status: number) {
  return status === 429 || (status === 503 && (method === 'GET' || method === 'HEAD'));
}

type ErrorDetails = { field?: string; currentRevision?: number; retryAfterSeconds?: number };

export function problem(c: Context<ApiEnv>, status: ErrorStatus, code: string, details: ErrorDetails = {}) {
  return c.json({ code, requestId: c.get('requestId'), retryable: canRetry(c.req.method, status), ...details }, status);
}

export class ApiError extends Error {
  readonly status: ErrorStatus;
  readonly code: string;
  readonly details: ErrorDetails;

  constructor(status: ErrorStatus, code: string, details: ErrorDetails = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function response<S extends ZodType>(schema: S, description: string) {
  return { content: { 'application/json': { schema } }, description };
}

export function jsonBody<S extends ZodType>(schema: S) {
  return { required: true as const, content: { 'application/json': { schema } } };
}

export function responses<S extends ZodType>(schema: S, description: string) {
  return { 200: response(schema, description), default: response(errorEnvelope, 'Request failed') };
}
