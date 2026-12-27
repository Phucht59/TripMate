import {useMemo} from 'react';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {api,useResource,useCatalog} from './api';

export const isWorldId=(id:unknown):id is string=>typeof id==='string'&&/^world-(?:g\d+|[nwr]\d+)$/.test(id);
const cache=new Map<string,CatalogPlace>();
export function rememberPlace(place:CatalogPlace){
  if(!isWorldId(place.id))return;
  cache.set(place.id,place);
  if(cache.size>512)cache.delete(cache.keys().next().value!);
}

// Resolve only public place metadata for IDs that are already visible to this reader.
export async function worldPlaces(ids:readonly string[],signal:AbortSignal){
  const keys=[...new Set(ids.filter(isWorldId))];
  const missing=keys.filter(key=>!cache.has(key));
  const rows=new Map(cache);
  for(let n=0;n<missing.length;n+=30){
    const data=await api<{items:CatalogPlace[]}>('/v1/world/places?ids='+missing.slice(n,n+30).join(','),{signal,auth:'never'});
    data.items.forEach(place=>{rememberPlace(place);rows.set(place.id,place)});
  }
  return keys.flatMap(id=>rows.get(id)??[]);
}
const read=(ids:string,signal:AbortSignal)=>worldPlaces(ids.split(','),signal);
export function useWorldPlaces(ids:readonly (string|null|undefined)[]){
  const key=[...new Set(ids.filter(isWorldId))].sort().join(',');
  const lookup=useResource<CatalogPlace[]>(key||null,read);
  return useMemo(()=>lookup.data??key.split(',').flatMap(id=>cache.get(id)??[]),[key,lookup.data]);
}

export function usePlaceDirectory<T=CatalogPlace>(ids:readonly (string|null|undefined)[],enabled=true){
  const catalogue=useCatalog<T>(enabled);
  const international=useWorldPlaces(enabled?ids:[]);
  const data=useMemo(()=>{
    if(!catalogue.data||!international.length)return catalogue.data;
    return {...catalogue.data,items:[...catalogue.data.items,...international as T[]]};
  },[catalogue.data,international]);
  return {...catalogue,data};
}
