import { z } from 'zod';
import { entityId, grantVersion, operationId } from './schemas.ts';
import { author, handle, meetingPoint } from './social.ts';

export const assignableRole = z.enum(['EDITOR', 'COMPANION', 'VIEWER']);
const invitationNote = z.string().trim().max(160).optional();
export const inviteInput = z.object({ operationId, handle, role: assignableRole, note: invitationNote }).strict();
export const pendingInvite = z.object({
  id: entityId, recipient: author, role: assignableRole, expiresAt: z.number().int(),
});
export const invite = z.object({
  id: entityId, tripId: entityId, tripTitle: z.string(), invitedBy: z.string(), role: assignableRole,
  destination: z.string().optional(), startDate: z.iso.date().nullish(), endDate: z.iso.date().nullish(),
  note: invitationNote, expiresAt: z.number().int(), state: z.enum(['pending', 'accepted']),
});
export const leaveMembership = z.object({ operationId, grantVersion }).strict();
export const tripMember = z.object({ grantVersion: grantVersion.optional(), uid: entityId, name: z.string(), handle: handle.optional(), role: z.enum(['OWNER', 'EDITOR', 'COMPANION', 'VIEWER']) });
export const messageHeadRepresentation = 'application/vnd.tripmate.message-head+json';
export const messageHead = z.object({ items: z.array(z.object({ id: entityId, createdAt: z.number().int() })).max(1) });
export const shortcutRepresentation = 'application/vnd.tripmate.inbox-preview+json';
export const inboxShortcut = z.object({ firstId: entityId.optional(), items: z.array(author).max(3) });
export const chatInput = z.union([z.object({ handle }).strict(), z.object({ tripId: entityId }).strict()]);
export const chatMemberChange = z.object({ grantVersion: grantVersion.optional(), enabled: z.boolean() }).strict();
export const attachment = z.object({ type: z.enum(['place', 'guide', 'trip', 'post']), id: entityId, version: z.number().int().positive().optional() }).strict();
export const attachmentResolution = z.discriminatedUnion('available', [
  z.object({ available: z.literal(false) }),
  attachment.extend({ available: z.literal(true), title: z.string(), href: z.string(), previewId: entityId.optional() }),
]);
export const messageInput = z.object({
  messageId: entityId, operationId, text: z.string().trim().max(4000), attachment: attachment.nullable(), placeName: meetingPoint.optional(),
}).strict().refine(item => item.attachment?.version === undefined || item.attachment.type === 'guide')
  .refine(item => Boolean(item.text || item.attachment || item.placeName) && !(item.placeName && item.attachment));
export const chatMessage = z.object({
  // Only the sender can match a delivered message to a pending local draft.
  clientMessageId: entityId.optional(),
  id: entityId, mine: z.boolean(), text: z.string(), createdAt: z.number().int(), attachment: attachmentResolution.nullable(), placeName: meetingPoint.optional(),
  sender: author.optional(),
});
export const noticeVersion = z.string().regex(/^\d{1,12}_\d{1,9}$/);
const chatState = z.object({
  requestState: z.enum(['waiting', 'declined']).optional(),
  unreadNotice: z.object({ id: entityId, version: noticeVersion }).optional(), id: entityId, pending: z.boolean(), canAccept: z.boolean() });
export const chatThread = z.discriminatedUnion('kind', [
  chatState.extend({ kind: z.literal('direct'), participant: author }),
  chatState.extend({ kind: z.literal('trip'), grantVersion: grantVersion.optional(), title: z.string(), members: z.array(author), canManage: z.boolean(), hasPosts: z.boolean().optional(), tripId: entityId.optional() }),
]);
export const notification = z.object({
  version: noticeVersion.optional(),
  id: entityId, type: z.enum(['invite', 'guide', 'message', 'mention', 'schedule', 'comment']), read: z.boolean(), createdAt: z.number().int(),
  label: z.string(), href: z.string().nullable(),
});
export const storyInput = z.object({
  operationId, photoId: entityId, caption: z.string().trim().max(200),
}).strict();
export const storyPortraitRepresentation = 'image/webp;variant=story-portrait';
export const story = z.object({
  id: entityId, author, caption: z.string(), expiresAt: z.number().int(),
});
export const storyReply = z.object({ messageId: entityId, operationId, text: z.string().trim().min(1).max(4000) }).strict();
export const capabilities = z.object({ stories: z.boolean(), media: z.boolean(), publicBrowsing: z.boolean() });
