type Notice={type?:unknown;createdAt?:unknown;status?:unknown;uid?:unknown};
export const reportLimit=40;

// One status per source. Report text, accounts and timing stay off the wire.
// Saturation is explicit: never treat a truncated result as a clean review.
export function reportStatus(rows:Notice[],kind:'post'|'guide',owner:string,created:number,now:number){
  if(rows.length>reportLimit)return 'partial';
  const first=new Map<string,number>();
  for(const r of rows){
    if(r.type!==kind || r.status!=='requested' || typeof r.createdAt!=='number' ||
       !Number.isFinite(r.createdAt) || r.createdAt<created || r.createdAt>now ||
       typeof r.uid!=='string' || !r.uid || r.uid===owner)continue;
    first.set(r.uid,Math.min(first.get(r.uid)??Infinity,r.createdAt));
  }
  const times=[...first.values()].sort((a,b)=>a-b);
  for(let i=3;i<times.length;i++)if(times[i]-times[i-3]<=600000)return 'clustered';
  return times.length?'pending':'none';
}
