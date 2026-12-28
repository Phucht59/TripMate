import {travelText,searchText} from '@tripmate/api-contract/search';
import {catalog} from '../catalog.ts';

export const algorithm='disc-2';
export const languageVersion='vi-4';
export const preprocess='rgb224-dhash2';
export type Photo={id:string;hash:string;clarity:number;light:number;shape:number;
  semantic?:{scene:string;travel:number;personal:number;commercial:number;confidence:number;model:string}};
export type Kind='post'|'guide'|'place';
export type Input={kind:Kind;body:string;places:string[];photos:Photo[];locked?:boolean;
  caution?:boolean;sequence?:boolean;review?:boolean;expires?:number;now?:number;
  guideReady?:boolean;sourceVerified?:boolean;dated?:boolean;location?:string};
export type State='community_only'|'eligible'|'testing'|'recommended'|'featured'|'limited'|'excluded';
export const listedStates=['testing','recommended','featured','eligible'] as const satisfies readonly State[];
export function canList(state:unknown){
  return listedStates.some(value=>value===state);
}
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const names=[
  ['Ẩm thực',/\b(food|drink|an sang|bua toi|am thuc|mon an|quan an|banh|cao lau|an uong|ngon|bun|pho bo|dac san)\b/],
  ['Cà phê',/\b(cafe|la viet)\b/],
  ['Văn hóa',/\b(architecture|landmark|van hoa|lich su|kien truc|bao tang|pho co|chua|di tich|thanh co)\b/],
  ['Thiên nhiên',/\b(nature|thien nhien|san may|may dep|nui|doi|rung|thac|ho nuoc|vuon quoc gia)\b/],
  ['Đi bộ',/\b(di bo|leo nui|trekking|hiking|di dao)\b/],
  ['Biển đảo',/\b(sea|bien|dao|vinh|bai tam|kayak|thuyen)\b/],
  ['Lưu trú',/\b(hotel|luu tru|khach san|homestay|nha nghi|nghi duong)\b/],
  ['Đi tự túc',/\b(tu tuc|tu lai|phuot)\b/],
  ['Nhiếp ảnh',/\b(nhiep anh|chup anh|goc chup|binh minh|hoang hon)\b/],
  ['Đi nhóm',/\b(di nhom|di cung nhom|ca nhom)\b/],
] as const;
function topicText(text:string){
  // Resolve explicit accents before folding. "Đi dạo" and "đi đảo" would
  // otherwise both become "di dao", matching both walking and islands.
  const words=text.normalize('NFC')
    .replace(/(?<!\p{L})(?:đi|di)\s+dạo(?!\p{L})/giu,'di bo')
    .replace(/(?<!\p{L})đảo(?!\p{L})/giu,'sea')
    // Keep plain "vinh" for unaccented bay names unless a city is explicit.
    .replace(/(?<!\p{L})(?:(?:thành phố|tp\.?|ga|sân bay|trà)\s+vinh|vinh(?=,?\s+nghệ an))(?!\p{L})/giu,'x')
    .replace(/(?<!\p{L})(?:đi|đến|tới|về|ghé)\s+vinh(?=\s+bằng\s+(?:tàu|xe|máy bay)(?!\p{L}))/giu,'x')
    // A neutral token prevents matches across the discarded syllable.
    .replace(/(?<!\p{L})(?:đổi|đôi|đời|đợi|đội|đói|đối|dời|dội|dối|chưa|chứa|chữa|chừa|chúa|chửa|đào|đạo|đao|dạo|dào|biên|biện|biến|biền)(?!\p{L})/giu,'x');
  return travelText(words);
}
export function themes(text:string){
  const words=topicText(text);
  return names.filter(([,check])=>check.test(words)).map(([name])=>name);
}
function normalized(value:string){
  return travelText(value.replace(/#(\p{L}+)/gu,' $1 ')).replace(/\b(ko|khong|k|hong)\b/g,'khong')
    .replace(/\b(dalat|dalatcity)\b/g,'da lat').replace(/\b(halong)\b/g,'ha long')
    .replace(/\bsanmay\b/g,'san may').replace(/\b(baisa[o])\b/g,'bai sao');
}
export function language(body:string){
  const original=searchText(body);
  const text=normalized(body);
  const tags=original.match(/#[^\s#]+/g)??[];
  // Negation applies to the action it precedes, not every later sentence.
  // Keep currency and amounts separate from offers directed at the reader.
  const offers=/\b(inbox|ib|chot don|lien he ngay|sale off|dat tour ngay|giam gia|mua tour|ma giam(?: gia)?|voucher|booking ngay|ban tour|dat tour tai|dat tour o day)\b/g;
  const commerce=Array.from(text.matchAll(offers)).some(match=>{
    const before=text.slice(Math.max(0,match.index-40),match.index).trimEnd();
    if(/\b(khong|dung|tranh|cho) (nen |co |can |hay |phai )?$/.test(before+' '))return false;
    if(match[0]==='mua tour' && (/\b(minh|toi|chung toi|nha minh|da|tung|chi phi|gia)$/.test(before) ||
      /^ (het|voi gia|mat|luc|hom qua|o dau)\b/.test(text.slice(match.index+match[0].length))))return false;
    return true;
  });
  const prices=Array.from(original.matchAll(/\b\d+(?:[., ]\d{3})*(?:[.,]\d+)?\s?(?:k|trieu|nghin|ngan|vnd|dong|d|₫)(?![a-z0-9])/gu)).slice(0,4).map(m=>m.index);
  const times=Array.from(original.matchAll(/\b(?:[01]?\d|2[0-3])(?:h|gio|:)[0-5]?\d?\b/g)).slice(0,4).map(m=>m.index);
  const warning=/\b(dang sua|cam vao|tam dong|chuyen dia chi|sat lo|dong cua|ngap duong|duong tron|chan duong)\b/.test(text);
  const tip=warning || /\b(nen|luu y|kinh nghiem|rat dong|vang hon|dat ban|xep hang|ve vao cua|thue xe|gio mo|di som|lo trinh|duong len)\b/.test(text);
  const topics=themes(body);
  const activity=/\b(du lich|chuyen di|hanh trinh|ben tau|di pha|cheo|len doi|xuong thuyen|boong tau|check in|lich trinh|binh minh|cau ca|cam trai|dong thuyen|hoang hon|ngam|den cuoi tuan|le hoi|ga tau)\b/.test(text);
  const personal=/\b(co em|cung em|cung anh|long anh|yeu em|dep doi|yeu anh|nho em|hai dua)\b/.test(text);
  const stuffing=tags.length>9 || (tags.length>4 && new Set(tags).size<=tags.length/2) ||
    /\b([a-z]{2,} [a-z]{2,})(?: \1){3,}\b/.test(text);
  const areaNames=[...new Set([...catalog.values()].map(p=>p.destination))];
  const mentioned=areaNames.filter(area=>(' '+text+' ').includes(' '+normalized(area)+' '));
  const spam=clamp((commerce?.6:0)+(stuffing?.6:0)+(mentioned.length>4?.4:0)+
    (commerce && /https?:|inbox|dat tour/.test(original)?.25:0));
  const practical=clamp((tip?.65:0)+(prices.length?.55:0)+(times.length?.5:0)+(activity?.25:0));
  const travel=clamp((topics.length?.6:0)+(activity?.65:0)+practical*.55);
  return {topics,activity,warning,tip,prices,times,personal,commerce,spam,stuffing,mentioned,travel,practical};
}

// A cheap preflight for one already useful, anchored story. Never use
// matching prose to resolve a suspected geographic contradiction.
export function needsVision(body:string,places:string[],count:number){
  if(!count)return false;
  const text=language(body);
  if(text.commerce || text.spam>=.5)return false;
  if(count>1 || places.length!==1 || text.warning || text.personal || text.mentioned.length!==1)return true;
  const place=catalog.get(places[0]);
  if(!place || !text.mentioned.includes(place.destination))return true;
  if(text.topics.includes('Biển đảo') || text.travel<.9 || text.practical<.9)return true;
  return analyse({kind:'post',body,places,photos:[]}).q<62;
}
const address=/\b(duong|ngo|pho|quan|hem|phuong|cach)\b/;
export function needsParent(value:string){
  return address.test(normalized(value)) && commentIntent(value)==='unclear';
}
export function commentIntent(value:string,parent?:string){
  const s=normalized(value);
  if(language(value).commerce)return 'promotion';
  if(/\b(xinh|dep doi|ban nu|ban nam|em dep|anh dep trai|xin info ban|chi dep)\b/.test(s))return 'social';
  if(/\b(chuyen dia chi|dong cua|gia moi|sai dia chi|dang sua)\b/.test(s))return 'correction';
  if(/\b(dat ban|xe ga|thang sau di|bao nhieu|kinh phi|gio nao|dat ve|muon di)\b/.test(s))return 'plan';
  if(/\b(vang hon|nen di|nho mang|cuoi duong|phai re|di som)\b/.test(s))return 'advice';
  if(/\b(o dau|xin (info|dia chi) quan|goc (nay|dep)|canh dep|cho nao|dia diem|quan nao)\b/.test(s))return 'place';
  if(parent && address.test(s) && commentIntent(parent)==='place')return 'advice';
  return 'unclear';
}
export type Reply={actor:string;body:string;parent?:string};
export function conversation(replies:Reply[],owner:string){
  const users=new Set<string>(),useful=new Set<string>();
  let correction=false;
  for(const r of replies.slice(0,40)){
    const signal=commentIntent(r.body,r.parent);
    if(r.actor===owner || signal==='promotion')continue;
    if(signal==='correction')correction=true;
    users.add(r.actor);
    if(!['social','unclear'].includes(signal))useful.add(r.actor);
  }
  return {distinct:users.size,useful:useful.size,correction};
}
export function sampleIndices(size:number,limit=5){
  const count=Math.max(0,Math.min(size,limit,6));
  return Array.from({length:count},(_,i)=>Math.round(i*(size-1)/Math.max(1,count-1)));
}
export function distance(a:string,b:string){
  if(!a || a.length!==b.length)return Infinity;
  let diff=0;
  for(let i=0;i<a.length;i++)diff+=[0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4][parseInt(a[i],16)^parseInt(b[i],16)];
  return diff;
}
// Only resolve close calls using a subject the author actually mentioned.
// Avoid inferring a location from a scene or promoting weak evidence.
const subjectWords:Record<string,RegExp>={
  sea:/\b(bien|bai tam|bai cat|song bien|hoang hon tren vinh)\b/,
  nature:/\b(doi|nui|ho nuoc|rung|san may|thac)\b/,
  architecture:/\b(kien truc|pho co|nha co|cong trinh)\b/,
  landmark:/\b(di tich|thanh co|chua|den tho)\b/,
  food:/\b(mon an|dac san|bua trua|cao lau|banh can|am thuc)\b/,
  cafe:/\b(cafe|ca phe)\b/,transport:/\b(tau|thuyen|xe lua|ga tau)\b/,
};
// Abstain on an ambiguous scene. A frame may still have usable text
// or a commercial risk signal, neither of which requires a scene label.
export function reliableScene(photo?:Photo){
  const s=photo?.semantic;
  return s && s.confidence>=.25 && s.scene!=='other'?s:undefined;
}
export function pictures(photos:Photo[],locked=false,caption=''){
  const unique:Photo[]=[];
  for(const photo of photos)if(!unique.some(p=>distance(p.hash,photo.hash)<=4))unique.push(photo);
  const rows=unique.map(p=>{
    const frame=clamp(.45*p.clarity+.35*p.light+.20*p.shape);
    const subject=reliableScene(p)?.travel;
    return {p,frame,score:subject===undefined?frame*.45:subject*(.7+frame*.3)};
  });
  const best=[...rows].sort((a,b)=>b.score-a.score);
  const top=best.slice(0,3);
  const words=topicText(caption);
  const selected=locked?rows[0]:best.find(row=>{
    const scene=row.p.semantic;
    return !!scene && scene.confidence>=.35 && scene.travel>=.65 && scene.commercial<.5 &&
      row.score>=best[0].score-.08 && subjectWords[scene.scene]?.test(words);
  })??best[0];
  const known=rows.filter(r=>reliableScene(r.p));
  const scenes=new Set(known.filter(r=>r.score>=.45).map(r=>r.p.semantic!.scene));
  const score=top.length?(.4*top[0].score+.25*top.reduce((s,r)=>s+r.score,0)/top.length+
    .20*rows.filter(r=>r.score>=.45).length/rows.length+(rows.length>1?.15*scenes.size/rows.length:0))/
    (rows.length>1?1:.85):null;
  return {score,selected,scenes:[...scenes],count:rows.length,known:known.length};
}
const label=(value:number|null,source:string,certainty=.7)=>({value,source,certainty:value==null?0:certainty,version:algorithm});
export function analyse(input:Input){
  const text=language(input.body);
  const album=pictures(input.photos,input.locked,input.body);
  const focus=album.selected;
  const raw=focus?.p.semantic;
  const scene=reliableScene(focus?.p);
  const resolved=input.places.flatMap(id=>catalog.get(id)??[]);
  const areas=[...new Set(resolved.map(p=>p.destination))];
  const locality=!!resolved.length;
  const location=normalized(input.location??'');
  // An exact destination entered by the author is a search hint only.
  // Never derive a POI, coordinates or a visited badge from the image.
  if(!locality && location){
    const matches=[...new Set([...catalog.values()].map(p=>p.destination).filter(name=>normalized(name)===location))];
    if(matches.length===1)areas.push(matches[0]);
  }
  const coast=scene?.scene==='sea'||/\bbai bien (ngay |tai |o )?da lat\b/.test(normalized(input.body));
  const mixed=text.mentioned.length>1 || areas.length>1 || /\b(nhieu chang|chang tiep|nhieu noi)\b/.test(normalized(input.body));
  const conflict=!mixed && coast && (location==='da lat'||areas.includes('Đà Lạt'));
  const match=locality && areas.some(a=>text.mentioned.includes(a));
  const consistency=conflict?'conflict':match?'matched':locality?'plausible':'unknown';
  const usable=!!scene && scene.travel>=.62 && scene.commercial<.5 && scene.confidence>=.25;
  const visual=album.known?album.score:null;
  const place=match?1:locality?.85:input.location?.45:0;
  const travel=Math.max(text.travel,usable?scene.travel:0,input.sequence?.8:0,input.kind==='guide' && input.guideReady?.9:0);
  const practical=Math.max(text.practical,input.sequence?.65:0,input.review?.45:0);
  const inspiration=Math.max(usable?focus!.score:0,text.activity?.8:text.topics.length?.55:0);
  const source=input.sourceVerified?1:locality?.65:.25;
  const frame=focus?.frame??0;
  // A clean cover must not erase a high-confidence advertising signal on
  // another slide. Secondary images never supply a location or a scene tag.
  const additionalPoster=input.photos.some(p=>p!==focus?.p && reliableScene(p)?.scene==='poster' &&
    (p.semantic?.commercial??0)>=.75);
  const risk=Math.max(text.spam,raw?.commercial??0);
  const caution=input.caution||text.warning;
  const type=input.kind==='guide'?'guide':input.kind==='place'?'place':caution?'notice':input.sequence?'collection':
    input.review?'review':input.photos.length && text.travel<.55?'photo':'story';
  const quality:Record<string,number>=type==='notice'?
    {action:30*practical,area:20*place,evidence:25*source,dated:input.dated?15:0,clarity:text.warning?10:4}:
    type==='guide'?{schedule:input.guideReady?20:0,area:15*place,advice:20*practical,usable:input.guideReady?15:0,
      image:10*(visual??frame*.5),cost:text.prices.length?10:0,source:10*source}:
    type==='place'?{image:20*frame,inspiration:20*inspiration,description:15*travel,action:15*practical,
      details:15*source,source:10*source,community:0}:
    type==='photo'?{scene:30*travel,inspiration:25*inspiration,place:20*place,frame:15*frame,source:10*source}:
    {travel:20*travel,advice:20*practical,photo:15*(visual??frame*.5),inspiration:15*inspiration,
      original:input.sourceVerified?10:0,place:10*place,source:10*source};
  const q=Math.round(Object.values(quality).reduce((a,b)=>a+b,0));
  const expired=input.expires!==undefined && input.expires<=(input.now??Date.now());
  const reasons:string[]=[];
  if(raw && !scene)reasons.push('uncertain-scene');
  if(conflict)reasons.push('place-conflict');
  if(text.commerce||risk>=.5)reasons.push('commercial-review');
  // Request a human check, without penalizing a travel album automatically.
  if(additionalPoster)reasons.push('poster-in-album');
  if(text.stuffing)reasons.push('repetition');
  if(expired)reasons.push('expired');
  if(caution)reasons.push('notice');
  if(!usable && !text.travel && !input.sequence)reasons.push('insufficient-evidence');
  const confidence=conflict?.1:usable?scene.confidence:text.travel>.6?.72:.38;
  const featured=!additionalPoster && q>=85 && confidence>=.65 && !!usable && input.sourceVerified===true;
  let state:State='community_only';
  if(conflict || risk>=.5 || text.commerce)state='limited';
  else if(expired || (input.kind==='guide' && !input.guideReady))state='excluded';
  else if(caution)state=input.sourceVerified && input.expires && locality && q>=55?'eligible':'limited';
  else if((travel>=.45 || practical>=.65) && !(type==='photo' && !usable && text.travel<.4)){
    state=featured?'featured':q>=70?'recommended':q>=55?'testing':'community_only';
  }
  const labels={
    travelRelevance:label(travel,'text+scene'),placeFocus:label(locality?place:null,'catalog'),
    practicalValue:label(practical,'text'),visualAppeal:label(visual,'scene+frame'),inspiration:label(inspiration,'text+scene'),
    personalFocus:label(scene?.personal??(text.personal?.8:null),'expression'),
    originality:label(null,'unknown'),sourceConfidence:label(source,'catalog'),
    commercialIntent:label(text.commerce?1:raw?.commercial??null,'text+scene'),spamRisk:label(risk,'patterns'),
    placeConsistency:label(conflict?0:locality?place:null,'catalog+scene'),confidence:label(confidence,'coverage'),
  };
  return {version:algorithm,languageVersion,state,q,featured:state==='featured',quality,labels,confidence,consistency,type,reasons,
    topics:themes([input.body,...resolved.map(p=>p.category),...album.scenes.map(s=>s==='scenic-person'?'nature':s)].join(' ')),areas,
    evidence:{times:text.times,prices:text.prices,mentioned:text.mentioned},
    cover:focus?.p.id??null,hash:focus?.p.hash??null,model:raw?.model??null,unique:album.count};
}
