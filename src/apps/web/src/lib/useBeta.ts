import {useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import {create} from 'zustand';
import type {BetaState} from '@tripmate/api-contract/social';
import {api,TripMateError} from './api';
import {useSession} from './session';
import {observeSaveChanges} from './useSharedAction';
import {betaWindow,usedModule} from './betaEvents';

type Snapshot={generation:number;data?:BetaState;error?:Error};
type Module=BetaState['used'][number];
export const betaEndpoint='/v1/account/beta';
export const useBeta=create<Snapshot>(()=>({generation:-1}));
export function adoptBeta(generation:number,data:BetaState){
  if(generation===useSession.getState().generation)useBeta.setState({generation,data},true);
}
export async function reloadBeta(){
  const generation=useSession.getState().generation;
  const snapshot=useBeta.getState();
  try{
    const data=await api<BetaState>(betaEndpoint,{generation,priority:'low'});
    if(snapshot===useBeta.getState())adoptBeta(generation,data);
  }catch(error){
    if(snapshot===useBeta.getState() && useSession.getState().generation===generation)
      useBeta.setState({generation,error:error as Error},true);
  }
}
function section(path:string):Module|undefined{
  const [,root,,part]=path.split('/');
  if(root==='trips' && part==='planner')return 'planner';
  if(root==='trips' && part==='expenses')return 'expenses';
  const areas:Record<string,Module>={community:'community',explore:'explore',search:'explore',places:'place',guides:'guides',
    trips:'trips',today:'today',saved:'saved',inbox:'inbox',notifications:'notifications',profile:'profile',u:'profile',settings:'settings'};
  return areas[root];
}

export function useBetaActivity(active:boolean){
  const generation=useSession(s=>s.generation);
  const path=useLocation().pathname;
  const data=useBeta(s=>s.generation===generation?s.data:undefined);
  const version=data?.joined?data.version:undefined;
  useEffect(()=>{
    useBeta.setState({generation},true);
    if(!active)return;
    let checked=Date.now();
    const timer=setTimeout(()=>void reloadBeta(),900);
    const refresh=()=>{
      if(!document.hidden && Date.now()-checked>60_000){
        checked=Date.now();
        void reloadBeta();
      }
    };
    document.addEventListener('visibilitychange',refresh);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',refresh)};
  },[active,generation]);
  useEffect(()=>{
    if(!active || !version)return;
    const pending=new Set<string>();
    let stopped=false;
    const windowState=betaWindow((module,step)=>{
      const state=useBeta.getState().data;
      if(stopped || document.hidden || !state?.joined || state.version!==version || !state.expires || state.expires<=Date.now())return;
      const day=Math.floor((Date.now()-state.joined)/86400000);
      if(state.days.includes(day) && state.used.includes(module) && (!step || state.steps.includes(step)))return;
      const key=module+'-'+(step??day);
      if(pending.has(key))return;
      pending.add(key);
      void api<BetaState>(betaEndpoint,{method:'POST',generation,priority:'low',body:{action:'visit',version,module,step}})
        .then(next=>{
          const current=useBeta.getState().data;
          if(stopped || current?.version!==version)return;
          adoptBeta(generation,{...current,days:[...new Set([...current.days,...next.days])],
            used:[...new Set([...current.used,...next.used])],steps:[...new Set([...current.steps,...next.steps])]});
        }).catch(e=>{if(!stopped && e instanceof TripMateError && e.status===409)void reloadBeta()})
        .finally(()=>pending.delete(key));
    });
    const off=observeSaveChanges(change=>{
      if(change.generation===generation && change.status==='saved' && change.path.startsWith('/v1/saved/place/'))
        windowState.save(change.path.split('/').at(-1)!);
    });
    return ()=>{stopped=true;off();windowState.close()};
  },[active,generation,version]);
  useEffect(()=>{
    const module=section(path);
    if(!version || !active || !module)return;
    let timer:number;
    const schedule=()=>{
      clearTimeout(timer);
      if(!document.hidden)timer=window.setTimeout(()=>usedModule(module),1600);
    };
    schedule();
    document.addEventListener('visibilitychange',schedule);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',schedule)};
  },[active,path,version]);
}
