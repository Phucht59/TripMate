import { useEffect, useEffectEvent } from 'react';
import { api } from './api';
import { useSession } from './session';

const listeners=new Set<()=>void>();
const localListeners=new Set<()=>void>();
let tabChannel:BroadcastChannel|undefined;
const channelName='tripmate.feed.visibility.v1';

export async function setFeedVisibility({id,operationId,previous}:{id:string;operationId:string;previous?:string}) {
  const generation=useSession.getState().generation;
  const result=await api<{current:boolean}>('/v1/posts/'+id+'/hidden',{
    method:'PUT',generation,body:previous?{operationId,hidden:false,previous}:{operationId,hidden:true},
  });
  if(generation===useSession.getState().generation){
    localListeners.forEach(fn=>fn());
    try{
      const channel=tabChannel??new BroadcastChannel(channelName);
      channel.postMessage('refresh');
      if(!tabChannel)channel.close();
    }catch{ /* The next feed request always checks the preference. */ }
  }
  return result.current?operationId:'refresh';
}

export function useFeedVisibilitySignal(enabled:boolean,refresh:()=>void,includeLocal=false) {
  const receive=useEffectEvent(refresh);
  useEffect(()=>{
    if(!enabled)return;
    const listener=()=>receive();
    if(includeLocal)localListeners.add(listener);
    let channel:BroadcastChannel;
    try{channel=tabChannel??new BroadcastChannel(channelName);}catch{return ()=>{localListeners.delete(listener);};}
    // One shared channel per document. BroadcastChannel skips the sender,
    // so an undo stays available on the tab that hid the post.
    tabChannel=channel;
    listeners.add(listener);
    channel.onmessage=event=>{if(event.data==='refresh')listeners.forEach(fn=>fn());};
    return ()=>{
      listeners.delete(listener);
      localListeners.delete(listener);
      if(!listeners.size){channel.close();tabChannel=undefined;}
    };
  },[enabled,includeLocal]);
}
