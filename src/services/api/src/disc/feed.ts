import {catalogView,readAtlas} from '../admin/atlas.ts';
import {workload} from '../workload.ts';
import {crowdedAuthors,focus,legacyLookup,otherAuthors,partition,primaryLimit,queries,supplement,type Partition} from './partitions.ts';
import {relation,visibleAnchor,visualVersion} from './related.ts';
import {delivery,token} from './delivery.ts';
import {createRoute,z} from '@hono/zod-openapi';
import {compress} from 'hono/compress';
import type {DocumentData,Firestore,Transaction,QueryDocumentSnapshot} from 'firebase-admin/firestore';
import {bearer,entityId} from '@tripmate/api-contract';
import {issueDisplay} from './tickets.ts';
import {discoveryDisplay,post,postCaption,guideDetail,placeHint} from '@tripmate/api-contract/social';
import {matchesSearch} from '@tripmate/api-contract/search';
import {ApiError,responses,type ApiScope} from '../http.ts';
import {discoveryState,digest} from '../accounts.ts';
import {pageReader,type PageReader} from '../page-reader.ts';
import {listReader,optionalDoc} from '../list-reader.ts';
import {readPost} from '../community.ts';
import {blocked} from '../trip-access.ts';
import {readGuide} from '../guides.ts';
import {catalogCover} from './catalog-covers.ts';
import {catalog} from '../catalog.ts';
import {placeGallery} from '../place-gallery.ts';
import {edition,editionEnabled,ideaKey} from './edition.ts';
import {discoverySchema,discoverPlaces,notesFor,withVenues} from '../place-detail.ts';
import {attachedPhoto,currentPhotos,enabled,hosted,live,itemRef,permitted,revision,sourceRef} from './outbox.ts';
import {audience,current,type Control} from './limits.ts';
import {type Display,profileWithHistory,totals,type Pointer} from './learning.ts';
import {responseEvidence,blend,contributorPrior} from './signals.ts';
import {discoverPosts} from '../discovery.ts';
import {textSketch} from './text.ts';
import {analyse,canList,themes,languageVersion,preprocess} from './evidence.ts';
import {diversify,scoreCard,standard,type Profile,type Candidate,type Policy} from './rank.ts';

const query=z.object({round:z.coerce.number().int().min(0).max(10000).optional(),leading:z.enum(['2','4']).optional(),cursor:entityId.optional(),session:entityId,limit:z.coerce.number().int().min(1).max(20).optional(),
  surface:z.enum(['home','related','before']).optional(),placeId:entityId.optional(),
  topic:z.string().max(60).optional(),destination:z.string().max(80).optional(),query:z.string().max(100).optional()}).strict();
type Input=z.infer<typeof query>;
const attributes=z.object({id:entityId,reason:z.string(),topic:z.string().optional(),display:discoveryDisplay,
  until:z.number().int().optional(),cover:entityId.optional(),version:z.number().int(),save:z.boolean()});
