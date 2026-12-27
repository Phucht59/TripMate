import {z} from 'zod';
import {entityId,operationId} from './schemas.ts';

export const cardSource=z.object({kind:z.enum(['post','visit','stamp']),id:entityId});
export const cardCheckIn=z.object({placeId:entityId,createdAt:z.number().int()});
export const cardAudience=z.enum(['private','friends','public']);
export const albumEntry=cardCheckIn.extend({id:entityId,postId:entityId.optional(),day:z.string().optional()});
export const memoryKind=z.enum(['post','story']);
// Authenticated media paths are projections, never accepted as artwork input.
export const cardMemory=z.object({
  source:memoryKind,id:entityId,text:z.string(),image:z.string().optional(),createdAt:z.number().int(),
});
const position={
  x:z.number().min(0).max(1), y:z.number().min(0).max(1),
  rotation:z.number().min(-180).max(180), scale:z.number().min(.3).max(3),
};
const framing={
  frame:z.enum(['instant','tape','bare','ink','round']),
  crop:z.object({zoom:z.number().min(1).max(4),x:z.number().min(-1).max(1),y:z.number().min(-1).max(1)}).strict().optional(),
};
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const stroke=z.array(z.number().int().min(0).max(1500)).min(2).max(4000).refine(line=>line.length%2===0);
const cardLayer=z.discriminatedUnion('kind',[
  z.object({...position,kind:z.literal('text'),text:z.string().trim().min(1).max(140),
    color,font:z.enum(['pen','book','bold','type','poster']),label:z.boolean(),
    align:z.enum(['left','center','right']).optional()}).strict(),
  z.object({...position,kind:z.literal('memory'),source:memoryKind,id:entityId,...framing}).strict(),
  z.object({...position,kind:z.literal('drawing'),color,thickness:z.number().min(1).max(32),
    lines:z.array(stroke).min(1).max(512)}).strict(),
  z.object({...position,kind:z.literal('photo'),...framing,
    // Each bounded, flattened photo is part of this design. Never accept an external URL.
    image:z.string().max(150000).regex(/^data:image\/(?:webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/)}).strict(),
  z.object({...position,kind:z.literal('stamp'),mark:z.enum(['post','pin','heart','plane','date','star'])}).strict(),
]);
export const cardDesign=z.object({
  version:z.literal(1),tone:z.number().int().min(0).max(4), variation:z.number().int().min(0).max(9999),
  ratio:z.number().int().min(65).max(190).optional(),
  layout:z.enum(['print','bleed','paper','travel','letter','plain']), layers:z.array(cardLayer).max(14),
}).strict().refine(v=>v.layers.filter(layer=>layer.kind==='photo').length<=3)
  .refine(v=>v.layers.reduce((n,l)=>l.kind==='drawing'?l.lines.reduce((m,line)=>m+line.length,n):n,0)<=4000);
const volume={
  audience:cardAudience.optional(),
  // inside remains the first sheet for two-sided designs created before books.
  pages:z.array(cardDesign).max(7).optional(),
};
export const postcardView=z.object({
  ...volume,revision:entityId,editable:z.boolean(),placeId:entityId,shared:z.boolean(),design:cardDesign.nullable(),
  inside:cardDesign.nullable().optional(),memories:z.array(cardMemory).optional(),createdAt:z.number().int().optional(),
});
export const postcardWrite=z.object({
  ...volume,operationId,expected:entityId,placeId:entityId,shared:z.boolean(),design:cardDesign.nullable(),
  inside:cardDesign.nullable().optional(),
}).strict().refine(v=>!!v.design || (!v.shared && !v.inside))
  .refine(v=>!v.pages?.length || !!v.inside)
  .refine(v=>v.audience===undefined || v.shared===(v.audience!=='private'))
  .refine(v=>v.audience!==undefined || !v.shared || ![v.design,v.inside,...v.pages??[]].some(face=>face?.layers.some(l=>l.kind==='memory')))
  .refine(v=>[v.design,v.inside,...v.pages??[]].reduce((sum,face)=>sum+(face?.layers.filter(l=>l.kind==='memory').length??0),0)<=28);
export type CardAudience=z.infer<typeof cardAudience>;
export type CardMemory=z.infer<typeof cardMemory>;
export type CardDesign=z.infer<typeof cardDesign>;
export type CardLayer=z.infer<typeof cardLayer>;
export type PostcardView=z.infer<typeof postcardView>;
