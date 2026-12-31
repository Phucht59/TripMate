import {useEffect, useRef, useState} from 'react';
import type {usePaged} from '@/lib/api';

// Count the first request (or a manual click) in the three-page budget.
// A revalidated first page starts its own cursor chain. Never walk a cycle.
export function useEmptyPages<T>(page:ReturnType<typeof usePaged<T>>, needed:boolean){
  const {data,depth,cursor,more,loading,error,refreshing}=page;
  const history=useRef<{first:typeof data;seen:Map<string,number>}>({first:undefined,seen:new Map()});
  const [loop,setLoop]=useState<typeof data>();
  const stalled=!!data && data===loop;
  const scanning=!!(needed && data && cursor && !loading && !error && !refreshing && !more.error &&
    !stalled && (depth%3!==2 || more.pending));
  useEffect(()=>{
    if(history.current.first!==data)history.current={first:data,seen:new Map()};
    if(!data || !cursor || more.pending || stalled || !needed || loading || refreshing || error)return;
    const seen=history.current.seen;
    const previous=seen.get(cursor);
    if(previous!==undefined && previous!==depth){
      setLoop(data);
      return;
    }
    seen.set(cursor,depth);
    if(scanning)void more.run(undefined);
  },[data,cursor,depth,needed,scanning,more,stalled,loading,refreshing,error]);
  return {scanning,stalled};
}
