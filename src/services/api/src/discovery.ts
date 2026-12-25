import type {z} from '@hono/zod-openapi';
import {matchesSearch,searchText} from '@tripmate/api-contract/search';
import type {post} from '@tripmate/api-contract/social';

type VisiblePost=z.infer<typeof post>;
type Criteria={query?:string;destination?:string};
const travelTopic=/\b(du lich|chuyen di|lich trinh|trekking|phuot|cam trai|hanh trinh|cho dem|leo nui|di phuot|san may|ben tau|thue xe|khach san|homestay|cong vien|kinh nghiem di|kayak|cafe|ca phe|di bo|an sang|mon an|quan an|ve vao cua)\b/;

// Input must already be authorized and stripped of withdrawn guide material.
// Keep each cursor window independent: merging pages on Back must not reshuffle them.
export function discoverPosts(visible:VisiblePost[],{query='',destination}:Criteria,source:'legacy'|'screened'='legacy') {
  const term=searchText(query);
  const choices=visible.flatMap(item=>{
    if(item.groupId || item.visibility==='private')return [];
    const hints=item.placeHints??[];
    const text=[item.body,...item.photoDescriptions??[],item.location,item.trip?.title,item.trip?.destination];
    const travel=travelTopic.test(searchText(text.join(' ')));
    // DISC already checked topic relevance and scope. A second keyword gate
    // would discard a useful short caption whose evidence is in the image.
    if(source==='legacy' && !item.trip && !hints.length && !travel)return [];
    if(destination && item.location!==destination && item.trip?.destination!==destination &&
       !hints.some(place=>place.destination===destination || place.region===destination))return [];
    const labels=hints.flatMap(p=>[p.name,p.destination,p.region,p.name+' '+p.destination,...p.aliases??[]]);
    if(term && !matchesSearch(term,...text,...labels,item.author.handle,item.author.displayName))return [];
    const exact=term && [...labels,...text].some(s=>s && searchText(s)===term);
    const score=(exact?16:term && matchesSearch(term,...text)?8:0)+(travel?3:0)+(hints.length===1?2:0)+
      (item.body.trim().length>=60?2:0)+(item.purpose?1:0)+(item.mediaIds.length && (travel || hints.length)?1:0);
    return [{item,score}];
  });
  const result:VisiblePost[]=[];
  const used=new Set<string>();
  while(choices.length){
    const weight=({item,score}:typeof choices[number])=>score-
      (used.has('author:'+item.author.handle)?6:0)-(item.placeIds.some(id=>used.has('place:'+id))?3:0)-
      (item.trip && used.has('guide:'+item.trip.id)?5:0);
    choices.sort((a,b)=>weight(b)-weight(a) || b.item.createdAt-a.item.createdAt || a.item.id.localeCompare(b.item.id));
    const {item}=choices.shift()!;
    used.add('author:'+item.author.handle);
    item.placeIds.forEach(id=>used.add('place:'+id));
    if(item.trip)used.add('guide:'+item.trip.id);
    result.push(item);
  }
  return result;
}
