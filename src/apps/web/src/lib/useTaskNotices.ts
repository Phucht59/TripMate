import {useSyncExternalStore} from 'react';
import {useSession} from './session';
import {isMuted,muteKey,setMute} from './muteKey';

function subscribe(sync:()=>void){
  window.addEventListener('storage',sync);
  window.addEventListener('tripmate:task-preference',sync);
  return ()=>{
    window.removeEventListener('storage',sync);
    window.removeEventListener('tripmate:task-preference',sync);
  };
}
export function useTaskNotices(){
  const uid=useSession(state=>state.user?.uid);
  const key=muteKey(uid??'','notice:tasks');
  const enabled=useSyncExternalStore(subscribe,()=>!isMuted(key));
  function change(value:boolean){
    if(!uid || uid!==useSession.getState().user?.uid)return;
    setMute(key,!value);
    window.dispatchEvent(new Event('tripmate:task-preference'));
  }
  return {enabled,change};
}
