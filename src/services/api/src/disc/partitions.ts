import {Filter,type Firestore,type Query} from 'firebase-admin/firestore';
import {z} from 'zod';
import {discoveryTopics} from '@tripmate/api-contract/social';
import {catalog} from '../catalog.ts';
import {listedStates,themes} from './evidence.ts';
import type {Candidate,Policy,Profile} from './rank.ts';

// The shared cache accepts only a finite public catalog key. Never use a
// session, search term, combination of filters or user ID as a partition.
const areas=new Set([...catalog.values()].map(row=>row.destination));
export const partition=z.discriminatedUnion('kind',[
  z.object({kind:z.enum(['before','related']),key:z.string().refine(key=>catalog.has(key))}).strict(),
  z.object({kind:z.literal('area'),key:z.string().refine(key=>areas.has(key))}).strict(),
  z.object({kind:z.enum(['topic','supplement']),key:z.enum(discoveryTopics)}).strict(),
]);
export type Partition=z.infer<typeof partition>;
type Intent={surface?:string;topic?:string;destination?:string;placeId?:string};
export function focus(input:Intent):Partition|null|undefined{
  const scoped=input.surface==='before'||input.surface==='related';
  if(!scoped && !input.destination && !input.topic)return;
  const kind=scoped?input.surface:input.destination?'area':'topic';
  const selected=partition.safeParse({kind,key:scoped?input.placeId:input.destination||input.topic});
  return selected.success?selected.data:null;
}

export function supplement(profile:Profile,candidates:Candidate[],seed:string):Partition|undefined{
  if(!profile.personalized)return;
  const choices=discoveryTopics.flatMap(key=>{
    if(profile.hidden.includes(key) || profile.less.includes(key))return [];
    const interest=Math.max(profile.prefer.includes(key)?1:0,profile.recent?.[key]??0,profile.learned?.[key]??0);
    if(interest<=.25)return [];
    const represented=candidates.filter(c=>c.type!=='notice' && c.topics.includes(key) &&
      !profile.dismissed?.includes(c.kind+':'+c.id) && !c.topics.some(t=>profile.hidden.some(h=>h===t))).length;
    return represented<2?[{key,interest}]:[];
  });
  if(!choices.length)return;
  const peak=Math.max(...choices.map(c=>c.interest));
  const top=choices.filter(c=>c.interest===peak);
  let n=0;
  for(const ch of seed)n=(Math.imul(n,31)+ch.charCodeAt(0))>>>0;
  return {kind:'supplement',key:top[n%top.length].key};
}

export function queries(db:Firestore,config:Policy,now:number,part?:Partition):Query[]{
  const ref=db.collection('discItems');
  const ranked=(q:Query,n:number)=>q.where('rank','>=',0).orderBy('rank','desc').limit(n);
  const size=config.pool;
  if(!part){
    const fresh=size-primaryLimit(config);
    return [ranked(ref,size-fresh),...(fresh?[ref.orderBy('createdAt','desc').limit(fresh)]:[])];
  }
  const {kind,key}=part;
  if(kind==='before'){
    // Verification enforces review.until <= source expiry. Avoid displacing
    // current warnings with expired high-scoring items from the same place.
    return [ref.where('place','==',key).where('summary.type','==','notice')
      .where('review.action','==','verify').where('review.until','>',now)
      .orderBy('review.until','desc').limit(Math.min(12,size))];
  }
  if(kind==='related'){
    const place=catalog.get(key)!;
    const tags=themes(place.name+' '+place.category);
    const count=primaryLimit(config,part);
    return [ranked(ref.where('place','==',key),count),
      ranked(ref.where('summary.areas','array-contains',place.destination),count),
      ...(tags.length?[ranked(ref.where('summary.topics','array-contains-any',tags),count)]:[])];
  }
  const count=kind==='supplement'?Math.min(8,Math.floor(size/4)):size;
  return [ranked(ref.where(kind==='area'?'summary.areas':'summary.topics','array-contains',key),count)];
}

export function primaryLimit(config:Policy,part?:Partition){
  const size=config.pool;
  if(!part)return size-(config.fresh?Math.floor(size/3):0);
  if(part.kind==='before'||part.kind==='supplement')return Infinity;
  if(part.kind!=='related')return size;
  const place=catalog.get(part.key)!;
  const tags=themes(place.name+' '+place.category);
  return Math.min(12,Math.floor(size/(tags.length?3:2)));
}

// Inspect the primary index page before availability filtering. Expired
// trials can still displace every other author but must never become cards.
export function crowdedAuthors(rows:{owner?:string;summary?:{type?:string};review?:{action?:string}}[]){
  const counts=new Map<string,number>();
  let total=0;
  for(const r of rows){
    if(!r.owner || !r.summary || r.summary.type==='notice' || r.review?.action==='restrict')continue;
    counts.set(r.owner,(counts.get(r.owner)??0)+1);
    total++;
  }
  if(total<6)return;
  const group=[...counts].filter(([,n])=>n>=3 && n*5>=total);
  if(group.length>=2 && group.length<=3 && group.reduce((sum,[,n])=>sum+n,0)*5>=total*4)
    return group.map(([owner])=>owner).sort();
  for(const [owner,n] of counts)if(n*3>=total*2)return [owner];
}

// Firestore forbids not-in alongside the state in-list. Split the owner
// index into disjoint open intervals in one query. IDs are sorted ASCII.
// At most four ranges x four states, with a single limit across all ranges.
function outside(owners:string[]){
  if(owners.length===1)return Filter.where('owner','!=',owners[0]);
  const ranges=[Filter.where('owner','<',owners[0])];
  for(let i=1;i<owners.length;i++)
    ranges.push(Filter.and(Filter.where('owner','>',owners[i-1]),Filter.where('owner','<',owners[i])));
  ranges.push(Filter.where('owner','>',owners.at(-1)!));
  return Filter.or(...ranges);
}

export const legacyLookup=()=>process.env.TRIPMATE_DISC_LOOKUP==='legacy';
export function otherAuthors(db:Firestore,config:Policy,owners:string[],part?:Partition,legacy=legacyLookup()){
  let query:Query=db.collection('discItems');
  if(part?.kind==='related')query=query.where('place','==',part.key);
  else if(part?.kind==='area'||part?.kind==='topic')
    query=query.where(part.kind==='area'?'summary.areas':'summary.topics','array-contains',part.key);
  else if(part)throw new Error('unsupported author sample');
  // A sparse equality field keeps a single range and the previous owner/ID
  // ordering. Use legacy while upgrading an existing emulator data set.
  const eligible=legacy?query.where('summary.state','in',listedStates).where(outside(owners)):
    query.where('listed','==',true).where('owner','not-in',owners);
  return eligible.orderBy('owner').limit(Math.min(8,Math.floor(config.pool/4)));
}
