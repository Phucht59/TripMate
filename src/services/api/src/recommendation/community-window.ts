import {pageSize} from '@tripmate/api-contract';
import {travelText} from '@tripmate/api-contract/search';
import {catalog} from '../catalog.ts';
import type {FeedPost} from '../feed-ranking.ts';
import {communityTopics,type Signals} from './interests.ts';
import {numericOrder} from './community-order.ts';

type Request={mode?:string;handle?:string;placeId?:string;groupId?:string;albumTripId?:string};
export { isEditorial } from '../editorial.ts';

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
  tastes?:ReadonlySet<string>;
  guest?:boolean;
};
type Candidate=FeedPost & {editorial?:true};
const hour=3_600_000;
const shared=(a:readonly string[],b:readonly string[])=>a.some(item=>b.includes(item));
const cityLabels=new Map([...new Set([...catalog.values()].map(place=>place.destination))].map(name=>[name,travelText(name)]));
const knownCities=[...new Set(cityLabels.values())];

// Multiple types of evidence can point at one post. A city tag should not
// halve a strong topic match; long lists of loosely related tags should not
// keep adding points either. Negative signals have the same influence.
function topicScore(topics:ReturnType<typeof communityTopics>,interests?:Signals){
  if(!interests || !topics.length)return 0;
  const total=topics.reduce((value,topic)=>value+(interests[topic]??0),0);
  return Math.max(-1,Math.min(1,total/Math.sqrt(topics.length)));
}

function prepare(row:Candidate,{now,saved,following,interests,tastes}:Preferences){
  const places=row.placeIds.filter(id=>row.placeHints?.some(h=>h.id===id)||catalog.has(id));
  const cities=Array.from(new Set([row.trip?.destination,...places.map(id=>
    row.placeHints?.find(h=>h.id===id)?.destination??catalog.get(id)?.destination)]
    .filter((name):name is string=>!!name).map(name=>cityLabels.get(name)??travelText(name))));
  const topics=communityTopics(row.body,places);
  const interest=topicScore(topics,interests);
  const formatted=row.trip?'guide':row.sequence?'route':row.estimate?'cost':row.purpose??row.experience?.kind??row.kind;
  const text=travelText(row.body.replace(/https?:\/\/\S+/gu,' '));
  // Use explicit city names in untagged captions for spacing only. Never
  // invent a check-in, bookmark match, place tag or location for the author.
  if(!cities.length && text){
    const words=' '+text+' ';
    for(const name of knownCities)if(name && words.includes(' '+name+' '))cities.push(name);
  }
  const age=Math.max(0,(now-row.createdAt)/hour);
  const savedPlace=places.some(id=>saved.has(id));
  const familiar=following.has(row.author.handle);
  const question=row.purpose==='question' && age<72;
  const structured=!!(row.trip || row.sequence || row.estimate || row.experience || row.purpose==='review');
  const practical=/\b(?:nen|luu y|xep hang|thue xe|lich trinh|gio mo|duong len|[0-9]+(?:h|k|vnd))\b/.test(text);
  const promotion=Array.from(text.matchAll(/\b(?:dat tour ngay|sale off|lien he ngay|inbox ngay|chot don)\b/g))
    .some(match=>!/\b(?:dung|khong|tranh|cho)(?: nen| can| phai)? $/.test(text.slice(Math.max(0,match.index-24),match.index)));
  const useful=structured || (!!places.length && (practical||text.length>=45));
  const outdated=row.experience?.recheckOn && row.experience.recheckOn<new Date(now).toISOString().slice(0,10);
  // No popularity counters or private itinerary values enter this score.
  const quality=(useful?0.56:0)+(places.length?0.28:0)+(structured?0.34:0)+
    (row.trip||row.sequence?0.18:0)+(question?0.48:0)-(outdated?1:0);
  const preferred=!!tastes?.size && interest>=0 && places.some(id=>tastes.has(catalog.get(id)?.category??''));
  const score=2.35/(1+age/96)+quality+(savedPlace?1.32:0)+(familiar?0.7:0)+
    interest*2-(row.canDelete?0.95:0)-(row.editorial?1.5:0);
  return {row,places,cities,topics,formatted,score,preferred,savedPlace,familiar,interest,useful,promotion,
    lead:text.length>=40?text.split(' ',10).join(' '):'',
    fingerprint:text.length>=18?text.slice(0,160):''};
}

