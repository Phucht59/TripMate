import {randomBytes} from 'node:crypto';
import type {Display,Pointer} from './learning.ts';
import {issueBoundary,readBoundary} from './tickets.ts';
import {enabled,live} from './outbox.ts';

export const token=()=>randomBytes(18).toString('hex');
// A small ordinal links a dominant author's pointers within one order.
// It carries no identity or permission and is stripped before display attribution.
type OrderedPointer=Pointer & {authorSlot?:number};
type Order={served?:number[];scope:string;stamp:string;expires:number;ordered:OrderedPointer[];fallback:boolean};
type Cursor={scope:string;stamp:string;index:number};
type Boundary={scope:string;after:string;expires:number};
type Surface='search'|'admin';
export const validMs=900000;
const sessionMs=300000;
const displayCeiling=131072;
const validCapacity=(size:number)=>Number.isSafeInteger(size) && size>=20 && size<=displayCeiling;
function put<T>(map:Map<string,T>,key:string,value:T,limit:number){
  map.set(key,value);
  while(map.size>limit)map.delete(map.keys().next().value!);
}

// Pointers only. Never store a personalized page, a media URL or a permission decision.
// Each method runs synchronously in the owner process, including first-publisher wins.
export function deliveryCache(clock=()=>Date.now(),capacity=16384){
  if(!validCapacity(capacity))throw RangeError('display capacity');
  // A page of 20 opens a five-minute order and up to 20 fifteen-minute displays.
  const orderLimit=Math.max(256,Math.ceil(capacity/64));
  // Under sustained load avoid retaining every object and string fragment in
  // the request graphs. Only simple, server-created data is stored here.
  const packed=capacity>16384;
  type StoredOrder=Omit<Order,'ordered'> & {ordered:OrderedPointer[]|string};
  const orders=new Map<string,StoredOrder>();
  const cursors=new Map<string,Cursor>();
  const boundaries={admin:new Map<string,Boundary>(),search:new Map<string,Boundary>()};
  const displays=new Map<string,Display|{at:number;data:string}>();
  function read(key:string){
    const row=displays.get(key);
    return row && 'data' in row?JSON.parse(row.data) as Display:row;
  }
  const rates=new Map<string,{until:number;n:number}>();
  function sweep(now:number){
    for(const [key,d] of displays)if(now-d.at>validMs)displays.delete(key);
    for(const [key,o] of orders)if(o.expires<=now)orders.delete(key);
    for(const [key,c] of cursors)if(orders.get(c.scope)?.stamp!==c.stamp)cursors.delete(key);
    for(const map of Object.values(boundaries))for(const [key,b] of map)if(b.expires<=now)map.delete(key);
    for(const [key,r] of rates)if(r.until<=now)rates.delete(key);
  }
  let nextSweep=0;
  function lookup(scope:string){
    const now=clock();
    if(now>=nextSweep){sweep(now);nextSweep=now+60000}
    const order=orders.get(scope);
    if(!order || order.expires<=now)return null;
    const ordered=typeof order.ordered==='string'?JSON.parse(order.ordered) as OrderedPointer[]:order.ordered;
    return {...order,ordered};
  }
  return {
    sweep,
    resume(scope:string,cursor?:string){
      const order=lookup(scope);
      if(!order)return null;
      const pos=cursor?cursors.get(cursor):null;
      if(cursor && (!pos || pos.scope!==scope || pos.stamp!==order.stamp))return null;
      return {order,index:pos?.index??0};
    },
    publish(scope:string,ordered:OrderedPointer[],fallback:boolean){
      const prior=lookup(scope);
      if(prior)return prior;
      const order={scope,ordered,fallback,stamp:token(),expires:clock()+sessionMs};
      put(orders,scope,packed?{...order,ordered:JSON.stringify(ordered)}:order,orderLimit);
      return order;
    },
    deliver(rows:[string,Display][],next:Cursor|null,exposure?:{scope:string;stamp:string;slots:number[]}){
      if(exposure){
        const o=orders.get(exposure.scope);
        if(o && o.stamp===exposure.stamp)o.served=[...new Set([...(o.served??[]),...exposure.slots])];
      }
      for(const [key,value] of rows)put(displays,key,packed?{at:value.at,data:JSON.stringify(value)}:value,capacity);
      if(!next)return null;
      const key=token();
      put(cursors,key,next,2048);
      return key;
    },
    admit(uid:string,keys:string[]){
      const now=clock(),prior=rates.get(uid);
      const bucket=prior && prior.until>now?prior:{until:now+60000,n:0};
      bucket.n+=keys.length;
      put(rates,uid,bucket,4096);
      if(bucket.n>120)return null;
      return keys.map(key=>{
        const d=read(key);
        return d && d.uid===uid && now-d.at>=1000 && now-d.at<=validMs?d:null;
      });
    },
    matches(key:string,uid:string,kind:string,id:string){
      const d=read(key);
      return !!d && d.uid===uid && d.entry.kind===kind && d.entry.id===id && clock()-d.at<=validMs;
    },
    boundary(surface:Surface,scope:string,after:string|null){
      if(!after)return null;
      if(live())return issueBoundary(surface,scope,after,clock());
      const key=token();
      put(boundaries[surface],key,{scope,after,expires:clock()+sessionMs},surface==='admin'?256:2048);
      return key;
    },
    after(surface:Surface,scope:string,cursor:string){
      if(live())return readBoundary(surface,scope,cursor,clock());
      const pos=boundaries[surface].get(cursor);
      return pos && pos.scope===scope && pos.expires>clock()?pos.after:null;
    },
  };
}

type Cache=ReturnType<typeof deliveryCache>;
type Delivery={ [K in keyof Cache]:(...args:Parameters<Cache[K]>)=>ReturnType<Cache[K]>|Promise<ReturnType<Cache[K]>> };
const configured=Number(process.env.TRIPMATE_DISC_DISPLAYS);
export const displayCapacity=enabled() && validCapacity(configured)?configured:16384;
export let delivery:Delivery=deliveryCache(undefined,displayCapacity);
// Optional local IPC adapter installed at startup by a supervised emulator worker.
export function connectDelivery(adapter:Delivery){
  if(!enabled() || !process.send)throw Error('requires an isolated emulator child');
  delivery=adapter;
}
