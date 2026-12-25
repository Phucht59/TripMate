import {fork} from 'node:child_process';
import {enabled} from '../../services/api/src/disc/outbox.ts';
import {supervise} from './share.mjs';

// The first reader lives in the preview server. The second is isolated.
// Keep all writes on the preview server so they invalidate its candidate pool.
export async function parallelReads(local){
  if(!enabled() || process.env.TRIPMATE_STAGE!=='preview')throw Error('emulator preview only');
  const child=fork(new URL('./reader.mjs',import.meta.url),[],{windowsHide:true});
  supervise(child);
  const pending=new Map();
  let sequence=0,remote=false;
  child.on('message',msg=>{
    if(msg?.response)pending.get(msg.response)?.(msg);
  });
  child.on('exit',()=>{for(const finish of pending.values())finish()});
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('preview reader timeout')),20000);
    child.once('message',msg=>{
      clearTimeout(timer);
      if(msg.ready)resolve();else reject(Error('preview reader not ready'));
    });
    child.once('exit',()=>{clearTimeout(timer);reject(Error('preview reader exited'))});
  });
  return async function read(req,...args){
    const {pathname,search,searchParams}=new URL(req.url);
    if(req.method!=='GET' || !(pathname==='/v1/discovery' || pathname==='/v1/discovery/admin' ||
      pathname==='/v1/community' && searchParams.get('mode')==='discovery' ||
      pathname==='/v1/guides' && searchParams.has('discovery')))return local(req,...args);
    remote=!remote;
    if(!remote || !child.connected || pending.size>=128)return local(req,...args);
    const reply=await new Promise(resolve=>{
      const id=++sequence;
      const finish=value=>{pending.delete(id);clearTimeout(timer);resolve(value)};
      const timer=setTimeout(finish,10000);
      pending.set(id,finish);
      child.send({read:{id,path:pathname+search,headers:[...req.headers]}},err=>{if(err)finish()});
    });
    if(!reply || reply.failed)return local(req,...args);
    const headers=new Headers(reply.headers);
    headers.set('X-TripMate-Preview','second');
    return new Response(reply.body,{headers,status:reply.status});
  };
}
