import type {Post} from './PostCard';

type Entry = Pick<Post, 'id'|'author'|'canDelete'|'placeIds'|'placeHints'|'createdAt'|'location'|'purpose'|'feedHint'|'trip'|'experience'|'sequence'|'groupId'|'visibility'|'distribute'>;
export type Context = { now:number; city:string; seen:readonly string[]; places:readonly string[] };
const fold=(name:string)=>name.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();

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
  const entries=Array.from(pool.values(),(p,i)=>{
    const hours=Math.max(0,context.now-p.createdAt)/36e5;
    const local=city.length>=2 && (p.placeHints?.some(h=>fold(h.destination)===city) ||
      (p.trip && fold(p.trip.destination)===city) || (p.location && fold(p.location)===city));
    const match=local || p.placeIds.some(id=>places.has(id));
    const freshQuestion=p.purpose==='question' && hours<72 && !p.canDelete;
    const useful=p.trip || p.experience || p.sequence || p.purpose==='review';
    const score= 7/(1+hours/72) + (match?6:0) + (freshQuestion?5:0)
      + (p.feedHint==='saved'?4:0) + (useful?2:0)
      - (p.canDelete?5:0) - (seen.has(p.id)?32:0);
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
        const value=score - (repeat?40:0) - (before?.author.handle===p.author.handle?4:0)
          - (sameGuide?8:0) - (i-offset)*.32;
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
