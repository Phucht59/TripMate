import {api, TripMateError} from './api';
import {useSession} from './session';

type Slot={
  path:string; generation:number; signal:AbortSignal; postId:string; mediaId:string;
  accept:(file:Blob)=>void; reject:(err:unknown)=>void;
};
const pending=new Map<number,Slot[]>();
const single=(s:Pick<Slot,'path'|'signal'|'generation'>)=>api<Blob>(s.path,{binary:true,generation:s.generation,signal:s.signal});
const aborted=()=>new DOMException('Aborted','AbortError');

// Read at most the small framing line, not a copy of the entire image set.
// Reject malformed or truncated frames before handing a single slot to a tile.
export async function splitPreviews(data:Blob,count:number){
  const prefix=new Uint8Array(await data.slice(0,64).arrayBuffer());
  const end=prefix.indexOf(10);
  if(end<=0)throw Error('Missing preview header');
  const sizes:unknown=JSON.parse(new TextDecoder().decode(prefix.subarray(0,end)));
  if(!Array.isArray(sizes) || sizes.length!==count ||
    sizes.some(n=>!Number.isSafeInteger(n)||n< -1||n>600*1024))throw Error('Invalid preview lengths');
  let at=end+1;
  const files=sizes.map((n:number)=>{
    if(n===-1)return 'single' as const;
    if(n===0)return null;
    const start=at;
    at+=n;
    return data.slice(start,at,'image/webp');
  });
  if(at!==data.size)throw Error('Truncated preview data');
  return files;
}

async function send(slots:Slot[],generation:number){
  const live=slots.filter(s=>!s.signal.aborted && useSession.getState().generation===generation);
  for(const s of slots)if(!live.includes(s))s.reject(aborted());
  if(!live.length)return;
  if(live.length===1)return void single(live[0]).then(live[0].accept,live[0].reject);
  const controller=new AbortController();
  const cancel=()=>{if(live.every(s=>s.signal.aborted))controller.abort()};
  for(const s of live)s.signal.addEventListener('abort',cancel,{once:true});
  try{
    const packet=await api<Blob>('/v1/saved/previews',{method:'POST',binary:true,signal:controller.signal,generation,
      body:{items:live.map(({postId,mediaId})=>({postId,mediaId}))}});
    const files=await splitPreviews(packet,live.length);
    live.forEach((s,index)=>{
      const file=files[index];
      if(s.signal.aborted || useSession.getState().generation!==generation)s.reject(aborted());
      else if(!file)s.reject(new TripMateError(404,'unavailable'));
      else if(file==='single')void single(s).then(s.accept,s.reject);
      else s.accept(file);
    });
  }catch(error){
    for(const s of live){
      if(!s.signal.aborted && error instanceof TripMateError && [404,405].includes(error.status))
        void single(s).then(s.accept,s.reject);
      else s.reject(error);
    }
  }finally{
    for(const s of live)s.signal.removeEventListener('abort',cancel);
  }
}

export function savedPhoto(path:string,generation:number,signal:AbortSignal){
  const match=path.match(/^\/v1\/posts\/([\w-]+)\/media\/([\w-]+)$/);
  if(!match)return single({path,generation,signal});
  return new Promise<Blob>((accept,reject)=>{
    let group=pending.get(generation);
    if(!group){
      const queue:Slot[]=[];
      pending.set(generation,queue);
      group=queue;
      window.setTimeout(()=>{
        pending.delete(generation);
        while(queue.length)void send(queue.splice(0,6),generation);
      },12);
    }
    group.push({path,generation,signal,postId:match[1],mediaId:match[2],accept,reject});
  });
}
