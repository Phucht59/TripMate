import { z } from 'zod';

export const errorEnvelope = z.object({
  code: z.string(),
  requestId: z.uuid(),
  retryAfterSeconds: z.number().int().positive().optional(),
  currentRevision: z.number().int().positive().optional(),
});
export const entityId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
export const operationId = z.string().regex(/^[A-Za-z0-9]{20}$/);
export const tripRoles = z.enum(['OWNER', 'EDITOR', 'COMPANION', 'VIEWER']);
export type TripRole = z.infer<typeof tripRoles>;

export const tripSummary = z.object({
  id: entityId,
  title: z.string().min(1).max(120),
  destination: z.string().max(120),
  timezone: z.string(),
  revision: z.number().positive().int(),
  state: z.enum(['OPEN', 'CLOSED']),
  startDate: z.iso.date().nullable(),
  endDate: z.iso.date().nullable(),
  source: z.object({ guideId: entityId, version: z.number().int().positive(), title: z.string(), author: z.string() }).nullable().optional(),
});

export const tripStop = z.object({
  id: entityId,
  title: z.string().min(1).max(120),
  placeId: entityId.nullable(),
  date: z.iso.date().nullable(),
  time: z.iso.time({ precision: -1 }).nullable(),
  dayIndex: z.number().int().positive().nullable().optional(),
  visited: z.boolean().optional(),
});

export const tripReadResult = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('VIEWER'),
    trip: tripSummary,
    activities: z.array(tripStop),
  }),
  z.object({
    role: z.enum(['OWNER', 'EDITOR', 'COMPANION']),
    trip: tripSummary,
    activities: z.array(tripStop.extend({ sharedNote: z.string().max(2000).optional() })),
  }),
]);

export const operationReceipt = z.object({
  operationId,
  status: z.enum(['pending', 'confirmed', 'rejected']),
  revision: z.number().int().positive().optional(),
  code: z.string().nullable().optional(),
  currentRevision: z.number().int().positive().optional(),
});

export const pageQuery = z.object({ cursor: entityId.optional() });
export const pageSize = 20;
export const bearer = [{ firebaseBearer: [] }];
export const openApiConfig = {
  openapi: '3.1.0',
  info: { title: 'TripMate Shared API', version: '2.0.0-beta.2' },
  servers: [{ url: 'https://api.heytripmate.me' }],
};
