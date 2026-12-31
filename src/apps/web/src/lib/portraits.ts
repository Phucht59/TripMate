import {useCallback,useSyncExternalStore} from 'react';
import {api} from './api';
import {useSession} from './session';

type Listener=()=>void;
type Entry={image?:string;updated?:number;loading?:number;listeners:Set<Listener>};
const visible=new Map<string,Entry>();
const pending=new Set<string>();
let timer:number|undefined;
let revision=0;

// A directory response can only fill the very next mount in this
// generation. A visibility change, block or sign-out cancels the offer.
export function offerPortraits(){
  const version=revision;
  const started=Date.now();
  return (batch?:{items:{handle:string;avatar:string|null}[]})=>{
    if(!batch || version!==revision || document.hidden || Date.now()-started>10_000)return;
    for(const {handle,avatar} of batch.items){
      const entry=visible.get(handle);
      if(entry && (entry.loading!==undefined || entry.listeners.size || (entry.updated??0)>started))continue;
      const next:Entry={listeners:new Set(),updated:started,image:avatar?'data:image/webp;base64,'+avatar:undefined};
      visible.set(handle,next);
      // Never retain a picture from a response which nobody opened.
      window.setTimeout(()=>{
        if(!next.listeners.size && visible.get(handle)===next)visible.delete(handle);
      },3000);
    }
  };
}

function queue(handle:string){
  if(document.hidden)return;
  pending.add(handle);
  timer??=window.setTimeout(flush,45);
}
function flush(){
  timer=undefined;
  const version=revision;
  const names=[...pending].filter(handle=>{
    const entry=visible.get(handle);
    return !document.hidden && entry?.listeners.size && entry.loading!==version;
  });
  pending.clear();
  while(names.length){
    const batch=names.splice(0,16);
    const refs=batch.map(handle=>visible.get(handle));
    // A row can unmount and remount while the same portrait request
    // is still in flight. A block or account change starts a new revision.
    for(const entry of refs)if(entry)entry.loading=version;
    void api<{items:{handle:string;avatar:string|null}[]}>('/v1/portraits?names='+batch.join(','),{priority:'low'})
      .then(({items})=>{
        if(revision!==version)return;
        batch.forEach((handle,i)=>{
          const entry=visible.get(handle);
          if(!entry || entry!==refs[i])return;
          const data=items.find(item=>item.handle===handle)?.avatar;
          entry.image=data?'data:image/webp;base64,'+data:undefined;
          entry.updated=Date.now();
          entry.listeners.forEach(notify=>notify());
        });
      }).catch(()=>{ /* Initials remain usable on slow or offline connections. */ })
      .finally(()=>{
        for(const entry of refs)if(entry?.loading===version)entry.loading=undefined;
      });
  }
}
export function refreshPortraits(){
  revision++;
  pending.clear();
  visible.forEach((entry,handle)=>{
    entry.image=undefined;
    entry.updated=undefined;
    entry.listeners.forEach(notify=>notify());
    if(entry.listeners.size)queue(handle);
    else visible.delete(handle);
  });
}
if(typeof window!=='undefined'){
  window.addEventListener('tripmate:following',event=>{
    if((event as CustomEvent).detail?.blockChanged)refreshPortraits();
  });
  document.addEventListener('visibilitychange',refreshPortraits);
  useSession.subscribe((next,prev)=>{if(next.generation!==prev.generation)refreshPortraits()});
}

export function usePortrait(handle:string){
  const subscribe=useCallback((notify:Listener)=>{
    if(!/^[a-z0-9][a-z0-9_-]{1,28}[a-z0-9]$/.test(handle))return ()=>{};
    const entry:Entry=visible.get(handle)??{listeners:new Set()};
    visible.set(handle,entry);
    if(!entry.listeners.size && (!entry.updated || Date.now()-entry.updated>60000))queue(handle);
    entry.listeners.add(notify);
    return ()=>{
      entry.listeners.delete(notify);
      if(!entry.listeners.size && visible.size>48)visible.delete(handle);
    };
  },[handle]);
  return useSyncExternalStore(subscribe,()=>visible.get(handle)?.image,()=>undefined);
}
