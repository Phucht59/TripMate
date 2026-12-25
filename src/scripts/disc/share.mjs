// Only private Node IPC between a local supervisor and its own forked workers.
// No socket, database, environment secret or web endpoint for session delivery.
import {delivery,connectDelivery} from '../../services/api/src/disc/delivery.ts';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {publicPool,connectPool,invalidate} from '../../services/api/src/disc/feed.ts';
import {policy} from '../../services/api/src/disc/rank.ts';
import {enabled} from '../../services/api/src/disc/outbox.ts';

export function supervise(child){
  if(!enabled() || !child.connected)throw Error('discovery supervisor requires local IPC');
  const {db}=getFirebaseAdmin();
  child.on('message',async msg=>{
    if(!child.connected)return;
    if(msg?.invalidatePool){invalidate(db);return}
    if(!msg?.delivery)return;
    const {id,method,args}=msg.delivery;
    try{
      if(!Array.isArray(args))throw Error('invalid message');
      if(method!=='pool' && !Object.hasOwn(delivery,method))throw Error('invalid method');
      const value=method==='pool'?await publicPool(db,policy.parse(args[0]),args[1]??undefined,args[2]??undefined):delivery[method](...args);
      if(child.connected)child.send({reply:id,value},()=>{});
    }catch{if(child.connected)child.send({reply:id,failed:true},()=>{})}
  });
}
export function joinSupervisor(){
  if(!enabled() || !process.send)throw Error('requires emulator worker');
  let sequence=0;
  const pending=new Map();
  process.on('message',msg=>{
    const task=pending.get(msg?.reply);
    if(task){if(msg.failed)task.fail();else task.done(msg.value)}
  });
  process.once('disconnect',()=>{for(const task of pending.values())task.fail()});
  function invoke(method,args){
    return new Promise((resolve,reject)=>{
      if(!process.connected || pending.size>=512)return reject(Error('delivery unavailable'));
      const id=++sequence;
      const finish=()=>{clearTimeout(timer);pending.delete(id)};
      const fail=()=>{finish();reject(Error('delivery unavailable'))};
      const timer=setTimeout(fail,3000);
      pending.set(id,{done(value){finish();resolve(value)},fail});
      process.send({delivery:{id,method,args}},error=>{if(error)fail()});
    });
  }
  connectPool((config,part,exclude)=>invoke('pool',[config,part,exclude]),()=>{
    if(process.connected)process.send({invalidatePool:true},()=>{});
  });
  connectDelivery(Object.fromEntries(Object.keys(delivery).map(method=>[method,(...args)=>invoke(method,args)])));
}
