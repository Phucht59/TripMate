// Offline scenario calculator. No catalog prices, credentials, or provider clients.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {z} from 'zod';
const qty=z.number().finite().nonnegative();
const ratio=qty.max(1);
const text=z.string().trim().min(1);
const tariff=z.object({
  cycle:z.enum(['day','month']),unit:qty.positive(),round:z.boolean(),
  remaining:qty,used:qty.default(0),
  tiers:z.array(z.object({to:qty.positive().nullable(),price:qty}).strict()).min(1),
}).strict().refine(t=>t.tiers.every(({to},i,a)=>i===a.length-1?to===null:to!==null && to>(a[i-1]?.to??0)));
export const units={
  keys:'SDK keys',results:'query documents',queries:'queries',reads:'billed document reads',
  writes:'writes',deletes:'deletes',index:'index entries scanned',listeners:'listener reads',
  dbStorage:'GB-month',mediaStorage:'GB-month',transforms:'distinct originals',transfer:'GB delivered',
  cached:'GB source cached',uncached:'GB source uncached',workerTransfer:'GB to worker',
  invocations:'calls',cpu:'CPU seconds',memory:'GB seconds',localModel:'images',optionalModel:'images simulated',
  logs:'GB',monitoring:'events',review:'minutes',fixed:'instance-months'
};
const name=z.enum(Object.keys(units));
const factors=z.object({perPage:qty.default(0),perPost:qty.default(0),perImage:qty.default(0),
  perComment:qty.default(0),perRevocation:qty.default(0),perBackfill:qty.default(0),perDay:qty.default(0)}).strict();
