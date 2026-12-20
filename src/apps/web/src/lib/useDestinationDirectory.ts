import { useEffect, useState } from 'react';
import { searchText } from '@tripmate/api-contract/search';

type Directory = typeof import('@/lib/vietnam');

export function useDestinationDirectory(query:string){
  const [directory,setDirectory]=useState<Directory>();
  const [failed,setFailed]=useState(false);
  const term=searchText(query);
  const enabled=term.length>=2;
  useEffect(()=>{
    if(!enabled || directory) return;
    let active=true;
    void import('@/lib/vietnam').then(data=>{if(active)setDirectory(data);},()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[enabled,directory]);
  return {directory,term,enabled:enabled && !failed};
}
