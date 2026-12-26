import {z} from 'zod';
import {entityId,operationId} from './schemas.ts';
const count=z.number().int().nonnegative();
export const rankingSettings=z.object({
  pageSize:z.number().int().min(1).max(20),diversity:z.number().min(0).max(.5),
}).strict();
const trial=rankingSettings.extend({action:z.literal('trial'),percent:z.number().int().min(1).max(25)}).strict();
const rollback=z.object({action:z.literal('rollback')}).strict();
export const rankingRequest=z.object({
  revision:count,scenario:z.enum(['new','sea','mountain','cafe','indoor','off']),
  change:z.discriminatedUnion('action',[trial,rollback]),
}).strict();
export type RankingRequest=z.infer<typeof rankingRequest>;
export const rankingIntent=rankingRequest.extend({
  reason:z.string().trim().min(8).max(200).refine(v=>!/[\r\n@]|https?:|\d{7,}/i.test(v)),operationId,
}).strict();
export const rankingVersion=rankingSettings.extend({revision:count,percent:count});
export const rankingIndex=z.object({
  current:rankingVersion,previous:rankingVersion.optional(),
  history:z.array(rankingVersion.extend({at:count,caseId:entityId})),
});
export type RankingIndex=z.infer<typeof rankingIndex>;
const stats=z.object({
  cards:count,posts:count,guides:count,places:count,candidates:count,types:count,modelCalls:z.literal(0),
  readLimit:count,duplicates:count,outsidePage:count,other:count,
});
export const rankingComparison=z.object({
  before:rankingVersion,after:rankingVersion,actual:stats,proposed:stats,scenario:rankingRequest.shape.scenario,
  action:z.enum(['trial','rollback']),restoreRevision:count,
});
export type RankingComparison=z.infer<typeof rankingComparison>;
export const rankingReview=rankingComparison.extend({reason:z.string()});
export const rankingReceipt=z.object({id:entityId});
