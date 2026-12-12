import { z } from 'zod';
import { entityId, operationId } from './schemas.ts';

export const travelTastes = [
  'Ẩm thực', 'Cà phê', 'Đi tự túc', 'Thiên nhiên', 'Văn hóa', 'Nghỉ dưỡng', 'Nhiếp ảnh', 'Đi bộ',
] as const;
const taste = z.enum(travelTastes);
export const handle = z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9_-]{1,28})[a-z0-9]$/);
export const profile = z.object({
  handle,
  displayName: z.string().trim().min(1).max(80),
  tastes: z.array(taste).max(5),
});
export const profileView = profile.extend({ following: z.boolean(), groupId: entityId.optional() });
export const onboarding = profile.strict().refine(({ tastes }) => (
  (tastes.length === 0 || tastes.length >= 3) && new Set(tastes).size === tastes.length
), { path: ['tastes'], message: 'Choose 3–5 distinct interests or skip.' });
export const account = z.object({ profile: profile.nullable(), email: z.string().nullable() });
export const searchText = (text: string) => text.toLocaleLowerCase('vi').normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim().replace(/\s+/g, ' ');

export const placeReviewInput = z.object({ stars: z.number().int().min(1).max(5), text: z.string().trim().min(1).max(1500) }).strict();
export const reportInput = z.object({
  operationId, type: z.enum(['post', 'profile', 'guide']), targetId: entityId,
  reason: z.string().trim().min(10).max(1000),
}).strict();
export const deletionState = z.object({ status: z.enum(['none', 'requested', 'processing', 'completed']) });
export const exportGroups = [
  'profile', 'posts', 'comments', 'reviews', 'saved', 'collections', 'guides', 'trips',
  'expenses', 'memories', 'following', 'blocks', 'messages',
] as const;
export const author = profile.pick({ handle: true, displayName: true });
export const placeReview = placeReviewInput.extend({ author, id: entityId, updatedAt: z.number().int() });
export const audience = z.enum(['public', 'members']);
export const postVisibility = z.enum(['public', 'followers', 'private']);
export const travelMonth = z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/);
export const guideCostRange = z.object({ currency: z.literal('VND'), min: z.number().int().nonnegative(), max: z.number().int().positive() });
export const postBody = z.object({
  operationId,
  kind: z.enum(['status', 'photo', 'trip']),
  body: z.string().trim().min(1).max(4000),
  visibility: postVisibility,
  placeIds: z.array(entityId).max(8),
  mediaIds: z.array(entityId).max(5),
  guideId: entityId.nullable(),
}).strict().refine(post => (
  new Set(post.placeIds).size === post.placeIds.length &&
  new Set(post.mediaIds).size === post.mediaIds.length &&
  (post.kind === 'photo' ? post.mediaIds.length > 0 : post.mediaIds.length === 0) &&
  (post.kind === 'trip' ? post.guideId !== null : post.guideId === null)
));
export const guideCard = z.object({
  id: entityId, title: z.string(), destination: z.string(), version: z.number().int().positive(),
  days: z.number().int().nonnegative(), placeCount: z.number().int().nonnegative(),
  cover: z.string().nullable(),
  travelMonth: travelMonth.optional(), costRange: guideCostRange.optional(),
});
export const post = z.object({
  id: entityId, groupId: entityId.optional(), author, canDelete: z.boolean(), kind: z.enum(['status', 'photo', 'trip']),
  body: z.string(), createdAt: z.number().int(), visibility: postVisibility,
  placeIds: z.array(entityId), mediaIds: z.array(entityId),
  trip: guideCard.nullable(),
});
export const commentBody = z.object({
  operationId, body: z.string().trim().min(1).max(1500), placeIds: z.array(entityId).max(4),
}).strict();
export const comment = z.object({
  id: entityId, author, body: z.string(), createdAt: z.number().int(), placeIds: z.array(entityId),
});
export const collectionId = entityId;
export const savedPlace = z.object({ kind: z.literal('place'), id: entityId, collectionId });
export const savedKind = z.enum(['place', 'guide', 'post']);
const savedEntry = z.object({ kind: savedKind, id: entityId, collectionId });
export const savedItem = z.discriminatedUnion('available', [
  savedEntry.extend({ available: z.literal(false) }),
  savedEntry.extend({ available: z.literal(true), title: z.string() }),
]);
export const savedCollection = z.object({ id: collectionId, title: z.string().trim().min(1).max(80) });
export const savedCollectionInput = z.object({ operationId, title: savedCollection.shape.title }).strict();
export const created = z.object({ id: entityId });
export const toggle = z.object({ enabled: z.boolean() }).strict();
export const pageOf = <S extends z.ZodType>(schema: S) => z.object({
  items: z.array(schema), nextCursor: entityId.nullable(),
});

export const guideDay = z.object({
  label: z.string().trim().min(1).max(80),
  placeIds: z.array(entityId).min(1).max(12),
}).strict();
// A trip owner can publish only the reviewed fields below. No dates, member IDs or notes.
export const publishedDay = guideDay.extend({
  placeIds: z.array(entityId).max(250),
  stops: z.array(z.object({ title: z.string().min(1).max(120), placeId: entityId.nullable(), time: z.iso.time({ precision: -1 }).nullable() }).strict()).max(250).optional(),
});
export const guideDescription = z.object({
  title: z.string().trim().min(1).max(120),
  destination: z.string().trim().min(1).max(100),
  summary: z.string().trim().max(1200),
  tips: z.string().trim().max(1200),
  itinerary: z.array(guideDay).min(1).max(14),
  visibility: audience,
  travelMonth: travelMonth.optional(),
});
export const guideInput = guideDescription.extend({ operationId, guideId: entityId.optional() }).strict();
export const publishedGuide = guideDescription.extend({ itinerary: z.array(publishedDay).min(1).max(365) });
export const guideDetail = publishedGuide.extend({
  id: entityId, version: z.number().int().positive(), author, cover: z.string().nullable(),
  criteria: z.array(z.object({ name: z.string(), met: z.boolean() })).length(4),
  tier: z.enum(['personal', 'explore']),
  costRange: guideCostRange.optional(),
});
export const guideCopy = z.object({
  operationId, guideId: entityId, version: z.number().int().positive(), startDate: z.iso.date().nullable(),
}).strict();
export const mediaIntent = z.object({
  scope: z.enum(['post', 'trip']),
  targetId: entityId,
  index: z.number().int().min(0).max(19),
  mime: z.literal('image/webp'),
  bytes: z.number().int().min(12).max(1024 * 1024),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();
export const mediaTicket = z.object({ id: entityId, uploadUrl: z.url().nullable(), expiresInSeconds: z.number().int() });
