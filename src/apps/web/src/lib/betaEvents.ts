import type {BetaState} from '@tripmate/api-contract/social';

type Step=BetaState['steps'][number];
type Module=BetaState['used'][number];
type Listener={view:(places:string[])=>void;added:(place:string)=>void;used:(module:Module)=>void};
let listener:Listener|undefined;
export const viewedPlaces=(ids:string[])=>listener?.view(ids);
export const usedModule=(module:Module)=>listener?.used(module);
export function committedPlace(path:string,body:unknown){
  if(!listener || !body || typeof body!=='object')return;
  // Only count a scheduled stop. An idea without a day is not a plan.
  if(path==='/v1/trips'){
    const row=body as {firstPlaceId?:string;firstIdea?:boolean;savedSchedule?:{placeId:string;day:number}[]};
    if(!row.firstIdea && row.firstPlaceId)listener.added(row.firstPlaceId);
    if(Array.isArray(row.savedSchedule))for(const slot of row.savedSchedule){
      if(slot?.day && slot.placeId)listener.added(slot.placeId);
    }
  }else if(/^\/v1\/trips\/[^/]+\/apply$/.test(path)){
    const row=body as {action:string;fields?:{placeId?:string;dayIndex?:number;date?:string};placeIds?:string[];days?:(number|null)[]};
    if(row.action==='save-stop' && row.fields?.placeId && (row.fields.date || row.fields.dayIndex))listener.added(row.fields.placeId);
    if((row.action==='append-saved'||row.action==='append-post') && Array.isArray(row.placeIds)){
      for(const [i,id] of row.placeIds.entries())if(row.days?.[i])listener.added(id);
    }
  }
}

// Match places in this tab for at most 30 minutes, without storage or
// transmitting any identifiers. Joining or leaving resets attribution.
export function betaWindow(send:(module:Module,step?:Step)=>void){
  const places=new Map<string,{since:number;saved:boolean}>();
  const match=(id:string)=>{
    const row=places.get(id);
    const now=Date.now();
    return row && now>=row.since && now-row.since<1_800_000?row:undefined;
  };
  const current:Listener={
    used:module=>send(module),
    view(ids){
      if(!ids.length)return;
      for(const id of ids){
        const previous=match(id);
        places.delete(id);
        places.set(id,{since:Date.now(),saved:previous?.saved??false});
        if(places.size>150)places.delete(places.keys().next().value!);
      }
      send('community','view');
    },
    added(id){
      const row=match(id);
      if(row)send('community',row.saved?'savePlan':'plan');
    },
  };
  listener=current;
  return {
    save(id:string){
      const row=match(id);
      if(row){row.saved=true;send('community','save')}
    },
    close(){if(listener===current)listener=undefined;places.clear()},
  };
}
