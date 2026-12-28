import type {memory} from '@tripmate/api-contract/journey';
import type {z} from 'zod';
import type {PostDraft} from '@/state/workspace';

type CheckIn=Pick<z.infer<typeof memory>,'id'|'tripId'|'stopId'|'placeId'|'title'|'visitedAt'>;

// Never use another member's check-ins, a calendar date alone, or a visit the
// user has undone. Keep private coordinates, photos and notes out of the draft.
export function todaySummary(entries:readonly CheckIn[],visited:ReadonlySet<string>,tripId:string,date:string,zone:string,en:boolean){
  const formatter=new Intl.DateTimeFormat('sv-SE',{timeZone:zone});
  const stops=entries.filter(item=>item.tripId===tripId && visited.has(item.stopId) && formatter.format(item.visitedAt)===date)
    .sort((a,b)=>a.visitedAt-b.visitedAt);
  const unique=[...new Map(stops.map(item=>[item.stopId,item])).values()];
  const title=(en?'Travel diary · ':'Nhật ký · ')+date.split('-').reverse().join('/');
  let body=title+'\n\n';
  for(const [i,entry] of unique.entries()){
    const step=(i?' → ':'')+entry.title;
    if(body.length+step.length>3975){body+=' …';break}
    body+=step;
  }
  return {stops:unique,body:unique.length?body:''};
}

export function occupiedDraft(value?:PostDraft){
  return !!value && !!(value.body||value.purpose||value.location||value.tripId||value.files.length||value.placeIds.length||
    value.sequence||value.costDraft||value.experience||value.photoKey||value.baseKey||value.operationId||value.sharedVisit||
    value.albumTripId||value.groupId||value.kind!=='status');
}
