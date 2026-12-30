// Device-only, off by default. No profile text, destination, photos or events
// leave this browser. IDs are used solely for joining outcomes across visits.
import {useSession} from './session';
const day=86400000;
type Action='question'|'answer'|'suggestion'|'recap'|'hide'|'opened'|'optout'|'view-place'|'save-place'|'plan-place'|'plan-post'|'postcard'|'group-response';
export type Signal={kind:Action;at:number;ref?:string;outcome?:number};
export function summary(rows:Signal[],now:number){
  const observed=rows.filter(r=>r.at>now-30*day && r.at<=now);
  const count=(kind:Action,window:number)=>{
    const base=observed.filter(r=>r.kind===kind && now>=r.at+window);
    return [base.filter(r=>r.outcome!==undefined).length,base.length];
  };
  const actions=observed.filter(r=>['question','answer','suggestion','recap','plan-place','plan-post','save-place','postcard','group-response'].includes(r.kind));
  const first=actions.length?Math.min(...actions.map(r=>r.at)):undefined;
  // A pending day cannot count as a missed return. A rolling 30-day
  // activity count is distinct from full cohort retention on day 30.
  const returned=(n:number)=>first===undefined || now<first+(n+1)*day?null:
    actions.some(r=>r.at>=first+n*day && r.at<first+(n+1)*day);
  const usefulDays=new Set(actions.map(r=>new Date(r.at).toDateString())).size;
  // Count unique pins over a complete 7-day window. Direct planning is a
  // separate outcome, never infer a bookmark from creating a new trip.
  const views=observed.filter(r=>r.ref && r.kind==='view-place' && now>=r.at+7*day);
  const saves=views.flatMap(view=>observed.find(row=>row.kind==='save-place' && row.ref===view.ref &&
    row.at>=view.at && row.at<=view.at+7*day)?[view]:[]);
  const plannedFromSave=saves.filter(view=>{
    const saved=observed.find(row=>row.kind==='save-place' && row.ref===view.ref && row.at>=view.at)!;
    return observed.some(row=>row.kind==='plan-place' && row.ref===view.ref && row.at>=saved.at && row.at<=view.at+7*day);
  });
  return {questions:count('question',day),planned:count('suggestion',day),recaps:count('recap',7*day),
    places:[views.length,saves.length,plannedFromSave.length],posts:observed.filter(r=>r.kind==='plan-post').length,
    hides:observed.filter(r=>r.kind==='hide').length,opened:observed.filter(r=>r.kind==='opened').length,
    optedOut:observed.filter(r=>r.kind==='optout').length,
    d1:returned(1),d7:returned(7),usefulDays,
    contributions:actions.filter(r=>r.kind==='group-response').length,
    postcards:actions.filter(r=>r.kind==='postcard').length};
}
export function observe(rows:Signal[],kind:'question'|'suggestion'|'recap',ids:ReadonlySet<string>,at:number){
  return rows.map(r=>{
    if(r.kind!==kind || r.outcome!==undefined || !r.ref || !ids.has(r.ref))return r;
    const elapsed=at-r.at;
    if(elapsed<0 || (kind==='question' && elapsed>day) ||
       (kind==='suggestion' && elapsed<day) || (kind==='recap' && (elapsed<60000 || elapsed>7*day)))return r;
    return {...r,outcome:at};
  });
}
function key(){
  const s=useSession.getState();
  return s.verified && s.user?'tripmate.metrics.local.1.'+s.user.uid:null;
}
export function readSignals():Signal[]|null{
  try{
    const id=key();
    if(!id)return null;
    const list=JSON.parse(localStorage.getItem(id)??'null');
    if(!Array.isArray(list))return null;
    const rows=list.filter(r=>r && Number.isFinite(r.at) && r.at>Date.now()-30*day).slice(-320);
    if(rows.length!==list.length)localStorage.setItem(id,JSON.stringify(rows));
    return rows;
  }catch{return null;}
}
export function enableSignals(enabled:boolean){
  const id=key();
  if(!id)return false;
  try{
    if(!enabled)localStorage.removeItem(id);
    else if(!readSignals())localStorage.setItem(id,'[]');
    return true;
  }catch{return false;}
}
function write(change:(rows:Signal[])=>Signal[]){
  const id=key(),rows=readSignals();
  if(!id || !rows)return;
  const next=change(rows);
  if(next.every((r,i)=>r===rows[i]) && next.length===rows.length)return;
  try{localStorage.setItem(id,JSON.stringify(next.slice(-320)))}catch{/* Metrics never block a user action. */}
}
export function recordReturn(kind:Action,ref?:string){
  write(rows=>{
    if(ref && (kind==='view-place' ? rows.some(r=>r.kind===kind && r.ref===ref && r.at>Date.now()-7*day) :
      rows.some(r=>r.kind===kind && r.ref===ref && (!kind.endsWith('-place') || r.at>Date.now()-60_000))))return rows;
    return [...rows,{kind,at:Date.now(),ref}];
  });
}
export function checkReturn(kind:'question'|'suggestion'|'recap',ids:string[],at=Date.now()){
  if(ids.length)write(rows=>observe(rows,kind,new Set(ids),at));
}