const feedEntry=z.discriminatedUnion('kind',[
  attributes.extend({kind:z.literal('place'),value:discoverySchema}),
  attributes.extend({kind:z.literal('post'),value:post,catalogPhoto:z.string().optional()}),
  attributes.extend({kind:z.literal('guide'),value:guideDetail}),
]);
const response=z.object({items:z.array(feedEntry),nextCursor:entityId.nullable(),fallback:z.boolean()});
type Entry=z.infer<typeof feedEntry>;
export type PublicPool={dominant?:string[];saturated?:boolean;candidates:(Candidate & {generation:string})[];places:[string,number][];fallback:boolean};
type PoolReader=(config:Policy,part?:Partition,exclude?:string[])=>Promise<PublicPool>;
let supervisor:PoolReader|undefined;
let notify:(()=>void)|undefined;
export function connectPool(read:PoolReader,refresh:()=>void){
  if(!enabled() || !process.send)throw Error('requires an isolated emulator child');
  supervisor=read;
  notify=refresh;
}
type Slot={until:number;pending:Promise<PublicPool>};
const grouped=new WeakMap<Firestore,Map<string,Slot>>();
type Stats={ttl:number;until:number;pending:Promise<PublicPool['places']>};
const statistics=new WeakMap<Firestore,Stats>();
export function invalidate(db:Firestore){grouped.delete(db);statistics.delete(db);notify?.()}
// A place's public conversion rate depends on neither the topic nor the viewer.
// Always inherit its original deadline when a later partition uses it.
function sharedStats(db:Firestore,ttl:number,now:number){
  const prior=statistics.get(db);
  if(prior && prior.ttl===ttl && prior.until>now)return prior;
  const pending=db.collection('discPlaces').limit(32).select('buckets').get()
    .then(result=>result.docs.map(d=>[d.id,responseEvidence(d.get('buckets'),now).conversion] as [string,number]));
  const row={ttl,until:now+ttl,pending};
  statistics.set(db,row);
  void pending.catch(()=>{if(statistics.get(db)===row)statistics.delete(db)});
  return row;
}
// Only sorted, distinct authors from the ranked index are sent over worker IPC.
const exclusions=z.array(entityId).min(1).max(3).refine(ids=>new Set(ids).size===ids.length);
export async function publicPool(db:Firestore,config:Policy,part?:Partition,exclude?:string[]):Promise<PublicPool>{
  if(!enabled())throw new Error('requires the isolated emulator');
  if(part)part=partition.parse(part);
  if(exclude!==undefined)exclude=exclusions.parse(exclude).sort();
  // Ranking weights, diversity and page length are applied after loading.
  // Share their public candidate reads across variants, never the resulting
  // order, access checks, expiry or personal feedback.
  const poolPolicy:Omit<Policy,'weights'|'pageSize'|'diversity'>={
    cacheMs:config.cacheMs,pool:config.pool,posts:config.posts,guides:config.guides,
    fresh:config.fresh,trialDays:config.trialDays,trialViews:config.trialViews,
  };
  const key=digest([poolPolicy,part,exclude,!!exclude && legacyLookup()]),now=Date.now();
  const cache=grouped.get(db)??new Map<string,Slot>();
  grouped.set(db,cache);
  const prior=cache.get(key);
  workload?.pool(!!prior && prior.until>now);
  if(prior && prior.until>now){
    cache.delete(key);cache.set(key,prior);
    return prior.pending;
  }
  for(const [id,slot] of cache)if(slot.until<=now)cache.delete(id);
  if(cache.size>=32)cache.delete(cache.keys().next().value!);
  const group:Slot={until:supervisor?Infinity:now+config.cacheMs,
    pending:supervisor?supervisor(config,part,exclude):loadPool(db,config,now,part,exclude,until=>{
      if(cache.get(key)===group)group.until=Math.min(group.until,until);
    })};
  cache.set(key,group);
  const clear=()=>{if(cache.get(key)===group)cache.delete(key)};
  void group.pending.then(value=>{if(supervisor || value.fallback)clear()},clear);
  return group.pending;
}
export const candidateFields=['kind','id','owner','rank','createdAt','summary.type','summary.topics','summary.areas',
    'review.action','review.until','discussion.distinct','discussion.useful','buckets',
    'summary.labels.visualAppeal.value','summary.labels.practicalValue.value','summary.labels.placeConsistency.value','summary.hash','summary.state','fingerprint',
    'textSketch','cropKey','generation','place','scene','image','expires','trialStart','trialViews'];
