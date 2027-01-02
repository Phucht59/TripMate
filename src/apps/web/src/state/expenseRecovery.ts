import { z } from 'zod';
import { entityId } from '@tripmate/api-contract';
import { expenseInput } from '@tripmate/api-contract/journey';

const storageKey = 'tripmate.expenses.v1';
const lifetime = 24 * 60 * 60 * 1000;
const entry = z.object({ tripId: entityId, body: expenseInput, createdAt: z.number().int() }).strict();
export type PendingExpenses = Record<string, z.infer<typeof entry>>;

export function expenseKey(uid: string, trip: string, expense?: string, operation?: string) {
  return JSON.stringify([uid, trip, expense ?? null, expense ? null : operation]);
}

const keyFor=(actor:string, row:z.infer<typeof entry>)=>expenseKey(actor,row.tripId,row.body.expenseId,row.body.operationId);

// Only exchange exact requests with tabs of this account. No financial
// drafts in localStorage and no financial writes on receipt of a message.
export function shareExpenses(actor:string, read:()=>PendingExpenses, replace:(next:PendingExpenses)=>void) {
  if(typeof window==='undefined'||typeof BroadcastChannel==='undefined')return;
  let channel:BroadcastChannel;
  try{channel=new BroadcastChannel(storageKey+':'+actor)}catch{return}
  const resolved=new Set<string>();
  let receiving=false;
  const send=(message:unknown)=>channel.postMessage(message);
  const hello=()=>send({type:'hello'});
  const forget=(id:string)=>{
    resolved.add(id);
    if(resolved.size>256)resolved.delete(resolved.values().next().value!);
  };
  channel.onmessage=({data})=>{
    if(data?.type==='hello'){
      send({type:'sync',entries:Object.values(read()),removed:[...resolved]});
      return;
    }
    if(data?.type!=='sync'||!Array.isArray(data.entries)||!Array.isArray(data.removed))return;
    const next={...read()};
    let changed=false;
    for(const id of data.removed)if(typeof id==='string')forget(id);
    const refresh=new Set<string>();
    for(const [key,row] of Object.entries(next))if(resolved.has(row.body.operationId)){
      refresh.add(row.tripId);
      delete next[key];
      changed=true;
    }
    for(const raw of data.entries){
      const parsed=entry.safeParse(raw);
      if(!parsed.success)continue;
      const row=parsed.data;
      const age=Date.now()-row.createdAt;
      const key=keyFor(actor,row);
      if(age<0||age>=lifetime||resolved.has(row.body.operationId)||next[key])continue;
      next[key]=row;
      changed=true;
    }
    if(changed){
      receiving=true;
      try{replace(next)}finally{receiving=false}
      for(const tripId of refresh)window.dispatchEvent(new CustomEvent('tripmate-expense-resolved',{detail:tripId}));
    }
  };
  hello();
  const resume=(e:PageTransitionEvent)=>{if(e.persisted)hello()};
  window.addEventListener('pageshow',resume);
  return {
    publish(previous:PendingExpenses,next:PendingExpenses){
      if(receiving)return;
      const removed=Object.entries(previous).filter(([k,v])=>v!==next[k]&&v.body.operationId!==next[k]?.body.operationId).map(([,v])=>v.body.operationId);
      for(const id of removed)forget(id);
      const entries=Object.entries(next).filter(([k,v])=>v!==previous[k]).map(([,v])=>v);
      if(entries.length||removed.length)send({type:'sync',entries,removed});
    },
    close(){window.removeEventListener('pageshow',resume);channel.onmessage=null;channel.close()},
  };
}

// Preserve the exact request only for reconciliation. Restoring never triggers a write.
export function restoreExpenses(actor: string | null): PendingExpenses {
  const result: PendingExpenses = {};
  try {
    const data = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
    if (actor && data?.actor === actor && Array.isArray(data.entries)) {
      const now = Date.now();
      for (const raw of data.entries) {
        const parsed = entry.safeParse(raw);
        if (!parsed.success) continue;
        const { createdAt } = parsed.data;
        if (createdAt > now || now - createdAt >= lifetime) continue;
        result[keyFor(actor, parsed.data)] = parsed.data;
      }
    }
  } catch { /* Storage unavailable or corrupt. */ }
  storeExpenses(actor, result);
  return result;
}

export function storeExpenses(actor: string | null, pending: PendingExpenses) {
  try {
    const entries = Object.values(pending);
    if (actor && entries.length) sessionStorage.setItem(storageKey, JSON.stringify({ actor, entries }));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // Never leave an older snapshot behind when the current one cannot be stored.
    try { sessionStorage.removeItem(storageKey); } catch { /* In-memory recovery only. */ }
  }
}
