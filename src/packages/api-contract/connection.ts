import { z } from 'zod';
import { entityId, operationId } from './schemas.ts';
import { author, handle } from './social.ts';

export const assignableRole = z.enum(['EDITOR', 'COMPANION', 'VIEWER']);
export const inviteInput = z.object({ operationId, handle, role: assignableRole }).strict();
export const invite = z.object({
  id: entityId, tripId: entityId, tripTitle: z.string(), invitedBy: z.string(), role: assignableRole,
  expiresAt: z.number().int(), state: z.enum(['pending', 'accepted']),
});
export const tripMember = z.object({ uid: entityId, name: z.string(), role: z.enum(['OWNER', 'EDITOR', 'COMPANION', 'VIEWER']) });
export const chatInput = z.union([z.object({ handle }).strict(), z.object({ tripId: entityId }).strict()]);
export const chatMemberChange = z.object({ enabled: z.boolean() }).strict();
export const attachment = z.object({ type: z.enum(['place', 'guide', 'trip']), id: entityId }).strict();
export const attachmentResolution = z.discriminatedUnion('available', [
  z.object({ available: z.literal(false) }),
  attachment.extend({ available: z.literal(true), title: z.string(), href: z.string() }),
]);
export const messageInput = z.object({
  messageId: entityId, operationId, text: z.string().trim().max(4000), attachment: attachment.nullable(),
}).strict().refine(item => Boolean(item.text || item.attachment));
export const chatMessage = z.object({
  id: entityId, mine: z.boolean(), text: z.string(), createdAt: z.number().int(), attachment: attachmentResolution.nullable(),
  sender: author.optional(),
});
const chatState = z.object({ id: entityId, pending: z.boolean(), canAccept: z.boolean() });
export const chatThread = z.discriminatedUnion('kind', [
  chatState.extend({ kind: z.literal('direct'), participant: author }),
  chatState.extend({ kind: z.literal('trip'), title: z.string(), members: z.array(author), canManage: z.boolean(), hasPosts: z.boolean().optional(), tripId: entityId.optional() }),
]);
export const notification = z.object({
  id: entityId, type: z.enum(['invite', 'guide', 'message']), read: z.boolean(), createdAt: z.number().int(),
  label: z.string(), href: z.string().nullable(),
});
export const storyInput = z.object({
  operationId, photoId: entityId, caption: z.string().trim().max(200),
}).strict();
export const story = z.object({
  id: entityId, author, caption: z.string(), expiresAt: z.number().int(),
});
export const storyReply = z.object({ messageId: entityId, operationId, text: z.string().trim().min(1).max(4000) }).strict();
export const capabilities = z.object({ stories: z.boolean(), media: z.boolean(), publicBrowsing: z.boolean() });
