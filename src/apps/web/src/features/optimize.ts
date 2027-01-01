import type {LegQuote} from './delayRoads';
import { crossesVisitBoundary, routeIssue, visitStarted, type VisitPlan } from '@tripmate/api-contract';
import { clock, feasibleOrder, timeline } from './visitTiming';
import { hasOfflineRoute, loadRoad, routingRequest, segments, type Mode, type Visit } from './driving';

type Cost=(step:number,from:number,to:number)=>number;

// Directed, time-weighted open path. Each leg can use a different vehicle.
// Keep the start fixed. Include the edge to the next fixed stop when present.
export function fastestOrder(count:number,cost:Cost,hasExit:boolean,locked:ReadonlySet<number>=new Set()) {
  const memo=new Map<number,{time:number;next:number}>();
  function search(mask:number,last:number,step:number):number {
    if(!mask)return hasExit?cost(step,last,count):0;
    const key=mask*count+last;
    const prior=memo.get(key);
    if(prior)return prior.time;
    let time=Infinity,next=-1;
    for(let i=1;i<count;i++)if(mask & (1<<i)){
      if(step!==i && (locked.has(i) || locked.has(step)))continue;
      const candidate=cost(step,last,i)+search(mask^(1<<i),i,step+1);
      if(candidate<time){time=candidate;next=i;}
    }
    memo.set(key,{time,next});
    return time;
  }
  let mask=(1<<count)-2,last=0;
  const best=search(mask,0,1);
  const original=Array.from({length:count},(_,i)=>i);
  let before=0;
  for(let i=1;i<count+Number(hasExit);i++)before+=cost(i,i-1,i);
  if(!Number.isFinite(best) || !Number.isFinite(before))throw Error('Incomplete route');
  if(before<=best)return original;
  const order=[0];
  while(mask){
    last=memo.get(mask*count+last)!.next;
    order.push(last);
    mask^=1<<last;
  }
  return order;
}

export type TimedVisit=Visit & {stopId:string;priority?:boolean;dayIndex?:number|null;date?:string|null;timezone?:string;title:string;time:string|null;timeLocked?:true;visit?:VisitPlan;visited?:boolean;occurrence?:number};
const incoming=(rows:Visit[],i:number):Mode=>{
  const arrival=rows[i].arrival;
  return arrival && arrival.from===rows[i-1].stopId?arrival.mode:'auto';
};

async function windowOrder(rows:TimedVisit[],exit:TimedVisit|undefined,active:()=>boolean,locked:ReadonlySet<string>,lastId:string){
  const all=exit?[...rows,exit]:rows;
  const modes=all.map((_,i)=>i?incoming(all,i):'auto');
  const appointments=new Set(rows.flatMap((row,i)=>locked.has(row.stopId)?[i]:[]));
  const fixed=new Set(rows.flatMap((row,i)=>appointments.has(i) || row.priority || row.stopId===lastId?[i]:[]));
  if(rows.slice(1).filter((_,i)=>!fixed.has(i+1)).length<2)return rows.map((_,i)=>i);
  const locations=all.map(v=>{
    const [lat,lon]=v.place!.coordinates!;
    return {lat,lon};
  });
  const matrices=new Map<Mode,number[][]>();
  for(const costing of new Set(modes.slice(1))){
    const targets=exit && modes[rows.length]===costing?locations:locations.slice(0,rows.length);
    const body=JSON.stringify({sources:locations.slice(0,rows.length),targets,costing,verbose:true});
    const result=await routingRequest(body,active,true);
    const matrix=result.sources_to_targets as {time:number|null}[][];
    matrices.set(costing,matrix.map(row=>row.map(cell=>{
      const time=cell?.time;
      return typeof time==='number' && Number.isFinite(time) && time>=0?time:Infinity;
    })));
  }
  // The matrix can omit long intercity edges. Resolve missing links on
  // the original path and to the next day with the normal road endpoint.
  // Prefer the same bundled car routes that the map will display.
  for(const [mode,matrix] of matrices){
    for(let i=0;i<rows.length;i++)for(let j=1;j<all.length;j++){
      if(i===j || (j===rows.length && modes[j]!==mode))continue;
      const from=all[i],to=all[j];
      if(String(from.place!.coordinates)===String(to.place!.coordinates)){matrix[i][j]=0;continue;}
      const required=(i+1===j || j===rows.length) && modes[j]===mode;
      if((required && !Number.isFinite(matrix[i][j])) ||
        (mode==='auto' && hasOfflineRoute(from.place!.id,to.place!.id))){
        if(!active())throw Error('Cancelled');
        const road=await loadRoad({from,to,mode},active).catch(()=>undefined);
        matrix[i][j]=road?.seconds??Infinity;
      }
    }
  }
  const cost:Cost=(step,i,j)=>matrices.get(modes[step])?.[i]?.[j]??Infinity;
  const fastest=fastestOrder(rows.length,cost,!!exit,fixed);
  const aligned=assignSlots(rows,fastest);
  const drive=fastest.slice(1).map((to,i)=>cost(i+1,fastest[i],to));
  const candidate=timeline(aligned,drive,locked);
  if(candidate.failed<0 && !candidate.items.some(item=>item.wait))return fastest;
  return feasibleOrder(rows,cost,!!exit,fixed,appointments)??fastest;
}

export function assignSlots(rows:TimedVisit[],order:number[]):TimedVisit[]{
  return order.map((j,i)=>({
    ...rows[j],time:rows[i].time,
    arrival:i?{from:rows[order[i-1]].stopId,mode:incoming(rows,i)}:rows[j].arrival
  }));
}

