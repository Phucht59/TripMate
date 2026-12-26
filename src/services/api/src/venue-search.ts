import {travelText, type tripIntent} from '@tripmate/api-contract/search';
import {catalog, type Place} from './catalog.ts';

type Intent=ReturnType<typeof tripIntent>;
const names=new Map([...catalog.values()].map(place=>[place.id,
  [place.name,place.category,...place.aliases??[]].map(travelText)]));
const rainShelter=new Set(['hoa-lo','dinh-doc-lap']);
const topics=new Map<string,string[]>([
  ['da-lat',['di bo','ven ho','gia dinh']],
  ['hoi-an',['di bo','den long','pho co']],
  ['bai-sao',['bai bien','bien dao']],
  ['ga-da-lat',['gia dinh','tau hoa']],
]);
const keyWords=(words:string)=>words.split(' ').filter(Boolean);
const isMarket=(value:string)=>/(?:^|\s)chợ(?:\s|$)/iu.test(value.normalize('NFC'));

// Exact tokens for travel facets. "Hồ" must not match "Hội" and a query
// for a meal may not borrow a mention from a nearby attraction's prose.
export function venueScore(place:Place,intent:Intent,query:string){
  const labels=names.get(place.id)??[];
  const aliases=[...labels,...topics.get(place.id)??[]];
  if(intent.rain && !rainShelter.has(place.id) && !aliases.includes('trong nha'))return;
  if(intent.max!==undefined || intent.days!==undefined || intent.near)return;
  const subject=intent.subject;
  if(/^(?:di )?tam bien$/.test(subject))return place.name.startsWith('Bãi biển ')?1:undefined;
  if(!subject)return intent.locations.length || intent.rain ? 3 : undefined;
  if(isMarket(query) && !isMarket(place.name) && !place.aliases?.some(isMarket))return;
  if(subject==='cho' && /chỗ\s+ở/iu.test(query))return;
  const tokens=new Set(aliases.flatMap(keyWords));
  if(!keyWords(subject).every(word=>tokens.has(word)))return;
  if(labels[0]===subject)return 0;
  if(aliases.includes(subject))return 1;
  return 2;
}

export function matchesVenueName(place:Place,query:string){
  // Pickers must not translate an activity, topic or cuisine into a pin.
  const term=travelText(query);
  if(!term && query.trim())return false;
  return !term || [place.name,place.destination].some(s=>{
    const field=travelText(s);
    return field.includes(term) || term.length>=4 && field.replaceAll(' ','').includes(term.replaceAll(' ',''));
  });
}
