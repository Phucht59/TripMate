import type {Post} from './PostCard';

type Entry = {hearted?:boolean} & Pick<Post, 'id'|'author'|'canDelete'|'placeIds'|'placeHints'|'createdAt'|'location'|'purpose'|'editorial'|'feedHint'|'trip'|'experience'|'sequence'|'groupId'|'visibility'|'distribute'>;
export type Context = { now:number; city:string; seen:readonly string[];unread?:boolean; places:readonly string[] };
const fold=(name:string)=>name.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();

// An intentional repeat tap can show another part of the same authorized
// page without counting it as a new publication or recording guest history.
export function guestOrder<T extends Entry>(rows:readonly T[],retain:readonly string[],rotate=false){
  const live=new Map(rows.map(p=>[p.id,p]));
  const joined:T[]=[];
  for(const id of retain){
    const current=live.get(id);
    if(current){joined.push(current);live.delete(id)}
  }
  joined.push(...live.values());
  if(!rotate || joined.length<2)return joined;
  const split=Math.min(4,Math.ceil(joined.length/3));
  const fresh=joined.slice(split);
  const pin=fresh.findIndex(p=>p.placeIds.length || p.trip || p.sequence);
  if(pin>0)fresh.unshift(...fresh.splice(pin,1));
  return [...fresh,...joined.slice(0,split)];
}

// The server supplies the only candidates and the opaque cursor. Keep a
// bounded reordering window so a prolific author cannot starve older rows.
export function orderForYou<T extends Entry>(input:readonly T[], context:Context, retain:readonly string[]=[]){
  const pool=new Map<string,T>();
  for(const p of input)if(!pool.has(p.id))pool.set(p.id,p);
  const output:T[]=[];
  for(const id of retain){
    const p=pool.get(id);
    if(p){output.push(p);pool.delete(id);}
  }
  const city=fold(context.city);
  const seen=new Set(context.seen), places=new Set(context.places);
  // Only use reactions on accessible posts in this page; never infer from a private trip.
  const liked=new Set(input.filter(p=>p.hearted && !p.canDelete && p.visibility==='public').flatMap(p=>p.placeIds));
  const entries=Array.from(pool.values(),(p,i)=>{
    const hours=Math.max(0,context.now-p.createdAt)/36e5;
    const local=city.length>=2 && (p.placeHints?.some(h=>fold(h.destination)===city) ||
      (p.trip && fold(p.trip.destination)===city) || (p.location && fold(p.location)===city));
    const match=local || p.placeIds.some(id=>places.has(id));
    const freshQuestion=p.purpose==='question' && hours<72 && !p.canDelete;
    const useful=p.trip || p.experience || p.sequence || p.purpose==='review';
    const relevance=p.feedHint==='interest'?6:p.feedHint==='saved'?5:p.feedHint==='following'?3:
      !p.hearted && p.placeIds.some(id=>liked.has(id))?2:0;
    const priority=p.feedHint && i%24<8 ? 2.4 : 0;
    const score=priority + (p.placeIds.length?1:0) + 8/(1+hours/72) + (match?5:0) + (freshQuestion?3:0)
      + (relevance + (useful?2:0))/(1+hours/720)
      - (p.editorial?4:0) - (p.canDelete?5:0) - (seen.has(p.id)?context.unread===false?16:64:0);
    return {p,i,score};
  });
  for(let offset=0;offset<entries.length;offset+=24){
    const window=entries.slice(offset,offset+24);
    while(window.length){
      const last=output.at(-1), before=output.at(-2);
      let pick=0,best=-Infinity;
      for(const [j,{p,i,score}] of window.entries()){
        const repeat=last?.author.handle===p.author.handle;
        const sameGuide=p.trip && last?.trip?.id===p.trip.id;
        const recent=output.slice(-6);
        const sameAuthor=recent.filter(a=>a.author.handle===p.author.handle).length;
        const samePlace=recent.filter(a=>p.placeIds.some(id=>a.placeIds.includes(id))).length;
        const sameCity=p.placeHints?.[0]?.destination;
        const cityRepeat=sameCity && last?.placeHints?.some(h=>h.destination===sameCity);
        const value=score - (p.editorial && last?.editorial?8:0) - (repeat?29:0) - (before?.author.handle===p.author.handle?4:0)
          - sameAuthor*2.1 - samePlace*2.6 - (cityRepeat?3:0)
          - (sameGuide?10:0) - (i-offset)*.23;
        if(value>best){pick=j;best=value;}
      }
      output.push(window.splice(pick,1)[0].p);
    }
  }
  return output;
}

export function authorSamples<T extends Entry>(items:T[],context:Context,blocked:ReadonlySet<string>){
  const eligible=items.filter(p=>!p.canDelete && !p.groupId && p.visibility==='public' && p.distribute!==false && !blocked.has(p.id));
  const handles=new Set<string>();
  return orderForYou(eligible,context).filter(p=>{
    if(handles.has(p.author.handle))return false;
    handles.add(p.author.handle);
    return true;
  }).slice(0,3);
}
