// Offline benchmark, Node only. Keep datasets and judgments outside Git.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
export const targets={personal:100,emotion:100,landscape:150,food:100,place:100,guide:100,spam:100,ambiguous:100,notice:50};
const id=z.string().regex(/^[a-zA-Z0-9_-]{1,96}$/);
const unique=ids=>ids.length===new Set(ids).size;
const sample=z.object({
  id,author:id,cluster:id,primary:z.enum(Object.keys(targets)),hard:z.boolean(),date:z.iso.date(),
  permitted:z.literal(true),licenseRef:id,body:z.string().max(20000),place:z.string().max(200),
  photos:z.array(z.string().regex(/^[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/)).max(105).refine(unique)
}).strict();
export const corpus=z.object({trainEnd:z.iso.date(),validationEnd:z.iso.date(),samples:z.array(sample).max(50000)})
  .strict().refine(c=>c.trainEnd<c.validationEnd && unique(c.samples.map(x=>x.id)));
const rating=z.union([z.number().int().min(0).max(4),z.literal('?')]);
const opinion=z.enum(['yes','no','?']);
const judgment=z.object({id,reviewer:id,suitable:opinion,spam:opinion,
  travel:rating,inspiration:rating,usefulness:rating,confidence:rating,
  topics:z.array(z.string().max(50)).max(10),surfaces:z.array(z.enum(['home','related','search','before','community','?'])).max(6),
  covers:z.union([z.literal('?'),z.array(z.number().int().min(1).max(105)).refine(unique)]),
  resolution:z.string().trim().min(8).max(500).optional()}).strict();
const lists=z.array(z.object({id,mode:id,scope:id,
  eligible:z.array(id).refine(unique),items:z.array(z.object({id,cover:z.number().int().positive().nullable()}).strict()).max(20)
}).strict()).refine(rows=>unique(rows.map(x=>x.mode+'|'+x.id)));
function check(condition,reason){if(!condition)throw Error(reason)}
export function prepare(raw,token=randomUUID){
  const data=corpus.parse(raw);
  const keys=new Map(),kept=[],excluded=[];
  // Drop the whole linked component spanning time intervals. Never move future content into training.
  const parent=data.samples.map((_,i)=>i);
  const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
  data.samples.forEach((r,i)=>{
    for(const key of ['author:'+r.author,'cluster:'+r.cluster,...r.photos.map(x=>'file:'+x)]){
      if(keys.has(key))parent[find(i)]=find(keys.get(key));
      else keys.set(key,i);
    }
  });
  const groups=new Map();
  data.samples.forEach((r,i)=>{
    const root=find(i),bucket=r.date<=data.trainEnd?'train':r.date<=data.validationEnd?'validation':'test';
    groups.set(root,groups.has(root) && groups.get(root)!==bucket?'excluded':bucket);
  });
  data.samples.forEach((r,i)=>{
    const split=groups.get(find(i));
    if(split==='excluded')excluded.push(r.id);
    else kept.push({...r,source:r.id,id:token(),split});
  });
  const blind=kept.map(({id,body,place,photos})=>({id,body,place,photos})).sort((a,b)=>a.id.localeCompare(b.id));
  const counts=Object.fromEntries(Object.entries(targets).map(([name,target])=>{
    const rows=kept.filter(r=>r.primary===name);
    return [name,{target,count:rows.length,test:rows.filter(r=>r.split==='test').length,missing:Math.max(0,target-rows.length)}];
  }));
  return {blind,kept,excluded,counts};
}
function rate(n,d){
  if(!d)return {n,d,value:null,interval:null};
  const p=n/d,z=1.96,t=1+z*z/d,center=(p+z*z/(2*d))/t,half=z*Math.sqrt(p*(1-p)/d+z*z/(4*d*d))/t;
  return {n,d,value:p,interval:[Math.max(0,center-half),Math.min(1,center+half)]};
}
export function evaluate(kept,raw,rankings){
  const map=new Map(kept.map(x=>[x.id,x]));
  const votes=new Map(),resolved=new Map(),pending=[];
  for(const v of z.array(judgment).parse(raw)){
    const r=map.get(v.id);check(r,'unknown sample');
    if(v.covers!=='?')check(v.covers.every(n=>n<=r.photos.length),'invalid cover');
    const group=votes.get(v.id)??[];
    check(!group.some(a=>a.reviewer===v.reviewer),'duplicate reviewer');
    votes.set(v.id,[...group,v]);
  }
  for(const row of kept){
    const group=votes.get(row.id)??[];
    const judges=group.filter(v=>!v.resolution),decision=group.filter(v=>v.resolution);
    check(decision.length<=1 && (!decision.length||judges.length>=2),'invalid arbitration');
    const selected=decision[0]??judges[0];
    const key=v=>JSON.stringify([v.suitable,v.spam,v.covers==='?'?'?':[...v.covers].sort()]);
    if(!selected || judges.length<(row.hard?2:1) || selected.suitable==='?' || selected.spam==='?' ||
        (row.photos.length>1 && selected.covers==='?') || (!decision.length && judges.some(v=>key(v)!==key(selected))))pending.push(row.id);
    else resolved.set(row.id,selected);
  }
  const results=new Map();
  for(const list of lists.parse(rankings)){
    check(list.eligible.every(k=>map.get(k)?.split==='test'),'outside test');
    check(list.items.every(x=>list.eligible.includes(x.id)),'candidate absent');
    const key=list.mode+'|'+list.scope;
    const r=results.get(key)??{lists:0,full:0,short:0,judged:0,good:0,spam:0,duplicate:0,covers:0,accepted:0,
      relevant:0,recalled:0,eligible:0,shown:0,missingVotes:0,byClass:{}};
    results.set(key,r);r.lists++;
    const seen=new Set(),clusters=new Set();
    const full=list.items.length===20;
    if(full)r.full++;else r.short++;
    for(const item of list.items){
      const row=map.get(item.id),v=resolved.get(item.id);
      check(item.cover===null || item.cover<=row.photos.length,'invalid predicted cover');
      if(clusters.has(row.cluster))r.duplicate++;
      clusters.add(row.cluster);
      const unique=!seen.has(item.id);seen.add(item.id);
      r.shown++;
      if(!v){r.missingVotes++;continue}
      r.judged++;
      if(v.suitable==='yes' && v.spam==='no' && unique)r.good++;
      if(v.spam==='yes')r.spam++;
      if(row.photos.length>1){
        r.covers++;
        if(v.covers.includes(item.cover))r.accepted++;
      }
    }
    for(const k of list.eligible){
      const v=resolved.get(k),name=map.get(k).primary;
      const group=r.byClass[name]??={eligible:0,judged:0,relevant:0,found:0};
      r.eligible++;group.eligible++;
      if(!v)continue;
      group.judged++;
      if(v.suitable!=='yes'||v.spam==='yes')continue;
      group.relevant++;r.relevant++;
      if(seen.has(k)){r.recalled++;group.found++}
    }
  }
  return {resolved:resolved.size,pending,results:Object.fromEntries([...results].map(([name,r])=>[name,{...r,
    precisionAt20:rate(r.good,r.lists*20),spam:rate(r.spam,r.judged),duplicates:rate(r.duplicate,r.shown),
    coverAccuracy:rate(r.accepted,r.covers),recall:rate(r.recalled,r.relevant),coverage:rate(r.judged,r.lists*20)}]))};
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const [, ,command,path,out,...files]=process.argv;
  const read=file=>JSON.parse(readFileSync(file,'utf8'));
  const write=(file,data)=>writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
  if(command==='prepare'){
    const {blind,...key}=prepare(read(path));
    write(out+'.key.json',key);write(out+'.blind.json',blind);
    console.log(key.counts);
  }else if(command==='score' && files.length){
    const [lists,...ballots]=files;
    write(out,evaluate(read(path).kept,ballots.flatMap(read),read(lists)));
  }else throw Error('prepare corpus.json prefix | score prefix.key.json output.json rankings.json ballot1.json ...');
}
