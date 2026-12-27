import {z} from 'zod';
import {entityId,operationId} from './schemas.ts';

export const cardSource=z.object({kind:z.enum(['post','visit']),id:entityId});
const position={
  x:z.number().min(0).max(1), y:z.number().min(0).max(1),
  rotation:z.number().min(-180).max(180), scale:z.number().min(.3).max(3),
};
const cardLayer=z.discriminatedUnion('kind',[
  z.object({...position,kind:z.literal('text'),text:z.string().trim().min(1).max(140),
    color:z.string().regex(/^#[0-9a-fA-F]{6}$/), font:z.enum(['pen','book','bold']),label:z.boolean()}).strict(),
  z.object({...position,kind:z.literal('photo'),frame:z.enum(['instant','tape','bare']),
    // Each bounded, flattened photo is part of this design. Never accept an external URL.
    image:z.string().max(150000).regex(/^data:image\/(?:webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/)}).strict(),
  z.object({...position,kind:z.literal('stamp'),mark:z.enum(['post','pin','heart','plane','date','star'])}).strict(),
]);
export const cardDesign=z.object({
  version:z.literal(1),tone:z.number().int().min(0).max(4), variation:z.number().int().min(0).max(9999),
  layout:z.enum(['print','bleed','paper']), layers:z.array(cardLayer).max(14),
}).strict().refine(v=>v.layers.filter(layer=>layer.kind==='photo').length<=3);
export const postcardView=z.object({
  revision:entityId,editable:z.boolean(),placeId:entityId,shared:z.boolean(),design:cardDesign.nullable(),
});
export const postcardWrite=z.object({
  operationId,expected:entityId,placeId:entityId,shared:z.boolean(),design:cardDesign.nullable(),
}).strict().refine(v=>!!v.design || !v.shared);
export type CardDesign=z.infer<typeof cardDesign>;
export type CardLayer=z.infer<typeof cardLayer>;
export type PostcardView=z.infer<typeof postcardView>;
