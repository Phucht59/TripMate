// Offline benchmark, Node only. Keep datasets and judgments outside Git.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {similarText} from '../../services/api/src/disc/text.ts';
import {contentSketch,linkText} from './isolation.mjs';
export const targets={personal:100,emotion:100,landscape:150,food:100,place:100,guide:100,spam:100,ambiguous:100,notice:50};
const id=z.string().regex(/^[a-zA-Z0-9_-]{1,96}$/);
const unique=ids=>ids.length===new Set(ids).size;
const sample=z.object({
  id,author:id,cluster:id,primary:z.enum(Object.keys(targets)),hard:z.boolean(),date:z.iso.date(),
  permitted:z.literal(true),licenseRef:id,body:z.string().max(20000),place:z.string().max(200),
  placeIds:z.array(id).max(12).refine(unique).optional(),lockCover:z.boolean().optional(),review:z.boolean().optional(),
  guide:z.object({title:z.string().min(1).max(120),tips:z.string().max(1200),
    itinerary:z.array(z.object({label:z.string().min(1).max(80),placeIds:z.array(id).min(1).max(12)}).strict()).min(1).max(14)}).strict().optional(),
  photos:z.array(z.string().regex(/^[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/)).max(105).refine(unique)
}).strict();
export const corpus=z.object({trainEnd:z.iso.date(),validationEnd:z.iso.date(),samples:z.array(sample).max(50000)})
  .strict().refine(c=>c.trainEnd<c.validationEnd && unique(c.samples.map(x=>x.id)));
const rating=z.union([z.number().int().min(0).max(4),z.literal('?')]);
const opinion=z.enum(['yes','no','?']);
const surface=z.enum(['home','related','search','before','community']);
const judgment=z.object({id,reviewer:id,suitable:opinion,spam:opinion,
  travel:rating,inspiration:rating,usefulness:rating,confidence:rating,
  topics:z.array(z.string().max(50)).max(10),surfaces:z.array(z.union([surface,z.literal('?')])).max(5).refine(x=>unique(x) && (!x.includes('?') || x.length===1)),
  covers:z.union([z.literal('?'),z.array(z.number().int().min(1).max(105)).refine(unique)]),
  resolution:z.string().trim().min(8).max(500).optional()}).strict();
const lists=z.array(z.object({id,mode:id,scope:id,surface:surface.optional(),
  eligible:z.array(id).refine(unique),items:z.array(z.object({id,cover:z.number().int().positive().nullable()}).strict()).max(20)
}).strict()).refine(rows=>unique(rows.map(x=>x.mode+'|'+x.scope+'|'+x.id)));
function check(condition,reason){if(!condition)throw Error(reason)}
export function prepare(raw,token=randomUUID,photoKeys=new Map()){
  const data=corpus.parse(raw);
  const keys=new Map(),kept=[],excluded=[];
  // Drop the whole linked component spanning time intervals. Never move future content into training.
  const parent=data.samples.map((_,i)=>i);
  const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
  data.samples.forEach((r,i)=>{
    for(const key of ['author:'+r.author,'cluster:'+r.cluster,...r.photos.map(x=>'file:'+(photoKeys.get(x)??x.toLowerCase()))]){
      if(keys.has(key))parent[find(i)]=find(keys.get(key));
      else keys.set(key,i);
    }
  });
  const text=linkText(data.samples,(a,b)=>{parent[find(a)]=find(b)});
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
  check(unique(kept.map(x=>x.id)) && kept.every(x=>id.safeParse(x.id).success),'invalid anonymous IDs');
  const blind=kept.map(({id,body,place,photos,guide})=>({id,body:guide?[guide.title,body,guide.tips,...guide.itinerary.map(d=>[d.label,...d.placeIds].join(' · '))].join('\n'):body,place,photos})).sort((a,b)=>a.id.localeCompare(b.id));
  const counts=Object.fromEntries(Object.entries(targets).map(([name,target])=>{
    const rows=kept.filter(r=>r.primary===name);
    return [name,{target,count:rows.length,test:rows.filter(r=>r.split==='test').length,missing:Math.max(0,target-rows.length)}];
  }));
  return {blind,kept,excluded,counts,trainEnd:data.trainEnd,validationEnd:data.validationEnd,
    isolation:{text,excludedComponents:[...groups.values()].filter(g=>g==='excluded').length}};
}

// Rebuild splits from the private key for scoring as well as ranking. A
// ranking file cannot make a training row eligible merely by naming it.
export function verifyKey(key){
  const {kept,trainEnd,validationEnd,images,pixelKeys,photoGroups}=key;
  const samples=kept.map(({source,split,...sample})=>sample);
  for(const r of kept){
    if(r.photos.length>1)check(r.lockCover!==undefined,'specify album lockCover');
    if(r.guide)check(!r.photos.length && !r.placeIds?.length,'inconsistent guide');
  }
  const names=new Set(samples.flatMap(r=>r.photos));
  const photos=new Map(),pixels=new Map(),files=new Map();
  for(const name of names){
    for(const field of [images,pixelKeys])if(field)check(/^[a-f0-9]{64}$/.test(field[name]),'incomplete image key');
    const group=photoGroups?.[name]??pixelKeys?.[name]??images?.[name]??name.toLowerCase();
    if(photoGroups)check(names.has(photoGroups[name]) && photoGroups[group]===group,'invalid photo group');
    for(const [field,seen] of [[images,files],[pixelKeys,pixels]])if(field){
      const token=field[name];
      check(!seen.has(token)||seen.get(token)===group,'inconsistent photo group');
      seen.set(token,group);
    }
    photos.set(name,group);
  }
  const verified=prepare({trainEnd,validationEnd,samples},undefined,photos);
  const splits=new Map(verified.kept.map(row=>[row.source,row.split]));
  check(unique(kept.map(r=>r.source)) && kept.every(r=>id.safeParse(r.source).success),'duplicate source');
  for(const r of kept){
    check(splits.has(r.id) && splits.get(r.id)===r.split,'unverified split');
  }
  return photos;
}
function rate(n,d){
  if(!d)return {n,d,value:null,interval:null};
  const p=n/d,z=1.96,t=1+z*z/d,center=(p+z*z/(2*d))/t,half=z*Math.sqrt(p*(1-p)/d+z*z/(4*d*d))/t;
  return {n,d,value:p,interval:[Math.max(0,center-half),Math.min(1,center+half)]};
}
const dimensions=['travel','inspiration','usefulness','confidence'];
export function evaluate(kept,raw,rankings,photos=new Map()){
  check(unique(kept.map(x=>x.id)) && kept.every(r=>r.permitted===true),'invalid key');
  const map=new Map(kept.map(x=>[x.id,x]));
  const votes=new Map(),resolved=new Map(),pending=[];
  const pendingReasons={unreviewed:0,insufficient:0,incomplete:0,disagreement:0};
  let adjudicated=0;
  const ratings=new Map();
  for(const v of z.array(judgment).parse(raw)){
    const r=map.get(v.id);check(r,'unknown sample');
    if(v.covers!=='?')check(v.covers.every(n=>n<=r.photos.length),'invalid cover');
    const group=votes.get(v.id)??[];
    check(!group.some(a=>a.reviewer.toLowerCase()===v.reviewer.toLowerCase()),'duplicate reviewer');
    votes.set(v.id,[...group,v]);
  }
  for(const row of kept){
    const group=votes.get(row.id)??[];
    const judges=group.filter(v=>!v.resolution),decision=group.filter(v=>v.resolution);
    check(decision.length<=1 && (!decision.length||judges.length>=2),'invalid arbitration');
    const selected=decision[0]??judges[0];
    const key=v=>JSON.stringify([v.suitable,v.spam,[...v.surfaces].sort(),row.photos.length>1 && !row.lockCover?(v.covers==='?'?'?':[...v.covers].sort()):null]);
    const active=decision.length?decision:judges;
    const incomplete=v=>v.suitable==='?' || v.spam==='?' || v.surfaces.includes('?') ||
      (v.suitable==='yes' && !v.surfaces.length) || dimensions.some(d=>v[d]==='?') ||
      (row.photos.length>1 && !row.lockCover && v.covers==='?');
    const reason=!selected?'unreviewed':judges.length<(row.hard?2:1)?'insufficient':
      active.some(incomplete)?'incomplete':active.some(v=>key(v)!==key(selected))?'disagreement':null;
    if(reason){pendingReasons[reason]++;pending.push(row.id);continue}
    if(decision.length)adjudicated++;
    resolved.set(row.id,selected);
    // Equal weight per item. Reviewer order cannot change the rating summary.
    ratings.set(row.id,Object.fromEntries(dimensions.map(d=>{
      const values=active.map(v=>v[d]);
      return [d,{average:values.reduce((a,b)=>a+b,0)/values.length,spread:Math.max(...values)-Math.min(...values)}];
    })));
  }
  const labelsByClass=Object.fromEntries(Object.entries(targets).map(([name,target])=>{
    const valid=kept.filter(row=>row.primary===name && resolved.has(row.id));
    const test=valid.filter(row=>row.split==='test');
    const scores=Object.fromEntries(dimensions.map(d=>{
      const values=test.map(row=>ratings.get(row.id)[d]);
      return [d,{n:values.length,mean:values.length?values.reduce((sum,r)=>sum+r.average,0)/values.length:null,
        spreadAtLeastTwo:values.filter(r=>r.spread>=2).length}];
    }));
    return [name,{target,resolved:valid.length,test:test.length,missing:Math.max(0,target-valid.length),scores}];
  }));
  const sketches=new Map(),results=new Map(),pools=new Map(),scopes=new Map(),populations=new Map();
  const relevant=(vote,where)=>vote.suitable==='yes' && vote.spam==='no' && vote.surfaces.includes(where);
  for(const list of lists.parse(rankings)){
    check(list.eligible.every(k=>map.get(k)?.split==='test'),'outside test');
    check(list.items.every(x=>list.eligible.includes(x.id)),'candidate absent');
    const where=surface.parse(list.surface??list.scope);
    const pool=list.scope+'|'+list.id;
    const signature=JSON.stringify([where,[...list.eligible].sort()]);
    check(!pools.has(pool) || pools.get(pool)===signature,'different eligible candidates');
    pools.set(pool,signature);
    if(!scopes.has(list.scope))scopes.set(list.scope,{where,modes:new Map()});
    const scope=scopes.get(list.scope);
    check(scope.where===where,'inconsistent surface');
    if(!scope.modes.has(list.mode))scope.modes.set(list.mode,new Map());
    const key=list.mode+'|'+list.scope;
    const r=results.get(key)??{lists:0,full:0,short:0,judged:0,good:0,spam:0,duplicate:0,covers:0,accepted:0,
      repeatedSlots:0,repeatedCovers:0,repeatedTexts:0,relevant:0,recalled:0,eligible:0,shown:0,missingVotes:0,missingEligible:0,noChoice:0,locked:0,empty:0,byClass:{}};
    results.set(key,r);r.lists++;
    const population=populations.get(key)??new Set();
    populations.set(key,population);
    for(const k of list.eligible)population.add(k);
    r.distinctEligible=population.size;
    const coverImages=new Set(),texts=[];
    const seen=new Set(),clusters=new Set(),prior=r.good;
    let unjudged=0;
    if(!list.items.length)r.empty++;
    const full=list.items.length===20;
    if(full)r.full++;else r.short++;
    for(const item of list.items){
      const row=map.get(item.id),v=resolved.get(item.id);
      check(item.cover===null || item.cover<=row.photos.length,'invalid predicted cover');
      if(row.lockCover && row.photos.length)check(item.cover===1,'locked cover changed');
      const file=item.cover===null?undefined:row.photos[item.cover-1];
      const image=file?(photos.get(file)??file.toLowerCase()):undefined;
      const repeated=image!==undefined && coverImages.has(image);
      if(repeated)r.repeatedCovers++;
      if(image!==undefined)coverImages.add(image);
      if(!sketches.has(item.id))sketches.set(item.id,contentSketch(row));
      const sketch=sketches.get(item.id);
      const repeatedText=sketch && texts.some(prior=>similarText(sketch,prior));
      if(repeatedText)r.repeatedTexts++;
      if(sketch)texts.push(sketch);
      if(repeated || repeatedText || clusters.has(row.cluster))r.duplicate++;
      clusters.add(row.cluster);
      const unique=!seen.has(item.id);seen.add(item.id);
      if(!unique)r.repeatedSlots++;
      r.shown++;
      if(!v){r.missingVotes++;continue}
      r.judged++;
      if(relevant(v,where) && unique)r.good++;
      if(v.spam==='yes')r.spam++;
      if(row.photos.length>1 && unique){
        if(row.lockCover){r.locked++;continue}
        if(!v.covers.length){r.noChoice++;continue}
        r.covers++;
        if(v.covers.includes(item.cover))r.accepted++;
      }
    }
    for(const k of list.eligible){
      const v=resolved.get(k),name=map.get(k).primary;
      const group=r.byClass[name]??={eligible:0,judged:0,relevant:0,found:0,missed:0,shown:0,spam:0};
      r.eligible++;group.eligible++;
      if(!v){r.missingEligible++;unjudged++;continue}
      group.judged++;
      if(seen.has(k)){group.shown++;if(v.spam==='yes')group.spam++}
      if(!relevant(v,where))continue;
      group.relevant++;r.relevant++;
      if(seen.has(k)){r.recalled++;group.found++}else group.missed++;
    }
    scope.modes.get(list.mode).set(list.id,unjudged?null:{good:r.good-prior,eligible:list.eligible});
  }
  const comparisons=[];
  for(const [scope,{modes}] of scopes){
    const names=[...modes.keys()].sort();
    for(const [i,left] of names.entries())for(const right of names.slice(i+1)){
      const a=modes.get(left),b=modes.get(right);
      const matched=[...a.keys()].filter(k=>a.get(k)!=null && b.get(k)!=null);
      // Exclude both overlapping lists. Keeping just the first would make
      // the result depend on the order in which the reviewer exported them.
      const seen=new Set(),overlap=new Set();
      for(const k of matched)for(const id of a.get(k).eligible){
        if(seen.has(id))overlap.add(id);
        seen.add(id);
      }
      const paired=matched.filter(k=>!a.get(k).eligible.some(id=>overlap.has(id)));
      const change=paired.reduce((sum,k)=>sum+b.get(k).good-a.get(k).good,0);
      comparisons.push({scope,left,right,paired:paired.length,overlapping:matched.length-paired.length,leftLists:a.size,rightLists:b.size,
        deltaPrecisionAt20:paired.length?change/(20*paired.length):null});
    }
  }
  return {resolved:resolved.size,labelsByClass,pending,pendingReasons,adjudicated,comparisons,results:Object.fromEntries([...results].map(([name,r])=>[name,{...r,
    reusedEligible:r.eligible-r.distinctEligible,
    complete:!r.missingEligible && !r.short && !r.repeatedSlots && r.distinctEligible===r.eligible && r.lists>=2 && r.covers>0,
    byClass:Object.fromEntries(Object.entries(r.byClass).map(([c,g])=>[c,{...g,recall:rate(g.found,g.relevant)}])),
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
    const key=read(path);
    const photos=verifyKey(key);
    write(out,evaluate(key.kept,ballots.flatMap(read),read(lists),photos));
  }else throw Error('prepare corpus.json prefix | score prefix.key.json output.json rankings.json ballot1.json ...');
}