export class MissingRoad extends Error{
  constructor(readonly index:number){super('Missing route')}
}
export const routeGuard=(import.meta.env.MODE==='device-review' || import.meta.env.VITE_TRIPMATE_DISC==='smart') && import.meta.env.VITE_TRIPMATE_ROUTE_GUARD!=='off';

async function evaluate(rows:TimedVisit[],count:number,active:()=>boolean,locked:ReadonlySet<string>,manual:ReadonlyMap<number,number>,prior:TimedVisit[]){
  const day=rows.slice(0,count);
  const roads:number[]=[];
  const measured:(LegQuote|null|undefined)[]=[];
  for(let i=1;i<rows.length;i++){
    if(!active())throw Error('Cancelled');
    const [leg]=segments([rows[i-1],rows[i]]);
    if(!leg){roads.push(0);measured.push(null);continue;}
    const estimate=manual.get(i);
    if(estimate!==undefined){roads.push(estimate*60);measured.push(undefined);continue}
    const road=await loadRoad(leg,active).catch(()=>undefined);
    if(!road)throw new MissingRoad(i);
    roads.push(road.seconds);
    measured.push(road.source && road.receivedAt!==undefined ? {
      minutes:Math.ceil(road.seconds/60),source:road.source,mode:leg.mode??'auto',at:road.receivedAt,
    }:undefined);
  }
  const schedule=timeline(day,roads,locked);
  const stops=day.map((row,i)=>({...row,time:schedule.items[i]?clock(schedule.items[i].start):row.time}));
  const drive=roads.reduce((total,seconds)=>total+seconds,0);
  const wait=schedule.items.reduce((total,item)=>total+item.wait,0);
  const travelMinutes=roads.map(s=>Math.ceil(s/60));
  const issue=schedule.failed<0?routeIssue(rows[0].timezone??'Asia/Ho_Chi_Minh',stops,travelMinutes,rows[count],prior):undefined;
  return {stops,legs:roads,drive,wait,travelMinutes,issue,...schedule,measured};
}

// Keep the matrix within 12 stops. Overlap the movable slots across
// boundaries, including a full window for the tail of a long itinerary.
export function routeWindows(length:number){
  const starts=new Set<number>();
  for(let start=0;start+2<length;start+=11)starts.add(start);
  // Refine each boundary after its original neighbours have been
  // optimized. Never displace the fixed first or last stop of the day.
  for(let start=6;start+12<length;start+=11)starts.add(start);
  if(length>12)starts.add(length-12);
  return [...starts];
}
export async function optimizeDay(day:TimedVisit[],next:TimedVisit|undefined,active:()=>boolean,
  locked:ReadonlySet<string>=new Set(),manual:ReadonlyMap<number,number>=new Map(),prior:TimedVisit[]=[],now=Date.now()) {
  const zone=day[0]?.timezone??'Asia/Ho_Chi_Minh';
  const elapsed=new Set(day.filter(row=>visitStarted(row,zone,now)).map(row=>row.stopId));
  locked=new Set([...locked,...elapsed,...day.filter(row=>row.timeLocked).map(row=>row.stopId)]);
  const positions=new Map(day.map((row,i)=>[row.stopId,{row,i}]));
  const violation=(stops:TimedVisit[])=>stops.findIndex((stop,i)=>{
    const before=positions.get(stop.stopId)!;
    return (before.i!==i || before.row.time!==stop.time) && crossesVisitBoundary(before.row,stop,zone,now);
  });
  const rows=next?[...day,next]:day;
  const original=await evaluate(rows,day.length,active,locked,manual,prior);
  const invalidOriginal=violation(original.stops);
  const order=rows.map((_,i)=>i);
  let matrixFailed=false,chosen=original;
  // A manually entered duration belongs only to its original ordered pair.
  // Never project it onto a different route or use it as a matrix cost.
  if(!manual.size)try{
    // Keep the last elapsed visit as the anchor of the remaining route.
    let anchor=0;
    while(anchor+1<day.length && elapsed.has(day[anchor].stopId) && elapsed.has(day[anchor+1].stopId))anchor++;
    for(const offset of routeWindows(day.length-anchor)){
      const start=offset+anchor;
      if(!active())throw Error('Cancelled');
      const end=Math.min(day.length,start+12);
      const current=assignSlots(rows,order);
      const local=await windowOrder(current.slice(start,end),current[end],active,locked,day.at(-1)!.stopId);
      const changes=local.map(i=>order[start+i]);
      order.splice(start,changes.length,...changes);
    }
    if(order.some((id,i)=>id!==i)){
      const proposed=await evaluate(assignSlots(rows,order),day.length,active,locked,manual,prior);
      if(!proposed.issue && proposed.failed<0 && violation(proposed.stops)<0 && (invalidOriginal>=0 || original.failed>=0 || !!original.issue ||
        Math.round(proposed.drive/60)+proposed.wait<Math.round(original.drive/60)+original.wait))chosen=proposed;
    }
  }catch(error){
    if(!active() || !routeGuard)throw error;
    matrixFailed=true;
  }
  const blocked=chosen===original && invalidOriginal>=0;
  const adjusted=!blocked && !chosen.issue && chosen.failed<0 && chosen.stops.some((s,i)=>s.stopId!==day[i].stopId || s.time!==day[i].time);
  return {...chosen,...(blocked && {stops:day,failed:invalidOriginal}),elapsed,blocked,
    originalLegs:original.measured,matrixFailed,before:original.drive,after:chosen.drive,improved:adjusted};
}
