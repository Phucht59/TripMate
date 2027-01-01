import {z} from 'zod';
import type {discoveryPreferences} from '@tripmate/api-contract/social';
import {visualKey,similarCover,type VisualKey} from './crops.ts';
import {similarText} from './text.ts';
import type {Kind} from './evidence.ts';

export const policy=z.object({
  weights:z.array(z.number().min(0).max(1)).length(7).refine(items=>Math.abs(items.reduce((s,v)=>s+v,0)-1)<1e-7),
  pageSize:z.number().int().min(1).max(20),pool:z.number().int().min(20).max(80),
  posts:z.boolean(),guides:z.boolean(),fresh:z.boolean(),
  trialDays:z.number().int().min(1).max(14),trialViews:z.number().int().min(1).max(100),
  cacheMs:z.number().int().min(0).max(60000),diversity:z.number().min(0).max(.5),
}).strict();
export type Policy=z.infer<typeof policy>;
export const standard=policy.parse({weights:[.30,.25,.15,.10,.10,.05,.05],pageSize:20,pool:48,
  posts:true,guides:true,fresh:true,trialDays:7,trialViews:40,cacheMs:10000,diversity:.18});
export type Profile=z.infer<typeof discoveryPreferences> & {recent?:Record<string,number>;learned?:Record<string,number>};
export type Candidate={description?:string;kind:Kind;id:string;type:string;topics:string[];area?:string;areas?:string[];author?:string;quality:number;
  createdAt:number;hash?:string|null;cropKey?:string;image?:string;place?:string;newcomer?:boolean;
  context?:number;seasonal?:boolean;combined?:number;useful?:number;conversion?:number;featured?:boolean;scene?:string;fingerprint?:string;textSketch?:string|null};
