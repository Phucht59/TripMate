import { fitsVisit, minuteOfDay, type VisitPlan } from '@tripmate/api-contract';

type Slot={stopId:string;time:string|null;visit?:VisitPlan};
export type Interval={start:number;end:number;wait:number};
export const clock=(minutes:number)=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
export const stay=(s:Slot)=>s.visit?.minutes??60;

function slot(row:Slot,arrival:number,locked:boolean,compact:boolean):Interval|undefined{
  const preferred=row.time?minuteOfDay(row.time):undefined;
  const exact=locked && preferred!==undefined;
  const preferredStart=preferred!==undefined && (exact || !compact)?Math.max(preferred,arrival):arrival;
  if(exact && (arrival>preferred || !fitsVisit(preferred,row.visit)))return;
  for(const target of preferredStart===arrival?[arrival]:[preferredStart,arrival]){
    const windows=row.visit?.windows;
    const starts=windows?windows.map(w=>Math.max(target,minuteOfDay(w.open))):[target];
    const start=starts.find(value=>fitsVisit(value,row.visit));
    if(start!==undefined)return {start,end:start+stay(row),wait:start-target};
  }
}

// Use preferred time slots first. If they prevent a valid visit, compact the
// unlocked slots while preserving appointments and the day's starting point.
export function timeline(rows:Slot[],seconds:number[],locked:ReadonlySet<string>){
  for(const compact of [false,true]){
    const items:Interval[]=[];
    let failed=-1;
    for(let i=0;i<rows.length;i++){
      const earliest=i?items[i-1].end+Math.ceil(seconds[i-1]/60):rows[0].time?minuteOfDay(rows[0].time):480;
      const visit=slot(rows[i],earliest,locked.has(rows[i].stopId),compact);
      if(!visit){failed=i;break;}
      items.push(visit);
    }
    if(failed===-1 || compact)return {items,failed};
  }
  throw Error('No timeline');
}

type Path={mask:number;order:number[];end:number;travel:number};
// Keep non-dominated arrivals: a shorter route may arrive too late for the
// next attraction. Each subset has a bounded number of possible last stops.
export function feasibleOrder(rows:Slot[],cost:(step:number,i:number,j:number)=>number,
  exit:boolean,fixed:ReadonlySet<number>,appointments:ReadonlySet<number>=fixed){
  const origin=slot(rows[0],rows[0].time?minuteOfDay(rows[0].time):480,appointments.has(0),true);
  if(!origin)return;
  let paths:Path[]=[{mask:1,order:[0],end:origin.end,travel:origin.wait*60}];
  for(let step=1;step<rows.length;step++){
    const states=new Map<number,Path[]>();
    for(const previous of paths){
      const last=previous.order[step-1];
      for(let i=1;i<rows.length;i++){
        if(previous.mask&(1<<i) || (i!==step && (fixed.has(i) || fixed.has(step))))continue;
        const seconds=cost(step,last,i);
        if(!Number.isFinite(seconds))continue;
        const row={...rows[i],time:rows[step].time};
        const item=slot(row,previous.end+Math.ceil(seconds/60),appointments.has(i),true);
        if(!item)continue;
        const mask=previous.mask|(1<<i);
        const key=mask*rows.length+i;
        const travel=previous.travel+seconds;
        const existing=states.get(key)??[];
        if(existing.some(p=>p.end<=item.end && p.travel<=travel))continue;
        const keep=existing.filter(p=>p.travel<travel || p.end<item.end);
        keep.push({mask,order:[...previous.order,i],end:item.end,travel});
        states.set(key,keep);
      }
    }
    paths=[...states.values()].flat();
  }
  const score=(p:Path)=>p.travel+(exit?cost(rows.length,p.order[rows.length-1],rows.length):0);
  const best=paths.sort((a,b)=>score(a)-score(b) || a.end-b.end)[0];
  return best && Number.isFinite(score(best))?best.order:undefined;
}
