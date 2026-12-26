import {z} from 'zod';
const count=z.number().int().nonnegative();
const measure=z.number().nonnegative();
export const groupFilter=z.enum(['no-trip','before','during','after']);
export const ageFilter=z.enum(['new','existing']);
export const traffic=z.enum(['scenario','qa']);
export const buildId=z.string().regex(/^[A-Za-z0-9._-]{1,32}$/);
export const resourceUnit=z.enum(['requests','queries','reads','writes','storageMB','egressKB','images',
  'uniqueImages','inferences','maps','notices','jobs','external','cacheHits','deferred']);
export type ResourceUnit=z.infer<typeof resourceUnit>;
export const insightFilter=z.object({
  from:z.iso.date().optional(),to:z.iso.date().optional(),version:buildId.optional(),stage:groupFilter.optional(),
  age:ageFilter.optional(),traffic:traffic.default('scenario'),currency:z.enum(['USD','VND']).default('VND'),
}).strict();
export const rateName=z.enum(['saved','scheduled','ideas','collaboration','openedToday','d1','d7','d30','secondTrip',
  'empty','singleAuthor','hidden','reported','errors','reversed']);
export const denominator=z.enum(['pages','impressions','images','useful']);
export const unitCost=z.object({unit:resourceUnit,quantity:measure,price:measure.nullable(),amount:measure.nullable(),
  basis:z.record(denominator,measure.nullable())});
export const insights=z.object({
  asOf:z.iso.date(),versions:z.array(buildId),filter:insightFilter,days:count,events:count,
  rates:z.array(z.object({name:rateName,numerator:count,denominator:count,ratio:measure.max(1).nullable()})),
  activity:z.record(denominator,count),unitCosts:z.array(unitCost),total:measure.nullable(),
  source:z.object({label:z.string(),region:z.string(),date:z.iso.date(),currency:insightFilter.shape.currency,
    fixedMonthly:measure.nullable()}),oldestCaseHours:measure.nullable(),pinMeanHours:measure.nullable(),
  scenarios:z.array(z.object({pages:count,images:count,unique:count.nullable(),inferences:count.nullable(),total:measure.nullable()})),
});
export type InsightFilter=z.infer<typeof insightFilter>;
export type Insights=z.infer<typeof insights>;
