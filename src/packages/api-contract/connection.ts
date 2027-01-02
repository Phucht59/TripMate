import { z } from 'zod';
import { entityId, grantVersion, operationId } from './schemas.ts';
import { author, handle, meetingPoint } from './social.ts';

export const invitationPrefs=z.object({muted:z.boolean(),version:entityId});
export const placeOffer=z.object({
  id:entityId,threadId:entityId,person:author,placeId:entityId,createdAt:z.number().int(),
});
export const offerContact=z.object({
  threadId:entityId,person:author,version:entityId,
  optedIn:z.boolean(),common:z.boolean(),
});
export const offerChange=z.discriminatedUnion('action',[
  z.object({action:z.literal('mute'),operationId,expected:entityId,muted:z.boolean()}).strict(),
  z.object({action:z.literal('interest'),operationId,threadId:entityId,placeId:entityId,enabled:z.boolean(),expected:entityId}).strict(),
  z.object({action:z.literal('send'),operationId,threadId:entityId,placeId:entityId,expected:entityId}).strict(),
  z.object({action:z.literal('decline'),operationId,id:entityId}).strict(),
  z.object({action:z.literal('accept'),operationId,id:entityId}).strict(),
  z.object({action:z.literal('block'),operationId,id:entityId}).strict(),
  z.object({action:z.literal('report'),operationId,id:entityId,reason:z.string().trim().min(10).max(500)}).strict(),
]);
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
export const tripMember = z.object({ managesFund:z.literal(true).optional(), chatVersion: grantVersion.nullable().optional(), grantVersion: grantVersion.optional(), uid: entityId, name: z.string(), handle: handle.optional(), role: z.enum(['OWNER', 'EDITOR', 'COMPANION', 'VIEWER']) });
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
export const pinRevision = z.number().int().nonnegative();
export const conversationPin = z.object({ pinned: z.boolean(), revision: pinRevision }).strict();
const chatState = z.object({
  unreadPreview:z.object({at:z.number().int().nonnegative(),place:z.string().optional()}).optional(),
  pinned: z.literal(true).optional(),
  requestState: z.enum(['waiting', 'declined']).optional(),
  unreadNotice: z.object({ id: entityId, version: noticeVersion }).optional(), id: entityId, pending: z.boolean(), canAccept: z.boolean() });
export const chatThread = z.discriminatedUnion('kind', [
  chatState.extend({ kind: z.literal('direct'), participant: author }),
  chatState.extend({ kind: z.literal('trip'), grantVersion: grantVersion.optional(), title: z.string(), members: z.array(author), canManage: z.boolean(), hasPosts: z.boolean().optional(), tripId: entityId.optional() }),
]);
export const notification = z.object({
  version: noticeVersion.optional(),
  id: entityId, type: z.enum(['invite', 'guide', 'message', 'mention', 'schedule', 'comment']), read: z.boolean(), createdAt: z.number().int(),
  label: z.string(), href: z.string().nullable(), taskId:entityId.optional(),
  invitation:z.object({role:assignableRole,expiresAt:z.number().int(),sender:z.string().optional()}).optional(),
  schedule:z.object({tripId:entityId,title:z.string(),zone:z.string(),date:z.iso.date().optional(),time:z.string().optional()}).optional(),
});
export const storyInput = z.object({
  operationId, photoId: entityId, caption: z.string().trim().max(200), archive: z.boolean().optional(),
}).strict();
export const storyPortraitRepresentation = 'image/webp;variant=story-portrait';
export const story = z.object({
  id: entityId, author, caption: z.string(), expiresAt: z.number().int(),
});
export const storyHighlight = z.object({ title:z.string().trim().min(1).max(32).nullable() }).strict();
export const highlightSet=z.object({
  title:storyHighlight.shape.title.unwrap(),
  items:z.array(z.object({id:entityId,previous:storyHighlight.shape.title,remove:z.boolean().optional()}).strict()).min(1).max(48),
  cover:entityId.optional(),
}).strict().refine(data=>new Set(data.items.map(item=>item.id)).size===data.items.length &&
  (!data.cover || data.items.some(item=>item.id===data.cover && !item.remove)));
export const profileMoment = story.extend({ highlightOrder:z.number().int().optional(), highlightCover:z.boolean().optional(), createdAt:z.number().int(), highlight:storyHighlight.shape.title });
export const storyReply = z.object({ messageId: entityId, operationId, text: z.string().trim().min(1).max(4000) }).strict();
export const capabilities = z.object({ profileMap:z.boolean().optional(), inboxPins:z.boolean().optional(), stories: z.boolean(), media: z.boolean(), publicBrowsing: z.boolean() });
