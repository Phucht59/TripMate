import {z} from 'zod';
import {entityId,operationId} from './schemas.ts';
const revision=z.number().int().nonnegative();
export const supportAction=z.discriminatedUnion('action',[
  z.object({action:z.literal('limit'),hours:z.number().int().min(1).max(24),revision,
    category:z.enum(['spam','abuse'])}).strict(),
  z.object({action:z.literal('restore'),revision}).strict(),
  z.object({action:z.literal('keep'),revision}).strict(),
]);
export const supportInput=z.object({operationId}).strict();
export const supportSummary=z.object({
  active:z.boolean(),until:z.number().optional(),category:z.enum(['spam','abuse']).optional(),
  notices:z.array(z.object({id:entityId,at:z.number(),action:z.enum(['limit','restore','keep'])})),
  pending:entityId.optional(),
});
export const supportDetail=supportSummary.extend({
  revision,enabled:z.boolean(),memberCode:entityId,proposal:supportAction.optional(),
});
export type SupportSummary=z.infer<typeof supportSummary>;
export type SupportAction=z.infer<typeof supportAction>;
