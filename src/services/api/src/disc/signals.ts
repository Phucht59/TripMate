const curves=[[45,25,20,10,0,0,0],[30,15,15,5,10,10,15],[20,10,10,5,15,10,30]];
export function weights(n:number,k=20){
  if(!Number.isFinite(n)||n<0 || !(k>0))throw new RangeError('samples');
  const t=2*n/(n+k);
  const i=t<1?0:1;
  return curves[i].map((x,j)=>(x+(t-i)*(curves[i+1][j]-x))/100);
}
export function rate(success:number,n:number,prior=.05,k=20){
  if(success<0 || success>n || !(k>0) || !(prior>=0 && prior<=1))throw new RangeError('rate');
  return (success+k*prior)/(n+k);
}
export type Stats={views:number;kept:number;planned:number};
export function conversion({views,kept,planned}:Stats){
  return Math.min(1,(rate(kept,views)+rate(planned,views,.01)*2)*6);
}
// Substitute the entire combined group, never add the same conversion again.
export function blend(values:(number|null)[],stats:Stats,normalized?:number){
  const w=weights(stats.views);
  if(w.length!==values.length)throw new RangeError('seven signals required');
  const input=[...values]; input[6]=normalized??conversion(stats);
  const have=w.reduce((t,v,i)=>t+(input[i]==null?0:v),0);
  return have?w.reduce((s,v,i)=>s+v*(input[i]??0),0)/have:0;
}

import {exchangeEnabled} from './exchange.ts';
import {day,lifetime,independentOpens,totals,type Buckets} from './learning.ts';
// Compare the same slot across items. Equal slot weights avoid rewarding
// preferential placement. Missing slots contribute only their prior.
export function responseEvidence(buckets:Buckets|undefined,now:number){
  const all=totals(buckets,now);
  const rates=['top','rest'].map(slot=>{
    const n=totals(buckets,now,slot);
    return conversion({views:n.views,kept:n.converted-n.planned,planned:n.planned});
  });
  const direct=(rates[0]+rates[1])/2;
  return {n:all.views,conversion:direct-Math.max(0,direct-.42)*(1-burstFactor(buckets,now,all.converted)),
    engagement:all.views?rate(independentOpens(buckets,now),all.views,.2):null};
}

// Only reduce a positive lift. No public accusation, no exclusion, no changes to counts.
export function burstFactor(buckets:Buckets|undefined,now:number,total=totals(buckets,now).converted){
  let exchange=0;
  const minutes=new Map<number,number>();
  for(const [id,bucket] of Object.entries(buckets??{})){
    if(Number(id.split('_')[0])<Math.floor((now-lifetime)/day))continue;
    exchange+=Math.min(Math.max(0,bucket.converted-bucket.planned),bucket.exchange??0);
    for(const [key,n] of Object.entries(bucket.minutes??{})){
      const at=Number(key)*60000;
      if(at<=now && at>now-lifetime)minutes.set(at,(minutes.get(at)??0)+n);
    }
  }
  const reciprocal=exchange>=3 && total>0 && exchangeEnabled()?1-.5*Math.min(1,exchange/total):1;
  if(total<12)return reciprocal;
  const peaks=new Map<number,number>();
  for(const [at,n] of minutes){
    // A dominant wave can straddle clock minutes. Each minute appears at
    // most once in each window. Never stack multiple reductions on one post.
    const adjacent=n+(at-60000>now-day?minutes.get(at-60000)??0:0);
    if(at>now-day && adjacent>=12 && adjacent>=.6*total)return .4;
    if(n<8)continue;
    const date=Math.floor(at/day);
    peaks.set(date,Math.max(peaks.get(date)??0,n));
  }
  // Repeated concentration is weaker evidence than one dominant live burst.
  // Do not count two slots or multiple peaks on one day as separate days.
  const clustered=[...peaks.values()].reduce((sum,n)=>sum+n,0);
  return Math.min(reciprocal,peaks.size>=3 && clustered>=.6*total?.55:1);
}

// Bounded, leave-one-out history in the already selected public sample.
// New contributors start neutral. Ignore other authors and future activity.
type Sample={id?:string;owner?:string;kind?:string;createdAt?:number;fingerprint?:string;buckets?:Buckets};
function contribution(r:Sample,now:number){
  const stats=totals(r.buckets,now);
  if(stats.views<5)return null;
  const value=rate(stats.converted,stats.views,.05,40);
  const lift=Math.max(-.25,Math.min(.25,(value-.05)*3));
  return lift>0?lift*burstFactor(r.buckets,now,stats.converted):lift;
}
export function contributorPrior(item:Sample,rows:Sample[],now:number,cache?:Map<Sample,number|null>){
  const seen=new Set<string>();
  let n=0,repeats=0,signal=0;
  for(const r of rows){
    if(!r.id || !r.createdAt || !item.createdAt || !item.owner || r.owner!==item.owner || r.kind!==item.kind || r.id===item.id ||
       r.createdAt>=item.createdAt || r.createdAt<now-30*day)continue;
    const fingerprint=r.fingerprint??r.id;
    if(seen.has(fingerprint) || item.fingerprint===fingerprint){repeats++;continue}
    seen.add(fingerprint);
    // Only the historical row's contribution is invariant. Eligibility,
    // duplicate detection and support still depend on the current item.
    let lift=cache?.get(r);
    if(lift===undefined){
      lift=contribution(r,now);
      cache?.set(r,lift);
    }
    if(lift===null)continue;
    signal+=lift;
    n++;
  }
  return Math.max(.25,Math.min(.75,.5+signal/(n+3)-Math.min(.12,Math.max(0,repeats-1)*.04)));
}
