import {binary} from './order.generated.ts';
import type {Prepared} from './community-window.ts';

// The only ABI is a fixed input of 24 x 48 bytes and 24 output indices.
// No user text, account IDs or permissions cross this boundary.
const limit=24;
function createOrderer(){
  const module=new WebAssembly.Module(Buffer.from(binary,'base64'));
  const {input,order,memory}=new WebAssembly.Instance(module).exports;
  if(!(memory instanceof WebAssembly.Memory) || typeof input!=='function' || typeof order!=='function')
    throw Error('Invalid order module');
  const offset=input();
  const scores=new Float64Array(memory.buffer,offset,limit*6);
  const fields=new Uint32Array(memory.buffer,offset,limit*12);
  return {order,scores,fields,memory};
}
let engine:ReturnType<typeof createOrderer>|null|undefined;
function label(ids:Map<string,number>,value:string){
  const prior=ids.get(value);
  if(prior!==undefined)return prior;
  const id=ids.size;
  ids.set(value,id);
  return id;
}
function mask(ids:Map<string,number>,values:readonly string[]){
  let bits=0;
  for(const value of values)bits|=1<<label(ids,value);
  return bits;
}

// Synchronous and non-reentrant. Copy out a permutation, never a view into
// the reusable buffer. Overflow, unsupported hosts and traps use the TS path.
export function numericOrder(items:readonly Prepared[]):number[]|undefined{
  const n=items.length;
  if(!n || n>limit || engine===null)return;
  try{
    const {scores,fields,order,memory}=engine??=createOrderer();
    const authors=new Map<string,number>(),labels=new Map<string,number>();
    const places=new Map<string,number>(),cities=new Map<string,number>(),topics=new Map<string,number>();
    for(let i=0;i<n;i++){
      const item=items[i],j=i*12;
      scores[i*6]=item.score;
      fields[j+2]=label(authors,item.row.author.handle);
      fields[j+3]=item.lead?label(labels,item.lead)+1:0;
      fields[j+4]=item.fingerprint?label(labels,item.fingerprint)+1:0;
      fields[j+5]=item.row.trip?label(labels,item.row.trip.id)+1:0;
      fields[j+6]=label(labels,item.formatted);
      fields[j+7]=(item.promotion?1:0)|(item.row.editorial?2:0);
      fields[j+8]=item.places[0]?1<<label(places,item.places[0]):0;
      fields[j+9]=mask(places,item.places);
      fields[j+10]=mask(cities,item.cities);
      fields[j+11]=mask(topics,item.topics);
    }
    if(places.size>32 || cities.size>32 || topics.size>32)return;
    const ptr=order(n);
    if(!ptr)throw Error('Invalid order');
    const indices=new Uint8Array(memory.buffer,ptr,n);
    const result:number[]=[];
    let seen=0;
    for(const index of indices){
      if(index>=n || (seen & (1<<index)))throw Error('Invalid permutation');
      result.push(index);
      seen|=1<<index;
    }
    return result;
  }catch{
    engine=null;
    return;
  }
}
