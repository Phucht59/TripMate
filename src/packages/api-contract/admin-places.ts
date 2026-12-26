import {z} from 'zod';
import {entityId,operationId} from './schemas.ts';

const coordinates=z.tuple([z.number().min(-85).max(85),z.number().min(-180).max(180)]);
const text=z.string().trim().min(2).max(100).refine(value=>!/[<>@]|https?:/i.test(value));
export const pinKind=z.enum(['attraction','entrance','pier']);
export const factSource=z.object({reference:entityId,checkedAt:z.iso.date()}).strict();
export const placeFact=z.discriminatedUnion('field',[
  z.object({field:z.literal('pin'),kind:pinKind,coordinates,label:text}).strict(),
  z.object({field:z.literal('name'),value:text}).strict(),
  z.object({field:z.literal('hours'),value:text}).strict(),
  z.object({field:z.literal('admission'),value:text}).strict(),
  z.object({field:z.literal('merge'),into:entityId}).strict(),
  z.object({field:z.literal('undo'),revision:z.number().int().positive()}).strict(),
]);
export const placeChange=z.object({
  expectedRevision:z.number().int().nonnegative(),fact:placeFact,source:factSource,
}).strict();
export type PlaceChange=z.infer<typeof placeChange>;
export const visitorPin=z.object({kind:pinKind,label:text,coordinates,checkedAt:z.iso.date()});
export const pinIssue=z.enum(['missing','incorrect','duplicate','outdated']);
export const placeCaseInput=z.object({operationId,id:entityId,issue:pinIssue,
  reason:z.string().trim().min(8).max(200).refine(s=>!/[\r\n@]|https?:|\d{7,}/i.test(s))}).strict();
export const placeStatus=z.object({
  id:entityId,name:z.string(),destination:z.string(),region:z.string(),coordinates:coordinates.nullable(),
  hours:z.string().nullable(),admission:z.string().nullable(),entrance:visitorPin.optional(),
  revision:z.number().int().nonnegative(),canonical:entityId.optional(),issues:z.array(pinIssue),
  facts:z.array(z.object({field:z.string(),source:z.string().nullable(),checkedAt:z.string().nullable()})),
});
export const placeImpact=z.object({
  before:placeStatus,after:placeStatus,change:placeChange,saves:z.number().int(),plans:z.number().int(),
  affected:z.array(entityId).min(1),issue:pinIssue.optional(),
});
export const placeDesk=z.object({items:z.array(placeStatus),next:entityId.nullable()});
export const placeFilters=z.object({search:z.string().trim().max(80).optional(),issue:pinIssue.optional(),after:entityId.optional()});
export type PlaceStatus=z.infer<typeof placeStatus>;
export type PlaceImpact=z.infer<typeof placeImpact>;
