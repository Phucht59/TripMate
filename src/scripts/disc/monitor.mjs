// One bounded listener per worker. A document update is not a new batching
// window. Keep the original wake time while the queue remains non-empty.
export function monitor(db,name,delay,run,errors){
  let timer,busy=false,closed=false,due,windowEnd,wakeAt,retryAt=0;
  function schedule(){
    if(closed || busy)return;
    if(due===undefined){
      clearTimeout(timer);
      windowEnd=wakeAt=undefined;
      return;
    }
    const now=Date.now();
    windowEnd??=now+delay;
    const next=Math.max(windowEnd,due+50,retryAt);
    if(next===wakeAt)return;
    clearTimeout(timer);
    wakeAt=next;
    timer=setTimeout(async()=>{
      wakeAt=undefined;
      if(closed || busy || due===undefined)return;
      if(Date.now()<next){schedule();return}
      busy=true;
      windowEnd=undefined;
      try{await run();retryAt=0}
      catch(e){errors.push(e.name);console.warn(name,e.name);retryAt=Date.now()+30000}
      finally{busy=false;schedule()}
    },Math.min(3600000,Math.max(0,next-now)));
  }
  const cancel=db.collection(name).where('due','>=',0).orderBy('due').limit(1).onSnapshot(snapshot=>{
    due=snapshot.docs[0]?.get('due');
    schedule();
  },e=>{errors.push(e.name);console.warn(name,e.name)});
  return ()=>{closed=true;clearTimeout(timer);cancel()};
}
