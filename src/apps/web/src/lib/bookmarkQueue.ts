import {api,TripMateError} from './api';

// Only coalesce simultaneous reads made by visible discovery tiles. No
// response cache, cross-session identifiers or permission decisions.
type Choice={kind:string;id:string};
type Entry={item:Choice;path:string;resolve:(value:boolean)=>void;reject:(reason:unknown)=>void};
const pending=new Map<number,Entry[]>();
const direct=async(path:string,generation:number)=>Boolean(await api(path,{generation,bookmarkOnly:true}));

async function deliver(generation:number,batch:Entry[]){
  if(batch.length>1){
    try{
      const response=await api<{values:boolean[]}>('/v1/saved/markers',{
        generation,method:'POST',body:{items:batch.map(row=>row.item)},
      });
      const values=response?.values;
      if(!Array.isArray(values) || values.length!==batch.length || values.some(v=>typeof v!=='boolean')){
        throw new Error('Invalid bookmark response');
      }
      batch.forEach((entry,index)=>entry.resolve(values[index]));
      return;
    }catch(error){
      // Only an older API missing this route can fall back. Never amplify
      // a network failure or use a different path to retry a denial.
      if(!(error instanceof TripMateError && [404,405].includes(error.status))){
        batch.forEach(row=>row.reject(error));
        return;
      }
    }
  }
  for(const row of batch)void direct(row.path,generation).then(row.resolve,row.reject);
}

export function readBookmark(path:string,generation:number,grouped:boolean){
  const match=grouped && /^\/v1\/saved\/(guide|place|post)\/([A-Za-z0-9_-]{1,128})$/.exec(path);
  if(!match)return direct(path,generation);
  const queue=pending.get(generation)??[];
  if(!queue.length){
    pending.set(generation,queue);
    setTimeout(()=>{
      pending.delete(generation);
      for(let i=0;i<queue.length;i+=30)void deliver(generation,queue.slice(i,i+30));
    },0);
  }
  return new Promise<boolean>((resolve,reject)=>{
    queue.push({path,item:{kind:match[1],id:match[2]},resolve,reject});
  });
}
