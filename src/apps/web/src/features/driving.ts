import {roadLifetime} from './delayRoads';
import { onlineMaps } from '@/lib/mapServices';
import { useEffect, useEffectEvent, useState } from 'react';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

export type Point=[number,number];
export const modes=['auto','motorcycle','pedestrian'] as const;
export type Mode=typeof modes[number];
export const modeName={auto:'Ô tô',motorcycle:'Xe máy',pedestrian:'Đi bộ'};
export type Visit={title?:string;place?:CatalogPlace;day:string;stopId?:string;arrival?:{from:string;mode:Mode}};
export type Road={receivedAt?:number;source?:'OSRM'|'Valhalla';points:Point[];meters:number;seconds:number;offsets:Point};
type FileData=Omit<Road,'points'> & {delta:number[];from:Point;to:Point};
type Segment={from:Visit;to:Visit;road?:Road;mode?:Mode};
const cache=new Map<string,Promise<Road>>();

export function decodeRoad(data:FileData,from:Point,to:Point):Road{
  const {meters,seconds,offsets,delta}=data;
  if(String(data.from)!==String(from)||String(data.to)!==String(to)||
    !Number.isFinite(meters)||meters<=0||!Number.isFinite(seconds)||seconds<=0||
    offsets.length!==2||!offsets.every(n=>Number.isFinite(n)&&n>=0)||
    delta.length<4 || delta.length%2)throw Error('Invalid route');
  const points:Point[]=[];
  let x=0,y=0;
  for(let i=0;i<delta.length;i+=2){
    x+=delta[i];y+=delta[i+1];
    if(!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(y)>9e6||Math.abs(x)>18e6)throw Error('Invalid geometry');
    points.push([x/1e5,y/1e5]);
  }
  return {meters,seconds,offsets,points};
}

// Use the built-in car routes only for the public catalog.
const catalog=new Set(['dai-noi','thien-mu','son-tra','hoi-an','ha-long','da-lat']);
export function hasOfflineRoute(a:string,b:string) {
  return a!==b && catalog.has(a) && catalog.has(b);
}
async function offline(a?:CatalogPlace,b?:CatalogPlace){
  if(!a?.coordinates||!b?.coordinates||![a.id,b.id].every(id=>/^[a-z0-9-]+$/.test(id)))return;
  const from=a.coordinates,to=b.coordinates;
  const file=a.id+'--'+b.id;
  const key=[file,...from,...to].join(':');
  if(!cache.has(key)){
    cache.set(key,fetch('/assets/routes/'+file+'.json',{signal:AbortSignal.timeout(12000)})
      .then(async res=>{
        if(!res.ok)throw Error('No route');
        return {...decodeRoad(await res.json(),from,to),source:'OSRM' as const,receivedAt:Date.now()};
      }).catch(error=>{cache.delete(key);throw error;}));
  }
  return cache.get(key);
}

const online=new Map<string,Promise<Road>>();
let nextRequest=0;
export function parseRoute(data:unknown):Road{
  const result=data as {code:string;routes:{geometry:{coordinates:Point[]};distance:number;duration:number}[];waypoints:{distance:number}[]};
  if(result?.code!=='Ok')throw Error('No route');
  const {geometry:{coordinates:points},distance:meters,duration:seconds}=result.routes[0];
  const offsets=result.waypoints.map(w=>Math.round(w.distance));
  if(!Array.isArray(points)||points.length<2||points.some(p=>!Array.isArray(p)||p.length!==2||
    !Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90)||
    !Number.isFinite(meters)||meters<=0||!Number.isFinite(seconds)||seconds<=0||
    offsets.length!==2||offsets.some(m=>!Number.isFinite(m)||m<0))throw Error('Invalid route');
  return {points,meters:Math.round(meters),seconds:Math.round(seconds),offsets:[offsets[0],offsets[1]]};
}
export async function routingRequest(body:string,active:()=>boolean,matrix=false){
  const delay=Math.max(0,nextRequest-Date.now());
  nextRequest=Date.now()+delay+1100;
  await new Promise(resolve=>setTimeout(resolve,delay));
  if(!active())throw Error('Obsolete request');
  const route=import.meta.env.VITE_ROUTING_URL || 'https://valhalla1.openstreetmap.de/route';
  const endpoint=matrix?(import.meta.env.VITE_MATRIX_URL || route.replace(/route\/?$/,'sources_to_targets')):route;
  const response=await fetch(endpoint+'?json='+encodeURIComponent(body),{
    credentials:'omit',referrerPolicy:'origin',headers:{'X-Client-Id':'heytripmate.me'},signal:AbortSignal.timeout(18000)
  });
  if(!response.ok)throw Error('Unavailable');
  return response.json();
}
export async function loadRoad(leg:Segment,active:()=>boolean):Promise<Road|undefined>{
  const a=leg.from.place,b=leg.to.place,mode=leg.mode??'auto';
  if(!a?.coordinates||!b?.coordinates)return;
  if(mode==='auto' && hasOfflineRoute(a.id,b.id))return offline(a,b);
  const locations=[a.coordinates,b.coordinates].map(([lat,lon])=>({lat,lon}));
  const body=JSON.stringify({locations,costing:mode,format:'osrm',shape_format:'geojson',units:'kilometers'});
  if(!online.has(body)){
    const request=async()=>{
      return {...parseRoute(await routingRequest(body,active)),source:'Valhalla' as const,receivedAt:Date.now()};
    };
    if(online.size>=64)online.delete(online.keys().next().value!);
    const task=request().catch(error=>{online.delete(body);throw error;});
    online.set(body,task);
    return task;
  }
  const cached=online.get(body);
  try{
    const road=await cached;
    if(road?.receivedAt!==undefined && Date.now()-road.receivedAt>=roadLifetime && active()){
      if(online.get(body)===cached)online.delete(body);
      return loadRoad(leg,active);
    }
    return road;
  }
  catch(error){
    if(active() && error instanceof Error && error.message==='Obsolete request')return loadRoad(leg,active);
    throw error;
  }
}

