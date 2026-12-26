import {lifetime,type Receipt} from './learning.ts';

// Analytics never feed the ranker. A visit is scoped to one receipt document.
// Use observed server time rather than a caller-provided session or trip ID.
export type Visit={start:number;last:number;places:string[];trial:boolean;openedPlace:boolean};
export const activeVisits=(visits:Visit[]|undefined,now:number):Visit[]=> (visits??[])
  .filter(v=>v.start>now-lifetime).slice(-64).map(v=>({...v,places:[...v.places]}));
export function trackVisit(visits:Visit[],row:Receipt,now:number,trial:boolean){
  let visit=visits.at(-1);
  if(!visit || now-visit.last>=1800000){
    visit={start:now,last:now,places:[],trial:false,openedPlace:false};
    visits.push(visit);
    if(visits.length>64)visits.shift();
  }
  // Replayed events within the same minute do not by themselves trigger a write.
  if(now-visit.last>=60000)visit.last=now;
  if(trial)visit.trial=true;
  if(row.kind==='place' && !visit.places.includes(row.id) && visit.places.length<32)visit.places.push(row.id);
  return visit;
}

type Viewer={visits?:Visit[];rows:Receipt[]};
type Phase='idea'|'schedule'|'copy';
export function sessionFunnel(viewers:Viewer[],now:number){
  const places=new Set<string>();
  let eligible=0,converted=0,people=0,convertedPeople=0,repeatPeople=0,openedPlace=0,trialSessions=0;
  let savePlace=0,saveOther=0,idea=0,schedule=0,copy=0;
  // Keep the historical place-only conversion series comparable. Report
  // the broader DISC-2 metric on the same eligible cohort, after undo.
  let useful=0,savePost=0,saveIdea=0,saveGuide=0;
  const actionDelay:number[]=[],delay:number[]=[];
  for(const viewer of viewers){
    const visits=activeVisits(viewer.visits,now).filter(v=>v.start<=now);
    if(!visits.length)continue;
    people++;
    if(visits.length>1)repeatPeople++;
    const phases=new Map(visits.map(v=>[v.start,{idea:false,schedule:false,copy:false,savePlace:false,saveOther:false,savePost:false,saveGuide:false,action:Infinity,first:Infinity}]));
    for(const row of viewer.rows){
      if(row.seen<=now-lifetime || row.seen>now)continue;
      const saved=row.saved && row.saveVisit!=null && phases.get(row.saveVisit);
      if(saved){
        if(row.kind==='place')saved.savePlace=true;
        else saved.saveOther=true;
        if(row.kind==='post')saved.savePost=true;
        if(row.kind==='guide')saved.saveGuide=true;
        if(row.savedAt!=null && row.savedAt>=row.saveVisit! && row.savedAt<=now)
          saved.first=Math.min(saved.first,row.savedAt);
      }
      row.plans?.forEach((token,i)=>{
        const key=row.planVisits?.[i];
        const origin=key && phases.get(key);
        if(!origin)return;
        const stage=token.slice(token.lastIndexOf('.')+1) as Phase;
        if(stage==='idea'||stage==='schedule'||stage==='copy'){
          origin[stage]=true;
          const action=row.planTimes?.[i];
          if(action && key && action>=key && action<=now)origin.action=Math.min(origin.action,action);
        }
      });
    }
    let any=false;
    for(const visit of visits){
      const s=phases.get(visit.start)!;
      eligible++;
      if(s.savePlace||s.idea||s.schedule||s.copy){converted++;any=true}
      if(s.savePlace)savePlace++;
      if(s.saveOther)saveOther++;
      if(s.savePost)savePost++;
      if(s.saveGuide)saveGuide++;
      if(s.idea)saveIdea++;
      if(s.savePlace||s.saveOther||s.idea||s.schedule||s.copy)useful++;
      const first=Math.min(s.first,s.action);
      if(Number.isFinite(first))actionDelay.push(first-visit.start);
      if(s.idea)idea++;
      if(s.schedule)schedule++;
      if(s.copy)copy++;
      if(visit.openedPlace)openedPlace++;
      if(visit.trial)trialSessions++;
      if(Number.isFinite(s.first))delay.push(s.first-visit.start);
      visit.places.forEach(id=>places.add(id));
    }
    if(any)convertedPeople++;
  }
  delay.sort((a,b)=>a-b);
  const mid=Math.floor(delay.length/2);
  const firstSaveMs=delay.length?(delay[mid]+delay[Math.floor((delay.length-1)/2)])/2:null;
  actionDelay.sort((a,b)=>a-b);
  const n=actionDelay.length;
  const firstActionMs=n?(actionDelay[Math.floor(n/2)]+actionDelay[Math.floor((n-1)/2)])/2:null;
  return {eligible,useful,usefulRate:eligible?useful/eligible:null,saveIdea,savePost,saveGuide,firstActionMs,actionSamples:n,converted,rate:eligible?converted/eligible:null,people,convertedPeople,repeatPeople,
    savePlace,saveOther,idea,schedule,copy,openedPlace,trialSessions,distinctPlaces:places.size,
    firstSaveMs,saveSamples:delay.length};
}
