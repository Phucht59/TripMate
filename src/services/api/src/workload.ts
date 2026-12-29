// In-memory, per process. The only outbound operation is an aggregate log.
// Do not accept caller-defined labels or attach the request to these samples.
export const buckets=[100,250,500,1000,2000,5000];
export const components=['community','trips','inbox','discovery','catalog','media','other'] as const;
const sample=()=>({calls:0,errors:0,rejected:0,limited:0,latency:Array<number>(buckets.length+1).fill(0)});
function area(path:string):typeof components[number]{
  const root=path.split('/',4);
  if(root[1]!=='v1')return 'other';
  switch(root[2]){
    case 'community': case 'posts':return 'community';
    case 'trips':return 'trips';
    case 'inbox':return 'inbox';
    case 'discovery':return 'discovery';
    case 'places':case 'world':case 'guides':return 'catalog';
    case 'media':return 'media';
    default:return 'other';
  }
}
export function windowTotals(){
  return {
    requests:0,
    http:{} as Partial<Record<ReturnType<typeof area>,ReturnType<typeof sample>>>,
    pages:{batches:0,references:0,reused:0,errors:0},
    covers:{served:0,hits:0,lateHits:0,fileWaits:0,lookupMs:0,fileMs:0,checkMs:0,bytes:0},
    pool:{hits:0,misses:0,queries:0,returned:0,fallbacks:0},
    jobs:{batches:0,examined:0,failed:0,deferred:0,inferences:0,bytes:0,reused:0,coalesced:0,wakeErrors:0},
  };
}
type Totals=ReturnType<typeof windowTotals>;
type Batch={result:string;attempted?:number;reused?:number;bytes?:number};
export function workloadWindow(emit:(summary:Totals & {event:string;windowSeconds:number;latencyUpperMs:number[]})=>void,
  clock=()=>Date.now()){
  let start=clock(),totals=windowTotals();
  function flush(){
    const now=clock();
    if(now-start<60000 && totals.requests<256)return;
    const previous=totals,windowSeconds=Math.max(0,Math.round((now-start)/1000));
    totals=windowTotals();
    start=now;
    // An unavailable log sink must never turn a successful write into a 503.
    try{emit({...previous,event:'ops.window',windowSeconds,latencyUpperMs:[...buckets]})}catch{ /* best effort */ }
  }
  return {
    http(path:string,status:number,elapsed:number){
      if(!Number.isFinite(elapsed))return;
      const row=totals.http[area(path)]??=sample();
      const bucket=buckets.findIndex(limit=>elapsed<=limit);
      row.latency[bucket===-1?buckets.length:bucket]++;
      row.calls++;
      if(status>=500)row.errors++;
      else if(status>=400)row.rejected++;
      if(status===429)row.limited++;
      totals.requests++;
      flush();
    },
    page(size:number,ok:boolean){
      totals.pages.batches++;
      totals.pages.references+=size;
      if(!ok)totals.pages.errors++;
    },
    reuse(){totals.pages.reused++},
    // Headers have already gone out. Count aggregate work behind the
    // initial JSON frame, without a post, viewer, URL or other label.
    cover(hit:boolean,waited:boolean,lookupMs:number,fileMs:number,checkMs:number,bytes:number,late=false){
      if(![lookupMs,fileMs,checkMs,bytes].every(n=>Number.isFinite(n) && n>=0))return;
      const row=totals.covers;
      row.served++;
      if(hit)row.hits++;
      if(hit && late)row.lateHits++;
      if(waited)row.fileWaits++;
      row.lookupMs+=Math.round(lookupMs);
      row.fileMs+=Math.round(fileMs);
      row.checkMs+=Math.round(checkMs);
      row.bytes+=bytes;
    },
    pool(hit:boolean){
      if(hit)totals.pool.hits++;
      else totals.pool.misses++;
    },
    queries(count:number,returned:number,fallback:boolean){
      totals.pool.queries+=count;
      totals.pool.returned+=returned;
      if(fallback)totals.pool.fallbacks++;
    },
    batch(rows:Batch[]){
      totals.jobs.batches++;
      for(const row of rows){
        totals.jobs.examined++;
        if(row.result==='failed')totals.jobs.failed++;
        if(row.result==='deferred'||row.result==='retry'||row.result==='partial')totals.jobs.deferred++;
        totals.jobs.inferences+=row.attempted??0;
        totals.jobs.reused+=row.reused??0;
        totals.jobs.bytes+=row.bytes??0;
      }
      flush();
    },
    coalesced(){totals.jobs.coalesced++},
    wakeError(){totals.jobs.wakeErrors++;flush()},
  };
}

// A shared reader can be called repeatedly for a single page. Count requested
// references, not a Firestore bill: other readers, retries and indexes differ.
export const workload=process.env.TRIPMATE_ENV && !process.env.FIRESTORE_EMULATOR_HOST &&
  process.env.TRIPMATE_OPS!=='off'?workloadWindow(row=>console.info(JSON.stringify(row))):undefined;
