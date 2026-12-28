import type {BetaState} from '@tripmate/api-contract/social';

type Step=BetaState['steps'][number];
type Module=BetaState['used'][number];
type Listener={view:(places:string[])=>void;added:(place:string)=>void;used:(module:Module)=>void};
let listener:Listener|undefined;
const starts=new Set<()=>void>();
export function onBetaStart(restart:()=>void){
  starts.add(restart);
  return ()=>{starts.delete(restart)};
}
export const viewedPlaces=(ids:string[])=>listener?.view(ids);
export const usedModule=(module:Module)=>listener?.used(module);
type Slot={placeId?:string|null;dayIndex?:number|null;date?:string|null};
// Bind attribution to the consent window in which the write started.
// The caller invokes the callback only after server confirmation.
export function pendingPlan(path:string,body:unknown,previous?:Slot){
  const trial=listener;
  if(!trial || !body || typeof body!=='object')return;
  const ids:string[]=[];
  // Only count a scheduled stop. An idea without a day is not a plan.
  if(path==='/v1/trips'){
    const row=body as {firstPlaceId?:string;firstIdea?:boolean;savedSchedule?:{placeId:string;day:number}[];agenda?:{placeId?:string;day:number}[]};
    if(!row.firstIdea && row.firstPlaceId)ids.push(row.firstPlaceId);
    for(const slots of [row.savedSchedule,row.agenda])if(Array.isArray(slots))for(const slot of slots){
      if(slot?.day && slot.placeId)ids.push(slot.placeId);
    }
  }else if(/^\/v1\/trips\/[^/]+\/apply$/.test(path)){
    const row=body as {action:string;fields?:Slot;placeIds?:string[];days?:(number|null)[]};
    const fields=row.fields;
    // Notes, time changes and moving an existing stop to another day
    // are edits. Scheduling an idea or replacing the place is an addition.
    if(row.action==='save-stop' && fields?.placeId && (fields.date || fields.dayIndex) &&
      (previous?.placeId!==fields.placeId || !(previous.date || previous.dayIndex)))ids.push(fields.placeId);
    if((row.action==='append-saved'||row.action==='append-post') && Array.isArray(row.placeIds)){
      for(const [i,id] of row.placeIds.entries())if(row.days?.[i])ids.push(id);
    }
  }
  if(ids.length)return ()=>{if(trial===listener)for(const id of new Set(ids))trial.added(id)};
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
  starts.forEach(restart=>restart());
  return {
    save(id:string){
      const row=match(id);
      if(row){row.saved=true;send('community','save')}
    },
    close(){if(listener===current)listener=undefined;places.clear()},
  };
}
