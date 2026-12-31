// Unsent private input lives only in this tab. It has no command ID,
// revision, recipient or API access. Reopening requires a fresh trip read.
import type {z} from 'zod';
import type {expense} from '@tripmate/api-contract/journey';
import {useSession} from '@/lib/session';
export type ExpenseInputSource={
  phrase:string; quantity?:'total'|'unit'; manualAmount:boolean; manualCategory:boolean;
}
type Draft={entry?:ExpenseInputSource;amount:string;note:string;category:z.infer<typeof expense>['category'];currency:string};
const lifetime=30*60*1000;
const pending=new Map<string,{draft:Draft;generation:number;expires:number;timer:number}>();
export function dropPrivateDraft(tripId:string){
  const current=pending.get(tripId);
  if(current)window.clearTimeout(current.timer);
  pending.delete(tripId);
}
useSession.subscribe((state,prior)=>{
  if(state.generation!==prior.generation || state.user?.uid!==prior.user?.uid)
    for(const id of pending.keys())dropPrivateDraft(id);
});
export function rememberPrivateDraft(tripId:string,generation:number,draft:Draft){
  const active=useSession.getState();
  if(!active.user || active.generation!==generation)return;
  dropPrivateDraft(tripId);
  if(!draft.amount && !draft.note.trim() && !draft.entry?.phrase.trim())return;
  if(pending.size>=6)dropPrivateDraft(pending.keys().next().value!);
  pending.set(tripId,{generation,draft,expires:Date.now()+lifetime,
    timer:window.setTimeout(()=>dropPrivateDraft(tripId),lifetime)});
}
export function readPrivateDraft(tripId:string,generation:number){
  const row=pending.get(tripId);
  return row?.generation===generation && row.expires>Date.now()?row.draft:undefined;
}
