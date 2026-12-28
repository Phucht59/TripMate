import {lazy,Suspense,useEffect,useState} from 'react';

const TravelFallback=lazy(()=>import('@/features/TravelFallback').then(m=>({default:m.TravelFallback})));

// Keep the chosen sample open when a slow connection becomes a service
// error. Successful loading unmounts this view, with no background retry.
export function ServiceDelay({member=false,failed=false}:{member?:boolean;failed?:boolean}){
  const [slow,setSlow]=useState(false);
  useEffect(()=>{
    if(failed)return;
    const timer=window.setTimeout(()=>setSlow(true),2400);
    return ()=>window.clearTimeout(timer);
  },[failed]);
  return failed || slow?<Suspense fallback={null}><TravelFallback member={member}/></Suspense>:null;
}
