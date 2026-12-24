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

import {totals,type Buckets} from './learning.ts';
// Compare the same slot across items. Equal slot weights avoid rewarding
// preferential placement. Missing slots contribute only their prior.
export function responseEvidence(buckets:Buckets|undefined,now:number){
  const all=totals(buckets,now);
  const rates=['top','rest'].map(slot=>{
    const n=totals(buckets,now,slot);
    return conversion({views:n.views,kept:n.converted-n.planned,planned:n.planned});
  });
  return {n:all.views,conversion:(rates[0]+rates[1])/2,
    engagement:all.views?rate(all.opens,all.views,.2):null};
}
