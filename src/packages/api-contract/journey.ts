import { z } from 'zod';
import { entityId, operationId, tripStop, tripSummary } from './schemas.ts';
import { publishedDay, audience, guideCostRange, travelMonth } from './social.ts';

export const timezone = z.string().refine(value => {
  try { new Intl.DateTimeFormat('vi', { timeZone: value }); return true; } catch { return false; }
});
const dates = { startDate: z.iso.date().nullable(), endDate: z.iso.date().nullable() };
const revision = z.number().int().positive();
export const tripCreate = z.object({
  operationId, title: z.string().trim().min(1).max(120), destination: z.string().trim().min(1).max(120), timezone,
  ...dates, savedPlaceIds: z.array(entityId).max(20),
}).strict().refine(row => (
  (row.startDate === null && row.endDate === null) ||
  (row.startDate !== null && (row.endDate === null || row.startDate <= row.endDate))
), { path: ['endDate'], message: 'End date must follow start date.' });
export const tripParams = z.object({ tripId: entityId });
export const tripListEntry = z.discriminatedUnion('available', [
  z.object({ available: z.literal(false), id: entityId }),
  z.object({ available: z.literal(true), id: entityId, trip: tripSummary, role: z.enum(['OWNER', 'EDITOR', 'COMPANION', 'VIEWER']) }),
]);
const editFields = z.object({
  title: tripStop.shape.title.trim(), placeId: tripStop.shape.placeId,
  date: tripStop.shape.date, time: tripStop.shape.time,
  dayIndex: z.number().int().positive().max(365).nullable(),
  sharedNote: z.string().max(2000),
});
export const mutation = z.discriminatedUnion('action', [
  z.object({ action: z.literal('save-stop'), operationId, baseRevision: revision, stopId: entityId,
    fields: editFields, privateNote: z.string().max(2000) }).strict(),
  z.object({ action: z.literal('remove-stop'), operationId, baseRevision: revision, stopId: entityId }).strict(),
  z.object({ action: z.literal('append-saved'), operationId, baseRevision: revision, placeIds: z.array(entityId).min(1).max(20) }).strict(),
  z.object({ action: z.literal('state'), operationId, baseRevision: revision, state: z.enum(['OPEN', 'CLOSED']) }).strict(),
  z.object({ action: z.literal('dates'), operationId, baseRevision: revision, ...dates }).strict(),
  z.object({ action: z.literal('check-in'), confirmedEarly: z.boolean().optional(), operationId, baseRevision: revision, stopId: entityId }).strict(),
  z.object({ action: z.literal('suggest'), operationId, baseRevision: revision, placeId: entityId }).strict(),
  z.object({ action: z.literal('accept-suggestion'), operationId, baseRevision: revision, suggestionId: entityId }).strict(),
]);
export const privateTrip = z.object({ stopNotes: z.record(entityId, z.string()), visited: z.array(entityId) });
export const suggestion = z.object({ id: entityId, placeId: entityId, title: z.string(), status: z.enum(['pending', 'accepted']) });
export const memory = z.object({
  id: entityId, tripId: entityId, stopId: entityId, title: z.string(), placeId: entityId.nullable(),
  timezone, visitedAt: z.number().int(), note: z.string().max(2000), mediaIds: z.array(entityId).max(20),
});
export const memoryEdit = z.object({ note: z.string().max(2000), mediaIds: z.array(entityId).max(20) }).strict();
export const guidePublish = z.object({
  operationId, baseRevision: revision, includeSchedule: z.boolean().optional(), summary: z.string().trim().max(1200), tips: z.string().trim().max(1200),
  visibility: audience, travelMonth: travelMonth.optional(),
}).strict();
export const guidePreview = z.object({
  title: z.string(), destination: z.string(), revision, cover: z.string().nullable(),
  itinerary: z.array(publishedDay), unscheduled: z.number().int().optional(),
  travelMonth: travelMonth.optional(), costRange: guideCostRange.optional(),
});

export const expenseCategories = ['Di chuyển', 'Lưu trú', 'Ăn uống', 'Vé tham quan', 'Mua sắm', 'Khác'] as const;
export const currencyCode = z.string().regex(/^[A-Z]{3}$/).refine(value => Intl.supportedValuesOf('currency').includes(value));
export const budget = z.object({ currency: currencyCode, amount: z.number().nonnegative().max(1_000_000_000) }).strict();
const expenseFields = z.object({
  originalAmount: z.number().positive().max(1_000_000_000), currency: currencyCode,
  category: z.enum(expenseCategories), note: z.string().max(200),
  visibility: z.enum(['shared', 'private']), payerUid: entityId.optional(),
  splitWith: z.array(entityId).max(20),
});
export const expenseInput = expenseFields.extend({ operationId, baseRevision: revision, expenseId: entityId.optional() })
  .strict().refine(row => new Set(row.splitWith).size === row.splitWith.length);
export const expense = expenseFields.extend({
  id: entityId, ownerUid: entityId, createdAt: z.number().int(),
});
export const settlement = z.object({ from: entityId, to: entityId, currency: currencyCode, minorAmount: z.number().int().positive() });
export const expensesOverview = z.object({
  budget: budget.nullable(), actual: z.record(currencyCode, z.number().int().nonnegative()),
  sharedActual: z.record(currencyCode, z.number().int().nonnegative()).optional(),
  privateActual: z.record(currencyCode, z.number().int().nonnegative()).optional(),
  split: z.array(settlement),
  members: z.array(z.object({ uid: entityId, name: z.string() })),
  canManage: z.boolean(),
});
