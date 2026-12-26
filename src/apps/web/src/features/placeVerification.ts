import type {z} from 'zod';
import type {placeEvidence,visitorEvidence} from '@tripmate/api-contract/social';
import {hasCoordinates} from '@/lib/placeCoordinates';

export type Evidence=z.infer<typeof visitorEvidence>;
export type VisitorPlace={
  entrance?:{kind:string;coordinates:[number,number];label:string;checkedAt:string};
  evidence?:z.infer<typeof placeEvidence>;
  coordinates:[number,number]|null;coordinatesSource?:string;
  hours:string|null;admission:string|null;visitorSource?:string;checkedAt:string|null;
};
export function factState(value:unknown,proof:Evidence,now=Date.now()){
  if(proof.disputed)return 'disputed';
  if(!value)return 'missing';
  const stamp=Date.parse((proof.checkedAt??'')+'T00:00:00+07:00');
  if(!(proof.editorial || proof.link))return 'unverified';
  if(!proof.checkedAt || !Number.isFinite(stamp) || stamp>now)return 'undated';
  return now-stamp>180*86400000?'stale':'checked';
}
export function proofs(place:VisitorPlace):z.infer<typeof placeEvidence>{
  const legacy={link:place.visitorSource,checkedAt:place.checkedAt};
  return place.evidence??{hours:legacy,admission:legacy,
    coordinates:{link:place.coordinatesSource,checkedAt:null},entrance:{checkedAt:place.entrance?.checkedAt??null}};
}
export function directionsTarget(place:VisitorPlace,now=Date.now()){
  const {entrance,coordinates}=proofs(place);
  if(coordinates.disputed || entrance?.disputed)return;
  if(place.entrance){
    if(entrance && hasCoordinates(place.entrance.coordinates) && factState(true,entrance,now)==='checked')return place.entrance.coordinates;
    // Never substitute an attraction's centre for a closed or stale entrance.
    return;
  }
  if(!hasCoordinates(place.coordinates))return;
  const state=factState(true,coordinates,now);
  if(state==='checked')return place.coordinates;
  // Only a directly referenced map object can be used without a verification
  // date. A travel article or regional centroid is not a navigation target.
  if(state==='undated' && /^https:\/\/(?:www\.)?openstreetmap\.org\/(?:node|way|relation)\/\d+\/?$/u.test(coordinates.link??''))return place.coordinates;
}
