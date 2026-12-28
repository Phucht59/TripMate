import type {PageReader} from '../page-reader.ts';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {z} from 'zod';
import {entityId} from '@tripmate/api-contract';
import {visitorPin,factSource,placeStatus,type PlaceStatus,type PlaceChange} from '@tripmate/api-contract/admin';
import type {placeEvidence} from '@tripmate/api-contract/social';
import {usesFirebaseEmulators} from '../../lib/firebase-admin.mjs';
import {digest} from '../digest.ts';
import {catalog,type Place} from '../catalog.ts';
import {coordinateChecks} from '../landmarks.ts';
import {ApiError} from '../http.ts';
import {adminEnabled} from './access.ts';

const patch=z.object({
  revision:z.number().int().nonnegative(),needsCheck:z.boolean().optional(),canonical:entityId.optional(),
  name:z.string().optional(),hours:z.string().optional(),admission:z.string().optional(),
  confirmedHours:z.string().regex(/^[a-f0-9]{64}$/).optional(),
  entrance:visitorPin.optional(),attraction:visitorPin.optional(),
  facts:z.record(z.string(),factSource),
});
export type Patch=z.infer<typeof patch>;
export type Atlas=Map<string,Patch>;
export const atlasRef=(db:Firestore)=>db.doc('adminAtlas/current');
export const historyRef=(db:Firestore,id:string,revision:number)=>db.doc('adminPlaceHistory/'+id+'-'+revision);
export async function readAtlas(db:Firestore,tx?:Transaction|PageReader):Promise<Atlas>{
  if(!adminEnabled())return new Map();
  const ref=atlasRef(db);
  const raw=(await (tx?tx.get(ref):ref.get())).get('entries');
  if(raw===undefined)return new Map();
  const entries=z.record(entityId,patch).parse(raw);
  return new Map(Object.entries(entries));
}

export function canonicalId(atlas:Atlas,id:string){
  const seen=new Set<string>();
  while(true){
    if(!catalog.has(id) || seen.has(id))throw new ApiError(409,'place-cycle');
    seen.add(id);
    const next=atlas.get(id)?.canonical;
    if(!next)return id;
    id=next;
  }
}

export function currentPlace(atlas:Atlas,id:string):Place & {canonical?:string;entrance?:z.infer<typeof visitorPin>}{
  const canonical=canonicalId(atlas,id);
  const base=catalog.get(canonical)!;
  const update=atlas.get(canonical);
  if(!update && canonical===id)return base;
  const place={...base,id,...(canonical!==id && {canonical})};
  if(update?.attraction){
    place.coordinates=update.attraction.coordinates;
    delete place.coordinatesSource;
  }
  if(update?.name)place.name=update.name;
  if(update?.hours)place.hours=update.hours;
  if(update?.admission){
    place.admission=update.admission;
    delete place.admissionRangeVnd;
  }
  if(update?.hours || update?.admission){
    delete place.visitorSource;
    place.checkedAt=null;
  }
  return {...place,...(update?.entrance && {entrance:update.entrance})};
}
// An edit to a single field must not upgrade or erase any other field's source.
function fieldEvidence(base:Place,change:Patch|undefined,field:string){
  const ref=change?.facts[field];
  const visitor=field==='hours'||field==='admission';
  const hasValue=visitor && !!base[field];
  const link=hasValue?base.visitorSource:field==='coordinates'?base.coordinatesSource:undefined;
  const mapCheck=field==='coordinates' ? coordinateChecks.get(base.id) : undefined;
  return {ref,link,checkedAt:ref?.checkedAt??(hasValue?base.checkedAt:mapCheck??null),visitor};
}
function companionHours(){
  return process.env.VITE_TRIPMATE_COMPANION==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation'
    && !process.env.VERCEL && process.env.TRIPMATE_ENV!=='production' && usesFirebaseEmulators();
}
const normalized=(value:string)=>value.normalize('NFC').trim().replace(/\s+/gu,' ').replace(/\s*[-–—]\s*/gu,'-');
const current=(stamp:string,now:number)=>{
  const date=Date.parse(stamp+'T00:00:00+07:00');
  return date<=now && now-date<=180*86400000;
};
// Bind a confirmation to both versions. A revised catalog source, even
// for the same place, must be compared again on the next read.
function confirmation(base:Place,change:Patch){
  const ref=change.facts.hours;
  return digest([base.id,base.visitorSource,base.checkedAt,base.hours,change.hours,ref?.checkedAt,ref?.reference]);
}
function conflictingHours(base:Place,change:Patch|undefined,now:number){
  if(!companionHours() || !change?.hours?.trim() || !change.facts.hours || !base.hours?.trim() ||
    !base.visitorSource || !base.checkedAt || !current(base.checkedAt,now) || !current(change.facts.hours.checkedAt,now) ||
    normalized(base.hours)===normalized(change.hours) || change.confirmedHours===confirmation(base,change))return;
  let url:URL;
  try{url=new URL(base.visitorSource);}catch{return;}
  if(url.protocol!=='https:' || url.username || url.password)return;
  return [
    {kind:'catalog' as const,link:url.href,checkedAt:base.checkedAt},
    {kind:'editorial' as const,checkedAt:change.facts.hours.checkedAt},
  ];
}
// Do not publish staff case codes, free text or the identity of the verifier.
export function publicEvidence(atlas:Atlas,id:string,now=Date.now()):z.infer<typeof placeEvidence>{
  const canonical=canonicalId(atlas,id);
  const base=catalog.get(canonical)!;
  const change=atlas.get(canonical);
  const fact=(field:'hours'|'admission'|'coordinates'|'entrance')=>{
    const {ref,link,checkedAt,visitor}=fieldEvidence(base,change,field);
    return {
      ...(ref?{editorial:true as const}:link?{link}:{}),
      checkedAt,
      ...(!visitor && change?.needsCheck && {disputed:true as const}),
    };
  };
  const sources=conflictingHours(base,change,now);
  const hours=sources?{disputed:true as const,checkedAt:null,sources}:fact('hours');
  return {hours,admission:fact('admission'),coordinates:fact('coordinates'),
    ...(change?.entrance && {entrance:fact('entrance')})};
}
export function publicPlace(atlas:Atlas,id:string,now=Date.now()){
  const place=currentPlace(atlas,id),evidence=publicEvidence(atlas,id,now);
  return {...place,hours:evidence.hours.disputed?null:place.hours,evidence};
}
export function catalogView(atlas:Atlas,includeAliases=false){
  if(!atlas.size)return catalog;
  const rows=new Map(catalog);
  for(const id of atlas.keys()){
    if(!catalog.has(id))continue;
    const value=currentPlace(atlas,id);
    if(value.canonical && !includeAliases)rows.delete(id);
    else rows.set(id,value);
  }
  return rows;
}
export function placeRegion(id:string){
  const place=catalog.get(id);
  if(!place)throw new ApiError(404,'place-unavailable');
  return ({'Miền Bắc':'north','Miền Trung':'central','Miền Nam':'south','Quốc tế':'VN'} as const)[place.region];
}
export function statusOf(atlas:Atlas,id:string,now=Date.now()):PlaceStatus{
  const place=currentPlace(atlas,id);
  const canonical=place.canonical??id;
  const base=catalog.get(canonical)!;
  const info=atlas.get(canonical);
  const facts=['name','region','coordinates','entrance','hours','admission'].map(field=>{
    const {ref,link,checkedAt}=fieldEvidence(base,info,field);
    return {field,source:ref?.reference??(link?new URL(link).hostname:null),checkedAt};
  });
  const issues:PlaceStatus['issues']=[];
  if(!place.coordinates)issues.push('missing');
  if(info?.needsCheck)issues.push('incorrect');
  if(!place.canonical && [...catalog.values()].some(other=>other.id!==id && !atlas.get(other.id)?.canonical &&
      other.destination===place.destination && (atlas.get(other.id)?.name??other.name).toLowerCase()===place.name.toLowerCase()))issues.push('duplicate');
  // Match the visitor's 180-day window in Vietnam. Undated fields have no expiry date.
  if(facts.some(f=>f.checkedAt && now-Date.parse(f.checkedAt+'T00:00:00+07:00')>180*86400000))issues.push('outdated');
  return placeStatus.parse({...place,revision:atlas.get(id)?.revision??0,issues,facts});
}

