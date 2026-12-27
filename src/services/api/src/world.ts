import type {Firestore} from 'firebase-admin/firestore';
import {catalog,placeSchema,rememberWorld,type Place} from './catalog.ts';
import {ApiError} from './http.ts';

export const isLandmark=(id:unknown):id is string=>typeof id==='string'&&/^world-[nwr]\d{1,16}$/.test(id);
export const landmarkRef=(store:Firestore,id:string)=>store.doc('beta2WorldPlaces/'+id);

// An imported public OSM feature is immutable. Batch reads by ID only, never
// scan a collection or retain any search, visitor or account in this cache.
export async function knownPlaces(store:Firestore,ids:readonly string[]){
  const found=new Map<string,Place>();
  const missing:string[]=[];
  for(const id of new Set(ids)){
    const row=catalog.get(id);
    if(row)found.set(id,row);
    else if(isLandmark(id))missing.push(id);
  }
  for(let i=0;i<missing.length;i+=64){
    const docs=await store.getAll(...missing.slice(i,i+64).map(id=>landmarkRef(store,id)));
    for(const doc of docs){
      const place=placeSchema.safeParse(doc.data()).data;
      if(!place || place.id!==doc.id)continue;
      rememberWorld(place);found.set(place.id,place);
    }
  }
  return found;
}
export async function knownPlace(store:Firestore,id:string){
  return catalog.get(id)??(await knownPlaces(store,[id])).get(id);
}
export async function ensurePlaces(store:Firestore,ids:readonly string[]){
  const known=await knownPlaces(store,ids);
  if(ids.some(id=>!known.has(id)))throw new ApiError(422,'place-unavailable');
  return known;
}