async function loadPool(db:Firestore,config:Policy,now:number,part:Partition|undefined,exclude:string[]|undefined,expire:(until:number)=>void):Promise<PublicPool>{
  let fallback=false;
  const stats=exclude || (part && ['before','supplement'].includes(part.kind))?undefined:sharedStats(db,config.cacheMs,now);
  const sources=exclude?[otherAuthors(db,config,exclude,part)]:queries(db,config,now,part);
  const [pages,places]=await Promise.all([
    Promise.all(sources.map(query=>query.select(...candidateFields).get()
      .catch(()=>{fallback=true;return undefined}))),
    stats?stats.pending.catch(()=>{fallback=true;return []}):[],
  ]);
  if(stats)expire(stats.until);
  // Returned candidates on pool misses only. This is not a billing counter.
  const documents=pages.reduce((n,page)=>n+(page?.size??0),0);
  workload?.queries(sources.length,documents,fallback);
  if(live())console.info(JSON.stringify({event:'discovery.pool',queries:sources.length,documents,fallback}));
  return poolFromPages(pages,places,now,config,part,exclude,expire,fallback);
}
export function poolFromPages(pages:({docs:QueryDocumentSnapshot[];size:number}|undefined)[],places:PublicPool['places'],
  now:number,config:Policy,part?:Partition,exclude?:string[],expire?:(until:number)=>void,fallback=false):PublicPool{
  // The ranked, recent and related queries can overlap. Decode the final
  // snapshot once per ID, preserving the first query's insertion order.
  const unique=new Map<string,QueryDocumentSnapshot>();
  for(const page of pages)for(const doc of page?.docs??[])unique.set(doc.id,doc);
  const rows=Array.from(unique.values(),doc=>doc.data());
  const saturated=!exclude && pages[0]?.size===primaryLimit(config,part);
  // Map preserves insertion order. The first query has unique document IDs.
  const dominant=saturated?crowdedAuthors(rows.slice(0,pages[0]!.size)):undefined;
  const history=rows.filter(row=>available(row,now,config));
  for(const r of history){
    for(const until of [r.review?.until,r.expires,r.trialStart?r.trialStart+config.trialDays*86400000:null])
      if(until>now)expire?.(until);
  }
  // The same source may contribute to many newer posts by its author.
  // Reuse its signal only inside this public pool at this instant.
  const contributions=new Map<DocumentData,number|null>();
  const candidates=history.map(row=>({...fromRow(row,now,history,contributions),generation:row.generation as string}));
  return {candidates,places,fallback,saturated,...(dominant?{dominant}:{})};
}
export function available(r:DocumentData,now:number,config=standard){
  if(r.review?.action==='restrict' || !r.summary || r.rank<0 || (r.expires!=null && r.expires<=now))return false;
  if(r.summary.state==='testing' && (!r.trialStart || r.trialStart+config.trialDays*86400000<=now ||
    Math.max(r.trialViews??0,totals(r.buckets,now).views)>=config.trialViews))return false;
  const notice=r.summary.type==='notice' && r.review?.action==='verify' && r.expires>now && r.review.until>now;
  return (r.summary.type==='notice'?notice:canList(r.summary.state)) &&
    (r.kind==='post'?config.posts:config.guides);
}
function permittedTopic(p:Profile,topics:string[]){
  return !p.hidden.some(t=>topics.includes(t));
}
export function fromRow(r:DocumentData,now=Date.now(),history:DocumentData[]=[],contributions?:Map<DocumentData,number|null>):Candidate{
  const discussion=r.discussion;
  const useful=discussion?.distinct?(discussion.useful+3)/(discussion.distinct+10):undefined;
  const response=responseEvidence(r.buckets,now);
  const labels=r.summary.labels;
  const combined=r.kind==='post' && r.summary.hash && labels?
    blend([labels.visualAppeal.value,labels.practicalValue.value,labels.placeConsistency.value,contributorPrior(r,history,now,contributions),
      useful??null,response.engagement,null],{views:response.n,kept:0,planned:0},response.conversion):undefined;
  return {id:r.id,kind:r.kind,topics:r.summary.topics,areas:r.summary.areas,area:r.summary.areas[0],type:r.summary.type,
    quality:r.rank,author:r.owner,createdAt:r.createdAt,hash:r.summary.hash,cropKey:r.cropKey,image:r.image,place:r.place,
    fingerprint:r.fingerprint,textSketch:r.textSketch,scene:r.scene,newcomer:r.summary.state==='testing',featured:r.summary.state==='featured' || (r.review?.action==='feature' && r.review.until>now),
    useful,combined,conversion:response.conversion};
}
export function editorial(input:Input,source?:ReturnType<typeof catalogView>){
  const places=discoverPlaces(input.query,input.destination,true,source);
  const rows=new Map(places.map(p=>[p.id,p]));
  if(editionEnabled() && !input.query && !input.surface){
    for(const place of places)if(!place.id.startsWith('vn-'))for(const match of notesFor(place.id)){
      if(!match.revision || !match.idea)continue;
      const {id,name,destination,region,category}=place;
      const credit=match.photoSrc?placeGallery(id,true).find(photo=>photo.src===match.photoSrc && photo.noteId===match.id)?.credit:undefined;
      // Keep the parent identity in the payload. Notes never inherit its pin,
      // hero photo, opening hours, admission, or a claim of a verified visit.
      rows.set(ideaKey(id,match.id),{id,name,destination,region,category,checkedAt:match.checkedAt,match:withVenues(match,place,source),
        photo:match.photoSrc??'',photoCredit:credit??place.photoCredit,coordinates:null,hours:null,admission:null});
    }
  }
  return rows;
}
export function venue(p:z.infer<typeof discoverySchema>,key=p.id):Candidate{
  if(p.match?.topic && p.match.revision && key===ideaKey(p.id,p.match.id)){
    const n=p.match;
    return {kind:'place',id:ideaKey(p.id,n.id),type:n.topic==='Ẩm thực'?'food':'blog',area:p.destination,
      topics:[p.match.topic],quality:60+(n.photoSrc?22:0)+(n.idea?8:0)+(n.options?5:0),
      createdAt:0,image:n.photoSrc,place:p.id,description:n.subject};
  }
  const photo=p.photo?.startsWith('/assets/pins/')?undefined:p.photo;
  const topics=themes([p.name,p.category,p.feature?.topic,p.feature?.subject,p.lead].join(' '));
  return {kind:'place',id:p.id,type:p.match?'blog':p.category==='Ẩm thực'?'food':'place',area:p.destination,
    topics,quality:35+(photo?20:0)+(p.lead?15:0)+(p.feature?15:0)+(p.checkedAt?10:0)+(p.coordinates?5:0),
    createdAt:0,image:photo,place:p.id,description:p.category+' ở '+p.destination};
}
// Iteration includes only curated entries. Catalog.get also resolves outside
// cities, which must never qualify as editorial suggestions. Rebuild just the
// requested parent so withdrawals, expiry and visibility are checked afresh.
const curated=new Map(catalog);
export function venueTopics(id:string){
  const place=curated.get(id.split('__',1)[0]);
  if(!place)return;
  const row=editorial({session:''},new Map([[place.id,place]])).get(id);
  return row?venue(row,id).topics:undefined;
}
function inArea(item:Candidate,destination:string){
  return item.area===destination || !!item.areas?.includes(destination);
}
function contextMatch(item:Candidate,input:Input):{context?:number;reason?:string}|undefined{
  if(input.destination && !inArea(item,input.destination))return;
  if(input.topic && !item.topics.includes(input.topic))return;
  if(input.surface==='before'){
    if(input.placeId && item.place===input.placeId && item.type==='notice')
      return {reason:'Thông tin có thời hạn đã được kiểm tra'};
    return;
  }
  if(item.type==='notice')return;
  if(input.surface==='related'){
    const anchor=visibleAnchor(input.placeId);
    return anchor && relation(anchor,item);
  }
  return {};
}
export async function resolveSource(db:Firestore,reader:PageReader,ptr:Pointer,uid:string|undefined,profile:Profile,now:number,config=standard,inspect=false,detail:'grid'|'search'|'questions'='grid',onDenied?:(owner:string)=>Promise<void>){
  const {kind,id}=ptr;
  if(kind==='place')return null;
  const [info,source,hidden]=await Promise.all([
    reader.get(itemRef(db,kind,id)),reader.get(sourceRef(db,kind,id)),
    uid && kind==='post'?optionalDoc(reader,db.doc('beta2Accounts/'+uid+'/hiddenPosts/'+id)):undefined,
  ]);
  const r=info.data(),row=source.data();
  // A direct question about this place can remain readable without being
  // eligible for broad recommendation. Restrictions and expiry still win.
  const question=detail==='questions' && kind==='post' && row?.purpose==='question' && config.posts &&
    r?.summary?.state==='community_only' && r.review?.action!=='restrict' && (r.expires==null || r.expires>now);
  if(hidden?.exists || !r?.summary || r.generation!==ptr.generation || (!inspect && (r.summary?.languageVersion!==languageVersion ||
      r.photos?.some((photo:DocumentData)=>photo.preprocess!==preprocess) ||
      (!question && !available(r,now,config)))) ||
      !permitted(kind,row) || revision(kind,row)!==r.revision ||
      r.owner!==(kind==='guide'?row.ownerUid:row.uid) || !permittedTopic(profile,r.summary.topics))return null;
  return hydrate(db,reader,uid,kind,id,row,r,profile,detail,onDenied);
}
async function hydrate(db:Firestore,reader:PageReader,uid:string|undefined,kind:'post'|'guide',id:string,
  row:DocumentData,r:DocumentData,profile:Profile,detail:'grid'|'search'|'questions',onDenied?:(owner:string)=>Promise<void>){
  if(kind==='guide'){
    const guide=await readGuide(db,id,uid,r.revision,reader);
    if(!guide){await onDenied?.(r.owner);return null}
    if(guide.data.tier!=='explore' || profile.authors.includes(guide.data.author.handle))return null;
    return {kind,id,r,value:detail!=='grid'?guide.data:{...guide.data,summary:guide.data.summary.slice(0,180),tips:'',
      itinerary:guide.data.itinerary.map(day=>({label:day.label,placeIds:day.placeIds.slice(0,8)}))}} as const;
  }
  const item=await readPost(db,id,row,uid,reader,'reference');
  if(!item){await onDenied?.(r.owner);return null}
  if(profile.authors.includes(item.author.handle))return null;
  const cover=r.summary.cover;
  if(cover && (!item.mediaIds.includes(cover) || (row.lockCover!==false && item.mediaIds[0]!==cover)))return null;
  const assets=await Promise.all(item.mediaIds.map(media=>reader.get(db.doc('beta2Media/'+media))));
  const media=new Map(assets.map(doc=>[doc.id,doc.data()]));
  if(assets.some(doc=>!attachedPhoto(media.get(doc.id),id,r.owner)) || !currentPhotos(r,media))return null;
  if(assets.length && !r.image && !r.generation)r={...r,image:media.get(item.mediaIds[0])?.sha256};
  item.placeHints=item.placeIds.flatMap(key=>catalog.has(key)?[placeHint.parse(catalog.get(key))]:[]);
  return {kind,id,r,value:detail!=='grid'?item:{...item,body:item.body.slice(0,260),heartCount:0,hearted:false,
    photoDescriptions:item.photoDescriptions?.map(t=>t.slice(0,160))}} as const;
}
// Search and place pages use the same rights and distribution checks, in
// the snapshot that supplied the page. Reuse the source query documents.
export async function screen(db:Firestore,tx:Transaction,uid:string|undefined,kind:'post'|'guide',
  rows:QueryDocumentSnapshot[],questions=false){
  if(!enabled())throw new ApiError(404,'unavailable');
  const reader=listReader(db,tx,rows);
  const [policy,preferences]=await Promise.all([reader.get(current(db)),uid?
    reader.get(db.doc('beta2Accounts/'+uid+'/settings/discovery')):undefined]);
  const config=audience(policy.data(),uid).ranking,profile=discoveryState(preferences?.data());
  const now=Date.now();
  return Promise.all(rows.map(async doc=>{
    if(!permitted(kind,doc.data()) || profile.dismissed?.includes(kind+':'+doc.id))return null;
    const projection=await reader.get(itemRef(db,kind,doc.id));
    if(!projection.exists)return null;
    return resolveSource(db,reader,{kind,id:doc.id,generation:projection.get('generation')},uid,
      profile,now,config,false,questions?'questions':'search');
  }));
}

