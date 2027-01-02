import {z} from 'zod';
import {entityId,maxTripDays} from '@tripmate/api-contract';
import {transfer,timezone} from '@tripmate/api-contract/journey';
import type {TripDraft} from './workspace';

const storage='tripmate.post-plan.v1';
const days=z.record(entityId,z.number().int().min(0).max(maxTripDays));
const fields=z.object({
  selection:z.array(entityId).max(30), choice:z.string().max(128), includeFirst:z.boolean(),
  asIdea:z.boolean().optional(),inviteAfter:z.boolean().optional(),roundAfter:z.boolean().optional(),
  privateReasons:z.record(entityId,z.string().max(1000)).optional(),
  title:z.string().max(120).optional(), destination:z.string().max(240).optional(),
  start:z.string().max(16),end:z.string().max(16),timezone,
  undated:z.boolean(),planning:z.boolean(),duration:z.number().int().positive().max(maxTripDays).optional(),
  moves:days,mergeDays:days,transfers:z.record(z.string(),transfer).optional(),
  savedClocks:z.record(z.string(),z.object({start:z.string(),minutes:z.number(),buffer:z.number()})).optional(),
});
const row=z.object({post:z.string(),version:z.string(),at:z.number(),draft:fields});
type Row=z.infer<typeof row>;
function read(actor:string):Row[]{
  try{
    const raw=JSON.parse(sessionStorage.getItem(storage)??'null');
    if(!actor||raw?.actor!==actor||!Array.isArray(raw.rows))return [];
    const now=Date.now();
    return raw.rows.slice(-24).flatMap((item:unknown)=>{
      const parsed=row.safeParse(item);
      return parsed.success && now>=parsed.data.at && now-parsed.data.at<86400000?[parsed.data]:[];
    });
  }catch{return []}
}
function write(actor:string,rows:Row[]){
  try{
    if(rows.length)sessionStorage.setItem(storage,JSON.stringify({actor,rows:rows.slice(-24)}));
    else sessionStorage.removeItem(storage);
    return true;
  }catch{try{sessionStorage.removeItem(storage)}catch{/* unavailable */} return false}
}
export function resetPlans(actor:string|null){
  if(!actor)write('',[]);
  else write(actor,read(actor));
}
export function forgetPlan(actor:string|null,post:string){
  if(actor)write(actor,read(actor).filter(r=>r.post!==post));
}
export function readPlan(actor:string|null,post:string,version:string,allowed:string[]):TripDraft|undefined{
  if(!actor)return;
  const draft=read(actor).find(r=>r.post===post && r.version===version)?.draft;
  if(!draft || new Set(draft.selection).size!==draft.selection.length ||
     draft.selection.some(id=>!allowed.includes(id)))return;
  return draft;
}
export function savePlan(actor:string,post:string,version:string,draft:TripDraft){
  const safe=fields.safeParse(draft);
  const others=read(actor).filter(r=>r.post!==post);
  if(!safe.success){write(actor,others);return false}
  return write(actor,[...others,{post,version,at:Date.now(),draft:safe.data}]);
}