export type Prepared=ReturnType<typeof prepare>;
function adjusted(item:Prepared,prior:Prepared[]){
  let score=item.score;
  for(let k=1;k<=Math.min(prior.length,6);k++){
    const last=prior[prior.length-k];
    if(k>1 && last.row.author.handle===item.row.author.handle)score-=k===2?1.7:0.44;
    if(item.fingerprint && item.fingerprint===last.fingerprint)score-=k===1?6:1.25;
    else if(item.lead && item.lead===last.lead)score-=k===1?1.5:0.25;
    if(item.row.trip && item.row.trip.id===last.row.trip?.id)score-=2.2;
    if(shared(item.places,last.places))score-=k===1?2.8:0.42;
    if(k<4){
      if(shared(item.cities,last.cities))score-=0.6/k;
      if(shared(item.topics,last.topics))score-=0.32/k;
      if(item.formatted===last.formatted)score-=0.32/k;
      if(item.row.editorial && last.row.editorial)score-=0.36/k;
    }
  }
  return score;
}

// A reader can only influence their own order. All exclusions, blocks and
// media checks happen before this pure rerank. Stable ties retain source order.
function referenceOrder(prepared:Prepared[]){
  const ranked:Prepared[]=[];
  // Separate direct sales pitches before applying author diversity. Without
  // this guard a bulk advertiser can force the first slot by sheer volume.
  for(const pool of [prepared.filter(item=>!item.promotion),prepared.filter(item=>item.promotion)]){
    const counts=new Map<string,number>();
    const remaining=new Map<string,number>();
    for(const {row,places} of pool){
      counts.set(row.author.handle,(counts.get(row.author.handle)??0)+1);
      if(places[0])remaining.set(places[0],(remaining.get(places[0])??0)+1);
    }
    while(pool.length){
      const previous=ranked.at(-1);
      let best=0,high=-Infinity,priority=false;
      for(let i=0;i<pool.length;i++){
        const candidate=pool[i],handle=candidate.row.author.handle;
        const count=counts.get(handle)!;
        const repeated=previous?.row.author.handle===handle;
        if(repeated && count<pool.length)continue;
        // Reserve enough separators to avoid an author run at the end.
        const urgent=!repeated && count*2>pool.length;
        if(priority && !urgent)continue;
        const place=candidate.places[0];
        const separate=place && remaining.get(place)!*2>pool.length && !previous?.places.includes(place);
        const score=adjusted(candidate,ranked)+(separate?3:0);
        if((urgent && !priority) || score>high){high=score;best=i;priority=urgent;}
      }
      const [item]=pool.splice(best,1);
      counts.set(item.row.author.handle,counts.get(item.row.author.handle)!-1);
      const place=item.places[0];
      if(place)remaining.set(place,remaining.get(place)!-1);
      ranked.push(item);
    }
  }
  return ranked;
}

export function mixWindow(input:readonly Candidate[],options:Preferences):FeedPost[]{
  const prepared=input.map(row=>prepare(row,options));
  // The 8-row guest page is cheaper to keep in JS than to pay for a
  // cold module. Instantiate lazily only on substantial member windows.
  const order=prepared.length>=12 && process.env.TRIPMATE_RUST_COMMUNITY!=='off'
    ? numericOrder(prepared) : undefined;
  const ranked=order?order.map(i=>prepared[i]):referenceOrder(prepared);
  const ordered=options.guest?travelFirst(ranked):options.tastes?personalHead(ranked):ranked;
  const seen=new Set<string>();
  return ordered.map((item,index)=>{
    const fresh=index>0 && item.places.some(id=>!seen.has(id));
    const feedHint=item.savedPlace?'saved':item.familiar?'following':
      item.interest>0.12?'interest':fresh?'variety':
      item.useful?'experience':'recent';
    for(const id of item.places)seen.add(id);
    return {...item.row,feedHint};
  });
}