export const schema=z.object({
  plan:text,region:text,currency:text,vndPerUsd:qty.positive().optional(),asOf:z.iso.date(),days:qty.int().min(1).max(31),
  sharedFixed:qty.nullable(),oneTime:qty.nullable(),rates:z.partialRecord(name,tariff),
  assumptions:z.object({seen:qty.max(20),downloaded:qty,bytesEach:qty,workerBytes:qty,
    poolHit:ratio,eligible:ratio,reuse:ratio,selected:ratio,retry:ratio,uncertain:ratio,
    success:ratio,cacheHit:ratio.nullable(),dailyCap:qty.int().max(240),kept:ratio.nullable()}).strict(),
  overrides:z.partialRecord(name,factors)
}).strict();
const unknown='UNKNOWN';
const sum=values=>values.includes(unknown)?unknown:values.reduce((n,x)=>n+x,0);
const round=n=>n===unknown?n:Math.round(n*1e6)/1e6;
export function cost(t,n){
  if(!t || n===unknown)return n===0?0:unknown;
  const bill=q=>{
    let total=0,lower=0;
    for(const {to,price} of t.tiers){
      const units=Math.max(0,Math.min(q,to??Infinity)-lower)/t.unit;
      total+=(t.round?Math.ceil(units):units)*price;
      if(to===null || q<=to)break;
      lower=to;
    }
    return total;
  };
  return bill(t.used+Math.max(0,n-t.remaining))-bill(t.used);
}
export function invoice(t,daily){
  return t?.cycle==='day'?sum(daily.map(n=>cost(t,n))):cost(t,sum(daily));
}
export const scenarios={beta:[100,3,10,4,50],growth:[1000,4,100,5,500],high:[10000,5,1000,6,5000]};
// Retain the original six-image demand as a stress input. The new reference
// series uses five eligible images for the 150,000-image monthly comparison.
export function referenceMonth(){
  return [[9000,1200],[120000,15000],[1500000,150000]].map(([pages,images])=>({
    pages,images,ceiling:Math.min(images,30*240),coverage:Math.min(1,30*240/images),
    GB60:pages*10*60000/1e9,GB40:pages*10*40000/1e9,
  }));
}
export const stresses=['base','double','cold','comments','revoke','backfill','peak','retry','doubleTransfer'];
export function evaluate(config,scenario,mode,stress='base',bench){
  const a=config.assumptions;
  const [users,pages,posts,photos,comments]=scenarios[scenario];
  const days=Array.from({length:config.days},(_,i)=>{
    const factor=stress==='peak' && !i?10:1;
    const returned=users*pages*factor*a.success;
    const added=posts*factor;
    const notes=comments*factor*(stress==='comments'?10:1);
    const revoked=stress==='revoke' && !i?posts*10:0;
    const backlog=stress==='backfill' && !i?posts*30:0;
    const original=photos*(stress==='double'?2:1);
    const changed=(added+backlog)*Math.min(5,original)*a.eligible*(1-a.reuse)*a.selected;
    const attempts=changed*(stress==='retry'?2:1+a.retry);
    const local=mode==='A'?0:Math.min(a.dailyCap,attempts);
    const optional=mode==='C'?local*a.uncertain:0;
    const gb=returned*a.downloaded*a.bytesEach*(stress==='doubleTransfer'?2:1)/1e9;
    const hit=stress==='cold'?0:a.cacheHit;
    const quantities=Object.fromEntries(Object.keys(units).map(k=>[k,unknown]));
    Object.assign(quantities,{transfer:gb,cached:hit===null?unknown:gb*hit,
      uncached:hit===null?unknown:gb*(1-hit),transforms:0,workerTransfer:attempts*a.workerBytes/1e9,
      localModel:local,optionalModel:optional});
    if(bench){
      const cold=stress==='cold'?1:1-a.poolHit;
      for(const k of ['keys','queries','results'])quantities[k]=returned*(cold*bench.cold[k]+(1-cold)*bench.warm[k]);
    }
    for(const [k,v] of Object.entries(config.overrides)){
      quantities[k]=v.perDay+returned*v.perPage+added*v.perPost+attempts*v.perImage+notes*v.perComment+
        revoked*v.perRevocation+backlog*v.perBackfill;
    }
    return {quantities,returned,eligible:(added+backlog)*Math.min(5,original)*a.eligible,
      reused:(added+backlog)*Math.min(5,original)*a.eligible*a.reuse,
      selected:changed,unserved:attempts-local,seen:returned*a.seen,added,photos:original*added,comments:notes,backlog,revoked,attempts,
      kept:a.kept===null?unknown:returned*a.kept};
  });
  const quantities={},increment={};
  for(const k of Object.keys(units)){
    const series=days.map(x=>x.quantities[k]);
    quantities[k]=round(sum(series));
    increment[k]=round(invoice(config.rates[k],series));
  }
  const total=k=>round(sum(days.map(x=>x[k])));
  const activity=Object.fromEntries(['returned','seen','added','photos','comments','revoked','backlog','eligible','reused','selected','attempts','unserved','kept'].map(k=>[k,total(k)]));
  const recurring=sum(Object.entries(increment).filter(([k])=>!['keys','queries','results','transfer','index'].includes(k)).map(([,v])=>v));
  const per=(value,n,by)=>n===unknown||!n||value===unknown?unknown:round(value*by/n);
  const normalize=value=>({per1000Seen:per(value,activity.seen,1000),per1000Pages:per(value,activity.returned,1000),
    per1000Images:per(value,activity.photos,1000),per100Posts:per(value,activity.added,100),perKept:per(value,activity.kept,1)});
  const rate=config.vndPerUsd;
  const usd=recurring===unknown?unknown:config.currency==='USD'?recurring:config.currency==='VND' && rate?recurring/rate:unknown;
  const vnd=recurring===unknown?unknown:config.currency==='VND'?recurring:config.currency==='USD' && rate?recurring*rate:unknown;
  return {scenario,mode,stress,activity,quantities,commercialRequests:0,usd:normalize(usd),vnd:normalize(vnd),increment,recurring:round(recurring),money:normalize(recurring),
    transferGB:normalize(quantities.transfer),inferences:normalize(quantities.localModel)};
}
function benchmark(mode){
  try{
    const file=new URL('../../../docs/discovery-after-m12/measure-'+(mode==='A'?'a':'b')+'/report.json',import.meta.url);
    const data=JSON.parse(readFileSync(file,'utf8'));
    return Object.fromEntries(data.runs.filter(x=>x.width===390).map(x=>[x.pass,x.explore.sdk]));
  }catch(e){if(e.code==='ENOENT')return;throw e}
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const config=schema.parse(JSON.parse(readFileSync(process.argv[2]??new URL('costs.json',import.meta.url),'utf8')));
  const results=[];
  for(const mode of ['A','B','C']){
    const bench=benchmark(mode);
    for(const scenario of Object.keys(scenarios))for(const stress of stresses)results.push(evaluate(config,scenario,mode,stress,bench));
  }
  console.log(JSON.stringify({units,config,reference:referenceMonth(),results},null,2));
}