export async function searchPage(uid:string|undefined,kind:'post'|'guide',input:{cursor?:string;restore?:unknown}){
  const {cursor,restore,...criteria}=input;
  void restore;
  const scope=digest([uid??'',kind,criteria]);
  const after=cursor?await delivery.after('search',scope,cursor):null;
  if(cursor && !after)throw new ApiError(409,'refresh-discovery');
  return {after:after??undefined,next:(last:string|null)=>delivery.boundary('search',scope,last)};
}
// Preview and delivery must use the same source selection, filters and caps.
// The caller controls the lifetime of the reads (cached or transaction-local).
export async function gather(input:Input,profile:Profile,runtime:Control,now:number,catalogRows:ReturnType<typeof editorial>,fetchPool:PoolReader){
  const config=runtime.ranking;
  const scoped=process.env.TRIPMATE_DISC_PARTITIONS!=='off';
  const rotate=scoped && process.env.TRIPMATE_DISC_AUTHORS!=='off';
  const part=scoped?focus(input):undefined;
  const empty:PublicPool={candidates:[],places:[],fallback:false};
  const read=(group?:Partition,exclude?:string[])=>fetchPool(config,group,exclude);
  const main=part===null?empty:await read(part);
  // Spend at most one optional lookup. A missing preference takes priority.
  const canExpand=scoped && main.saturated && !input.query && !main.fallback;
  const extra=canExpand && !part?supplement(profile,main.candidates,input.session):undefined;
  const dominant=canExpand && rotate && !extra?main.dominant:undefined;
  const additional=extra?await read(extra):dominant?await read(part??undefined,dominant):empty;
  const fallback=main.fallback || additional.fallback;
  const cards=new Map([...additional.candidates,...main.candidates].map(c=>[c.kind+'_'+c.id,c]));
  const publicCards=[...cards.values()].slice(0,config.pool);
  const stats=new Map<string,number>(main.places);
  const candidates:Candidate[]=[...catalogRows].map(([key,row])=>({...venue(row,key),conversion:stats.get(key)??.42}));
  const generations=new Map<string,string>();
  for(const {generation,...item} of publicCards){
    candidates.push(item);
    generations.set(item.kind+'_'+item.id,generation);
  }
  const matching=candidates.filter(item=>{
    const match=contextMatch(item,input);
    if(match?.context!==undefined)item.context=match.context;
    return !!match;
  });
  const season=runtime.season;
  if(season && season.until>now && !input.query && !input.destination && !input.topic){
    for(const c of candidates)if(c.topics.includes(season.topic))c.seasonal=true;
  }
  return {matching,generations,dominant,fallback};
}
type Timings = { policy?:number; pool?:number; ranking?:number; cards?:number };
export async function serve(db:Firestore,uid:string|undefined,input:Input,timing:Timings={}){
  if(!enabled())throw new ApiError(404,'unavailable');
  if((input.surface==='before' || input.surface==='related') && !visibleAnchor(input.placeId)){
    if(input.cursor)throw new ApiError(409,'refresh-discovery');
    return {items:[],nextCursor:null,fallback:false};
  }
  // A live feed is stateless. Read controls, preferences, blocks and sources
  // against a single consistent snapshot. Only the public candidate index
  // can outlive a request. It is never sufficient to authorize a card.
  if(live())return db.runTransaction(tx=>servePage(db,uid,input,timing,listReader(db,tx)),{readOnly:true});
  return servePage(db,uid,input,timing);
}

