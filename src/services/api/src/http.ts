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
type ErrorDetails = { currentRevision?: number; retryAfterSeconds?: number };

export function problem(c: Context<ApiEnv>, status: ErrorStatus, code: string, details: ErrorDetails = {}) {
  return c.json({ code, requestId: c.get('requestId'), ...details }, status);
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
