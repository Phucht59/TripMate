import {useEffect,useEffectEvent,useRef,useState} from 'react';
import {api,TripMateError,type useResource} from '@/lib/api';
import {watchDecisions} from '@/lib/chatSignal';
import {useSession} from '@/lib/session';
import type {TripResult} from './journey';

type Request={scope:string;revision:number};
type Current=ReturnType<typeof useResource<TripResult>>;

// Each visible planner listens to the existing trip header and its grant.
// Only revision numbers wake up the authorized HTTP reader. No Firestore
// projection, unsaved text or decision payload is copied into the workspace.
export function usePlannerRevision(enabled:boolean,current:Current,recheck:()=>void){
  const actor=useSession(state=>state.user?.uid);
  const generation=useSession(state=>state.generation);
  const id=current.data?.trip.id;
  const role=current.data?.role;
  const revision=current.data?.trip.revision??0;
  const scope=enabled && actor && id && role && role!=='VIEWER'
    ?JSON.stringify([generation,actor,id,role]):undefined;
  const [target,setTarget]=useState<Request>();
  const [failure,setFailure]=useState<Request>();
  const [disconnected,setDisconnected]=useState<string>();
  const [attempt,retry]=useState(0);
  const latest=useRef<Request|undefined>(undefined);
  const invalid=useEffectEvent(recheck);
  const fresh=useEffectEvent(()=>current);
  useEffect(()=>{
    if(!scope || !id || !role || !actor)return;
    let disposed=false;
    let stop:(()=>void)|undefined;
    let failed=false;
    const deny=()=>{
      if(disposed || failed)return;
      failed=true;
      stop?.();
      stop=undefined;
      setDisconnected(scope);
      // A lost grant must immediately go through the normal suspension
      // path. Never treat listener failure as a positive authorization.
      invalid();
    };
    const changed=(next:number)=>{
      if(disposed || failed || document.hidden || !navigator.onLine)return;
      if(!Number.isSafeInteger(next) || next<1)return deny();
      setDisconnected(value=>value===scope?undefined:value);
      if(next<=(fresh().data?.trip.revision??0))return;
      const prior=latest.current;
      if(prior?.scope===scope && next<=prior.revision)return;
      const request={scope,revision:next};
      latest.current=request;
      setTarget(request);
    };
    void watchDecisions(id,role,actor,changed,deny,true).then(unsubscribe=>{
      if(disposed || failed)unsubscribe();
      else stop=unsubscribe;
    },deny);
    return ()=>{disposed=true;stop?.();latest.current=undefined;};
  },[scope,id,role,actor,attempt]);

  const pending=!!scope && target?.scope===scope && target.revision>revision;
  const failed=pending && target===failure;
  const refreshing=current.refreshing;
  const data=current.data;
  useEffect(()=>{
    if(!pending || !target || failed || refreshing || !id || !data)return;
    const controller=new AbortController();
    const {signal}=controller;
    // Give the ordinary refresh after our own save a chance to settle.
    // Cancel superseded requests instead of repainting older projections.
    const timer=window.setTimeout(async()=>{
      if(signal.aborted || document.hidden || !navigator.onLine)return;
      try{
        const next=await api<TripResult>('/v1/trips/'+id,{signal,generation});
        if(signal.aborted || document.hidden || !navigator.onLine)return;
        const view=fresh();
        if(view.refreshing || view.data!==data)return;
        if(next.trip.id!==id || next.role!==role || next.trip.state!==data.trip.state ||
          next.grantVersion!==data.grantVersion)return invalid();
        if(latest.current?.scope===target.scope && latest.current.revision>target.revision)return;
        if(!Number.isSafeInteger(next.trip.revision) || next.trip.revision<target.revision){
          setFailure(target);
          return;
        }
        view.adopt(next);
      }catch(error){
        if(signal.aborted)return;
        if(error instanceof TripMateError && [401,403,404,410].includes(error.status))invalid();
        else setFailure(target);
      }
    },180);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[pending,target,failed,refreshing,id,generation,role,data]);

  return {
    pending,failed,watchError:!!scope && disconnected===scope,
    retry:()=>{
      if(failed)setFailure(undefined);
      if(scope && disconnected===scope)retry(n=>n+1);
    },
  };
}