export async function revisedPlace(db:Firestore,tx:Transaction,atlas:Atlas,id:string,change:PlaceChange,now=Date.now()):Promise<Patch>{
  const {fact,expectedRevision,source}=change;
  const before:Patch=atlas.get(id)??{revision:0,facts:{}};
  if(before.revision!==expectedRevision)throw new ApiError(409,'place-changed',{currentRevision:before.revision});
  if(Date.parse(source.checkedAt)>now+7*3600000)throw new ApiError(422,'source-date');
  const next:Patch={...before,revision:expectedRevision+1,facts:{...before.facts}};
  if(fact.field==='undo'){
    if(fact.revision!==expectedRevision)throw new ApiError(409,'place-changed');
    const old=await tx.get(historyRef(db,id,fact.revision));
    if(!old.exists)throw new ApiError(409,'place-history-missing');
    const prior=patch.parse(old.get('before'));
    return {...prior,revision:next.revision};
  }
  if(before.canonical)throw new ApiError(409,'place-merged');
  if(fact.field==='merge'){
    const target=catalog.get(fact.into),place=catalog.get(id);
    if(!target || !place || place.destination!==target.destination || place.region!==target.region)
      throw new ApiError(422,'place-region');
    if(canonicalId(atlas,fact.into)===id)throw new ApiError(409,'place-cycle');
    if(atlas.get(fact.into)?.canonical)throw new ApiError(409,'place-merged');
    next.canonical=fact.into;
    next.facts.merge=source;
  }else if(fact.field==='pin'){
    next.needsCheck=false;
    const attraction=fact.kind==='attraction';
    next[attraction?'attraction':'entrance']={label:fact.label,kind:fact.kind,coordinates:fact.coordinates,checkedAt:source.checkedAt};
    next.facts[attraction?'coordinates':'entrance']=source;
  }else{
    next[fact.field]=fact.value;
    next.facts[fact.field]=source;
    if(fact.field==='hours' && companionHours()){
      delete next.confirmedHours;
      const base=catalog.get(id);
      // A single newer entry is not a resolution. A subsequent approved
      // check must agree, cite another reference and postdate both sources.
      if(base?.checkedAt && before.hours && before.facts.hours &&
        conflictingHours(base,{...before,confirmedHours:undefined},now) && normalized(fact.value)===normalized(before.hours) &&
        source.reference!==before.facts.hours.reference &&
        source.checkedAt>before.facts.hours.checkedAt && source.checkedAt>base.checkedAt){
        next.confirmedHours=confirmation(base,next);
      }
    }
  }
  return next;
}