const cap=(x:number)=>Math.max(0,Math.min(1,x));
const targets:Record<string,number>={place:7,story:4,blog:3,guide:3,food:2,collection:1};
export function scoreCard(item:Candidate,profile:Profile,config:Policy,now:number){
  if(profile.dismissed?.includes(item.kind+':'+item.id) || (item.kind==='place' && item.place && profile.dismissed?.includes('place:'+item.place)))return null;
  if((item.author && profile.authors.includes(item.author)) || item.topics.some(t=>profile.hidden.some(v=>v===t)))return null;
  const prefer=profile.personalized && profile.prefer.find(v=>item.topics.includes(v));
  const less=profile.personalized && profile.less.some(t=>item.topics.includes(t));
  const affinity=(signals?:Record<string,number>)=>Math.max(0,...item.topics.map(t=>signals?.[t]??0));
  const recent=profile.personalized?affinity(profile.recent):0;
  const learned=profile.personalized?affinity(profile.learned):0;
  const age=Math.max(0,now-item.createdAt);
  const values=[item.quality/100,prefer?1:.32+.55*learned,item.context??recent,item.conversion??.2,item.useful??.3,
    item.kind==='place'?.6:Math.exp(-age/(60*86400000)),item.newcomer?1:prefer?.1:.6];
  const personal=profile.personalized && (!!profile.prefer.length || !!profile.learned || !!profile.recent);
  const weights=config.weights.map((v,i)=>(i===1 || (i===2 && item.context===undefined)) && !personal?0:v);
  if(item.combined!==undefined){
    values[0]=item.combined;
    weights[0]+=weights[3]+weights[4];
    weights[3]=weights[4]=0;
  }
  const base=values.reduce((sum,x,i)=>sum+cap(x)*weights[i],0)/(weights.reduce((s,n)=>s+n,0)||1);
  const score=base-(less?.28:0)+(item.featured?.15:0)+(item.seasonal?.04:0);
  const reason=less?'Cùng chủ đề bạn muốn xem ít hơn':prefer?'Bạn ưu tiên '+prefer:recent>.25?'Liên quan đến nội dung vừa xem':
    learned>.25?'Gần với chủ đề bạn đã lưu':item.kind==='place'?'Gợi ý chung · '+(item.description??item.topics[0]??'Khám phá địa điểm'):
    item.kind==='guide'?'Cẩm nang có lịch trình để tham khảo':item.newcomer?'Trải nghiệm mới được chia sẻ':'Có thông tin về trải nghiệm';
  return {item,reason,score,values,affinity:!!prefer || recent>.25 || learned>.25};
}
function tie(seed:string,id:string){
  let n=0;
  for(const char of seed+'|'+id)n=(Math.imul(n,31)+char.charCodeAt(0))>>>0;
  return n;
}
export function diversify(items:Candidate[],profile:Profile,seed:string,now:number,config=standard,areaIntent=false,recent:ReadonlySet<string>=new Set(),pageSize=config.pageSize){
  const rerank=process.env.TRIPMATE_DISC_RERANK==='on';
  // Screen before mixing. Cache invariant keys and tie breaks once per request.
  const width=rerank && Number.isInteger(pageSize) && pageSize>0?Math.min(pageSize,config.pageSize):20;
  const eligible=items.flatMap(c=>scoreCard(c,profile,config,now)??[]);
  const remaining=eligible.map(row=>{
    const a=row.item;
    const id=a.kind+'_'+a.id;
    const role=Object.hasOwn(targets,a.type)?a.type:'story';
    return {row,item:a,id,role,author:a.author && 'author:'+a.author,place:a.place && 'place:'+a.place,
      kind:'kind:'+a.kind,topic:a.topics[0] && 'topic:'+a.topics[0],repeat:recent.has(id),
      jitter:(tie(seed,a.kind+a.id)%1024)*1e-8,history:new Float64Array(5)};
  });
  // Keep a preference visible when the best-matching supply is concentrated.
  // A soft reserve never outranks an unseen card, block or adjacent-author penalty.
  const pinned=new Set<string>(profile.personalized?profile.prefer:[]);
  const preferred=pinned.size>0;
  // Long editorial feeds otherwise spend most covers on page one. Pace
  // existing covers only, without borrowing images or reordering after scoring.
  const pace=rerank && !areaIntent && remaining.length>=2*width &&
    remaining.some(e=>e.item.kind==='place' && e.item.id.includes('__'));
  // Distribute real photos across up to six pages even when many
  // map-only pins are available. A topic illustration isn't a venue photo.
  const photoCount=pace?new Set(remaining.flatMap(e=>e.item.image?[e.item.image]:[])).size:0;
  // Keep a visual opening without emptying later pages. These are soft
  // targets only; safety, user intent and duplicate checks still take priority.
  const horizon=Math.min(remaining.length,6*width);
  const opening=Math.min(horizon,3*width);
  const covers=Math.min(photoCount,horizon);
  const firstPage=Math.min(covers,width,Math.max(4,Math.ceil(covers*width/(horizon||1))));
  const initial=Math.min(covers,Math.max(firstPage,Math.ceil(covers*opening/(horizon||1)),Math.ceil(covers*2/3)));
  const target=(slot:number)=>{
    if(slot<=width)return Math.min(firstPage,Math.max(Math.ceil(firstPage*slot/width),Math.min(4,Math.ceil(slot/2))));
    if(slot<=opening)return firstPage+Math.ceil((initial-firstPage)*(slot-width)/(opening-width));
    return initial+Math.ceil((covers-initial)*Math.min(1,(slot-opening)/(horizon-opening||1)));
  };
  let photosShown=0;
  const output:(typeof eligible[number]&{adjusted:number})[]=[];
  const seen=new Set<string>(),counts=new Map<string,number>();
  // Compare each pair only once and discard matches outside the five-card window.
  const keys=new Map<Candidate,VisualKey>();
  if(remaining.length>1){
    const crops=process.env.TRIPMATE_DISC_CROPS!=='off';
    for(const {item} of remaining){
      const key=visualKey(item.hash,crops?item.cropKey:undefined);
      if(key)keys.set(item,key);
    }
  }
  // The tail survives a page boundary. At most five pair costs per candidate
  // are live, and only the newest pair needs a comparison in each round.
  const tail:Candidate[]=[];
  while(remaining.length){
    const last=tail.at(-1),prior=tail.at(-2);
    const key=last && keys.get(last);
    const n=output.length%width;
    const cursor=output.length%5;
    const preferenceGap=preferred && (counts.get('preferred')??0)<Math.ceil((n+1)*.60);
    const behind=photosShown<target(output.length+1);
    let best=-Infinity,index=-1;
    for(let i=0;i<remaining.length;i++){
      const entry=remaining[i];
      const {row,item:a,history}=entry;
      if(seen.has(entry.id) || a.image && seen.has('i'+a.image) ||
        a.fingerprint && seen.has('f'+a.fingerprint))continue;
      if(last){
        const other=key && keys.get(a);
        history[(cursor+4)%5]=(a.place && a.place===last.place ? .6:0)+
          (a.scene && a.scene===last.scene ? .35:0)+
          (a.topics.some(t=>last.topics.includes(t))?.25:0)+
          (last.textSketch && a.textSketch && similarText(last.textSketch,a.textSketch)?1:0)+
          (key && other && similarCover(key,other)?1:0);
      }
      let closest=0,authorPenalty=0;
      for(let j=0;j<tail.length;j++){
        const weight=(j+1)/tail.length;
        if(a.author && a.author===tail[j].author)authorPenalty=.5*weight;
        closest=Math.max(closest,weight*history[(cursor+5-tail.length+j)%5]);
      }
      const penalty=authorPenalty+closest;
      const overflow=(counts.get(entry.role)??0)>=targets[entry.role];
      const adjacent=a.author && a.author===last?.author;
      const crowded=!areaIntent && a.area && a.area===last?.area && a.area===prior?.area;
      const bonus=(n===5||n===15)?a.newcomer:(n%5===3)?!row.affinity:row.affinity;
      const repeats=entry.repeat;
      const repeatedOrigin=!!a.place && a.place===last?.place;
      const authorFull=entry.author && (counts.get(entry.author)??0)>=2;
      const placeFull=!areaIntent && entry.place && (counts.get(entry.place)??0)>=3;
      const wanted=preferred && a.topics.some(t=>pinned.has(t));
      const reserve=wanted && preferenceGap && !adjacent && !crowded && !repeatedOrigin &&
        (!entry.author || (counts.get(entry.author)??0)<Math.max(2,Math.ceil(width*.2))) &&
        (!entry.place || (counts.get(entry.place)??0)<Math.max(3,Math.ceil(width*.2)));
      // When a preference has few authors, allow strong matches from
      // underrepresented venues without relaxing the page cap for one creator.
      const fit=wanted && !adjacent && !repeatedOrigin && !crowded;
      const qualityLift=preferred && a.quality>60 && !adjacent ? .003*(a.quality-60):0;
      const spread=rerank?((authorFull && !reserve?2.8:0)+(placeFull && !reserve?2.7:0)+(repeatedOrigin?.8:0)+
        (repeats?2:0)-(reserve?.29:fit?.065:0)-qualityLift-(n<10 && !counts.has(entry.kind)?.14:0)-(n<10 && entry.topic && !counts.has(entry.topic)?.10:0)
        -(!areaIntent && entry.place && !counts.has(entry.place) && n>0?.065:0)):0;
      const pacing=covers && a.image?(behind?.27:row.affinity?0:-.34):0;
      const adjusted=row.score+pacing-spread-config.diversity*penalty-(overflow?.14:0)-(adjacent?.55:0)-(crowded?.5:0)+
        (bonus?.08:0)+entry.jitter;
      if(adjusted>best){best=adjusted;index=i}
    }
    if(index<0)break;
    const [chosen]=remaining.splice(index,1);
    const {row,role}=chosen;
    output.push({...row,adjusted:best});
    tail.push(row.item);
    if(tail.length>5)tail.shift();
    const {image,fingerprint}=row.item;
    seen.add(chosen.id);
    if(image){seen.add('i'+image);photosShown++}
    if(fingerprint)seen.add('f'+fingerprint);
    counts.set(role,(counts.get(role)??0)+1);
    if(rerank)for(const key of [chosen.author,chosen.place,chosen.kind,chosen.topic])
      if(key)counts.set(key,(counts.get(key)??0)+1);
    if(preferred && row.item.topics.some(t=>pinned.has(t)))
      counts.set('preferred',(counts.get('preferred')??0)+1);
    if(output.length%width===0)counts.clear();
  }
  return output;
}
