import {searchText} from '@tripmate/api-contract/search';

type Place={id:string;name:string;destination:string}
type Stop={place:Place;day:number}
// Only compare known catalog destinations. A custom area or a regional
// nickname is not evidence of an impossible itinerary.
export function routeConflict(city:string,days:number,route:Stop[],catalog:readonly Pick<Place,'destination'>[],start:string){
  if(days!==1 || !city.trim())return;
  const normalized=searchText(city);
  const match=catalog.find(p=>searchText(p.destination)===normalized);
  if(!match)return;
  const known=new Set(catalog.map(p=>p.destination));
  const other=route.filter(s=>s.day===1 && s.place.destination && known.has(s.place.destination)
    && searchText(s.place.destination)!==normalized);
  if(!other.length)return;
  const cities=[...new Set(route.filter(s=>s.day===1).map(s=>s.place.destination))];
  return {stops:other.map(s=>s.place),city:match.destination,
    suggestion:cities.every(Boolean)?cities.join(' – ').slice(0,120):'',
    key:JSON.stringify([normalized,start,route.map(s=>[s.place.id,s.place.destination,s.day])])};
}