// This is only a bounded read decision. It never grants visibility.
export function needsBroaderWindow(rows:readonly {kind?:string;sequence?:unknown;purpose?:string;placeIds?:unknown}[]){
  // A full strip of actionable photo posts is already usable. Don't fan
  // out solely because there is no second format in that window.
  if(rows.length>=4 && rows.every(p=>p.kind==='photo' && Array.isArray(p.placeIds) && p.placeIds.length))return false;
  return !rows.some(p=>p.kind==='photo') ||
    new Set(rows.map(p=>p.sequence?'route':p.purpose??p.kind)).size<2 ||
    rows.filter(p=>Array.isArray(p.placeIds)&&p.placeIds.length).length<2;
}

// Moving a card can join two posts by the same author at the old position.
// Also keep the opening three distinct and never lift a publication above
// a member. A legitimate new travel tip can still open a text-only page.
function travelFirst(rows:Prepared[]){
  let lead=-1,member=false;
  for(let i=0;i<rows.length;i++){
    const p=rows[i],handle=p.row.author.handle;
    if(!p.row.editorial)member=true;
    if(p.promotion || !p.places.length || p.row.visibility!=='public' ||
      p.row.groupId || (p.row.editorial && member))continue;
    const photo=p.row.kind==='photo' && p.row.mediaIds.length>0;
    if(!photo && !p.row.trip && !p.row.sequence)continue;
    if(i>0 && (handle===rows[0].row.author.handle ||
      (i>1 && handle===rows[1].row.author.handle) ||
      rows[i-1].row.author.handle===rows[i+1]?.row.author.handle))continue;
    if(lead<0)lead=i;
    // The first eight are one normal guest window. A larger window
    // still has its original actionable fallback, not an extra DB query.
    if(photo && i<8){lead=i;break}
    if(i>=7)break;
  }
  return lead<=0?rows:[rows[lead],...rows.slice(0,lead),...rows.slice(lead+1)];
}

// Keep the original order as a prior. Only reselect the first eight slots,
// then emit the entire remaining set in order. Never upgrade a sales pitch.
function personalHead(rows:Prepared[]){
  if(rows.length<9 || !rows.some(p=>p.preferred || p.familiar))return rows;
  const head:Prepared[]=[],pool=rows.filter(p=>!p.promotion);
  const slots=Math.min(8,pool.length);
  let required=pool.slice(0,slots).filter(p=>p.places.length).length;
  const original=new Map(rows.map((p,i)=>[p,i]));
  const authors=new Set<string>(),cities=new Set<string>();
  let gotPhoto=false;
  while(head.length<slots){
    const n=head.length;
    const remaining=slots-n;
    const usable=pool.filter(p=>required<remaining || p.places.length);
    const separated=usable.filter(p=>p.row.author.handle!==head.at(-1)?.row.author.handle);
    const options=separated.length?separated:usable;
    let best=options[0],high=-Infinity;
    for(const p of options){
      const duplicate=authors.has(p.row.author.handle);
      const count=head.filter(t=>p.formatted===t.formatted).length;
      const score=p.score*0.55+2.8*Number(p.familiar)+1.8*Number(p.preferred)+
        1.1*Number(!!p.places.length)+0.6*Number(!!p.row.sequence)-
        Number(p.cities.some(c=>cities.has(c)))*1.65-0.62*count-
        Number(head.at(-1)?.formatted===p.formatted)*1.85-Number(duplicate)*6-
        Number(p.row.canDelete)*1.7-original.get(p)!/24+
        (n===2 && !gotPhoto && p.row.kind==='photo'?8:0)+
        (n===2 && !head.some(x=>x.places.length) && p.places.length?8:0);
      if(score>high){high=score;best=p}
    }
    if(!best)break;
    pool.splice(pool.indexOf(best),1);
    head.push(best);
    authors.add(best.row.author.handle);
    for(const city of best.cities)cities.add(city);
    if(best.places.length)required--;
    if(best.row.kind==='photo')gotPhoto=true;
  }
  const selected=new Set(head);
  const tail=rows.filter(p=>!selected.has(p));
  const last=head.at(-1)?.row.author.handle;
  // Personalization may put the same author at positions 8 and 9.
  // Keep the chosen eight intact, never move a promotion up or lose a row.
  if(last && last===tail[0]?.row.author.handle){
    for(let i=1;i<tail.length && !tail[i].promotion;i++){
      if(last===tail[i].row.author.handle ||
        tail[i-1].row.author.handle===tail[i+1]?.row.author.handle)continue;
      tail.unshift(...tail.splice(i,1));
      break;
    }
  }
  return [...head,...tail];
}
