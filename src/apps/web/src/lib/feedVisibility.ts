import { useEffect, useEffectEvent } from 'react';
import { api } from './api';
import { useSession } from './session';

const listeners=new Set<()=>void>();
let tabChannel:BroadcastChannel|undefined;
const channelName='tripmate.feed.visibility.v1';

export async function setFeedVisibility({id,operationId,previous}:{id:string;operationId:string;previous?:string}) {
  const generation=useSession.getState().generation;
  const result=await api<{current:boolean}>('/v1/posts/'+id+'/hidden',{
    method:'PUT',generation,body:previous?{operationId,hidden:false,previous}:{operationId,hidden:true},
  });
  if(generation===useSession.getState().generation){
    try{
      const channel=tabChannel??new BroadcastChannel(channelName);
      channel.postMessage('refresh');
      if(!tabChannel)channel.close();
    }catch{ /* The next feed request always checks the preference. */ }
  }
  return result.current?operationId:'refresh';
}

export function useFeedVisibilitySignal(enabled:boolean,refresh:()=>void) {
  const receive=useEffectEvent(refresh);
  useEffect(()=>{
    if(!enabled)return;
    let channel:BroadcastChannel;
    try{channel=tabChannel??new BroadcastChannel(channelName);}catch{return;}
    // One shared channel per document. BroadcastChannel skips the sender,
    // so an undo stays available on the tab that hid the post.
    tabChannel=channel;
    const listener=()=>receive();
    listeners.add(listener);
    channel.onmessage=event=>{if(event.data==='refresh')listeners.forEach(fn=>fn());};
    return ()=>{
      listeners.delete(listener);
      if(!listeners.size){channel.close();tabChannel=undefined;}
    };
  },[enabled]);
}