// Pair adjacent visits, including return trips. Never bridge a missing stop.
export function segments(visits:Visit[]):Segment[]{
  return visits.slice(1).flatMap((to,i)=>{
    const from=visits[i];
    if(from.place && (from.place.id===to.place?.id ||
      (from.place.coordinates && String(from.place.coordinates)===String(to.place?.coordinates))))return [];
    return [{from,to,...(to.arrival && to.arrival.from===from.stopId && {mode:to.arrival.mode})}];
  });
}
const empty:Segment[]=[];
// Re-prioritize only unstarted requests. Keep the displayed legs chronological
// and allow any in-flight request to finish when the user switches days.
export function nextLeg(queue:Segment[],day?:string){
  if(!day)return 0;
  const sameDay=queue.findIndex(leg=>leg.from.day===day && leg.to.day===day);
  if(sameDay>=0)return sameDay;
  return Math.max(0,queue.findIndex(leg=>leg.from.day===day || leg.to.day===day));
}
export function useDriving(visits?:Visit[],localOnly=false,preferredDay?:string){
  const currentDay=useEffectEvent(()=>preferredDay);
  localOnly = localOnly || !onlineMaps;
  const sequence=JSON.stringify(visits??[]);
  const [result,setResult]=useState<{sequence:string;legs:Segment[];pending:boolean}>();
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(sequence==='[]')return;
    let active=true;
    const legs=segments(JSON.parse(sequence));
    const run=async()=>{
      const queue=[...legs];
      while(queue.length){
        if(!active)return;
        const [leg]=queue.splice(nextLeg(queue,currentDay()),1);
        if(localOnly && ((leg.mode && leg.mode!=='auto') || !hasOfflineRoute(leg.from.place?.id??'',leg.to.place?.id??'')))continue;
        leg.road=await loadRoad(leg,()=>active).catch(()=>undefined);
        if(active && !localOnly)setResult({sequence,legs:legs.map(item=>({...item})),pending:queue.length>0});
      }
      if(active && (!legs.length || localOnly)){
        // Closing the map must not discard a route already computed for these exact stops.
        setResult(previous=>previous?.sequence===sequence && !previous.pending ? previous : {sequence,legs,pending:false});
      }
    };
    const start=setTimeout(()=>void run(),0);
    return ()=>{active=false;clearTimeout(start);};
  },[sequence,retry,localOnly]);
  const ready=result?.sequence===sequence;
  return {legs:ready?result.legs:visits?segments(visits):empty,loading:!!visits && (!ready || result.pending),
    retry:()=>{setResult(undefined);setRetry(n=>n+1);}};
}

export function travelTime(seconds:number,language:string){
  const minutes=Math.max(1,Math.round(seconds/60));
  const hours=Math.floor(minutes/60),rest=minutes%60;
  const h=language==='en'?' h':' giờ',m=language==='en'?' min':' phút';
  return [hours?hours+h:'',rest?rest+m:''].filter(Boolean).join(' ');
}
export function distance(meters:number,language:string){
  return meters<1000?meters+' m':(meters/1000).toLocaleString(language||'vi',{maximumFractionDigits:1})+' km';
}
