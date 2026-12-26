export * from './admin-insights.ts';
export * from './admin-operations.ts';
import {incidentProof} from './admin-operations.ts';
export * from './admin-support.ts';
import {supportAction,supportDetail} from './admin-support.ts';
export * from './admin-ranking.ts';
export * from './admin-content.ts';
export * from './admin-places.ts';
import {placeChange} from './admin-places.ts';
import {z} from 'zod';
import {entityId,operationId} from './schemas.ts';

export const staffRole=z.enum(['support','moderation','places','analysis','operations','review','access']);
export const staffRegion=z.enum(['VN','north','central','south']);
export const staffIdentity=z.object({
  id:entityId,roles:z.array(staffRole).min(1).max(7),regions:z.array(staffRegion).min(1).max(4),
  version:z.number().int().positive(),enabled:z.boolean(),
}).strict();
export type StaffIdentity=z.infer<typeof staffIdentity>;
export type StaffRole=z.infer<typeof staffRole>;
export const adminModule=z.enum(['AD-01','AD-02','AD-03','AD-04','AD-05','AD-06','AD-07','AD-08','AD-09','AD-10']);
export type AdminModule=z.infer<typeof adminModule>;
export const staffSession=z.discriminatedUnion('active',[
  z.object({active:z.literal(false),enroll:z.boolean()}),
  z.object({active:z.literal(true),staff:staffIdentity,expiresAt:z.number(),confirmUntil:z.number(),modules:z.array(adminModule)}),
]);
export type StaffSession=z.infer<typeof staffSession>;
export const passkeyRequest=z.object({kind:z.enum(['enroll','authenticate']),options:z.record(z.string(),z.unknown())});
export const passkeyReply=z.object({credential:z.record(z.string(),z.unknown())}).strict();

export const caseKind=z.enum(['user','report','appeal','pin','content','ranking','privacy','incident','cost','access']);
export const caseState=z.enum(['received','triaged','assigned','investigating','proposed','pending','returned',
  'approved','applying','remediation','applied','verified','closed']);
export const reason=z.string().trim().min(8).max(300).refine(text=>!/[\r\n]|https?:|@|\d{7,}/i.test(text));
export const caseId=z.string().regex(/^[A-Z]{2,4}-[A-Z0-9]{2,24}$/);
export const caseVersion=z.number().int().positive();
export const safetyDecision=z.object({
  outcome:z.enum(['hold','dismiss','restore','uphold']),
  hours:z.number().int().min(1).max(168).optional(),
}).strict().refine(d=>(d.outcome==='hold')===(d.hours!==undefined));
export const caseCommand=z.object({
  operationId,expectedVersion:caseVersion,reason,
  action:z.enum(['triage','assign','investigate','propose','submit','return','approve','apply','verify','close','reopen','restore']),
  support:supportAction.optional(),place:placeChange.optional(),decision:safetyDecision.optional(),assignee:entityId.optional(),evidence:z.array(entityId).max(10).optional(),
}).strict();
export type CaseCommand=z.infer<typeof caseCommand>;
export const caseRow=z.object({
  id:caseId,kind:caseKind,region:staffRegion,state:caseState,version:caseVersion,
  title:z.string().min(1).max(140),priority:z.enum(['P0','P1','P2']),updatedAt:z.number(),dueAt:z.number(),
  assignee:entityId.nullable(),
});
export type CaseRow=z.infer<typeof caseRow>;

export const caseFilters=z.object({
  kind:caseKind.optional(),state:caseState.optional(),priority:caseRow.shape.priority.optional(),
  region:staffRegion.optional(),mine:z.literal('1').optional(),search:caseId.optional(),
  from:z.iso.date().optional(),to:z.iso.date().optional(),sameOwner:caseId.optional(),
  period:z.enum(['all','open','overdue','today','unassigned','closed']).optional(),
  after:caseId.optional(),limit:z.coerce.number().int().min(1).max(50).default(20),
}).strict();
export const casePage=z.object({
  items:z.array(caseRow),next:caseId.nullable(),counts:z.object({
    all:z.number(),open:z.number(),overdue:z.number(),today:z.number(),unassigned:z.number(),closed:z.number(),
  }),asOf:z.number(),timezone:z.string(),
});
export const privacyRequest=z.object({
  purpose:z.enum(['export','deletion']),verification:z.enum(['session','email']),
  state:z.enum(['available','expired','requested','processing','completed','cancelled']),
  createdAt:z.number(),deadline:z.number(),
});
export const exportGrant=z.object({id:caseId,expiresAt:z.number()});
export const cancelDeletion=z.object({id:caseId,operationId}).strict();
export const caseDetail=caseRow.extend({
  proof:z.object({type:z.enum(['post','profile','guide','review']),revision:z.number(),mediaCount:z.number(),current:z.boolean(),
    excerpt:z.string().max(280).optional(),statement:z.string().max(280).optional(),
    postId:entityId.optional(),media:z.array(entityId).optional(),source:entityId.optional(),prior:caseId.optional()}).optional(),
  incident:incidentProof.optional(),support:supportDetail.optional(),privacy:privacyRequest.optional(),sourceCode:entityId.optional(),decision:safetyDecision.optional(),actions:z.array(caseCommand.shape.action),evidence:z.array(entityId),
  history:z.array(z.object({at:z.number(),action:z.string(),version:caseVersion})),
  revision:caseVersion.optional(),
});
export type CasePage=z.infer<typeof casePage>;
export type CaseDetail=z.infer<typeof caseDetail>;

export const staffChange=z.object({
  operationId,expectedVersion:caseVersion,reason,
  target:entityId,enabled:z.boolean(),roles:staffIdentity.shape.roles,regions:staffIdentity.shape.regions,
}).strict().refine(input=>new Set(input.roles).size===input.roles.length &&
  new Set(input.regions).size===input.regions.length &&
  (!input.regions.includes('VN') || input.regions.length===1) &&
  (!input.roles.includes('access') || input.regions.includes('VN')));
export const reviewAccess=z.object({before:staffIdentity,after:staffIdentity,reason});
export const staffList=z.object({items:z.array(staffIdentity),next:entityId.nullable()});
export const logSearch=z.object({
  case:caseId.optional(),actor:entityId.optional(),action:z.string().regex(/^[a-z-]{2,40}$/).optional(),
  from:z.number().int().nonnegative().optional(),until:z.number().int().nonnegative().optional(),
  cursor:entityId.optional(),
}).strict();
export const logEvent=z.object({
  correlationId:z.string(),actor:entityId,roles:z.array(staffRole),at:z.number().int(),action:z.string(),
  target:entityId,reason:z.string(),outcome:z.enum(['allowed','denied','conflict']),
  before:z.string().optional(),after:z.string().optional(),version:caseVersion.optional(),
});
export const logPage=z.object({items:z.array(logEvent),next:entityId.nullable()});

export const publicStatus=z.enum(['received','reviewing','limited','no-action','restored','appealed','upheld','expired']);
export const safetyReceipt=z.object({
  id:entityId,status:publicStatus,updatedAt:z.number(),audience:z.enum(['author','reporter']),
  type:z.enum(['post','guide','profile','review']),targetId:entityId.optional(),until:z.number().optional(),
});
export const safetyFeed=z.object({items:z.array(safetyReceipt),next:entityId.nullable()});
export const safetyAppeal=z.object({
  operationId,statement:z.string().trim().min(10).max(1000),source:entityId,
}).strict();