async function servePage(db:Firestore,uid:string|undefined,input:Input,timing:Timings,snapshot?:PageReader){
  const now=Date.now(),started=performance.now();
  const initial=snapshot??pageReader(db);
  const [policy,prefs]=await Promise.all([initial.get(current(db)),uid?
    initial.get(db.doc('beta2Accounts/'+uid+'/settings/discovery')):undefined]);
  const row=policy.data(),runtime=audience(row,uid),controlVersion=row?.revision??0;
  const config=runtime.ranking;
  const limit=Math.min(input.limit??config.pageSize,config.pageSize);
  const raw=prefs?.data();
  timing.policy=Math.round(performance.now()-started);
  const profile=profileWithHistory(discoveryState(raw),live() && !raw?.adaptive?undefined:raw,now);
  const scoped=process.env.TRIPMATE_DISC_PARTITIONS!=='off';
  const rotate=scoped && process.env.TRIPMATE_DISC_AUTHORS!=='off';
  const issue=edition();
  const forRound=(round?:number)=>digest([issue?.edition,round,scoped,rotate,input.surface==='related' && visualVersion(),rotate && legacyLookup(),uid??'',profile.version,input.session,input.surface,input.leading,input.topic,input.destination,input.placeId,input.query,limit,config,controlVersion]);
  const scope=forRound(input.round);
  const cloud=!!snapshot;
  const page=cloud?null:await delivery.resume(scope,input.cursor);
  if(!cloud && input.cursor && !page)throw new ApiError(409,'refresh-discovery');
  const poolStart=performance.now();
  let order=page?.order;
  const catalogRows=input.surface==='before'?new Map<string,z.infer<typeof discoverySchema>>():editorial(input,catalogView(await readAtlas(db,initial)));
  if(!order){
    const {matching,generations,dominant,fallback}=await gather(input,profile,runtime,now,catalogRows,
      (policy,group,exclude)=>publicPool(db,policy,group,exclude).catch(()=>({candidates:[],places:[],fallback:true})));
    const rankStart=performance.now();
    timing.pool=Math.round(rankStart-poolStart);
    // Never re-use a grant. Prior orders contribute ids only, inside this
    // account, revision, filter and tab. No persistent read history is needed.
    const recent=new Set<string>();
    if(!cloud && input.round && process.env.TRIPMATE_DISC_RERANK==='on'){
      for(let n=input.round-1;n>=Math.max(0,input.round-4);n--){
        const previous=await delivery.resume(forRound(n));
        if(previous)for(const slot of previous.order.served??[]){
          const ptr=previous.order.ordered[slot];
          if(ptr)recent.add(ptr.kind+'_'+ptr.id);
        }
      }
    }
    // Cloud requests may land on different instances. Rotate one deterministic
    // order per tab, without retaining an account's views or doing extra reads.
    const rotateHome=cloud && input.round!==undefined && !input.surface && !input.query &&
      !input.destination && !input.topic && process.env.TRIPMATE_DISC_RERANK==='on';
    const ranked=diversify(matching,profile,input.session+(rotateHome?'':input.round??''),now,config,!!input.destination,recent,limit);
    const offset=rotateHome && ranked.length ? (input.round!*(ranked.length>limit?limit:Math.max(1,Math.floor(ranked.length/3))))%ranked.length:0;
    const ordered=(offset?[...ranked.slice(offset),...ranked.slice(0,offset)]:ranked)
      .map(({item:{kind,id,author}})=>{
        const slot=author && dominant?dominant.indexOf(author):-1;
        return {kind,id,generation:generations.get(kind+'_'+id),...(slot>=0?{authorSlot:slot}:{})};
      });
    order=cloud?{scope,ordered,stamp:digest([scope,ordered]),fallback,expires:now+300000}:
      await delivery.publish(scope,ordered,fallback);
    timing.ranking=Math.round(performance.now()-rankStart);
  }
  const selected=order;
  const start=cloud && input.cursor?Number(input.cursor.split('_')[1]):page?.index??0;
  if(cloud && input.cursor && (!Number.isSafeInteger(start) || start<1 || start>=selected.ordered.length ||
      input.cursor!==selected.stamp+'_'+start))throw new ApiError(409,'refresh-discovery');
  const cardsStart=performance.now();
  const loadCards=async(reader:PageReader)=>{
    if(!snapshot){
      // A preview order may have been restored from another worker. Its
      // current revision still needs to be validated in the delivery snapshot.
      const [control,preferences]=await Promise.all([reader.get(current(db)),uid?
        reader.get(db.doc('beta2Accounts/'+uid+'/settings/discovery')):undefined]);
      const controlDoc=control.data();
      if((controlDoc?.revision??0)!==controlVersion || audience(controlDoc,uid).algorithm!==runtime.algorithm ||
        (uid && discoveryState(preferences?.data()).version!==profile.version))throw new ApiError(409,'refresh-discovery');
    }
    const items:{card:Entry;ptr:Pointer;trial?:boolean}[]=[];
    // Only a confirmed two-way block can skip later references with this
    // ordinal. Hiding or revoking one post must not suppress its siblings.
    const blockedSlots=new Set<number>();
    let index=start;
    for(let attempt=0;attempt<2 && items.length<limit;attempt++){
      const batch=[];
      while(index<selected.ordered.length && batch.length<limit-items.length){
        const ref=selected.ordered[index++];
        if(ref.authorSlot===undefined || !blockedSlots.has(ref.authorSlot))batch.push(ref);
      }
      const loaded=await Promise.all(batch.map(async ({authorSlot,...ptr})=>{
        const {id,kind}=ptr;
        const attributes={id,display:token(),save:!!uid};
        if(kind==='place'){
          const value=catalogRows.get(id);
          if(!value)return;
          const item=venue(value,id);
          const match=contextMatch(item,input);
          if(!match || !permittedTopic(profile,item.topics))return;
          const reason=scoreCard(item,profile,config,now)?.reason;
          if(!reason)return;
          return {ptr,card:feedEntry.parse({...attributes,kind,value,reason:match.reason??reason,version:value.match?.revision??0,topic:item.topics[0]})};
        }
        // Reuse the reader's block snapshots already loaded by the author check.
        const onDenied=uid && authorSlot!==undefined && attempt===0?async (owner:string)=>{
          if(await blocked(db,reader,uid,owner))blockedSlots.add(authorSlot);
        }:undefined;
        const found=await resolveSource(db,reader,ptr,uid,profile,now,config,false,'grid',onDenied);
        if(!found)return;
        const {r,value}=found;
        if(input.query && !matchesSearch(input.query,...('body' in value?[value.body,value.location]:[value.title,value.summary])))return;
        const item=fromRow(r);
        const reason=scoreCard(item,profile,config,now)?.reason;
        const match=contextMatch(item,input);
        if(!reason || !match)return;
        return {ptr,trial:!!item.newcomer,card:feedEntry.parse({...attributes,kind,value,reason:match.reason??reason,version:r.revision,
          until:item.type==='notice'?Math.min(r.expires,r.review?.until??r.expires):undefined,
          catalogPhoto:kind==='post' && r.summary.cover?catalogCover(r.image):undefined,
          topic:item.topics[0],cover:r.summary.cover??undefined})};
      }));
      for(const result of loaded)if(result)items.push(result);
      if(!batch.length)break;
    }
    return {items,index};
  };
  const {items,index}=snapshot?await loadCards(snapshot):
    await db.runTransaction(tx=>loadCards(listReader(db,tx)),{readOnly:true});
  timing.cards=Math.round(performance.now()-cardsStart);
  // Attribute position to the actual opening group, not its old grid slot.
  if(issue && edition()?.edition!==issue.edition)throw new ApiError(409,'refresh-discovery');
  if(!issue && !start && input.leading && !input.query && !input.destination && !input.topic && !input.surface){
    const places=items.filter(({card})=>card.kind==='place');
    const albumCovers=new Set(items.flatMap(({card})=>card.kind==='post' && card.catalogPhoto?[card.catalogPhoto]:[]));
    const lead=places.filter(({card})=>card.kind==='place' && card.value.feature && card.value.photo &&
      !albumCovers.has(card.value.photo) && !albumCovers.has(card.value.feature.thumbnail?.replace('-thumb.webp','.webp')??''))
      .slice(0,Number(input.leading));
    if(places.length>=6 && lead.length>=2)items.splice(0,items.length,...lead,...items.filter(row=>!lead.includes(row)));
  }
  const issued:[string,Display][]=[];
  if(uid)items.forEach(({card,ptr,trial},i)=>issued.push([card.display,{uid,trial,entry:ptr,at:now,rank:start+i,
    version:card.version,profileVersion:profile.version,session:input.session,surface:input.surface??'home'}]));
  if(cloud){
    if(profile.personalized && profile.adaptive)issued.forEach(([,receipt],i)=>{items[i].card.display=issueDisplay(receipt)});
    return {items:items.map(i=>i.card),nextCursor:index<selected.ordered.length?selected.stamp+'_'+index:null,fallback:selected.fallback};
  }
  const exposure=process.env.TRIPMATE_DISC_RERANK==='on' && input.round!==undefined?
    {scope,stamp:selected.stamp,slots:items.map(({ptr})=>selected.ordered.findIndex(p=>p.id===ptr.id && p.kind===ptr.kind))}:undefined;
  const nextCursor=await delivery.deliver(issued,index<selected.ordered.length?{scope,stamp:selected.stamp,index}:null,exposure);
  return {items:items.map(i=>i.card),nextCursor,fallback:selected.fallback};
}
export function registerDiscovery({app,db,browse}:ApiScope){
  app.openapi(createRoute({method:'get',path:'/v1/discovery',middleware:[browse,compress({encoding:'gzip'})] as const,security:[...bearer,{}],
    request:{query},responses:responses(response,'Current permitted travel suggestions')}),async c=>{
      c.header('Cache-Control','private, no-store');
      const user=c.get('actor')?.uid,input=c.req.valid('query');
      if(hosted() && !live())return c.json(await serveHosted(db(),user,input),200);
      const timing:Timings={};
      const result=await serve(db(),user,input,timing);
      const stages=Object.entries(timing).map(([step,ms])=>step+';dur='+ms);
      c.set('readTiming',[c.get('readTiming'),...stages].filter(Boolean).join(', '));
      return c.json(result,200);
    });
}

