import {companionEnabled} from '../../lib/companion';
import {useCallback,useLayoutEffect,useRef,type SyntheticEvent} from 'react';

const kinds=['trip','expense','delay'] as const;
type Kind=typeof kinds[number];
type State='unfinished'|'abandoned'|'cancelled'|'pending'|'completed'|'undone';
export type IntentAttempt={
  confirmed:()=>void;
  failed:()=>void;
  /** The reply was lost. An acknowledgement or an explicit retry may follow. */
  waiting:()=>void;
};
export type IntentTask={
  readonly intentId:string|null;
  attempt:()=>IntentAttempt;
  abandon:()=>void;
  resume:()=>void;
  cancel:()=>void;
  undo:()=>void;
  reenter:()=>void;
  repair:()=>void;
};

const ignore=()=>{};
const inert:IntentAttempt=Object.freeze({confirmed:ignore,failed:ignore,waiting:ignore});
const disabled:IntentTask=Object.freeze({
  intentId:null,attempt:()=>inert,abandon:ignore,resume:ignore,cancel:ignore,
  undo:ignore,reenter:ignore,repair:ignore,
});
const empty=()=>({
  started:0,unfinished:0,abandoned:0,cancelled:0,pending:0,completed:0,undone:0,
  retried:0,recovered:0,reentered:0,repaired:0,lowEffort:0,
});
type Totals=ReturnType<typeof empty>;

// One document, QA only. Never index an intent by account, operation, place
// or form contents. The caller keeps the same handle until the task ends.
let enabled=companionEnabled && import.meta.env.MODE!=='production';
const buckets=new Map<Kind,Totals>();
// Same-object links survive a sheet remount. Weak keys never keep a draft
// alive and no property of a draft is accessed by the counter.
let links=new WeakMap<object,IntentTask>();
function start(kind:Kind):IntentTask{
  if(!enabled || !kinds.includes(kind) || !globalThis.crypto?.randomUUID)return disabled;
  const intentId=crypto.randomUUID();
  const counts=buckets.get(kind)??empty();
  buckets.set(kind,counts);
  counts.started++;
  counts.unfinished++;
  let state:State='unfinished';
  let current:IntentAttempt|undefined;
  let uncertain=false,retried=false,problem=false,reentered=false,repaired=false;
  function move(next:State){
    counts[state]--;
    counts[next]++;
    state=next;
  }
  function attempt():IntentAttempt{
    if(state==='pending' && !uncertain)return current!;
    if(state!=='unfinished' && state!=='pending')return inert;
    if(problem && !retried){retried=true;counts.retried++}
    uncertain=false;
    move('pending');
    // Old callbacks cannot resolve a newer retry, including a late rejection
    // after the server has already acknowledged the replacement attempt.
    const ack:IntentAttempt={
      waiting(){
        if(current!==ack)return;
        problem=true;
        uncertain=true;
      },
      failed(){
        if(current!==ack)return;
        current=undefined;
        problem=true;
        move('unfinished');
      },
      confirmed(){
        if(current!==ack)return;
        current=undefined;
        move('completed');
        if(problem)counts.recovered++;
        if(!reentered && !repaired)counts.lowEffort++;
      },
    };
    current=ack;
    return ack;
  }
  return {
    intentId,attempt,
    // Closing a sheet cannot cancel or discard an in-flight server write.
    abandon(){if(state==='unfinished')move('abandoned')},
    resume(){if(state==='abandoned')move('unfinished')},
    cancel(){if(state==='unfinished' || state==='abandoned')move('cancelled')},
    reenter(){
      if(state!=='unfinished' || reentered)return;
      reentered=true;
      counts.reentered++;
    },
    repair(){
      if(state!=='unfinished' || repaired)return;
      repaired=true;
      counts.repaired++;
    },
    undo(){
      if(state!=='completed')return;
      move('undone');
      if(problem)counts.recovered--;
      if(!reentered && !repaired)counts.lowEffort--;
    },
  };
}

function summary(kind?:Kind){
  const all=empty();
  for(const [name,bucket] of buckets){
    if(kind!==undefined && kind!==name)continue;
    for(const key of Object.keys(all) as (keyof Totals)[])all[key]+=bucket[key];
  }
  // All eligible starts remain in the denominator, including abandoned
  // actions. A retry alone does not imply that someone had to retype data.
  return {...all,lowEffortRate:all.started?all.lowEffort/all.started:null,
    cancellationRate:all.started?all.cancelled/all.started:null};
}

function reset(){
  buckets.clear();
  links=new WeakMap();
}
export const intentCounter={
  start,summary,reset,
  lookup:(draft?:object)=>draft?links.get(draft):undefined,
  optOut(){enabled=false;reset()},
};

export function useIntent(kind:Kind,prior?:object){
  const task=useRef(intentCounter.lookup(prior));
  const fields=useRef(new WeakMap<HTMLInputElement,'filled'|'cleared'>());
  useLayoutEffect(()=>{
    task.current?.resume();
    return ()=>task.current?.abandon();
  },[]);
  function begin(){
    if(!enabled)return;
    const live=task.current??=start(kind);
    live.resume();
    return live;
  }
  // A conservative reentry signal. An already valid required field lost
  // focus, became empty and was filled again. Never inspect input values.
  function blur({target}:SyntheticEvent<HTMLFormElement>){
    if(enabled && task.current && target instanceof HTMLInputElement && target.required && target.validity.valid)
      fields.current.set(target,'filled');
  }
  function change({target}:SyntheticEvent<HTMLFormElement>){
    const live=begin();
    if(!live || !(target instanceof HTMLInputElement) || !target.required)return;
    const last=fields.current.get(target);
    if(last==='filled' && target.validity.valueMissing)fields.current.set(target,'cleared');
    if(last==='cleared' && target.validity.valid)live.reenter();
  }
  const keep=useCallback((draft:object)=>{
    if(enabled && task.current)links.set(draft,task.current);
  },[]);
  return {task,begin,change,blur,keep,
    restore(draft:object){
      task.current=links.get(draft);
      task.current?.resume();
    },
  };
}

// Read-only per-document QA totals. No events, web storage or cross-tab bridge.
if(companionEnabled && import.meta.env.MODE==='device-review' && typeof window!=='undefined' &&
    window.location.origin==='https://127.0.0.1:4173'){
  Object.defineProperty(window,'__tripmateIntentTotals',{
    configurable:true,
    get:()=>({all:summary(),trip:summary('trip'),expense:summary('expense'),delay:summary('delay')}),
  });
}
