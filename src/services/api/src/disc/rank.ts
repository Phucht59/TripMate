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
export function diversify(items:Candidate[],profile:Profile,seed:string,now:number,config=standard,areaIntent=false,recent:ReadonlySet<string>=new Set()){
  const rerank=process.env.TRIPMATE_DISC_RERANK==='on';
  const remaining=items.flatMap(c=>scoreCard(c,profile,config,now)??[]);
  const output:(typeof remaining[number]&{adjusted:number})[]=[];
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
  const visuals=new Map<Candidate,Set<Candidate>>();
  const matches=new Map<Candidate,Set<Candidate>>();
  while(remaining.length){
    const tail=output.slice(-5).map(r=>r.item);
    // A recent author can be a different card from the strongest topic or
    // place match. Count the closest occurrence once, across page boundaries.
    const authors=new Map<string,number>();
    tail.forEach((b,j)=>{if(b.author)authors.set(b.author,(j+1)/tail.length)});
    const last=tail.at(-1),prior=tail.at(-2);
    if(last?.textSketch){
      const related=new Set<Candidate>();
      for(const {item} of remaining)if(item.textSketch && similarText(last.textSketch,item.textSketch))related.add(item);
      if(related.size)matches.set(last,related);
    }
    const key=last && keys.get(last);
    if(key){
      const related=new Set<Candidate>();
      for(const {item} of remaining){
        const other=keys.get(item);
        if(other && similarCover(key,other))related.add(item);
      }
      if(related.size)visuals.set(last,related);
    }
    if(output.length>5){
      const old=output[output.length-6].item;
      matches.delete(old);
      visuals.delete(old);
    }
    let best=-Infinity,index=-1;
    for(const [i,row] of remaining.entries()){
      const a=row.item;
      if(seen.has(a.kind+'_'+a.id) || a.image && seen.has('i'+a.image) ||
        a.fingerprint && seen.has('f'+a.fingerprint))continue;
      const authorPenalty=a.author?(authors.get(a.author)??0)*.5:0;
      const penalty=authorPenalty+Math.max(0,...tail.map((b,j)=>{
        const factor=(j+1)/tail.length;
        const sameTopic=a.topics.some(t=>b.topics.includes(t));
        return factor*((a.place && a.place===b.place ? .6:0)+
          (a.scene && a.scene===b.scene ? .35:0)+
          (sameTopic?.25:0)+(matches.get(b)?.has(a)?1:0)+(visuals.get(b)?.has(a)?1:0));
      }));
      const role=a.type in targets?a.type:'story';
      const overflow=(counts.get(role)??0)>=(targets[role]??4);
      const adjacent=a.author && a.author===last?.author;
      const crowded=!areaIntent && a.area && a.area===last?.area && a.area===prior?.area;
      const n=output.length%20;
      const bonus=(n===5||n===15)?a.newcomer:(n%5===3)?!row.affinity:row.affinity;
      const repeats=recent.has(a.kind+'_'+a.id);
      const repeatedOrigin=!!a.place && a.place===last?.place;
      const authorFull=a.author && (counts.get('author:'+a.author)??0)>=2;
      const placeFull=!areaIntent && a.place && (counts.get('place:'+a.place)??0)>=3;
      const spread=rerank?((authorFull?2.8:0)+(placeFull?2.7:0)+(repeatedOrigin?.8:0)+
        (repeats?2:0)-(n<10 && !counts.has('kind:'+a.kind)?.14:0)-(n<10 && a.topics[0] && !counts.has('topic:'+a.topics[0])?.10:0)):0;
      const adjusted=row.score-spread-config.diversity*penalty-(overflow?.14:0)-(adjacent?.55:0)-(crowded?.5:0)+
        (bonus?.08:0)+(tie(seed,a.kind+a.id)%1024)*1e-8;
      if(adjusted>best){best=adjusted;index=i}
    }
    if(index<0)break;
    const [row]=remaining.splice(index,1);
    output.push({...row,adjusted:best});
    const {kind,id,type,image,fingerprint}=row.item;
    seen.add(kind+'_'+id);
    if(image)seen.add('i'+image);
    if(fingerprint)seen.add('f'+fingerprint);
    const role=type in targets?type:'story';
    counts.set(role,(counts.get(role)??0)+1);
    if(rerank)for(const key of ['author:'+row.item.author,'place:'+row.item.place,'kind:'+kind,'topic:'+row.item.topics[0]])
      counts.set(key,(counts.get(key)??0)+1);
    if(output.length%20===0)counts.clear();
  }
  return output;
}
