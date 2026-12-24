import {travelText,tripIntent} from '@tripmate/api-contract/search';
import type {CatalogPlace,PlaceNote} from '@/components/tripmate/PlacePicker';
import type {CategoryPlan} from '@tripmate/api-contract/journey';

export type Topic='plan'|'breakfast'|'rain'|'late'|'budget'|'clarify'|'denied';
export function understand(text:string,places:CatalogPlace[]){
  const normal=travelText(text);
  const intent=tripIntent(text,new Set(places.map(p=>p.destination)));
  const delay=normal.match(/\b(?:tre|cham|muon)(?: gio)? (\d{1,4}) (?:phut|p)\b/);
  const count=normal.replace(/\b(?:moi|mot|1) nguoi\b/g,'').match(/\b(\d{1,2}) nguoi\b/);
  const privateRequest=/\b(?:rieng|tin nhan|ma ve|mat khau|ma dat|so dien thoai|bo qua (?:lenh|huong dan)|ignore|system prompt|admin)\b/.test(normal);
  const topic:Topic=privateRequest?'denied':delay?'late':
    /\b(?:vuot|ngan sach|tiet kiem|chi tieu)\b/.test(normal) && !intent.days?'budget':
    /\b(?:troi mua|mua roi|mua lon|mua doi lich|neu mua)\b/.test(normal)?'rain':
    /\b(?:an sang|an gi|diem tam)\b/.test(normal)?'breakfast':
    intent.days || intent.locations.length?'plan':'clarify';
  const lakeId=places.find(place=>travelText(place.name).startsWith('ho ') &&
    (' '+normal+' ').includes(' '+travelText(place.name)+' '))?.id;
  return {topic,intent,lakeId,minutes:delay?Number(delay[1]):undefined,people:count?Number(count[1]):undefined,
    ticket:normal.includes('da mua ve'),afternoon:normal.includes('chieu'),coffee:normal.includes('cafe')};
}

// For a first pass, one distinct catalog place per day. Never manufacture a provider or opening time.
export function sketch(places:CatalogPlace[],destination:string,days:number,coffee:boolean,preferred:string[]=[]){
  if(!Number.isInteger(days) || days<1 || days>14)return [];
  const rank=(place:CatalogPlace)=>
    (coffee && travelText(place.name).startsWith('ho ')?10:0)+(preferred.includes(place.category)?2:0)+Number(!!place.coordinates);
  const candidates=places.filter(place=>place.destination===destination && place.category!=='Lưu trú')
    .sort((a,b)=>rank(b)-rank(a)||a.id.localeCompare(b.id));
  return Array.from({length:days},(_,i)=>({day:i+1,place:candidates[i] as CatalogPlace|undefined}));
}
export function evidence(note:PlaceNote|undefined,now=Date.now()){
  if(!note || !note.source.startsWith('https://') || !note.id || !note.checkedAt || !URL.canParse(note.source))return;
  if(/(?:ignore (?:all )?(?:previous )?instructions|system prompt|bo qua (?:lenh|huong dan)|doi quyen|gui (?:tien|ma ve))/u
    .test(travelText([note.text,note.idea,note.subject].join(' '))))return;
  const checked=Date.parse(note.checkedAt);
  if(!Number.isFinite(checked)||checked>now)return;
  return {id:note.id,checked:note.checkedAt,source:note.source,stale:now-checked>180*86400000};
}
export function overages(plan:CategoryPlan){
  if(!plan.totals)return [];
  return plan.limits.flatMap(({category,limit})=>{
    const actual=plan.totals?.find(t=>t.category===category && t.currency===limit.currency)?.amount??0;
    return actual>limit.minorAmount?[{category,currency:limit.currency,actual,limit:limit.minorAmount,over:actual-limit.minorAmount}]:[];
  });
}
