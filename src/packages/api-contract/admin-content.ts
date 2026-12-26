import {z} from 'zod';
import {entityId,operationId} from './schemas.ts';
import {guideDay} from './social.ts';

const revision=z.number().int().nonnegative();
const note=z.string().trim().min(8).max(200).refine(s=>!/[\r\n@]|https?:|\d{7,}/i.test(s));
const media=z.object({placeId:entityId,alt:z.string().trim().max(180),license:z.string().trim().max(90),
  expiresAt:z.iso.date(),illustration:z.boolean()}).strict();
export const editorialGuide=z.object({
  code:entityId,title:z.string().trim().min(1).max(120),destination:z.string().trim().min(1).max(100),
  summary:z.string().trim().max(1200),tips:z.string().trim().max(1200),
  itinerary:z.array(guideDay.extend({placeIds:z.array(entityId).min(1).max(12)}).strict()).min(1).max(14),
  rights:z.boolean(),source:entityId,cover:media,
}).strict();
export type EditorialGuide=z.infer<typeof editorialGuide>;
export const contentAssessment=z.object({
  guide:editorialGuide,criteria:z.array(z.object({name:z.string(),met:z.boolean()})),distinct:revision,
  rights:z.boolean(),ready:z.boolean(),version:revision,guideId:entityId,
  state:z.enum(['draft','pending','published','withdrawn']),photo:z.string(),attribution:z.string(),license:z.string(),
  linked:z.string().optional(),
});
export type ContentAssessment=z.infer<typeof contentAssessment>;
export const contentPreview=z.object({lines:z.array(z.string().max(6000)).min(1).max(20)});
export const importCommand=contentPreview.extend({operationId,reason:note});
export const batchSummary=z.object({
  rows:z.array(z.object({line:revision,code:entityId.optional(),errors:z.array(z.string()),ready:z.boolean()})),
  fingerprint:z.string(),saved:revision,repeated:z.boolean(),
});
export const contentCommand=z.object({
  operationId,expectedVersion:revision,reason:note,action:z.enum(['save','review','withdraw']),guide:editorialGuide.optional(),
}).strict();
export const contentReply=z.object({version:revision,linked:z.string().optional()});
export const contentPage=z.object({items:z.array(contentAssessment),next:entityId.nullable()});
export const contentDetail=contentAssessment.extend({
  live:z.boolean(),intent:z.enum(["review","withdraw"]).optional(),
  history:z.array(z.object({version:revision,at:z.number(),action:z.string(),title:z.string()})),
});
export const sourceCounts=z.object({total:revision,rights:revision,summary:revision,itinerary:revision,
  distinct:revision,tips:revision,approved:revision,indexed:revision,illustrations:revision,areas:revision});
export const qualitySnapshot=z.object({
  scope:z.string(),counts:sourceCounts,asOf:z.number(),sampled:z.boolean(),batchSize:revision,
  cases:z.array(z.object({code:entityId,title:z.string(),reason:z.string(),state:contentAssessment.shape.state})),
});
