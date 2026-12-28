import type {Firestore} from 'firebase-admin/firestore';

export const wakeInterval=5*60_000;
export const retryInterval=30_000;

export async function wakeIfDue(db:Firestore,run:()=>Promise<unknown>){
  const ref=db.doc('discCheckpoints/wake');
  const reservation=await db.runTransaction(async tx=>{
    const prior=await tx.get(ref);
    const now=Date.now();
    if((prior.get('next')??0)>now)return null;
    const next=now+wakeInterval;
    tx.set(ref,{next});
    return next;
  });
  if(reservation===null)return;
  try{
    await run();
  }catch(error){
    // A newer worker may have advanced the checkpoint. A failed recovery
    // write is safe: the original five-minute reservation still expires.
    await db.runTransaction(async tx=>{
      const prior=await tx.get(ref);
      const retry=Date.now()+retryInterval;
      if(prior.get('next')===reservation && retry<reservation)tx.update(ref,{next:retry});
    }).catch(()=>undefined);
    throw error;
  }
}

// Group writes on a warm instance without sharing the content or request.
// schedule() makes jobs eligible after 500ms. A burst that cannot fit a
// two-job pass, or arrives too late for that query, gets one trailing pass.
// Further jobs remain in Firestore for the next writer or scheduled sweep.
export function writePump(run:()=>Promise<unknown>){
  type Burst={changes:number;last:number};
  let active:Burst|undefined;
  const wait=()=>new Promise<void>(resolve=>setTimeout(resolve,750));
  async function pump(burst:Burst){
    try{
      await wait();
      const trailing=burst.changes>2 || Date.now()-burst.last<500;
      burst.changes=0;
      await run();
      if(trailing || burst.changes>0){
        await wait();
        active=undefined;
        await run();
      }
    }finally{
      if(active===burst)active=undefined;
    }
  }
  return ()=>{
    if(active){
      active.changes++;
      active.last=Date.now();
      return;
    }
    active={changes:1,last:Date.now()};
    return pump(active);
  };
}

// A completed bootstrap cursor is monotone for epoch zero. Cache only that
// fact, not the policy, personal data or partial work. Explicit admin/daily
// maintenance always rechecks both cursors, including after a restore.
export function bootstrapPass(){
  type Kind='post'|'guide';
  const complete=new Map<Kind,number>();
  return async function sweep(read:(kind:Kind)=>Promise<{done:boolean;queued:number}>,force=false){
    let queued=0;
    for(const kind of ['post','guide'] as const){
      if(!force && Date.now()<(complete.get(kind)??0))continue;
      const result=await read(kind);
      queued+=result.queued;
      if(result.done)complete.set(kind,Date.now()+3600000);
      else complete.delete(kind);
    }
    return queued;
  };
}