// A serverless instance cannot depend on a local model, a persistent worker,
// or another instance's delivery cache. Read one bounded, authorized snapshot.
// Never write a projection or claim trial impressions on this path.
export async function serveHosted(db:Firestore,uid:string|undefined,input:Input){
  const {cursor,...request}=input;
  const limit=input.limit??standard.pageSize;
  const now=Date.now();
  if(input.surface==='before' || (input.surface==='related' && !visibleAnchor(input.placeId)))
    return {items:[],nextCursor:null,fallback:false};
  const places=editorial(input);
  return db.runTransaction(async tx=>{
    const [posts,guides,prefs]=await Promise.all([
      tx.get(db.collection('beta2Posts').where('visibility','==','public').limit(12)),
      tx.get(db.collection('beta2Guides').where('tier','==','explore').limit(8)),
      uid?tx.get(db.doc('beta2Accounts/'+uid+'/settings/discovery')):undefined,
    ]);
    const profile=discoveryState(prefs?.data());
    const reader=listReader(db,tx,[...posts.docs,...guides.docs]);
    const cards=new Map<Candidate,Entry>();
    const add=(item:Candidate,entry:Entry)=>{
      const match=contextMatch(item,input);
      if(!match)return;
      if(match.context!==undefined)item.context=match.context;
      cards.set(item,{...entry,reason:match.reason??''});
    };
    for(const value of places.values()){
      const item=venue(value);
      add(item,{kind:'place',id:item.id,value,display:token(),save:!!uid,version:0,reason:'',topic:item.topics[0]});
    }
    const load=async(doc:QueryDocumentSnapshot,kind:'post'|'guide')=>{
      const row=doc.data(),id=doc.id;
      if(!permitted(kind,row) || profile.dismissed?.includes(kind+':'+id))return;
      if(kind==='post' && uid && await optionalDoc(reader,db.doc('beta2Accounts/'+uid+'/hiddenPosts/'+id)))return;
      const body=kind==='post'?postCaption({body:row.body,mediaIds:row.mediaIds??[]}).text:
        [row.title,row.summary,row.tips,...(row.itinerary??[]).map((day:DocumentData)=>day.label)].join(' ');
      const summary=analyse({kind,body,places:row.placeIds??[],location:row.location,photos:[],locked:true,now,
        guideReady:kind==='guide',review:row.purpose==='review',sequence:!!row.sequence,
        caution:row.experience?.kind==='caution',dated:!!row.experience,
        expires:row.experience?.recheckOn?Date.parse(row.experience.recheckOn+'T00:00:00Z'):undefined});
      // Rerank only existing discovery sources. No experimental distribution
      // for image-only posts and no unverified alerts on the public surface.
      if(!canList(summary.state) || summary.type==='notice' || !permittedTopic(profile,summary.topics))return;
      if(input.query && !matchesSearch(input.query,body,row.location,row.destination))return;
      const r={owner:kind==='guide'?row.ownerUid:row.uid,summary,revision:revision(kind,row)};
      const found=await hydrate(db,reader,uid,kind,id,row,r,profile,'grid');
      if(!found || (found.kind==='post' && !discoverPosts([found.value],{}).length))return;
      const image=found.r.image as string|undefined;
      const item:Candidate={kind,id,quality:summary.q,type:summary.type,area:summary.areas[0],areas:summary.areas,
        topics:summary.topics,author:found.value.author.handle,createdAt:row.createdAt??row.publishedAt??0,
        textSketch:textSketch(body),image,place:row.placeIds?.[0]};
      const common={id,display:token(),save:!!uid,version:r.revision,reason:'',topic:item.topics[0]};
      const entry:Entry=found.kind==='post'?{...common,kind:'post',value:found.value,cover:found.value.mediaIds[0],
        catalogPhoto:image?catalogCover(image):undefined}:{...common,kind:'guide',value:found.value};
      return {item,entry};
    };
    const results=await Promise.all([...posts.docs.map(d=>load(d,'post')),...guides.docs.map(d=>load(d,'guide'))]);
    for(const result of results)if(result)add(result.item,result.entry);
    const ranked=diversify([...cards.keys()],profile,input.session,now,standard,!!input.destination,undefined,limit).map(({item,reason})=>{
      const entry=cards.get(item)!;
      return {...entry,reason:entry.reason||reason};
    });
    // Each request independently rechecks every source. A changed order or
    // revoked item invalidates the old offset even across different instances.
    const stamp=digest([uid??'',profile.version,request,ranked.map(c=>[c.kind,c.id,c.version])]);
    const offset=cursor?Number(cursor.split('_')[1]):0;
    if(cursor && (!Number.isSafeInteger(offset) || offset<1 || offset>=ranked.length || cursor!==stamp+'_'+offset))
      throw new ApiError(409,'refresh-discovery');
    const end=offset+limit;
    return {items:ranked.slice(offset,end).map(c=>feedEntry.parse(c)),
      nextCursor:end<ranked.length?stamp+'_'+end:null,fallback:false};
  },{readOnly:true});
}
