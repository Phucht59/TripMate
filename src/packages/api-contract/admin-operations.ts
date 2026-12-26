import {z} from 'zod';
const count=z.number().int().nonnegative();
export const component=z.enum(['preferences','discovery','community','trips','today','guides','account','inbox','other']);
export const incidentProof=z.object({
  code:z.enum(['TM-034','TM-076']),component,team:z.enum(['frontend','platform']),
  trigger:z.enum(['refresh','restore']),revision:z.string().regex(/^[0-9a-f]{8,40}$/),
  checks:count,before:count,after:count,retries:count,passed:z.boolean(),source:z.literal('qa'),
}).strict();
export type IncidentProof=z.infer<typeof incidentProof>;
export const opsSample=z.object({
  component,requests:count,errors:count,rejected:count,totalMs:count,peakMs:count,
}).strict();
export type OpsSample=z.infer<typeof opsSample>;
export const operationsView=z.object({
  release:z.string(),from:count,asOf:count,samples:z.array(opsSample),
  jobs:z.object({pending:count,processing:count,failed:count,retries:count,sampled:z.boolean()}),
  incidents:z.array(z.object({id:z.string(),state:z.string(),priority:z.string(),dueAt:count,
    assignee:z.string().nullable(),proof:incidentProof})),more:z.boolean(),
});
export type OperationsView=z.infer<typeof operationsView>;
