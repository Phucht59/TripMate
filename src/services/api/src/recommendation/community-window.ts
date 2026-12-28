import {pageSize} from '@tripmate/api-contract';
import {travelText} from '@tripmate/api-contract/search';
import {catalog} from '../catalog.ts';
import type {FeedPost} from '../feed-ranking.ts';
import {communityTopics,type Signals} from './interests.ts';

type Request={mode?:string;handle?:string;placeId?:string;groupId?:string;albumTripId?:string};
export const isEditorial=(uid:string)=>/^tm-ed-v1-[a-f0-9]{20}$/.test(uid);

// Return every eligible member of a raw window before moving the boundary.
// A partial window is a valid response after visibility and media checks.
// No caller can push unrelated views (profile, groups, following) above 20.
export function recommendationWidth(options:Request,ranked:boolean,signedIn:boolean){
  const personal=options.mode==='for-you' && !options.handle && !options.placeId &&
    !options.groupId && !options.albumTripId;
  if(!ranked || !personal || process.env.TRIPMATE_COMMUNITY_RANKING==='off')return pageSize;
  // Guests have no saved/followed/learned context. Bound their initial
  // author and attachment checks while still mixing diverse contributions.
  return signedIn?24:8;
}

export function restoreDepth(width:number,extra:number){
  // Existing clients replay by cursor when restore metadata is omitted.
  // Bound a request at 100 raw posts, even for a five-page Back action.
  return extra>=0 && extra<=4 && width*(1+extra)<=100?extra:0;
}

export type Preferences={
  now:number;
  saved:ReadonlySet<string>;
  following:ReadonlySet<string>;
  interests?:Signals;
};
type Candidate=FeedPost & {editorial?:true};
const hour=3_600_000;
const shared=(a:readonly string[],b:readonly string[])=>a.some(item=>b.includes(item));

function prepare(row:Candidate,{now,saved,following,interests}:Preferences){
  const places=row.placeIds.filter(id=>row.placeHints?.some(h=>h.id===id)||catalog.has(id));
  const cities=Array.from(new Set([row.trip?.destination,...places.map(id=>
    row.placeHints?.find(h=>h.id===id)?.destination??catalog.get(id)?.destination)]
    .filter((name):name is string=>!!name).map(travelText)));
  const topics=communityTopics(row.body,places);
  const interest=topics.reduce((v,t)=>v+(interests?.[t]??0),0)/Math.max(1,topics.length);
  const formatted=row.trip?'guide':row.sequence?'route':row.estimate?'cost':row.purpose??row.experience?.kind??row.kind;
  const text=travelText(row.body.replace(/https?:\/\/\S+/gu,' '));
  const age=Math.max(0,(now-row.createdAt)/hour);
  const savedPlace=places.some(id=>saved.has(id));
  const familiar=following.has(row.author.handle);
  const question=row.purpose==='question' && age<72;
  const structured=!!(row.trip || row.sequence || row.estimate || row.experience || row.purpose==='review');
  const practical=/\b(?:nen|luu y|xep hang|thue xe|lich trinh|gio mo|duong len|[0-9]+(?:h|k|vnd))\b/.test(text);
  const promotion=/\b(?:dat tour ngay|sale off|voucher|lien he ngay|inbox ngay)\b/.test(text);
  const useful=structured || (!!places.length && (practical||text.length>=45));
  const outdated=row.experience?.recheckOn && row.experience.recheckOn<new Date(now).toISOString().slice(0,10);
  // No popularity counters or private itinerary values enter this score.
  const quality=(useful?0.56:0)+(places.length?0.28:0)+(structured?0.34:0)+
    (row.trip||row.sequence?0.18:0)+(question?0.48:0)-(promotion?1.5:0)-(outdated?1:0);
  const score=2.35/(1+age/96)+quality+(savedPlace?1.32:0)+(familiar?0.7:0)+
    interest*1.45-(row.canDelete?0.95:0)-(row.editorial?1.3:0);
  return {row,places,cities,topics,formatted,score,savedPlace,familiar,interest,useful,
    fingerprint:text.length>=18?text.slice(0,160):''};
}

type Prepared=ReturnType<typeof prepare>;
function adjusted(item:Prepared,prior:Prepared[]){
  let score=item.score;
  for(let k=1;k<=Math.min(prior.length,6);k++){
    const last=prior[prior.length-k];
    const sameAuthor=last.row.author.handle===item.row.author.handle;
    if(sameAuthor)score-=k===1?12:k===2?1.7:0.44;
    if(item.fingerprint && item.fingerprint===last.fingerprint)score-=k===1?5:1.25;
    if(item.row.trip && item.row.trip.id===last.row.trip?.id)score-=2.2;
    if(shared(item.places,last.places))score-=k===1?1.55:0.42;
    if(k<4){
      if(shared(item.cities,last.cities))score-=0.44/k;
      if(shared(item.topics,last.topics))score-=0.32/k;
      if(item.formatted===last.formatted)score-=0.32/k;
      if(item.row.editorial && last.row.editorial)score-=0.36/k;
    }
  }
  return score;
}

// A reader can only influence their own order. All exclusions, blocks and
// media checks happen before this pure rerank. Stable ties retain source order.
export function mixWindow(input:readonly Candidate[],options:Preferences){
  const pool=input.map(row=>prepare(row,options));
  const ranked:Prepared[]=[];
  const seen=new Set<string>();
  const counts=new Map<string,number>();
  for(const {row} of pool)counts.set(row.author.handle,(counts.get(row.author.handle)??0)+1);
  const result:FeedPost[]=[];
  while(pool.length){
    let best=0,high=-Infinity;
    for(const [i,candidate] of pool.entries()){
      // Keep enough separators for the most prolific author in the tail.
      const handle=candidate.row.author.handle;
      const urgent=counts.get(handle)!*2>pool.length && ranked.at(-1)?.row.author.handle!==handle;
      const score=adjusted(candidate,ranked)+(urgent?12:0);
      if(score>high){high=score;best=i;}
    }
    const [item]=pool.splice(best,1);
    counts.set(item.row.author.handle,counts.get(item.row.author.handle)!-1);
    const fresh=ranked.length>0 && item.places.some(id=>!seen.has(id));
    const feedHint=item.savedPlace?'saved':item.familiar?'following':
      item.interest>0.12?'interest':fresh?'variety':
      item.useful?'experience':'recent';
    result.push({...item.row,feedHint});
    ranked.push(item);
    for(const id of item.places)seen.add(id);
  }
  return result;
}
