import {recordReturn} from './returnSignals';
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
const volatileTimes=new Map<string,string>();
const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
function readTime(key:string){
  const fallback=volatileTimes.get(key);
  if(fallback)return fallback;
  try{
    const time=localStorage.getItem(key);
    if(time && clock.test(time))return time;
  }catch{/* Device settings may be unavailable in private browsing. */}
  return '09:00';
}

export function useTaskNotices(){
  const uid=useSession(state=>state.user?.uid);
  const key=muteKey(uid??'','notice:tasks');
  const enabled=useSyncExternalStore(subscribe,()=>!isMuted(key));
  function change(value:boolean){
    if(!uid || uid!==useSession.getState().user?.uid)return;
    if(!value && enabled)recordReturn('optout');
    setMute(key,!value);
    window.dispatchEvent(new Event('tripmate:task-preference'));
  }
  const timeKey=key+':time';
  const time=useSyncExternalStore(subscribe,()=>readTime(timeKey));
  function reschedule(value:string){
    if(!uid || uid!==useSession.getState().user?.uid || !clock.test(value))return;
    try{
      localStorage.setItem(timeKey,value);volatileTimes.delete(timeKey);
    }catch{volatileTimes.set(timeKey,value)}
    window.dispatchEvent(new Event('tripmate:task-preference'));
  }
  return {enabled,change,time,reschedule};
}
